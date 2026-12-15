import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Agreement, AgreementStatus, Enquiry } from '@nestville/shared';
import { api } from '../lib/api';

export function useEnquiries(enabled = true) {
  return useQuery({
    queryKey: ['enquiries'],
    queryFn: async () => (await api<{ items: Enquiry[] }>('/enquiries')).items,
    enabled,
    refetchInterval: 30_000,
  });
}

export function useAgreements(status?: AgreementStatus, enabled = true) {
  return useQuery({
    queryKey: ['agreements', status ?? 'all'],
    queryFn: async () =>
      (await api<{ items: Agreement[] }>('/agreements', { query: status ? { status } : undefined }))
        .items,
    enabled,
  });
}

export function useAgreement(id: string | undefined) {
  return useQuery({
    queryKey: ['agreement', id],
    queryFn: () => api<Agreement>(`/agreements/${id}`),
    enabled: Boolean(id),
  });
}

/** Invalidates everything an enquiry or agreement change can affect. */
function useRefresh() {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: ['enquiries'] });
    void qc.invalidateQueries({ queryKey: ['agreements'] });
    void qc.invalidateQueries({ queryKey: ['agreement'] });
    void qc.invalidateQueries({ queryKey: ['property'] });
    void qc.invalidateQueries({ queryKey: ['owner'] });
  };
}

export function useEnquiryActions() {
  const refresh = useRefresh();
  return {
    start: useMutation({
      mutationFn: ({ propertyId, text }: { propertyId: string; text: string }) =>
        api<Enquiry>(`/properties/${propertyId}/enquiries`, { method: 'POST', body: { text } }),
      onSuccess: refresh,
    }),
    reply: useMutation({
      mutationFn: ({ id, text }: { id: string; text: string }) =>
        api<Enquiry>(`/enquiries/${id}/messages`, { method: 'POST', body: { text } }),
      onSuccess: refresh,
    }),
    setStatus: useMutation({
      mutationFn: ({ id, status }: { id: string; status: 'open' | 'closed' }) =>
        api<Enquiry>(`/enquiries/${id}`, { method: 'PATCH', body: { status } }),
      onSuccess: refresh,
    }),
  };
}

export function useAgreementActions() {
  const refresh = useRefresh();
  const qc = useQueryClient();
  const done = (a: Agreement) => {
    qc.setQueryData(['agreement', a.id], a);
    refresh();
  };
  return {
    request: useMutation({
      mutationFn: ({
        propertyId,
        ...body
      }: {
        propertyId: string;
        sharing: number;
        startDate: string;
        durationMonths: number;
      }) => api<Agreement>(`/properties/${propertyId}/agreements`, { method: 'POST', body }),
      onSuccess: done,
    }),
    approve: useMutation({
      mutationFn: ({ id, ...body }: { id: string; extraTerms: string[]; noticeDays: number }) =>
        api<Agreement>(`/agreements/${id}/approve`, { method: 'PATCH', body }),
      onSuccess: done,
    }),
    reject: useMutation({
      mutationFn: ({ id, reason }: { id: string; reason: string }) =>
        api<Agreement>(`/agreements/${id}/reject`, { method: 'PATCH', body: { reason } }),
      onSuccess: done,
    }),
    cancel: useMutation({
      mutationFn: (id: string) => api<Agreement>(`/agreements/${id}/cancel`, { method: 'PATCH' }),
      onSuccess: done,
    }),
    sign: useMutation({
      mutationFn: ({ id, fullName }: { id: string; fullName: string }) =>
        api<Agreement>(`/agreements/${id}/sign`, {
          method: 'POST',
          body: { fullName, agree: true },
        }),
      onSuccess: done,
    }),
  };
}
