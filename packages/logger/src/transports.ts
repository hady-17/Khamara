import type { TransportSingleOptions } from 'pino';

/**
 * Development: colourised, human-readable lines via pino-pretty (runs in a worker thread).
 * Production: undefined → pino writes structured JSON to stdout for the host to collect.
 */
export const buildTransport = (pretty: boolean): TransportSingleOptions | undefined =>
  pretty
    ? {
        target: 'pino-pretty',
        options: {
          colorize: true,
          translateTime: 'SYS:HH:MM:ss.l',
          ignore: 'pid,hostname,service,req,res,responseTime',
          messageFormat: '[{service}] {msg}',
        },
      }
    : undefined;
