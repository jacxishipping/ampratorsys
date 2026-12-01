import { expect, test, type Page } from '@playwright/test';

async function openWorkspace(page: Page) {
  const user = {
    id: 'header-review',
    name: 'Shipping Operations',
    email: 'shipping-operations-with-a-long-email@example.com',
    role: 'admin',
    image: null,
  };
  await page.route('**/api/**', (route) => {
    const pathname = new URL(route.request().url()).pathname;
    const json = pathname === '/api/auth/session'
      ? { user, expires: '2030-01-01T00:00:00Z' }
      : pathname === '/api/profile'
        ? { user: { ...user, createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z' } }
        : { notifications: [], unreadCount: 0 };
    return route.fulfill({ json });
  });
  await page.goto('/dashboard/profile', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('button', { name: 'Account profile', exact: true })).toBeVisible({ timeout: 60_000 });
}

async function expectInsideViewport(page: Page, selector: string) {
  const bounds = await page.locator(selector).boundingBox();
  const viewport = page.viewportSize()!;
  expect(bounds).not.toBeNull();
  expect(bounds!.x).toBeGreaterThanOrEqual(0);
  expect(bounds!.y).toBeGreaterThanOrEqual(0);
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(viewport.width);
  expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(viewport.height);
}

test('quick actions support keyboard navigation, dismissal and trigger toggling', async ({ page }) => {
  await openWorkspace(page);
  const trigger = page.getByRole('button', { name: 'Quick Actions', exact: true });
  await trigger.focus();
  await page.keyboard.press('ArrowDown');
  const menu = page.getByRole('menu', { name: 'Quick Actions', exact: true });
  await expect(menu).toBeVisible();
  await expect(menu.getByRole('menuitem', { name: 'New Shipment', exact: true })).toHaveAttribute('data-focus');
  await page.keyboard.press('ArrowDown');
  await expect(menu.getByRole('menuitem', { name: 'New Container', exact: true })).toHaveAttribute('data-focus');
  await page.keyboard.press('End');
  await expect(menu.getByRole('menuitem', { name: /Export Shipments/ })).toHaveAttribute('data-focus');
  await page.keyboard.press('Escape');
  await expect(menu).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await trigger.click();
  await expect(menu).toBeVisible();
  await trigger.click();
  await expect(menu).toHaveCount(0);
});

test('mobile account menu wraps long details and exposes keyboard-operable links', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await openWorkspace(page);
  const trigger = page.getByRole('button', { name: 'Account profile', exact: true });
  await trigger.focus();
  await page.keyboard.press('ArrowDown');
  const menu = page.getByRole('menu', { name: 'Account profile', exact: true });
  await expect(menu.getByRole('menuitem', { name: 'Profile', exact: true })).toHaveAttribute('data-focus');
  await page.keyboard.press('ArrowDown');
  await expect(menu.getByRole('menuitem', { name: 'Settings', exact: true })).toHaveAttribute('data-focus');
  await expectInsideViewport(page, '[role="menu"]');
  expect(await menu.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath('account-menu-mobile.png') });
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
  await trigger.click();
  await expect(menu).toBeVisible();
  await trigger.click();
  await expect(menu).toHaveCount(0);
});

for (const width of [375, 768, 1024, 1440]) {
  test(`dashboard search fits a short ${width}px viewport and restores focus`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 600 });
    await openWorkspace(page);
    const trigger = page.getByRole('button', { name: width < 640 ? 'Search' : 'Search or run command', exact: true });
    await trigger.click();
    const dialog = page.getByRole('dialog', { name: 'Global Command Menu', exact: true });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('combobox')).toBeFocused();
    await expectInsideViewport(page, '[data-headlessui-state][role="dialog"]');
    await expectInsideViewport(page, '[cmdk-root]');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await expect(dialog).toHaveAttribute('aria-modal', 'true');
    const close = dialog.getByRole('button', { name: 'Close search', exact: true });
    await close.focus();
    await page.keyboard.press('Tab');
    await expect(dialog.getByRole('combobox')).toBeFocused();
    await page.screenshot({ path: testInfo.outputPath(`search-${width}.png`) });
    await close.click();
    await expect(dialog).toHaveCount(0);
    await expect(trigger).toBeFocused();
  });
}

test('action prefix filters commands without fetching records', async ({ page }) => {
  await openWorkspace(page);
  const requests: string[] = [];
  page.on('request', (request) => {
    if (/\/api\/(shipments|containers)\?/.test(request.url())) requests.push(request.url());
  });
  await page.getByRole('button', { name: 'Search or run command', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Global Command Menu', exact: true });
  await dialog.getByRole('combobox').fill('> compact');
  await expect(dialog.getByRole('option', { name: /Switch to Compact Theme/ })).toBeVisible();
  await expect(dialog.getByRole('option', { name: 'Shipments', exact: true })).toHaveCount(0);
  await expect(dialog.getByRole('status')).toBeEmpty();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  expect(requests).toHaveLength(0);
});

test('record search keeps server matches and replaces stale results with a recoverable error', async ({ page }) => {
  await openWorkspace(page);
  await page.route('**/api/shipments?**', (route) => {
    const search = new URL(route.request().url()).searchParams.get('search');
    return search === 'yard-reference'
      ? route.fulfill({ json: { shipments: [{ id: 'shipment-example', vehicleYear: 2024, vehicleMake: 'Toyota', vehicleModel: 'Corolla', vehicleVIN: 'TESTVIN12345678901', status: 'ON_HAND', user: { name: 'Dealer', email: 'dealer@example.com' } }] } })
      : route.fulfill({ status: 503, json: {} });
  });
  await page.route('**/api/containers?**', (route) => route.fulfill({ json: { containers: [] } }));
  await page.getByRole('button', { name: 'Search or run command', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Global Command Menu', exact: true });
  const input = dialog.getByRole('combobox');
  await input.fill('yard-reference');
  await expect(dialog.getByRole('option', { name: /2024 Toyota Corolla/ })).toBeVisible();
  await expect(dialog.locator('[cmdk-empty]')).toHaveCount(0);
  await input.fill('unavailable');
  await expect(dialog.getByRole('status')).toContainText('Some records couldn’t load');
  await expect(dialog.getByRole('option', { name: /2024 Toyota Corolla/ })).toHaveCount(0);
  await input.fill('yard-reference');
  await expect(dialog.getByRole('option', { name: /2024 Toyota Corolla/ })).toBeVisible();
  await expect(dialog.getByRole('status')).toBeEmpty();
});

test('shortening a pending search clears loading and ignores its late response', async ({ page }) => {
  await openWorkspace(page);
  let release!: () => void;
  const pending = new Promise<void>((resolve) => { release = resolve; });
  await page.route('**/api/shipments?**', async (route) => {
    await pending;
    await route.fulfill({ json: { shipments: [] } }).catch(() => {});
  });
  await page.route('**/api/containers?**', (route) => route.fulfill({ json: { containers: [] } }));
  await page.getByRole('button', { name: 'Search or run command', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Global Command Menu', exact: true });
  const input = dialog.getByRole('combobox');
  try {
    await input.fill('pending');
    await expect(dialog.getByRole('status')).toContainText('Searching shipments and containers');
    await input.fill('p');
    await expect(dialog.getByRole('status')).toBeEmpty();
  } finally {
    release();
  }
  await input.fill('> compact');
  await expect(dialog.getByRole('option', { name: /Switch to Compact Theme/ })).toBeVisible();
  await expect(dialog.getByRole('status')).toBeEmpty();
});
