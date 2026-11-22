import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { shopifyGraphql as providerGraphql } from "./shopify_api.ts";

export const stockVariantQuery = `query MayFaireStockVariant($id: ID!) {
  productVariant(id: $id) { id inventoryPolicy inventoryItem { id tracked
    inventoryLevels(first: 100) { nodes { location { id } quantities(names: ["available"]) { name quantity } } pageInfo { hasNextPage } }
  } }
}`;
export const stockLocationsQuery = `query MayFaireStockLocations {
  locations(first: 50) { nodes { id name isActive fulfillsOnlineOrders } }
}`;
export const trackVariantMutation = `mutation TrackMayFaireStock($productId: ID!, $variants: [ProductVariantsBulkInput!]!) {
  productVariantsBulkUpdate(productId: $productId, variants: $variants) {
    productVariants { id } userErrors { field message }
  }
}`;
export const setInitialStockMutation = `mutation InitializeMayFaireStock($input: InventorySetQuantitiesInput!, $key: String!) {
  inventorySetQuantities(input: $input) @idempotent(key: $key) {
    inventoryAdjustmentGroup { createdAt } userErrors { field message }
  }
}`;

interface StockVariant {
  id: string;
  inventoryPolicy: string;
  inventoryItem: { id: string; tracked: boolean; inventoryLevels: {
    nodes: Array<{ location: { id: string }; quantities: Array<{ name: string; quantity: number }> }>;
    pageInfo: { hasNextPage: boolean };
  } };
}
export interface StockItem { id: string; workspace_id: string; quantity: number; status: string; sku?: string }

export function stockQuantity(variant: StockVariant): number | null {
  if (!variant.inventoryItem.tracked) return null;
  if (variant.inventoryItem.inventoryLevels.pageInfo.hasNextPage) throw new Error("Too many stock locations to summarize safely.");
  return variant.inventoryItem.inventoryLevels.nodes.reduce((sum, level) =>
    sum + (level.quantities.find((value) => value.name === "available")?.quantity ?? 0), 0);
}

function checkErrors(result: { userErrors?: Array<{ message: string }> }, step: string) {
  if (result.userErrors?.length) throw new Error(`${step}: ${result.userErrors.map((error) => error.message).join("; ")}`);
}

export async function readStockVariant(shop: string, token: string, variantId: string, authorize?:()=>Promise<void>): Promise<StockVariant> {
  const result = await providerGraphql<{ productVariant: StockVariant | null }>(shop, token, stockVariantQuery, { id: variantId },authorize);
  if (!result.productVariant) throw new Error("This Shopify variant no longer exists. Check the listing in Shopify.");
  return result.productVariant;
}

export async function saveStockSnapshot(admin: SupabaseClient, item: StockItem, variant: StockVariant, connected = true) {
  const available = connected ? stockQuantity(variant) : null;
  const { error } = await admin.from("inventory_items").update({
    shopify_available_quantity: available,
    shopify_stock_tracked: connected && variant.inventoryItem.tracked,
    shopify_stock_checked_at: new Date().toISOString(),
  }).eq("workspace_id", item.workspace_id).eq("id", item.id).neq("status", "archived");
  if (error) throw error;
  return available;
}

