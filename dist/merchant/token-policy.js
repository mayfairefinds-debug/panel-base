/** Merchant product rules. Provider usage tokens and customer credits are different units. */
export const ITEM_TOKEN_PRICE_MINOR = 50;
export const RUNS_PER_ITEM_TOKEN = 2;
export function researchTokenQuote({ successfulRuns = 0, pending = false, unlimited = false } = {}) {
  if (!Number.isSafeInteger(successfulRuns) || successfulRuns < 0) throw new TypeError('Invalid research allowance');
  return Object.freeze({ successfulRuns, pending: Boolean(pending), unlimited: Boolean(unlimited),
    tokens: unlimited || successfulRuns % RUNS_PER_ITEM_TOKEN === 1 ? 0 : 1,
    freeRerun: !unlimited && successfulRuns % RUNS_PER_ITEM_TOKEN === 1,
    priceMinor: ITEM_TOKEN_PRICE_MINOR });
}
export function tokenPack({ id, tokens, priceMinor = tokens * ITEM_TOKEN_PRICE_MINOR, active = false }) {
  if (typeof id !== 'string' || !/^[a-z0-9][a-z0-9_-]{0,79}$/.test(id) ||
      !Number.isSafeInteger(tokens) || tokens < 1 || tokens > 10000 ||
      !Number.isSafeInteger(priceMinor) || priceMinor !== tokens * ITEM_TOKEN_PRICE_MINOR) throw new TypeError('Token packs use the configured 50-cent item price');
  return Object.freeze({ id, tokens, priceMinor, currency: 'USD', active: active === true });
}
/** Scenario arithmetic: costPerItem covers BOTH runs in a redeemed token allowance. */
export function tokenEconomics({ paidTokens, earnedTokens = 0, costPerItem, processingRate = .029, revenueShareRate = 0, otherCost = 0 }) {
  if (![paidTokens, earnedTokens].every(n => Number.isSafeInteger(n) && n >= 0) ||
      ![costPerItem, otherCost].every(n => Number.isFinite(n) && n >= 0) ||
      ![processingRate, revenueShareRate].every(n => Number.isFinite(n) && n >= 0 && n <= 1)) throw new TypeError('Invalid cost scenario');
  const gross = paidTokens * ITEM_TOKEN_PRICE_MINOR / 100, fees = gross * (processingRate + revenueShareRate),
    serviceCost = (paidTokens + earnedTokens) * costPerItem;
  return Object.freeze({ gross, fees, serviceCost, otherCost, contribution: gross - fees - serviceCost - otherCost });
}
