import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import PropertyPage from './PropertyPage';
import { renderWithProviders } from '../test/renderWithProviders';
import { mockApi, route } from '../test/mockApi';
import { INSTITUTIONS, sampleDetail } from '../test/fixtures';

vi.mock('../components/property/LocationMap', () => ({
  default: ({ college }: { college: { name: string } | null }) => (
    <p>Map to {college?.name ?? 'nowhere'}</p>
  ),
}));

const detailRoute = route('GET', '/properties/p1', (url) =>
  url.searchParams.get('near') === 'i-ju'
    ? {
        body: sampleDetail({
          distanceKm: 6.2,
          commute: { mode: 'auto-bus', minutes: 32, distanceKm: 6.2 },
        }),
      }
    : {
        body: sampleDetail({
          distanceKm: 0.6,
          commute: { mode: 'walk', minutes: 8, distanceKm: 0.6 },
        }),
      },
);

describe('PropertyPage', () => {
  it('shows the commute to the nearest college and switches college', async () => {
    const { calls } = mockApi(
      route('GET', '/institutions', { body: { items: INSTITUTIONS } }),
      detailRoute,
    );
    renderWithProviders(<PropertyPage />, { route: '/property/p1', path: '/property/:id' });
    expect(await screen.findByText(/0\.6 km approx\. from NSEC · 8 min walk/)).toBeInTheDocument();
    expect(
      await screen.findByText('Map to Netaji Subhash Engineering College'),
    ).toBeInTheDocument();

    await userEvent.selectOptions(screen.getByLabelText('Commute to'), 'Jadavpur University');
    expect(
      await screen.findByText(/6\.2 km approx\. from JU · 32 min by auto\/bus/),
    ).toBeInTheDocument();
    expect(calls.some((c) => c.path === '/properties/p1')).toBe(true);
    // The page stays up while the new commute loads (no full-page loader).
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
  });

  it('loads the video player only after Play is pressed', async () => {
    mockApi(
      route('GET', '/institutions', { body: { items: INSTITUTIONS } }),
      route('GET', '/properties/p1', {
        body: sampleDetail({ videoUrl: 'https://youtu.be/aqz-KE-bpKQ' }),
      }),
    );
    renderWithProviders(<PropertyPage />, { route: '/property/p1', path: '/property/:id' });
    const play = await screen.findByRole('button', { name: /Play the video/ });
    expect(document.querySelector('iframe')).toBeNull();
    await userEvent.click(play);
    await waitFor(() =>
      expect(document.querySelector('iframe')?.getAttribute('src')).toContain(
        'youtube-nocookie.com/embed/aqz-KE-bpKQ',
      ),
    );
  });
});
