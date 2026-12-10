import type { Permission, SlaPolicy, TicketPriority, TicketStatus } from '@ticketing/shared';
import type { AuditRow, CommentRow, MagicVerify, RolesList, TicketRow, UserWithRoles } from '../types';
import type { Group, Role, User } from '@ticketing/shared';
import { apiFetch } from './client';

export type Api = <T>(path: string, init?: RequestInit) => Promise<T>;

export function buildQueryString(params: object): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (typeof value === 'string' && value !== '') search.set(key, value);
    else if (typeof value === 'number') search.set(key, String(value));
  }
  const str = search.toString();
  return str.length > 0 ? `?${str}` : '';
}

function json(init: RequestInit | undefined, body: unknown): RequestInit {
  return { ...init, body: JSON.stringify(body) };
}

export interface TicketFilters {
  q?: string;
  statut?: TicketStatus | '';
  priorite?: TicketPriority | '';
  groupId?: string;
  agentId?: string;
  page?: number;
  limit?: number;
}

export const authApi = {
  me: (api: Api) => api<{ user: User; permissions: Permission[] }>('/auth/me'),
};

export const ticketsApi = {
  list: (api: Api, filters: TicketFilters) =>
    api<{ tickets: TicketRow[]; total: number; page: number; limit: number }>(
      `/tickets${buildQueryString(filters)}`,
    ),
  get: (api: Api, id: string) => api<{ ticket: TicketRow }>(`/tickets/${id}`),
  create: (
    api: Api,
    body: { sujet: string; description: string; priorite: TicketPriority; groupId: string; categoryId?: string },
  ) => api<{ ticket: TicketRow }>('/tickets', json(undefined, body)),
  update: (
    api: Api,
    id: string,
    body: { sujet?: string; description?: string; statut?: TicketStatus; priorite?: TicketPriority; categoryId?: string | null },
  ) => api<{ ticket: TicketRow }>(`/tickets/${id}`, json({ method: 'PATCH' }, body)),
  assignSelf: (api: Api, id: string) =>
    api<{ ticket: TicketRow }>(`/tickets/${id}/assign`, { method: 'POST' }),
  assignOther: (api: Api, id: string, agentId: string) =>
    api<{ ticket: TicketRow }>(`/tickets/${id}/assign/${agentId}`, { method: 'POST' }),
  close: (api: Api, id: string) => api<{ ticket: TicketRow }>(`/tickets/${id}/close`, { method: 'POST' }),
  setRetention: (api: Api, id: string, retentionUntil: string | null) =>
    api<{ ticket: TicketRow }>(`/tickets/${id}/retention`, json({ method: 'PATCH' }, { retention_until: retentionUntil })),
  remove: (api: Api, id: string) => api<void>(`/tickets/${id}`, { method: 'DELETE' }),
};

export interface AppSettings {
  retention_enabled: boolean;
  retention_days: number;
}

export const settingsApi = {
  get: (api: Api) => api<{ settings: AppSettings }>('/settings'),
  update: (api: Api, body: Partial<AppSettings>) =>
    api<{ settings: AppSettings }>('/settings', json({ method: 'PUT' }, body)),
  purgeRetention: (api: Api) => api<{ deleted: number }>('/settings/retention/purge', { method: 'POST' }),
};

export const rgpdApi = {
  export: (api: Api) => api<Record<string, unknown>>('/rgpd/export'),
  erase: (api: Api) => api<{ user: User }>('/rgpd/erase', { method: 'POST' }),
};

export interface SlaPolicyRow extends SlaPolicy {
  group_nom: string | null;
}

export const slaApi = {
  list: (api: Api) => api<{ policies: SlaPolicyRow[] }>('/sla'),
  create: (
    api: Api,
    body: { groupId: string | null; priorite: TicketPriority; delaiResolutionHeures: number; alerteAvantHeures: number },
  ) => api<{ policy: SlaPolicy }>('/sla', json({ method: 'POST' }, body)),
  update: (
    api: Api,
    id: string,
    body: { delaiResolutionHeures?: number; alerteAvantHeures?: number; active?: boolean },
  ) => api<{ policy: SlaPolicy }>(`/sla/${id}`, json({ method: 'PUT' }, body)),
  remove: (api: Api, id: string) => api<void>(`/sla/${id}`, { method: 'DELETE' }),
};

export const teamsApi = {
  test: (api: Api) => api<{ configured: boolean; sent: boolean }>('/teams/test', { method: 'POST' }),
};

