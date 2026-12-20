import { describe, expect, it } from 'vitest';
import { MAX_TAGS, parseCommand } from './messages';

describe('parseCommand', () => {
  it('accepts every well-formed command', () => {
    for (const type of ['timer/pause', 'timer/resume', 'timer/reset', 'timer/skip', 'timer/resetAll', 'timer/getState']) {
      expect(parseCommand({ type })).toEqual({ type });
    }
    expect(parseCommand({ type: 'timer/start', tags: ['a', 'b'] })).toEqual({ type: 'timer/start', tags: ['a', 'b'] });
    expect(parseCommand({ type: 'timer/setTags', tags: [] })).toEqual({ type: 'timer/setTags', tags: [] });
    expect(parseCommand({ type: 'sessions/delete', id: 'session_1' })).toEqual({ type: 'sessions/delete', id: 'session_1' });
  });

  it('drops extra fields and duplicate tags', () => {
    expect(parseCommand({ type: 'timer/pause', evil: true })).toEqual({ type: 'timer/pause' });
    expect(parseCommand({ type: 'timer/start', tags: ['a', 'a'] })).toEqual({ type: 'timer/start', tags: ['a'] });
  });

  it('rejects anything else', () => {
    const bad: unknown[] = [
      null,
      undefined,
      'timer/start',
      42,
      {},
      { type: 'timer/explode' },
      { action: 'startSession' }, // the v1 protocol
      { type: 'timer/start' },
      { type: 'timer/start', tags: 'a' },
      { type: 'timer/start', tags: [1] },
      { type: 'timer/start', tags: [''] },
      { type: 'timer/start', tags: ['x'.repeat(201)] },
      { type: 'timer/start', tags: Array.from({ length: MAX_TAGS + 1 }, (_, i) => `t${i}`) },
      { type: 'sessions/delete' },
      { type: 'sessions/delete', id: 7 },
    ];
    for (const message of bad) expect(parseCommand(message)).toBeNull();
  });
});
