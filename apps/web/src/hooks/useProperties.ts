import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { PropertyDetail, SearchResponse } from '@nestville/shared';
import { api } from '../lib/api';

export function useSearch(query: Record<string, string>) {
  return useQuery({
    queryKey: ['search', query],
    queryFn: () => api<SearchResponse>('/properties', { query }),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });
}

export function useProperty(id: string | undefined, near?: string | null) {
  return useQuery({
    queryKey: ['property', id, near ?? null],
    queryFn: () => api<PropertyDetail>(`/properties/${id}`, { query: near ? { near } : undefined }),
    enabled: Boolean(id),
    // Keep showing the page while a different college's commute loads (same listing only).
    placeholderData: (prev, prevQuery) => (prevQuery?.queryKey[1] === id ? prev : undefined),
  });
}
