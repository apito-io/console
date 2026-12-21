import {
  Button,
  Checkbox,
  Dropdown,
  Empty,
  Input,
  Modal,
  Tag,
  Typography,
  message,
} from "antd";
import type { MenuProps } from "antd";
import React, { useMemo, useState } from "react";
import {
  ChevronDown,
  CircleAlert,
  Plus,
  Rocket,
  Settings,
  Trash2,
  Users,
} from "lucide-react";
import { useNavigate } from "../../router/navigation";
import { useConsoleExtensions } from "../../contexts/ConsoleExtensionsContext";
import {
  useProjectsQuery,
  useSwitchProjectMutation,
  useDeleteProjectMutation,
} from "./queries";
import type { Project } from "../../types/project";
import { DatabaseEngineIcon } from "../../components/database/DatabaseEngineIcon";
import { canOfferRemoteDatabaseDelete } from "./remoteDatabaseDelete";
import { useProjectSpaceMeta } from "../../contexts/ProjectSpaceMetaContext";
import DataTable from "../../components/ui/DataTable";
import FilterBar from "../../components/ui/FilterBar";
import RowMenu from "../../components/ui/RowMenu";
import type { DataColumn } from "../../components/ui/columns";
import { EMPTY_VALUE, formatRelative } from "../../lib/format";
import ProjectStartGuide from "./ProjectStartGuide";
import "../../components/console/ConsoleShell.css";
import "./ProjectsPage.css";

const { Title, Text } = Typography;

type ProjectRowMenuItem = NonNullable<MenuProps["items"]>[number];

const PROJECT_TYPES = [
  {
    key: "general",
    label: "General project",
    help: "One product and one database, with no customer separation. Example: a company blog.",
    icon: <Rocket size={16} strokeWidth={1.75} />,
  },
  {
    key: "saas",
    label: "SaaS project",
    help: "One product used by many customers. Each customer is a tenant and only sees their own data. Example: gym software.",
    icon: <Users size={16} strokeWidth={1.75} />,
  },
];

const projectType = (project: Project) => (project.project_type === 1 ? "saas" : "general");

function databaseName(db: string | undefined): string {
  const d = (db || "").toLowerCase();
  if (!d || d.includes("coredb")) return "Apito Managed DB";
  if (d.includes("sqlite") || d === "libsql" || d === "turso") return "SQLite";
  if (d.includes("postgres") || d === "neon") return "PostgreSQL";
  if (d.includes("mariadb")) return "MariaDB";
  if (d.includes("mysql")) return "MySQL";
  if (d.includes("mongo")) return "MongoDB";
  return db as string;
}

