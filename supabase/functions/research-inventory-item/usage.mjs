// Standard USD rates checked 2026-11-05. This is an estimate, not invoice reconciliation.
export function aiUsage(response) {
  const usage = response?.usage; if (!response?.id || !usage || !Number.isFinite(usage.input_tokens) || !Number.isFinite(usage.output_tokens)) return null;
  const input = Math.max(0, usage.input_tokens), output = Math.max(0, usage.output_tokens), cached = Math.min(input, Math.max(0, usage.input_tokens_details?.cached_tokens || 0));
  const searches = (response.output || []).filter(v => v.type === 'web_search_call').length;
  const known = /^gpt-4\.1-mini(?:-|$)/.test(response.model || '');
  const estimated = known ? ((input - cached) * .4 + cached * .1 + output * 1.6 + searches * 8000 * .4) / 1000000 + searches * .01 : null;
  return { response_id: response.id, model: String(response.model || 'unknown'), input_tokens: input, cached_tokens: cached, output_tokens: output, web_search_calls: searches,
    estimated_cost_usd: estimated, pricing_basis: known ? 'estimate-2026-11-05: reported tokens + $0.01/search + fixed 8000 search-content input tokens/search; not invoice reconciled' : 'Model rate unavailable; token usage recorded without a dollar estimate' };
}

