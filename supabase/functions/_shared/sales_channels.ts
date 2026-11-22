import { shopifyGraphql } from './shopify_api.ts';
import { catalogFromPublications } from './sales_plan.mjs';

export const channelQuery = `query MayFaireChannelCatalog($after: String) {
  shop { name currencyCode }
  publications(first: 50, after: $after) {
    nodes { id channels(first: 50) { nodes { name handle } pageInfo { hasNextPage endCursor } } }
    pageInfo { hasNextPage endCursor }
  }
}`;
export const channelProductQuery = `query MayFaireChannelProduct($id: ID!, $publicationId: ID!) {
  product(id: $id) { id status publishedOnPublication(publicationId: $publicationId) }
}`;
export const channelPricesMutation = `mutation MayFaireWhatnotPrices($metafields: [MetafieldsSetInput!]!) {
  metafieldsSet(metafields: $metafields) { metafields { namespace key value } userErrors { field message } }
}`;
export async function loadChannelCatalog(shop: string, token: string, authorize?:()=>Promise<void>) {
  const publications = []; let after: string | null = null; let shopInfo;
  for (let page = 0; page < 10; page++) {
    const data: any = await shopifyGraphql(shop, token, channelQuery, { after },authorize);
    shopInfo = data.shop;
    for (const publication of data.publications.nodes) {
      if (publication.channels?.pageInfo.hasNextPage) throw new Error('Too many channels in one publication to resolve destinations safely.');
      publications.push(publication);
    }
    if (!data.publications.pageInfo.hasNextPage) return { shop: shopInfo, channels: catalogFromPublications(publications) };
    after = data.publications.pageInfo.endCursor;
  }
  throw new Error('Too many Shopify publications to resolve destinations safely.');
}