const ProjectsPage: React.FC<{
  createAction?: React.ReactNode;
  quotaBanner?: React.ReactNode;
  extraRowMenuItems?: (project: Project) => ProjectRowMenuItem[];
}> = ({ createAction, quotaBanner, extraRowMenuItems }) => {
  const navigate = useNavigate();
  const projectsQuery = useProjectsQuery();
  const switchMutation = useSwitchProjectMutation();
  const deleteMutation = useDeleteProjectMutation();
  const projects = useMemo(() => projectsQuery.data?.body ?? [], [projectsQuery.data]);
  const isLoading = projectsQuery.isPending || projectsQuery.isLoading;
  const [search, setSearch] = useState("");
  const [type, setType] = useState<string>();
  const [role, setRole] = useState<string>();
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deleteRemoteDatabase, setDeleteRemoteDatabase] = useState(false);
  const [projectToDelete, setProjectToDelete] = useState<Project | null>(null);
  const [deletingProject, setDeletingProject] = useState(false);
  const { onBeforeProjectSwitch, resolveConsoleEntryPath } = useConsoleExtensions();

  const deleteProject = (payload: { id: string; delete_database?: boolean }) =>
    deleteMutation.mutateAsync(payload);

  const actions = useMemo(
    () =>
      createAction ?? (
        <Dropdown
          trigger={["click"]}
          placement="bottomRight"
          menu={{
            items: PROJECT_TYPES.map((item) => ({
              key: item.key,
              icon: item.icon,
              label: (
                <div className="project-type-choice">
                  <div>{item.label}</div>
                  <div className="project-type-choice__help">{item.help}</div>
                </div>
              ),
            })),
            onClick: ({ key }) =>
              navigate("/projects/new", { state: { project_type: key } }),
          }}
        >
          <Button type="primary" icon={<Plus size={16} strokeWidth={1.75} />}>
            New project
            <ChevronDown size={14} strokeWidth={1.75} />
          </Button>
        </Dropdown>
      ),
    [createAction, navigate],
  );

  useProjectSpaceMeta({ fullWidth: true, actions });

  const showDeleteConfirmation = (project: Project) => {
    setProjectToDelete(project);
    setDeleteConfirmText("");
    setDeleteRemoteDatabase(false);
    setDeleteModalVisible(true);
  };

  const resetDeleteModal = () => {
    setDeleteModalVisible(false);
    setProjectToDelete(null);
    setDeleteConfirmText("");
    setDeleteRemoteDatabase(false);
  };

  const handleDeleteConfirm = async () => {
    if (!projectToDelete) {
      return;
    }
    if (deleteConfirmText.trim() !== projectToDelete.id) {
      message.error(
        `Please type the project id (${projectToDelete.id}) to confirm`,
      );
      return;
    }

    try {
      setDeletingProject(true);
      const response = await deleteProject({
        id: projectToDelete.id,
        delete_database: deleteRemoteDatabase,
      });
      const warning = response.data?.message;
      if (warning) {
        message.warning(warning);
      }
      message.success("Project deleted successfully");
      resetDeleteModal();
    } catch (err: unknown) {
      const apiMessage =
        typeof err === "object" &&
        err !== null &&
        "response" in err &&
        typeof (err as { response?: { data?: { message?: string } } }).response
          ?.data?.message === "string"
          ? (err as { response: { data: { message: string } } }).response.data
              .message
          : err instanceof Error
            ? err.message
            : "Failed to delete project";
      message.error(apiMessage);
    } finally {
      setDeletingProject(false);
    }
  };

  const openProject = async (project: Project, path?: string) => {
    try {
      onBeforeProjectSwitch?.(project);

      await switchMutation.mutateAsync(project.id);
      message.success(`Switched to ${project.name}`);
      navigate(path ?? resolveConsoleEntryPath?.(project) ?? "/console/content");
    } catch {
      message.error("Failed to switch project");
    }
  };

  const rowMenu = (project: Project): ProjectRowMenuItem[] => [
    {
      key: "settings",
      label: "Project settings",
      icon: <Settings size={16} strokeWidth={1.75} />,
      onClick: () => void openProject(project, "/console/settings/general"),
    },
    ...(extraRowMenuItems?.(project) || []),
    {
      key: "delete",
      label: "Delete project",
      icon: <Trash2 size={16} strokeWidth={1.75} />,
      onClick: () => showDeleteConfirmation(project),
      danger: true,
    },
  ];

  const columns: DataColumn<Project>[] = [
    {
      title: "Project",
      key: "name",
      priority: "main",
      render: (_, project) => (
        <div className="console-cell-row">
          <div className="mono-avatar-wrap">
            <div className="mono-avatar">
              {project.avatar || project.name.substring(0, 2).toUpperCase()}
            </div>
            {project.status === "LIVE" ? <span className="mono-avatar--live-dot" /> : null}
          </div>
          <div className="console-cell-body">
            {/* A real button, so the row also opens from the keyboard. The row handles the click. */}
            <button type="button" className="project-open" title={project.description || undefined}>
              {project.name}
            </button>
            <div className="project-id" onClick={(event) => event.stopPropagation()}>
              <Text copyable={{ text: project.id, tooltips: ["Copy ID", "Copied"] }}>
                <span title={project.id}>{project.id}</span>
              </Text>
            </div>
          </div>
        </div>
      ),
    },
    {
      title: "Type",
      key: "project_type",
      width: 110,
      render: (_, project) => (
        <span className="mono-badge">{project.project_type === 1 ? "SaaS" : "General"}</span>
      ),
    },
    {
      title: "Database",
      key: "database",
      width: 170,
      render: (_, project) => {
        const engine = project.database_engine || project.db;
        return (
          <div className="console-cell-row console-cell-row--sm">
            <div className="console-db-icon-wrap">
              <DatabaseEngineIcon engine={engine} />
            </div>
            <span className="console-cell-text">{databaseName(engine)}</span>
          </div>
        );
      },
    },
    {
      title: "Role",
      key: "role",
      width: 110,
      render: (_, project) =>
        project.role ? <span className="mono-badge">{project.role}</span> : EMPTY_VALUE,
    },
    {
      title: "Created",
      key: "created",
      width: 130,
      render: (_, project) => formatRelative(project.created_at),
    },
    {
      title: "Tenant model",
      key: "tenant_model_name",
      priority: "detail",
      render: (_, project) =>
        project.project_type === 1 ? project.tenant_model_name || EMPTY_VALUE : EMPTY_VALUE,
    },
    {
      title: "Status",
      key: "status",
      priority: "detail",
      render: (_, project) => project.status || "Active",
    },
    {
      title: "Description",
      key: "description",
      priority: "detail",
      render: (_, project) => project.description || EMPTY_VALUE,
    },
    {
      title: "",
      key: "actions",
      width: 56,
      render: (_, project) => <RowMenu label={project.name} items={rowMenu(project)} />,
    },
  ];

  const roles = [...new Set(projects.map((project) => project.role).filter(Boolean))] as string[];
  const needle = search.trim().toLowerCase();
  const visible = projects.filter(
    (project) =>
      (!needle || `${project.name} ${project.id}`.toLowerCase().includes(needle)) &&
      (!type || projectType(project) === type) &&
      (!role || project.role === role),
  );

  if (projectsQuery.error) {
    return (
      <div className="console-loading-state">
        <Title level={3}>Error loading projects</Title>
        <Text type="danger">{projectsQuery.error.message}</Text>
        <div className="console-loading-state-text">
          <Button type="primary" onClick={() => projectsQuery.refetch()}>
            Retry
          </Button>
        </div>
      </div>
    );
  }

  const isEmpty = !isLoading && projects.length === 0;

  return (
    <div className="console-page">
      {quotaBanner}
      <DataTable<Project>
        columns={columns}
        viewKey="projects"
        dataSource={visible}
        loading={isLoading}
        rowKey="id"
        toolbar={
          isEmpty ? null : (
            <FilterBar
              search={{ value: search, onChange: setSearch, placeholder: "Search by name or ID" }}
              filters={[
                {
                  key: "type",
                  label: "Type",
                  value: type,
                  onChange: setType,
                  options: [
                    { value: "general", label: "General" },
                    { value: "saas", label: "SaaS" },
                  ],
                },
                {
                  key: "role",
                  label: "Role",
                  value: role,
                  onChange: setRole,
                  options: roles.map((value) => ({ value, label: value })),
                },
              ]}
              onClear={() => {
                setSearch("");
                setType(undefined);
                setRole(undefined);
              }}
            />
          )
        }
        pagination={{
          hideOnSinglePage: true,
          showSizeChanger: true,
          pageSizeOptions: ["10", "20", "50", "100"],
          defaultPageSize: 20,
          showTotal: (total, range) => `${range[0]}-${range[1]} of ${total} projects`,
        }}
        locale={{
          emptyText: isEmpty ? (
            <Empty
              description={
                <span>
                  You haven&apos;t started any projects yet. Read the{" "}
                  <a
                    href="https://apito.io/docs/quick-start/"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    quick start
                  </a>
                  .
                </span>
              }
            >
              <Button
                type="primary"
                onClick={() => navigate("/projects/new", { state: { project_type: "general" } })}
              >
                Start your first project
              </Button>
            </Empty>
          ) : (
            "No project matches these filters."
          ),
        }}
        onRow={(project) => ({
          className: "console-table-clickable",
          onClick: () => void openProject(project),
        })}
      />

      {isEmpty ? <ProjectStartGuide /> : null}

      <Modal
        title="Delete Project"
        open={deleteModalVisible}
        onCancel={resetDeleteModal}
        footer={[
          <Button key="cancel" onClick={resetDeleteModal}>
            Cancel
          </Button>,
          <Button
            key="delete"
            type="primary"
            danger
            loading={deletingProject}
            disabled={
              !projectToDelete ||
              deleteConfirmText.trim() !== projectToDelete.id
            }
            onClick={handleDeleteConfirm}
          >
            Delete Project
          </Button>,
        ]}
      >
        <div className="console-alert console-alert--error console-delete-warning">
          <div className="console-inline-row">
            <CircleAlert
              size={16}
              strokeWidth={1.75}
              className="console-icon-danger"
            />
            <Text className="console-text-medium">
              This action cannot be undone. This will permanently delete project{" "}
              <Tag className="mono-badge--danger">{projectToDelete?.name}</Tag>
              and all of its data.
            </Text>
          </div>
        </div>

        <div className="console-mb-md">
          <Text>
            Please type the project id{" "}
            <Text code strong>
              {projectToDelete?.id}
            </Text>{" "}
            to confirm:
          </Text>
        </div>

        <Input
          placeholder={
            projectToDelete ? `Type ${projectToDelete.id}` : "Project id"
          }
          value={deleteConfirmText}
          onChange={(e) => setDeleteConfirmText(e.target.value)}
          onPressEnter={handleDeleteConfirm}
          className="console-monospace-input"
        />

        {canOfferRemoteDatabaseDelete(projectToDelete) ? (
          <Checkbox
            checked={deleteRemoteDatabase}
            onChange={(e) => setDeleteRemoteDatabase(e.target.checked)}
          >
            Also delete remote database
          </Checkbox>
        ) : null}
        {canOfferRemoteDatabaseDelete(projectToDelete) ? (
          <div className="console-settings-stack--sm">
            <Text type="secondary" className="console-text-caption">
              Permanently removes the hosted Turso, Neon, or SQL database. This
              cannot be undone.
            </Text>
          </div>
        ) : null}
      </Modal>
    </div>
  );
};

export default ProjectsPage;
