import { describe, expect, it } from 'vitest';
import { DASHBOARD_DAYS, dashboardWindow, fillDays } from '../modules/order/dashboard-days';

const now = new Date('2026-12-27T15:30:00Z');

describe('fillDays', () => {
  it('returns 30 days, oldest first, ending today', () => {
    const days = fillDays([], now);
    expect(days).toHaveLength(DASHBOARD_DAYS);
    expect(days[0]?.date).toBe('2026-11-28');
    expect(days.at(-1)?.date).toBe('2026-12-27');
  });

  it('shows days without orders as nothing sold', () => {
    const days = fillDays([], now);
    expect(days.every((d) => d.sales === 0 && d.orders === 0)).toBe(true);
  });

  it('keeps the days that have orders, and drops anything outside the 30 days', () => {
    const days = fillDays(
      [
        { date: '2026-12-27', sales: 12_500, orders: 2 },
        { date: '2026-12-01', sales: 4_000, orders: 1 },
        { date: '2026-11-27', sales: 9_999, orders: 9 },
      ],
      now,
    );
    expect(days.find((d) => d.date === '2026-12-27')).toEqual({
      date: '2026-12-27',
      sales: 12_500,
      orders: 2,
    });
    expect(days.find((d) => d.date === '2026-12-01')?.orders).toBe(1);
    expect(days.some((d) => d.date === '2026-11-27')).toBe(false);
    expect(days).toHaveLength(DASHBOARD_DAYS);
  });

  it('counts a single order day as one entry among 30, not as the whole list', () => {
    expect(fillDays([{ date: '2026-12-20', sales: 100, orders: 1 }], now)).toHaveLength(30);
  });

  it('crosses a month and a year end', () => {
    const days = fillDays([], new Date('2027-01-05T00:10:00Z'));
    expect(days[0]?.date).toBe('2026-12-07');
    expect(days.map((d) => d.date)).toContain('2026-12-31');
    expect(days.map((d) => d.date)).toContain('2027-01-01');
    expect(new Set(days.map((d) => d.date)).size).toBe(30);
  });
});

describe('dashboardWindow', () => {
  it('starts at midnight (UTC) 29 days back, and the days before that end where it starts', () => {
    const { start, previousStart } = dashboardWindow(now);
    expect(start.toISOString()).toBe('2026-11-28T00:00:00.000Z');
    expect(previousStart.toISOString()).toBe('2026-10-29T00:00:00.000Z');
  });
});
