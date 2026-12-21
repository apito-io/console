import { describe, expect, it } from "vitest";
import {
  accessSummary,
  countAccess,
  mergeFunctionChoice,
  patchPermissions,
  permissionsForSave,
  seedPermissions,
} from "./apiPermissions";
import type { ApiPermissions } from "../types/roles";

const all = { read: "all", create: "all", update: "all", delete: "all" } as const;
const none = { read: "none", create: "none", update: "none", delete: "none" } as const;

describe("api permissions", () => {
  it("changing some models keeps the others", () => {
    const value: ApiPermissions = { order: { ...all }, product: { ...none } };
    const next = patchPermissions(value, ["product"], { read: "own" });
    expect(next.order).toEqual(all);
    expect(next.product).toEqual({ ...none, read: "own" });
    expect(value.product.read).toBe("none");
  });

  it("keeps every model when a project has more than one page of them", () => {
    const models = Array.from({ length: 80 }, (_, i) => `model_${i}`);
    const seeded = seedPermissions(models, { model_79: { ...all } });
    const next = patchPermissions(seeded, ["model_0"], { read: "all" });
    expect(Object.keys(permissionsForSave(next))).toHaveLength(80);
    expect(next.model_79).toEqual(all);
  });

  it("fills models from the wildcard and saves only the differences", () => {
    const existing: ApiPermissions = { "*": { ...all }, order: { ...none } };
    const seeded = seedPermissions(["order", "product"], existing);
    expect(seeded.product).toEqual(all);
    expect(permissionsForSave(seeded, existing)).toEqual({ "*": all, order: none });
  });

  it("describes access", () => {
    expect(accessSummary({ ...none })).toBe("No access");
    expect(accessSummary({ ...all })).toBe("Read and write");
    expect(accessSummary({ ...none, read: "own", create: "auth" })).toBe("Read, Create");
    expect(countAccess(["a", "b"], { a: { ...all }, b: { ...none, read: "all" } })).toEqual({
      total: 2,
      readable: 2,
      writable: 1,
    });
  });

  it("a search does not untick hidden functions, and picking one ends 'all'", () => {
    expect(mergeFunctionChoice(["send_sms", "report"], ["report"], [])).toEqual(["send_sms"]);
    expect(mergeFunctionChoice(["*"], ["report"], ["report"])).toEqual(["report"]);
  });
});
