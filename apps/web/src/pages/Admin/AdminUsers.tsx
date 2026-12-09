import { useCallback, useEffect, useState } from 'react';
import type { Group, Language, Role, User } from '@ticketing/shared';
import { useApi } from '../../api/client';
import { groupsApi, rolesApi, usersApi } from '../../api/endpoints';
import { useI18n } from '../../i18n/I18nContext';
import Modal from '../../components/Modal';
import type { UserWithRoles } from '../../types';

export default function AdminUsers(): JSX.Element {
  const { t } = useI18n();
  const api = useApi();
  const [users, setUsers] = useState<User[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [selected, setSelected] = useState<UserWithRoles | null>(null);
  const [email, setEmail] = useState('');
  const [nom, setNom] = useState('');
  const [langue, setLangue] = useState<Language>('fr');
  const [roleGroupId, setRoleGroupId] = useState('');
  const [roleId, setRoleId] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (): Promise<void> => {
    setLoading(true);
    setError(null);
    try {
      const [u, g, r] = await Promise.all([usersApi.list(api), groupsApi.list(api), rolesApi.list(api)]);
      setUsers(u.users);
      setGroups(g.groups);
      setRoles(r.roles);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur');
    } finally {
      setLoading(false);
    }
  }, [api]);

  useEffect(() => {
    void load();
  }, [load]);

  async function openUser(user: User): Promise<void> {
    const { user: full } = await usersApi.get(api, user.id);
    setSelected(full);
  }

  async function createUser(): Promise<void> {
    setBusy(true);
    try {
      await usersApi.create(api, { email, nom, langue });
      setShowCreate(false);
      setEmail('');
      setNom('');
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function addRole(): Promise<void> {
    if (!selected || !roleGroupId || !roleId) return;
    setBusy(true);
    try {
      await usersApi.addRole(api, selected.id, roleGroupId, roleId);
      const { user: full } = await usersApi.get(api, selected.id);
      setSelected(full);
    } finally {
      setBusy(false);
    }
  }

  async function removeRole(groupId: string, rId: string): Promise<void> {
    if (!selected) return;
    setBusy(true);
    try {
      await usersApi.removeRole(api, selected.id, groupId, rId);
      const { user: full } = await usersApi.get(api, selected.id);
      setSelected(full);
    } finally {
      setBusy(false);
    }
  }

  async function removeUser(id: string): Promise<void> {
    if (!window.confirm(t('admin.users.confirmDelete'))) return;
    await usersApi.remove(api, id);
    await load();
  }

  return (
    <div>
      <div className="row space-between">
        <h1>{t('admin.users.title')}</h1>
        <button className="btn btn-primary" onClick={() => setShowCreate(true)}>
          + {t('admin.users.add')}
        </button>
      </div>
      {error && <p className="error-text">{error}</p>}
      {loading ? (
        <p className="muted">{t('common.loading')}</p>
      ) : users.length === 0 ? (
        <p className="muted">{t('admin.users.noUsers')}</p>
      ) : (
        <table className="table">
          <thead>
            <tr>
              <th>{t('admin.users.nom')}</th>
              <th>{t('admin.users.email')}</th>
              <th>{t('admin.users.langue')}</th>
              <th>{t('common.actions')}</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td>{u.nom}</td>
                <td>{u.email}</td>
                <td>{t(`lang.${u.langue}`)}</td>
                <td className="row">
                  <button className="btn btn-sm" onClick={() => void openUser(u)}>
                    {t('admin.users.roles')}
                  </button>
                  <button className="btn btn-danger btn-sm" onClick={() => void removeUser(u.id)}>
                    {t('common.delete')}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {showCreate && (
        <Modal title={t('admin.users.add')} onClose={() => setShowCreate(false)}>
          <div className="form">
            <label>
              {t('admin.users.email')} *
              <input className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </label>
            <label>
              {t('admin.users.nom')} *
              <input className="input" required minLength={2} value={nom} onChange={(e) => setNom(e.target.value)} />
            </label>
            <label>
              {t('admin.users.langue')}
              <select className="input" value={langue} onChange={(e) => setLangue(e.target.value as Language)}>
                <option value="fr">{t('lang.fr')}</option>
                <option value="en">{t('lang.en')}</option>
              </select>
            </label>
            <div className="row">
              <button className="btn btn-primary" disabled={busy || !email || !nom} onClick={() => void createUser()}>
                {t('common.save')}
              </button>
              <button className="btn" onClick={() => setShowCreate(false)}>
                {t('common.cancel')}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {selected && (
        <Modal title={`${selected.nom} — ${t('admin.users.roles')}`} onClose={() => setSelected(null)}>
          {selected.roles && selected.roles.length > 0 ? (
            <ul className="role-list">
              {selected.roles.map((r) => (
                <li key={`${r.group_id}-${r.role_id}`} className="row space-between">
                  <span>
                    {r.group_nom} — <strong>{r.role_nom}</strong>
                  </span>
                  <button className="btn btn-danger btn-sm" disabled={busy} onClick={() => void removeRole(r.group_id, r.role_id)}>
                    {t('common.delete')}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">{t('admin.users.noRoles')}</p>
          )}
          <div className="form">
            <h3>{t('admin.users.addRole')}</h3>
            <div className="row">
              <select className="input input-sm" value={roleGroupId} onChange={(e) => setRoleGroupId(e.target.value)}>
                <option value="">{t('admin.users.selectGroup')}</option>
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>{g.nom}</option>
                ))}
              </select>
              <select className="input input-sm" value={roleId} onChange={(e) => setRoleId(e.target.value)}>
                <option value="">{t('admin.users.selectRole')}</option>
                {roles.map((r) => (
                  <option key={r.id} value={r.id}>{r.nom}</option>
                ))}
              </select>
              <button className="btn btn-primary btn-sm" disabled={busy || !roleGroupId || !roleId} onClick={() => void addRole()}>
                {t('common.save')}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
