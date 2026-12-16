import { prisma } from '@abaya/db';
import { env } from './config/env';
import { createApp } from './app';
import { logger } from './lib/logger';
import { startCartHoldWorker } from './workers/cart-hold.worker';

const app = createApp();

const server = app.listen(env.PORT, () => {
  logger.info(`API listening on http://localhost:${env.PORT} (${env.NODE_ENV})`);
});

const stopCartHoldWorker = startCartHoldWorker();

function shutdown(signal: string) {
  logger.info(`${signal} received, shutting down`);
  stopCartHoldWorker();
  server.close(() => {
    void prisma.$disconnect().finally(() => process.exit(0));
  });
  setTimeout(() => process.exit(1), 10_000).unref(); // force exit if connections hang
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

process.on('unhandledRejection', (reason) => {
  logger.error({ err: reason }, 'Unhandled promise rejection');
});
process.on('uncaughtException', (err) => {
  logger.fatal({ err }, 'Uncaught exception, exiting');
  process.exit(1);
});
