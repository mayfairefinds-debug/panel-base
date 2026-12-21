import { connectorData, connectorDefinition } from './connectors.js';

// Public atom descriptors reuse the existing connector operation schema.
// This registry is an in-process capability bridge; remote callers still need
// an authenticated host/ConnectorService and a separate MCP transport.
const ID=/^[a-z][a-z0-9_-]{0,63}(?:\/[a-z][a-z0-9_-]{0,63}){0,3}$/;
export class AtomCapabilityError extends Error {
  constructor(code,message){super(message);this.name='AtomCapabilityError';this.code=code;}
}
function invalid(message){return new AtomCapabilityError('INVALID_INPUT',message);}
function denied(){return new AtomCapabilityError('DENIED','Atom or operation not available');}
function identifier(id){if(typeof id!=='string'||!ID.test(id))throw invalid('Invalid atom instance ID');return id;}
const object = value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
export class AtomCapabilityRegistry {
  #instances=new Map();
  #authorize;
  #allowWrites;
  constructor({authorize,allowWrites=false}={}){
    if(typeof authorize!=='function'||typeof allowWrites!=='boolean')throw new TypeError('A trusted authorizer and write policy are required');
    this.#authorize=authorize;this.#allowWrites=allowWrites;
  }
  register({id,kind,operations,handlers}){
    identifier(id);
    if(this.#instances.has(id))throw invalid('Duplicate atom instance');
    if(typeof kind!=='string'||!ID.test(kind)||!operations||!Array.isArray(operations)||!object(handlers))
      throw invalid('Invalid atom registration');
    const definition=connectorDefinition({id:'atom',title:'Atom '+kind,operations});
    const bound=new Map();
    for(const op of definition.operations){
      const handler=Object.hasOwn(handlers,op.id)?handlers[op.id]:null;
      if(!handler||typeof handler.execute!=='function'||typeof handler.validateInput!=='function'||typeof handler.validateOutput!=='function')
        throw invalid('Missing operation validator or handler');
      bound.set(op.id,handler);
    }
    this.#instances.set(id,{kind,definition,handlers:bound});
    let active=true;
    return ()=>{if(active){active=false;this.#instances.delete(id);}};
  }
  async #grant(id,operation,principal){
    if(principal===undefined||principal===null)throw denied();
    const entry=this.#instances.get(id);
    if(!entry)throw denied();
    const op=entry.definition.operations.find(x=>x.id===operation);
    if(!op||(op.effect==='write'&&!this.#allowWrites))throw denied();
    // Authorization is supplied by the real host, never by an AI or UI flag.
    if(await this.#authorize({principal,instanceId:id,kind:entry.kind,operation,effect:op.effect})!==true)throw denied();
    if(this.#instances.get(id)!==entry)throw denied();
    return {entry,op};
  }
  async list(principal){
    const found=[];
    for(const [id,entry] of this.#instances){
      const operations=[];
      for(const op of entry.definition.operations){
        try{await this.#grant(id,op.id,principal);operations.push(op);}
        catch(error){if(error.code!=='DENIED')throw error;}
      }
      if(operations.length)found.push({id,kind:entry.kind,operations});
    }
    return connectorData(found);
  }
  async invoke({instanceId,operation,input={}},principal){
    identifier(instanceId);
    if(typeof operation!=='string'||!object(input))throw invalid('Invalid atom request');
    let snapshot;
    try{snapshot=connectorData(input);}catch{throw invalid('Invalid operation input');}
    const {entry,op}=await this.#grant(instanceId,operation,principal);
    const handler=entry.handlers.get(op.id);
    if(await handler.validateInput(snapshot)!==true)throw invalid('Operation input failed validation');
    await this.#grant(instanceId,operation,principal);
    let output;
    try{output=await handler.execute(snapshot);}catch{throw new AtomCapabilityError('FAILED','Atom operation failed');}
    try{output=connectorData(output);}catch{throw new AtomCapabilityError('INVALID_OUTPUT','Invalid atom output');}
    if(!object(output)||await handler.validateOutput(output)!==true)
      throw new AtomCapabilityError('INVALID_OUTPUT','Atom output failed validation');
    await this.#grant(instanceId,operation,principal);
    return output;
  }
}
