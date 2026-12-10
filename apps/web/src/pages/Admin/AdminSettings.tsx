import { useCallback, useEffect, useState } from 'react';
import { useApi } from '../../api/client';
import { settingsApi, type AppSettings } from '../../api/endpoints';
import { useI18n } from '../../i18n/I18nContext';

export default function AdminSettings(): JSX.Element {
  const { t } = useI18n();
  const api = useApi();
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [days, setDays] = useState('1095');
  const [enabled, setEnabled] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (): Promise<void> => {
    setLoading(true);
    setError(null);
    try {
      const data = await settingsApi.get(api);
      setSettings(data.settings);
      setEnabled(Boolean(data.settings.retention_enabled));
      setDays(String(data.settings.retention_days ?? 1095));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur');
    } finally {
      setLoading(false);
    }
  }, [api]);

  useEffect(() => {
    void load();
  }, [load]);

  async function save(): Promise<void> {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const data = await settingsApi.update(api, { retention_enabled: enabled, retention_days: Number(days) });
      setSettings(data.settings);
      setMessage(t('adminSettings.saved'));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur');
    } finally {
      setBusy(false);
    }
  }

  async function purge(): Promise<void> {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const data = await settingsApi.purgeRetention(api);
      setMessage(`${t('adminSettings.purged')} : ${data.deleted}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <h1>{t('adminSettings.title')}</h1>
      {error && <p className="error-text">{error}</p>}
      {message && <p className="success-text">{message}</p>}
      {loading || !settings ? (
        <p className="muted">{t('common.loading')}</p>
      ) : (
        <div className="card" style={{ maxWidth: 480 }}>
          <h2>{t('adminSettings.retention.title')}</h2>
          <label className="row" style={{ gap: 8 }}>
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => setEnabled(e.target.checked)}
            />
            {t('adminSettings.retention.enabled')}
          </label>
          <label className="row" style={{ gap: 8, marginTop: 12 }}>
            {t('adminSettings.retention.days')}
            <input
              type="number"
              min={1}
              max={3650}
              value={days}
              onChange={(e) => setDays(e.target.value)}
              style={{ width: 100 }}
            />
          </label>
          <div className="row" style={{ gap: 8, marginTop: 16 }}>
            <button className="btn btn-primary" onClick={() => void save()} disabled={busy}>
              {t('common.save')}
            </button>
            <button className="btn btn-danger" onClick={() => void purge()} disabled={busy}>
              {t('adminSettings.retention.purge')}
            </button>
          </div>
          <p className="muted" style={{ marginTop: 12 }}>
            {t('adminSettings.retention.help')}
          </p>
        </div>
      )}
    </div>
  );
}
