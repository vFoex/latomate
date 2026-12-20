// Background service worker for LaTomate.
//
// It owns the timer and the session history. Pages send commands (see
// shared/messages.ts); every change goes through dispatch(), which runs the pure
// timer engine under a lock and then carries out its effects.
//
// Timing uses chrome.alarms, which survive the worker going to sleep and wake it
// up again: 'lt:end' fires at the end of the session and 'lt:tick' every 30 s for
// the badge. Alarms can't fire sooner than 30 s, so the last 30 s use a setTimeout.
// Nothing runs while the timer is idle, so the worker can sleep.

import { normalizeTimerState, initialTimerState, reduce, remainingMs, COMPLETE_EARLY_MS } from './timerEngine';
import type { TimerCommand, TimerEffect } from './timerEngine';
import { withLock } from './lock';
import { runMigrations } from './migrations';
import { parseCommand, type Command, type CommandResponse } from '../shared/messages';
import { getActiveTimerDurations, getStoredTimerMode } from '../utils/timerModes';
import { deleteSession, generateSessionId, saveSession } from '../utils/storage';
import { getStoredLanguage, getTranslation } from '../utils/i18n';
import type { SessionType, TimerStateV2 } from '../types';

const END_ALARM = 'lt:end';
const TICK_ALARM = 'lt:tick';
const TICK_MINUTES = 0.5;
const SHORT_TIMER_MS = 30_000;

const IS_FIREFOX = chrome.runtime.getURL('').startsWith('moz-extension:');

const BADGE_COLORS: Record<SessionType | 'paused', string> = {
  work: '#e74c3c',
  shortBreak: '#3498db',
  longBreak: '#3498db',
  paused: '#7f8c8d',
};

const storage = chrome.storage.local;

// Migrate the stored data before anything else. Every dispatch is queued behind it.
const migrated = withLock(() => runMigrations(storage)).catch((error) => {
  console.error('LaTomate: storage migration failed', error);
});

async function readState(): Promise<TimerStateV2> {
  const { timerState } = await storage.get('timerState');
  return normalizeTimerState(timerState) ?? initialTimerState();
}

/** Runs a timer command: reduce, save, then alarms, notifications and badge. */
function dispatch(command: TimerCommand): Promise<TimerStateV2> {
  return withLock(async () => {
    const [state, durations, timerMode] = await Promise.all([readState(), getActiveTimerDurations(), getStoredTimerMode()]);
    const result = reduce(state, command, { now: Date.now(), durations, timerMode, newSessionId: generateSessionId });

    // History first, then the timer. If the worker stops in between, the timer
    // still says "running" and the next reconcile saves the same record again:
    // same id, so it replaces it instead of adding a duplicate.
    for (const effect of result.effects) {
      if (effect.type === 'saveSession') await saveSession(effect.session);
    }
    if (result.state !== state) {
      await storage.set({ timerState: result.state });
    }
    for (const effect of result.effects) {
      await applyEffect(effect);
    }
    await updateBadge(result.state);
    return result.state;
  });
}

// --- Effects -----------------------------------------------------------------

let shortTimer: ReturnType<typeof setTimeout> | undefined;

/** For the last 30 s, where an alarm would fire too late. */
function armShortTimer(endsAt: number) {
  clearTimeout(shortTimer);
  shortTimer = undefined;
  const left = endsAt - Date.now();
  if (left <= SHORT_TIMER_MS) {
    shortTimer = setTimeout(() => void dispatch({ type: 'complete' }), Math.max(0, left));
  }
}

async function applyEffect(effect: TimerEffect) {
  switch (effect.type) {
    case 'saveSession':
      return; // done before the state was written
    case 'schedule':
      await chrome.alarms.create(END_ALARM, { when: effect.endsAt });
      await chrome.alarms.create(TICK_ALARM, { periodInMinutes: TICK_MINUTES });
      armShortTimer(effect.endsAt);
      return;
    case 'unschedule':
      clearTimeout(shortTimer);
      shortTimer = undefined;
      await chrome.alarms.clear(END_ALARM);
      await chrome.alarms.clear(TICK_ALARM);
      return;
    case 'notify':
      await notify(effect.phase, effect.endedAt, effect.late);
      return;
  }
}

