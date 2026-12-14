import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import Footer from './Footer';
import { renderWithProviders } from '../test/renderWithProviders';

describe('Footer', () => {
  it('contains no text copied from other sites', () => {
    renderWithProviders(<Footer />);
    const text = document.body.textContent ?? '';
    for (const banned of [/book my pg/i, /chennai/i, /bookmypg/i, /2019/, /OMR/, /\d{10}/]) {
      expect(text).not.toMatch(banned);
    }
  });

  it('shows the project address and team credits', () => {
    renderWithProviders(<Footer />);
    expect(screen.getByText(/Techno City, Garia, Kolkata 700152/)).toBeInTheDocument();
    expect(screen.getByText(/Sayak Pari, Juhi Kumari, Akash Kumar/)).toBeInTheDocument();
  });
});
