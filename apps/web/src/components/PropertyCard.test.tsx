import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import PropertyCard from './PropertyCard';
import { renderWithProviders } from '../test/renderWithProviders';
import { sampleCard } from '../test/fixtures';

describe('PropertyCard', () => {
  it('shows price, all-in cost, distance, commute, rating and tags', () => {
    renderWithProviders(<PropertyCard property={sampleCard()} near="i-nsec" />);
    expect(screen.getByRole('link', { name: 'Annapurna Girls PG' })).toHaveAttribute(
      'href',
      '/property/p1?near=i-nsec',
    );
    expect(screen.getByText('Guest favourite')).toBeInTheDocument();
    expect(screen.getByText('Sample listing')).toBeInTheDocument();
    expect(screen.getByText(/Panchpota · 0.6 km approx. · 7 min walk/)).toBeInTheDocument();
    expect(screen.getByText('₹2,800')).toBeInTheDocument();
    expect(screen.getByText(/all-in ₹4,950/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Rated 4.8 out of 5 from 12 reviews/)).toBeInTheDocument();
  });

  it('labels a listing New when it has no badge-worthy rating and is not verified', () => {
    renderWithProviders(
      <PropertyCard property={sampleCard({ ratingCount: 0, ratingAvg: 0, verified: false })} />,
    );
    expect(screen.getByText('New')).toBeInTheDocument();
  });

  it('cycles through its own photos with the arrows', async () => {
    renderWithProviders(<PropertyCard property={sampleCard()} />);
    expect(screen.getByAltText('Annapurna Girls PG, photo 1 of 2')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Next photo' }));
    expect(screen.getByAltText('Annapurna Girls PG, photo 2 of 2')).toBeInTheDocument();
  });

  it('sends visitors to log in when they tap the heart', async () => {
    renderWithProviders(<PropertyCard property={sampleCard()} />, {
      extraRoutes: [{ path: '/login', element: <p>Login page</p> }],
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Save Annapurna Girls PG' }));
    expect(await screen.findByText('Login page')).toBeInTheDocument();
  });
});
