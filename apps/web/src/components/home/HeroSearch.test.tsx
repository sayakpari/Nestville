import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useLocation } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import HeroSearch from './HeroSearch';
import { renderWithProviders } from '../../test/renderWithProviders';
import { mockApi, route } from '../../test/mockApi';
import { INSTITUTIONS } from '../../test/fixtures';

function Probe() {
  const l = useLocation();
  return <p data-testid="url">{l.pathname + l.search}</p>;
}

describe('HeroSearch (legacy SearchList)', () => {
  it('has the legacy fields and searches near the chosen college', async () => {
    mockApi(route('GET', '/institutions', { body: { items: INSTITUTIONS } }));
    renderWithProviders(<HeroSearch />, {
      extraRoutes: [{ path: '/search', element: <Probe /> }],
      path: '/',
    });

    expect(screen.getByLabelText('Select Role')).toBeInTheDocument();
    const org = screen.getByRole('combobox', { name: 'Enter Details' });
    await userEvent.type(org, 'jadav');
    await userEvent.click(await screen.findByRole('option', { name: /Jadavpur University/ }));
    await userEvent.selectOptions(screen.getByLabelText('Select Gender'), 'female');
    await userEvent.type(screen.getByLabelText('Find your Best Places'), 'Bijoygarh');
    await userEvent.click(screen.getByRole('button', { name: 'Search here!' }));

    const params = new URLSearchParams(
      (await screen.findByTestId('url')).textContent!.split('?')[1],
    );
    expect(Object.fromEntries(params)).toEqual({
      near: 'i-ju',
      nearLabel: 'JU',
      q: 'Bijoygarh',
      gender: 'female',
      sort: 'distance',
    });
  });

  it('searches everything when nothing is filled in', async () => {
    renderWithProviders(<HeroSearch />, {
      extraRoutes: [{ path: '/search', element: <Probe /> }],
      path: '/',
    });
    await userEvent.click(screen.getByRole('button', { name: 'Search here!' }));
    expect(await screen.findByTestId('url')).toHaveTextContent(/^\/search\??$/);
  });
});
