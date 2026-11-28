/** Compare explicit quantities. No coercion, exchange rates or inferred favorability. */
export function compareReference(observed, reference) {
  const unavailable = reason => Object.freeze({ available: false, reason, difference: null, ratio: null });
  if (!observed || !reference || ![observed.value, reference.value].every(Number.isFinite)) return unavailable('Missing or invalid value');
  const dimension = sample => [sample.currency ?? '', sample.unit ?? ''];
  const [currency, unit] = dimension(observed), [otherCurrency, otherUnit] = dimension(reference);
  if (![currency, unit, otherCurrency, otherUnit].every(value => typeof value === 'string') ||
      currency && !/^[A-Z]{3}$/.test(currency) || otherCurrency && !/^[A-Z]{3}$/.test(otherCurrency) ||
      !currency && !unit.trim() || currency !== otherCurrency || unit !== otherUnit) return unavailable('Incompatible or unspecified currency/unit');
  const difference = observed.value - reference.value;
  const ratio = reference.value > 0 ? difference / reference.value : null;
  if (!Number.isFinite(difference) || ratio !== null && !Number.isFinite(ratio)) return unavailable('Comparison exceeds numeric range');
  return Object.freeze({ available: true, reason: ratio === null ? 'Percentage unavailable for non-positive reference' : '', difference, ratio });
}
