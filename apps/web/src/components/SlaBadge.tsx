import type { TicketStatus } from '@ticketing/shared';
import { useI18n } from '../i18n/I18nContext';

interface Props {
  deadline: string | Date | null;
  statut: TicketStatus;
}

export default function SlaBadge({ deadline, statut }: Props): JSX.Element | null {
  const { t } = useI18n();
  if (!deadline) return null;

  const end = new Date(deadline).getTime();
  const now = Date.now();
  const closed = statut === 'resolu' || statut === 'ferme';
  const overdue = !closed && end <= now;
  const soon = !closed && !overdue && end - now <= 24 * 3600 * 1000;

  let cls = 'sla-badge sla-ok';
  let label = t('sla.ok');
  if (overdue) {
    cls = 'sla-badge sla-overdue';
    label = t('sla.overdue');
  } else if (soon) {
    cls = 'sla-badge sla-warning';
    label = t('sla.soon');
  }

  return (
    <span className={cls} title={`${t('sla.deadline')} : ${new Date(end).toLocaleString()}`}>
      ⏱ {new Date(end).toLocaleString()} {label}
    </span>
  );
}
