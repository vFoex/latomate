// Local calendar-day helpers.
//
// A day key is 'YYYY-MM-DD' in the user's local time zone. Never build one with
// toISOString(): that is UTC, so east or west of UTC it lands on the wrong day.

export type DayKey = string;

const DAY_KEY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

const pad2 = (n: number) => String(n).padStart(2, '0');

/** Local day key of a date or epoch-ms timestamp. */
export function localDateKey(d: Date | number): DayKey {
  const date = typeof d === 'number' ? new Date(d) : d;
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

/**
 * Local noon of a day key, or null when the key is malformed or not a real date
 * ('2026-02-30'). Noon, not midnight, so a DST change can never move it to
 * another day.
 */
export function parseDateKey(key: string): Date | null {
  const match = DAY_KEY_RE.exec(key);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const date = new Date(year, month, day, 12);
  if (date.getFullYear() !== year || date.getMonth() !== month || date.getDate() !== day) {
    return null;
  }
  return date;
}

export function isDateKey(value: unknown): value is DayKey {
  return typeof value === 'string' && parseDateKey(value) !== null;
}

/** The day key `n` calendar days after `key` (negative `n` goes back). */
export function addDays(key: DayKey, n: number): DayKey {
  const date = parseDateKey(key);
  if (!date) throw new RangeError(`Invalid day key: ${key}`);
  date.setDate(date.getDate() + n);
  return localDateKey(date);
}

/**
 * [start, end) of a local day in epoch ms: from local midnight to the next local
 * midnight, so 23 or 25 hours long on DST days.
 */
export function dayBounds(key: DayKey): [number, number] {
  const noon = parseDateKey(key);
  if (!noon) throw new RangeError(`Invalid day key: ${key}`);
  const y = noon.getFullYear();
  const m = noon.getMonth();
  const d = noon.getDate();
  return [new Date(y, m, d).getTime(), new Date(y, m, d + 1).getTime()];
}

/** 0 = Sunday, 1 = Monday. Weekday numbers follow Date.getDay(). */
export type WeekStart = 0 | 1;

/** Monday for French, Sunday for English. */
export function weekStartDay(language: string): WeekStart {
  return language === 'fr' ? 1 : 0;
}

/** Day key of the first day of the week that contains `key`. */
export function startOfWeek(key: DayKey, firstDay: WeekStart): DayKey {
  const date = parseDateKey(key);
  if (!date) throw new RangeError(`Invalid day key: ${key}`);
  const offset = (date.getDay() - firstDay + 7) % 7;
  return addDays(key, -offset);
}

/**
 * The local day a session belongs to: the day stored with the record when it
 * was saved (v2 records), or the local day of its start for older records.
 * Stored days don't move when the user travels to another time zone.
 */
export function sessionDayKey(session: { startTime: string; localDate?: string }): DayKey {
  if (session.localDate && isDateKey(session.localDate)) return session.localDate;
  return localDateKey(new Date(session.startTime));
}

export type DateFilter = 'all' | 'today' | 'week' | 'month' | 'custom';

/**
 * Keeps the sessions whose day falls in the chosen range:
 * - today: today only
 * - week: today and the 6 days before ("Last 7 days")
 * - month: today and the 29 days before ("Last 30 days")
 * - custom: from `customStart` to `customEnd`, both inclusive; an empty or
 *   invalid bound is open.
 */
export function filterByDate<T extends { startTime: string; localDate?: string }>(
  sessions: readonly T[],
  filter: DateFilter,
  now: Date,
  customStart = '',
  customEnd = '',
): T[] {
  if (filter === 'all') return [...sessions];

  const today = localDateKey(now);
  let from: DayKey | null = null;
  let to: DayKey | null = today;

  switch (filter) {
    case 'today':
      from = today;
      break;
    case 'week':
      from = addDays(today, -6);
      break;
    case 'month':
      from = addDays(today, -29);
      break;
    case 'custom':
      from = isDateKey(customStart) ? customStart : null;
      to = isDateKey(customEnd) ? customEnd : null;
      break;
  }

  // Day keys compare correctly as strings.
  return sessions.filter((s) => {
    const day = sessionDayKey(s);
    return (from === null || day >= from) && (to === null || day <= to);
  });
}
