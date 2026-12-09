import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { TICKET_PRIORITIES, type TicketPriority } from '@ticketing/shared';
import { useApi } from '../../api/client';
import { ticketsApi } from '../../api/endpoints';
import { useI18n } from '../../i18n/I18nContext';
import { useGroups } from '../../hooks/useGroups';
import GroupSelector from '../../components/GroupSelector';

export default function NewTicket(): JSX.Element {
  const { t } = useI18n();
  const { groupSlug } = useParams<{ groupSlug?: string }>();
  const navigate = useNavigate();
  const api = useApi();
  const { groups, loading } = useGroups();

  const preselected = useMemo(
    () => groups.find((g) => g.slug === groupSlug)?.id ?? '',
    [groups, groupSlug],
  );

  const [sujet, setSujet] = useState('');
  const [description, setDescription] = useState('');
  const [priorite, setPriorite] = useState<TicketPriority>('normale');
  const [groupId, setGroupId] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (preselected) setGroupId(preselected);
  }, [preselected]);

  async function submit(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const { ticket } = await ticketsApi.create(api, { sujet, description, priorite, groupId });
      navigate(`/tickets/${ticket.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur');
      setBusy(false);
    }
  }

  return (
    <div className="narrow">
      <h1>{t('newTicket.title')}</h1>
      {loading ? (
        <p className="muted">{t('common.loading')}</p>
      ) : (
        <form onSubmit={(e) => void submit(e)} className="form">
          <label>
            {t('newTicket.sujet')} *
            <input className="input" value={sujet} minLength={3} required onChange={(e) => setSujet(e.target.value)} />
          </label>
          <label>
            {t('newTicket.description')} *
            <textarea className="input" rows={6} value={description} minLength={5} required onChange={(e) => setDescription(e.target.value)} />
          </label>
          <label>
            {t('newTicket.priorite')}
            <select className="input" value={priorite} onChange={(e) => setPriorite(e.target.value as TicketPriority)}>
              {TICKET_PRIORITIES.map((p) => (
                <option key={p} value={p}>{t(`priority.${p}`)}</option>
              ))}
            </select>
          </label>
          <label>
            {t('newTicket.group')} *
            <GroupSelector groups={groups} value={groupId} onChange={setGroupId} required />
          </label>
          {error && <p className="error-text">{error}</p>}
          <button className="btn btn-primary" type="submit" disabled={busy || !groupId}>
            {busy ? t('newTicket.creating') : t('newTicket.submit')}
          </button>
        </form>
      )}
    </div>
  );
}
