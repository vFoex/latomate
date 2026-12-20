import { describe, expect, it } from 'vitest';
import { computeStreak } from './streak';
import type { SessionRecord } from '../types';

type S = Pick<SessionRecord, 'type' | 'completed' | 'startTime' | 'localDate'>;
const NOW = new Date(2026, 11, 20, 10, 0);

/** A completed work session `daysAgo` days before NOW, at local `hour`. */
const work = (daysAgo: number, hour = 9, extra: Partial<S> = {}): S => ({
  type: 'work',
  completed: true,
  startTime: new Date(2026, 11, 20 - daysAgo, hour).toISOString(),
  ...extra,
});

describe('computeStreak', () => {
  it('counts consecutive days ending today', () => {
    expect(computeStreak([work(0), work(1), work(2), work(4)], NOW)).toEqual({ current: 3, atRisk: false });
  });

  it('counts up to yesterday and flags it at risk when today is empty', () => {
    const sessions = Array.from({ length: 23 }, (_, i) => work(i + 1));
    expect(computeStreak(sessions, NOW)).toEqual({ current: 23, atRisk: true });
  });

  it('is 0 when neither today nor yesterday has a session', () => {
    expect(computeStreak([work(2), work(3)], NOW)).toEqual({ current: 0, atRisk: false });
  });

  it('ignores breaks and unfinished sessions', () => {
    const sessions: S[] = [work(0, 9, { type: 'shortBreak' }), work(0, 10, { completed: false }), work(1)];
    expect(computeStreak(sessions, NOW)).toEqual({ current: 1, atRisk: true });
  });

  it('counts sessions just after midnight on their own day', () => {
    expect(computeStreak([work(0, 0), work(1, 23)], NOW)).toEqual({ current: 2, atRisk: false });
  });

  it('uses the stored local day when there is one (F16)', () => {
    // Started 23:30 UTC on the 18th but recorded as the 19th where the user was.
    const travelled = work(2, 12, { startTime: '2026-12-18T23:30:00.000Z', localDate: '2026-12-19' });
    expect(computeStreak([work(0), travelled], NOW)).toEqual({ current: 2, atRisk: false });
  });
});
