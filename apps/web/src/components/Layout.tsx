import { NavLink, Outlet, Link } from 'react-router-dom';
import { useAuth0 } from '@auth0/auth0-react';
import { useAuth } from '../auth/AuthContext';
import { useI18n } from '../i18n/I18nContext';
import LanguageSwitcher from './LanguageSwitcher';
import NotificationBell from './NotificationBell';

export default function Layout(): JSX.Element {
  const { t } = useI18n();
  const { logout } = useAuth0();
  const { hasPermission } = useAuth();
  const isAdmin = hasPermission('user.manage', 'role.manage', 'group.manage', 'audit.view');

  return (
    <div className="layout">
      <header className="navbar">
        <Link to="/dashboard" className="brand">
          {t('nav.appName')}
        </Link>
        <nav className="nav-links">
          <NavLink to="/dashboard">{t('nav.dashboard')}</NavLink>
          <NavLink to="/tickets">{t('nav.tickets')}</NavLink>
          <NavLink to="/my-tickets">{t('nav.myTickets')}</NavLink>
          <NavLink to="/new" className="btn btn-primary btn-sm">
            + {t('nav.newTicket')}
          </NavLink>
          {isAdmin && <NavLink to="/admin/users">{t('nav.admin')}</NavLink>}
        </nav>
        <div className="nav-right">
          <NotificationBell />
          <LanguageSwitcher />
          <button
            className="btn btn-ghost btn-sm"
            onClick={() => logout({ logoutParams: { returnTo: window.location.origin } })}
          >
            {t('nav.logout')}
          </button>
        </div>
      </header>
      <main className="content">
        <Outlet />
      </main>
    </div>
  );
}
