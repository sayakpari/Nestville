import { useQuery } from '@tanstack/react-query';
import type { Institution } from '@nestville/shared';
import { api } from '../lib/api';

/** All colleges/offices (a short list), cached for the session. */
export function useInstitutions() {
  return useQuery({
    queryKey: ['institutions'],
    queryFn: () =>
      api<{ items: Institution[] }>('/institutions', { query: { limit: 50 } }).then((r) => r.items),
    staleTime: 60 * 60 * 1000,
  });
}
