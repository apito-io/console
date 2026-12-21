import type { ReactNode } from "react";
import { App, Tag, Tooltip, Typography } from "antd";
import dayjs from "dayjs";
import { RotateCw, Trash2 } from "lucide-react";
import DataTable from "../../components/ui/DataTable";
import RowMenu from "../../components/ui/RowMenu";
import type { DataColumn } from "../../components/ui/columns";
import { EMPTY_VALUE, formatDate, formatRelative } from "../../lib/format";
import type { AccessTokenPreset, AccessTokenPublic } from "./types";
import { effectiveStatus, presetLabel } from "./accessTokenUtils";
import "../../components/console/ConsoleShell.css";

const { Text } = Typography;

interface AccessTokensTableProps {
  tokens: AccessTokenPublic[];
  presets?: AccessTokenPreset[];
  projectNameById?: Record<string, string>;
  loading?: boolean;
  /** The token being rotated or revoked. */
  busyId?: string | null;
  onRevoke: (id: string) => void;
  onRotate: (id: string) => void;
  toolbar?: ReactNode;
  emptyText?: ReactNode;
}

function statusTag(record: AccessTokenPublic) {
  const status = effectiveStatus(record);
  if (status === "active") {
    return <Tag className="mono-badge--live">Active</Tag>;
  }
  if (status === "revoked") {
    return <Tag className="mono-badge--danger">Revoked</Tag>;
  }
  return <Tag className="mono-badge--danger">Expired</Tag>;
}

function projectGrant(
  record: AccessTokenPublic,
  projectNameById?: Record<string, string>,
) {
  if (record.project_grant_mode === "all_admin_projects") return "All I administer";
  const names = (record.project_ids ?? []).map((id) => projectNameById?.[id] ?? id);
  if (names.length === 0) return EMPTY_VALUE;
  if (names.length === 1) return names[0];
  return (
    <Tooltip title={names.join(", ")}>
      <span tabIndex={0}>{names.length} projects</span>
    </Tooltip>
  );
}

export function AccessTokensTable({
  tokens,
  presets,
  projectNameById,
  loading,
  busyId,
  onRevoke,
  onRotate,
  toolbar,
  emptyText = "No access tokens found.",
}: AccessTokensTableProps) {
  const { modal } = App.useApp();

  const confirmRotate = (record: AccessTokenPublic) =>
    modal.confirm({
      title: `Rotate "${record.name || "Untitled token"}"?`,
      content:
        "You get a new secret with the same access. The old secret stops working immediately.",
      okText: "Rotate",
      onOk: () => onRotate(record.id),
    });

  const confirmRevoke = (record: AccessTokenPublic) =>
    modal.confirm({
      title: `Revoke "${record.name || "Untitled token"}"?`,
      content: "The token stops working immediately. This can't be undone.",
      okText: "Revoke",
      okButtonProps: { danger: true },
      onOk: () => onRevoke(record.id),
    });

  const columns: DataColumn<AccessTokenPublic>[] = [
    {
      title: "Name",
      key: "name",
      priority: "main",
      render: (_, record) => (
        <div>
          <div className="mono-cell-title">{record.name || "Untitled token"}</div>
          <div className="mono-cell-subtitle">
            {[
              presetLabel(record.preset, presets),
              record.secret_prefix ? `${record.secret_prefix}…` : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </div>
        </div>
      ),
    },
    {
      title: "Status",
      key: "status",
      priority: "main",
      width: 110,
      render: (_, record) => statusTag(record),
    },
    {
      title: "Projects",
      key: "project_grant",
      width: 180,
      render: (_, record) => projectGrant(record, projectNameById),
    },
    {
      title: "Expires",
      key: "expires_at",
      width: 140,
      render: (_, record) =>
        record.expires_at ? (
          <Tooltip title={formatDate(record.expires_at)}>
            <Text type={dayjs(record.expires_at).isBefore(dayjs()) ? "danger" : undefined}>
              {formatRelative(record.expires_at)}
            </Text>
          </Tooltip>
        ) : (
          "Never"
        ),
    },
    {
      title: "Last used",
      key: "last_used_at",
      width: 140,
      render: (_, record) => formatRelative(record.last_used_at, "Never"),
    },
    {
      title: "Permissions",
      key: "capabilities",
      priority: "detail",
      render: (_, record) => record.capability_count ?? record.capabilities?.length ?? 0,
    },
    {
      title: "Created",
      key: "created_at",
      priority: "detail",
      render: (_, record) => formatRelative(record.created_at),
    },
    {
      title: "",
      key: "actions",
      width: 56,
      render: (_, record) => (
        <RowMenu
          label={record.name || "Untitled token"}
          loading={busyId === record.id}
          disabled={effectiveStatus(record) === "revoked"}
          items={[
            {
              key: "rotate",
              label: "Rotate",
              icon: <RotateCw size={16} strokeWidth={1.75} />,
              onClick: () => confirmRotate(record),
            },
            {
              key: "revoke",
              label: "Revoke",
              danger: true,
              icon: <Trash2 size={16} strokeWidth={1.75} />,
              onClick: () => confirmRevoke(record),
            },
          ]}
        />
      ),
    },
  ];

  return (
    <DataTable<AccessTokenPublic>
      columns={columns}
      viewKey="access-tokens"
      dataSource={tokens}
      rowKey="id"
      loading={loading}
      toolbar={toolbar}
      pagination={{
        hideOnSinglePage: true,
        defaultPageSize: 20,
        showSizeChanger: true,
        showTotal: (total, range) => `${range[0]}-${range[1]} of ${total} tokens`,
      }}
      locale={{ emptyText }}
    />
  );
}
