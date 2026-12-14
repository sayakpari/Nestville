import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import WizardPage from './WizardPage';
import { renderWithProviders } from '../../test/renderWithProviders';
import { mockApi, route } from '../../test/mockApi';

describe('listing wizard', () => {
  it('starts with the legacy step 1, blocks Next until complete, then creates a draft', async () => {
    const { calls } = mockApi(route('POST', '/properties', { status: 201, body: { id: 'new1' } }));
    renderWithProviders(<WizardPage />, {
      route: '/owner/listings/new?type=pg',
      path: '/owner/listings/new',
      extraRoutes: [{ path: '/owner/listings/:id/edit', element: <p>Editing step 2</p> }],
    });
    expect(screen.getByRole('heading', { name: 'Tell us about your place' })).toBeInTheDocument();
    expect(screen.getByText('Step 1 of 6')).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1');
    expect(screen.getByLabelText('Paying Guest')).toBeChecked(); // from ?type=pg

    await userEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByText('Please fix these before continuing:')).toBeInTheDocument();
    expect(calls.some((c) => c.method === 'POST' && c.path === '/properties')).toBe(false);

    await userEvent.click(screen.getByLabelText('Girls only'));
    await userEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByText('Editing step 2')).toBeInTheDocument();
    const post = calls.find((c) => c.method === 'POST' && c.path === '/properties');
    expect(post?.body).toMatchObject({ type: 'pg', gender: 'female', space: 'shared' });
  });

  it('loads a saved listing and shows step 5 with its rent rows', async () => {
    mockApi(
      route('GET', '/owner/properties/p9', {
        body: {
          id: 'p9',
          type: 'mess',
          space: 'shared',
          gender: 'male',
          status: 'draft',
          occupancy: [{ sharing: 3, rent: 2500, deposit: 2000, bedsAvailable: 2 }],
          photos: [],
        },
      }),
    );
    renderWithProviders(<WizardPage />, {
      route: '/owner/listings/p9/edit?step=5',
      path: '/owner/listings/:id/edit',
    });
    expect(
      await screen.findByRole('heading', { name: 'Share some basics about your place' }),
    ).toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText('Rent')).toHaveValue(2500));
    expect(screen.getByRole('button', { name: /Add another sharing type/ })).toBeInTheDocument();
  });

  it('Save & Exit stores the draft and returns to the dashboard', async () => {
    const { calls } = mockApi(
      route('GET', '/owner/properties/p9', {
        body: { id: 'p9', type: 'pg', status: 'draft', photos: [] },
      }),
      route('PATCH', '/properties/p9', { body: { id: 'p9', status: 'draft' } }),
    );
    renderWithProviders(<WizardPage />, {
      route: '/owner/listings/p9/edit?step=3',
      path: '/owner/listings/:id/edit',
      extraRoutes: [{ path: '/owner', element: <p>Dashboard</p> }],
    });
    await screen.findByRole('heading', { name: 'Choose highlights for your place' });
    await userEvent.click(screen.getByRole('button', { name: 'Safe for women' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save & Exit' }));
    expect(await screen.findByText('Dashboard')).toBeInTheDocument();
    expect(calls.find((c) => c.method === 'PATCH')?.body).toMatchObject({
      highlights: ['women-safe'],
    });
  });
});
