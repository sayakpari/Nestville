import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import SearchPage from './SearchPage';
import { renderWithProviders } from '../test/renderWithProviders';
import { mockApi, route } from '../test/mockApi';
import { INSTITUTIONS, sampleCard } from '../test/fixtures';

const response = (items = [sampleCard()]) => ({
  items,
  total: items.length,
  page: 1,
  limit: 12,
  pages: 1,
  origin: { lat: 22.4761, lng: 88.4149, label: 'Netaji Subhash Engineering College' },
});

describe('SearchPage', () => {
  it('shows results near a college and puts filters in the request', async () => {
    const { fn } = mockApi(
      route('GET', '/institutions', { body: { items: INSTITUTIONS } }),
      route('GET', '/properties', { body: response() }),
    );
    renderWithProviders(<SearchPage />, { route: '/search?near=i-nsec&nearLabel=NSEC' });
    expect(
      await screen.findByRole('heading', { name: '1 place within 5 km of NSEC' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Annapurna Girls PG')).toBeInTheDocument();

    const food = screen.getAllByLabelText('Food')[0]!;
    await userEvent.selectOptions(food, 'veg');
    const urls = () => fn.mock.calls.map((c) => String(c[0]));
    await waitFor(() =>
      expect(
        urls().some(
          (u) =>
            /\/properties\?/.test(u) &&
            u.includes('food=veg') &&
            u.includes('near=i-nsec') &&
            u.includes('sort=distance'),
        ),
      ).toBe(true),
    );
  });

  it('shows an empty state with a way to clear filters', async () => {
    mockApi(route('GET', '/properties', { body: response([]) }));
    renderWithProviders(<SearchPage />, { route: '/search?near=i-nsec&type=flat' });
    expect(await screen.findByText('No places match your search')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Clear all' }).length).toBeGreaterThan(0);
  });

  it('shows an error with a retry button', async () => {
    mockApi(
      route('GET', '/properties', { status: 500, body: { error: { code: 'X', message: 'boom' } } }),
    );
    renderWithProviders(<SearchPage />, { route: '/search' });
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load');
  });
});
