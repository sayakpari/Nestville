import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { useAuth } from '../auth/context';

/** Save/un-save a listing. Visitors are sent to log in first and brought back afterwards. */
export function useSaveToggle() {
  const { user, setUser } = useAuth();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();

  const mutation = useMutation({
    mutationFn: ({ id, save }: { id: string; save: boolean }) =>
      api<{ savedProperties: string[] }>(`/me/saved/${id}`, { method: save ? 'POST' : 'DELETE' }),
    onSuccess: (res) => {
      if (user) setUser({ ...user, savedProperties: res.savedProperties });
      void qc.invalidateQueries({ queryKey: ['saved'] });
      void qc.invalidateQueries({ queryKey: ['property'] });
    },
  });

  const isSaved = (id: string) => Boolean(user?.savedProperties?.includes(id));

  const toggle = (id: string) => {
    if (!user) {
      void navigate('/login', { state: { from: location.pathname + location.search } });
      return;
    }
    mutation.mutate({ id, save: !isSaved(id) });
  };

  return { toggle, isSaved, canSave: !user || user.role === 'tenant', pending: mutation.isPending };
}
