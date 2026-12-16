import type { Profile } from '@abaya/shared';

declare global {
  namespace Express {
    // req.id is declared by pino-http (as string | number | object); our
    // request-id middleware always sets a string.
    interface Request {
      /** Unique per-request id (string). Mirrors req.id, which pino-http types loosely. */
      requestId: string;
      /** Set by the authenticate middleware. */
      user?: Profile;
      /** Parsed output of the validate() middleware. */
      validated?: { body?: unknown; params?: unknown; query?: unknown };
    }
  }
}
