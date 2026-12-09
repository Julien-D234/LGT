import type { NextFunction, Request, Response } from 'express';
import type { Permission } from '@ticketing/shared';
import { query } from '../db';
import { ApiError } from './errorHandler';

interface RoleRow {
  permissions: string[];
}

export async function getUserPermissions(userId: string): Promise<Set<Permission>> {
  const rows = await query<RoleRow>(
    `SELECT DISTINCT r.permissions
     FROM user_group_roles ugr
     JOIN roles r ON r.id = ugr.role_id
     WHERE ugr.user_id = $1`,
    [userId],
  );
  return new Set(rows.flatMap((r) => r.permissions as Permission[]));
}

export function requirePermission(...required: Permission[]) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    if (!req.dbUser) {
      next(new ApiError(401, 'Authentification requise', 'UNAUTHORIZED'));
      return;
    }
    try {
      const permissions = await getUserPermissions(req.dbUser.id);
      if (!required.some((p) => permissions.has(p))) {
        next(new ApiError(403, 'Permission insuffisante', 'FORBIDDEN'));
        return;
      }
      next();
    } catch (err) {
      next(err);
    }
  };
}
