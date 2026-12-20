// The timer engine: a pure reducer, with no chrome.* calls, so it can be unit-tested.
//
// reduce(state, command, context) returns the next state and a list of effects
// (save a session, schedule or clear the end alarm, notify). The service worker
// carries out the effects; it is the only writer of `timerState`.

import type { SessionRecord, SessionType, TimerMode, TimerStateV2 } from '../types';
import type { TimerDurations } from '../utils/timerModes';
import { localDateKey } from '../utils/dates';

/** A running session ends this early at most, so an alarm that fires a little early still counts. */
export const COMPLETE_EARLY_MS = 1000;

/** A session completed more than this after its end was completed "while you were away". */
export const LATE_AFTER_MS = 60_000;

export type TimerCommand =
  | { type: 'start'; tags?: string[] }
  | { type: 'pause' }
  | { type: 'resume' }
  /**
   * Running or paused: stop, record the session as interrupted, and go back to the
   * start of the same phase (a work session stays work, a break stays a break). Idle: nothing.
   */
  | { type: 'reset' }
  /** On a break: end it (recorded as interrupted if it had started) and go to Work. On Work: nothing. */
  | { type: 'skip' }
  /** Stop any session, set the completed count back to 0 and start over at Work. */
  | { type: 'resetAll' }
  | { type: 'setTags'; tags: string[] }
  /** The end alarm or timer fired. */
  | { type: 'complete' }
  /** Bring the state up to date (after a restart, wake-up or popup open). */
  | { type: 'reconcile' };

export type TimerEffect =
  | { type: 'saveSession'; session: SessionRecord }
  | { type: 'schedule'; endsAt: number }
  | { type: 'unschedule' }
  /**
   * `phase` is the session that just ended, at `endedAt` (its scheduled end).
   * `late` when it was only noticed well after that (browser closed, computer asleep).
   */
  | { type: 'notify'; phase: SessionType; endedAt: number; late: boolean };

export interface EngineContext {
  now: number;
  durations: TimerDurations;
  timerMode: TimerMode;
  newSessionId: () => string;
}

export interface EngineResult {
  state: TimerStateV2;
  effects: TimerEffect[];
}

export function initialTimerState(): TimerStateV2 {
  return {
    v: 2,
    status: 'idle',
    phase: 'work',
    sessionId: null,
    timerMode: null,
    startedAt: null,
    durationMs: null,
    endsAt: null,
    remainingMs: null,
    tags: [],
    completedPomodoros: 0,
    rev: 0,
  };
}

const PHASES: readonly SessionType[] = ['work', 'shortBreak', 'longBreak'];
const isFiniteNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const numberOrNull = (v: unknown) => (isFiniteNumber(v) ? v : null);

/**
 * A valid v2 state from whatever is stored, or null when it isn't a v2 state.
 * Running and paused states missing the fields they need come back as idle.
 */
export function normalizeTimerState(raw: unknown): TimerStateV2 | null {
  if (!raw || typeof raw !== 'object') return null;
  const s = raw as Partial<Record<keyof TimerStateV2, unknown>>;
  if (s.v !== 2) return null;

  const base = initialTimerState();
  const phase = PHASES.includes(s.phase as SessionType) ? (s.phase as SessionType) : 'work';
  const tags = Array.isArray(s.tags) ? s.tags.filter((t): t is string => typeof t === 'string') : [];
  const completedPomodoros =
    isFiniteNumber(s.completedPomodoros) && s.completedPomodoros >= 0 ? Math.floor(s.completedPomodoros) : 0;
  const rev = isFiniteNumber(s.rev) ? s.rev : 0;
  const idle: TimerStateV2 = { ...base, phase, tags, completedPomodoros, rev };

  const sessionId = typeof s.sessionId === 'string' ? s.sessionId : null;
  const startedAt = numberOrNull(s.startedAt);
  const durationMs = numberOrNull(s.durationMs);
  const timerMode = typeof s.timerMode === 'string' ? (s.timerMode as TimerMode) : null;
  const session = { sessionId, startedAt, durationMs, timerMode };

  if (s.status === 'running' && sessionId && startedAt !== null && durationMs !== null && isFiniteNumber(s.endsAt)) {
    return { ...idle, ...session, status: 'running', endsAt: s.endsAt };
  }
  if (s.status === 'paused' && sessionId && startedAt !== null && durationMs !== null && isFiniteNumber(s.remainingMs)) {
    return { ...idle, ...session, status: 'paused', remainingMs: Math.max(0, s.remainingMs) };
  }
  return idle;
}

