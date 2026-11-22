// Keep evidence matching independent of prompts and network calls.
export function canonicalSourceUrl(value: string): string | null {
  try {
    const url = new URL(value);
    if (!['http:', 'https:'].includes(url.protocol)) return null;
    url.hash = '';
    for (const key of [...url.searchParams.keys()]) {
      if (/^utm_/i.test(key) || ['gclid', 'fbclid'].includes(key)) url.searchParams.delete(key);
    }
    url.searchParams.sort();
    url.pathname = url.pathname.replace(/\/+$/, '') || '/';
    return url.href;
  } catch { return null; }
}

export function collectSourceUrls(response: Record<string, any>): Set<string> {
  const urls = new Set<string>();
  const add = (value: string) => {
    const url = canonicalSourceUrl(value);
    if (url) urls.add(url);
  };
  for (const output of response.output ?? []) {
    if (output.type === 'web_search_call') {
      for (const source of output.action?.sources ?? []) add(source.url);
    }
    for (const content of output.content ?? []) {
      for (const annotation of content.annotations ?? []) {
        if (annotation.type === 'url_citation') add(annotation.url);
      }
    }
  }
  return urls;
}

export function verifiedPricingSources(sources: unknown, retrievedUrls: Set<string>): Array<Record<string, any>> {
  return (Array.isArray(sources) ? sources : []).filter((source) => {
    const url = canonicalSourceUrl(source.url);
    return url && retrievedUrls.has(url);
  }).slice(0, 12);
}

export function hasUsablePricing(result: Record<string, any>, sources: Array<Record<string, any>>): boolean {
  return typeof result.suggested_price === 'number' &&
    Number.isFinite(result.suggested_price) && result.suggested_price > 0 &&
    sources.some((source) =>
      ['completed_sale', 'active_asking'].includes(source.price_type) &&
      typeof source.price === 'number' && Number.isFinite(source.price) && source.price > 0);
}

// A deterministic floor from eligible comparisons, never the model's preferred
// high-end match. URL retrieval does not itself prove product comparability.
export function pricingPool(sources: Array<Record<string, any>>): Array<Record<string, any>> {
  const eligible = sources.filter((source) => source.comparable === true &&
    source.currency === 'USD' && ['completed_sale', 'active_asking'].includes(source.price_type) &&
    typeof source.price === 'number' && Number.isFinite(source.price) && source.price > 0);
  const sold = eligible.filter(source => source.price_type === 'completed_sale');
  return sold.length ? sold : eligible;
}
export function lowestSupportedPrice(sources: Array<Record<string, any>>): number | null {
  const prices = pricingPool(sources).map((source) => Math.round(source.price * 100));
  return prices.length ? Math.min(...prices) / 100 : null;
}

export function lowestPricingSummary(sources: Array<Record<string, any>>): string {
  const price = lowestSupportedPrice(sources);
  if (price === null) return 'No supported USD comparable price. Optional observations may improve identification.';
  const source = pricingPool(sources).find((entry) => entry.comparable === true && entry.currency === 'USD' &&
    ['completed_sale', 'active_asking'].includes(entry.price_type) &&
    Math.round(entry.price * 100) === Math.round(price * 100));
  const basis = source?.price_type === 'completed_sale' ? 'reported completed sale' : 'asking listing, not a completed sale';
  return `Initial price: lowest supported comparable, $${price.toFixed(2)} USD (${basis}). ` +
    `Match: ${String(source?.title ?? '').slice(0, 200)}. ${String(source?.notes ?? '').slice(0, 800)} ` +
    'Comparability is AI assessed, not an authentication or appraisal. Record optional tests and retry to refine the comparison.';
}


