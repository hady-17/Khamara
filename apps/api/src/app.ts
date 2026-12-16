import compression from 'compression';
import cors from 'cors';
import express, { Router } from 'express';
import helmet from 'helmet';
import { httpLogger } from '@abaya/logger';
import { corsOptions } from './config/cors';
import { apiLimiter } from './config/rate-limit';
import { errorHandler, notFound } from './middleware/error-handler';
import { logger } from './lib/logger';
import { requestId } from './middleware/request-id';
import { healthRouter } from './modules/health/health.router';

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 1); // behind Railway/Render proxy: real client IP for rate limiting

  app.use(requestId);
  app.use(httpLogger(logger, { ignorePaths: ['/api/health'] }));
  app.use(helmet());
  app.use(cors(corsOptions));
  app.use(compression());
  app.use(express.json({ limit: '1mb' }));

  const api = Router();
  api.use(apiLimiter);
  api.use('/health', healthRouter);
  // Feature modules mount here, e.g. api.use('/products', productRouter);

  app.use('/api', api);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
