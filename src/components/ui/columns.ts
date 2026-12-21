import type { TableColumnType } from "antd";

/**
 * Where a column shows.
 * - `main`: always visible; on a phone it is the card's headline
 * - `secondary`: a column on desktop, a labelled line on the phone card
 * - `detail`: only in the row's details, unless the user turns it on
 */
export type ColumnPriority = "main" | "secondary" | "detail";

export type DataColumn<T> = TableColumnType<T> & { priority?: ColumnPriority };

export function columnKey<T>(column: DataColumn<T>, index: number): string {
  if (column.key != null) return String(column.key);
  if (Array.isArray(column.dataIndex)) return column.dataIndex.join(".");
  if (column.dataIndex != null) return String(column.dataIndex);
  return `column-${index}`;
}

/** Row buttons: a column called "actions", or one without a heading. */
export function isActionsColumn<T>(column: DataColumn<T>, index: number): boolean {
  return (
    /^(actions?|operations?|menu)$/i.test(columnKey(column, index)) ||
    (!column.title && !column.priority)
  );
}

export interface ColumnLayout<T> {
  main: DataColumn<T>[];
  secondary: DataColumn<T>[];
  detail: DataColumn<T>[];
  actions: DataColumn<T>[];
}

/** Sorts columns by role. Without any `main`, the first normal column becomes it. */
export function layoutColumns<T>(
  columns: DataColumn<T>[],
  shown: ReadonlySet<string> = new Set(),
): ColumnLayout<T> {
  const layout: ColumnLayout<T> = { main: [], secondary: [], detail: [], actions: [] };
  columns.forEach((column, index) => {
    if (isActionsColumn(column, index)) layout.actions.push(column);
    else if (column.priority === "main") layout.main.push(column);
    else if (column.priority === "detail" && !shown.has(columnKey(column, index)))
      layout.detail.push(column);
    else layout.secondary.push(column);
  });
  if (layout.main.length === 0 && layout.secondary.length > 0) {
    layout.main.push(layout.secondary.shift()!);
  }
  return layout;
}

/** The cell exactly as the table would draw it. */
export function renderCell<T extends object>(
  column: DataColumn<T>,
  row: T,
  index: number,
): React.ReactNode {
  const path =
    column.dataIndex == null
      ? []
      : Array.isArray(column.dataIndex)
        ? column.dataIndex
        : [column.dataIndex];
  const value = path.length
    ? path.reduce<unknown>(
        (node, part) => (node as Record<PropertyKey, unknown> | undefined)?.[part as PropertyKey],
        row,
      )
    : undefined;
  if (!column.render) return value as React.ReactNode;
  const cell = column.render(value, row, index);
  // antd also allows { children, props } for merged cells; a card has none.
  return cell && typeof cell === "object" && "children" in cell && !("type" in cell)
    ? (cell.children as React.ReactNode)
    : (cell as React.ReactNode);
}
