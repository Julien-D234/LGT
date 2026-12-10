import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { TICKET_PRIORITIES, TICKET_STATUSES, type Permission, type TicketPriority, type TicketStatus, type User } from '@ticketing/shared';
import { useApi } from '../../api/client';
import { attachmentsApi, ticketsApi, uploadAttachments, usersApi, type AttachmentItem } from '../../api/endpoints';
import { useAuth0 } from '@auth0/auth0-react';
import { useAuth } from '../../auth/AuthContext';
import { useI18n } from '../../i18n/I18nContext';
import { useComments } from '../../hooks/useComments';
import type { TicketRow } from '../../types';
import StatusBadge from '../../components/StatusBadge';
import PriorityBadge from '../../components/PriorityBadge';
import SlaBadge from '../../components/SlaBadge';
import CommentThread from '../../components/CommentThread';

export default function TicketDetail(): JSX.Element {
  const { id = '' } = useParams<{ id: string }>();
  const { t } = useI18n();
  const api = useApi();
  const navigate = useNavigate();
  const { hasPermission } = useAuth();
  const { getAccessTokenSilently } = useAuth0();
  const { comments, refresh: refreshComments } = useComments(id, true);

  const [ticket, setTicket] = useState<TicketRow | null>(null);
  const [agents, setAgents] = useState<User[]>([]);
  const [attachments, setAttachments] = useState<AttachmentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const loadAttachments = useCallback(async (): Promise<void> => {
    try {
      const data = await attachmentsApi.list(api, id);
      setAttachments(data.attachments);
    } catch {
      setAttachments([]);
    }
  }, [api, id]);

  useEffect(() => {
    void loadAttachments();
  }, [loadAttachments]);

  async function onUploadFiles(files: FileList | null): Promise<void> {
    if (!files || files.length === 0) return;
    setBusy(true);
    try {
      const token = await getAccessTokenSilently();
      if (!token) return;
      await uploadAttachments(token, id, Array.from(files));
      await loadAttachments();
    } finally {
      setBusy(false);
    }
  }

  const load = useCallback(async (): Promise<void> => {
    setLoading(true);
    setError(null);
    try {
      const data = await ticketsApi.get(api, id);
      setTicket(data.ticket);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur');
    } finally {
      setLoading(false);
    }
  }, [api, id]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (hasPermission('user.view' as Permission)) {
      usersApi.list(api).then((d) => setAgents(d.users)).catch(() => undefined);
    }
  }, [api, hasPermission]);

  async function act(fn: () => Promise<{ ticket: TicketRow }>): Promise<void> {
    setBusy(true);
    try {
      const { ticket: updated } = await fn();
      setTicket(updated);
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <p className="muted">{t('common.loading')}</p>;
  if (error || !ticket) return <p className="error-text">{error ?? t('tickets.notFound')}</p>;

  return (
    <div>
      <button className="btn btn-ghost btn-sm" onClick={() => navigate(-1)}>
        ← {t('common.back')}
      </button>

      <div className="ticket-detail-header">
        <h1>
          <span className="ticket-numero">{ticket.numero}</span> {ticket.sujet}
        </h1>
        <div className="row">
          <StatusBadge statut={ticket.statut} />
          <PriorityBadge priorite={ticket.priorite} />
        </div>
      </div>

      <div className="ticket-meta-block">
        <p><strong>{t('ticketDetail.group')} :</strong> {ticket.group_nom}</p>
        <p><strong>{t('ticketDetail.demandeur')} :</strong> {ticket.demandeur_nom} ({ticket.demandeur_email})</p>
        <p>
          <strong>{t('ticketDetail.assignedTo')} :</strong>{' '}
          {ticket.agent_nom ? `${ticket.agent_nom} (${ticket.agent_email})` : t('ticketDetail.unassigned')}
        </p>
        <p><strong>{t('common.createdAt')} :</strong> {new Date(ticket.created_at).toLocaleString()}</p>
        {ticket.sla_deadline && (
          <p>
            <strong>{t('ticketDetail.sla')} :</strong>{' '}
            <SlaBadge deadline={ticket.sla_deadline} statut={ticket.statut} />
          </p>
        )}
        {ticket.retention_until && (
          <p><strong>{t('ticketDetail.retention')} :</strong> {new Date(ticket.retention_until).toLocaleDateString()}</p>
        )}
      </div>

      <p className="ticket-description">{ticket.description}</p>

      <div className="row actions-bar">
        {hasPermission('ticket.assign.self' as Permission) && !ticket.agent_id && (
          <button className="btn btn-primary btn-sm" disabled={busy} onClick={() => void act(() => ticketsApi.assignSelf(api, ticket.id))}>
            {t('ticketDetail.assignSelf')}
          </button>
        )}
        {hasPermission('ticket.assign.other' as Permission) && agents.length > 0 && (
          <select
            className="input input-sm"
            value=""
            onChange={(e) => {
              if (e.target.value) void act(() => ticketsApi.assignOther(api, ticket.id, e.target.value));
            }}
          >
            <option value="">{t('ticketDetail.assignOther')}…</option>
            {agents.map((u) => (
              <option key={u.id} value={u.id}>{u.nom}</option>
            ))}
          </select>
        )}
        {hasPermission('ticket.edit.status' as Permission) && (
          <select
            className="input input-sm"
            value={ticket.statut}
            onChange={(e) => void act(() => ticketsApi.update(api, ticket.id, { statut: e.target.value as TicketStatus }))}
          >
            {TICKET_STATUSES.map((s) => (
              <option key={s} value={s}>{t(`status.${s}`)}</option>
            ))}
          </select>
        )}
        {hasPermission('ticket.edit.priority' as Permission) && (
          <select
            className="input input-sm"
            value={ticket.priorite}
            onChange={(e) => void act(() => ticketsApi.update(api, ticket.id, { priorite: e.target.value as TicketPriority }))}
          >
            {TICKET_PRIORITIES.map((p) => (
              <option key={p} value={p}>{t(`priority.${p}`)}</option>
            ))}
          </select>
        )}
        {hasPermission('ticket.close' as Permission) && ticket.statut !== 'ferme' && (
          <button
            className="btn btn-sm"
            disabled={busy}
            onClick={() => window.confirm(t('ticketDetail.confirmClose')) && void act(() => ticketsApi.close(api, ticket.id))}
          >
            {t('ticketDetail.closeTicket')}
          </button>
        )}
        {hasPermission('ticket.delete' as Permission) && (
          <button
            className="btn btn-danger btn-sm"
            disabled={busy}
            onClick={() => {
              if (window.confirm(t('ticketDetail.confirmDelete'))) {
                void ticketsApi.remove(api, ticket.id).then(() => navigate('/tickets'));
              }
            }}
          >
            {t('ticketDetail.deleteTicket')}
          </button>
        )}
      </div>

      <section className="attachments-block">
        <h3>{t('ticketDetail.attachments')}</h3>
        {attachments.length > 0 && (
          <ul className="attachments-list">
            {attachments.map((a) => (
              <li key={a.id}>
                <a
                  href="#"
                  onClick={(e) => {
                    e.preventDefault();
                    void getAccessTokenSilently().then(async (token) => {
                      const res = await fetch(`/api/attachments/${a.id}`, {
                        headers: { Authorization: `Bearer ${token}` },
                      });
                      if (!res.ok) return;
                      const blob = await res.blob();
                      const url = URL.createObjectURL(blob);
                      window.open(url, '_blank', 'noreferrer');
                      setTimeout(() => URL.revokeObjectURL(url), 60_000);
                    });
                  }}
                >
                  {a.nom}
                </a>{' '}
                <span className="muted">({Math.ceil(a.taille / 1024)} Ko)</span>
                <button
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    void attachmentsApi.remove(api, a.id).then(() => void loadAttachments());
                  }}
                >
                  ✕
                </button>
              </li>
            ))}
          </ul>
        )}
        <label className="btn btn-sm">
          {t('ticketDetail.addAttachment')}
          <input
            type="file"
            multiple
            hidden
            disabled={busy}
            onChange={(e) => {
              void onUploadFiles(e.target.files);
              e.target.value = '';
            }}
          />
        </label>
      </section>

      <CommentThread comments={comments} ticketId={ticket.id} onChanged={() => void refreshComments()} />
    </div>
  );
}
