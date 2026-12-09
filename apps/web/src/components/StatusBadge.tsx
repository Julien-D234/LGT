import type { TicketStatus } from '@ticketing/shared';
import { useI18n } from '../i18n/I18nContext';

export default function StatusBadge({ statut }: { statut: TicketStatus | string }): JSX.Element {
  const { t } = useI18n();
  return <span className={`badge badge-status-${statut}`}>{t(`status.${statut}`)}</span>;
}
