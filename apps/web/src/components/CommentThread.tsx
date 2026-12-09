import { useState } from 'react';
import type { Permission } from '@ticketing/shared';
import type { CommentRow } from '../types';
import { useAuth } from '../auth/AuthContext';
import { useI18n } from '../i18n/I18nContext';
import { useApi } from '../api/client';
import { commentsApi } from '../api/endpoints';

export default function CommentThread({
  comments,
  ticketId,
  onChanged,
}: {
  comments: CommentRow[];
  ticketId: string;
  onChanged: () => void;
}): JSX.Element {
  const { t } = useI18n();
  const { dbUser, hasPermission } = useAuth();
  const api = useApi();
  const [draft, setDraft] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [busy, setBusy] = useState(false);

  const canInternal = hasPermission('ticket.comment.internal' as Permission);

  async function submit(): Promise<void> {
    if (draft.trim().length < 2) return;
    setBusy(true);
    try {
      await commentsApi.add(api, ticketId, draft.trim(), isPublic);
      setDraft('');
      onChanged();
    } finally {
      setBusy(false);
    }
  }

  async function saveEdit(id: string): Promise<void> {
    if (editDraft.trim().length < 2) return;
    setBusy(true);
    try {
      await commentsApi.update(api, id, editDraft.trim());
      setEditingId(null);
      onChanged();
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string): Promise<void> {
    setBusy(true);
    try {
      await commentsApi.remove(api, id);
      onChanged();
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="comments">
      <h2>{t('ticketDetail.comments')}</h2>
      {comments.length === 0 ? (
        <p className="muted">{t('ticketDetail.noComments')}</p>
      ) : (
        <ul className="comment-list">
          {comments.map((c) => (
            <li key={c.id} className={`comment ${c.is_public ? '' : 'comment-internal'}`}>
              <div className="comment-header">
                <strong>{c.auteur_nom}</strong>
                <span className="muted">{new Date(c.created_at).toLocaleString()}</span>
                {!c.is_public && <span className="badge badge-internal">{t('ticketDetail.internal')}</span>}
              </div>
              {editingId === c.id ? (
                <div className="comment-edit">
                  <textarea value={editDraft} onChange={(e) => setEditDraft(e.target.value)} rows={3} />
                  <div className="row">
                    <button className="btn btn-primary" disabled={busy} onClick={() => void saveEdit(c.id)}>
                      {t('common.save')}
                    </button>
                    <button className="btn" disabled={busy} onClick={() => setEditingId(null)}>
                      {t('common.cancel')}
                    </button>
                  </div>
                </div>
              ) : (
                <p className="comment-content">{c.contenu}</p>
              )}
              {dbUser && c.auteur_id === dbUser.id && editingId !== c.id && (
                <div className="row">
                  <button
                    className="btn btn-ghost btn-sm"
                    onClick={() => {
                      setEditingId(c.id);
                      setEditDraft(c.contenu);
                    }}
                  >
                    {t('ticketDetail.editComment')}
                  </button>
                  <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => void remove(c.id)}>
                    {t('ticketDetail.deleteComment')}
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      <div className="comment-form">
        <h3>{t('ticketDetail.addComment')}</h3>
        <textarea
          rows={3}
          value={draft}
          placeholder={t('ticketDetail.commentPlaceholder')}
          onChange={(e) => setDraft(e.target.value)}
        />
        <div className="row">
          {canInternal && (
            <label className="checkbox">
              <input type="checkbox" checked={!isPublic} onChange={(e) => setIsPublic(!e.target.checked)} />
              {t('ticketDetail.internal')}
            </label>
          )}
          <button className="btn btn-primary" disabled={busy || draft.trim().length < 2} onClick={() => void submit()}>
            {t('ticketDetail.send')}
          </button>
        </div>
      </div>
    </section>
  );
}
