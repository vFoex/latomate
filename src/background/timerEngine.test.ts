import { describe, expect, it } from 'vitest';
import {
  COMPLETE_EARLY_MS,
  initialTimerState,
  normalizeTimerState,
  reduce,
  remainingMs,
  type EngineContext,
  type TimerCommand,
  type TimerEffect,
} from './timerEngine';
import type { SessionRecord, TimerStateV2 } from '../types';
import { localDateKey } from '../utils/dates';

const MIN = 60_000;
const POMODORO = { work: 25, shortBreak: 5, longBreak: 15, longBreakInterval: 4 };
const T0 = new Date(2026, 11, 20, 9, 0).getTime();

function ctx(now: number, overrides: Partial<EngineContext> = {}): EngineContext {
  let n = 0;
  return {
    now,
    durations: POMODORO,
    timerMode: 'pomodoro',
    newSessionId: () => `s${++n}`,
    ...overrides,
  };
}

/** Runs commands in order; each is [command, time]. Returns the final state and every effect. */
function run(start: TimerStateV2, steps: Array<[TimerCommand, number]>, overrides: Partial<EngineContext> = {}) {
  let state = start;
  const effects: TimerEffect[] = [];
  let id = 0;
  for (const [command, now] of steps) {
    const result = reduce(state, command, ctx(now, { newSessionId: () => `s${++id}`, ...overrides }));
    state = result.state;
    effects.push(...result.effects);
  }
  return { state, effects };
}

const saved = (effects: TimerEffect[]): SessionRecord[] =>
  effects.flatMap((e) => (e.type === 'saveSession' ? [e.session] : []));
const notes = (effects: TimerEffect[]) => effects.filter((e) => e.type === 'notify');

describe('start', () => {
  it('starts the current phase with the stored durations', () => {
    const { state, effects } = reduce(initialTimerState(), { type: 'start', tags: ['t1'] }, ctx(T0));
    expect(state).toMatchObject({
      status: 'running',
      phase: 'work',
      sessionId: 's1',
      timerMode: 'pomodoro',
      startedAt: T0,
      durationMs: 25 * MIN,
      endsAt: T0 + 25 * MIN,
      remainingMs: null,
      tags: ['t1'],
      rev: 1,
    });
    expect(effects).toEqual([{ type: 'schedule', endsAt: T0 + 25 * MIN }]);
  });

  it('keeps the stored tags when the command has none', () => {
    const idle = { ...initialTimerState(), tags: ['keep'] };
    expect(reduce(idle, { type: 'start' }, ctx(T0)).state.tags).toEqual(['keep']);
  });

  it('does nothing when a session is already running', () => {
    const { state } = reduce(initialTimerState(), { type: 'start' }, ctx(T0));
    const again = reduce(state, { type: 'start' }, ctx(T0 + MIN));
    expect(again.state).toBe(state);
    expect(again.effects).toEqual([]);
  });

  it('never starts a session shorter than one minute', () => {
    const { state } = reduce(initialTimerState(), { type: 'start' }, ctx(T0, { durations: { ...POMODORO, work: 0 } }));
    expect(state.durationMs).toBe(MIN);
  });
});

