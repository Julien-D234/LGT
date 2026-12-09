import { describe, it, expect } from 'vitest';
import { ALL_PERMISSIONS, DEFAULT_ROLES } from '@ticketing/shared';

describe('Module roles — matrice de permissions', () => {
  it('toutes les permissions sont définies', () => {
    expect(ALL_PERMISSIONS.length).toBeGreaterThan(20);
    expect(ALL_PERMISSIONS).toContain('ticket.create');
    expect(ALL_PERMISSIONS).toContain('role.manage');
  });

  it('Demandeur a les bonnes permissions', () => {
    const perms = DEFAULT_ROLES.demandeur.permissions;
    expect(perms).toContain('ticket.create');
    expect(perms).toContain('ticket.view.own');
    expect(perms).not.toContain('ticket.view.group');
    expect(perms).not.toContain('user.manage');
  });

  it('Agent N2 a assign.other mais pas user.manage', () => {
    const perms = DEFAULT_ROLES.agent_n2.permissions;
    expect(perms).toContain('ticket.assign.other');
    expect(perms).not.toContain('user.manage');
  });

  it('Admin a toutes les permissions', () => {
    expect(DEFAULT_ROLES.admin.permissions).toEqual(ALL_PERMISSIONS);
  });

  it('aucun doublon dans ALL_PERMISSIONS', () => {
    const unique = new Set(ALL_PERMISSIONS);
    expect(unique.size).toBe(ALL_PERMISSIONS.length);
  });
});
