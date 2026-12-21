import { Button, Modal, Tag, Typography, message } from "antd";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import DataTable from "../../../components/ui/DataTable";
import { EMPTY_VALUE, formatDateTime } from "../../../lib/format";
import {
  fetchFunctionDeployments,
  fetchFunctionRevisions,
  rollbackProjectFunction,
  type FunctionRevisionRow,
} from "../logicApi";

type Props = {
  functionName: string;
  activeRevisionId?: string | null;
  enabled: boolean;
};

export function FunctionDeploymentsPanel({ functionName, activeRevisionId, enabled }: Props) {
  const queryClient = useQueryClient();
  const [modal, modalHolder] = Modal.useModal();
  const revisionsQuery = useQuery({
    queryKey: ["logic", "revisions", functionName],
    queryFn: () => fetchFunctionRevisions(functionName),
    enabled: enabled && !!functionName,
  });
  const deploymentsQuery = useQuery({
    queryKey: ["logic", "deployments", functionName],
    queryFn: () => fetchFunctionDeployments(functionName),
    enabled: enabled && !!functionName,
  });

  const onRollback = async (revisionId: string) => {
    try {
      await rollbackProjectFunction(functionName, revisionId);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["logic", "projectFunctions"] }),
        queryClient.invalidateQueries({
          queryKey: ["logic", "revisions", functionName],
        }),
        queryClient.invalidateQueries({
          queryKey: ["logic", "deployments", functionName],
        }),
      ]);
      message.success(`Rolled back to revision ${revisionId.slice(0, 8)}…`);
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Rollback failed");
    }
  };

  const confirmRollback = (row: FunctionRevisionRow) => {
    modal.confirm({
      title: `Go back to revision ${row.revision ?? row.id?.slice(0, 8)}?`,
      content: "It replaces the live version at once. Your draft stays as it is.",
      okText: "Roll back",
      onOk: () => onRollback(row.id!),
    });
  };

  const code = (id?: string | null) =>
    id ? <Typography.Text code>{id.slice(0, 10)}</Typography.Text> : EMPTY_VALUE;

  return (
    <div className="logic-stack">
      {modalHolder}
      <DataTable
        title="Revisions"
        size="small"
        loading={revisionsQuery.isLoading}
        pagination={false}
        rowKey={(row) => row.id ?? String(row.revision)}
        dataSource={revisionsQuery.data ?? []}
        locale={{ emptyText: "No revisions yet." }}
        columns={[
          {
            title: "Revision",
            key: "revision",
            priority: "main",
            render: (_, row) => row.revision ?? EMPTY_VALUE,
          },
          { title: "ID", key: "id", render: (_, row) => code(row.id) },
          {
            title: "Created",
            key: "created_at",
            render: (_, row) => formatDateTime(row.created_at),
          },
          {
            title: "",
            key: "actions",
            width: 120,
            align: "right",
            render: (_, row) =>
              row.id === activeRevisionId ? (
                <Tag color="green">Live</Tag>
              ) : row.id ? (
                <Button onClick={() => confirmRollback(row)}>Roll back</Button>
              ) : null,
          },
        ]}
      />
      <DataTable
        title="Deployments"
        size="small"
        loading={deploymentsQuery.isLoading}
        pagination={false}
        rowKey={(row) => row.id ?? `${row.revision_id}-${row.created_at}`}
        dataSource={deploymentsQuery.data ?? []}
        locale={{ emptyText: "Not deployed yet." }}
        columns={[
          {
            title: "Revision",
            key: "revision_id",
            priority: "main",
            render: (_, row) => code(row.revision_id),
          },
          {
            title: "Status",
            key: "status",
            priority: "main",
            render: (_, row) => (
              <Tag color={row.status === "active" ? "green" : "default"}>{row.status}</Tag>
            ),
          },
          {
            title: "When",
            key: "created_at",
            render: (_, row) => formatDateTime(row.created_at),
          },
          { title: "Rollback of", key: "rollback_of", render: (_, row) => code(row.rollback_of) },
        ]}
      />
    </div>
  );
}
