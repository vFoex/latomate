// A one-at-a-time queue for the service worker's storage updates.
//
// chrome.storage has no transactions: two handlers that each read, await and
// write can interleave, and the last write wins with stale data (the reset race,
// F10, and the double completion, F12). Every read-modify-write goes through
// withLock, so they run strictly one after another.

let tail: Promise<unknown> = Promise.resolve();

export function withLock<T>(task: () => Promise<T> | T): Promise<T> {
  const run = tail.then(() => task());
  // A failed task must not block the ones queued after it.
  tail = run.catch(() => undefined);
  return run;
}