/** Planned length of a phase, at least one minute. */
export function phaseDurationMs(phase: SessionType, durations: TimerDurations): number {
  const minutes = durations[phase];
  return Math.max(1, isFiniteNumber(minutes) ? minutes : 1) * 60_000;
}

/** Time left in the current session (0 when idle). */
export function remainingMs(state: TimerStateV2, now: number): number {
  if (state.status === 'running' && state.endsAt !== null) return Math.max(0, state.endsAt - now);
  if (state.status === 'paused' && state.remainingMs !== null) return state.remainingMs;
  return 0;
}

function buildRecord(
  state: TimerStateV2,
  status: 'completed' | 'interrupted',
  endMs: number,
  focusMs: number,
  ctx: EngineContext,
): SessionRecord | null {
  if (!state.sessionId || state.startedAt === null || state.durationMs === null) return null;
  const started = new Date(state.startedAt);
  return {
    id: state.sessionId,
    type: state.phase,
    timerMode: state.timerMode ?? ctx.timerMode,
    startTime: started.toISOString(),
    endTime: new Date(endMs).toISOString(),
    duration: Math.round(state.durationMs / 1000),
    completed: status === 'completed',
    interrupted: status === 'interrupted',
    status,
    localDate: localDateKey(started),
    tzOffsetMin: started.getTimezoneOffset(),
    focusSec: Math.round(Math.max(0, Math.min(focusMs, state.durationMs)) / 1000),
    tags: [...state.tags],
  };
}

/** The idle state that follows a session, keeping tags and the completed count. */
function idleAfter(state: TimerStateV2, phase: SessionType, completedPomodoros: number): TimerStateV2 {
  return {
    ...initialTimerState(),
    phase,
    tags: state.tags,
    completedPomodoros,
    rev: state.rev,
  };
}

const bump = (state: TimerStateV2): TimerStateV2 => ({ ...state, rev: state.rev + 1 });

/** Completes a running session whose end has come. Anything else is returned unchanged. */
function settle(state: TimerStateV2, ctx: EngineContext): EngineResult {
  if (state.status !== 'running' || state.endsAt === null || ctx.now < state.endsAt - COMPLETE_EARLY_MS) {
    return { state, effects: [] };
  }

  const effects: TimerEffect[] = [];
  // Record the scheduled end, not the moment the worker woke up (F11).
  const record = buildRecord(state, 'completed', state.endsAt, state.durationMs ?? 0, ctx);
  if (record) effects.push({ type: 'saveSession', session: record });

  let next: TimerStateV2;
  if (state.phase === 'work') {
    const count = state.completedPomodoros + 1;
    const interval = Math.max(1, Math.floor(ctx.durations.longBreakInterval) || 1);
    next = idleAfter(state, count % interval === 0 ? 'longBreak' : 'shortBreak', count);
  } else {
    next = idleAfter(state, 'work', state.completedPomodoros);
  }

  effects.push({ type: 'unschedule' });
  effects.push({
    type: 'notify',
    phase: state.phase,
    endedAt: state.endsAt,
    late: ctx.now - state.endsAt > LATE_AFTER_MS,
  });
  return { state: bump(next), effects };
}

