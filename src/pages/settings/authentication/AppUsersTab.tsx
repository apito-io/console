import React, { useEffect, useMemo, useState } from "react";
import { Alert, Button, Form, Input, Modal, Select, Tag, Tooltip, message } from "antd";
import { useAuth } from "../../../contexts/AuthContext";
import {
  useGetProjectAuthenticationQuery,
  useGetCurrentProjectQuery,
  useGetProjectRolesQuery,
} from "../../../generated_gql/tanstack-query";
import type { AppUserRow, AppUsersApi } from "./appUserApi";
import { useOpenCoreAppUsersApi } from "./openCoreAppUsersApi";
import { Plus } from "lucide-react";
import DataTable from "../../../components/ui/DataTable";
import type { DataColumn } from "../../../components/ui/columns";
import FilterBar from "../../../components/ui/FilterBar";
import FormDrawer from "../../../components/ui/FormDrawer";
import FormSection from "../../../components/ui/FormSection";
import RowMenu from "../../../components/ui/RowMenu";
import { useDebouncedValue } from "../../../hooks/useDebouncedValue";
import { EMPTY_VALUE, formatDateTime } from "../../../lib/format";
import { useTenantLabelQuery, useTenantNameMap } from "../../sync/tenantSearch";

const PAGE_SIZE = 20;
const SEARCH_DEBOUNCE_MS = 300;

export type AppUsersTabProps = {
  /** When set, passed to searchUsers/createUser/updateUser for SaaS tenant scope. */
  tenantId?: string | null;
  /** Show tenant_id column (SaaS projects). */
  showTenantColumn?: boolean;
  /** When true and no tenantId, warn and block create — list still loads. */
  requireTenant?: boolean;
  api?: AppUsersApi;
};

