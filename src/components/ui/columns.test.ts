import { describe, expect, it } from "vitest";
import { isActionsColumn, layoutColumns, renderCell, type DataColumn } from "./columns";

type Row = { id: string; name: string; owner?: { email: string } };
const keys = (list: DataColumn<Row>[]) => list.map((c) => String(c.key ?? c.dataIndex));

describe("layoutColumns", () => {
  const columns: DataColumn<Row>[] = [
    { title: "Name", dataIndex: "name", priority: "main" },
    { title: "Owner", key: "owner" },
    { title: "Id", dataIndex: "id", priority: "detail" },
    { title: "", key: "menu" },
  ];

  it("puts every column in one place", () => {
    const layout = layoutColumns(columns);
    expect(keys(layout.main)).toEqual(["name"]);
    expect(keys(layout.secondary)).toEqual(["owner"]);
    expect(keys(layout.detail)).toEqual(["id"]);
    expect(keys(layout.actions)).toEqual(["menu"]);
  });

  it("shows a detail column the user turned on", () => {
    const layout = layoutColumns(columns, new Set(["id"]));
    expect(keys(layout.secondary)).toEqual(["owner", "id"]);
    expect(layout.detail).toEqual([]);
  });

  it("uses the first column as headline when none is marked", () => {
    const layout = layoutColumns<Row>([
      { title: "Actions", key: "actions" },
      { title: "Name", dataIndex: "name" },
      { title: "Id", dataIndex: "id" },
    ]);
    expect(keys(layout.main)).toEqual(["name"]);
    expect(keys(layout.secondary)).toEqual(["id"]);
  });

  it("copes with a table that only has actions", () => {
    expect(layoutColumns<Row>([{ key: "actions" }]).main).toEqual([]);
  });
});

it("treats an unnamed column as actions unless it has a priority", () => {
  expect(isActionsColumn<Row>({ key: "x" }, 0)).toBe(true);
  expect(isActionsColumn<Row>({ key: "x", priority: "main" }, 0)).toBe(false);
});

describe("renderCell", () => {
  const row: Row = { id: "1", name: "Ada", owner: { email: "a@b.c" } };
  it("reads plain and nested values", () => {
    expect(renderCell<Row>({ dataIndex: "name" }, row, 0)).toBe("Ada");
    expect(renderCell<Row>({ dataIndex: ["owner", "email"] }, row, 0)).toBe("a@b.c");
    expect(renderCell<Row>({ dataIndex: ["owner", "email"] }, { id: "2", name: "B" }, 0)).toBeUndefined();
  });
  it("passes value, row and index to render", () => {
    expect(renderCell<Row>({ dataIndex: "name", render: (v, r, i) => `${v}-${r.id}-${i}` }, row, 3)).toBe("Ada-1-3");
  });
});
