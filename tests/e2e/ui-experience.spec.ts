import { expect, test, type Page } from '@playwright/test';

const trackingFixture = {
  containerNumber: 'TEST1234567',
  containerType: '40 ft',
  origin: 'New York, USA',
  destination: 'Herat, Afghanistan',
  currentLocation: 'Mersin, Türkiye',
  estimatedArrival: '2027-01-15T10:00:00Z',
  progress: 50,
  events: [],
  customerTracking: {
    currentStageKey: 'ocean',
    currentStageLabel: 'Ocean transit',
    summary: 'Your vehicle is on its way to the destination port.',
    progressPercent: 50,
    milestones: [
      { key: 'received', label: 'Vehicle received', description: 'Received at the origin yard.', state: 'complete', timestamp: '2026-12-01T10:00:00Z' },
      { key: 'ocean', label: 'Ocean transit to the destination port', description: 'Your shipment is in transit. Port and customs updates will appear here when available.', state: 'current', timestamp: '2026-12-02T10:00:00Z' },
      { key: 'delivery', label: 'Final delivery', description: 'Delivery to Herat, Afghanistan.', state: 'pending' },
    ],
  },
};

async function mockPublicApis(page: Page) {
  await page.route('**/api/settings/branding', (route) => route.fulfill({ json: {} }));
}

async function expectNoOverflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
}

async function expectActionInsideInput(page: Page, inputSelector: string, buttonName: string) {
  const input = await page.locator(inputSelector).boundingBox();
  const action = await page.getByRole('button', { name: buttonName, exact: true }).boundingBox();
  expect(input).not.toBeNull();
  expect(action).not.toBeNull();
  expect(action!.x).toBeGreaterThanOrEqual(input!.x);
  expect(action!.y).toBeGreaterThanOrEqual(input!.y - 1);
  expect(action!.x + action!.width).toBeLessThanOrEqual(input!.x + input!.width + 1);
  expect(action!.y + action!.height).toBeLessThanOrEqual(input!.y + input!.height + 1);
  expect(action!.height).toBeGreaterThanOrEqual(44);
}

test.beforeEach(async ({ page }) => {
  await mockPublicApis(page);
});