describe('pause and resume', () => {
  it('freezes the time left while paused (F6)', () => {
    const { state } = run(initialTimerState(), [
      [{ type: 'start' }, T0],
      [{ type: 'pause' }, T0 + 10 * MIN],
    ]);
    expect(state).toMatchObject({ status: 'paused', remainingMs: 15 * MIN, endsAt: null });
    // An hour later, still 15 minutes left.
    expect(remainingMs(state, T0 + 70 * MIN)).toBe(15 * MIN);
    const later = reduce(state, { type: 'reconcile' }, ctx(T0 + 70 * MIN));
    expect(later.state).toBe(state);
  });

  it('resumes the same session with a new end time (F7)', () => {
    const { state, effects } = run(initialTimerState(), [
      [{ type: 'start' }, T0],
      [{ type: 'pause' }, T0 + 10 * MIN],
      [{ type: 'resume' }, T0 + 70 * MIN],
    ]);
    expect(state).toMatchObject({ status: 'running', sessionId: 's1', endsAt: T0 + 85 * MIN, remainingMs: null });
    expect(effects.map((e) => e.type)).toEqual(['schedule', 'unschedule', 'schedule']);
  });

  it('records exactly one session for pause, resume, complete', () => {
    const { state, effects } = run(initialTimerState(), [
      [{ type: 'start', tags: ['a'] }, T0],
      [{ type: 'pause' }, T0 + 10 * MIN],
      [{ type: 'resume' }, T0 + 70 * MIN],
      [{ type: 'complete' }, T0 + 85 * MIN],
    ]);
    const records = saved(effects);
    expect(records).toHaveLength(1);
    expect(records[0]).toMatchObject({
      id: 's1',
      type: 'work',
      status: 'completed',
      completed: true,
      interrupted: false,
      duration: 25 * 60,
      focusSec: 25 * 60,
      startTime: new Date(T0).toISOString(),
      endTime: new Date(T0 + 85 * MIN).toISOString(),
      tags: ['a'],
    });
    expect(state).toMatchObject({ status: 'idle', phase: 'shortBreak', completedPomodoros: 1 });
  });

  it('completes right away when resumed with nothing left', () => {
    const paused: TimerStateV2 = {
      ...initialTimerState(),
      status: 'paused',
      sessionId: 'old',
      timerMode: 'pomodoro',
      startedAt: T0,
      durationMs: 25 * MIN,
      remainingMs: 0,
    };
    const { state, effects } = reduce(paused, { type: 'resume' }, ctx(T0 + 60 * MIN));
    expect(state.status).toBe('idle');
    expect(saved(effects)).toHaveLength(1);
    expect(notes(effects)).toEqual([{ type: 'notify', phase: 'work', endedAt: T0 + 60 * MIN, late: false }]);
  });

  it('ignores pause when idle and resume when running', () => {
    const idle = initialTimerState();
    expect(reduce(idle, { type: 'pause' }, ctx(T0)).state).toBe(idle);
    const { state } = reduce(idle, { type: 'start' }, ctx(T0));
    expect(reduce(state, { type: 'resume' }, ctx(T0 + MIN)).state).toBe(state);
  });
});

describe('complete', () => {
  const running = reduce(initialTimerState(), { type: 'start' }, ctx(T0)).state;
  const end = T0 + 25 * MIN;

  it('does nothing before the end', () => {
    const result = reduce(running, { type: 'complete' }, ctx(end - COMPLETE_EARLY_MS - 1));
    expect(result.state).toBe(running);
    expect(result.effects).toEqual([]);
  });

  it('accepts an alarm that fires up to a second early', () => {
    expect(reduce(running, { type: 'complete' }, ctx(end - 500)).state.status).toBe('idle');
  });

  it('is idempotent: a second complete does nothing (F12)', () => {
    const first = reduce(running, { type: 'complete' }, ctx(end));
    const second = reduce(first.state, { type: 'complete' }, ctx(end + 200));
    expect(saved(first.effects)).toHaveLength(1);
    expect(notes(first.effects)).toHaveLength(1);
    expect(second.state).toBe(first.state);
    expect(second.effects).toEqual([]);
  });

  it('records the scheduled end, not the late wake-up time (F11)', () => {
    const { effects } = reduce(running, { type: 'reconcile' }, ctx(end + 2 * 60 * MIN));
    expect(saved(effects)[0].endTime).toBe(new Date(end).toISOString());
    expect(notes(effects)).toEqual([{ type: 'notify', phase: 'work', endedAt: end, late: true }]);
  });

  it('cycles work, short break, ..., long break after every fourth work session', () => {
    let state = initialTimerState();
    let now = T0;
    const phases: string[] = [];
    for (let i = 0; i < 8; i++) {
      state = reduce(state, { type: 'start' }, ctx(now)).state;
      now = state.endsAt!;
      phases.push(state.phase);
      state = reduce(state, { type: 'complete' }, ctx(now)).state;
    }
    expect(phases).toEqual(['work', 'shortBreak', 'work', 'shortBreak', 'work', 'shortBreak', 'work', 'longBreak']);
    expect(state).toMatchObject({ phase: 'work', completedPomodoros: 4 });
  });

  it('uses a custom long-break interval', () => {
    let state: TimerStateV2 = { ...initialTimerState(), completedPomodoros: 1 };
    const custom = { durations: { ...POMODORO, longBreakInterval: 2 } };
    state = reduce(state, { type: 'start' }, ctx(T0, custom)).state;
    state = reduce(state, { type: 'complete' }, ctx(state.endsAt!, custom)).state;
    expect(state.phase).toBe('longBreak');
  });

  it('keeps tags for the next session', () => {
    const { state } = run(initialTimerState(), [
      [{ type: 'start', tags: ['x', 'y'] }, T0],
      [{ type: 'complete' }, T0 + 25 * MIN],
    ]);
    expect(state.tags).toEqual(['x', 'y']);
  });

  it('stores the local day of the start (F16)', () => {
    const start = new Date(2026, 11, 18, 0, 30).getTime();
    const { effects } = run(initialTimerState(), [
      [{ type: 'start' }, start],
      [{ type: 'complete' }, start + 25 * MIN],
    ]);
    const record = saved(effects)[0];
    expect(record.localDate).toBe('2026-12-18');
    expect(record.localDate).toBe(localDateKey(start));
    expect(record.tzOffsetMin).toBe(new Date(start).getTimezoneOffset());
  });
});

