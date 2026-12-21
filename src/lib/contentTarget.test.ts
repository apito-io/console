import { describe, expect, it } from "vitest";
import { isTargetOf } from "./contentTarget";

describe("isTargetOf", () => {
  it("accepts the selected model when the address names it, in any case", () => {
    expect(isTargetOf("Loan", "loan")).toBe(true);
  });
  it("rejects a selection left over from another model", () => {
    expect(isTargetOf("app_release_policy", "loan")).toBe(false);
  });
  it("uses the selection when the address names no model", () => {
    expect(isTargetOf("loan", undefined)).toBe(true);
    expect(isTargetOf("", "loan")).toBe(false);
  });
});
