import { useCallback, useEffect, useState } from 'react';
import type { Group } from '@ticketing/shared';
import { useApi } from '../api/client';
import { groupsApi } from '../api/endpoints';

interface GroupsState {
  groups: Group[];
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
}

export function useGroups(): GroupsState {
  const api = useApi();
  const [state, setState] = useState<Omit<GroupsState, 'refresh'>>({
    groups: [],
    loading: true,
    error: null,
  });

  const refresh = useCallback(async (): Promise<void> => {
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const data = await groupsApi.list(api);
      setState({ groups: data.groups, loading: false, error: null });
    } catch (err) {
      setState((s) => ({ ...s, loading: false, error: err instanceof Error ? err.message : 'Erreur' }));
    }
  }, [api]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { ...state, refresh };
}
