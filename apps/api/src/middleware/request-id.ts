import { randomUUID } from 'node:crypto';
import type { RequestHandler } from 'express';

const HEADER = 'X-Request-Id';
const VALID_ID = /^[\w-]{1,128}$/;

/** Reuse an incoming request id (e.g. from a proxy) or generate one, and echo it back. */
export const requestId: RequestHandler = (req, res, next) => {
  const incoming = req.get(HEADER);
  req.requestId = incoming && VALID_ID.test(incoming) ? incoming : randomUUID();
  req.id = req.requestId; // reused by pino-http as the log's req.id
  res.setHeader(HEADER, req.requestId);
  next();
};
