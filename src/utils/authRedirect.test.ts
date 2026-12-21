import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { afterAuthPath, rememberReturnPath, savedReturnPath } from "./authRedirect";

const guest = "0123456789abcdef0123456789abcdef";

describe("afterAuthPath", () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal("sessionStorage", {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => void store.set(key, value),
      removeItem: (key: string) => void store.delete(key),
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("opens Projects when nothing was asked for", () => {
    expect(afterAuthPath()).toBe("/projects");
    expect(afterAuthPath("/")).toBe("/projects");
    expect(afterAuthPath("/auth/login")).toBe("/projects");
  });

  it("returns to the page and its query after leaving the site to sign in", () => {
    rememberReturnPath("/projects/new?template=shop&handoff=abc");
    expect(afterAuthPath()).toBe("/projects/new?template=shop&handoff=abc");
    expect(afterAuthPath("/")).toBe("/projects/new?template=shop&handoff=abc");
  });

  it("prefers the page given now over the saved one", () => {
    rememberReturnPath("/projects/new");
    expect(afterAuthPath("/teams")).toBe("/teams");
  });

  it("forgets the saved page when sign-in is opened without one", () => {
    rememberReturnPath("/teams");
    rememberReturnPath(undefined);
    expect(savedReturnPath()).toBeUndefined();
  });

  it("never keeps another site or an auth page", () => {
    for (const path of ["//evil.example", "/\\evil.example", "https://evil.example", "/auth/login?x=1", "/login", "/"]) {
      rememberReturnPath(path);
      expect(savedReturnPath()).toBeUndefined();
    }
  });

  it("opens a guest's upload first", () => {
    sessionStorage.setItem("apito_guest_session", guest);
    rememberReturnPath("/teams");
    expect(afterAuthPath("/teams")).toBe(`/guest/claim?guest_session=${guest}`);
    sessionStorage.setItem("apito_guest_session", "not-a-session");
    expect(afterAuthPath()).toBe("/teams");
  });

  it("still works when storage is blocked", () => {
    vi.stubGlobal("sessionStorage", {
      getItem: () => { throw new Error("blocked"); },
      setItem: () => { throw new Error("blocked"); },
      removeItem: () => { throw new Error("blocked"); },
    });
    rememberReturnPath("/teams");
    expect(afterAuthPath()).toBe("/projects");
  });
});
