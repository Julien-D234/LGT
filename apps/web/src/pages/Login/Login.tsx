import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth0 } from '@auth0/auth0-react';
import { useI18n } from '../../i18n/I18nContext';

export default function Login(): JSX.Element {
  const { loginWithRedirect, isLoading, isAuthenticated } = useAuth0();
  const navigate = useNavigate();
  const { t } = useI18n();

  useEffect(() => {
    if (isAuthenticated) {
      navigate('/dashboard', { replace: true });
    }
  }, [isAuthenticated, navigate]);

  return (
    <div className="narrow center" style={{ marginTop: 80 }}>
      <h1>{t('login.title')}</h1>
      <p>{t('login.subtitle')}</p>
      <button className="btn btn-primary" onClick={() => loginWithRedirect()} disabled={isLoading}>
        {isLoading ? t('login.connecting') : t('login.connect')}
      </button>
    </div>
  );
}
