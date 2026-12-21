import { spaUrl } from "./url";

const RETURN_KEY = "apito_return_to";
const GUEST_KEY = "apito_guest_session";

function read(key: string): string {
  try {
    return sessionStorage.getItem(key) || "";
  } catch {
    return "";
  }
}

/** A page inside this app that is worth returning to after sign-in. */
function isReturnPath(path?: string): path is string {
  if (!path || !/^\/[^/\\]/.test(path)) return false;
  const pathname = path.split(/[?#]/)[0];
  return pathname !== "/login" && !pathname.startsWith("/auth/");
}

/**
 * Keeps the page the visitor wanted while they sign in. Google and GitHub leave
 * the site, so router state alone is lost. No page clears an older one.
 */
export function rememberReturnPath(path?: string): void {
  try {
    if (isReturnPath(path)) sessionStorage.setItem(RETURN_KEY, path);
    else sessionStorage.removeItem(RETURN_KEY);
  } catch {
    /* storage is off: sign-in still works and opens Projects */
  }
}

export function savedReturnPath(): string | undefined {
  const path = read(RETURN_KEY);
  return isReturnPath(path) ? path : undefined;
}

/** Where to go once signed in: a guest's upload, the page they asked for, or Projects. */
export function afterAuthPath(pathname?: string): string {
  const guest = read(GUEST_KEY);
  if (/^[a-f0-9]{32}$/.test(guest)) return `/guest/claim?guest_session=${guest}`;
  if (isReturnPath(pathname)) return pathname;
  return savedReturnPath() ?? "/projects";
}

/** Full-page redirect after session cookies are set (login, verify, OAuth). */
export function redirectAfterAuth(pathname?: string): void {
  window.location.href = spaUrl(afterAuthPath(pathname));
}
