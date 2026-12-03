/**
 * Token storage.
 *
 * TWO TOKENS, TWO DIFFERENT PLACES, ON PURPOSE
 *
 * The access token lives in memory only. It is short-lived (30 minutes) and
 * sent on every request, so keeping it out of storage means a stolen
 * localStorage dump does not hand over a working session — and it dies with
 * the tab, which is the correct default.
 *
 * The refresh token has to survive a page reload, or the user is signed out
 * every time they open a link. It therefore goes to localStorage for now.
 *
 * MIGRATION PLANNED (decision made 2026-08-10)
 * localStorage is readable by any injected script, so this is the weaker of
 * the two options. Once the platform has its own domain, the refresh token
 * moves to an httpOnly cookie the backend sets, which JavaScript cannot
 * read at all.
 *
 * That is why storage sits behind RefreshTokenStore rather than being called
 * directly: the swap becomes one new implementation and one line in
 * `refreshStore`, with no change to the client or to any calling code.
 * The cutover must also remove the old localStorage key, or a token issued
 * before it stays there: still valid, still stealable, used for nothing.
 */

/** In memory only. Never written to disk. */
let accessToken: string | null = null;

export function getAccessToken(): string | null {
  return accessToken;
}

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

/** The seam the httpOnly migration swaps out. */
export interface RefreshTokenStore {
  get(): string | null;
  set(token: string | null): void;
  /**
   * True when the browser holds the refresh token itself and does not
   * expose it to JavaScript. The client uses this to decide whether to send
   * the token in the request body or rely on a cookie.
   */
  readonly isOpaque: boolean;
}

const LEGACY_STORAGE_KEY = "ona.refresh";
const SESSION_HINT_KEY = "ona.session";

/**
 * Cookie-backed refresh store (`httpOnly` cookie `ona_refresh` managed by the
 * backend). JavaScript never sees the refresh token; `localStorage` holds only
 * a non-secret boolean hint (`ona.session`) so anonymous visitors do not fire
 * unnecessary `/auth/refresh/` requests on boot, and cross-tab sign-out works.
 */
const cookieRefreshStore: RefreshTokenStore = {
  isOpaque: true,

  get() {
    return null;
  },

  set(token) {
    if (typeof window === "undefined") return;
    try {
      // Remove any pre-cutover refresh token left in localStorage.
      window.localStorage.removeItem(LEGACY_STORAGE_KEY);
      if (token === null) window.localStorage.removeItem(SESSION_HINT_KEY);
      else window.localStorage.setItem(SESSION_HINT_KEY, "1");
    } catch {
      // Storage can throw in private mode or when disabled entirely.
      // The session then lasts until the tab closes, which is degraded but working.
    }
  },
};

export const refreshStore: RefreshTokenStore = cookieRefreshStore;

export function getRefreshToken(): string | null {
  return refreshStore.get();
}

function setRefreshToken(token: string | null): void {
  refreshStore.set(token);
}

/** Sign-in / refresh: store access token in memory and mark session active. */
export function setTokens(tokens: { access: string; refresh?: string }): void {
  setAccessToken(tokens.access);
  setRefreshToken(tokens.refresh ?? "cookie");
}

/** Sign-out, or a refresh that failed. Wipes both. */
const CLEARED_LISTENERS = new Set<() => void>();

/**
 * Called when the session ends for any reason — sign-out, a rejected
 * refresh, or another tab signing out. The auth store subscribes, so the UI
 * stops looking signed in the moment the tokens are gone (before, a dead
 * session left the portal rendered with only an error banner).
 */
export function onTokensCleared(fn: () => void): () => void {
  CLEARED_LISTENERS.add(fn);
  return () => CLEARED_LISTENERS.delete(fn);
}

export function clearTokens(): void {
  setAccessToken(null);
  setRefreshToken(null);
  for (const fn of CLEARED_LISTENERS) fn();
}

// Another tab signed out (or its refresh was rejected and it cleared the
// session hint): end this tab's session too, rather than letting it fail on its
// next request. Also remove any legacy refresh token from pre-cutover sessions.
if (typeof window !== "undefined") {
  try {
    window.localStorage.removeItem(LEGACY_STORAGE_KEY);
  } catch {
    // Ignore storage errors in restricted contexts.
  }
  window.addEventListener("storage", (event) => {
    if (event.key === SESSION_HINT_KEY && event.newValue === null) {
      setAccessToken(null);
      for (const fn of CLEARED_LISTENERS) fn();
    }
  });
}

/**
 * True when a session might be resumable.
 *
 * The access token is gone after a reload, so its absence says nothing. When
 * `isOpaque` is true, the non-secret `ona.session` hint indicates an httpOnly
 * refresh cookie is expected to exist.
 */
export function hasResumableSession(): boolean {
  if (!refreshStore.isOpaque) return getRefreshToken() !== null;
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(SESSION_HINT_KEY) === "1";
  } catch {
    return false;
  }
}
