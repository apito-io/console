import React from "react";
import { Skeleton } from "antd";
import type { LucideIcon } from "lucide-react";
import "./StatRow.css";

export interface StatItem {
  key: string;
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  icon?: LucideIcon;
  /** Colour only for a state that needs attention. */
  tone?: "warning" | "danger";
}

/** A row of key figures. Two per row on phones. */
const StatRow: React.FC<{ items: StatItem[]; loading?: boolean }> = ({
  items,
  loading = false,
}) => (
  <dl className="stat-row">
    {items.map(({ key, label, value, hint, icon: Icon, tone }) => (
      <div key={key} className="stat-card">
        <dt className="stat-card__label">
          {label}
          {Icon ? <Icon size={16} strokeWidth={1.75} aria-hidden /> : null}
        </dt>
        <dd className={`stat-card__value${tone ? ` stat-card__value--${tone}` : ""}`}>
          {loading ? <Skeleton.Button active size="small" /> : value}
        </dd>
        {hint ? <dd className="stat-card__hint">{hint}</dd> : null}
      </div>
    ))}
  </dl>
);

export default StatRow;
