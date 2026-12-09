import type { TicketPriority } from '@ticketing/shared';
import { useI18n } from '../i18n/I18nContext';

export default function PriorityBadge({ priorite }: { priorite: TicketPriority | string }): JSX.Element {
  const { t } = useI18n();
  return <span className={`badge badge-priority-${priorite}`}>{t(`priority.${priorite}`)}</span>;
}
