// Session recording types

import type { SessionType, TimerMode } from './timer';

/**
 * - completed: ran to its scheduled end
 * - interrupted: stopped early with Reset
 * - abandoned: a v1 record that was never finished (left behind by the old
 *   pause/resume, which started a new record on resume); hidden from stats
 */
export type SessionStatus = 'completed' | 'interrupted' | 'abandoned';

export interface SessionRecord {
  id: string;
  type: SessionType;
  timerMode: TimerMode;
  startTime: string; // ISO timestamp
  endTime: string; // ISO timestamp; for a completed session, its scheduled end
  duration: number; // planned length, in seconds
  /** Same as status === 'completed'; kept for older readers. */
  completed: boolean;
  /** Same as status === 'interrupted'; kept for older readers. */
  interrupted: boolean;
  /** Schema v2. */
  status?: SessionStatus;
  /** Schema v2: local day ('YYYY-MM-DD') of startTime when the session was recorded. */
  localDate?: string;
  /** Schema v2: Date.getTimezoneOffset() at the start, in minutes. */
  tzOffsetMin?: number;
  /** Schema v2: seconds actually spent running (pauses excluded). */
  focusSec?: number;
  notes?: string;
  tags?: string[]; // Tag ids
}
