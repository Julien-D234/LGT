import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { config } from './config';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { rateLimit } from './middleware/rateLimit';
import { auditMiddleware } from './middleware/audit';
import { authRouter } from './modules/auth';
import { magicLinkRouter } from './modules/magicLink';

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

  app.use('/api', notFoundHandler);
  app.use(errorHandler);

  return app;
}
