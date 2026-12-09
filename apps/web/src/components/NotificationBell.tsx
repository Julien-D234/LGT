import { useSSE } from '../hooks/useSSE';
import { useI18n } from '../i18n/I18nContext';

export default function NotificationBell(): JSX.Element {
  const { t } = useI18n();
  const { events } = useSSE('/notifications/stream');
  return (
    <span className="notification-bell" title={t('notifications.bell')} aria-label={t('notifications.bell')}>
      🔔
      {events.length > 0 && <span className="badge badge-notif">{events.length}</span>}
    </span>
  );
}
