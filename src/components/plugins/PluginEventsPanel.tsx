import React, { useMemo, useState } from "react";
import {
  Alert,
  Button,
  Descriptions,
  Drawer,
  Empty,
  Popconfirm,
  Space,
  Spin,
  Table,
  Tag,
  Tooltip,
  Typography,
  message,
} from "antd";
import {
  usePluginEvents,
  usePluginEventTypes,
  useDiscardPluginEvents,
  useRetryPluginEvents,
  useSendPluginTestEvent,
  type PluginEventDelivery,
  type PluginEventFailure,
} from "./pluginEventsApi";

const { Title, Text, Paragraph } = Typography;

function when(iso?: string) {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString();
}

function ResultTag({ row }: { row: PluginEventDelivery }) {
  if (row.result === "delivered") return <Tag color="green">Delivered</Tag>;
  if (row.result === "retrying") {
    return (
      <Tooltip title={row.error}>
        <Tag color="orange">
          Retrying at{" "}
          {row.next_at ? new Date(row.next_at).toLocaleTimeString() : "…"}
        </Tag>
      </Tooltip>
    );
  }
  return (
    <Tooltip title={row.error}>
      <Tag color="red">Failed</Tag>
    </Tooltip>
  );
}

type DrawerItem =
  | { kind: "delivery"; row: PluginEventDelivery }
  | { kind: "failure"; row: PluginEventFailure };

export interface PluginEventsPanelProps {
  pluginId: string;
  projectId: string;
  activated: boolean;
}

