// Storage utilities for LaTomate sessions
// Uses Chrome Storage API for local-first approach

import { SessionRecord } from '../types';

const SESSIONS_STORAGE_KEY = 'sessions';

/** Sessions older than this are pruned: a full year of heatmap history plus margin. */
export const RETENTION_DAYS = 400;

/**
 * Safety cap on top of the age limit, so the stored array stays well under the
 * 10 MB chrome.storage.local quota (a record is roughly 300 bytes of JSON).
 */
export const MAX_SESSIONS = 20000;

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Drops sessions older than RETENTION_DAYS, then keeps the most recent
 * MAX_SESSIONS if still over the cap. Records whose startTime can't be parsed
 * are kept by the age rule rather than silently deleted.
 */
export function pruneSessions(sessions: SessionRecord[], now: number = Date.now()): SessionRecord[] {
  const cutoff = now - RETENTION_DAYS * DAY_MS;
  const recent = sessions.filter((s) => {
    const started = Date.parse(s.startTime);
    return Number.isNaN(started) || started >= cutoff;
  });

  if (recent.length <= MAX_SESSIONS) {
    return recent;
  }

  const startedAt = (s: SessionRecord) => Date.parse(s.startTime) || 0;
  return [...recent].sort((a, b) => startedAt(b) - startedAt(a)).slice(0, MAX_SESSIONS);
}

/**
 * Generate a unique ID for a session
 */
export function generateSessionId(): string {
  return `session_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
}

/**
 * Save a new session or update an existing one
 */
export async function saveSession(session: SessionRecord): Promise<void> {
  let sessions = await getSessions();
  
  // Check if session already exists (update case)
  const existingIndex = sessions.findIndex(s => s.id === session.id);
  
  if (existingIndex >= 0) {
    // Update existing session
    sessions[existingIndex] = session;
  } else {
    // Add new session, then prune by age (and the safety cap)
    sessions.push(session);
    sessions = pruneSessions(sessions);
  }
  
  // Save to storage
  await chrome.storage.local.set({ [SESSIONS_STORAGE_KEY]: sessions });
  console.log('💾 Session saved:', session.id);
}

/**
 * Get all sessions, optionally filtered
 */
export async function getSessions(filters?: {
  type?: 'work' | 'shortBreak' | 'longBreak';
  timerMode?: 'pomodoro' | 'intensive' | '52-17' | 'custom';
  completed?: boolean;
  startDate?: Date;
  endDate?: Date;
}): Promise<SessionRecord[]> {
  const result = await chrome.storage.local.get([SESSIONS_STORAGE_KEY]);
  let sessions: SessionRecord[] = result[SESSIONS_STORAGE_KEY] || [];
  
  // Apply filters if provided
  if (filters) {
    if (filters.type !== undefined) {
      sessions = sessions.filter(s => s.type === filters.type);
    }
    
    if (filters.timerMode !== undefined) {
      sessions = sessions.filter(s => s.timerMode === filters.timerMode);
    }
    
    if (filters.completed !== undefined) {
      sessions = sessions.filter(s => s.completed === filters.completed);
    }
    
    if (filters.startDate) {
      sessions = sessions.filter(s => new Date(s.startTime) >= filters.startDate!);
    }
    
    if (filters.endDate) {
      sessions = sessions.filter(s => new Date(s.startTime) <= filters.endDate!);
    }
  }
  
  // Sort by startTime descending (most recent first)
  sessions.sort((a, b) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime());
  
  console.log('💾 [Storage] getSessions() returning:', {
    totalSessions: sessions.length,
    sessionsWithTags: sessions.filter(s => s.tags && s.tags.length > 0).length,
    sampleSessions: sessions.slice(0, 3).map(s => ({ id: s.id, type: s.type, tags: s.tags, tagCount: s.tags?.length || 0 }))
  });
  
  return sessions;
}

/**
 * Get a single session by ID
 */
export async function getSession(id: string): Promise<SessionRecord | null> {
  const sessions = await getSessions();
  return sessions.find(s => s.id === id) || null;
}

/**
 * Update a session
 */
export async function updateSession(id: string, updates: Partial<SessionRecord>): Promise<void> {
  const session = await getSession(id);
  
  if (!session) {
    console.warn('⚠️ Session not found for update:', id);
    return;
  }
  
  const updatedSession = { ...session, ...updates };
  await saveSession(updatedSession);
}

/**
 * Delete a session
 */
export async function deleteSession(id: string): Promise<void> {
  const sessions = await getSessions();
  const filteredSessions = sessions.filter(s => s.id !== id);
  
  await chrome.storage.local.set({ [SESSIONS_STORAGE_KEY]: filteredSessions });
  console.log('🗑️ Session deleted:', id);
}
