import { expect, test } from '@playwright/test';
import { accessToken, login, logout, pngFile } from './helpers';

const TITLE = `E2E Girls PG near Garia ${Date.now().toString().slice(-5)}`;

test('owner lists a property through all 6 steps and the admin approves it', async ({ page }) => {
  await login(page, 'owner2@nestville.dev');

  // Figure 7 landing → PG
  await page.goto('/list-property');
  await expect(
    page.getByRole('heading', { name: /List your property on Nestville/ }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'List your Property: Paying Guest' }).click();

  // Step 1: Tell us about your place
  await expect(page.getByRole('heading', { name: 'Tell us about your place' })).toBeVisible();
  await page.getByText('Shared room', { exact: true }).click();
  await page.getByText('Girls only', { exact: true }).click();
  await page.getByRole('button', { name: 'Next' }).click();

  // Step 2: Make your place stand out (needs 3 photos)
  await expect(page.getByRole('heading', { name: 'Make your place stand out' })).toBeVisible();
  await page
    .getByLabel('Add photos')
    .setInputFiles([
      await pngFile('room.png', '#c084fc'),
      await pngFile('kitchen.png', '#fbbf24'),
      await pngFile('outside.png', '#34d399'),
    ]);
  await expect(page.getByText('3 of at least 3')).toBeVisible({ timeout: 30_000 });
  await page.getByLabel('Title').fill(TITLE);
  await page
    .getByLabel('Description')
    .fill('A quiet girls PG with home-cooked veg food, a lady caretaker and CCTV.');
  await page.getByRole('button', { name: 'Next' }).click();

  // Step 3: Choose highlights
  await expect(
    page.getByRole('heading', { name: 'Choose highlights for your place' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Safe for women' }).click();
  await page.getByLabel('Female caretaker').check();
  await page.getByLabel('CCTV').check();
  await page.getByRole('button', { name: 'Next' }).click();

  // Step 4: Confirm your address (+ map pin)
  await expect(page.getByRole('heading', { name: 'Confirm your address' })).toBeVisible();
  await page.getByLabel('Flat / house no.').fill('5B');
  await page.getByLabel('Locality').fill('Garia');
  await page.getByLabel('PIN code').fill('700084');
  await page
    .getByLabel('Nearest college or office')
    .selectOption({ label: 'Netaji Subhash Engineering College' });
  await page.locator('.leaflet-container').click();
  await expect(page.getByText(/Pin at 22\./)).toBeVisible();
  await page.getByRole('button', { name: 'Next' }).click();

  // Step 5: Share some basics
  await expect(
    page.getByRole('heading', { name: 'Share some basics about your place' }),
  ).toBeVisible();
  await page.getByLabel('Guests').fill('6');
  await page.getByLabel('Bedrooms').fill('3');
  await page.getByLabel('Beds', { exact: true }).fill('6');
  await page.getByLabel('Bathrooms').fill('2');
  await page.getByLabel('Rent').fill('3200');
  await page.getByLabel('Deposit').fill('3000');
  await page.getByLabel('Beds free').fill('2');
  await page.getByRole('button', { name: 'Next' }).click();

  // Step 6: Finish up and publish
  await expect(page.getByRole('heading', { name: 'Finish up and publish' })).toBeVisible();
  await page.getByLabel('Food charge per month').fill('1800');
  await expect(page.getByText('₹5,000')).toBeVisible(); // 3,200 rent + 1,800 food
  await page.getByRole('button', { name: 'Publish' }).click();
  const outcome = page.getByText(/sent for review|is live/);
  await expect(outcome).toBeVisible();
  await expect(page.getByText(TITLE)).toBeVisible();
  const wentLive = /is live/.test((await outcome.textContent()) ?? '');

  if (!wentLive) {
    // Pending listings are not searchable until an admin approves them.
    await page.goto('/search?q=Garia');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByRole('link', { name: TITLE })).toHaveCount(0);

    const ownerToken = await accessToken(page);
    const mine = await page.request.get('/api/v1/owner/properties', {
      headers: { Authorization: `Bearer ${ownerToken}` },
    });
    const id = ((await mine.json()) as { items: { id: string; title: string }[] }).items.find(
      (i) => i.title === TITLE,
    )!.id;

    await logout(page);
    await login(page, 'admin@nestville.dev');
    const res = await page.request.patch(`/api/v1/properties/${id}/status`, {
      headers: { Authorization: `Bearer ${await accessToken(page)}` },
      data: { action: 'approve' },
    });
    expect(res.ok()).toBe(true);
  }

  await page.goto('/search?q=Garia');
  await expect(page.getByRole('link', { name: TITLE })).toBeVisible();
});
