import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { magicApi } from '../../api/endpoints';
import { ApiError } from '../../api/client';
import type { MagicVerify } from '../../types';
import { useI18n } from '../../i18n/I18nContext';
import StatusBadge from '../../components/StatusBadge';

export default function MagicLink(): JSX.Element {
  const { token = '' } = useParams<{ token: string }>();
  const { t } = useI18n();
  const [data, setData] = useState<MagicVerify | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    magicApi
      .verify(token)
      .then(setData)
      .catch((err: unknown) =>
        setError(err instanceof ApiError ? err.message : t('magic.invalid')),
      );
  }, [token, t]);

  if (error) {
    return (
      <div className="narrow center">
        <h1>{t('magic.title')}</h1>
        <p className="error-text">{error}</p>
      </div>
    );
  }

  if (!data) {
    return <p className="center muted">{t('common.loading')}</p>;
  }

  return (
    <div className="narrow">
      <h1>{t('magic.yourTickets')}</h1>
      <p>
        {t('magic.connectedAs')} <strong>{data.email}</strong>
      </p>
      {data.tickets.length === 0 ? (
        <p className="muted">{t('magic.noTickets')}</p>
      ) : (
        <ul className="magic-tickets">
          {data.tickets.map((tk) => (
            <li key={tk.id} className="ticket-card">
              <div className="ticket-card-header">
                <strong className="ticket-numero">{tk.numero}</strong>
                <StatusBadge statut={tk.statut} />
              </div>
              <div className="ticket-sujet">{tk.sujet}</div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
