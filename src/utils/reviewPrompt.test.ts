import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  EDGE_EXTENSION_ID,
  EDGE_STORE_URL,
  FIREFOX_STORE_URL,
  STORE_URL,
  readReviewState,
  recordAsk,
  reviewReason,
  reviewUrl,
  shareUrl,
  type ReviewInput,
} from './reviewPrompt';

const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date(2026, 11, 20, 12).getTime();
const fresh = readReviewState(undefined);

const input = (overrides: Partial<ReviewInput> = {}): ReviewInput => ({
  completedWork: 12,
  activeDays: 4,
  streak: 2,
  installedAt: NOW - 10 * DAY,
  now: NOW,
  state: fresh,
  ...overrides,
});

describe('reviewReason', () => {
  it('asks once the milestone is reached', () => {
    expect(reviewReason(input())).toBe('milestone');
  });

  it('waits for 10 sessions, 3 active days and 4 days since install', () => {
    expect(reviewReason(input({ completedWork: 9 }))).toBeNull();
    expect(reviewReason(input({ activeDays: 2 }))).toBeNull();
    expect(reviewReason(input({ installedAt: NOW - 3 * DAY }))).toBeNull();
    expect(reviewReason(input({ installedAt: null }))).toBeNull();
  });

  it('asks once at the first 7-day streak, even below 10 sessions', () => {
    expect(reviewReason(input({ completedWork: 7, activeDays: 7, streak: 7 }))).toBe('streak');
    const asked = recordAsk(fresh, NOW - 40 * DAY, 'streak');
    expect(reviewReason(input({ completedWork: 7, activeDays: 7, streak: 9, state: asked }))).toBeNull();
  });

  it('leaves 30 days between asks and stops after 2', () => {
    const once = recordAsk(fresh, NOW - 10 * DAY, 'milestone');
    expect(reviewReason(input({ state: once }))).toBeNull();
    expect(reviewReason(input({ state: once, now: NOW + 21 * DAY }))).toBe('milestone');
    const twice = recordAsk(once, NOW - 31 * DAY, 'milestone');
    expect(twice.asks).toBe(2);
    expect(reviewReason(input({ state: twice }))).toBeNull();
  });

  it('never asks again once dismissed', () => {
    expect(reviewReason(input({ state: { ...fresh, dismissed: true } }))).toBeNull();
  });
});

describe('readReviewState', () => {
  it('fills in missing or bad values', () => {
    expect(readReviewState({ asks: -1, lastAskedAt: 'x', dismissed: 'yes' })).toEqual({
      asks: 0,
      lastAskedAt: null,
      dismissed: false,
      streakAsked: false,
    });
  });
});

describe('shareUrl', () => {
  it('shares the website, in the sharer\'s language', () => {
    expect(shareUrl('en')).toBe('https://vfoex.github.io/latomate/');
    expect(shareUrl('fr')).toBe('https://vfoex.github.io/latomate/fr/');
  });
});

describe('reviewUrl', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const runningIn = (base: string, id: string) =>
    vi.stubGlobal('chrome', { runtime: { id, getURL: (path: string) => base + path } });

  it('sends copies from the Chrome Web Store to its reviews, in Chrome or in Edge', () => {
    runningIn('chrome-extension://cjfogkmednfbmgdgnpikdajnkmbpdegl/', 'cjfogkmednfbmgdgnpikdajnkmbpdegl');
    expect(reviewUrl()).toBe(`${STORE_URL}/reviews`);
  });

  it('sends copies from Microsoft Edge Add-ons to that store', () => {
    runningIn(`chrome-extension://${EDGE_EXTENSION_ID}/`, EDGE_EXTENSION_ID);
    expect(reviewUrl()).toBe(EDGE_STORE_URL);
  });

  it('sends Firefox users to addons.mozilla.org', () => {
    runningIn('moz-extension://0b6c7d2e-1111-2222-3333-444455556666/', 'latomate@vfoex.dev');
    expect(reviewUrl()).toBe(FIREFOX_STORE_URL);
  });

  it('falls back to the Chrome Web Store for an unpacked copy', () => {
    runningIn('chrome-extension://abcdefghijklmnopabcdefghijklmnop/', 'abcdefghijklmnopabcdefghijklmnop');
    expect(reviewUrl()).toBe(`${STORE_URL}/reviews`);
  });
});
