import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { OwnerListing, OwnerStats, StatusAction } from '@nestville/shared';
import { api } from '../lib/api';

export function useOwnerListings() {
  return useQuery({
    queryKey: ['owner', 'listings'],
    queryFn: () => api<{ items: OwnerListing[] }>('/owner/properties').then((r) => r.items),
  });
}

export function useOwnerStats() {
  return useQuery({ queryKey: ['owner', 'stats'], queryFn: () => api<OwnerStats>('/owner/stats') });
}

/** Full editable listing (exact address included) for the wizard. */
export function useOwnerProperty(id: string | undefined) {
  return useQuery({
    queryKey: ['owner', 'property', id],
    queryFn: () => api<Record<string, unknown>>(`/owner/properties/${id}`),
    enabled: Boolean(id),
    staleTime: Infinity,
  });
}

export function useListingActions() {
  const qc = useQueryClient();
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['owner'] });
    void qc.invalidateQueries({ queryKey: ['search'] });
    void qc.invalidateQueries({ queryKey: ['property'] });
  };
  const status = useMutation({
    mutationFn: ({ id, action }: { id: string; action: StatusAction }) =>
      api(`/properties/${id}/status`, { method: 'PATCH', body: { action } }),
    onSuccess: refresh,
  });
  const patch = useMutation({
    mutationFn: ({ id, body }: { id: string; body: unknown }) =>
      api(`/properties/${id}`, { method: 'PATCH', body }),
    onSuccess: refresh,
  });
  const remove = useMutation({
    mutationFn: (id: string) => api(`/properties/${id}`, { method: 'DELETE' }),
    onSuccess: refresh,
  });
  return { status, patch, remove };
}
