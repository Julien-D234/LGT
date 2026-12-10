export type Language = 'fr' | 'en';

export type TicketStatus =
  | 'nouveau'
  | 'ouvert'
  | 'en_cours'
  | 'en_attente'
  | 'resolu'
  | 'ferme';

export type TicketPriority = 'basse' | 'normale' | 'haute' | 'critique';

export interface User {
  id: string;
  email: string;
  nom: string;
  langue: Language;
  auth0_sub: string | null;
  created_at: Date;
  updated_at: Date;
}

export interface UserGroupRole {
  user_id: string;
  group_id: string;
  role_id: string;
}

export interface Group {
  id: string;
  nom: string;
  slug: string;
  email_inbound: string | null;
  created_at: Date;
  updated_at: Date;
}

export interface Role {
  id: string;
  nom: string;
  description: string | null;
  permissions: Permission[];
  is_system: boolean;
  created_at: Date;
  updated_at: Date;
}

export type Permission =
  | 'ticket.create'
  | 'ticket.view.own'
  | 'ticket.view.group'
  | 'ticket.comment.own'
  | 'ticket.comment.group'
  | 'ticket.comment.internal'
  | 'ticket.assign.self'
  | 'ticket.assign.other'
  | 'ticket.edit.status'
  | 'ticket.edit.priority'
  | 'ticket.edit.category'
  | 'ticket.close'
  | 'ticket.evaluate'
  | 'ticket.delete'
  | 'user.view'
  | 'user.manage'
  | 'group.view'
  | 'group.manage'
  | 'role.view'
  | 'role.manage'
  | 'audit.view'
  | 'settings.manage'
  | 'kb.view'
  | 'kb.manage';

export interface Category {
  id: string;
  group_id: string;
  nom: string;
  created_at: Date;
}

export interface Ticket {
  id: string;
  numero: string;
  sujet: string;
  description: string;
  statut: TicketStatus;
  priorite: TicketPriority;
  demandeur_id: string;
  agent_id: string | null;
  group_id: string;
  category_id: string | null;
  sla_deadline: Date | null;
  retention_until: Date | null;
  email_message_id: string | null;
  created_at: Date;
  updated_at: Date;
  resolved_at: Date | null;
  closed_at: Date | null;
}

export interface Comment {
  id: string;
  ticket_id: string;
  auteur_id: string;
  contenu: string;
  is_public: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface Attachment {
  id: string;
  ticket_id: string | null;
  comment_id: string | null;
  nom: string;
  taille: number;
  chemin_chiffre: string;
  mime_type: string;
  uploaded_by: string;
  created_at: Date;
}

export interface AuditLog {
  id: string;
  user_id: string | null;
  action: string;
  entite: string;
  entite_id: string;
  ip: string | null;
  detail: Record<string, unknown> | null;
  created_at: Date;
}

export interface MagicToken {
  id: string;
  email: string;
  token_hash: string;
  expire_le: Date;
  revoque: boolean;
  created_at: Date;
}

export interface MagicTokenTicket {
  magic_token_id: string;
  ticket_id: string;
}

export interface KBArticle {
  id: string;
  titre: string;
  contenu: string;
  visibilite: 'public' | 'groupe' | 'interne';
  group_id: string | null;
  category_id: string | null;
  version: number;
  created_by: string;
  created_at: Date;
  updated_at: Date;
}

export interface AppSettings {
  retention_enabled: boolean;
  retention_days: number;
}

export interface SlaPolicy {
  id: string;
  group_id: string | null;
  priorite: TicketPriority;
  delai_resolution_heures: number;
  alerte_avant_heures: number;
  active: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface Notification {
  id: string;
  user_id: string;
  ticket_id: string | null;
  type: string;
  message: string;
  lu: boolean;
  created_at: Date;
}