/** The plugin's Events tab: what it listens to, recent deliveries and failed deliveries. */
const PluginEventsPanel: React.FC<PluginEventsPanelProps> = ({
  pluginId,
  projectId,
  activated,
}) => {
  const { data, isLoading, error, refetch } = usePluginEvents(
    projectId,
    pluginId,
  );
  const { data: types } = usePluginEventTypes();
  const retry = useRetryPluginEvents(projectId, pluginId);
  const discard = useDiscardPluginEvents(projectId, pluginId);
  const test = useSendPluginTestEvent(projectId, pluginId);
  const [selected, setSelected] = useState<string[]>([]);
  const [open, setOpen] = useState<DrawerItem | null>(null);

  const descriptions = useMemo(() => {
    const m = new Map<string, string>();
    for (const t of types ?? []) m.set(t.name, t.description);
    return m;
  }, [types]);

  if (!projectId) {
    return <Empty description="Open a project to see this plugin's events" />;
  }
  if (isLoading) {
    return (
      <div style={{ textAlign: "center", padding: 32 }}>
        <Spin />
      </div>
    );
  }
  if (error || !data) {
    return (
      <Alert
        type="error"
        showIcon
        message="Could not load events"
        description={error instanceof Error ? error.message : undefined}
        action={
          <Button size="small" onClick={() => void refetch()}>
            Retry
          </Button>
        }
      />
    );
  }
  if (!data.listens) {
    return <Empty description="This plugin does not listen to events." />;
  }

  const failed = data.failed ?? [];
  const recent = data.recent ?? [];

  const doRetry = async (ids: string[]) => {
    try {
      const n = await retry.mutateAsync(ids);
      message.success(
        n === 1 ? "1 event sent again" : `${n} events sent again`,
      );
      setSelected([]);
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Retry failed");
    }
  };

  const doDiscard = async (ids: string[]) => {
    try {
      const n = await discard.mutateAsync(ids);
      message.success(n === 1 ? "1 event discarded" : `${n} events discarded`);
      setSelected([]);
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Discard failed");
    }
  };

  const doTest = async () => {
    try {
      const res = await test.mutateAsync();
      if (res.ok) message.success("Test event delivered");
      else
        message.error(res.error || "The plugin did not accept the test event");
    } catch (err) {
      message.error(
        err instanceof Error ? err.message : "Could not send the test event",
      );
    }
  };

  return (
    <div>
      {data.legacy ? (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 16 }}
          message="Older event contract"
          description="This plugin uses system.events. It gets document, signup and error events under their old names. Update the plugin to listen to invoices, subscriptions and more."
        />
      ) : null}

      <Space
        style={{
          width: "100%",
          justifyContent: "space-between",
          marginBottom: 8,
        }}
        align="start"
      >
        <Title level={5} style={{ margin: 0 }}>
          Listens to
        </Title>
        {data.can_test ? (
          <Tooltip
            title={
              activated
                ? undefined
                : "Turn the plugin on for this project first"
            }
          >
            <Button
              size="small"
              onClick={() => void doTest()}
              loading={test.isPending}
              disabled={!activated}
            >
              Send test event
            </Button>
          </Tooltip>
        ) : null}
      </Space>
      <div style={{ marginBottom: 20 }}>
        {(data.listens_to ?? []).map((l) => (
          <div key={l.pattern} style={{ marginBottom: 4 }}>
            <Tag>{l.pattern === "*" ? "All events" : l.pattern}</Tag>
            <Text type="secondary" style={{ fontSize: 12 }}>
              {l.description || descriptions.get(l.pattern) || ""}
            </Text>
          </div>
        ))}
      </div>

      <Title level={5}>
        Failed deliveries{failed.length ? ` (${failed.length})` : ""}
      </Title>
      {failed.length === 0 ? (
        <Paragraph type="secondary" style={{ fontSize: 13 }}>
          None. An event lands here after 6 tries over about 9 hours.
        </Paragraph>
      ) : (
        <>
          <Space style={{ marginBottom: 8 }}>
            <Button
              size="small"
              onClick={() => void doRetry(selected)}
              loading={retry.isPending}
              disabled={!activated}
            >
              {selected.length ? `Retry ${selected.length}` : "Retry all"}
            </Button>
            <Popconfirm
              title={
                selected.length
                  ? `Discard ${selected.length} events?`
                  : "Discard all failed events?"
              }
              description="The plugin will not get them again."
              okText="Discard"
              okButtonProps={{ danger: true }}
              onConfirm={() => doDiscard(selected)}
            >
              <Button size="small" danger loading={discard.isPending}>
                {selected.length ? `Discard ${selected.length}` : "Discard all"}
              </Button>
            </Popconfirm>
          </Space>
          <Table<PluginEventFailure>
            size="small"
            rowKey={(r) => r.event.id}
            dataSource={failed}
            pagination={
              failed.length > 10 ? { pageSize: 10, size: "small" } : false
            }
            rowSelection={{
              selectedRowKeys: selected,
              onChange: (keys) => setSelected(keys as string[]),
            }}
            onRow={(row) => ({
              onClick: () => setOpen({ kind: "failure", row }),
              style: { cursor: "pointer" },
            })}
            columns={[
              {
                title: "Event",
                key: "type",
                render: (_, r) => <Text code>{r.event.type}</Text>,
              },
              {
                title: "Failed",
                key: "at",
                render: (_, r) => (
                  <Text style={{ fontSize: 12 }}>{when(r.failed_at)}</Text>
                ),
              },
              { title: "Tries", dataIndex: "attempts", width: 56 },
            ]}
            style={{ marginBottom: 20 }}
          />
        </>
      )}

      <Title level={5}>Recent deliveries</Title>
      {recent.length === 0 ? (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description="No events yet. Events appear here when something this plugin listens to happens."
        />
      ) : (
        <Table<PluginEventDelivery>
          size="small"
          rowKey={(r) => `${r.event_id}:${r.attempt}:${r.at}`}
          dataSource={recent}
          pagination={
            recent.length > 10 ? { pageSize: 10, size: "small" } : false
          }
          onRow={(row) => ({
            onClick: () => setOpen({ kind: "delivery", row }),
            style: { cursor: "pointer" },
          })}
          columns={[
            {
              title: "Time",
              key: "at",
              render: (_, r) => (
                <Text style={{ fontSize: 12 }}>{when(r.at)}</Text>
              ),
            },
            {
              title: "Event",
              key: "type",
              render: (_, r) => <Text code>{r.type}</Text>,
            },
            {
              title: "Result",
              key: "result",
              render: (_, r) => <ResultTag row={r} />,
            },
            { title: "Try", dataIndex: "attempt", width: 48 },
          ]}
        />
      )}

      <Drawer
        open={open !== null}
        onClose={() => setOpen(null)}
        width={480}
        title={
          open
            ? open.kind === "failure"
              ? open.row.event.type
              : open.row.type
            : ""
        }
      >
        {open?.kind === "delivery" ? (
          <>
            <Descriptions
              column={1}
              size="small"
              bordered
              style={{ marginBottom: 16 }}
            >
              <Descriptions.Item label="Event id">
                <Text copyable>{open.row.event_id}</Text>
              </Descriptions.Item>
              <Descriptions.Item label="Time">
                {when(open.row.at)}
              </Descriptions.Item>
              <Descriptions.Item label="Result">
                <ResultTag row={open.row} />
              </Descriptions.Item>
              <Descriptions.Item label="Try">
                {open.row.attempt}
              </Descriptions.Item>
              {open.row.tenant_id ? (
                <Descriptions.Item label="Customer">
                  {open.row.tenant_id}
                </Descriptions.Item>
              ) : null}
              {open.row.error ? (
                <Descriptions.Item label="Last error">
                  {open.row.error}
                </Descriptions.Item>
              ) : null}
            </Descriptions>
            <Text strong>Event body</Text>
            <pre
              style={{
                fontSize: 12,
                background: "#fafafa",
                padding: 12,
                borderRadius: 4,
                overflow: "auto",
              }}
            >
              {JSON.stringify(open.row.data ?? {}, null, 2)}
            </pre>
          </>
        ) : null}
        {open?.kind === "failure" ? (
          <>
            <Descriptions
              column={1}
              size="small"
              bordered
              style={{ marginBottom: 16 }}
            >
              <Descriptions.Item label="Event id">
                <Text copyable>{open.row.event.id}</Text>
              </Descriptions.Item>
              <Descriptions.Item label="Happened">
                {when(open.row.event.occurred_at)}
              </Descriptions.Item>
              <Descriptions.Item label="Failed">
                {when(open.row.failed_at)}
              </Descriptions.Item>
              <Descriptions.Item label="Tries">
                {open.row.attempts}
              </Descriptions.Item>
              <Descriptions.Item label="Last error">
                {open.row.error}
              </Descriptions.Item>
            </Descriptions>
            <Space style={{ marginBottom: 12 }}>
              <Button
                size="small"
                disabled={!activated}
                onClick={() => {
                  const id = open.row.event.id;
                  setOpen(null);
                  void doRetry([id]);
                }}
              >
                Retry
              </Button>
              <Popconfirm
                title="Discard this event?"
                okText="Discard"
                okButtonProps={{ danger: true }}
                onConfirm={() => {
                  const id = open.row.event.id;
                  setOpen(null);
                  return doDiscard([id]);
                }}
              >
                <Button size="small" danger>
                  Discard
                </Button>
              </Popconfirm>
            </Space>
            <Text strong>Event body</Text>
            <pre
              style={{
                fontSize: 12,
                background: "#fafafa",
                padding: 12,
                borderRadius: 4,
                overflow: "auto",
              }}
            >
              {JSON.stringify(open.row.event, null, 2)}
            </pre>
          </>
        ) : null}
      </Drawer>
    </div>
  );
};

export default PluginEventsPanel;
