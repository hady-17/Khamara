/** Pretend server storage, kept in this browser's localStorage. */
export function load<T>(key: string, create: () => T): T {
  const saved = localStorage.getItem(key);
  if (saved) return JSON.parse(saved) as T;
  const value = create();
  save(key, value);
  return value;
}

export const save = (key: string, value: unknown) =>
  localStorage.setItem(key, JSON.stringify(value));

/** Order numbers count up across guests and accounts, like the database sequence. */
export function nextOrderNumber(): string {
  const next = load('khamara-mock-order-number', () => 10200) + 1;
  save('khamara-mock-order-number', next);
  return String(next);
}

export const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();
