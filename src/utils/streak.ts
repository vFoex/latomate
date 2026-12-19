// Daily streak calculation for the Statistics page.

import type { SessionRecord } from '../types';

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
 */
export function computeStreak(
  sessions: ReadonlyArray<Pick<SessionRecord, 'type' | 'completed' | 'startTime'>>,
  now: Date = new Date(),
): StreakInfo {
  const activeDays = new Set<string>();
  for (const session of sessions) {
    if (session.completed && session.type === 'work') {
      activeDays.add(new Date(session.startTime).toDateString());
    }
  }

  // Local midnight today; setDate() keeps it on local midnight across DST changes.
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const todayDone = activeDays.has(day.toDateString());
  if (!todayDone) {
    day.setDate(day.getDate() - 1);
  }

  let current = 0;
  while (activeDays.has(day.toDateString())) {
    current++;
    day.setDate(day.getDate() - 1);
  }

  return { current, atRisk: !todayDone && current > 0 };
}