describe('reset', () => {
  it('records a running session as interrupted with the time actually spent', () => {
    const { state, effects } = run({ ...initialTimerState(), completedPomodoros: 2, tags: ['t'] }, [
      [{ type: 'start' }, T0],
      [{ type: 'reset' }, T0 + 7 * MIN],
    ]);
    expect(saved(effects)).toEqual([
      expect.objectContaining({ id: 's1', status: 'interrupted', interrupted: true, completed: false, focusSec: 7 * 60 }),
    ]);
    expect(saved(effects)[0].endTime).toBe(new Date(T0 + 7 * MIN).toISOString());
    expect(state).toMatchObject({ status: 'idle', phase: 'work', completedPomodoros: 2, tags: ['t'], sessionId: null });
    expect(notes(effects)).toEqual([]);
  });

  it('counts focus time up to the pause for a paused session', () => {
    const { effects } = run(initialTimerState(), [
      [{ type: 'start' }, T0],
      [{ type: 'pause' }, T0 + 4 * MIN],
      [{ type: 'reset' }, T0 + 50 * MIN],
    ]);
    expect(saved(effects)[0]).toMatchObject({ status: 'interrupted', focusSec: 4 * 60 });
  });

  it('does nothing when idle', () => {
    const idle = initialTimerState();
    const result = reduce(idle, { type: 'reset' }, ctx(T0));
    expect(result.state).toBe(idle);
    expect(result.effects).toEqual([]);
  });

  it('20 resets in a row interrupt one session and leave the timer idle', () => {
    const steps: Array<[TimerCommand, number]> = [[{ type: 'start' }, T0]];
    for (let i = 1; i <= 20; i++) steps.push([{ type: 'reset' }, T0 + i]);
    const { state, effects } = run(initialTimerState(), steps);
    expect(saved(effects)).toHaveLength(1);
    expect(state.status).toBe('idle');
  });

  it('restarts a break as the same break, not as Work', () => {
    const onBreak = { ...initialTimerState(), phase: 'shortBreak' as const, completedPomodoros: 1 };
    const { state, effects } = run(onBreak, [
      [{ type: 'start' }, T0],
      [{ type: 'reset' }, T0 + 2 * MIN],
    ]);
    expect(state).toMatchObject({ status: 'idle', phase: 'shortBreak', completedPomodoros: 1, endsAt: null });
    expect(saved(effects)).toEqual([expect.objectContaining({ type: 'shortBreak', status: 'interrupted', focusSec: 2 * 60 })]);
  });

  it('resetAll also clears the completed count and goes back to Work', () => {
    const fromBreak = { ...initialTimerState(), phase: 'longBreak' as const, completedPomodoros: 4 };
    const { state } = reduce(fromBreak, { type: 'resetAll' }, ctx(T0));
    expect(state).toMatchObject({ phase: 'work', completedPomodoros: 0, status: 'idle' });

    const { state: after, effects } = run({ ...initialTimerState(), completedPomodoros: 3 }, [
      [{ type: 'start' }, T0],
      [{ type: 'resetAll' }, T0 + MIN],
    ]);
    expect(after).toMatchObject({ status: 'idle', completedPomodoros: 0 });
    expect(saved(effects)).toHaveLength(1);
  });

  it('resetAll does nothing when already at the start of a fresh cycle', () => {
    const fresh = initialTimerState();
    expect(reduce(fresh, { type: 'resetAll' }, ctx(T0)).state).toBe(fresh);
  });

  it('completes instead of interrupting a session whose end has passed', () => {
    const { effects } = run(initialTimerState(), [
      [{ type: 'start' }, T0],
      [{ type: 'reset' }, T0 + 30 * MIN],
    ]);
    expect(saved(effects).map((s) => s.status)).toEqual(['completed']);
  });
});

