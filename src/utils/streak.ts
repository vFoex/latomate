// Daily streak calculation for the Statistics page.

import type { SessionRecord } from '../types';
import { addDays, localDateKey, sessionDayKey } from './dates';

export interface StreakInfo {
  /** Consecutive days with at least one completed work session. */
  current: number;
  /**
   * True when the streak is still alive but today has no completed work session yet.
   * The streak then counts up to yesterday instead of dropping to 0.
   */
  atRisk: boolean;
}

/**
 * Counts consecutive local calendar days (ending today, or yesterday if today is
 * still empty) that contain at least one completed work session. Breaks don't count.
 * A session's day is the one stored with it, so travelling doesn't change the streak.
 */
export function computeStreak(
  sessions: ReadonlyArray<Pick<SessionRecord, 'type' | 'completed' | 'startTime' | 'localDate'>>,
  now: Date = new Date(),
): StreakInfo {
  const activeDays = new Set<string>();
  for (const session of sessions) {
    if (session.completed && session.type === 'work') {
      activeDays.add(sessionDayKey(session));
    }
  }

  const today = localDateKey(now);
  const todayDone = activeDays.has(today);
  let day = todayDone ? today : addDays(today, -1);

  let current = 0;
  while (activeDays.has(day)) {
    current++;
    day = addDays(day, -1);
  }

  return { current, atRisk: !todayDone && current > 0 };
}
