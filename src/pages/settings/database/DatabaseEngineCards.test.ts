import { describe, expect, it } from "vitest";
import { joinOr } from "../../../lib/format";
import { orderedConnections } from "./DatabaseEngineCards";

describe("joinOr", () => {
  it("joins one, two and three names", () => {
    expect(joinOr([])).toBe("");
    expect(joinOr(["PostgreSQL"])).toBe("PostgreSQL");
    expect(joinOr(["PostgreSQL", "MongoDB"])).toBe("PostgreSQL or MongoDB");
    expect(joinOr(["PostgreSQL", "MySQL", "MongoDB"])).toBe("PostgreSQL, MySQL or MongoDB");
  });
});

describe("orderedConnections", () => {
  it("fills missing engines as not connected, SQLite first", () => {
    const rows = orderedConnections([
      { engine: "mongodb", label: "MongoDB", connected: false, disconnected: true, source: "saved" },
    ]);
    expect(rows.map((r) => r.engine)).toEqual(["sqlite", "postgresql", "mysql", "mongodb"]);
    expect(rows[0].connected).toBe(true);
    expect(rows[3].disconnected).toBe(true);
  });
});
