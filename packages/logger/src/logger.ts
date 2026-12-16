import { pino, stdTimeFunctions, type Logger } from 'pino';
import { getContext } from './context';
import { isLogLevel, type LogLevel } from './levels';
import { REDACT_PATHS } from './redact';
import { buildTransport } from './transports';

export interface CreateLoggerOptions {
  /** Minimum level. Defaults to $LOG_LEVEL, then 'info'. */
  level?: LogLevel;
  /** Human-readable output. Defaults to true unless NODE_ENV=production. */
  pretty?: boolean;
}

/**
 * Create a logger for one service (e.g. 'api', 'worker', 'web').
 * Every line carries `service`, ISO `time`, a string `level`, and the current
 * request's `requestId` / `userId` when called inside a request.
 */
export function createLogger(service: string, options: CreateLoggerOptions = {}): Logger {
  const envLevel = process.env.LOG_LEVEL;
  const level = options.level ?? (isLogLevel(envLevel) ? envLevel : 'info');
  const pretty = options.pretty ?? process.env.NODE_ENV !== 'production';

  return pino({
    level,
    base: { service },
    timestamp: stdTimeFunctions.isoTime,
    formatters: {
      level: (label) => ({ level: label }),
    },
    mixin: () => ({ ...getContext() }),
    redact: { paths: REDACT_PATHS, censor: '[REDACTED]' },
    transport: buildTransport(pretty),
  });
}
