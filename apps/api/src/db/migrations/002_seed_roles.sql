-- Migration 002 — Rôles système par défaut (Demandeur, Agent N1, Agent N2, Admin)

INSERT INTO roles (nom, description, permissions, is_system) VALUES
  ('Demandeur',
   'Demandeur — crée et suit ses propres tickets',
   ARRAY['ticket.create','ticket.view.own','ticket.comment.own','ticket.close','ticket.evaluate']::text[],
   true),
  ('Agent N1',
   'Agent N1 — traite les tickets de son groupe',
   ARRAY['ticket.create','ticket.view.own','ticket.view.group','ticket.comment.own','ticket.comment.group','ticket.comment.internal','ticket.assign.self','ticket.edit.status','ticket.edit.priority','ticket.edit.category','ticket.close','ticket.evaluate']::text[],
   true),
  ('Agent N2',
   'Agent N2 — agent N1 + réassignation entre agents',
   ARRAY['ticket.create','ticket.view.own','ticket.view.group','ticket.comment.own','ticket.comment.group','ticket.comment.internal','ticket.assign.self','ticket.assign.other','ticket.edit.status','ticket.edit.priority','ticket.edit.category','ticket.close','ticket.evaluate']::text[],
   true),
  ('Admin',
   'Admin — accès complet',
   ARRAY['ticket.create','ticket.view.own','ticket.view.group','ticket.comment.own','ticket.comment.group','ticket.comment.internal','ticket.assign.self','ticket.assign.other','ticket.edit.status','ticket.edit.priority','ticket.edit.category','ticket.close','ticket.evaluate','ticket.delete','user.view','user.manage','group.view','group.manage','role.view','role.manage','audit.view','settings.manage','kb.view','kb.manage']::text[],
   true)
ON CONFLICT (nom) DO NOTHING;
