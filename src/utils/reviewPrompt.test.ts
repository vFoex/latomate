import { describe, expect, it } from 'vitest';
import { readReviewState, recordAsk, reviewReason, shareUrl, type ReviewInput } from './reviewPrompt';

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
