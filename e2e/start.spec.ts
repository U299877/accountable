import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { reset } from './commands';
import { expect, test } from './test';

test('the app opens on the dashboard and every section opens', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle('Dashboard | Accountable');
  await expect(page.getByText('Won this month', { exact: true })).toBeVisible();

  for (const name of ['Organizations', 'Contacts', 'Deals', 'Pipeline', 'Dashboard']) {
    const link = page.getByRole('navigation').getByRole('link', { name });
    await link.click();
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
    await expect(link).toHaveAttribute('aria-current', 'page');
  }
});

test('a section keeps its place after a refresh, back and forward', async ({ page }) => {
  await page.goto('/contacts');
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Contacts' })).toBeVisible();
  await page.getByRole('link', { name: 'Deals' }).click();
  await page.goBack();
  await expect(page.getByRole('heading', { level: 1, name: 'Contacts' })).toBeVisible();
  await page.goForward();
  await expect(page.getByRole('heading', { level: 1, name: 'Deals' })).toBeVisible();
});

test('everything loads from this computer, including the brand fonts', async ({ page }) => {
  const elsewhere: string[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.protocol.startsWith('http') && url.hostname !== 'localhost') elsewhere.push(request.url());
  });
  await page.goto('/');
  await expect(page.getByText('Won this month', { exact: true })).toBeVisible();

  const fonts = await page.evaluate(async () => {
    await document.fonts.ready;
    return [...document.fonts]
      .filter((font) => font.status === 'loaded')
      .map((font) => font.family.replaceAll('"', ''));
  });
  expect(fonts).toContain('Instrument Sans Variable');
  expect(elsewhere).toEqual([]);
});

test("another website on this computer can't read or change anything", async ({ page, baseURL, consoleErrors }) => {
  reset('seed');
  const before = await (await page.request.get('/api/deals')).json();
  const site = createServer((_request, response) => response.end('Another website'));
  await new Promise<void>((resolve) => site.listen(0, '127.0.0.1', resolve));
  try {
    for (const host of ['localhost', '127.0.0.1']) {
      await page.goto(`http://${host}:${(site.address() as AddressInfo).port}`);
      const answers = await page.evaluate(
        async ([app, id]) => {
          const json = { 'Content-Type': 'application/json' };
          const calls: [string, RequestInit][] = [
            ['/api/deals', {}],
            [`/api/deals/${id}`, { method: 'DELETE' }],
            [`/api/deals/${id}`, { method: 'PATCH', headers: json, body: '{"name":"Changed"}' }],
            ['/api/deals', { method: 'POST', headers: json, body: '{"name":"Added","value_cents":1}' }],
            // Vite also serves the project's own files, and the database is one of them
            ['/package.json', {}],
          ];
          return Promise.all(
            calls.map(([path, options]) =>
              fetch(app + path, options).then(
                () => 'answered',
                () => 'refused',
              ),
            ),
          );
        },
        [baseURL!, before[0].id],
      );
      expect(answers, host).toEqual(Array(5).fill('refused'));
    }
  } finally {
    site.close();
  }
  expect(await (await page.request.get('/api/deals')).json()).toEqual(before);
  // The browser reports each refusal
  consoleErrors.splice(0);
});

test('every table and record page fits at every width, and the sidebar reaches the bottom', async ({ page }) => {
  reset('seed');
  for (const width of [1024, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    for (const section of ['organizations', 'contacts', 'deals']) {
      await page.goto(`/${section}?search=hotels`);
      await page.getByRole('row').nth(1).waitFor();
      const sizes = await page.evaluate(() => ({
        sideways: document.documentElement.scrollWidth - window.innerWidth,
        sidebar: document.querySelector('aside')!.getBoundingClientRect().height,
        narrowest: Math.min(
          ...[...document.querySelectorAll('th')].map((heading) => heading.getBoundingClientRect().width),
        ),
        cut: [...document.querySelectorAll('td.figures, th button')]
          .filter((cell) => cell.scrollWidth > cell.clientWidth)
          .map((cell) => cell.textContent),
      }));
      expect(sizes, `${section} at ${width}`).toMatchObject({ sideways: 0, sidebar: 900, cut: [] });
      expect(sizes.narrowest, `${section} at ${width}`).toBeGreaterThan(60);
      await page.getByRole('row').nth(1).getByRole('link').first().click();
      await page.getByRole('region', { name: 'Details' }).waitFor();
      const sideways = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(sideways, `a page in ${section} at ${width}`).toBe(0);
    }
  }
});