const AppUsersTab: React.FC<AppUsersTabProps> = ({
  tenantId,
  showTenantColumn = false,
  requireTenant = false,
  api: apiProp,
}) => {
  const defaultApi = useOpenCoreAppUsersApi();
  const api = apiProp ?? defaultApi;

  const { decodeTokenData } = useAuth();
  const tokenProjectId = decodeTokenData()?.project_id ?? "";
  const { data: currentProjectData } = useGetCurrentProjectQuery(undefined, {
    enabled: !tokenProjectId,
  });
  const projectId =
    tokenProjectId || currentProjectData?.currentProject?.id || "";

  const [page, setPage] = useState(1);
  const [searchQuery, setSearchQuery] = useState("");
  const debouncedQ = useDebouncedValue(searchQuery.trim(), SEARCH_DEBOUNCE_MS);
  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<AppUserRow | null>(null);

  const [createForm] = Form.useForm();
  const [editForm] = Form.useForm();
  const [resetForm] = Form.useForm();
  const [modal, modalHolder] = Modal.useModal();

  const tenantBlocked = requireTenant && !tenantId;

  useEffect(() => {
    setPage(1);
  }, [tenantId]);

  const searchVariables = useMemo(
    () => ({
      project_id: projectId,
      limit: PAGE_SIZE,
      offset: (page - 1) * PAGE_SIZE,
      ...(debouncedQ ? { q: debouncedQ } : {}),
      ...(tenantId ? { tenant_id: tenantId } : {}),
    }),
    [projectId, page, debouncedQ, tenantId]
  );

  const { data, isLoading, isFetching, refetch } = api.useSearchUsersQuery(
    searchVariables,
    { enabled: Boolean(projectId) }
  );

  const { data: authData } = useGetProjectAuthenticationQuery(
    { _id: projectId },
    { enabled: Boolean(projectId) }
  );

  const authMethod =
    authData?.getProject?.authentication_settings
      ?.general_authentication_method ?? "email";

  const { data: rolesData, isLoading: rolesLoading } =
    useGetProjectRolesQuery();

  const rolesList = rolesData?.currentProject?.roles
    ? Object.keys(rolesData.currentProject.roles)
    : [];

  const users = (data?.searchUsers?.users ?? []).filter(Boolean) as AppUserRow[];
  const total = data?.searchUsers?.count ?? 0;
  const pageTenantKey = users
    .filter((user) => !user.tenant_missing)
    .map((user) => String(user.tenant_id ?? "").trim())
    .filter(Boolean)
    .sort()
    .join("\n");
  const pageTenantIds = useMemo(
    () => [
      ...new Set([...(tenantId ? [tenantId] : []), ...(pageTenantKey ? pageTenantKey.split("\n") : [])]),
    ],
    [pageTenantKey, tenantId],
  );
  const tenantNames = useTenantNameMap(
    projectId,
    pageTenantIds,
    showTenantColumn,
  );

  const invalidateList = () => void refetch();

  const { mutateAsync: createUser, isPending: creating } =
    api.useCreateUserMutation({
      onSuccess: () => {
        message.success("User created");
        createForm.resetFields();
        setCreateOpen(false);
        invalidateList();
      },
      onError: (e) =>
        message.error(e instanceof Error ? e.message : "Failed to create user"),
    });

  const { mutateAsync: updateUser, isPending: updating } =
    api.useUpdateUserMutation({
      onSuccess: () => {
        message.success("User updated");
        editForm.resetFields();
        setEditOpen(false);
        setEditingUser(null);
        invalidateList();
      },
      onError: (e) =>
        message.error(e instanceof Error ? e.message : "Failed to update user"),
    });

  const { mutateAsync: deleteUser } = api.useDeleteUserMutation({
    onSuccess: () => {
      message.success("User deleted");
      invalidateList();
    },
    onError: (e) =>
      message.error(e instanceof Error ? e.message : "Failed to delete user"),
  });

  const { mutateAsync: resetPassword, isPending: resetting } =
    api.useResetUserPasswordMutation({
      onSuccess: () => {
        message.success("Password reset");
        resetForm.resetFields();
        setResetOpen(false);
        setEditingUser(null);
      },
      onError: (e) =>
        message.error(
          e instanceof Error ? e.message : "Failed to reset password"
        ),
    });

  const editingTenantId = String(editingUser?.tenant_id ?? "").trim();
  const tenantLabelEnabled =
    showTenantColumn &&
    Boolean(projectId) &&
    Boolean(editingTenantId) &&
    (editOpen || resetOpen) &&
    !editingUser?.tenant_missing;
  const { data: tenantLabel, isFetching: tenantLabelLoading } =
    useTenantLabelQuery(projectId, editingTenantId, tenantLabelEnabled);
  const tenantDisplayName =
    tenantLabel?.name ||
    (tenantLabelLoading ? "Loading…" : editingTenantId || "—");

  const openEdit = (user: AppUserRow) => {
    setEditingUser(user);
    editForm.setFieldsValue({
      tenant_id: user.tenant_id ?? "",
      email: user.email ?? "",
      phone: user.phone ?? "",
      role: user.role ?? undefined,
    });
    setEditOpen(true);
  };

  const openReset = (user: AppUserRow) => {
    setEditingUser(user);
    resetForm.resetFields();
    setResetOpen(true);
  };

  const handleCreate = async (values: Record<string, unknown>) => {
    const email = String(values.email ?? "").trim();
    const phone = String(values.phone ?? "").trim();
    if (!email && !phone) {
      message.error("Email or phone is required");
      return;
    }
    await createUser({
      project_id: projectId,
      password: String(values.password),
      email: email || undefined,
      phone: phone || undefined,
      role: values.role ? String(values.role) : undefined,
      ...(tenantId ? { tenant_id: tenantId } : {}),
    });
  };

  const handleEdit = async (values: Record<string, unknown>) => {
    if (!editingUser?.id) return;
    const rowTenant = String(
      values.tenant_id ?? editingUser.tenant_id ?? ""
    ).trim();
    await updateUser({
      user_id: editingUser.id,
      email: String(values.email ?? "").trim(),
      phone: String(values.phone ?? "").trim(),
      role: values.role != null && values.role !== undefined ? String(values.role) : "",
      // Required for per-tenant SaaS when sidebar is "All tenants".
      ...(rowTenant ? { tenant_id: rowTenant } : {}),
    });
  };

  const handleReset = async (values: Record<string, unknown>) => {
    if (!editingUser?.id) return;
    const password = String(values.password);
    const confirm = String(values.confirm);
    if (password !== confirm) {
      message.error("Passwords do not match");
      return;
    }
    // Engine resolves user across tenant DBs when tenant_id arg is absent.
    await resetPassword({ user_id: editingUser.id, password });
  };

  const nameOf = (user: AppUserRow) => user.email || user.phone || user.id || "user";

  const columns: DataColumn<AppUserRow>[] = [
    {
      title: "User",
      key: "user",
      priority: "main",
      render: (_, user) => (
        <div>
          <div className="mono-cell-title">{nameOf(user)}</div>
          {user.email && user.phone ? (
            <div className="mono-cell-subtitle">{user.phone}</div>
          ) : null}
        </div>
      ),
    },
    ...(showTenantColumn
      ? [
          {
            title: "Tenant",
            key: "tenant_id",
            render: (_: unknown, user: AppUserRow) => {
              if (user.tenant_missing) {
                return (
                  <Tooltip title="The tenant of this user no longer exists.">
                    <Tag color="error">Tenant missing</Tag>
                  </Tooltip>
                );
              }
              const id = String(user.tenant_id ?? "").trim();
              if (!id) return EMPTY_VALUE;
              const name = tenantNames.names.get(id);
              const label = name && name !== id ? name : tenantNames.loading ? "…" : name || id;
              return <span title={id}>{label}</span>;
            },
          },
        ]
      : []),
    {
      title: "Role",
      key: "role",
      width: 140,
      render: (_, user) => user.role || EMPTY_VALUE,
    },
    {
      title: "Status",
      key: "status",
      width: 120,
      render: (_, user) =>
        user.status ? (
          <Tag color={user.status === "active" ? "green" : "default"}>{user.status}</Tag>
        ) : (
          EMPTY_VALUE
        ),
    },
    {
      title: "Created",
      key: "created_at",
      width: 170,
      render: (_, user) => formatDateTime(user.created_at),
    },
    {
      title: "Sign-in",
      key: "provider",
      priority: "detail",
      render: (_, user) => user.provider || EMPTY_VALUE,
    },
    {
      title: "Updated",
      key: "updated_at",
      priority: "detail",
      render: (_, user) => formatDateTime(user.updated_at),
    },
    {
      title: "",
      key: "actions",
      width: 56,
      align: "right",
      render: (_, user) => (
        <RowMenu
          label={nameOf(user)}
          items={[
            { key: "edit", label: "Edit", onClick: () => openEdit(user) },
            { key: "reset", label: "Reset password", onClick: () => openReset(user) },
            { type: "divider" },
            {
              key: "delete",
              label: "Delete",
              danger: true,
              onClick: () =>
                modal.confirm({
                  title: `Delete ${nameOf(user)}?`,
                  content: "This cannot be undone.",
                  okText: "Delete user",
                  okButtonProps: { danger: true },
                  onOk: () => {
                    if (user.id) void deleteUser({ user_id: user.id });
                  },
                }),
            },
          ]}
        />
      ),
    },
  ];

  const roleField = (
    <Form.Item name="role" label="Role">
      <Select
        allowClear
        loading={rolesLoading}
        options={rolesList.map((role) => ({ value: role, label: role }))}
      />
    </Form.Item>
  );
  const editingNoTenant = Boolean(editingUser?.tenant_missing) || !editingTenantId;
  const editingContext =
    showTenantColumn && !editingNoTenant ? `Tenant: ${tenantDisplayName}` : undefined;
  const closeEdit = () => {
    setEditOpen(false);
    setEditingUser(null);
  };
  const closeReset = () => {
    setResetOpen(false);
    setEditingUser(null);
  };

  return (
    <div className="console-page">
      <DataTable<AppUserRow>
        title={`Users (${total})`}
        extra={
          <Tooltip
            title={tenantBlocked ? "Choose a tenant first. A user belongs to one tenant." : undefined}
          >
            <Button
              type="primary"
              icon={<Plus size={16} strokeWidth={1.75} />}
              disabled={tenantBlocked || !projectId}
              onClick={() => {
                createForm.resetFields();
                setCreateOpen(true);
              }}
            >
              Add user
            </Button>
          </Tooltip>
        }
        toolbar={
          <FilterBar
            search={{
              value: searchQuery,
              onChange: (value) => {
                setSearchQuery(value);
                setPage(1);
              },
              placeholder:
                showTenantColumn && !tenantId ? "Search all tenants" : "Search email, phone or ID",
            }}
          />
        }
        viewKey="app-users"
        rowKey={(user) => user.id ?? ""}
        columns={columns}
        dataSource={users}
        loading={isLoading || isFetching}
        pagination={{
          current: page,
          pageSize: PAGE_SIZE,
          total,
          showSizeChanger: false,
          hideOnSinglePage: true,
          onChange: (next) => setPage(next),
        }}
        footer={
          tenantBlocked
            ? () => "Showing every tenant. Choose one in the sidebar to filter or to add a user."
            : undefined
        }
        locale={{ emptyText: debouncedQ ? "No users match." : "No users yet." }}
      />

      <FormDrawer
        title="Add user"
        description={showTenantColumn && tenantId ? `Tenant: ${tenantNames.names.get(tenantId) || tenantId}` : undefined}
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        form={createForm}
        submitText="Add user"
        saving={creating}
      >
        <Form form={createForm} layout="vertical" onFinish={handleCreate}>
          <FormSection>
            <Form.Item
              name="email"
              label="Email"
              rules={
                authMethod === "email"
                  ? [{ required: true, message: "Email is required" }]
                  : undefined
              }
            >
              <Input placeholder="user@example.com" />
            </Form.Item>
            <Form.Item
              name="phone"
              label="Phone"
              rules={
                authMethod === "phone"
                  ? [{ required: true, message: "Phone is required" }]
                  : undefined
              }
            >
              <Input placeholder="+1234567890" />
            </Form.Item>
            <Form.Item
              name="password"
              label="Password"
              rules={[{ required: true, message: "Password is required" }]}
            >
              <Input.Password autoComplete="new-password" />
            </Form.Item>
            {roleField}
          </FormSection>
        </Form>
      </FormDrawer>

      <FormDrawer
        title="Edit user"
        description={editingContext}
        open={editOpen}
        onClose={closeEdit}
        form={editForm}
        saving={updating}
      >
        <Form form={editForm} layout="vertical" onFinish={handleEdit}>
          {showTenantColumn ? (
            <>
              {editingNoTenant ? (
                <Alert
                  type="warning"
                  showIcon
                  className="console-mb-md"
                  title="This user has no tenant"
                  description="Saving may fail. If the tenant was removed, delete the user."
                />
              ) : null}
              <Form.Item name="tenant_id" hidden>
                <Input />
              </Form.Item>
            </>
          ) : null}
          <FormSection>
            <Form.Item name="email" label="Email">
              <Input />
            </Form.Item>
            <Form.Item name="phone" label="Phone">
              <Input />
            </Form.Item>
            {roleField}
          </FormSection>
        </Form>
      </FormDrawer>

      <Modal
        title={editingUser ? `Reset password for ${nameOf(editingUser)}` : "Reset password"}
        open={resetOpen}
        onCancel={closeReset}
        onOk={() => resetForm.submit()}
        okText="Reset password"
        confirmLoading={resetting}
        destroyOnHidden
      >
        <Form form={resetForm} layout="vertical" onFinish={handleReset}>
          <Form.Item
            name="password"
            label="New password"
            rules={[{ required: true, message: "Password is required" }]}
          >
            <Input.Password autoComplete="new-password" />
          </Form.Item>
          <Form.Item
            name="confirm"
            label="Confirm password"
            rules={[{ required: true, message: "Confirm the password" }]}
          >
            <Input.Password autoComplete="new-password" />
          </Form.Item>
        </Form>
      </Modal>
      {modalHolder}
    </div>
  );
};

export default AppUsersTab;