export async function initializeShopifyStock(admin: SupabaseClient, shop: string, token: string,
  item: StockItem, productId: string, variantId: string, authorize?:()=>Promise<void>) {
  const shopifyGraphql=<T>(s:string,t:string,q:string,v:Record<string,unknown>)=>providerGraphql<T>(s,t,q,v,authorize);
  await authorize?.();
  const { data: mapping, error: mappingError } = await admin.from("shopify_product_mappings")
    .select("stock_initialized_at, shopify_location_gid, stock_initialization").eq("workspace_id", item.workspace_id).eq("item_id", item.id).single();
  if (mappingError) throw mappingError;
  let variant = await readStockVariant(shop, token, variantId,authorize);
  // Never set stock again after initialization; orders may already have reduced it.
  if (mapping.stock_initialized_at) {
    if (!variant.inventoryItem.tracked) {
      const repaired = await shopifyGraphql<{ productVariantsBulkUpdate: { userErrors: Array<{ message: string }> } }>(shop, token, trackVariantMutation, {
        productId, variants: [{ id: variantId, inventoryPolicy: "DENY", inventoryItem: { tracked: true } }],
      });
      checkErrors(repaired.productVariantsBulkUpdate, "Reconnecting stock tracking failed");
      variant = await readStockVariant(shop, token, variantId,authorize);
    }
    return saveStockSnapshot(admin, item, variant);
  }
  if (!Number.isInteger(item.quantity) || item.quantity < 0 || item.quantity > 1000000) throw new Error("Quantity must be a whole number from 0 to 1000000.");

  const locations = await shopifyGraphql<{ locations: { nodes: Array<{ id: string; name: string; isActive: boolean; fulfillsOnlineOrders: boolean }> } }>(shop, token, stockLocationsQuery, {});
  const eligible = locations.locations.nodes.filter((location) => location.isActive && location.fulfillsOnlineOrders);
  const location = eligible.length === 1 ? eligible[0] : undefined;
  if (!location) throw new Error("This store must have one eligible stock location for initial publication. Multiple locations require an explicit workspace location setting before publishing.");
  let preserveExisting = !mapping.stock_initialization && item.status === "published" && variant.inventoryItem.tracked;
  let plan = mapping.stock_initialization;
  if (!preserveExisting && !plan) {
    const level = variant.inventoryItem.inventoryLevels.nodes.find((level) => level.location.id === location.id);
    const current = level?.quantities.find((quantity) => quantity.name === "available")?.quantity ?? 0;
    const proposed = { inventoryItemId: variant.inventoryItem.id, locationId: location.id, quantity: item.quantity, changeFromQuantity: current, created_at: new Date().toISOString() };
    const { error: planError } = await admin.from("shopify_product_mappings").update({ stock_initialization: proposed })
      .eq("workspace_id", item.workspace_id).eq("item_id", item.id).is("stock_initialization", null);
    if (planError) throw planError;
    const { data: stored, error: readError } = await admin.from("shopify_product_mappings").select("stock_initialization")
      .eq("workspace_id", item.workspace_id).eq("item_id", item.id).single();
    if (readError) throw readError;
    plan = stored.stock_initialization;
    if (!plan) throw new Error("Could not save the initial stock count. Retry connecting stock.");
  }
  // Shopify's replay cache expires. After a long interruption, adopt current stock
  // rather than risk replaying an old count over intervening sales.
  if (plan && (!plan.created_at || Date.now() - Date.parse(plan.created_at) > 20 * 60 * 60 * 1000)) {
    if (!variant.inventoryItem.tracked) throw new Error("Stock setup was interrupted too long ago to replay safely. Check the quantity in Shopify and enable tracking there, then reconnect.");
    preserveExisting = true;
  }
  const updated = await shopifyGraphql<{ productVariantsBulkUpdate: { userErrors: Array<{ message: string }> } }>(shop, token, trackVariantMutation, {
    productId, variants: [{ id: variantId, inventoryPolicy: "DENY", inventoryItem: { tracked: true, sku: item.sku || `MF-${item.id.replaceAll("-", "").toUpperCase()}` } }],
  });
  checkErrors(updated.productVariantsBulkUpdate, "Enabling stock tracking failed");
  if (!preserveExisting) {
    const { created_at: _createdAt, ...quantityPlan } = plan;
    const initialized = await shopifyGraphql<{ inventorySetQuantities: { userErrors: Array<{ message: string }> } }>(shop, token, setInitialStockMutation, {
      key: `mayfaire-stock-init-${item.id}`,
      input: { name: "available", reason: "correction", referenceDocumentUri: `gid://mayfaire/InventoryItem/${item.id}`,
        quantities: [quantityPlan] },
    });
    checkErrors(initialized.inventorySetQuantities, "Setting initial stock failed");
  }
  const { error } = await admin.from("shopify_product_mappings").update({
    stock_initialized_at: new Date().toISOString(), shopify_inventory_item_gid: variant.inventoryItem.id,
    shopify_location_gid: location.id,
  }).eq("workspace_id", item.workspace_id).eq("item_id", item.id);
  if (error) throw error;
  variant = await readStockVariant(shop, token, variantId,authorize);
  return saveStockSnapshot(admin, item, variant);
}
