import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { config } from './config';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { rateLimit } from './middleware/rateLimit';
import { auditMiddleware } from './middleware/audit';
import { authRouter } from './modules/auth';
import { magicLinkRouter } from './modules/magicLink';
import { ticketsRouter } from './modules/tickets';
import { commentsRouter } from './modules/comments';
import { groupsRouter } from './modules/groups';
import { usersRouter } from './modules/users';
import { rolesRouter } from './modules/roles';
import { auditRouter } from './modules/audit';
import { notificationsRouter } from './modules/notifications';
import { attachmentsRouter } from './modules/attachments';
import { emailRouter } from './modules/email';
import { settingsRouter } from './modules/settings';
import { rgpdRouter } from './modules/rgpd';
import { slaRouter } from './modules/sla';
import { teamsRouter } from './modules/teams';

export function createApp(): express.Application {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: config.corsOrigin,
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use(rateLimit);

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  app.use('/api', auditMiddleware);
  app.use('/api/auth', authRouter);
  app.use('/api/magic', magicLinkRouter);
  app.use('/api/tickets', ticketsRouter);
  app.use('/api/comments', commentsRouter);
  app.use('/api/groups', groupsRouter);
  app.use('/api/users', usersRouter);
  app.use('/api/roles', rolesRouter);
  app.use('/api/audit', auditRouter);
  app.use('/api/notifications', notificationsRouter);
  app.use('/api/attachments', attachmentsRouter);
  app.use('/api/email', emailRouter);
  app.use('/api/settings', settingsRouter);
  app.use('/api/rgpd', rgpdRouter);
  app.use('/api/sla', slaRouter);
  app.use('/api/teams', teamsRouter);

  app.use('/api', notFoundHandler);
  app.use(errorHandler);

  return app;
}
