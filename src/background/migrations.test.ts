import { describe, expect, it } from 'vitest';
import { SCHEMA_VERSION, SESSIONS_BACKUP_V1_KEY, runMigrations, type MigrationStorage } from './migrations';
import { initialTimerState } from './timerEngine';
import type { SessionRecord } from '../types';
import { localDateKey } from '../utils/dates';

const NOW = new Date(2026, 11, 20, 15, 0).getTime();
const MIN = 60_000;

function fakeStorage(initial: Record<string, unknown> = {}) {
  const data: Record<string, unknown> = structuredClone(initial);
  const writes: string[][] = [];
  const storage: MigrationStorage = {
    async get(keys) {
      return Object.fromEntries(keys.filter((k) => k in data).map((k) => [k, structuredClone(data[k])]));
    },
    async set(items) {
      writes.push(Object.keys(items));
      Object.assign(data, structuredClone(items));
    },
    async remove(keys) {
      for (const k of keys) delete data[k];
    },
  };
  return { data, writes, storage };
}

function v1Record(id: string, startMs: number, durationSec: number, flags: Partial<SessionRecord> = {}): SessionRecord {
  return {
    id,
    type: 'work',
    timerMode: 'pomodoro',
    startTime: new Date(startMs).toISOString(),
    endTime: new Date(startMs + durationSec * 1000).toISOString(),
    duration: durationSec,
    completed: false,
    interrupted: false,
    tags: [],
    ...flags,
  };
}

describe('runMigrations', () => {
  it('sets up a fresh install', async () => {
    const { data, storage } = fakeStorage();
    expect(await runMigrations(storage, NOW)).toBe(SCHEMA_VERSION);
    expect(data.schemaVersion).toBe(2);
    expect(data.timerState).toEqual(initialTimerState());
    expect(data[SESSIONS_BACKUP_V1_KEY]).toBeUndefined();
  });

  it('migrates an idle v1 timer and drops the unused keys', async () => {
    const { data, storage } = fakeStorage({
      timerState: { isRunning: false, isPaused: false, endTime: null, sessionType: 'shortBreak', completedPomodoros: 3, selectedTags: ['t1', 5] },
      completedPomodoros: 3,
      totalFocusTime: 0,
      notificationsEnabled: false,
    });
    await runMigrations(storage, NOW);
    expect(data.timerState).toEqual({ ...initialTimerState(), phase: 'shortBreak', completedPomodoros: 3, tags: ['t1'] });
    expect(data).not.toHaveProperty('completedPomodoros');
    expect(data).not.toHaveProperty('totalFocusTime');
    expect(data.notificationsEnabled).toBe(false); // untouched
  });

  it('keeps a running v1 timer running and marks orphaned records abandoned', async () => {
    const start = NOW - 10 * MIN;
    const sessions = [
      v1Record('done', NOW - 3 * 60 * MIN, 1500, { completed: true }),
      v1Record('stopped', NOW - 2 * 60 * MIN, 1500, { interrupted: true, endTime: new Date(NOW - 2 * 60 * MIN + 7 * MIN).toISOString() }),
      v1Record('orphan', NOW - 60 * MIN, 1500), // the old resume started a new record
      v1Record('open', start, 1500, { tags: ['t'] }),
    ];
    const { data, storage } = fakeStorage({
      sessions,
      timerState: { isRunning: true, isPaused: false, endTime: start + 25 * MIN, sessionType: 'work', completedPomodoros: 1, currentSessionId: 'open', selectedTags: ['t'] },
    });

    await runMigrations(storage, NOW);

    expect(data.timerState).toMatchObject({
      status: 'running',
      sessionId: 'open',
      startedAt: start,
      durationMs: 25 * MIN,
      endsAt: start + 25 * MIN,
      completedPomodoros: 1,
      timerMode: 'pomodoro',
    });
    const byId = Object.fromEntries((data.sessions as SessionRecord[]).map((s) => [s.id, s]));
    expect(byId.done).toMatchObject({ status: 'completed', focusSec: 1500, localDate: localDateKey(NOW - 3 * 60 * MIN) });
    expect(byId.stopped).toMatchObject({ status: 'interrupted', focusSec: 7 * 60 });
    expect(byId.orphan).toMatchObject({ status: 'abandoned', focusSec: 0, completed: false, interrupted: false });
    expect(byId.open.status).toBeUndefined(); // finished later by the engine, under the same id
    expect(data[SESSIONS_BACKUP_V1_KEY]).toEqual(sessions);
  });

  it('keeps what was left of a paused v1 timer, or drops it when nothing was left', async () => {
    const record = v1Record('p', NOW - 30 * MIN, 1500);
    const paused = { isRunning: false, isPaused: true, sessionType: 'work', completedPomodoros: 0, currentSessionId: 'p' };

    const alive = fakeStorage({ sessions: [record], timerState: { ...paused, endTime: NOW + 4 * MIN } });
    await runMigrations(alive.storage, NOW);
    expect(alive.data.timerState).toMatchObject({ status: 'paused', sessionId: 'p', remainingMs: 4 * MIN });
    expect((alive.data.sessions as SessionRecord[])[0].status).toBeUndefined();

    const drained = fakeStorage({ sessions: [record], timerState: { ...paused, endTime: NOW - 4 * MIN } });
    await runMigrations(drained.storage, NOW);
    expect(drained.data.timerState).toMatchObject({ status: 'idle', sessionId: null });
    expect((drained.data.sessions as SessionRecord[])[0].status).toBe('abandoned');
  });

  it('keeps a running timer even when its record is missing', async () => {
    const { data, storage } = fakeStorage({
      timerState: { isRunning: true, isPaused: false, endTime: NOW + 5 * MIN, sessionType: 'work', completedPomodoros: 0 },
    });
    await runMigrations(storage, NOW);
    expect(data.timerState).toMatchObject({ status: 'running', endsAt: NOW + 5 * MIN, startedAt: NOW, durationMs: 5 * MIN });
  });

  it('is a no-op once at v2, and safe to re-run after an interrupted migration', async () => {
    const { data, writes, storage } = fakeStorage({
      sessions: [v1Record('a', NOW - 60 * MIN, 1500, { completed: true })],
      timerState: { isRunning: false, isPaused: false, endTime: null, sessionType: 'work', completedPomodoros: 2 },
    });
    await runMigrations(storage, NOW);
    const afterFirst = structuredClone(data);
    const writeCount = writes.length;

    expect(await runMigrations(storage, NOW + MIN)).toBe(2);
    expect(writes.length).toBe(writeCount);

    // Stopped before schemaVersion was written: running again changes nothing.
    delete data.schemaVersion;
    await runMigrations(storage, NOW + 2 * MIN);
    expect(data).toEqual(afterFirst);
  });
});
