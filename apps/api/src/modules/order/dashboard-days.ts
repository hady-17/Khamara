const DAY_MS = 24 * 60 * 60 * 1000;

/** The dashboard chart shows this many days, today included. */
export const DASHBOARD_DAYS = 30;

type Day = { date: string; sales: number; orders: number };

/** Midnight (UTC) at the start of the day `now` falls in. */
const startOfDay = (now: Date) =>
  Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());

/** Where the chart's days begin, and where the same number of days before them begin. */
export function dashboardWindow(now: Date): { start: Date; previousStart: Date } {
  const start = new Date(startOfDay(now) - (DASHBOARD_DAYS - 1) * DAY_MS);
  return { start, previousStart: new Date(start.getTime() - DASHBOARD_DAYS * DAY_MS) };
}

/**
 * One entry for each of the last 30 days, oldest first. The database only has rows for days
 * with orders, so the quiet days are added with nothing sold. The chart relies on a full run.
 */
export function fillDays(rows: Day[], now: Date): Day[] {
  const byDate = new Map(rows.map((row) => [row.date, row]));
  return Array.from({ length: DASHBOARD_DAYS }, (_, index) => {
    const midnight = startOfDay(now) - (DASHBOARD_DAYS - 1 - index) * DAY_MS;
    const date = new Date(midnight).toISOString().slice(0, 10);
    return byDate.get(date) ?? { date, sales: 0, orders: 0 };
  });
}
