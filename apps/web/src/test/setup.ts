import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, vi } from 'vitest';
import { mockApi } from './mockApi';
import { setAccessToken } from '../lib/api';
import { cleanup } from '@testing-library/react';
import i18n from '../i18n';

beforeEach(() => {
  mockApi();
});

afterEach(async () => {
  vi.unstubAllGlobals();
  setAccessToken(null);
  cleanup();
  localStorage.clear();
  await i18n.changeLanguage('en');
});
