import { describe, expect, it } from 'vitest';
import { withLock } from './lock';

const tick = () => new Promise((resolve) => setTimeout(resolve, 1));

describe('withLock', () => {
  it('serialises read-modify-write so no update is lost', async () => {
    const store = { value: 0 };
    const increment = async () => {
      const read = store.value;
      await tick(); // another handler would run here without the lock
      store.value = read + 1;
    };

    await Promise.all(Array.from({ length: 20 }, () => increment()));
    expect(store.value).toBeLessThan(20); // the race, without the lock

    store.value = 0;
    await Promise.all(Array.from({ length: 20 }, () => withLock(increment)));
    expect(store.value).toBe(20);
  });

  it('runs tasks in order and returns their results', async () => {
    const order: number[] = [];
    const results = await Promise.all(
      [3, 1, 2].map((n) =>
        withLock(async () => {
          await new Promise((resolve) => setTimeout(resolve, n));
          order.push(n);
          return n * 10;
        }),
      ),
    );
    expect(order).toEqual([3, 1, 2]);
    expect(results).toEqual([30, 10, 20]);
  });

  it('keeps going after a task fails', async () => {
    const failed = withLock(async () => {
      throw new Error('boom');
    });
    const next = withLock(async () => 'ok');
    await expect(failed).rejects.toThrow('boom');
    await expect(next).resolves.toBe('ok');
  });
});