for (const width of [375, 768, 1024, 1440]) {
  test(`entry and tracking layouts remain usable at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/auth/signin', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { name: 'Sign In', exact: true })).toBeVisible();
    await expectActionInsideInput(page, '#password', 'Show password');
    await expectNoOverflow(page);
    await page.screenshot({ path: testInfo.outputPath(`sign-in-${width}.png`), fullPage: true });

    await page.goto('/tracking', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { name: 'Track your shipment' })).toBeVisible();
    await expectActionInsideInput(page, '#tracking-input', 'Scan barcode or QR code');
    await expect(page.locator('.skip-link')).not.toBeInViewport();
    await expectNoOverflow(page);
    await page.screenshot({ path: testInfo.outputPath(`tracking-${width}.png`), fullPage: true });
  });
}

test('sign-in guides missing fields and preserves code-login return context', async ({ page }) => {
  await page.goto('/auth/signin?callbackUrl=%2Fportal%2Fexample&portalId=example', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Sign In', exact: true }).click();
  await expect(page.locator('#email')).toBeFocused();
  await expect(page.locator('#email')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator('#sign-in-error [role="alert"]')).toContainText('Please enter your email');

  await page.locator('#email').fill('shipper@example.com');
  await page.getByRole('button', { name: 'Sign In', exact: true }).click();
  await expect(page.locator('#password')).toBeFocused();
  await page.locator('#password').fill('example-password');
  await page.getByRole('button', { name: 'Show password' }).click();
  await expect(page.locator('#password')).toHaveAttribute('type', 'text');
  await expect(page.getByRole('button', { name: 'Hide password' })).toHaveAttribute('aria-pressed', 'true');

  await page.locator('#email').fill('ABCD-1234');
  await expect(page.locator('#password')).toHaveCount(0);
  await expect(page.getByRole('status')).toContainText('No password needed');
  const codeLink = page.getByRole('link', { name: 'Login with 8-character code' });
  await expect(codeLink).toHaveAttribute('href', '/auth/simple-login?callbackUrl=%2Fportal%2Fexample&portalId=example');
});

test('code-login screen keeps the return URL and an accessible primary action', async ({ page }) => {
  await page.goto('/auth/simple-login?callbackUrl=%2Fdashboard%2Fshipments', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Login with Code' })).toBeVisible();
  const submit = page.getByRole('button', { name: 'Login with Code', exact: true });
  await expect(submit).toBeDisabled();
  await page.locator('#loginCode').fill('abcd1234');
  await expect(submit).toBeEnabled();
  await expect(page.locator('#login-code-hint')).toContainText('8/8');
  await expect(page.getByRole('link', { name: 'Back to Sign In' })).toHaveAttribute('href', '/auth/signin?callbackUrl=%2Fdashboard%2Fshipments');
});

test('tracking announces validation and provides a recoverable error', async ({ page }) => {
  await page.route('**/api/tracking', (route) => route.fulfill({ status: 404, json: { message: 'No shipment found. Check your number and try again.' } }));
  await page.goto('/tracking', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Track shipment', exact: true }).click();
  await expect(page.locator('#tracking-error')).toContainText('Enter a container or tracking number');
  await expect(page.locator('#tracking-input')).toBeFocused();
  await page.locator('#tracking-input').fill('UNKNOWN');
  await page.getByRole('button', { name: 'Track shipment', exact: true }).click();
  await expect(page.locator('#tracking-error')).toContainText('Check your number and try again');
  await expect(page.getByRole('link', { name: 'Contact our team', exact: true })).toBeVisible();
});

test('tracking shows loading, focuses results and fits long milestones on mobile', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  let releaseResponse!: () => void;
  const responseReady = new Promise<void>((resolve) => { releaseResponse = resolve; });
  await page.route('**/api/tracking', async (route) => {
    expect(route.request().postDataJSON()).toEqual({ trackNumber: 'TEST1234567', needRoute: true });
    await responseReady;
    await route.fulfill({ json: { tracking: trackingFixture } });
  });
  await page.goto('/tracking', { waitUntil: 'domcontentloaded' });
  await page.locator('#tracking-input').fill('TEST1234567');
  await page.getByRole('button', { name: 'Track shipment', exact: true }).click();
  try {
    await expect(page.getByRole('status')).toContainText('Looking up your shipment');
    await expect(page.getByRole('button', { name: 'Tracking…', exact: true })).toBeDisabled();
    await expect(page.getByRole('heading', { name: 'Need your tracking number?' })).toHaveCount(0);
  } finally {
    releaseResponse();
  }
  await expect(page.getByRole('heading', { name: 'Shipment status', exact: true })).toBeFocused();
  await expect(page.getByRole('heading', { name: 'Current: Ocean transit to the destination port' })).toBeVisible();
  await expect(page.locator('li[aria-current="step"]')).toContainText('Active');
  await expectNoOverflow(page);
  await page.screenshot({ path: testInfo.outputPath('tracking-mobile-results.png'), fullPage: true });
});

test('tracking share links preserve automatic lookup and RTL layout', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.route('**/api/tracking', (route) => route.fulfill({ json: { tracking: trackingFixture } }));
  await page.goto('/tracking?vin=TEST1234567&lang=ps', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByRole('heading', { name: 'Shipment status', exact: true })).toBeVisible();
  await expect(page.locator('#tracking-input')).toHaveValue('TEST1234567');
  await expectNoOverflow(page);
  await page.getByRole('link', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Sign In', exact: true })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
});

test('public mobile menu traps focus, closes on Escape and restores its trigger', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/tracking', { waitUntil: 'domcontentloaded' });
  const trigger = page.getByRole('button', { name: 'Open navigation menu', exact: true });
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: 'Navigation', exact: true });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('link', { name: 'Sign in', exact: true }).focus();
  await page.keyboard.press('Tab');
  await expect(dialog.getByRole('button', { name: 'Close navigation menu' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await trigger.click();
  await page.setViewportSize({ width: 1024, height: 900 });
  await expect(dialog).toHaveCount(0);
});

test('dashboard mobile navigation stays contained and supports keyboard dismissal', async ({ page }, testInfo) => {
  test.setTimeout(90_000);
  const user = { id: 'ui-review', name: 'UI Review', email: 'review@example.com', role: 'admin', image: null };
  await page.route('**/api/**', (route) => {
    const pathname = new URL(route.request().url()).pathname;
    const json = pathname === '/api/auth/session'
      ? { user, expires: '2030-01-01T00:00:00Z' }
      : pathname === '/api/profile'
        ? { user: { ...user, phone: null, address: null, city: null, country: null, loginCode: null, createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z' } }
        : pathname === '/api/nav-badges'
          ? { agingShipments: 12, overdueInvoices: 3 }
          : { notifications: [], unreadCount: 0 };
    return route.fulfill({ json });
  });
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/dashboard/profile', { waitUntil: 'domcontentloaded' });
  const trigger = page.getByRole('button', { name: 'Open mobile menu', exact: true });
  await expect(trigger).toBeVisible({ timeout: 60_000 });
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: 'Navigation menu', exact: true });
  await expect(dialog).toBeVisible();
  const clippedLinks = await dialog.locator('nav a').evaluateAll((links) => links.filter((link) => {
    const bounds = link.getBoundingClientRect();
    const parent = link.closest('nav')!.getBoundingClientRect();
    return bounds.left < parent.left || bounds.right > parent.right;
  }).length);
  expect(clippedLinks).toBe(0);
  await page.screenshot({ path: testInfo.outputPath('dashboard-mobile-navigation.png') });
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await expectNoOverflow(page);

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole('button', { name: 'Collapse sidebar' }).click();
  await expect(page.getByRole('navigation', { name: 'Workspace', exact: true }).getByRole('link', { name: 'Shipments', exact: true })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('dashboard-collapsed-navigation.png') });
});
