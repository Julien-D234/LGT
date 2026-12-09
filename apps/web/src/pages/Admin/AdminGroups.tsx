import { useCallback, useEffect, useState } from 'react';
import type { Group } from '@ticketing/shared';
import { useApi } from '../../api/client';
import { groupsApi } from '../../api/endpoints';
import { useI18n } from '../../i18n/I18nContext';
import Modal from '../../components/Modal';

export default function AdminGroups(): JSX.Element {
  const { t } = useI18n();
  const api = useApi();
  const [groups, setGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Group | null>(null);
  const [nom, setNom] = useState('');
  const [slug, setSlug] = useState('');
  const [emailInbound, setEmailInbound] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (): Promise<void> => {
    setLoading(true);
    setError(null);
    try {
      const data = await groupsApi.list(api);
      setGroups(data.groups);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur');
    } finally {
      setLoading(false);
    }
  }, [api]);

  useEffect(() => {
    void load();
  }, [load]);

  function openCreate(): void {
    setEditing(null);
    setNom('');
    setSlug('');
    setEmailInbound('');
    setShowForm(true);
  }

  function openEdit(group: Group): void {
    setEditing(group);
    setNom(group.nom);
    setSlug(group.slug);
    setEmailInbound(group.email_inbound ?? '');
    setShowForm(true);
  }

  async function save(): Promise<void> {
    setBusy(true);
    try {
      if (editing) {
        await groupsApi.update(api, editing.id, { nom, emailInbound: emailInbound || null });
      } else {
        await groupsApi.create(api, { nom, slug, emailInbound: emailInbound || undefined });
      }
      setShowForm(false);
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function removeGroup(group: Group): Promise<void> {
    if (!window.confirm(t('admin.groups.confirmDelete'))) return;
    await groupsApi.remove(api, group.id);
    await load();
  }

  return (
    <div>
      <div className="row space-between">
        <h1>{t('admin.groups.title')}</h1>
        <button className="btn btn-primary" onClick={openCreate}>
          + {t('admin.groups.add')}
        </button>
      </div>
      {error && <p className="error-text">{error}</p>}
      {loading ? (
        <p className="muted">{t('common.loading')}</p>
      ) : groups.length === 0 ? (
        <p className="muted">{t('admin.groups.noGroups')}</p>
      ) : (
        <table className="table">
          <thead>
            <tr>
              <th>{t('admin.groups.nom')}</th>
              <th>{t('admin.groups.slug')}</th>
              <th>{t('admin.groups.emailInbound')}</th>
              <th>{t('common.actions')}</th>
            </tr>
          </thead>
          <tbody>
            {groups.map((g) => (
              <tr key={g.id}>
                <td>{g.nom}</td>
                <td>
                  <code>/new/{g.slug}</code>
                </td>
                <td className="muted">{g.email_inbound ?? '—'}</td>
                <td className="row">
                  <button className="btn btn-sm" onClick={() => openEdit(g)}>
                    {t('common.edit')}
                  </button>
                  <button className="btn btn-danger btn-sm" onClick={() => void removeGroup(g)}>
                    {t('common.delete')}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {showForm && (
        <Modal title={editing ? t('common.edit') : t('admin.groups.add')} onClose={() => setShowForm(false)}>
          <div className="form">
            <label>
              {t('admin.groups.nom')} *
              <input className="input" required minLength={2} value={nom} onChange={(e) => setNom(e.target.value)} />
            </label>
            {!editing && (
              <label>
                {t('admin.groups.slug')} *
                <input
                  className="input"
                  required
                  pattern="[a-z0-9-]+"
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                />
              </label>
            )}
            <label>
              {t('admin.groups.emailInbound')}
              <input className="input" type="email" value={emailInbound} onChange={(e) => setEmailInbound(e.target.value)} />
            </label>
            <div className="row">
              <button
                className="btn btn-primary"
                disabled={busy || nom.trim().length < 2 || (!editing && !/^[a-z0-9-]+$/.test(slug))}
                onClick={() => void save()}
              >
                {t('common.save')}
              </button>
              <button className="btn" onClick={() => setShowForm(false)}>
                {t('common.cancel')}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
