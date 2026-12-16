import { AsyncLocalStorage } from 'node:async_hooks';

/** Per-request values merged into every log line written during that request. */
export interface LogContext {
  requestId?: string;
  userId?: string;
}

const storage = new AsyncLocalStorage<LogContext>();

/** Run `fn` with a fresh log context (called once per request by httpLogger). */
export const runWithContext = <T>(context: LogContext, fn: () => T): T => storage.run(context, fn);

/** Current request's context, or an empty object outside a request. */
export const getContext = (): LogContext => storage.getStore() ?? {};

/** Attach the authenticated user to the current request's logs (call from auth middleware). */
export const setUserId = (userId: string): void => {
  const store = storage.getStore();
  if (store) store.userId = userId;
};
