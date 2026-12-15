import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import type { Agreement } from '@nestville/shared';
import AgreementPage from './AgreementPage';
import { renderWithProviders } from '../test/renderWithProviders';
import { mockApi, route } from '../test/mockApi';

const base: Agreement = {
  id: 'a1',
  property: {
    id: 'p1',
    title: 'Annapurna Girls PG',
    locality: 'Panchpota',
    city: 'Kolkata',
    address: '10/1 Panchpota Main Road',
  },
  owner: { id: 'o1', name: 'Ananya Ghosh', phone: '9000000001' },
  tenant: { id: 't1', name: 'Priya Sharma', phone: '9000000005' },
  sharing: 3,
  rent: 2800,
  deposit: 3000,
  startDate: '2026-08-17T00:00:00.000Z',
  durationMonths: 11,
  noticeDays: 30,
  terms: ['Monthly rent of Rs. 2,800 is payable by the 5th of every month.'],
  status: 'approved',
  tenantSignature: null,
  ownerSignature: null,
  can: { approve: false, reject: false, sign: true, cancel: true, downloadPdf: true },
  createdAt: '2026-08-01T00:00:00.000Z',
  updatedAt: '2026-08-01T00:00:00.000Z',
};

describe('AgreementPage', () => {
  it('requires the agree box, then signs with the typed name', async () => {
    let current: Agreement = base;
    const { calls } = mockApi(
      route('GET', '/agreements/a1', () => ({ body: current })),
      route('POST', '/agreements/a1/sign', () => {
        current = {
          ...base,
          tenantSignature: {
            name: 'Priya Sharma',
            at: '2026-08-02T10:00:00.000Z',
            hash: 'ab'.repeat(32),
          },
          can: { ...base.can, sign: false },
        };
        return { body: current };
      }),
    );
    renderWithProviders(<AgreementPage />, { route: '/agreements/a1', path: '/agreements/:id' });
    expect(await screen.findByRole('heading', { name: 'Rental agreement' })).toBeInTheDocument();
    expect(screen.getByText('10/1 Panchpota Main Road')).toBeInTheDocument();
    expect(
      screen.getByText('This is a digital record of agreed terms, not a registered rental deed.'),
    ).toBeInTheDocument();

    await userEvent.type(
      screen.getByLabelText('Type your full name as on your account'),
      'Priya Sharma',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Sign agreement' }));
    expect(await screen.findByText('Tick the box to confirm you agree.')).toBeInTheDocument();
    expect(calls.some((c) => c.path.endsWith('/sign'))).toBe(false);

    await userEvent.click(screen.getByLabelText('I have read and agree to these terms.'));
    await userEvent.click(screen.getByRole('button', { name: 'Sign agreement' }));
    expect(await screen.findByText(/signed as “Priya Sharma”/)).toBeInTheDocument();
    expect(calls.find((c) => c.path.endsWith('/sign'))?.body).toEqual({
      fullName: 'Priya Sharma',
      agree: true,
    });
    expect(
      screen.getByText("You've signed. Waiting for the other side to sign."),
    ).toBeInTheDocument();
  });

  it('shows the decline reason', async () => {
    mockApi(
      route('GET', '/agreements/a1', {
        body: {
          ...base,
          status: 'rejected',
          rejectionReason: 'Room under repair',
          can: { approve: false, reject: false, sign: false, cancel: false, downloadPdf: false },
        },
      }),
    );
    renderWithProviders(<AgreementPage />, { route: '/agreements/a1', path: '/agreements/:id' });
    expect(
      await screen.findByText('The owner declined this request: Room under repair'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Download/ })).toBeNull();
  });
});
