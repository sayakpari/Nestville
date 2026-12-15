import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { login, logout } from './helpers';

test('tenant signs up, finds a PG near NSEC, requests an agreement; owner approves; both sign; PDF', async ({
  page,
}) => {
  const stamp = Date.now().toString().slice(-6);
  const name = `Riya Test ${stamp}`;
  const email = `riya${stamp}@example.com`;

  // 1. Sign up as a tenant
  await page.goto('/login?mode=signup');
  const form = page.locator('form[aria-label="Sign Up"]');
  await form.getByText('Tenant – looking for a place').click();
  await form.getByPlaceholder('Full name').fill(name);
  await form.getByPlaceholder('Email').fill(email);
  await form.getByPlaceholder('Enter Password').fill('Riya@12345');
  await form.getByPlaceholder('Confirm Password').fill('Riya@12345');
  await form.locator('button[type="submit"]').click();
  await expect(page).not.toHaveURL(/\/login/);

  // 2. Search near NSEC from the Home page chips
  await page.goto('/');
  await page.getByRole('link', { name: 'NSEC', exact: true }).first().click();
  await expect(page).toHaveURL(/\/search\?.*near=/);
  const card = page.getByRole('link', { name: 'Annapurna Girls PG near NSEC' }).first();
  await expect(card).toBeVisible();

  // 3. Open the property; address is hidden
  await card.click();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Annapurna Girls PG near NSEC' }),
  ).toBeVisible();
  await expect(page.getByText('The full address is shared once the owner approves')).toBeVisible();

  // 4. Ask a question, then request an agreement
  await page.getByLabel('Ask the owner a question').fill('Is a bed free from next month?');
  await page.getByRole('button', { name: 'Send message' }).click();
  await expect(page.getByText(/^Sent!/)).toBeVisible();

  await page.getByRole('button', { name: 'Request an agreement' }).click();
  const start = new Date(Date.now() + 14 * 86_400_000).toISOString().slice(0, 10);
  await page.getByLabel('Move-in date').fill(start);
  await page.getByRole('button', { name: 'Send request' }).click();
  await expect(page).toHaveURL(/\/agreements\/[a-f0-9]{24}$/);
  await expect(page.getByText('Waiting for the owner to review your request.')).toBeVisible();
  const agreementUrl = new URL(page.url()).pathname;

  // 5. Owner approves
  await logout(page);
  await login(page, 'owner1@nestville.dev');
  await page.goto('/owner?tab=agreements');
  await page.locator('li', { hasText: name }).getByRole('link', { name: 'Review request' }).click();
  await expect(page).toHaveURL(agreementUrl);
  await page.getByLabel(/Extra terms/).fill('Keep the kitchen clean after use.');
  await page.getByRole('button', { name: 'Approve' }).click();
  await expect(page.getByText('Keep the kitchen clean after use.')).toBeVisible();
  // Owner signs
  await page.getByLabel('Type your full name as on your account').fill('Ananya Ghosh');
  await page.getByLabel('I have read and agree to these terms.').check();
  await page.getByRole('button', { name: 'Sign agreement' }).click();
  await expect(page.getByText("You've signed. Waiting for the other side to sign.")).toBeVisible();

  // 6. Tenant signs and downloads the PDF
  await logout(page);
  await login(page, email, 'Riya@12345');
  await page.goto(agreementUrl);
  await expect(page.getByText(/10\/1, Panchpota Main Road/)).toBeVisible(); // address revealed
  await page.getByLabel('Type your full name as on your account').fill(name);
  await page.getByLabel('I have read and agree to these terms.').check();
  await page.getByRole('button', { name: 'Sign agreement' }).click();
  await expect(page.getByText('Signed', { exact: true })).toBeVisible();
  await expect(
    page.getByText('This is a digital record of agreed terms, not a registered rental deed.'),
  ).toBeVisible();

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Download PDF' }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^nestville-agreement-[a-f0-9]{24}\.pdf$/);
  const bytes = await readFile((await download.path())!);
  expect(bytes.subarray(0, 5).toString()).toBe('%PDF-');
});
