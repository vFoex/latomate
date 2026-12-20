// Storage schema migrations. Idempotent: safe to run on every service worker start.
//
// v1 (up to 0.6.x): timerState { isRunning, isPaused, endTime, sessionType,
//   completedPomodoros, currentSessionId?, selectedTags? }, plus top-level
//   completedPomodoros and totalFocusTime keys; session records without status.
// v2 (0.7.0): timerState is a TimerStateV2; records get status, localDate,
//   tzOffsetMin and focusSec. The v1 sessions are kept in sessions_backup_v1
//   for one version.

import type { SessionRecord, SessionType, TimerMode, TimerStateV2 } from '../types';
import { initialTimerState, normalizeTimerState } from './timerEngine';
import { localDateKey } from '../utils/dates';

export const SCHEMA_VERSION = 2;
export const SESSIONS_BACKUP_V1_KEY = 'sessions_backup_v1';

/** The part of chrome.storage.local that migrations use (an in-memory fake in tests). */
export interface MigrationStorage {
  get(keys: string[]): Promise<Record<string, unknown>>;
  set(items: Record<string, unknown>): Promise<void>;
  remove(keys: string[]): Promise<void>;
}

interface TimerStateV1 {
  isRunning?: unknown;
  isPaused?: unknown;
  endTime?: unknown;
  sessionType?: unknown;
  completedPomodoros?: unknown;
  currentSessionId?: unknown;
  selectedTags?: unknown;
}

const PHASES: readonly SessionType[] = ['work', 'shortBreak', 'longBreak'];
const isFiniteNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** The v2 timer state for a v1 one. A running v1 timer keeps running; a paused one keeps what was left. */
export function migrateTimerState(
  raw: unknown,
  topLevelCount: unknown,
  sessions: readonly SessionRecord[],
  now: number,
): TimerStateV2 {
  const old: TimerStateV1 = raw && typeof raw === 'object' ? (raw as TimerStateV1) : {};
  const count = isFiniteNumber(old.completedPomodoros)
    ? old.completedPomodoros
    : isFiniteNumber(topLevelCount)
      ? topLevelCount
      : 0;
  const idle: TimerStateV2 = {
    ...initialTimerState(),
    phase: PHASES.includes(old.sessionType as SessionType) ? (old.sessionType as SessionType) : 'work',
    tags: Array.isArray(old.selectedTags) ? old.selectedTags.filter((t): t is string => typeof t === 'string') : [],
    completedPomodoros: Math.max(0, Math.floor(count)),
  };

  if (!isFiniteNumber(old.endTime) || (old.isRunning !== true && old.isPaused !== true)) return idle;

  const id = typeof old.currentSessionId === 'string' ? old.currentSessionId : null;
  const record = id ? sessions.find((s) => s.id === id) : undefined;
  const recordStart = record ? Date.parse(record.startTime) : NaN;
  const session = {
    sessionId: id ?? `session_${now}_migrated`,
    timerMode: (record?.timerMode ?? null) as TimerMode | null,
    startedAt: Number.isNaN(recordStart) ? now : recordStart,
    durationMs: record && isFiniteNumber(record.duration) ? record.duration * 1000 : Math.max(0, old.endTime - now),
  };

  if (old.isRunning === true) {
    // Even if the end has passed, the first reconcile completes it at its scheduled end.
    return { ...idle, ...session, status: 'running', endsAt: old.endTime };
  }
  // v1 kept counting down while paused (F6), so what is left is endTime - now at best.
  const left = old.endTime - now;
  return left > 0 ? { ...idle, ...session, status: 'paused', remainingMs: left } : idle;
}

/**
 * The v2 record for a v1 one. A record that was never finished becomes
 * "abandoned", except the one the timer is still running, which the engine
 * completes later under the same id.
 */
export function migrateSession(record: SessionRecord, openSessionId: string | null): SessionRecord {
  if (record.status) return record;
  const status = record.completed ? 'completed' : record.interrupted ? 'interrupted' : 'abandoned';
  if (status === 'abandoned' && record.id === openSessionId) return record;

  const start = Date.parse(record.startTime);
  const end = Date.parse(record.endTime);
  const duration = isFiniteNumber(record.duration) ? Math.max(0, record.duration) : 0;
  let focusSec = 0;
  if (status === 'completed') focusSec = duration;
  else if (status === 'interrupted' && !Number.isNaN(start) && !Number.isNaN(end)) {
    focusSec = Math.min(duration, Math.max(0, Math.round((end - start) / 1000)));
  }

  const migrated: SessionRecord = { ...record, status, focusSec };
  if (!Number.isNaN(start)) {
    // Best effort: the time zone the session was recorded in is unknown, so use the current one.
    migrated.localDate = localDateKey(start);
    migrated.tzOffsetMin = new Date(start).getTimezoneOffset();
  }
  return migrated;
}

async function migrateV1ToV2(storage: MigrationStorage, now: number): Promise<void> {
  const data = await storage.get(['timerState', 'sessions', 'completedPomodoros', SESSIONS_BACKUP_V1_KEY]);
  const sessions = Array.isArray(data.sessions) ? (data.sessions as SessionRecord[]) : [];

  const timerState =
    normalizeTimerState(data.timerState) ?? migrateTimerState(data.timerState, data.completedPomodoros, sessions, now);
  const openId = timerState.status === 'idle' ? null : timerState.sessionId;
  const migrated = sessions.map((s) => migrateSession(s, openId));

  if (sessions.length > 0 && !Array.isArray(data[SESSIONS_BACKUP_V1_KEY])) {
    await storage.set({ [SESSIONS_BACKUP_V1_KEY]: sessions });
  }
  await storage.set({ sessions: migrated, timerState });
  await storage.remove(['completedPomodoros', 'totalFocusTime']);
}

/** Brings storage up to SCHEMA_VERSION. Returns the version it is at afterwards. */
export async function runMigrations(storage: MigrationStorage, now: number = Date.now()): Promise<number> {
  const { schemaVersion } = await storage.get(['schemaVersion']);
  const from = isFiniteNumber(schemaVersion) ? schemaVersion : 1;
  if (from >= SCHEMA_VERSION) return from;

  await migrateV1ToV2(storage, now);
  // Written last: if the worker stops halfway, the next start migrates again.
  await storage.set({ schemaVersion: SCHEMA_VERSION });
  return SCHEMA_VERSION;
}
