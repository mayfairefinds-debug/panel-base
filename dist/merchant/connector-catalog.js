/** Supported adapters only. Adding an entry requires its server adapter and verified fields. */
export const connectorCatalog=Object.freeze([
 Object.freeze({id:'shopify',label:'Shopify',methods:[{value:'client_credentials',label:'Installed app Client ID and secret'},{value:'access_token',label:'Existing Admin API token'}],help:'Your installed Shopify app needs write_products, write_inventory, read_locations and write_publications. Client credentials apply to stores in your own Shopify organization.'}),
 Object.freeze({id:'whatnot',label:'Whatnot',methods:[{value:'personal_token',label:'Personal access token'}],help:'Create a Whatnot personal access token with read:shows to read existing shows.'}),
]);
