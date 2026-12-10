import { useCallback, useEffect, useState } from 'react';
import { useApi } from '../../api/client';
import { groupsApi, slaApi, teamsApi, type SlaPolicyRow } from '../../api/endpoints';
import type { Group, TicketPriority } from '@ticketing/shared';
import { TICKET_PRIORITIES } from '@ticketing/shared';
import { useI18n } from '../../i18n/I18nContext';

const PRIORITY_LABELS: Record<TicketPriority, string> = {
  basse: 'priority.basse',
  normale: 'priority.normale',
  haute: 'priority.haute',
  critique: 'priority.critique',
};

export default function AdminSla(): JSX.Element {
  const { t } = useI18n();
  const api = useApi();
  const [policies, setPolicies] = useState<SlaPolicyRow[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [groupId, setGroupId] = useState('');
  const [priorite, setPriorite] = useState<TicketPriority>('normale');
  const [delai, setDelai] = useState('72');
  const [alerte, setAlerte] = useState('12');

  const load = useCallback(async (): Promise<void> => {
    setLoading(true);
    setError(null);
    try {
      const [slaData, groupsData] = await Promise.all([slaApi.list(api), groupsApi.list(api)]);
      setPolicies(slaData.policies);
      setGroups(groupsData.groups);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur');
    } finally {
      setLoading(false);
    }
  }, [api]);

  useEffect(() => {
    void load();
  }, [load]);

  async function create(): Promise<void> {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await slaApi.create(api, {
        groupId: groupId || null,
        priorite,
        delaiResolutionHeures: Number(delai),
        alerteAvantHeures: Number(alerte),
      });
      setMessage(t('adminSla.created'));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur');
    } finally {
      setBusy(false);
    }
  }

  async function toggleActive(p: SlaPolicyRow): Promise<void> {
    setBusy(true);
    setError(null);
    try {
      await slaApi.update(api, p.id, { active: !p.active });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur');
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string): Promise<void> {
    setBusy(true);
    setError(null);
    try {
      await slaApi.remove(api, id);
      setMessage(t('adminSla.deleted'));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur');
    } finally {
      setBusy(false);
    }
  }

  async function testTeams(): Promise<void> {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const res = await teamsApi.test(api);
      setMessage(res.configured ? t('adminSla.teamsOk') : t('adminSla.teamsNotConfigured'));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <h1>{t('adminSla.title')}</h1>
      {error && <p className="error-text">{error}</p>}
      {message && <p className="success-text">{message}</p>}
      {loading ? (
        <p className="muted">{t('common.loading')}</p>
      ) : (
        <>
          <div className="card" style={{ maxWidth: 720 }}>
            <h2>{t('adminSla.list')}</h2>
            <table className="table">
              <thead>
                <tr>
                  <th>{t('adminSla.group')}</th>
                  <th>{t('adminSla.priority')}</th>
                  <th>{t('adminSla.delayHours')}</th>
                  <th>{t('adminSla.alertBeforeHours')}</th>
                  <th>{t('adminSla.active')}</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {policies.map((p) => (
                  <tr key={p.id} style={{ opacity: p.active ? 1 : 0.5 }}>
                    <td>{p.group_nom ?? t('adminSla.global')}</td>
                    <td>{t(PRIORITY_LABELS[p.priorite])}</td>
                    <td>{p.delai_resolution_heures}h</td>
                    <td>{p.alerte_avant_heures}h</td>
                    <td>
                      <button className="btn btn-sm" onClick={() => void toggleActive(p)} disabled={busy}>
                        {p.active ? t('adminSla.disable') : t('adminSla.enable')}
                      </button>
                    </td>
                    <td>
                      <button className="btn btn-danger btn-sm" onClick={() => void remove(p.id)} disabled={busy}>
                        {t('common.delete')}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="card" style={{ maxWidth: 720, marginTop: 16 }}>
            <h2>{t('adminSla.add')}</h2>
            <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
              <select value={groupId} onChange={(e) => setGroupId(e.target.value)}>
                <option value="">{t('adminSla.global')}</option>
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>{g.nom}</option>
                ))}
              </select>
              <select value={priorite} onChange={(e) => setPriorite(e.target.value as TicketPriority)}>
                {TICKET_PRIORITIES.map((p) => (
                  <option key={p} value={p}>{t(PRIORITY_LABELS[p])}</option>
                ))}
              </select>
              <input
                type="number" min={1} value={delai} style={{ width: 90 }}
                onChange={(e) => setDelai(e.target.value)}
                title={t('adminSla.delayHours')}
              />
              <input
                type="number" min={0} value={alerte} style={{ width: 90 }}
                onChange={(e) => setAlerte(e.target.value)}
                title={t('adminSla.alertBeforeHours')}
              />
              <button className="btn btn-primary" onClick={() => void create()} disabled={busy}>
                {t('common.add')}
              </button>
            </div>
            <p className="muted" style={{ marginTop: 12 }}>{t('adminSla.help')}</p>
          </div>

          <div className="card" style={{ maxWidth: 720, marginTop: 16 }}>
            <h2>{t('adminSla.teams')}</h2>
            <button className="btn btn-primary" onClick={() => void testTeams()} disabled={busy}>
              {t('adminSla.teamsTest')}
            </button>
            <p className="muted" style={{ marginTop: 12 }}>{t('adminSla.teamsHelp')}</p>
          </div>
        </>
      )}
    </div>
  );
}
