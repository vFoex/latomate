// Browser detection utility for cross-browser compatibility
// Distinguishes between Chrome and Firefox to handle API differences

/**
 * Detect if running in Firefox
 */
export function isFirefox(): boolean {
  // Check if browser API exists (Firefox)
  return typeof (globalThis as any).browser !== 'undefined';
}

/**
 * Detect if running in Chrome
 */
export function isChrome(): boolean {
  return !isFirefox() && typeof chrome !== 'undefined';
}

/**
 * Get the appropriate extension API object
 * Returns `browser` for Firefox, `chrome` for Chrome
 */
export function getExtensionAPI(): typeof chrome {
  if (isFirefox()) {
    return (globalThis as any).browser as typeof chrome;
  }
  return chrome;
}

/**
 * Check if OAuth/Identity API is available
 * Returns false for Firefox (not supported), true for Chrome
 */
export function isOAuthAvailable(): boolean {
  return isChrome() && typeof chrome?.identity?.getAuthToken === 'function';
}

/**
 * Get browser name for display/logging
 */
export function getBrowserName(): 'firefox' | 'chrome' | 'unknown' {
  if (isFirefox()) return 'firefox';
  if (isChrome()) return 'chrome';
  return 'unknown';
}