/** Stops a running or paused session and records it as interrupted. */
/** Stops a running or paused session, records it as interrupted, and leaves the timer idle on `next`. */
function interrupt(state: TimerStateV2, ctx: EngineContext, next: SessionType): EngineResult {
  const left = remainingMs(state, ctx.now);
  const focusMs = (state.durationMs ?? 0) - left;
  const record = buildRecord(state, 'interrupted', ctx.now, focusMs, ctx);
  const effects: TimerEffect[] = [];
  if (record) effects.push({ type: 'saveSession', session: record });
  effects.push({ type: 'unschedule' });
  return { state: bump(idleAfter(state, next, state.completedPomodoros)), effects };
}

export function reduce(current: TimerStateV2, command: TimerCommand, ctx: EngineContext): EngineResult {
  // Whatever the command, first complete a session whose end has passed. This is
  // what makes completion idempotent: once settled, the state is idle and a
  // second "complete" finds nothing to do.
  const settled = settle(current, ctx);
  const state = settled.state;
  const done = (result: EngineResult): EngineResult => ({
    state: result.state,
    effects: [...settled.effects, ...result.effects],
  });
  const unchanged = done({ state, effects: [] });

  switch (command.type) {
    case 'complete':
      return unchanged;

    case 'reconcile':
      // Recreate the alarms for a running session (they don't survive every
      // restart), and clear stray ones otherwise.
      if (state.status === 'running' && state.endsAt !== null) {
        return done({ state, effects: [{ type: 'schedule', endsAt: state.endsAt }] });
      }
      return settled.effects.length ? unchanged : done({ state, effects: [{ type: 'unschedule' }] });

    case 'start': {
      if (state.status !== 'idle') return unchanged;
      const durationMs = phaseDurationMs(state.phase, ctx.durations);
      const next: TimerStateV2 = bump({
        ...state,
        status: 'running',
        sessionId: ctx.newSessionId(),
        timerMode: ctx.timerMode,
        startedAt: ctx.now,
        durationMs,
        endsAt: ctx.now + durationMs,
        remainingMs: null,
        tags: command.tags ? [...command.tags] : state.tags,
      });
      return done({ state: next, effects: [{ type: 'schedule', endsAt: next.endsAt! }] });
    }

    case 'pause': {
      if (state.status !== 'running' || state.endsAt === null) return unchanged;
      const next = bump({ ...state, status: 'paused', remainingMs: Math.max(0, state.endsAt - ctx.now), endsAt: null });
      return done({ state: next, effects: [{ type: 'unschedule' }] });
    }

    case 'resume': {
      if (state.status !== 'paused' || state.remainingMs === null) return unchanged;
      const running = bump({ ...state, status: 'running', endsAt: ctx.now + state.remainingMs, remainingMs: null });
      // Nothing (or almost nothing) was left: complete it now.
      const finished = settle(running, ctx);
      if (finished.effects.length) {
        return done({ state: finished.state, effects: finished.effects });
      }
      return done({ state: running, effects: [{ type: 'schedule', endsAt: running.endsAt! }] });
    }

    case 'reset':
      if (state.status === 'idle') return unchanged;
      return done(interrupt(state, ctx, state.phase));

    case 'skip':
      if (state.phase === 'work') return unchanged;
      if (state.status === 'idle') return done({ state: bump(idleAfter(state, 'work', state.completedPomodoros)), effects: [] });
      return done(interrupt(state, ctx, 'work'));

    case 'resetAll': {
      if (state.status === 'idle' && state.phase === 'work' && state.completedPomodoros === 0) return unchanged;
      const stopped = state.status === 'idle' ? { state, effects: [] } : interrupt(state, ctx, 'work');
      const next = bump({ ...stopped.state, phase: 'work', completedPomodoros: 0 });
      return done({ state: next, effects: stopped.effects });
    }

    case 'setTags': {
      const same =
        command.tags.length === state.tags.length && command.tags.every((tag, i) => tag === state.tags[i]);
      if (same) return unchanged;
      return done({ state: bump({ ...state, tags: [...command.tags] }), effects: [] });
    }
  }
}
