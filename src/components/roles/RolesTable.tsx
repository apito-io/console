import React from "react";
import { Modal, Space, Tag } from "antd";
import type { GetProjectRolesQuery } from "../../generated_gql/tanstack-query";
import { normalizeApiPermissions, type ApiPermissions } from "../../types/roles";
import { countAccess } from "../../lib/apiPermissions";
import DataTable from "../ui/DataTable";
import type { DataColumn } from "../ui/columns";
import RowMenu from "../ui/RowMenu";

interface RolesTableProps {
  rolesData: GetProjectRolesQuery | undefined;
  loading: boolean;
  onEditRole: (roleKey: string) => void;
  onDuplicateRole: (roleKey: string) => void;
  onDeleteRole: (roleKey: string) => void;
  deleteLoading: boolean;
}

interface RoleRow {
  key: string;
  system: boolean;
  admin: boolean;
  permissions: ApiPermissions;
  functions: string[];
}

const RolesTable: React.FC<RolesTableProps> = ({
  rolesData,
  loading,
  onEditRole,
  onDuplicateRole,
  onDeleteRole,
  deleteLoading,
}) => {
  const [modal, modalHolder] = Modal.useModal();
  const roles = rolesData?.currentProject?.roles || {};
  const rows: RoleRow[] = Object.keys(roles).map((key) => ({
    key,
    system: Boolean(roles[key]?.system_generated),
    admin: Boolean(roles[key]?.is_admin),
    permissions: normalizeApiPermissions(roles[key]?.api_permissions),
    functions: (roles[key]?.logic_executions || []).filter(Boolean),
  }));

  const columns: DataColumn<RoleRow>[] = [
    {
      title: "Role",
      key: "name",
      priority: "main",
      render: (_, row) => (
        <Space size={8} wrap>
          <span className="mono-cell-title">{row.key}</span>
          {row.admin ? <Tag color="gold">Admin</Tag> : null}
          {row.system ? <Tag>System</Tag> : null}
        </Space>
      ),
    },
    {
      title: "Data",
      key: "data",
      width: 240,
      render: (_, row) => {
        if (row.admin) return "Everything";
        const { readable, writable } = countAccess(Object.keys(row.permissions), row.permissions);
        return readable + writable === 0
          ? "No access"
          : `${readable} readable · ${writable} writable`;
      },
    },
    {
      title: "Functions",
      key: "functions",
      width: 140,
      render: (_, row) =>
        row.admin || row.functions.includes("*") ? "All" : row.functions.length || "None",
    },
    {
      title: "",
      key: "actions",
      width: 56,
      align: "right",
      render: (_, row) => (
        <RowMenu
          label={`role ${row.key}`}
          loading={deleteLoading}
          items={[
            {
              key: "edit",
              label: "Edit",
              disabled: row.system,
              onClick: () => onEditRole(row.key),
            },
            { key: "duplicate", label: "Duplicate", onClick: () => onDuplicateRole(row.key) },
            { type: "divider" },
            {
              key: "delete",
              label: "Delete",
              danger: true,
              disabled: row.system || row.admin,
              onClick: () =>
                modal.confirm({
                  title: `Delete the role “${row.key}”?`,
                  content: "Users who have this role lose the access it gives.",
                  okText: "Delete role",
                  okButtonProps: { danger: true },
                  onOk: () => onDeleteRole(row.key),
                }),
            },
          ]}
        />
      ),
    },
  ];

  return (
    <>
      <DataTable<RoleRow>
        title="Project roles"
        rowKey="key"
        loading={loading}
        columns={columns}
        dataSource={rows}
        pagination={{ pageSize: 20, showSizeChanger: false, hideOnSinglePage: true }}
        onRow={(row) =>
          row.system
            ? {}
            : { onClick: () => onEditRole(row.key), className: "mono-row-link" }
        }
        locale={{ emptyText: "No roles yet." }}
      />
      {modalHolder}
    </>
  );
};

export default RolesTable;
