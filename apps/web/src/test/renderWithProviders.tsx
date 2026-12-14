import type { ReactElement } from 'react';
import { render } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from '../auth/AuthContext';
import '../i18n';

interface Options {
  route?: string;
  /** Route pattern for the element, e.g. "/property/:id" (default: render at any path). */
  path?: string;
  /** Extra routes so navigation targets can be asserted. */
  extraRoutes?: { path: string; element: ReactElement }[];
}

export function renderWithProviders(
  ui: ReactElement,
  { route = '/', path = '*', extraRoutes = [] }: Options = {},
) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[route]}>
        <AuthProvider>
          <Routes>
            {extraRoutes.map((r) => (
              <Route key={r.path} path={r.path} element={r.element} />
            ))}
            <Route path={path} element={ui} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
