// Commands from the extension pages (popup, Statistics) to the service worker.
//
// The service worker owns the timer and the session history: pages never write
// them directly, they send one of these commands and wait for the reply.

import type { TimerStateV2 } from '../types';

export type Command =
  | { type: 'timer/start'; tags: string[] }
  | { type: 'timer/pause' }
  | { type: 'timer/resume' }
  | { type: 'timer/reset' }
  | { type: 'timer/skip' }
  | { type: 'timer/resetAll' }
  | { type: 'timer/setTags'; tags: string[] }
  /** Brings the timer up to date (completing a session that has ended) and returns it. */
  | { type: 'timer/getState' }
  | { type: 'sessions/delete'; id: string };

export type CommandResponse = { ok: true; state?: TimerStateV2 } | { ok: false; error: string };

export const MAX_TAGS = 50;
const MAX_ID_LENGTH = 200;

const NO_PAYLOAD = new Set(['timer/pause', 'timer/resume', 'timer/reset', 'timer/skip', 'timer/resetAll', 'timer/getState']);

const isId = (v: unknown): v is string => typeof v === 'string' && v.length > 0 && v.length <= MAX_ID_LENGTH;

function parseTags(v: unknown): string[] | null {
  if (!Array.isArray(v) || v.length > MAX_TAGS || !v.every(isId)) return null;
  return [...new Set(v as string[])];
}

/** The command in `message`, or null when it isn't a well-formed command. */
export function parseCommand(message: unknown): Command | null {
  if (!message || typeof message !== 'object') return null;
  const m = message as Record<string, unknown>;
  const type = m.type;
  if (typeof type !== 'string') return null;

  if (NO_PAYLOAD.has(type)) return { type } as Command;

  if (type === 'timer/start' || type === 'timer/setTags') {
    const tags = parseTags(m.tags);
    return tags ? { type, tags } : null;
  }

  if (type === 'sessions/delete') {
    return isId(m.id) ? { type, id: m.id } : null;
  }

  return null;
}

function isResponse(v: unknown): v is CommandResponse {
  if (!v || typeof v !== 'object') return false;
  const r = v as Record<string, unknown>;
  return r.ok === true || (r.ok === false && typeof r.error === 'string');
}

/**
 * Sends a command to the service worker. Never rejects: failures come back as
 * { ok: false, error }.
 */
export function sendCommand(command: Command): Promise<CommandResponse> {
  return new Promise((resolve) => {
    try {
      chrome.runtime.sendMessage(command, (response: unknown) => {
        const error = chrome.runtime.lastError;
        if (error) {
          resolve({ ok: false, error: error.message ?? 'The background script did not answer.' });
        } else if (isResponse(response)) {
          resolve(response);
        } else {
          resolve({ ok: false, error: 'Invalid response from the background script.' });
        }
      });
    } catch (error) {
      resolve({ ok: false, error: error instanceof Error ? error.message : String(error) });
    }
  });
}
