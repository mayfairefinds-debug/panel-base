/** An outdated module must show recovery instructions without clearing user data. */
export async function exerciseStartupRecovery(page, baseURL) {
  const assert = (value, message) => { if (!value) throw new Error(message); };
 const response = await page.goto(`${baseURL}/`);
 assert(response.headers()['cache-control'] === 'no-store', 'HTML caching still enabled');
 await page.waitForFunction(() => document.querySelector('#startup-status').hidden);
 await page.locator('#note').fill('Retain startup recovery draft');
 await page.route('**/core/layout.js', route => route.fulfill({ contentType: 'text/javascript', body: 'export const PANEL_EDGES = []; export const clampPosition = () => ({x:0,y:0}); export const normalizePanel = () => null;' }));
 await page.reload();
 await page.waitForFunction(() => document.querySelector('#startup-status').textContent.includes('could not start'));
 assert(await page.locator('#startup-status').isVisible(), 'Module linking failure left a blank page');
 assert(await page.evaluate(() => JSON.parse(localStorage.getItem('base-workspace-v1')).note) === 'Retain startup recovery draft', 'Failure changed saved draft');
 await page.unroute('**/core/layout.js'); await page.reload();
 await page.waitForFunction(() => document.querySelector('#startup-status').hidden);
 assert(await page.locator('#note').inputValue() === 'Retain startup recovery draft', 'Recovery lost draft');
 await page.reload(); await page.waitForFunction(() => document.querySelector('#startup-status').hidden);
 assert(await page.locator('base-panel').count() === 17, 'Warm reload lost panels');
}
