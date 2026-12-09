import { useEffect, useState } from 'react';
import { useAuth0 } from '@auth0/auth0-react';
import { useApi } from '../api/client';
import { notificationsApi } from '../api/endpoints';
import { useI18n } from '../i18n/I18nContext';

const API_URL = (import.meta.env.VITE_API_URL as string) ?? '/api';

export default function NotificationBell(): JSX.Element {
  const { t } = useI18n();
  const api = useApi();
  const { getAccessTokenSilently } = useAuth0();
  const [unread, setUnread] = useState(0);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    notificationsApi.list(api).then((d) => setUnread(d.unread)).catch(() => undefined);
  }, [api]);

  useEffect(() => {
    let source: EventSource | null = null;
    let cancelled = false;
    getAccessTokenSilently()
      .then((token) => {
        if (cancelled || !token) return;
        source = new EventSource(`${API_URL}/notifications/stream?token=${encodeURIComponent(token)}`);
        source.onopen = () => setConnected(true);
        source.onerror = () => setConnected(false);
        source.addEventListener('notification', () => {
          setUnread((n) => n + 1);
        });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
      source?.close();
      setConnected(false);
    };
  }, [getAccessTokenSilently]);

  return (
    <span
      className="notification-bell"
      title={`${t('notifications.bell')}${connected ? ' •' : ''}`}
      aria-label={t('notifications.bell')}
    >
      🔔
      {unread > 0 && <span className="badge badge-notif">{unread}</span>}
    </span>
  );
}
