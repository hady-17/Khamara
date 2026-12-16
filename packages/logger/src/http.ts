import { randomUUID } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { pinoHttp } from 'pino-http';
import type { Logger } from 'pino';
import { runWithContext } from './context';
import { createLogger } from './logger';

export interface HttpLoggerOptions {
  /** Request paths that are not logged (e.g. health checks polled by the host). */
  ignorePaths?: string[];
}

type Next = (err?: unknown) => void;

/**
 * Express/Connect middleware: logs one line per completed request
 * (method, url, status, response time, content length) and opens the
 * per-request log context so every log line in the request carries its requestId.
 *
 * Mount after the request-id middleware so req.id is reused.
 */
export function httpLogger(serviceOrLogger: string | Logger, options: HttpLoggerOptions = {}) {
  const logger =
    typeof serviceOrLogger === 'string' ? createLogger(serviceOrLogger) : serviceOrLogger;
  const ignore = new Set(options.ignorePaths ?? []);

  const handler = pinoHttp({
    logger,
    genReqId: (req) => (req as IncomingMessage & { id?: string }).id ?? randomUUID(),
    autoLogging: { ignore: (req) => ignore.has((req.url ?? '').split('?')[0] ?? '') },
    customLogLevel: (_req, res, err) =>
      err || res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info',
    customSuccessMessage: (req, res, responseTime) =>
      `${req.method} ${req.url} ${res.statusCode} ${Math.round(responseTime)}ms`,
    customErrorMessage: (req, res) => `${req.method} ${req.url} ${res.statusCode}`,
    // Keep request lines short: full headers are noise and may hold secrets.
    serializers: {
      req: (req: { id: string; method: string; url: string }) => ({
        id: req.id,
        method: req.method,
        url: req.url,
      }),
      res: (res: { statusCode: number; headers?: Record<string, unknown> }) => ({
        statusCode: res.statusCode,
        contentLength: res.headers?.['content-length'],
      }),
    },
  });

  return (req: IncomingMessage, res: ServerResponse, next: Next) => {
    const requestId = (req as IncomingMessage & { id?: string }).id;
    runWithContext({ requestId }, () => handler(req, res, next));
  };
}
