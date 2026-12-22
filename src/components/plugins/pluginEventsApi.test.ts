import { describe, expect, it } from "vitest";
import { matchEventPattern } from "./pluginEventsApi";

describe("matchEventPattern", () => {
  it("follows the engine's subscribe rules", () => {
    expect(matchEventPattern("*", "invoice.paid")).toBe(true);
    expect(matchEventPattern("invoice.*", "invoice.paid")).toBe(true);
    expect(matchEventPattern("invoice.*", "invoices.paid")).toBe(false);
    expect(matchEventPattern("invoice.paid", "invoice.paid")).toBe(true);
    expect(matchEventPattern("invoice.paid", "invoice.issued")).toBe(false);
    expect(matchEventPattern("", "invoice.paid")).toBe(false);
    expect(matchEventPattern("*", "")).toBe(false);
  });
});
