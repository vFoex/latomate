// The in-app review prompt (plan §4.4) and the "Share LaTomate" link.
//
// Everyone who qualifies sees the same plain prompt; it never asks "do you like
// it?" first (no review gating). It is shown in the idle popup right after a
// completed work session, at most twice in total, and never while a timer runs.
// Its state stays in local storage; nothing is sent anywhere.

import type { SessionRecord } from '../types';
import { computeStreak } from './streak';
import { sessionDayKey } from './dates';

export const STORE_URL = 'https://chromewebstore.google.com/detail/latomate/cjfogkmednfbmgdgnpikdajnkmbpdegl';
/** Listing address on addons.mozilla.org: set the add-on URL to "latomate" when submitting. */
export const FIREFOX_STORE_URL = 'https://addons.mozilla.org/firefox/addon/latomate/';
/** The ID that Microsoft Edge Add-ons gave LaTomate: only copies installed from that store have it. */
export const EDGE_EXTENSION_ID = 'lleflgifdegdblmdfieckomhhgckmpco';
export const EDGE_STORE_URL = `https://microsoftedge.microsoft.com/addons/detail/latomate-%E2%80%93-minuteur-pomod/${EDGE_EXTENSION_ID}`;

export const isFirefox = () => chrome.runtime.getURL('').startsWith('moz-extension:');
export const isEdgeStoreCopy = () => chrome.runtime.id === EDGE_EXTENSION_ID;

/**
 * Where to leave a review: the store this copy was installed from. A copy installed
 * in Edge from the Chrome Web Store keeps that store's ID, so it goes there.
 */
export function reviewUrl(): string {
  if (isFirefox()) return FIREFOX_STORE_URL;
  if (isEdgeStoreCopy()) return EDGE_STORE_URL;
  return `${STORE_URL}/reviews`;
}

const DAY_MS = 24 * 60 * 60 * 1000;
export const MAX_ASKS = 2;
export const MIN_COMPLETED_WORK = 10;
export const MIN_ACTIVE_DAYS = 3;
export const MIN_DAYS_SINCE_INSTALL = 4;
export const DAYS_BETWEEN_ASKS = 30;
export const STREAK_TRIGGER = 7;

export interface ReviewPromptState {
  asks: number;
  lastAskedAt: number | null;
  /** Set by "Leave a review" and "Don't ask again". */
  dismissed: boolean;
  /** The one-time ask at the first 7-day streak has happened. */
  streakAsked: boolean;
}

export type ReviewReason = 'milestone' | 'streak';

export function readReviewState(raw: unknown): ReviewPromptState {
  const r = raw && typeof raw === 'object' ? (raw as Partial<ReviewPromptState>) : {};
  return {
    asks: typeof r.asks === 'number' && r.asks >= 0 ? r.asks : 0,
    lastAskedAt: typeof r.lastAskedAt === 'number' ? r.lastAskedAt : null,
    dismissed: r.dismissed === true,
    streakAsked: r.streakAsked === true,
  };
}

export interface ReviewInput {
  completedWork: number;
  activeDays: number;
  streak: number;
  installedAt: number | null;
  now: number;
  state: ReviewPromptState;
}

/** Why the prompt should show now, or null when it shouldn't. */
export function reviewReason({ completedWork, activeDays, streak, installedAt, now, state }: ReviewInput): ReviewReason | null {
  if (state.dismissed || state.asks >= MAX_ASKS) return null;
  if (state.lastAskedAt !== null && now - state.lastAskedAt < DAYS_BETWEEN_ASKS * DAY_MS) return null;
  if (installedAt === null || now - installedAt < MIN_DAYS_SINCE_INSTALL * DAY_MS) return null;
  if (streak >= STREAK_TRIGGER && !state.streakAsked) return 'streak';
  if (completedWork >= MIN_COMPLETED_WORK && activeDays >= MIN_ACTIVE_DAYS) return 'milestone';
  return null;
}

export function recordAsk(state: ReviewPromptState, now: number, reason: ReviewReason): ReviewPromptState {
  return {
    ...state,
    asks: state.asks + 1,
    lastAskedAt: now,
    streakAsked: state.streakAsked || reason === 'streak',
  };
}

/**
 * Decides whether to ask now. When it does, the ask is counted right away (so
 * closing the popup without answering still counts) and the number of
 * completed work sessions is returned for the message.
 */
export async function checkReviewPrompt(now: number = Date.now()): Promise<number | null> {
  const data = await chrome.storage.local.get(['reviewPrompt', 'installedAt', 'sessions']);
  const state = readReviewState(data.reviewPrompt);
  const sessions: SessionRecord[] = Array.isArray(data.sessions) ? data.sessions : [];
  const work = sessions.filter((s) => s.completed && s.type === 'work');

  const reason = reviewReason({
    completedWork: work.length,
    activeDays: new Set(work.map(sessionDayKey)).size,
    streak: computeStreak(sessions, new Date(now)).current,
    installedAt: typeof data.installedAt === 'number' ? data.installedAt : null,
    now,
    state,
  });
  if (!reason) return null;

  await chrome.storage.local.set({ reviewPrompt: recordAsk(state, now, reason) });
  return work.length;
}

export type ReviewAnswer = 'review' | 'later' | 'never';

export async function answerReviewPrompt(answer: ReviewAnswer): Promise<void> {
  if (answer === 'review') {
    // Opening a tab needs no "tabs" permission.
    await chrome.tabs.create({ url: reviewUrl() });
  }
  if (answer === 'later') return;
  const { reviewPrompt } = await chrome.storage.local.get('reviewPrompt');
  await chrome.storage.local.set({ reviewPrompt: { ...readReviewState(reviewPrompt), dismissed: true } });
}

/**
 * The link to share: the website, not a store page. The person receiving it may use
 * another browser, and the website lists every store LaTomate is in.
 */
export const WEBSITE_URL = 'https://vfoex.github.io/latomate/';

export function shareUrl(language: string): string {
  return language === 'fr' ? `${WEBSITE_URL}fr/` : WEBSITE_URL;
}
