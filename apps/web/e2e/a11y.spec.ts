import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { login } from './helpers';

/** WCAG 2.1 A/AA checks with axe on the main screens (tiles from OpenStreetMap are excluded). */
async function audit(page: Page, path: string) {
  await page.goto(path);
  await page.waitForLoadState('networkidle');
  const result = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .exclude('.leaflet-tile-pane')
    .analyze();
  const issues = result.violations.map(
    (v) =>
      `${v.id}: ${v.help} (${v.nodes.length}) → ${v.nodes
        .slice(0, 2)
        .map((n) => n.target.join(' '))
        .join(' | ')}`,
  );
  expect(issues, `${path}\n${issues.join('\n')}`).toEqual([]);
}

test('public pages have no axe violations', async ({ page }) => {
  const res = await page.request.get('/api/v1/properties', { params: { q: 'Annapurna' } });
  const id = ((await res.json()) as { items: { id: string }[] }).items[0]!.id;
  for (const path of [
    '/',
    '/search',
    '/search?view=map',
    `/property/${id}`,
    '/login',
    '/about',
    '/contact',
    '/list-property',
  ]) {
    await audit(page, path);
  }
});

test('signed-in screens have no axe violations', async ({ page }) => {
  await login(page, 'tenant1@nestville.dev');
  await audit(page, '/me?tab=agreements');
  await audit(page, '/me?tab=enquiries');
  await login(page, 'owner1@nestville.dev');
  await audit(page, '/owner');
  await audit(page, '/owner/listings/new?type=pg');
  await login(page, 'admin@nestville.dev');
  await audit(page, '/admin');
});
