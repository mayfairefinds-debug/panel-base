// Emits a reversible verification bundle; does not connect or apply a migration.
import {readFile} from 'node:fs/promises';
const files=['supabase/migrations/20261116153329_merchant_shopify_oauth.sql','supabase/migrations/20261116153330_merchant_prepaid.sql','supabase/tests/merchant-prepaid.sql','supabase/tests/merchant-shopify-oauth.sql'];
const sql=await Promise.all(files.map(path=>readFile(new URL('../'+path,import.meta.url),'utf8')));
process.stdout.write('begin;\n'+sql.join('\n')+'\nrollback;\n');
