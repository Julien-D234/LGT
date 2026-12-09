import { useCallback, useEffect, useState } from 'react';
import { useApi } from '../api/client';
import { commentsApi } from '../api/endpoints';
import type { CommentRow } from '../types';

interface CommentsState {
  comments: CommentRow[];
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
}

export function useComments(ticketId: string, internal = false): CommentsState {
  const api = useApi();
  const [state, setState] = useState<Omit<CommentsState, 'refresh'>>({
    comments: [],
    loading: true,
    error: null,
  });

  const refresh = useCallback(async (): Promise<void> => {
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const data = await commentsApi.list(api, ticketId, internal);
      setState({ comments: data.comments, loading: false, error: null });
    } catch (err) {
      setState((s) => ({ ...s, loading: false, error: err instanceof Error ? err.message : 'Erreur' }));
    }
  }, [api, ticketId, internal]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { ...state, refresh };
}
