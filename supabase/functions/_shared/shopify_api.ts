import { readShopifyJson } from './shopify_http.ts';
const apiVersion='2026-10';
// Requests are authorized against the owning connection immediately before every provider call.
export async function shopifyGraphql<T>(shop:string,token:string,query:string,variables:Record<string,unknown>,authorize?:()=>Promise<void>):Promise<T>{
 await authorize?.();
 const response=await fetch(`https://${shop}/admin/api/${apiVersion}/graphql.json`,{method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json','X-Shopify-Access-Token':token},redirect:'manual',signal:AbortSignal.timeout(30000),body:JSON.stringify({query,variables})});
 const body=await readShopifyJson(response,'Shopify product API',shop);
 if(!response.ok||body.errors?.length)throw new Error('Shopify could not complete the inventory operation. Check the connection and refresh before retrying.');
 await authorize?.();return body.data as T;
}