describe('skip', () => {
  it('goes from an idle break to Work without recording anything', () => {
    const onBreak = { ...initialTimerState(), phase: 'longBreak' as const, completedPomodoros: 4, tags: ['t'] };
    const { state, effects } = reduce(onBreak, { type: 'skip' }, ctx(T0));
    expect(state).toMatchObject({ status: 'idle', phase: 'work', completedPomodoros: 4, tags: ['t'], rev: onBreak.rev + 1 });
    expect(effects).toEqual([]);
  });

  it('ends a running break as interrupted and goes to Work', () => {
    const onBreak = { ...initialTimerState(), phase: 'shortBreak' as const, completedPomodoros: 1 };
    const { state, effects } = run(onBreak, [
      [{ type: 'start' }, T0],
      [{ type: 'skip' }, T0 + MIN],
    ]);
    expect(state).toMatchObject({ status: 'idle', phase: 'work', completedPomodoros: 1 });
    expect(saved(effects).map((s) => [s.type, s.status])).toEqual([['shortBreak', 'interrupted']]);
    expect(effects).toContainEqual({ type: 'unschedule' });
  });

  it('does nothing on Work', () => {
    const running = reduce(initialTimerState(), { type: 'start' }, ctx(T0)).state;
    expect(reduce(running, { type: 'skip' }, ctx(T0 + MIN)).state).toBe(running);
    const idle = initialTimerState();
    expect(reduce(idle, { type: 'skip' }, ctx(T0)).state).toBe(idle);
  });
});

describe('reconcile and tags', () => {
  it('reschedules a running session that has time left', () => {
    const running = reduce(initialTimerState(), { type: 'start' }, ctx(T0)).state;
    const result = reduce(running, { type: 'reconcile' }, ctx(T0 + MIN));
    expect(result.state).toBe(running);
    expect(result.effects).toEqual([{ type: 'schedule', endsAt: running.endsAt }]);
  });

  it('clears stray alarms when idle', () => {
    expect(reduce(initialTimerState(), { type: 'reconcile' }, ctx(T0)).effects).toEqual([{ type: 'unschedule' }]);
  });

  it('updates tags and ignores an identical list', () => {
    const idle = initialTimerState();
    const tagged = reduce(idle, { type: 'setTags', tags: ['a', 'b'] }, ctx(T0)).state;
    expect(tagged).toMatchObject({ tags: ['a', 'b'], rev: 1 });
    expect(reduce(tagged, { type: 'setTags', tags: ['a', 'b'] }, ctx(T0)).state).toBe(tagged);
  });
});

describe('normalizeTimerState', () => {
  it('rejects anything that is not a v2 state', () => {
    expect(normalizeTimerState(undefined)).toBeNull();
    expect(normalizeTimerState('x')).toBeNull();
    expect(normalizeTimerState({ isRunning: true, endTime: T0 })).toBeNull();
  });

  it('keeps a valid running state', () => {
    const running = reduce(initialTimerState(), { type: 'start' }, ctx(T0)).state;
    expect(normalizeTimerState(JSON.parse(JSON.stringify(running)))).toEqual(running);
  });

  it('turns incomplete or corrupt states into a safe idle state', () => {
    expect(normalizeTimerState({ v: 2, status: 'running', sessionId: 's', endsAt: 'soon' })).toMatchObject({
      status: 'idle',
      endsAt: null,
    });
    expect(
      normalizeTimerState({ v: 2, status: 'idle', phase: 'nap', tags: ['a', 3], completedPomodoros: -2 }),
    ).toMatchObject({ phase: 'work', tags: ['a'], completedPomodoros: 0 });
  });
});