export const commentsApi = {
  list: (api: Api, ticketId: string, internal = false) =>
    api<{ comments: CommentRow[] }>(`/comments/ticket/${ticketId}${internal ? '?internal=true' : ''}`),
  add: (api: Api, ticketId: string, contenu: string, isPublic: boolean) =>
    api<{ comment: CommentRow }>(`/comments/ticket/${ticketId}`, json({ method: 'POST' }, { contenu, isPublic })),
  update: (api: Api, id: string, contenu: string) =>
    api<{ comment: CommentRow }>(`/comments/${id}`, json({ method: 'PATCH' }, { contenu })),
  remove: (api: Api, id: string) => api<void>(`/comments/${id}`, { method: 'DELETE' }),
};

export const groupsApi = {
  list: (api: Api) => api<{ groups: Group[] }>('/groups'),
  create: (api: Api, body: { nom: string; slug: string; emailInbound?: string }) =>
    api<{ group: Group }>('/groups', json({ method: 'POST' }, body)),
  update: (api: Api, id: string, body: { nom?: string; emailInbound?: string | null }) =>
    api<{ group: Group }>(`/groups/${id}`, json({ method: 'PATCH' }, body)),
  remove: (api: Api, id: string) => api<void>(`/groups/${id}`, { method: 'DELETE' }),
};

export const usersApi = {
  list: (api: Api) => api<{ users: User[] }>('/users'),
  get: (api: Api, id: string) => api<{ user: UserWithRoles }>(`/users/${id}`),
  create: (api: Api, body: { email: string; nom: string; langue: 'fr' | 'en' }) =>
    api<{ user: User }>('/users', json({ method: 'POST' }, body)),
  update: (api: Api, id: string, body: { nom?: string; langue?: 'fr' | 'en' }) =>
    api<{ user: User }>(`/users/${id}`, json({ method: 'PATCH' }, body)),
  addRole: (api: Api, id: string, groupId: string, roleId: string) =>
    api<{ roles: UserWithRoles['roles'] }>(`/users/${id}/roles`, json({ method: 'POST' }, { groupId, roleId })),
  removeRole: (api: Api, id: string, groupId: string, roleId: string) =>
    api<void>(`/users/${id}/roles/${groupId}/${roleId}`, { method: 'DELETE' }),
  remove: (api: Api, id: string) => api<void>(`/users/${id}`, { method: 'DELETE' }),
};

export const rolesApi = {
  list: (api: Api) => api<RolesList>('/roles'),
  create: (api: Api, body: { nom: string; description?: string; permissions: Permission[] }) =>
    api<{ role: Role }>('/roles', json({ method: 'POST' }, body)),
  update: (api: Api, id: string, body: { nom?: string; description?: string | null; permissions?: Permission[] }) =>
    api<{ role: Role }>(`/roles/${id}`, json({ method: 'PATCH' }, body)),
  remove: (api: Api, id: string) => api<void>(`/roles/${id}`, { method: 'DELETE' }),
};

export const auditApi = {
  list: (api: Api, params: Record<string, string | number | undefined>) =>
    api<{ logs: AuditRow[]; total: number; page: number; limit: number }>(`/audit${buildQueryString(params)}`),
};

export const magicApi = {
  verify: (token: string) =>
    apiFetch<MagicVerify>(`/magic/verify?token=${encodeURIComponent(token)}`),
};

export interface NotificationItem {
  id: string;
  user_id: string;
  ticket_id: string | null;
  type: string;
  message: string;
  lu: boolean;
  created_at: string;
}

export const notificationsApi = {
  list: (api: Api, lu?: boolean) =>
    api<{ notifications: NotificationItem[]; unread: number }>(
      `/notifications${lu === undefined ? '' : `?lu=${lu}`}`,
    ),
  markRead: (api: Api, id: string) =>
    api<{ ok: true }>(`/notifications/${id}/read`, { method: 'POST' }),
  markAllRead: (api: Api) => api<{ ok: true }>('/notifications/read-all', { method: 'POST' }),
};

export interface AttachmentItem {
  id: string;
  ticket_id: string | null;
  comment_id: string | null;
  nom: string;
  taille: number;
  mime_type: string;
  created_at: string;
}

export const attachmentsApi = {
  list: (api: Api, ticketId: string) =>
    api<{ attachments: AttachmentItem[] }>(`/attachments/tickets/${ticketId}`),
  remove: (api: Api, id: string) => api<void>(`/attachments/${id}`, { method: 'DELETE' }),
};

const API_URL = (import.meta.env.VITE_API_URL as string) ?? '/api';

export async function uploadAttachments(
  token: string,
  ticketId: string,
  files: File[],
): Promise<{ attachments: AttachmentItem[] }> {
  const form = new FormData();
  for (const f of files) form.append('files', f);
  const res = await fetch(`${API_URL}/attachments/tickets/${ticketId}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
    throw new Error(body?.error?.message ?? `HTTP ${res.status}`);
  }
  return (await res.json()) as { attachments: AttachmentItem[] };
}

export function attachmentDownloadUrl(id: string): string {
  return `${API_URL}/attachments/${id}`;
}
