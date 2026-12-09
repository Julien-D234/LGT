import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { TICKET_PRIORITIES, TICKET_STATUSES, type TicketPriority, type TicketStatus } from '@ticketing/shared';
import { useI18n } from '../../i18n/I18nContext';
import { useTickets } from '../../hooks/useTickets';
import { useGroups } from '../../hooks/useGroups';
import SearchBar from '../../components/SearchBar';
import TicketList from '../../components/TicketList';

export default function Tickets(): JSX.Element {
  const { t } = useI18n();
  const [q, setQ] = useState('');
  const [statut, setStatut] = useState<TicketStatus | ''>('');
  const [priorite, setPriorite] = useState<TicketPriority | ''>('');
  const [groupId, setGroupId] = useState('');
  const [page, setPage] = useState(1);

  const filters = useMemo(
    () => ({ q, statut, priorite, groupId, page, limit: 20 }),
    [q, statut, priorite, groupId, page],
  );
  const { tickets, total, loading, error } = useTickets(filters);
  const { groups } = useGroups();
  const pageCount = Math.max(1, Math.ceil(total / 20));

  return (
    <div>
      <div className="row space-between">
        <h1>{t('tickets.title')}</h1>
        <Link to="/new" className="btn btn-primary">
          + {t('tickets.new')}
        </Link>
      </div>

      <div className="filters">
        <SearchBar value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder={t('tickets.searchPlaceholder')} />
        <select className="input" value={statut} onChange={(e) => { setStatut(e.target.value as TicketStatus | ''); setPage(1); }}>
          <option value="">{t('tickets.filterStatus')} — {t('common.all')}</option>
          {TICKET_STATUSES.map((s) => (
            <option key={s} value={s}>{t(`status.${s}`)}</option>
          ))}
        </select>
        <select className="input" value={priorite} onChange={(e) => { setPriorite(e.target.value as TicketPriority | ''); setPage(1); }}>
          <option value="">{t('tickets.filterPriority')} — {t('common.all')}</option>
          {TICKET_PRIORITIES.map((p) => (
            <option key={p} value={p}>{t(`priority.${p}`)}</option>
          ))}
        </select>
        <select className="input" value={groupId} onChange={(e) => { setGroupId(e.target.value); setPage(1); }}>
          <option value="">{t('tickets.filterGroup')} — {t('common.all')}</option>
          {groups.map((g) => (
            <option key={g.id} value={g.id}>{g.nom}</option>
          ))}
        </select>
        <button
          className="btn"
          onClick={() => { setQ(''); setStatut(''); setPriorite(''); setGroupId(''); setPage(1); }}
        >
          {t('tickets.reset')}
        </button>
      </div>

      {error && <p className="error-text">{error}</p>}
      {loading ? <p className="muted">{t('common.loading')}</p> : <TicketList tickets={tickets} />}

      {pageCount > 1 && (
        <div className="row pagination">
          <button className="btn btn-sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
            ← {t('common.back')}
          </button>
          <span>
            {t('common.page')} {page} {t('common.of')} {pageCount} ({total} {t('common.results')})
          </span>
          <button className="btn btn-sm" disabled={page >= pageCount} onClick={() => setPage((p) => p + 1)}>
            →
          </button>
        </div>
      )}
    </div>
  );
}
