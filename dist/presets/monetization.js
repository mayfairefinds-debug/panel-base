/** Example quantities only. No price, spendable balance or benefit is granted. */
export const EXAMPLE_MONETIZATION_CATALOG = Object.freeze({
  resources: Object.freeze([
    Object.freeze({ id: 'tokens', label: 'Usage tokens', kind: 'consumable', description: 'A program defines which actions consume tokens.' }),
    Object.freeze({ id: 'feature', label: 'Example feature access', kind: 'entitlement', description: 'A possible future access grant; not an active entitlement.' }),
  ]),
  packs: Object.freeze([
    Object.freeze({ id: 'starter-example', title: 'Starter pack', description: 'A small example usage pack.', contents: Object.freeze([Object.freeze({ resourceId: 'tokens', quantity: 100 })]), priceLabel: null }),
    Object.freeze({ id: 'larger-example', title: 'Larger pack', description: 'A second example quantity; no discount or price is assumed.', contents: Object.freeze([Object.freeze({ resourceId: 'tokens', quantity: 500 })]), priceLabel: null }),
    Object.freeze({ id: 'mixed-example', title: 'Mixed bundle', description: 'Packs can combine usage credits with future feature access.', contents: Object.freeze([Object.freeze({ resourceId: 'tokens', quantity: 200 }), Object.freeze({ resourceId: 'feature', quantity: 1 })]), priceLabel: null }),
  ]),
});
