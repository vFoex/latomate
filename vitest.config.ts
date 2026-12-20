import { defineConfig } from 'vitest/config';

// Unit tests for the pure modules (dates, timer engine, migrations, messages).
// They run in Node: anything that needs chrome.* is passed in or mocked.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
