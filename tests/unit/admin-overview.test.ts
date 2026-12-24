import { expect, test } from 'bun:test';
import { overviewDate, summarizeFreshness, upcomingOverviewEvents } from '../../src/lib/admin-overview';
import type { CalendarEvent } from '../../src/lib/calendar-types';

test('overview freshness scores verified records and excludes unverified and static ones', () => {
  const summary = summarizeFreshness([
    { lastVerifiedAt: '2026-12-22T00:00:00.000Z', volatility: 'low' },
    { lastVerifiedAt: '2026-10-01T00:00:00.000Z', volatility: 'moderate' },
    { lastVerifiedAt: '2026-01-01T00:00:00.000Z', volatility: 'high' },
    { volatility: 'low' },
    { lastVerifiedAt: '2026-12-22T00:00:00.000Z', volatility: 'static' },
  ], new Date('2026-12-22T00:00:00Z'));
  expect(summary.eligible).toBe(3);
  expect(summary.unverified).toBe(1);
  expect(summary.fresh).toBe(1);
  expect(summary.upcoming).toBe(1);
  expect(summary.reviewRequired).toBe(1);
});

test('overview uses Philippine dates and previews the nearest dated active events', () => {
  const today = overviewDate(new Date('2026-12-21T16:00:00Z'));
  expect(today).toBe('2026-12-22');

  function event(id: string, dateText: string, lifecycle: CalendarEvent['lifecycle'] = 'active'): CalendarEvent {
    return { id, title: id, month: '2026-12', monthLabel: 'December 2026', category: 'all', dateText, lifecycle };
  }
  const upcoming = upcomingOverviewEvents([
    event('later', '31'),
    event('earlier occurrence ended', '3, 24'),
    event('active range', '20 to 23'),
    event('today', '22'),
    event('outside preview', '30'),
    event('cancelled', '22', 'cancelled'),
    event('archived', '22', 'archived'),
    event('unknown', 'TBA'),
    event('invalid', '99'),
    event('past', '21'),
  ], today);
  expect(upcoming.map((row) => [row.id, row.start, row.end])).toEqual([
    ['active range', '2026-12-20', '2026-12-23'],
    ['today', '2026-12-22', '2026-12-22'],
    ['earlier occurrence ended', '2026-12-24', '2026-12-24'],
    ['outside preview', '2026-12-30', '2026-12-30'],
  ]);
});
