import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import i18n from '../i18n';
import Navbar from './Navbar';
import { renderWithProviders } from '../test/renderWithProviders';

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
    await user.click(screen.getByRole('button', { name: /Bengali/ }));
    expect(i18n.resolvedLanguage).toBe('bn');
    expect(screen.getByRole('link', { name: 'আমাদের সম্পর্কে' })).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('bn');
  });

  it('closes the language menu with Escape', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Navbar />);
    await user.click(screen.getByRole('button', { name: /Language/ }));
    expect(screen.getByRole('button', { name: /Hindi/ })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('button', { name: /Hindi/ })).not.toBeInTheDocument();
  });

  it('shows the user name and dashboard link when logged in', () => {
    renderWithProviders(<Navbar user={{ name: 'Riya', dashboardPath: '/me' }} />);
    expect(screen.getByRole('link', { name: /Riya/ })).toHaveAttribute('href', '/me');
    expect(screen.queryByRole('link', { name: 'Login/Signup' })).not.toBeInTheDocument();
  });
});
