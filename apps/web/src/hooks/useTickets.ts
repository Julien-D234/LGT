import { useCallback, useEffect, useState } from 'react';
import { useApi } from '../api/client';
import { ticketsApi, type TicketFilters } from '../api/endpoints';
import type { TicketRow } from '../types';

interface TicketsState {
  tickets: TicketRow[];
  total: number;
  page: number;
  limit: number;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
}

export function useTickets(filters: TicketFilters): TicketsState {
  const api = useApi();
  const [state, setState] = useState<Omit<TicketsState, 'refresh'>>({
    tickets: [],
    total: 0,
    page: 1,
    limit: 20,
    loading: true,
    error: null,
  });

  const refresh = useCallback(async (): Promise<void> => {
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const data = await ticketsApi.list(api, filters);
      setState({ tickets: data.tickets, total: data.total, page: data.page, limit: data.limit, loading: false, error: null });
    } catch (err) {
      setState((s) => ({ ...s, loading: false, error: err instanceof Error ? err.message : 'Erreur' }));
    }
  }, [api, JSON.stringify(filters)]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { ...state, refresh };
}
