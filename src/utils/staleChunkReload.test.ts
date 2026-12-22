import { describe, expect, it } from "vitest";
import {
  RELOAD_GAP_MS,
  STALE_CHUNK_RELOAD_KEY,
  shouldReloadForStaleChunk,
} from "./staleChunkReload";

function memoryStore(initial: Record<string, string> = {}) {
  const data = { ...initial };
  return {
    data,
    getItem: (k: string) => (k in data ? data[k] : null),
    setItem: (k: string, v: string) => {
      data[k] = v;
    },
  };
}

describe("shouldReloadForStaleChunk", () => {
  it("allows the first reload and records it", () => {
    const store = memoryStore();
    expect(shouldReloadForStaleChunk(store, 1_000_000)).toBe(true);
    expect(store.data[STALE_CHUNK_RELOAD_KEY]).toBe("1000000");
  });

  it("refuses a second reload inside the gap", () => {
    const store = memoryStore({ [STALE_CHUNK_RELOAD_KEY]: "1000000" });
    expect(shouldReloadForStaleChunk(store, 1_000_000 + RELOAD_GAP_MS - 1)).toBe(false);
    expect(store.data[STALE_CHUNK_RELOAD_KEY]).toBe("1000000");
  });

  it("allows a reload again after the gap (a later release)", () => {
    const store = memoryStore({ [STALE_CHUNK_RELOAD_KEY]: "1000000" });
    expect(shouldReloadForStaleChunk(store, 1_000_000 + RELOAD_GAP_MS)).toBe(true);
  });

  it("treats a junk value as no earlier reload", () => {
    const store = memoryStore({ [STALE_CHUNK_RELOAD_KEY]: "junk" });
    expect(shouldReloadForStaleChunk(store, 5)).toBe(true);
  });

  it("does not reload without storage, so it can never loop", () => {
    expect(shouldReloadForStaleChunk(null)).toBe(false);
    const throwing = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {},
    };
    expect(shouldReloadForStaleChunk(throwing)).toBe(false);
  });
});
