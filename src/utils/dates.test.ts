import { describe, expect, it } from 'vitest';
import {
  addDays,
  dayBounds,
  filterByDate,
  isDateKey,
  localDateKey,
  parseDateKey,
  sessionDayKey,
  startOfWeek,
  weekStartDay,
} from './dates';

const TZ = Intl.DateTimeFormat().resolvedOptions().timeZone;
const HOUR = 3_600_000;

describe('localDateKey', () => {
  it('uses the local day, not the UTC day (F14)', () => {
    // 00:30 local is the previous UTC day east of UTC (Paris, Kiritimati):
    // toISOString() would say 2026-12-17.
    expect(localDateKey(new Date(2026, 11, 18, 0, 30))).toBe('2026-12-18');
    expect(localDateKey(new Date(2026, 11, 18, 23, 59))).toBe('2026-12-18');
  });

  it('accepts epoch milliseconds', () => {
    expect(localDateKey(new Date(2026, 0, 5, 9).getTime())).toBe('2026-01-05');
  });
});

describe('parseDateKey', () => {
  it('returns local noon', () => {
    const d = parseDateKey('2026-03-29')!;
    expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours()]).toEqual([2026, 2, 29, 12]);
  });

  it('rejects malformed and impossible dates', () => {
    for (const bad of ['', '2026-2-3', '2026-02-30', '2026-13-01', 'abcd-ef-gh', '2026-12-20T00:00']) {
      expect(parseDateKey(bad)).toBeNull();
      expect(isDateKey(bad)).toBe(false);
    }
    expect(isDateKey(20261220)).toBe(false);
  });
});

describe('addDays', () => {
  it('crosses months, years and leap days', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(addDays('2026-12-20', -364)).toBe('2025-12-21');
  });

  it('is not moved by DST changes', () => {
    // Europe: 29 Mar and 25 Oct 2026. US: 8 Mar and 1 Nov 2026.
    expect(addDays('2026-03-28', 1)).toBe('2026-03-29');
    expect(addDays('2026-03-29', 1)).toBe('2026-03-30');
    expect(addDays('2026-10-25', 1)).toBe('2026-10-26');
    expect(addDays('2026-03-08', 1)).toBe('2026-03-09');
    expect(addDays('2026-11-01', -1)).toBe('2026-10-31');
  });

  it('throws on an invalid key', () => {
    expect(() => addDays('nope', 1)).toThrow(RangeError);
  });
});

describe('dayBounds', () => {
  it('runs from local midnight to the next local midnight', () => {
    for (const key of ['2026-01-15', '2026-03-29', '2026-10-25', '2026-03-08', '2026-11-01']) {
      const [start, end] = dayBounds(key);
      expect(localDateKey(start)).toBe(key);
      expect(localDateKey(end)).toBe(addDays(key, 1));
      expect(localDateKey(end - 1)).toBe(key);
      expect([23 * HOUR, 24 * HOUR, 25 * HOUR]).toContain(end - start);
    }
  });

  it('is 23 h and 25 h long on DST days where the zone has DST', () => {
    const length = (key: string) => {
      const [start, end] = dayBounds(key);
      return (end - start) / HOUR;
    };
    if (TZ === 'Europe/Paris') {
      expect(length('2026-03-29')).toBe(23);
      expect(length('2026-10-25')).toBe(25);
    } else if (TZ === 'America/Los_Angeles') {
      expect(length('2026-03-08')).toBe(23);
      expect(length('2026-11-01')).toBe(25);
    } else if (TZ === 'Pacific/Kiritimati') {
      expect(length('2026-03-29')).toBe(24);
    }
  });
});

describe('weeks', () => {
  it('starts on Monday in French and Sunday in English', () => {
    expect(weekStartDay('fr')).toBe(1);
    expect(weekStartDay('en')).toBe(0);
    // Sunday 20 Dec 2026
    expect(parseDateKey('2026-12-20')!.getDay()).toBe(0);
    expect(startOfWeek('2026-12-20', 0)).toBe('2026-12-20');
    expect(startOfWeek('2026-12-20', 1)).toBe('2026-12-14');
    expect(startOfWeek('2026-12-16', 1)).toBe('2026-12-14');
    expect(startOfWeek('2026-12-16', 0)).toBe('2026-12-13');
  });
});

describe('sessionDayKey', () => {
  it('prefers the stored local day, so travel does not move a session (F16)', () => {
    // Recorded at 00:30 in Paris on 18 Dec; viewed from anywhere it stays on the 18th.
    expect(sessionDayKey({ startTime: '2026-12-17T23:30:00.000Z', localDate: '2026-12-18' })).toBe('2026-12-18');
  });

  it('falls back to the local day of the start time', () => {
    const start = new Date(2026, 11, 18, 0, 30);
    expect(sessionDayKey({ startTime: start.toISOString() })).toBe('2026-12-18');
    expect(sessionDayKey({ startTime: start.toISOString(), localDate: 'garbage' })).toBe('2026-12-18');
  });
});

describe('filterByDate', () => {
  const now = new Date(2026, 11, 20, 10, 0);
  const at = (y: number, m: number, d: number, h = 9) => ({ startTime: new Date(y, m, d, h).toISOString() });
  const sessions = [
    at(2026, 11, 20, 0), // today, just after midnight
    at(2026, 11, 14), // 6 days ago
    at(2026, 11, 13, 23), // 7 days ago, late evening
    at(2026, 10, 21), // 29 days ago
    at(2026, 10, 20), // 30 days ago
  ];
  const days = (list: { startTime: string }[]) => list.map(sessionDayKey);

  it('keeps everything for "all"', () => {
    expect(filterByDate(sessions, 'all', now)).toHaveLength(5);
  });

  it('counts calendar days, including today', () => {
    expect(days(filterByDate(sessions, 'today', now))).toEqual(['2026-12-20']);
    expect(days(filterByDate(sessions, 'week', now))).toEqual(['2026-12-20', '2026-12-14']);
    expect(days(filterByDate(sessions, 'month', now))).toEqual(['2026-12-20', '2026-12-14', '2026-12-13', '2026-11-21']);
  });

  it('treats custom bounds as local, inclusive days (F15)', () => {
    // new Date('2026-12-13') would be UTC midnight: the 12th in Los Angeles.
    expect(days(filterByDate(sessions, 'custom', now, '2026-12-13', '2026-12-14'))).toEqual(['2026-12-14', '2026-12-13']);
    expect(days(filterByDate(sessions, 'custom', now, '2026-12-14', ''))).toEqual(['2026-12-20', '2026-12-14']);
    expect(days(filterByDate(sessions, 'custom', now, '', '2026-11-21'))).toEqual(['2026-11-21', '2026-11-20']);
    expect(filterByDate(sessions, 'custom', now, 'bad', 'worse')).toHaveLength(5);
  });
});
