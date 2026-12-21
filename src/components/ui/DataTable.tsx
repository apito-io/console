import React, { useMemo, useState } from "react";
import { Button, Checkbox, Popover, Table, type TableProps } from "antd";
import { ChevronDown, ChevronUp, SlidersHorizontal } from "lucide-react";
import ConsoleCard, { type ConsoleCardProps } from "../console/ConsoleCard";
import { useCompactShell } from "../mobile/useCompactShell";
import { EMPTY_VALUE } from "../../lib/format";
import {
  columnKey,
  layoutColumns,
  renderCell,
  type ColumnLayout,
  type DataColumn,
} from "./columns";
import "./DataTable.css";

export interface DataTableProps<T extends object>
  extends Omit<TableProps<T>, "columns" | "title"> {
  columns: DataColumn<T>[];
  title?: React.ReactNode;
  /** Buttons on the right of the title. */
  extra?: React.ReactNode;
  /** Search and filters, usually a `FilterBar`. */
  toolbar?: React.ReactNode;
  /** Phones show each row as a card. Use `scroll` where people compare rows. */
  phone?: "cards" | "scroll";
  /** Turns on the "View" button for `detail` columns and remembers the choice. */
  viewKey?: string;
  /** Shown under the `detail` columns in an opened row. Return null for none. */
  rowDetails?: (row: T) => React.ReactNode;
  /** Extra props for the card around the table. */
  cardProps?: Omit<ConsoleCardProps, "title" | "extra" | "children">;
}

function readView(key?: string): string[] {
  if (!key) return [];
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(`apito.table.${key}`) ?? "[]");
    return Array.isArray(saved) ? saved.map(String) : [];
  } catch {
    return [];
  }
}

function saveView(key: string, shown: string[]): void {
  try {
    localStorage.setItem(`apito.table.${key}`, JSON.stringify(shown));
  } catch {
    /* storage may be unavailable */
  }
}

const isBlank = (node: React.ReactNode) => node == null || node === "" || node === false;

function Facts<T extends object>({
  columns,
  row,
  index,
}: {
  columns: DataColumn<T>[];
  row: T;
  index: number;
}) {
  return (
    <dl className="data-facts">
      {columns.map((column, i) => {
        const cell = renderCell(column, row, index);
        return (
          <div key={columnKey(column, i)} className="data-facts__row">
            <dt>{column.title as React.ReactNode}</dt>
            <dd>{isBlank(cell) ? EMPTY_VALUE : cell}</dd>
          </div>
        );
      })}
    </dl>
  );
}

/** A phone card shows this many facts. The rest open with the arrow. */
const CARD_FACTS = 2;

function RowCard<T extends object>({
  layout,
  row,
  index,
  collapse,
  rowDetails,
}: {
  layout: ColumnLayout<T>;
  row: T;
  index: number;
  /** False when the table has its own way of opening a row. */
  collapse: boolean;
  rowDetails?: (row: T) => React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [headline, ...badges] = layout.main;
  const extra = collapse ? [...layout.secondary.slice(CARD_FACTS), ...layout.detail] : [];
  const facts = collapse
    ? [...layout.secondary.slice(0, CARD_FACTS), ...(open ? extra : [])]
    : layout.secondary;
  const details = collapse ? rowDetails?.(row) : null;
  return (
    <div className="data-card">
      <div className="data-card__head">
        <div className="data-card__title">
          {headline ? renderCell(headline, row, index) : null}
          {badges.map((column, i) => (
            <span key={columnKey(column, i)}>{renderCell(column, row, index)}</span>
          ))}
        </div>
        <div className="data-card__actions">
          {extra.length > 0 || !isBlank(details) ? (
            <Button
              type="text"
              aria-expanded={open}
              aria-label={open ? "Show less" : "Show more"}
              icon={open ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
              onClick={(event) => {
                event.stopPropagation();
                setOpen(!open);
              }}
            />
          ) : null}
          {layout.actions.map((column, i) => (
            <React.Fragment key={columnKey(column, i)}>
              {renderCell(column, row, index)}
            </React.Fragment>
          ))}
        </div>
      </div>
      {facts.length > 0 ? (
        <Facts columns={facts} row={row} index={index} />
      ) : null}
      {open && !isBlank(details) ? (
        // Clicks inside the details must not count as a click on the row.
        <div onClick={(event) => event.stopPropagation()}>{details}</div>
      ) : null}
    </div>
  );
}

/** Table card for desktop that turns into a list of cards on phones. */
function DataTable<T extends object>({
  columns,
  title,
  extra,
  toolbar,
  phone = "cards",
  viewKey,
  rowDetails,
  cardProps,
  className,
  expandable,
  scroll,
  ...table
}: DataTableProps<T>) {
  const compact = useCompactShell();
  const asCards = compact && phone === "cards";
  const [shown, setShown] = useState(() => readView(viewKey));
  const layout = useMemo(() => layoutColumns(columns, new Set(shown)), [columns, shown]);

  const optional = columns
    .map((column, index) => ({ column, key: columnKey(column, index) }))
    .filter(({ column }) => column.priority === "detail");
  const hidden = new Set(layout.detail);

  const tableColumns: DataColumn<T>[] = asCards
    ? [
        {
          key: "card",
          render: (_, row, index) => (
            <RowCard
              layout={layout}
              row={row}
              index={index}
              collapse={!expandable}
              rowDetails={rowDetails}
            />
          ),
        },
      ]
    : columns.filter((column) => !hidden.has(column));

  // Columns that are not shown stay reachable by opening the row.
  const details: TableProps<T>["expandable"] =
    expandable ??
    ((layout.detail.length > 0 || rowDetails) && !asCards
      ? {
          rowExpandable: (row) => layout.detail.length > 0 || !isBlank(rowDetails?.(row)),
          expandedRowRender: (row, index) => (
            <>
              {layout.detail.length > 0 ? (
                <Facts columns={layout.detail} row={row} index={index} />
              ) : null}
              {rowDetails?.(row)}
            </>
          ),
        }
      : undefined);

  const viewButton =
    viewKey && optional.length > 0 && !compact ? (
      <Popover
        trigger="click"
        placement="bottomRight"
        content={
          <Checkbox.Group
            className="data-table__view"
            value={shown}
            options={optional.map(({ column, key }) => ({
              value: key,
              label: column.title as React.ReactNode,
            }))}
            onChange={(next) => {
              const keys = next.map(String);
              setShown(keys);
              saveView(viewKey, keys);
            }}
          />
        }
      >
        <Button icon={<SlidersHorizontal size={14} />}>View</Button>
      </Popover>
    ) : null;

  return (
    <ConsoleCard
      styles={{ body: { padding: 0 } }}
      {...cardProps}
      title={title}
      extra={extra}
      className={["mono-table-card", "data-table", cardProps?.className]
        .filter(Boolean)
        .join(" ")}
    >
      {toolbar || viewButton ? (
        <div className="data-table__toolbar">
          <div className="data-table__filters">{toolbar}</div>
          {viewButton}
        </div>
      ) : null}
      <Table<T>
        {...table}
        {...(asCards ? { showHeader: false } : null)}
        scroll={asCards ? undefined : (scroll ?? (compact ? { x: "max-content" } : undefined))}
        columns={tableColumns}
        expandable={details}
        className={["mono-table", asCards ? "data-table--cards" : "", className]
          .filter(Boolean)
          .join(" ")}
      />
    </ConsoleCard>
  );
}

export default DataTable;
