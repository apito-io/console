import { useCallback, useMemo, useState } from "react";
import { Alert, Button, Dropdown, Tag, message } from "antd";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import DeleteConfirmModal from "../../components/common/DeleteConfirmModal";
import DataTable from "../../components/ui/DataTable";
import type { DataColumn } from "../../components/ui/columns";
import FilterBar from "../../components/ui/FilterBar";
import RowMenu from "../../components/ui/RowMenu";
import { formatDateTime } from "../../lib/format";
import { Plus } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import {
  deleteProjectFunction,
  deriveFunctionStatus,
  fetchProjectFunctions,
  statusColor,
  statusLabel,
  type ProjectFunctionRow,
} from "./logicApi";
import { FunctionEditorDrawer } from "./components/FunctionEditorDrawer";
import { settingsKey, type EditorDraft } from "./draft";
import { FUNCTION_TEMPLATES, type FunctionTemplateId } from "./templates";
import "../../components/console/ConsoleShell.css";
import "./logic.css";

const LOGIC_QUERY_KEY = ["logic", "projectFunctions"];

/**
 * The /logic page: the list of functions, and the drawer to write one.
 */
const LogicPage = () => {
  const { decodeTokenData } = useAuth();
  const projectId = decodeTokenData()?.project_id ?? "";
  const queryClient = useQueryClient();

  const {
    data: functions = [],
    isLoading,
    refetch,
  } = useQuery({
    queryKey: LOGIC_QUERY_KEY,
    queryFn: fetchProjectFunctions,
  });

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string | undefined>();
  const [draft, setDraft] = useState<EditorDraft | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return functions.filter((fn) => {
      if (!fn.name) return false;
      if (q && !fn.name.toLowerCase().includes(q)) return false;
      const status = deriveFunctionStatus(fn);
      if (statusFilter && status !== statusFilter) return false;
      return true;
    });
  }, [functions, search, statusFilter]);

  const openCreate = useCallback((templateId: FunctionTemplateId) => {
    const tpl = FUNCTION_TEMPLATES.find((t) => t.id === templateId) ?? FUNCTION_TEMPLATES[0];
    const settings = {
      description: tpl.label,
      runtime: "deno" as const,
      graphqlExposure: tpl.graphqlExposure,
      capabilities: [...tpl.capabilities],
    };
    setDraft({
      ...settings,
      baselineSettings: settingsKey(settings),
      name: tpl.name,
      source: tpl.source,
      baselineSource: tpl.source,
      isCreate: true,
      existsOnServer: false,
    });
    setDrawerOpen(true);
  }, []);

  const openEdit = useCallback((fn: ProjectFunctionRow) => {
    if (!fn.name) return;
    const source = fn.source || "";
    const settings = {
      description: fn.description ?? "",
      runtime: fn.runtime_config?.runtime === "wasm" ? ("wasm" as const) : ("deno" as const),
      graphqlExposure:
        fn.graphql_schema_type === "Mutation" ? ("Mutation" as const) : ("Query" as const),
      capabilities: (fn.capabilities ?? []).filter(
        (c): c is string => typeof c === "string" && c.length > 0,
      ),
    };
    setDraft({
      ...settings,
      baselineSettings: settingsKey(settings),
      name: fn.name,
      source,
      restSecret: fn.rest_api_secret_url_key ?? undefined,
      activeRevisionId: fn.active_revision_id,
      baselineSource: source,
      isCreate: false,
      existsOnServer: true,
    });
    setDrawerOpen(true);
  }, []);

  const closeDrawer = useCallback(() => {
    setDrawerOpen(false);
    setDraft(null);
  }, []);

  const onDraftChange = useCallback((patch: Partial<EditorDraft>) => {
    setDraft((prev) => (prev ? { ...prev, ...patch } : prev));
  }, []);

  const onDelete = useCallback(
    async (functionName: string) => {
      if (!functionName) return;
      setDeleting(true);
      try {
        await deleteProjectFunction(functionName);
        await queryClient.invalidateQueries({ queryKey: LOGIC_QUERY_KEY });
        await refetch();
        if (draft?.name === functionName) closeDrawer();
        setDeleteTarget(null);
        message.success(`Deleted function ${functionName}`);
      } catch (err) {
        message.error(err instanceof Error ? err.message : "Delete failed");
      } finally {
        setDeleting(false);
      }
    },
    [closeDrawer, draft?.name, queryClient, refetch],
  );

  const columns: DataColumn<ProjectFunctionRow>[] = [
    {
      title: "Function",
      key: "name",
      priority: "main",
      render: (_, row) => (
        <div>
          <div className="mono-cell-title">{row.name}</div>
          {row.description ? <div className="mono-cell-subtitle">{row.description}</div> : null}
        </div>
      ),
    },
    {
      title: "Status",
      key: "status",
      priority: "main",
      width: 160,
      render: (_, row) => {
        const status = deriveFunctionStatus(row);
        return <Tag color={statusColor(status)}>{statusLabel(status)}</Tag>;
      },
    },
    {
      title: "GraphQL",
      key: "graphql",
      width: 120,
      render: (_, row) => row.graphql_schema_type ?? "Query",
    },
    {
      title: "Updated",
      key: "updated_at",
      width: 190,
      render: (_, row) => formatDateTime(row.updated_at),
    },
    {
      title: "Runtime",
      key: "runtime",
      priority: "detail",
      render: (_, row) => row.runtime_config?.runtime ?? "deno",
    },
    {
      title: "",
      key: "actions",
      width: 56,
      align: "right",
      render: (_, row) =>
        row.name ? (
          <RowMenu
            label={row.name}
            items={[
              { key: "edit", label: "Edit", onClick: () => openEdit(row) },
              { type: "divider" },
              {
                key: "delete",
                label: "Delete",
                danger: true,
                onClick: () => setDeleteTarget(row.name!),
              },
            ]}
          />
        ) : null,
    },
  ];

  return (
    <div className="logic-stack">
      {!projectId ? (
        <Alert
          type="warning"
          showIcon
          title="No active project"
          description="Open Projects and switch into a project before managing functions."
        />
      ) : null}

      <DataTable
        title="Functions"
        extra={
          <Dropdown
            trigger={["click"]}
            placement="bottomRight"
            menu={{
              items: FUNCTION_TEMPLATES.map((t) => ({
                key: t.id,
                label: t.label,
                onClick: () => openCreate(t.id),
              })),
            }}
          >
            <Button type="primary" icon={<Plus size={16} />}>
              New function
            </Button>
          </Dropdown>
        }
        toolbar={
          <FilterBar
            search={{ value: search, onChange: setSearch, placeholder: "Search functions" }}
            filters={[
              {
                key: "status",
                label: "Status",
                value: statusFilter,
                onChange: setStatusFilter,
                options: [
                  { value: "never_deployed", label: "Never deployed" },
                  { value: "draft_changes", label: "Draft changes" },
                  { value: "deployed", label: "Deployed" },
                ],
              },
            ]}
          />
        }
        viewKey="functions"
        rowKey={(row) => row.name ?? ""}
        columns={columns}
        dataSource={filtered}
        loading={isLoading}
        pagination={false}
        locale={{
          emptyText: functions.length
            ? "No function matches."
            : "No functions yet. Choose New function to start from a template.",
        }}
        onRow={(row) => ({ onClick: () => openEdit(row) })}
      />

      <FunctionEditorDrawer
        open={drawerOpen}
        draft={draft}
        projectId={projectId}
        onClose={closeDrawer}
        onDraftChange={onDraftChange}
      />

      <DeleteConfirmModal
        isVisible={!!deleteTarget}
        setIsVisible={(v) => {
          if (!v) setDeleteTarget(null);
        }}
        loader={deleting}
        title="Delete function"
        description={
          deleteTarget
            ? `“${deleteTarget}” and its public endpoint stop working at once. This can't be undone.`
            : undefined
        }
        handleModelConfirm={() => {
          if (deleteTarget) void onDelete(deleteTarget);
        }}
      />
    </div>
  );
};

export default LogicPage;
