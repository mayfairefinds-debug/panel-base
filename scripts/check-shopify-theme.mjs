import {createRequire} from 'node:module';
import {writeFile, mkdir} from 'node:fs/promises';
import {buildShopifyTheme, projectRoot} from './build-shopify-theme.mjs';
import {join} from 'node:path';

const modulePath = process.env.PANEL_THEME_CHECK_MODULE;
if (!modulePath) throw Error('Set PANEL_THEME_CHECK_MODULE to the absolute path of @shopify/theme-check-node (development tool only). This command checks locally; it does not upload source.');
const {themeCheckRun} = createRequire(import.meta.url)(modulePath);
const receipt = await buildShopifyTheme();
const messages = [];
const result = await themeCheckRun(receipt.theme, undefined, message => messages.push(message));
const report = {release: receipt.id, loadedFiles: result.theme.length, offenses: result.offenses, docsFallback: messages.some(message => message.includes('fallback')), hostedValidation: false};
await mkdir(join(projectRoot, '.local/shopify-theme-2026-11-19'), {recursive: true});
await writeFile(join(projectRoot, '.local/shopify-theme-2026-11-19/theme-check.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
if (!result.theme.length || result.offenses.length) process.exitCode = 1;
