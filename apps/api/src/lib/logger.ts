import { createLogger } from '@abaya/logger';
import { env, isProd } from '../config/env';

/** The API's process-wide logger. Inside a request, lines automatically carry requestId/userId. */
export const logger = createLogger('api', { level: env.LOG_LEVEL, pretty: !isProd });
