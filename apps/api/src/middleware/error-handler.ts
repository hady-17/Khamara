import type { ApiError } from '@abaya/shared';
import type { ErrorRequestHandler, RequestHandler } from 'express';
import { isProd } from '../config/env';
import { HttpError } from '../lib/http-error';
import { logger } from '../lib/logger';
import { fromPrismaError } from '../lib/prisma-error';

export const notFound: RequestHandler = (req) => {
  throw HttpError.notFound(`Route ${req.method} ${req.path} not found`);
};

/** Single place that shapes error responses: { error: { code, message, details?, requestId } } */
export const errorHandler: ErrorRequestHandler = (err: unknown, req, res, _next) => {
  // Malformed JSON body from express.json()
  if (err instanceof SyntaxError && 'body' in err) {
    err = HttpError.badRequest('Malformed JSON body');
  }

  err = fromPrismaError(err);

  if (err instanceof HttpError) {
    res.status(err.status).json({
      error: {
        code: err.code,
        message: err.message,
        details: err.details,
        requestId: req.requestId,
      },
    } satisfies ApiError);
    return;
  }

  // Unexpected error: log it (requestId is added by the log context), hide internals in production.
  // TODO: also report to Sentry once it's set up.
  logger.error({ err }, 'Unhandled error');
  res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: isProd ? 'Something went wrong' : err instanceof Error ? err.message : String(err),
      requestId: req.requestId,
    },
  } satisfies ApiError);
};
