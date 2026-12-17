import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from '@nestville/shared';
import LoginPage from './LoginPage';
import { renderWithProviders } from '../test/renderWithProviders';
import { mockApi, route, sampleUser } from '../test/mockApi';

const Dest = ({ label }: { label: string }) => <p>{label}</p>;

describe('LoginPage', () => {
  it('switches between the Login and SignUp tabs', async () => {
    const user = userEvent.setup();
    renderWithProviders(<LoginPage />, { route: '/login' });
    expect(screen.getByRole('tab', { name: 'Login' })).toHaveAttribute('aria-selected', 'true');
    await user.click(screen.getByRole('tab', { name: 'SignUp' }));
    expect(screen.getByPlaceholderText('Confirm Password')).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: 'Login' }));
    expect(screen.getByRole('link', { name: 'Forgot password?' })).toHaveAttribute(
      'href',
      '/forgot-password',
    );
  });

  it('validates before calling the API', async () => {
    const user = userEvent.setup();
    const { calls } = mockApi();
    renderWithProviders(<LoginPage />, { route: '/login' });
    await user.click(screen.getByRole('button', { name: 'Login' }));
    expect(await screen.findByText('Enter a valid email address')).toBeInTheDocument();
    expect(calls.some((c) => c.path === '/auth/login')).toBe(false);
  });

  it('signs in to the demo owner account in one click', async () => {
    const user = userEvent.setup();
    const { calls } = mockApi(
      route('POST', '/auth/login', () => ({
        body: { user: sampleUser({ role: 'owner', isDemo: true }), accessToken: 'tok' },
      })),
    );
    renderWithProviders(<LoginPage />, {
      route: '/login',
      path: '/login',
      extraRoutes: [{ path: '/owner', element: <Dest label="owner dashboard" /> }],
    });
    await user.click(screen.getByRole('button', { name: 'Demo owner' }));
    expect(await screen.findByText('owner dashboard')).toBeInTheDocument();
    expect(calls.find((c) => c.path === '/auth/login')?.body).toEqual({
      email: DEMO_ACCOUNTS.owner,
      password: DEMO_PASSWORD,
    });
  });

  it('logs in and shows server errors', async () => {
    const user = userEvent.setup();
    let attempts = 0;
    mockApi(
      route('POST', '/auth/login', () =>
        ++attempts === 1
          ? {
              status: 401,
              body: {
                error: { code: 'INVALID_CREDENTIALS', message: 'Incorrect email or password' },
              },
            }
          : { body: { user: sampleUser({ role: 'owner' }), accessToken: 'tok' } },
      ),
    );
    renderWithProviders(<LoginPage />, {
      route: '/login',
      path: '/login',
      extraRoutes: [{ path: '/owner', element: <Dest label="owner dashboard" /> }],
    });
    await user.type(screen.getByPlaceholderText('Email'), 'riya@example.com');
    await user.type(screen.getByPlaceholderText('Password'), 'secret123');
    await user.click(screen.getByRole('button', { name: 'Login' }));
    expect(await screen.findByText('Incorrect email or password')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Login' }));
    expect(await screen.findByText('owner dashboard')).toBeInTheDocument();
  });

  it('signs up an owner as a partner account', async () => {
    const user = userEvent.setup();
    const { calls } = mockApi(
      route('POST', '/auth/register', {
        status: 201,
        body: { user: sampleUser({ role: 'owner' }), accessToken: 'tok' },
      }),
    );
    renderWithProviders(<LoginPage />, {
      route: '/login?mode=signup&role=owner',
      path: '/login',
      extraRoutes: [{ path: '/owner', element: <Dest label="owner dashboard" /> }],
    });
    expect(
      screen.getByRole('heading', { name: 'Create your partner account' }),
    ).toBeInTheDocument();
    await user.type(screen.getByPlaceholderText('Full name'), 'Mr Ghosh');
    await user.type(screen.getByPlaceholderText('Email'), 'ghosh@example.com');
    await user.type(screen.getByPlaceholderText('Enter Password'), 'secret123');
    await user.type(screen.getByPlaceholderText('Confirm Password'), 'secret124');
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    expect(await screen.findByText('Passwords do not match')).toBeInTheDocument();
    await user.clear(screen.getByPlaceholderText('Confirm Password'));
    await user.type(screen.getByPlaceholderText('Confirm Password'), 'secret123');
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    expect(await screen.findByText('owner dashboard')).toBeInTheDocument();
    const body = calls.find((c) => c.path === '/auth/register')!.body as Record<string, unknown>;
    expect(body).toMatchObject({ role: 'owner', email: 'ghosh@example.com' });
    expect(body).not.toHaveProperty('confirmPassword');
    expect(body).not.toHaveProperty('tenantProfile');
  });

  it('redirects back to the page that required login', async () => {
    const user = userEvent.setup();
    mockApi(route('POST', '/auth/login', { body: { user: sampleUser(), accessToken: 'tok' } }));
    renderWithProviders(<LoginPage />, {
      route: '/login',
      path: '/login',
      extraRoutes: [{ path: '/', element: <Dest label="home" /> }],
    });
    await user.type(screen.getByPlaceholderText('Email'), 'riya@example.com');
    await user.type(screen.getByPlaceholderText('Password'), 'secret123');
    await user.click(screen.getByRole('button', { name: 'Login' }));
    await waitFor(() => expect(screen.getByText('home')).toBeInTheDocument());
  });
});
