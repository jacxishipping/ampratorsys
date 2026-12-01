import { expect, test, type Page } from '@playwright/test';

const notification = {
  id: 'shipment-update',
  title: 'Container assigned to your vehicle shipment',
  description: 'Your vehicle is ready for ocean transit. Container reference: ABCD1234567890ABCDEFGHIJKLMNOPQRSTUVWXYZ.',
  type: 'INFO',
  origin: 'direct',
  createdAt: '2026-12-01T10:00:00Z',
  read: false,
  sender: { id: 'dispatcher', name: null, email: 'shipping-operations-with-a-long-email@example.com', role: 'admin' },
};

async function openWorkspace(page: Page) {
  const user = { id: 'notification-review', name: 'Shipping Operations', email: 'operations@example.com', role: 'admin', image: null };
  await page.route('**/api/**', (route) => {
    const pathname = new URL(route.request().url()).pathname;
    if (pathname === '/api/notifications/stream') {
      return route.fulfill({ status: 200, contentType: 'text/event-stream', body: ': connected\n\n' });
    }
    const json = pathname === '/api/auth/session'
      ? { user, expires: '2030-01-01T00:00:00Z' }
      : pathname === '/api/profile'
        ? { user: { ...user, createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z' } }
        : { data: [], unreadCount: 0 };
    return route.fulfill({ json });
  });
}

for (const width of [375, 768, 1440]) {
  test(`notifications fit ${width}px, trap focus and restore their trigger`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 667 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openWorkspace(page);
    let markReadRequests = 0;
    let read = false;
    await page.route('**/api/notifications', (route) => {
      if (route.request().method() === 'PATCH') {
        markReadRequests++;
        read = true;
        return route.fulfill({ json: { success: true } });
      }
      return route.fulfill({ json: { data: [{ ...notification, read }], unreadCount: read ? 0 : 1 } });
    });
    await page.goto('/dashboard/profile', { waitUntil: 'domcontentloaded' });
    const trigger = page.getByRole('button', { name: /^Notifications/ });
    await expect(trigger).toBeVisible({ timeout: 60_000 });
    await expect(trigger).toHaveAccessibleName('Notifications, 1 unread');
    await trigger.click();
    const dialog = page.getByRole('dialog', { name: 'Notifications', exact: true });
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveAttribute('aria-modal', 'true');
    const panel = dialog.locator('[data-drawer-panel]');
    const bounds = await panel.boundingBox();
    expect(bounds!.x).toBeGreaterThanOrEqual(0);
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(width);
    expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(667);
    expect(await panel.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
    expect(await page.evaluate(() => document.documentElement.style.overflow === 'hidden')).toBe(true);

    const row = dialog.getByRole('button', { name: /^Container assigned to your vehicle shipment/ });
    await row.focus();
    await page.keyboard.press('Enter');
    await expect(row).not.toContainText('(unread)');
    await page.keyboard.press('Enter');
    await expect.poll(() => markReadRequests).toBe(1);
    const remove = dialog.getByRole('button', { name: /^Delete notification:/ });
    const removeBounds = await remove.boundingBox();
    expect(removeBounds!.width).toBeGreaterThanOrEqual(44);
    expect(removeBounds!.height).toBeGreaterThanOrEqual(44);
    await remove.focus();
    await page.keyboard.press('Tab');
    await expect(dialog.getByRole('button', { name: 'Close drawer' })).toBeFocused();
    await page.screenshot({ path: testInfo.outputPath(`notifications-${width}.png`) });
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(trigger).toBeFocused();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}

test('notification failures show recovery and retry reaches the empty state', async ({ page }) => {
  await openWorkspace(page);
  let fail = true;
  await page.route('**/api/notifications', (route) => fail
    ? route.fulfill({ status: 503, json: {} })
    : route.fulfill({ json: { data: [], unreadCount: 0 } }));
  await page.goto('/dashboard/profile', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Notifications', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Notifications', exact: true });
  await expect(dialog.getByRole('alert')).toContainText('Unable to load notifications');
  await expect(dialog.getByText('No notifications yet')).toHaveCount(0);
  fail = false;
  await dialog.getByRole('button', { name: 'Try again', exact: true }).click();
  await expect(dialog.getByText('No notifications yet')).toBeVisible();
  await expect(dialog.getByRole('alert')).toHaveCount(0);
});

test('failed notification deletion restores the item and reports the problem', async ({ page }) => {
  await openWorkspace(page);
  await page.route('**/api/notifications?**', (route) => route.fulfill({ status: 503, json: {} }));
  await page.route('**/api/notifications', (route) => route.fulfill({ json: { data: [notification], unreadCount: 1 } }));
  await page.goto('/dashboard/profile', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Notifications, 1 unread', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Notifications', exact: true });
  await dialog.getByRole('button', { name: /^Delete notification:/ }).click();
  await expect(dialog.getByRole('button', { name: /^Container assigned/ })).toBeVisible();
  await expect(page.getByText('Failed to delete notification').first()).toBeVisible();
});
