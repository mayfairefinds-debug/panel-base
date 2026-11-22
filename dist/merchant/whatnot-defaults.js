/** Listing setup preferences only. No provider payload or sale-start operation. */
export function whatnotDefaults(value = {}) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error('Invalid Whatnot listing defaults.');
  const result = { enabled: true, discountPercent: 75, durationSeconds: 30, availableAtFullPrice: true, purchaseLimit: 1, reserveForLive: false };
  for (const key of ['enabled', 'availableAtFullPrice', 'reserveForLive']) {
    if (value[key] !== undefined) {
      if (typeof value[key] !== 'boolean') throw Error('Whatnot listing switches must be true or false.');
      result[key] = value[key];
    }
  }
  for (const [key, min, max] of [['discountPercent', 1, 99], ['durationSeconds', 1, 86400], ['purchaseLimit', 1, 1000000]]) {
    if (value[key] !== undefined) {
      if (!Number.isSafeInteger(value[key]) || value[key] < min || value[key] > max) throw Error(`Invalid Whatnot ${key}.`);
      result[key] = value[key];
    }
  }
  // Price preservation and manual activation are invariants, not user-supplied switches.
  return { ...result, preserveBinPrice: true, startFlashSales: false };
}

export function whatnotSetupInstructions(value) {
  const settings = whatnotDefaults(value);
  return [
    "Keep each item's existing Buy It Now price.",
    `${settings.enabled ? 'Enable' : 'Disable'} the flash-sale configuration.`,
    `Set the discount to ${settings.discountPercent}% off.`,
    `Set duration to ${settings.durationSeconds} seconds.`,
    `Keep full-price purchasing ${settings.availableAtFullPrice ? 'enabled' : 'disabled'} outside flash sales.`,
    `Set purchase limit to ${settings.purchaseLimit}.`,
    `Leave Reserve for Live ${settings.reserveForLive ? 'enabled' : 'disabled'}.`,
    'Save the listing settings. Do not start any flash sales.',
  ].join('\n');
}
