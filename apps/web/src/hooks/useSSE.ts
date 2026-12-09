import { useEffect, useRef, useState } from 'react';

const API_URL = (import.meta.env.VITE_API_URL as string) ?? '/api';

export interface SSEEvent {
  type: string;
  data: string;
  at: Date;
}

/**
 * Server-Sent Events hook. The notifications endpoint lands in sprint 5;
 * until then the hook degrades silently (no events, no crash).
 */
export function useSSE(path: string): { events: SSEEvent[]; connected: boolean } {
  const [events, setEvents] = useState<SSEEvent[]>([]);
  const [connected, setConnected] = useState(false);
  const sourceRef = useRef<EventSource | null>(null);

  useEffect(() => {
    let source: EventSource;
    try {
      source = new EventSource(`${API_URL}${path}`);
    } catch {
      return undefined;
    }
    sourceRef.current = source;

    source.onopen = () => setConnected(true);
    source.onerror = () => setConnected(false);
    source.onmessage = (msg) => {
      setEvents((prev) =>
        [{ type: 'message', data: msg.data, at: new Date() }, ...prev].slice(0, 50),
      );
    };

    return () => {
      source.close();
      sourceRef.current = null;
      setConnected(false);
    };
  }, [path]);

  return { events, connected };
}
