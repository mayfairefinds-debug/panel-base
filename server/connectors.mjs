import { connectorData, connectorDefinition, connectorId, connectorTools } from '../dist/core/connectors.js';

export class ConnectorError extends Error {
  constructor(code, message) { super(message); this.name = 'ConnectorError'; this.code = code; }
}
const deny = () => new ConnectorError('DENIED', 'This connection or operation is unavailable');

/** Trusted-host boundary. No routes, credentials, account store or permissive authorizer. */
export class ConnectorService {
  #registrations = new Map();
  #enabled;
  #authorize;
  #allowWrites;
  #timeoutMs;

  constructor({ registrations = [], enabled = [], authorize, allowWrites = false, timeoutMs = 15_000 } = {}) {
    if (typeof authorize !== 'function') throw new TypeError('A trusted host authorizer is required');
    if (!Array.isArray(enabled) || !Number.isInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 120_000 || typeof allowWrites !== 'boolean') throw new TypeError('Invalid connector service policy');
    this.#enabled = new Set(enabled.map(connectorId));
    this.#authorize = authorize;
    this.#allowWrites = allowWrites;
    this.#timeoutMs = timeoutMs;
    for (const registration of registrations) {
      const definition = connectorDefinition(registration.definition), operations = new Map();
      if (this.#registrations.has(definition.id)) throw new TypeError('Duplicate connector registration');
      for (const operation of definition.operations) {
        const handler = Object.hasOwn(registration.operations || {}, operation.id) ? registration.operations[operation.id] : undefined;
        if (!handler || ['validateInput', 'validateOutput', 'execute'].some(key => typeof handler[key] !== 'function')) throw new TypeError('Each operation requires input/output validators and an executor');
        operations.set(operation.id, Object.freeze({ validateInput: handler.validateInput, validateOutput: handler.validateOutput, execute: handler.execute }));
      }
      this.#registrations.set(definition.id, { definition, operations });
    }
    if ([...this.#enabled].some(id => !this.#registrations.has(id))) throw new TypeError('Enabled connector must be registered');
  }

  async #grant(connectionId, principal, signal) {
    signal.throwIfAborted();
    if (typeof connectionId !== 'string' || !connectionId || connectionId.length > 200 || principal === null || principal === undefined) throw deny();
    const raw = await this.#authorize({ connectionId, principal, signal });
    signal.throwIfAborted();
    const grant = raw && connectorData(raw);
    if (!grant || !this.#enabled.has(grant.connectorId) || !Array.isArray(grant.allowedOperations) || !grant.allowedOperations.every(id => typeof id === 'string')) throw deny();
    return grant;
  }

  #allowed(operation, grant) {
    return operation && grant.allowedOperations.includes(operation.id) && (operation.effect === 'read' || this.#allowWrites);
  }

  async #run(signal, action) {
    const controller = new AbortController();
    const cancel = () => controller.abort(new ConnectorError('CANCELLED', 'Connector request was cancelled'));
    signal?.addEventListener('abort', cancel, { once: true });
    if (signal?.aborted) cancel();
    const timer = setTimeout(() => controller.abort(new ConnectorError('TIMEOUT', 'Connector request timed out; its remote outcome may be unknown')), this.#timeoutMs);
    let abortHandler;
    try {
      controller.signal.throwIfAborted();
      const aborted = new Promise((_, reject) => {
        abortHandler = () => reject(controller.signal.reason);
        controller.signal.addEventListener('abort', abortHandler, { once: true });
      });
      return await Promise.race([Promise.resolve().then(() => action(controller.signal)), aborted]);
    } catch (error) {
      if (controller.signal.aborted) throw controller.signal.reason;
      if (error instanceof ConnectorError) throw error;
      throw new ConnectorError('FAILED', 'Connector request failed');
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', cancel);
      controller.signal.removeEventListener('abort', abortHandler);
    }
  }

  tools(connectionId, principal, { signal } = {}) {
    return this.#run(signal, async activeSignal => {
      const grant = await this.#grant(connectionId, principal, activeSignal);
      const { definition } = this.#registrations.get(grant.connectorId);
      const permitted = definition.operations.filter(operation => this.#allowed(operation, grant)).map(operation => operation.id);
      return connectorTools(definition, permitted);
    });
  }

  invoke(request, principal, { signal } = {}) {
    // Snapshot synchronously before any await so callers cannot replace queued arguments.
    let snapshot;
    try {
      snapshot = connectorData(request);
      connectorId(snapshot.operation);
      if (!snapshot.input || Array.isArray(snapshot.input) || typeof snapshot.input !== 'object') throw new TypeError('Object input required');
    } catch { return Promise.reject(new ConnectorError('INVALID_INPUT', 'Invalid connector request')); }
    return this.#run(signal, async activeSignal => {
      const { connectionId, operation: operationId, input } = snapshot;
      const grant = await this.#grant(connectionId, principal, activeSignal);
      const registration = this.#registrations.get(grant.connectorId);
      const operation = registration.definition.operations.find(item => item.id === operationId);
      if (!this.#allowed(operation, grant)) throw deny();
      const handler = registration.operations.get(operationId);
      if (await handler.validateInput(input) !== true) throw new ConnectorError('INVALID_INPUT', 'Invalid operation input');
      activeSignal.throwIfAborted();
      const currentGrant = await this.#grant(connectionId, principal, activeSignal);
      if (currentGrant.connectorId !== grant.connectorId || !this.#allowed(operation, currentGrant)) throw deny();
      let result;
      try { result = await handler.execute({ connectionId, principal, operation: operationId, input, signal: activeSignal }); }
      catch { throw new ConnectorError('PROVIDER_FAILED', 'The connected service request failed'); }
      activeSignal.throwIfAborted();
      let output;
      try { output = connectorData(result); } catch { throw new ConnectorError('INVALID_OUTPUT', 'Invalid operation output'); }
      if (!output || Array.isArray(output) || typeof output !== 'object' || await handler.validateOutput(output) !== true) throw new ConnectorError('INVALID_OUTPUT', 'Invalid operation output');
      activeSignal.throwIfAborted();
      const finalGrant = await this.#grant(connectionId, principal, activeSignal);
      if (finalGrant.connectorId !== grant.connectorId || !this.#allowed(operation, finalGrant)) throw deny();
      return output;
    });
  }
}
