import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import { allowedOrigins } from './config/env.js';
import { requestLogger } from './middleware/requestLogger.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import health from './modules/health/routes.js';
import me from './modules/me/routes.js';
import workspaces from './modules/workspaces/routes.js';
import account from './modules/account/routes.js';
import platform from './modules/platform/routes.js';
import support from './modules/support/routes.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(requestLogger);
  app.use(helmet());
  app.use(cors({
    origin(origin, cb) {
      if (!origin || allowedOrigins.includes(origin)) return cb(null, true);
      cb(null, false);
    },
    methods: ['GET', 'POST', 'PATCH', 'DELETE'],
    allowedHeaders: ['Authorization', 'Content-Type'],
    maxAge: 600,
  }));
  app.use(express.json({ limit: '32kb' }));

  app.use('/api', rateLimit({ windowMs: 60_000, limit: 120, standardHeaders: true, legacyHeaders: false, skip: (req) => req.path.startsWith('/health') }));

  // Modular monolith: each module owns its routes + service, mapped to a SoaML service (see docs/SOAML_MAPPING.md).
  app.use('/api/health', health);
  app.use('/api/me', me);
  app.use('/api/workspaces', workspaces);
  app.use('/api/account', account);
  app.use('/api/platform', platform);
  app.use('/api/support', support);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
