import type { Permission, TicketPriority, TicketStatus } from '../types';

export const TICKET_STATUSES: TicketStatus[] = [
  'nouveau',
  'ouvert',
  'en_cours',
  'en_attente',
  'resolu',
  'ferme',
];

export const TICKET_PRIORITIES: TicketPriority[] = [
  'basse',
  'normale',
  'haute',
  'critique',
];

export const ALL_PERMISSIONS: Permission[] = [
  'ticket.create',
  'ticket.view.own',
  'ticket.view.group',
  'ticket.comment.own',
  'ticket.comment.group',
  'ticket.comment.internal',
  'ticket.assign.self',
  'ticket.assign.other',
  'ticket.edit.status',
  'ticket.edit.priority',
  'ticket.edit.category',
  'ticket.close',
  'ticket.evaluate',
  'ticket.delete',
  'user.view',
  'user.manage',
  'group.view',
  'group.manage',
  'role.view',
  'role.manage',
  'audit.view',
  'settings.manage',
  'kb.view',
  'kb.manage',
];

export const DEFAULT_ROLES: Record<
  string,
  { description: string; permissions: Permission[] }
> = {
  demandeur: {
    description: 'Demandeur — crée et suit ses propres tickets',
    permissions: [
      'ticket.create',
      'ticket.view.own',
      'ticket.comment.own',
      'ticket.close',
      'ticket.evaluate',
    ],
  },
  agent_n1: {
    description: 'Agent N1 — traite les tickets de son groupe',
    permissions: [
      'ticket.create',
      'ticket.view.own',
      'ticket.view.group',
      'ticket.comment.own',
      'ticket.comment.group',
      'ticket.comment.internal',
      'ticket.assign.self',
      'ticket.edit.status',
      'ticket.edit.priority',
      'ticket.edit.category',
      'ticket.close',
      'ticket.evaluate',
    ],
  },
  agent_n2: {
    description: 'Agent N2 — agent N1 + réassignation entre agents',
    permissions: [
      'ticket.create',
      'ticket.view.own',
      'ticket.view.group',
      'ticket.comment.own',
      'ticket.comment.group',
      'ticket.comment.internal',
      'ticket.assign.self',
      'ticket.assign.other',
      'ticket.edit.status',
      'ticket.edit.priority',
      'ticket.edit.category',
      'ticket.close',
      'ticket.evaluate',
    ],
  },
  admin: {
    description: 'Admin — accès complet',
    permissions: ALL_PERMISSIONS,
  },
};

export const MAGIC_TOKEN_TTL_DAYS = 30;

export const DEFAULT_RETENTION_YEARS = 2;
