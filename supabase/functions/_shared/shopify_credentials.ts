export function readShopifyCredentials(read: (name: string) => string | undefined = (name) => Deno.env.get(name)) {
  const first = (names: string[]) => names.map((name) => read(name)?.trim()).find((value) => !!value) ?? "";
  return {
    clientId: first(["SHOPIFY_CLIENT_ID", "SHOPIFY_API_KEY"]),
    clientSecret: first(["SHOPIFY_CLIENT_SECRET", "SHOPIFY_API_SECRET", "SHOPIFY_API_SECRET_KEY"]),
    accessToken: first(["SHOPIFY_ADMIN_ACCESS_TOKEN", "SHOPIFY_ACCESS_TOKEN"]),
  };
}
