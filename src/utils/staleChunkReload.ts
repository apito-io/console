// After a release, a tab opened earlier still points at the old build's code
// files. Those files are gone, so opening a page whose code loads on demand
// fails. Vite reports that failure as a "vite:preloadError" event; we answer it
// by reloading once, which fetches the new build.
//
// A reload is skipped when one already happened in the last RELOAD_GAP_MS, so a
// file that is really broken shows its error instead of reloading forever.

export const STALE_CHUNK_RELOAD_KEY = "apito_chunk_reload_at";
export const RELOAD_GAP_MS = 30_000;

type ReloadStore = Pick<Storage, "getItem" | "setItem">;

/** Records the reload and returns true when a reload is allowed now. */
export function shouldReloadForStaleChunk(
  store: ReloadStore | null,
  now: number = Date.now(),
): boolean {
  if (!store) return false;
  try {
    const last = Number(store.getItem(STALE_CHUNK_RELOAD_KEY) || 0);
    if (Number.isFinite(last) && now - last < RELOAD_GAP_MS) return false;
    store.setItem(STALE_CHUNK_RELOAD_KEY, String(now));
    return true;
  } catch {
    return false;
  }
}

function sessionStore(): ReloadStore | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

/** Call once at startup, before the app renders. */
export function installStaleChunkReload(): void {
  if (typeof window === "undefined") return;
  window.addEventListener("vite:preloadError", (event) => {
    if (!shouldReloadForStaleChunk(sessionStore())) return;
    event.preventDefault();
    window.location.reload();
  });
}
