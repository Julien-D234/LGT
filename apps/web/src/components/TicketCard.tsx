import { Link } from 'react-router-dom';
import type { TicketRow } from '../types';
import StatusBadge from './StatusBadge';
import PriorityBadge from './PriorityBadge';
import SlaBadge from './SlaBadge';
import { useI18n } from '../i18n/I18nContext';

export default function TicketCard({ ticket }: { ticket: TicketRow }): JSX.Element {
  const { t } = useI18n();
  return (
    <Link to={`/tickets/${ticket.id}`} className="ticket-card">
      <div className="ticket-card-header">
        <strong className="ticket-numero">{ticket.numero}</strong>
        <StatusBadge statut={ticket.statut} />
        <PriorityBadge priorite={ticket.priorite} />
      </div>
      <div className="ticket-sujet">{ticket.sujet}</div>
      <div className="ticket-meta">
        <span>{ticket.group_nom}</span>
        <span>
          {ticket.agent_nom ?? t('ticketDetail.unassigned')}
        </span>
        <span>
          {t('common.createdAt')} {new Date(ticket.created_at).toLocaleDateString()}
        </span>
        <SlaBadge deadline={ticket.sla_deadline} statut={ticket.statut} />
      </div>
    </Link>
  );
}
