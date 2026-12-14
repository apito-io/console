import { Database } from "lucide-react";

type Brand = { label: string; color: string; short: string };

function brandFor(engine: string | null | undefined): Brand | null {
  const e = (engine || "").toLowerCase();
  if (e.includes("sqlite") || e === "libsql" || e === "turso") {
    return { label: "SQLite", color: "#003B57", short: "SQ" };
  }
  if (e.includes("postgres") || e === "neon") {
    return { label: "PostgreSQL", color: "#4169E1", short: "PG" };
  }
  if (e.includes("mariadb")) {
    return { label: "MariaDB", color: "#003545", short: "MA" };
  }
  if (e.includes("mysql")) {
    return { label: "MySQL", color: "#4479A1", short: "MY" };
  }
  if (e.includes("mongo")) {
    return { label: "MongoDB", color: "#47A248", short: "MG" };
  }
  return null;
}

/** Human name for a database engine id ("postgresql" → "PostgreSQL"). */
export function databaseEngineLabel(engine: string | null | undefined): string {
  return brandFor(engine)?.label ?? (engine || "Database");
}

/** Local offline badge for a database engine (no external CDN requests). */
export function DatabaseEngineIcon({
  engine,
  size = 16,
  color,
}: {
  engine: string | null | undefined;
  size?: number;
  color?: string;
}) {
  const b = brandFor(engine);
  if (!b) {
    return <Database size={size} strokeWidth={1.75} className="console-icon-muted" aria-label="Database" />;
  }
  const fill = color || b.color;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      role="img"
      aria-label={b.label}
      style={{ flexShrink: 0, display: "inline-block", verticalAlign: "middle" }}
    >
      <rect x="2" y="2" width="20" height="20" rx="5" fill={fill} />
      <text
        x="12"
        y="15.5"
        textAnchor="middle"
        fill="#ffffff"
        fontSize="9"
        fontWeight="700"
        fontFamily="system-ui, -apple-system, sans-serif"
      >
        {b.short}
      </text>
    </svg>
  );
}
