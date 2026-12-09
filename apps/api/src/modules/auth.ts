import { Router } from 'express';
import { authMiddleware } from '../middleware/auth';
import { getUserPermissions } from '../middleware/rbac';

export const authRouter = Router();

authRouter.get('/me', authMiddleware, async (req, res, next) => {
  try {
    if (!req.dbUser) {
      res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Non authentifié' } });
      return;
    }
    const permissions = [...(await getUserPermissions(req.dbUser.id))];
    res.json({ user: req.dbUser, permissions });
  } catch (err) {
    next(err);
  }
});