async function notify(phase: SessionType, endedAt: number, late: boolean) {
  const { notificationsEnabled } = await storage.get('notificationsEnabled');
  if (notificationsEnabled === false) return;

  const language = await getStoredLanguage();
  const t = (key: string) => getTranslation(key, language);
  const isWork = phase === 'work';
  const time = new Date(endedAt).toLocaleTimeString(language, { hour: '2-digit', minute: '2-digit' });

  const options: chrome.notifications.NotificationOptions<true> = {
    type: 'basic',
    iconUrl: chrome.runtime.getURL('icons/icon128.png'),
    title: late ? t('notification.away.title') : t(isWork ? 'notification.work.title' : 'notification.break.title'),
    message: late
      ? t(isWork ? 'notification.away.work' : 'notification.away.break').replace('{time}', time)
      : t(isWork ? 'notification.work.message' : 'notification.break.message'),
    priority: late ? 0 : 2,
  };
  // Firefox rejects options it doesn't know.
  if (!IS_FIREFOX && late) options.silent = true;

  try {
    await chrome.notifications.create(`latomate-${phase}-${endedAt}`, options);
  } catch (error) {
    console.error('LaTomate: notification failed', error);
  }
}

async function updateBadge(state: TimerStateV2) {
  if (state.status === 'idle') {
    await chrome.action.setBadgeText({ text: '' });
    return;
  }
  // Minutes only: '25m' ... '1m', then '<1m'. The 30 s tick keeps it close enough.
  const minutes = Math.floor(remainingMs(state, Date.now()) / 60_000);
  await chrome.action.setBadgeText({ text: minutes >= 1 ? `${minutes}m` : '<1m' });
  await chrome.action.setBadgeBackgroundColor({ color: BADGE_COLORS[state.status === 'paused' ? 'paused' : state.phase] });
}

async function onTick() {
  const state = await readState();
  if (state.status === 'running' && state.endsAt !== null) {
    if (Date.now() >= state.endsAt - COMPLETE_EARLY_MS) {
      await dispatch({ type: 'complete' });
      return;
    }
    armShortTimer(state.endsAt);
  } else {
    await chrome.alarms.clear(TICK_ALARM);
  }
  await updateBadge(state);
}

// --- Commands from the pages -------------------------------------------------

async function handleCommand(command: Command): Promise<CommandResponse> {
  switch (command.type) {
    case 'timer/start':
      return { ok: true, state: await dispatch({ type: 'start', tags: command.tags }) };
    case 'timer/pause':
      return { ok: true, state: await dispatch({ type: 'pause' }) };
    case 'timer/resume':
      return { ok: true, state: await dispatch({ type: 'resume' }) };
    case 'timer/reset':
      return { ok: true, state: await dispatch({ type: 'reset' }) };
    case 'timer/skip':
      return { ok: true, state: await dispatch({ type: 'skip' }) };
    case 'timer/resetAll':
      return { ok: true, state: await dispatch({ type: 'resetAll' }) };
    case 'timer/setTags':
      return { ok: true, state: await dispatch({ type: 'setTags', tags: command.tags }) };
    case 'timer/getState':
      return { ok: true, state: await dispatch({ type: 'reconcile' }) };
    case 'sessions/delete':
      await withLock(() => deleteSession(command.id));
      return { ok: true };
  }
}

// --- Listeners (registered synchronously, so events wake the worker) ----------

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  // Only this extension's own pages; nothing else can reach it today, but check anyway.
  if (sender.id !== chrome.runtime.id) return false;
  const command = parseCommand(message);
  if (!command) return false;

  handleCommand(command).then(sendResponse, (error: unknown) => {
    console.error('LaTomate: command failed', command.type, error);
    sendResponse({ ok: false, error: error instanceof Error ? error.message : String(error) });
  });
  return true; // answered asynchronously
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === END_ALARM) void dispatch({ type: 'complete' });
  else if (alarm.name === TICK_ALARM) void onTick();
});

chrome.runtime.onInstalled.addListener(() => {
  void (async () => {
    await migrated;
    // Fill in missing defaults only, whatever the reason. Updates must never reset
    // the user's data, and Chrome can report 'install' for an extension whose data
    // is still there (an unpacked extension loaded again with a new version).
    // This also backfills installedAt for users who installed before it existed.
    const existing = await storage.get(['notificationsEnabled', 'installedAt']);
    const defaults: Record<string, unknown> = {};
    if (typeof existing.notificationsEnabled !== 'boolean') defaults.notificationsEnabled = true;
    if (typeof existing.installedAt !== 'number') defaults.installedAt = Date.now();
    if (Object.keys(defaults).length > 0) await storage.set(defaults);
    await dispatch({ type: 'reconcile' });
  })();
});

chrome.runtime.onStartup.addListener(() => {
  void dispatch({ type: 'reconcile' });
});

chrome.notifications.onClicked.addListener((notificationId) => {
  void chrome.notifications.clear(notificationId);
  // Only allowed in response to a user action in some browsers; the click
  // brings the browser to the front either way.
  chrome.action.openPopup?.().catch(() => undefined);
});

// Every time the worker starts (browser start, wake-up for an alarm or a
// message): finish a session that ended while it slept, and recreate missing alarms.
void dispatch({ type: 'reconcile' });

export {};
