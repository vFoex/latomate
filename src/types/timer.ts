// Timer-related types

export type SessionType = 'work' | 'shortBreak' | 'longBreak';

export type TimerMode = 'pomodoro' | 'intensive' | '52-17' | 'custom';

export type TimerStatus = 'idle' | 'running' | 'paused';

/**
 * The timer as stored under `timerState` (schema v2). The service worker is its
 * only writer; the popup sends commands and draws the countdown from `endsAt`.
 *
 * - idle: nothing runs. `phase` is the session that Start will begin.
 * - running: the session ends at `endsAt` (epoch ms).
 * - paused: `remainingMs` are left and nothing counts down.
 */
export interface TimerStateV2 {
  v: 2;
  status: TimerStatus;
  phase: SessionType;
  /** Current session; null when idle. Pause and resume keep the same id. */
  sessionId: string | null;
  /** Timer mode the current session started with. */
  timerMode: TimerMode | null;
  /** Epoch ms of the session's first Start. */
  startedAt: number | null;
  /** Planned length of the current session. Focus time = durationMs - time left. */
  durationMs: number | null;
  /** Epoch ms when a running session ends. Null unless running. */
  endsAt: number | null;
  /** Time left in a paused session. Null unless paused. */
  remainingMs: number | null;
  /** Tag ids for the current session, or the next one when idle. */
  tags: string[];
  /** Work sessions completed since the last full reset (drives the long break). */
  completedPomodoros: number;
  /** Bumped on every write. */
  rev: number;
}
