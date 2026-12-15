import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import i18n from '../i18n';
import Navbar from './Navbar';
import { renderWithProviders } from '../test/renderWithProviders';
import { mockApi, route, sampleUser } from '../test/mockApi';

describe('Navbar', () => {
  it('links the logo to home with Nestville alt text (not Flowbite)', () => {
    renderWithProviders(<Navbar />);
    const logo = screen.getByAltText('Nestville');
    expect(logo.closest('a')).toHaveAttribute('href', '/');
    expect(document.body.innerHTML).not.toMatch(/flowbite/i);
  });

  it('renders the legacy menu items in order as router links', () => {
    renderWithProviders(<Navbar />);
    const nav = screen.getByRole('navigation', { name: 'Main' });
    const items = within(nav)
      .getAllByRole('listitem')
      .map((li) => li.textContent?.trim());
    expect(items[0]).toBe('Home');
    expect(items[1]).toMatch(/^Language/);
    expect(items.slice(2)).toEqual(['About', 'Contact Us', 'List Your Property', 'Login/Signup']);
    expect(screen.getByRole('link', { name: 'About' })).toHaveAttribute('href', '/about');
  });

  it('opens and closes the mobile hamburger menu', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Navbar />);
    const toggle = screen.getByRole('button', { name: 'Open main menu' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await user.click(toggle);
    expect(screen.getByRole('button', { name: 'Close main menu' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    await user.click(screen.getByRole('button', { name: 'Close main menu' }));
    expect(screen.getByRole('button', { name: 'Open main menu' })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
  });

  it('closes the mobile menu after navigating', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Navbar />);
    await user.click(screen.getByRole('button', { name: 'Open main menu' }));
    await user.click(screen.getByRole('link', { name: 'About' }));
    expect(screen.getByRole('button', { name: 'Open main menu' })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
  });

  it('switches language with i18next instead of alert()', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Navbar />);
    await user.click(screen.getByRole('button', { name: /Language/ }));
    await user.click(screen.getByRole('button', { name: 'বাংলা' }));
    // Bengali strings load on demand, then the navbar re-renders.
    expect(await screen.findByRole('link', { name: 'আমাদের সম্পর্কে' })).toBeInTheDocument();
    expect(i18n.resolvedLanguage).toBe('bn');
    expect(document.documentElement.lang).toBe('bn');
  });

  it('closes the language menu with Escape', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Navbar />);
    await user.click(screen.getByRole('button', { name: /Language/ }));
    expect(screen.getByRole('button', { name: 'हिन्दी' })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('button', { name: 'हिन्दी' })).not.toBeInTheDocument();
  });

  it('shows the first name with a Dashboard / Saved / Log out menu when logged in', async () => {
    const user = userEvent.setup();
    mockApi(route('POST', '/auth/refresh', { body: { user: sampleUser(), accessToken: 't' } }));
    renderWithProviders(<Navbar />);
    const menu = await screen.findByRole('button', { name: /Riya/ });
    expect(screen.queryByRole('link', { name: 'Login/Signup' })).not.toBeInTheDocument();
    await user.click(menu);
    expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('href', '/me');
    expect(screen.getByRole('link', { name: 'Saved' })).toHaveAttribute('href', '/me?tab=saved');
    expect(screen.queryByRole('link', { name: 'Admin' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Log out' })).toBeInTheDocument();
  });

  it('gives admins an Admin link', async () => {
    const user = userEvent.setup();
    mockApi(
      route('POST', '/auth/refresh', {
        body: { user: sampleUser({ name: 'Asha Admin', role: 'admin' }), accessToken: 't' },
      }),
    );
    renderWithProviders(<Navbar />);
    await user.click(await screen.findByRole('button', { name: /Asha/ }));
    expect(screen.getByRole('link', { name: 'Admin' })).toHaveAttribute('href', '/admin');
  });
});
