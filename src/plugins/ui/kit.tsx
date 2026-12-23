/**
 * Plugin UI kit: the console's own building blocks, handed to plugin bundles through
 * window.ApitoPluginSDK.ui so plugin pages look and behave like console pages.
 */
import React, { useState } from "react";
import { Button, Empty, Popconfirm, Tag, message } from "antd";
import type { ButtonProps } from "antd";
import ConsolePageHeader from "../../components/console/ConsolePageHeader";
import ConsoleCard from "../../components/console/ConsoleCard";
import DataTable from "../../components/ui/DataTable";
import FilterBar from "../../components/ui/FilterBar";
import FormDrawer from "../../components/ui/FormDrawer";
import FormSection from "../../components/ui/FormSection";
import RowMenu from "../../components/ui/RowMenu";
import StatRow from "../../components/ui/StatRow";

export type PageHeaderProps = {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  badge?: React.ReactNode;
  extra?: React.ReactNode;
};

/** Page title row, the same as console pages. */
export const PageHeader: React.FC<PageHeaderProps> = ({ title, subtitle, badge, extra }) => (
  <ConsolePageHeader title={title} description={subtitle} badge={badge} actions={extra} />
);

/** An amount with two decimals and its currency. */
export const Money: React.FC<{ amount?: number | null; currency?: string | null }> = ({
  amount,
  currency,
}) => {
  if (amount === null || amount === undefined || Number.isNaN(amount)) return <>—</>;
  const text = amount.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return (
    <span style={{ fontVariantNumeric: "tabular-nums" }}>
      {text}
      {currency ? ` ${currency.toUpperCase()}` : ""}
    </span>
  );
};

const STATUS_COLORS: Record<string, string> = {
  active: "green",
  paid: "green",
  approved: "green",
  done: "green",
  trialing: "blue",
  issued: "blue",
  pending: "gold",
  draft: "default",
  past_due: "orange",
  overdue: "orange",
  suspended: "orange",
  canceled: "default",
  cancelled: "default",
  ended: "default",
  expired: "red",
  rejected: "red",
  failed: "red",
  void: "default",
};

/** A status word in the console's colours. */
export const StatusTag: React.FC<{ status?: string | null; color?: string }> = ({
  status,
  color,
}) => {
  if (!status) return null;
  const key = status.toLowerCase();
  return <Tag color={color ?? STATUS_COLORS[key] ?? "default"}>{status.replace(/_/g, " ")}</Tag>;
};

/** Nothing to show yet, with an optional action. */
export const EmptyState: React.FC<{
  title: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
}> = ({ title, description, action }) => (
  <Empty
    image={Empty.PRESENTED_IMAGE_SIMPLE}
    description={
      <span>
        <strong>{title}</strong>
        {description ? <><br />{description}</> : null}
      </span>
    }
  >
    {action}
  </Empty>
);

/** A button that asks first. A thrown error from onConfirm is shown. */
export const ConfirmButton: React.FC<
  Omit<ButtonProps, "onClick"> & {
    confirm: React.ReactNode;
    onConfirm: () => Promise<unknown> | unknown;
  }
> = ({ confirm, onConfirm, children, ...button }) => {
  const [busy, setBusy] = useState(false);
  return (
    <Popconfirm
      title={confirm}
      onConfirm={async () => {
        setBusy(true);
        try {
          await onConfirm();
        } catch (err) {
          message.error(err instanceof Error ? err.message : String(err));
        } finally {
          setBusy(false);
        }
      }}
    >
      <Button loading={busy} {...button}>
        {children}
      </Button>
    </Popconfirm>
  );
};

/**
 * What plugin bundles get as ApitoPluginSDK.ui. The console's own list, form and card
 * components, plus small pieces for money, statuses, empty lists and confirmations.
 */
export const pluginUIKit = {
  PageHeader,
  Card: ConsoleCard,
  DataTable,
  FilterBar,
  FormDrawer,
  FormSection,
  RowMenu,
  StatRow,
  Money,
  StatusTag,
  EmptyState,
  ConfirmButton,
};

export type PluginUIKit = typeof pluginUIKit;
