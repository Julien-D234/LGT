import { useCallback, useEffect, useState } from 'react';
import type { Permission, Role } from '@ticketing/shared';
import { useApi } from '../../api/client';
import { rolesApi } from '../../api/endpoints';
import { useI18n } from '../../i18n/I18nContext';
import Modal from '../../components/Modal';

export default function AdminRoles(): JSX.Element {
  const { t } = useI18n();
  const api = useApi();
  const [roles, setRoles] = useState<Role[]>([]);
  const [allPermissions, setAllPermissions] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Role | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [nom, setNom] = useState('');
  const [description, setDescription] = useState('');
  const [perms, setPerms] = useState<Permission[]>([]);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (): Promise<void> => {
    setLoading(true);
    setError(null);
    try {
      const data = await rolesApi.list(api);
      setRoles(data.roles);
      setAllPermissions(data.allPermissions);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur');
    } finally {
      setLoading(false);
    }
  }, [api]);

  useEffect(() => {
    void load();
  }, [load]);

  function togglePerm(p: Permission): void {
    setPerms((prev) => (prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]));
  }

  function openCreate(): void {
    setNom('');
    setDescription('');
    setPerms([]);
    setEditing(null);
    setShowCreate(true);
  }

  function openEdit(role: Role): void {
    setEditing(role);
    setNom(role.nom);
    setDescription(role.description ?? '');
    setPerms(role.permissions);
    setShowCreate(true);
  }

  async function save(): Promise<void> {
    setBusy(true);
    try {
      if (editing) {
        await rolesApi.update(api, editing.id, { nom, description, permissions: perms });
      } else {
        await rolesApi.create(api, { nom, description, permissions: perms });
      }
      setShowCreate(false);
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function removeRole(role: Role): Promise<void> {
    if (!window.confirm(t('admin.roles.confirmDelete'))) return;
    await rolesApi.remove(api, role.id);
    await load();
  }

  return (
    <div>
      <div className="row space-between">
        <h1>{t('admin.roles.title')}</h1>
        <button className="btn btn-primary" onClick={openCreate}>
          + {t('admin.roles.add')}
        </button>
      </div>
      {error && <p className="error-text">{error}</p>}
      {loading ? (
        <p className="muted">{t('common.loading')}</p>
      ) : roles.length === 0 ? (
        <p className="muted">{t('admin.roles.noRoles')}</p>
      ) : (
        <table className="table">
          <thead>
            <tr>
              <th>{t('admin.roles.nom')}</th>
              <th>{t('admin.roles.description')}</th>
              <th>{t('admin.roles.permissions')}</th>
              <th>{t('common.actions')}</th>
            </tr>
          </thead>
          <tbody>
            {roles.map((r) => (
              <tr key={r.id}>
                <td>
                  {r.nom}
                  {r.is_system && <span className="badge badge-internal"> {t('admin.roles.system')}</span>}
                </td>
                <td className="muted">{r.description ?? '—'}</td>
                <td className="muted">{r.permissions.length}</td>
                <td className="row">
                  {!r.is_system && (
                    <>
                      <button className="btn btn-sm" onClick={() => openEdit(r)}>
                        {t('common.edit')}
                      </button>
                      <button className="btn btn-danger btn-sm" onClick={() => void removeRole(r)}>
                        {t('common.delete')}
                      </button>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {showCreate && (
        <Modal title={editing ? t('common.edit') : t('admin.roles.add')} onClose={() => setShowCreate(false)}>
          <div className="form">
            <label>
              {t('admin.roles.nom')} *
              <input className="input" required minLength={2} value={nom} onChange={(e) => setNom(e.target.value)} />
            </label>
            <label>
              {t('admin.roles.description')}
              <input className="input" value={description} onChange={(e) => setDescription(e.target.value)} />
            </label>
            <fieldset className="perm-matrix">
              <legend>{t('admin.roles.permissions')}</legend>
              {allPermissions.map((p) => (
                <label key={p} className="checkbox">
                  <input
                    type="checkbox"
                    checked={perms.includes(p as Permission)}
                    onChange={() => togglePerm(p as Permission)}
                  />
                  {p}
                </label>
              ))}
            </fieldset>
            <div className="row">
              <button className="btn btn-primary" disabled={busy || nom.trim().length < 2} onClick={() => void save()}>
                {t('common.save')}
              </button>
              <button className="btn" onClick={() => setShowCreate(false)}>
                {t('common.cancel')}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
