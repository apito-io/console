import { describe, expect, it } from "vitest";
import { formatBytes, formatDate, formatDateTime, shortId, EMPTY_VALUE, formatRelative } from "./format";

describe("formatBytes", () => {
  it("picks the unit and keeps numbers short", () => {
    expect(formatBytes(0)).toBe("0 B");
    expect(formatBytes(1023)).toBe("1023 B");
    expect(formatBytes(1536)).toBe("1.5 KB");
    expect(formatBytes(99 * 1024 ** 3)).toBe("99 GB");
    expect(formatBytes(150 * 1024 ** 2)).toBe("150 MB");
    expect(formatBytes(3 * 1024 ** 5)).toBe("3072 TB");
  });
  it("handles missing values", () => {
    expect(formatBytes(null)).toBe("—");
    expect(formatBytes(-1)).toBe("—");
    expect(formatBytes(undefined, "0 B")).toBe("0 B");
  });
});

describe("dates", () => {
  const iso = "2026-12-21T20:05:00Z";
  it("uses the given time zone", () => {
    expect(formatDateTime(iso, "UTC")).toBe("21 Dec 2026, 20:05");
    expect(formatDateTime(iso, "Asia/Dhaka")).toBe("22 Dec 2026, 02:05");
    expect(formatDate(iso, "UTC")).toBe("21 Dec 2026");
  });
  it("never prints Invalid Date", () => {
    expect(formatDateTime("")).toBe("—");
    expect(formatDate(null)).toBe("—");
    expect(formatDateTime("soon")).toBe("soon");
  });
});

it("shortId keeps both ends", () => {
  expect(shortId("01J8ZKABCDEFGH9QXT")).toBe("01J8ZK…9QXT");
  expect(shortId("short-id")).toBe("short-id");
});

describe("formatRelative", () => {
  it("says how long ago, or the empty text", () => {
    expect(formatRelative(new Date(Date.now() - 3 * 86_400_000).toISOString())).toBe("3 days ago");
    expect(formatRelative(undefined, "Never")).toBe("Never");
    expect(formatRelative("not a date")).toBe(EMPTY_VALUE);
  });
});
