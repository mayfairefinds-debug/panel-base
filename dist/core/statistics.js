/** Two-sided normal approximation for the difference of independent proportions. */
export function compareRates(a, b) {
  for (const sample of [a, b]) if (!Number.isInteger(sample.trials) || sample.trials <= 0 || !Number.isInteger(sample.successes) || sample.successes < 0 || sample.successes > sample.trials) throw new TypeError('Invalid binomial sample');
  const rateA = a.successes / a.trials, rateB = b.successes / b.trials, difference = rateB - rateA, error = Math.sqrt(rateA * (1 - rateA) / a.trials + rateB * (1 - rateB) / b.trials);
  return Object.freeze({ rateA, rateB, difference, low: Math.max(-1, difference - 1.96 * error), high: Math.min(1, difference + 1.96 * error), confidence: .95, method: 'Normal approximation; independent samples', sufficient: [a, b].every(sample => sample.successes >= 10 && sample.trials - sample.successes >= 10) });
}
