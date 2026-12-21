/** Optional preview only: no real account, balance, checkout or network payment. */
export async function exerciseMonetizationPreview(page, baseURL, artifact) {
  const assert = (value, message) => { if (!value) throw new Error(message); };
  await page.goto(`${baseURL}/`); await page.waitForFunction(() => document.querySelector('#startup-status').hidden);
  const toggle = page.locator('#monetization-preview'), launcher = page.locator('#wallet-launcher');
  assert(!await toggle.isChecked(), 'Monetization preview should default off');
  assert(!await launcher.isVisible(), 'Default-off preview exposed a wallet launcher');
  assert(await page.locator('#monetization-panel').count() === 0, 'Disabled preview was created on first run');
  await page.locator('#account-launcher').click();
  await page.getByRole('button', { name: 'Token & pack preview settings', exact: false }).click();
  await toggle.check();
  const panel = page.locator('#monetization-panel'), preview = panel.locator('[data-token-packs]');
  assert(await panel.getAttribute('open') !== null, 'Enabling preview did not open its panel');
  assert(await launcher.isVisible(), 'Enabled preview has no launcher');
  assert(await preview.locator('[data-token-pack]').count() === 3, 'Example packs missing');
  assert((await preview.locator('[data-wallet-status]').innerText()).includes('Not connected'), 'A fake spendable balance is displayed');
  assert(await preview.getByRole('button', { name: 'Checkout not configured' }).count() === 3, 'Checkout state missing');
  for (const button of await preview.getByRole('button', { name: 'Checkout not configured' }).all()) assert(await button.isDisabled(), 'Preview allows checkout');
  await page.waitForFunction(() => { const bounds = document.querySelector('#monetization-panel').getBoundingClientRect(); return bounds.left >= -1 && bounds.right <= innerWidth + 1; });
  if (artifact) await page.screenshot({ path: artifact('token-packs-default.png') });
  await page.evaluate(() => { window.tokenPreviewNode = document.querySelector('[data-token-packs]'); document.querySelector('#monetization-panel').dock('left'); });
  await page.locator('#layout-save').click();
  await page.reload(); await page.waitForFunction(() => document.querySelector('#startup-status').hidden);
  assert(await toggle.isChecked(), 'Preview preference did not survive reload');
  assert(await panel.getAttribute('edge') === 'left', 'Preview panel placement did not survive reload');
  await page.evaluate(() => { window.tokenPreviewNode = document.querySelector('[data-token-packs]'); });
  // Bring settings forward before operating a covered native control.
  await page.evaluate(() => { const settings = document.querySelector('#inspector'); if (!settings.hasAttribute('open')) settings.toggle(); else settings.raise(); });
  await toggle.uncheck();
  assert(!await launcher.isVisible() && !await panel.isVisible(), 'Disabling left the preview visible');
  assert(await page.locator('#panel-list').getByRole('button', { name: 'Tokens & packs / preview' }).count() === 0, 'Disabled preview can be reopened from Tools');
  // Reset layout must not override feature visibility.
  await page.locator('#reset').click();
  assert(!await panel.isVisible(), 'Layout reset enabled a disabled module');
  await page.evaluate(() => { const p = document.querySelector('#inspector'); if (!p.hasAttribute('open')) p.toggle(); });
  await toggle.check();
  assert(await page.evaluate(() => window.tokenPreviewNode === document.querySelector('[data-token-packs]')), 'Toggling replaced the widget');
  // A host can extend the catalog atomically, with arbitrary resource IDs.
  await preview.evaluate(node => {
    node.configure({ catalog: { resources: [{ id: 'exports', label: 'Document exports', kind: 'consumable' }], packs: [{ id: 'custom', title: 'Host extension example', contents: [{ resourceId: 'exports', quantity: 12 }], priceLabel: null }] } });
    const before = node.catalog;
    try { node.configure({ catalog: { resources: [], packs: [{ id: 'invalid', contents: [] }] } }); } catch {}
    if (node.catalog !== before) throw new Error('Invalid catalog update was not atomic');
  });
  assert((await preview.innerText()).includes('12 Document exports'), 'Host-defined bundle did not render');
  assert(await preview.getByRole('button', { name: 'Checkout not configured' }).isDisabled(), 'Custom catalog enabled checkout');
  if (artifact) await page.screenshot({ path: artifact('token-packs-desktop.png') });
  assert(await page.evaluate(() => {
    const snapshot = JSON.parse(localStorage.getItem('base-workspace-v1'));
    return snapshot.monetizationPreview === true && !Object.hasOwn(snapshot, 'balance') && !Object.hasOwn(snapshot, 'catalog') && !JSON.stringify(snapshot).includes('Host extension example');
  }), 'Catalog or fake financial state leaked into layout storage');
  await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(200);
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'Monetization mobile overflow');
  if (artifact) await page.screenshot({ path: artifact('token-packs-mobile.png') });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.evaluate(() => { const settings = document.querySelector('#inspector'); if (!settings.hasAttribute('open')) settings.toggle(); else settings.raise(); });
  await toggle.uncheck(); await page.reload(); await page.waitForFunction(() => document.querySelector('#startup-status').hidden);
  assert(!await toggle.isChecked() && !await panel.isVisible() && !await launcher.isVisible(), 'Disabled preview reappeared on reload');
  await page.evaluate(() => { const settings = document.querySelector('#inspector'); if (!settings.hasAttribute('open')) settings.toggle(); else settings.raise(); });
  await toggle.check();
  assert(await panel.getAttribute('edge') === 'left', 'Disabled/reloaded preview lost its saved placement');
  await page.evaluate(async () => {
    const { createTokenPacks } = await import('/components/token-packs.js');
    const node = createTokenPacks();
    if (node.enabled) throw new Error('Reusable preview did not default off');
    node.dispose(); node.configure({ enabled: true });
    if (node.enabled) throw new Error('Disposed preview accepted updates');
  });
}
