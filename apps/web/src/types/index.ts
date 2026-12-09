import type { AuditLog, Comment, Group, Role, Ticket, User } from '@ticketing/shared';

export interface TicketRow extends Ticket {
  demandeur_email: string;
  demandeur_nom: string;
  agent_email: string | null;
  agent_nom: string | null;
  group_nom: string;
}

export interface CommentRow extends Comment {
  auteur_email: string;
  auteur_nom: string;
}

export interface UserWithRoles extends User {
  roles?: { group_id: string; group_nom: string; role_id: string; role_nom: string }[];
}

export interface AuditRow extends AuditLog {
  user_email: string | null;
  user_nom: string | null;
}

export interface Paginated<T> {
  total: number;
  page: number;
  limit: number;
  items: T[];
}

export interface RolesList {
  roles: Role[];
  allPermissions: string[];
}

export interface MagicVerify {
  email: string;
  tickets: { id: string; numero: string; sujet: string; statut: string }[];
}
