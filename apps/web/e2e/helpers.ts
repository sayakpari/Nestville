import { expect, type Page } from '@playwright/test';
import sharp from 'sharp';

export const PASSWORD = process.env.SEED_PASSWORD ?? 'Nestville@123';

export async function login(page: Page, email: string, password = PASSWORD) {
  await page.goto('/login');
  await page.getByPlaceholder('Email').fill(email);
  await page.getByPlaceholder('Password').fill(password);
  await page.locator('form[aria-label="Login"] button[type="submit"]').click();
  await expect(page).not.toHaveURL(/\/login/);
}

export async function logout(page: Page) {
  await page.context().clearCookies();
  await page.goto('/');
}

/** A real image to upload (a coloured rectangle). */
export async function pngFile(name: string, color: string, width = 900, height = 600) {
  const buffer = await sharp({ create: { width, height, channels: 3, background: color } })
    .png()
    .toBuffer();
  return { name, mimeType: 'image/png', buffer };
}

/** A fresh access token for API calls, using the refresh cookie of the logged-in page. */
export async function accessToken(page: Page): Promise<string> {
  return page.evaluate(async () => {
    const r = await fetch('/api/v1/auth/refresh', { method: 'POST', credentials: 'include' });
    return ((await r.json()) as { accessToken: string }).accessToken;
  });
}
