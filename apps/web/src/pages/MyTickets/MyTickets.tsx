import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { useI18n } from '../../i18n/I18nContext';
import { useTickets } from '../../hooks/useTickets';
import TicketList from '../../components/TicketList';

export default function MyTickets(): JSX.Element {
  const { t } = useI18n();
  const { dbUser } = useAuth();
  const { tickets, loading, error } = useTickets({ limit: 50 });

  const mine = useMemo(
    () => tickets.filter((tk) => tk.demandeur_id === dbUser?.id),
    [tickets, dbUser],
  );

  return (
    <div>
      <div className="row space-between">
        <h1>{t('myTickets.title')}</h1>
        <Link to="/new" className="btn btn-primary">+ {t('tickets.new')}</Link>
      </div>
      {error && <p className="error-text">{error}</p>}
      {loading ? (
        <p className="muted">{t('common.loading')}</p>
      ) : mine.length === 0 ? (
        <p className="muted">{t('myTickets.empty')}</p>
      ) : (
        <TicketList tickets={mine} />
      )}
    </div>
  );
}
