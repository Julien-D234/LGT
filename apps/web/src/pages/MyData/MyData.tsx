import { useState } from 'react';
import { useAuth0 } from '@auth0/auth0-react';
import { useApi } from '../../api/client';
import { rgpdApi } from '../../api/endpoints';
import { useI18n } from '../../i18n/I18nContext';
import Modal from '../../components/Modal';

export default function MyData(): JSX.Element {
  const { t } = useI18n();
  const api = useApi();
  const { logout } = useAuth0();
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  async function exportData(): Promise<void> {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const data = await rgpdApi.export(api);
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `lgt-export-rgpd-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setMessage(t('myData.exported'));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur');
    } finally {
      setBusy(false);
    }
  }

  async function erase(): Promise<void> {
    setBusy(true);
    setError(null);
    try {
      await rgpdApi.erase(api);
      logout({ logoutParams: { returnTo: window.location.origin } });
    } catch (err) {
      setBusy(false);
      setShowConfirm(false);
      setError(err instanceof Error ? err.message : 'Erreur');
    }
  }

  return (
    <div>
      <h1>{t('myData.title')}</h1>
      {error && <p className="error-text">{error}</p>}
      {message && <p className="success-text">{message}</p>}
      <div className="card" style={{ maxWidth: 560 }}>
        <h2>{t('myData.export.title')}</h2>
        <p className="muted">{t('myData.export.help')}</p>
        <button className="btn btn-primary" onClick={() => void exportData()} disabled={busy}>
          {t('myData.export.button')}
        </button>
      </div>
      <div className="card" style={{ maxWidth: 560, marginTop: 16 }}>
        <h2>{t('myData.erase.title')}</h2>
        <p className="muted">{t('myData.erase.help')}</p>
        <button className="btn btn-danger" onClick={() => setShowConfirm(true)} disabled={busy}>
          {t('myData.erase.button')}
        </button>
      </div>
      {showConfirm && (
        <Modal title={t('myData.erase.confirmTitle')} onClose={() => setShowConfirm(false)}>
          <p>{t('myData.erase.confirmBody')}</p>
          <div className="row" style={{ gap: 8, marginTop: 16 }}>
            <button className="btn btn-ghost" onClick={() => setShowConfirm(false)}>
              {t('common.cancel')}
            </button>
            <button className="btn btn-danger" onClick={() => void erase()} disabled={busy}>
              {t('common.confirm')}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
