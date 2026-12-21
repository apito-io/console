import React, { useEffect, useMemo, useState } from "react";
import { Alert, App, AutoComplete, Avatar, Button, Form, Popover, message } from "antd";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Trash2, User } from "lucide-react";
import { useSearchSystemUsersQuery } from "../../generated_gql/tanstack-query";
import { CONSOLE_SECTIONS } from "../../constants/consoleSections";
import DataTable from "../../components/ui/DataTable";
import FormDrawer from "../../components/ui/FormDrawer";
import FormSection from "../../components/ui/FormSection";
import RowMenu from "../../components/ui/RowMenu";
import type { DataColumn } from "../../components/ui/columns";
import { useProjectSpaceMeta } from "../../contexts/ProjectSpaceMetaContext";
import { EMPTY_VALUE } from "../../lib/format";
import { graphqlFetcher } from "../../lib/graphqlFetcher";
import { settingsKeys } from "../../lib/queryKeys";
import { useAdministrableProjectsQuery } from "../sync/queries";
import {
  GET_WORKSPACE_MEMBERS,
  INVITE_WORKSPACE_MEMBER,
  REMOVE_WORKSPACE_MEMBER,
  UPDATE_WORKSPACE_MEMBER,
} from "../../graphql/workspaceTeams";
import AccessFields from "./AccessFields";
import {
  isAdminRole,
  type AccessForm,
  type WorkspaceMember,
  type WorkspaceMemberGrant,
} from "./types";
import "./WorkspaceTeamsPage.css";

const NO_ACCESS: AccessForm = {
  email: "",
  project_ids: [],
  administrative_permissions: [],
  make_admin: false,
};

const grantsOf = (member: WorkspaceMember) =>
  (member.grants ?? []).filter((g): g is WorkspaceMemberGrant => Boolean(g));

const isAdminEverywhere = (grants: WorkspaceMemberGrant[]) =>
  grants.length > 0 && grants.every((g) => isAdminRole(g.role));

const permissionsOf = (grants: WorkspaceMemberGrant[]) => [
  ...new Set(grants.flatMap((g) => (g.permissions ?? []).filter((p): p is string => Boolean(p)))),
];

function inviteStatus(grants: WorkspaceMemberGrant[]) {
  const statuses = new Set(grants.map((g) => (g.invite_status || "accepted").toLowerCase()));
  if (statuses.has("invited")) return "Invited";
  if (statuses.has("expired")) return "Expired";
  return "Accepted";
}

/** One name, or "19 projects" that opens the list. */
const ProjectNames: React.FC<{ grants: WorkspaceMemberGrant[] }> = ({ grants }) => {
  const projects = grants.filter((g) => g.project_id);
  if (projects.length === 0) return <>{EMPTY_VALUE}</>;
  if (projects.length === 1) return <>{projects[0].project_name || projects[0].project_id}</>;
  return (
    <Popover
      trigger="click"
      content={
        <ul className="teams-projects">
          {projects.map((g) => (
            <li key={g.project_id}>{g.project_name || g.project_id}</li>
          ))}
        </ul>
      }
    >
      <Button type="link" className="teams-link">
        {projects.length} projects
      </Button>
    </Popover>
  );
};

