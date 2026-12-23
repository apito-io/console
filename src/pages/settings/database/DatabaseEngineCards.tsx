import React from "react";
import { Tooltip } from "antd";
import type { DatabaseConnection, DatabaseEngine } from "./api";
import { DATABASE_SETUP_HINT } from "./api";
import { Link as RouterLink } from "../../../router/navigation";
import { joinOr } from "../../../lib/format";
import "./database-engine-cards.css";

const ORDER: DatabaseEngine[] = ["sqlite", "postgresql", "mysql", "mongodb"];

const FALLBACK: DatabaseConnection[] = [
  { engine: "sqlite", label: "SQLite", connected: true, source: "embedded" },
  { engine: "postgresql", label: "PostgreSQL", connected: false, source: "" },
  { engine: "mysql", label: "MySQL", connected: false, source: "" },
  { engine: "mongodb", label: "MongoDB", connected: false, source: "" },
];

export function orderedConnections(
  connections: DatabaseConnection[] | undefined,
): DatabaseConnection[] {
  const byEngine = new Map((connections ?? []).map((row) => [row.engine, row]));
  return ORDER.map(
    (engine) =>
      byEngine.get(engine) ??
      FALLBACK.find((row) => row.engine === engine) ??
      FALLBACK[0],
  );
}

type DatabaseEngineCardsProps = {
  connections: DatabaseConnection[];
  selected: DatabaseEngine;
  mode: "create" | "settings";
  onSelect: (engine: DatabaseEngine) => void;
  /**
   * Create mode: where this reader can add a connection. Without it the hint
   * asks them to get an admin to add one.
   */
  connectionsHref?: string;
};

function MissingDatabasesHint({ labels, href }: { labels: string[]; href?: string }) {
  const one = labels.length === 1;
  return (
    <aside className="database-engine-hint">
      <span className="database-engine-card__label">Need {joinOr(labels)}?</span>
      <span className="database-engine-card__meta">
        {href ? (
          <>
            Add {one ? "its" : "the"} connection first in{" "}
            <RouterLink to={href}>Connections</RouterLink>, then it shows up here.
          </>
        ) : (
          <>Ask a workspace admin to add {one ? "its" : "the"} connection first.</>
        )}
      </span>
    </aside>
  );
}

const DatabaseEngineCards: React.FC<DatabaseEngineCardsProps> = ({
  connections,
  selected,
  mode,
  onSelect,
  connectionsHref,
}) => {
  const all = orderedConnections(connections);
  const rows =
    mode === "create" ? all.filter((row) => row.connected || row.engine === "sqlite") : all;
  const missing =
    mode === "create"
      ? all.filter((row) => !row.connected && row.engine !== "sqlite").map((row) => row.label)
      : [];

  const list = (
    <div className="database-engine-cards" role="listbox" aria-label="Database">
      {rows.map((row) => {
        const disabled = mode === "settings" && !row.connected;
        const active = row.engine === selected;
        const card = (
          <button
            key={row.engine}
            type="button"
            role="option"
            aria-selected={active}
            aria-disabled={disabled}
            disabled={disabled}
            className={`database-engine-card${active ? " database-engine-card--active" : ""}`}
            onClick={() => {
              if (!disabled) onSelect(row.engine);
            }}
          >
            <span className="database-engine-card__label">{row.label}</span>
            <span className="database-engine-card__meta">
              {row.connected ? "Connected" : "Not connected"}
            </span>
          </button>
        );
        if (!disabled) return card;
        return (
          <Tooltip key={row.engine} title={DATABASE_SETUP_HINT}>
            <span className="database-engine-card-wrap">{card}</span>
          </Tooltip>
        );
      })}
    </div>
  );

  if (missing.length === 0) return list;
  return (
    <div className="database-engine-picker">
      {list}
      <MissingDatabasesHint labels={missing} href={connectionsHref} />
    </div>
  );
};

export default DatabaseEngineCards;
