export function sizeReading(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const text = value => typeof value === 'string' && value.trim() ? value.trim().slice(0, 120) : null;
  const result = { method: ['scale', 'label', 'unreadable'].includes(raw.method) ? raw.method : 'unreadable',
    scale: text(raw.scale), value: text(raw.value), lower_mark: text(raw.lower_mark), upper_mark: text(raw.upper_mark),
    confidence: ['high', 'medium', 'low'].includes(raw.confidence) ? raw.confidence : 'low', notes: text(raw.notes) || '' };
  if (result.confidence === 'low' || result.method === 'unreadable' || !result.scale) result.value = null;
  if (result.method === 'scale') {
    const [lower, upper, value] = [result.lower_mark, result.upper_mark, result.value].map(v => v === null ? NaN : Number(v));
    if (![lower, upper, value].every(Number.isFinite) || upper <= lower || upper - lower > 1.01 || value < lower || value > upper) result.value = null;
  }
  if (result.method === 'label' && /^(925|\d{1,2}\s*K)$/i.test(result.value || '')) result.value = null;
  return result;
}

