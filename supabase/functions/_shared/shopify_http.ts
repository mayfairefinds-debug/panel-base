// Never include upstream response bodies: token responses can contain credentials.
export async function readShopifyJson(response: Response, step: string, shop: string): Promise<Record<string, any>> {
  const text = await response.text();
  try {
    const data = JSON.parse(text);
    if (data && typeof data === "object" && !Array.isArray(data)) return data;
  } catch {
    // Shopify can return an HTML error or login page before reaching its API.
  }
  const advice = response.status === 404
    ? "Check this workspace connection uses the store's myshopify.com address."
    : response.status >= 300 && response.status < 400
    ? "Shopify redirected the API request. Check the store domain and install the inventory API app on that store."
    : response.status === 401 || response.status === 403
    ? "Check that the inventory API app is installed on this store and its Client ID and secret belong to that app."
    : "Check the store domain and inventory API app installation in Shopify.";
  throw new Error(`${step} at ${shop} returned a non-JSON response (HTTP ${response.status}). ${advice}`);
}
