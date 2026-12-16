/**
 * Paths censored in every log line. Covers request logging (pino-http) and
 * objects passed explicitly, e.g. logger.info({ body }, '...').
 */
export const REDACT_PATHS = [
  'req.headers.authorization',
  'req.headers.cookie',
  'res.headers["set-cookie"]',
  '*.password',
  '*.pin',
  '*.otp',
  '*.token',
  '*.accessToken',
  '*.refreshToken',
  '*.secret',
  'password',
  'pin',
  'otp',
  'token',
];
