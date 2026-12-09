import type { TicketRow } from '../types';
import TicketCard from './TicketCard';
import { useI18n } from '../i18n/I18nContext';

export default function TicketList({ tickets }: { tickets: TicketRow[] }): JSX.Element {
  const { t } = useI18n();
  if (tickets.length === 0) {
    return <p className="muted">{t('common.noResults')}</p>;
  }
  return (
    <div className="ticket-list">
      {tickets.map((ticket) => (
        <TicketCard key={ticket.id} ticket={ticket} />
      ))}
    </div>
  );
}
