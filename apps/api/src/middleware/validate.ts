import type { RequestHandler } from 'express';
import type { ZodType, z } from 'zod';
import { HttpError } from '../lib/http-error';

type Schemas = { body?: ZodType; params?: ZodType; query?: ZodType };

/**
 * Validate body/params/query against Zod schemas.
 * Parsed values land on req.validated (Express 5 makes req.query read-only).
 */
export const validate =
  (schemas: Schemas): RequestHandler =>
  (req, _res, next) => {
    const validated: NonNullable<typeof req.validated> = {};
    const issues: { location: string; path: string; message: string }[] = [];

    for (const key of ['body', 'params', 'query'] as const) {
      const schema = schemas[key];
      if (!schema) continue;
      const result = schema.safeParse(req[key]);
      if (result.success) {
        validated[key] = result.data;
      } else {
        for (const issue of result.error.issues) {
          issues.push({ location: key, path: issue.path.join('.'), message: issue.message });
        }
      }
    }

    if (issues.length) throw HttpError.badRequest('Validation failed', issues);
    req.validated = validated;
    next();
  };

/** Typed accessor for controllers: `const body = validated<typeof schema>(req, 'body')`. */
export const validated = <S extends ZodType>(
  req: Express.Request,
  key: keyof Schemas,
): z.infer<S> => req.validated?.[key] as z.infer<S>;
