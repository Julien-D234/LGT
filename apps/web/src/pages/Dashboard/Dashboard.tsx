import { Link } from 'react-router-dom';
import { useAuth0 } from '@auth0/auth0-react';
import { useAuth } from '../../auth/AuthContext';
import { useI18n } from '../../i18n/I18nContext';
import { useTickets } from '../../hooks/useTickets';
import TicketList from '../../components/TicketList';

export default function Dashboard(): JSX.Element {
  const { user } = useAuth0();
  const { dbUser } = useAuth();
  const { t } = useI18n();
  const { tickets, loading } = useTickets({ limit: 8 });

  const count = (statuts: string[]): number =>
    tickets.filter((tk) => statuts.includes(tk.statut)).length;

  return (
    <div>
      <h1>{t('nav.dashboard')}</h1>
      <p>
        {t('dashboard.welcome')}, {dbUser?.nom ?? user?.name ?? user?.email}
      </p>

      <div className="stats">
        <div className="stat-card">
          <span className="stat-value">{tickets.length}</span>
          <span className="stat-label">{t('dashboard.total')}</span>
        </div>
        <div className="stat-card">
          <span className="stat-value">{count(['nouveau', 'ouvert'])}</span>
          <span className="stat-label">{t('dashboard.open')}</span>
        </div>
        <div className="stat-card">
          <span className="stat-value">{count(['en_cours', 'en_attente'])}</span>
          <span className="stat-label">{t('dashboard.inProgress')}</span>
        </div>
        <div className="stat-card">
          <span className="stat-value">{count(['resolu'])}</span>
          <span className="stat-label">{t('dashboard.resolved')}</span>
        </div>
      </div>

      <div className="row space-between">
        <h2>{t('dashboard.recentTickets')}</h2>
        <Link to="/tickets" className="btn btn-ghost btn-sm">
          {t('dashboard.viewAll')}
        </Link>
      </div>
      {loading ? <p className="muted">{t('common.loading')}</p> : <TicketList tickets={tickets} />}
    </div>
  );
}