const WorkspaceTeamsPage: React.FC = () => {
  const { modal } = App.useApp();
  const [form] = Form.useForm<AccessForm>();
  const [editForm] = Form.useForm<AccessForm>();
  const [inviteOpen, setInviteOpen] = useState(false);
  const [editMember, setEditMember] = useState<WorkspaceMember | null>(null);
  const queryClient = useQueryClient();
  const [emailQ, setEmailQ] = useState("");
  const [debouncedEmail, setDebouncedEmail] = useState("");

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedEmail(emailQ), 300);
    return () => window.clearTimeout(t);
  }, [emailQ]);

  const membersQuery = useQuery({
    queryKey: settingsKeys.teams(),
    queryFn: graphqlFetcher<{ workspaceMembers?: WorkspaceMember[] }, Record<string, never>>(
      GET_WORKSPACE_MEMBERS,
      {},
    ),
  });
  const { data: adminProjectsData, isLoading: projectsLoading } = useAdministrableProjectsQuery();
  const { data: userSearch } = useSearchSystemUsersQuery(
    { email: debouncedEmail, limit: 8 },
    { enabled: debouncedEmail.trim().length >= 2 },
  );

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: settingsKeys.teams() });

  const inviteM = useMutation({
    mutationFn: (vars: AccessForm) =>
      graphqlFetcher(INVITE_WORKSPACE_MEMBER, {
        email: vars.email,
        project_ids: vars.project_ids,
        administrative_permissions: vars.make_admin
          ? []
          : vars.administrative_permissions,
        make_admin: vars.make_admin,
      })(),
    onSuccess: () => {
      message.success("Member invited");
      setInviteOpen(false);
      void invalidate();
    },
    onError: (error: Error) => message.error(error.message),
  });

  const updateM = useMutation({
    mutationFn: (vars: AccessForm & { user_id: string }) =>
      graphqlFetcher(UPDATE_WORKSPACE_MEMBER, {
        user_id: vars.user_id,
        project_ids: vars.project_ids,
        administrative_permissions: vars.make_admin
          ? []
          : vars.administrative_permissions,
        make_admin: vars.make_admin,
      })(),
    onSuccess: () => {
      message.success("Access updated");
      setEditMember(null);
      void invalidate();
    },
    onError: (error: Error) => message.error(error.message),
  });

  const removeM = useMutation({
    mutationFn: (vars: { user_id: string; project_id?: string }) =>
      graphqlFetcher(REMOVE_WORKSPACE_MEMBER, vars)(),
    onSuccess: () => {
      message.success("Member removed");
      void invalidate();
    },
    onError: (error: Error) => message.error(error.message),
  });

  const adminProjects = adminProjectsData?.projects || [];
  const members = membersQuery.data?.workspaceMembers || [];
  const canManage = adminProjects.length > 0;

  const actions = useMemo(
    () =>
      canManage ? (
        <Button
          type="primary"
          icon={<Plus size={16} strokeWidth={1.75} />}
          onClick={() => {
            form.setFieldsValue(NO_ACCESS);
            setInviteOpen(true);
          }}
        >
          Invite
        </Button>
      ) : null,
    [canManage, form],
  );
  useProjectSpaceMeta({ actions });

  const openEdit = (member: WorkspaceMember) => {
    const grants = grantsOf(member);
    editForm.setFieldsValue({
      email: member.email || "",
      project_ids: grants.map((g) => g.project_id).filter((id): id is string => Boolean(id)),
      administrative_permissions: permissionsOf(grants),
      make_admin: isAdminEverywhere(grants),
    });
    setEditMember(member);
  };

  const confirmRemove = (member: WorkspaceMember, grant?: WorkspaceMemberGrant) => {
    const from = grant ? grant.project_name || grant.project_id : "all projects you manage";
    modal.confirm({
      title: `Remove ${member.email} from ${from}?`,
      content: "They lose access immediately. You can invite them again later.",
      okText: "Remove",
      okButtonProps: { danger: true },
      onOk: () =>
        removeM
          .mutateAsync({
            user_id: member.id as string,
            ...(grant ? { project_id: grant.project_id as string } : null),
          })
          // The mutation already shows the error.
          .catch(() => undefined),
    });
  };

  const rowMenu = (member: WorkspaceMember) => {
    const projects = grantsOf(member).filter((g) => g.project_id);
    return [
      {
        key: "edit",
        label: "Edit access",
        icon: <Pencil size={16} strokeWidth={1.75} />,
        onClick: () => openEdit(member),
      },
      ...(projects.length > 1
        ? [
            {
              key: "remove-one",
              label: "Remove from one project",
              children: projects.map((g) => ({
                key: `remove-${g.project_id}`,
                label: g.project_name || g.project_id,
                onClick: () => confirmRemove(member, g),
              })),
            },
          ]
        : []),
      {
        key: "remove",
        label: "Remove from all projects",
        icon: <Trash2 size={16} strokeWidth={1.75} />,
        danger: true,
        onClick: () => confirmRemove(member),
      },
    ];
  };

  const columns: DataColumn<WorkspaceMember>[] = [
    {
      title: "Member",
      key: "email",
      priority: "main",
      render: (_, member) => (
        <div className="console-cell-row">
          <Avatar
            src={member.avatar || undefined}
            icon={<User size={16} strokeWidth={1.75} />}
          />
          <div className="console-cell-body">
            <div className="mono-cell-title">{member.email}</div>
            <div className="mono-cell-subtitle">
              {[member.first_name, member.last_name].filter(Boolean).join(" ")}
            </div>
          </div>
        </div>
      ),
    },
    {
      title: "Projects",
      key: "projects",
      width: 180,
      render: (_, member) => <ProjectNames grants={grantsOf(member)} />,
    },
    {
      title: "Access",
      key: "access",
      width: 240,
      render: (_, member) => {
        const grants = grantsOf(member);
        if (isAdminEverywhere(grants)) return "Admin";
        const names = permissionsOf(grants).map(
          (value) => CONSOLE_SECTIONS.find((section) => section.value === value)?.label ?? value,
        );
        return names.join(", ") || EMPTY_VALUE;
      },
    },
    {
      title: "Status",
      key: "status",
      priority: "main",
      width: 120,
      render: (_, member) => (
        <span className="mono-badge">{inviteStatus(grantsOf(member))}</span>
      ),
    },
    {
      title: "",
      key: "actions",
      width: 56,
      render: (_, member) =>
        canManage && member.id ? (
          <RowMenu label={member.email || "member"} items={rowMenu(member)} />
        ) : null,
    },
  ];

  return (
    <div className="console-page">
      {!canManage && !projectsLoading ? (
        <Alert
          type="info"
          showIcon
          className="console-mb-md"
          title="Only project admins can invite people"
          description="You can see people who share projects with you. Ask an owner to make you an admin if you need to invite others."
        />
      ) : null}

      <DataTable<WorkspaceMember>
        columns={columns}
        loading={membersQuery.isLoading}
        dataSource={members}
        rowKey={(row) => row.id || row.email || ""}
        pagination={{ hideOnSinglePage: true, defaultPageSize: 20 }}
        locale={{ emptyText: "No teammates yet." }}
      />

      <FormDrawer
        open={inviteOpen}
        title="Invite a teammate"
        description="They get an email with a link to accept."
        form={form}
        saving={inviteM.isPending}
        submitText="Send invite"
        onClose={() => setInviteOpen(false)}
      >
        <Form form={form} layout="vertical" onFinish={(values) => inviteM.mutate(values)}>
          <FormSection>
            <FormSection.Wide>
              <Form.Item
                name="email"
                label="Email"
                rules={[{ required: true, type: "email", message: "Enter a valid email" }]}
              >
                <AutoComplete
                  placeholder="teammate@example.com"
                  onSearch={setEmailQ}
                  options={(userSearch?.searchSystemUsers || [])
                    .filter((u): u is NonNullable<typeof u> => Boolean(u?.email))
                    .map((u) => ({
                      value: u.email as string,
                      label: `${u.email}${u.first_name ? ` (${u.first_name} ${u.last_name || ""})`.replace(" )", ")") : ""}`,
                    }))}
                />
              </Form.Item>
            </FormSection.Wide>
            <AccessFields projects={adminProjects} />
          </FormSection>
        </Form>
      </FormDrawer>

      <FormDrawer
        open={Boolean(editMember)}
        title="Edit access"
        description={editMember?.email}
        form={editForm}
        saving={updateM.isPending}
        onClose={() => setEditMember(null)}
      >
        <Form
          form={editForm}
          layout="vertical"
          onFinish={(values) => {
            if (editMember?.id) updateM.mutate({ ...values, user_id: editMember.id });
          }}
        >
          <FormSection>
            <AccessFields projects={adminProjects} />
          </FormSection>
        </Form>
      </FormDrawer>
    </div>
  );
};

export default WorkspaceTeamsPage;
