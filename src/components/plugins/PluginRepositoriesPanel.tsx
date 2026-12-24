import React, { useState } from "react";
import {
  Alert,
  Button,
  Form,
  Input,
  Popconfirm,
  Select,
  Space,
  Switch,
  Tag,
  Typography,
  message,
} from "antd";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import DataTable from "../ui/DataTable";
import type { DataColumn } from "../ui/columns";
import FormDrawer from "../ui/FormDrawer";
import FormSection from "../ui/FormSection";
import {
  checkPluginRepository,
  createPluginRepository,
  deletePluginRepository,
  fetchPluginRepositories,
  updatePluginRepository,
  type PluginRepository,
  type PluginRepositoryInput,
  type PluginRepositoryKind,
} from "../../services/pluginCatalog";

const { Text } = Typography;

const KIND_OPTIONS: { value: PluginRepositoryKind; label: string }[] = [
  { value: "community", label: "Community" },
  { value: "third_party", label: "Third party" },
  { value: "private", label: "Private (token required)" },
];

const KIND_LABEL: Record<string, string> = {
  official: "Official",
  community: "Community",
  third_party: "Third party",
  private: "Private",
};

type Row = PluginRepository & { official?: boolean };

type FormValues = {
  url: string;
  name?: string;
  kind: PluginRepositoryKind;
  token?: string;
  enabled: boolean;
  include_prereleases: boolean;
};

function errorText(err: unknown): string {
  const data = (
    err as { response?: { data?: { message?: string; error?: string } } }
  )?.response?.data;
  return (
    data?.message ||
    data?.error ||
    (err instanceof Error ? err.message : "Request failed")
  );
}

/**
 * Plugin repositories: the signed official catalog plus GitHub repositories whose releases carry
 * a plugin built by their own CI. A pushed tag appears here and under Updates; no redeploy.
 */
const PluginRepositoriesPanel: React.FC = () => {
  const queryClient = useQueryClient();
  const [form] = Form.useForm<FormValues>();
  const [editing, setEditing] = useState<PluginRepository | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const kind = Form.useWatch("kind", form);

  const reposQuery = useQuery({
    queryKey: ["system-plugin-repositories"],
    queryFn: () => fetchPluginRepositories(false),
  });

  const refreshAll = async () => {
    await queryClient.invalidateQueries({
      queryKey: ["system-plugin-repositories"],
    });
    await queryClient.invalidateQueries({
      queryKey: ["system-plugin-catalog"],
    });
  };

  const openCreate = () => {
    setEditing(null);
    form.setFieldsValue({
      url: "",
      name: "",
      kind: "community",
      token: "",
      enabled: true,
      include_prereleases: false,
    });
    setDrawerOpen(true);
  };

  const openEdit = (repo: PluginRepository) => {
    setEditing(repo);
    form.setFieldsValue({
      url: repo.url,
      name: repo.name,
      kind: repo.kind,
      token: "",
      enabled: repo.enabled,
      include_prereleases: Boolean(repo.include_prereleases),
    });
    setDrawerOpen(true);
  };

  const save = async (values: FormValues) => {
    const input: PluginRepositoryInput = {
      name: values.name?.trim() || undefined,
      kind: values.kind,
      enabled: values.enabled,
      include_prereleases: values.include_prereleases,
      // An empty token field keeps the saved token.
      ...(values.token?.trim() ? { token: values.token.trim() } : {}),
    };
    setSaving(true);
    try {
      const saved = editing
        ? await updatePluginRepository(editing.id, input)
        : await createPluginRepository({ ...input, url: values.url.trim() });
      if (saved?.error) {
        message.warning(`Saved, but GitHub answered: ${saved.error}`);
      } else {
        message.success(
          saved?.latest_version
            ? `Saved: ${saved.plugin_id} v${saved.latest_version} found`
            : "Repository saved",
        );
      }
      setDrawerOpen(false);
      await refreshAll();
    } catch (err) {
      message.error(errorText(err));
    } finally {
      setSaving(false);
    }
  };

  const run = async (id: string, fn: () => Promise<unknown>, done: string) => {
    setBusyId(id);
    try {
      await fn();
      message.success(done);
      await refreshAll();
    } catch (err) {
      message.error(errorText(err));
    } finally {
      setBusyId(null);
    }
  };

  /** Test says what GitHub answered, not just that it ran. */
  const test = async (id: string) => {
    setBusyId(id);
    try {
      const repo = await checkPluginRepository(id);
      if (repo?.error) {
        message.warning(`GitHub answered: ${repo.error}`);
      } else {
        message.success(
          repo?.latest_version
            ? `${repo.plugin_id} v${repo.latest_version} is the latest release`
            : "No release found yet",
        );
      }
      await refreshAll();
    } catch (err) {
      message.error(errorText(err));
    } finally {
      setBusyId(null);
    }
  };

  const official = reposQuery.data?.official;
  const rows: Row[] = [
    ...(official
      ? [
          {
            id: "official",
            name: "Apito official catalog",
            kind: "community" as PluginRepositoryKind,
            url: official.url,
            enabled: official.enabled,
            has_token: false,
            error: official.error,
            official: true,
          },
        ]
      : []),
    ...(reposQuery.data?.repositories ?? []),
  ];

  const columns: DataColumn<Row>[] = [
    {
      title: "Repository",
      key: "name",
      priority: "main",
      render: (_, r) => (
        <Space orientation="vertical" size={0}>
          <Text strong>{r.name}</Text>
          <Text type="secondary" className="mono-cell-subtitle">
            {r.url}
          </Text>
        </Space>
      ),
    },
    {
      title: "Kind",
      key: "kind",
      width: 140,
      priority: "secondary",
      render: (_, r) => (
        <Space size={4} wrap>
          <Tag>{r.official ? "Official" : KIND_LABEL[r.kind] || r.kind}</Tag>
          {r.official ? <Tag>Default</Tag> : null}
          {r.has_token ? <Tag>Token {r.token_hint}</Tag> : null}
        </Space>
      ),
    },
    {
      title: "Status",
      key: "status",
      priority: "main",
      render: (_, r) => {
        if (!r.enabled) return <Tag>Off</Tag>;
        if (r.error) return <Text type="danger">{r.error}</Text>;
        if (r.official) return <Tag color="success">Signed catalog</Tag>;
        if (r.latest_version) {
          return (
            <Space orientation="vertical" size={0}>
              <Text>
                {r.plugin_id} <Tag color="success">v{r.latest_version}</Tag>
              </Text>
              {r.checked_at ? (
                <Text type="secondary" className="mono-cell-subtitle">
                  checked {new Date(r.checked_at).toLocaleString()}
                </Text>
              ) : null}
            </Space>
          );
        }
        return <Text type="secondary">Not checked yet</Text>;
      },
    },
    {
      title: "",
      key: "actions",
      align: "right",
      width: 240,
      render: (_, r) =>
        r.official ? null : (
          <Space size={4}>
            <Button
              size="small"
              loading={busyId === r.id}
              onClick={() => void test(r.id)}
            >
              Test
            </Button>
            <Button size="small" onClick={() => openEdit(r)}>
              Edit
            </Button>
            <Popconfirm
              title="Remove this repository?"
              description="Plugins installed from it stay installed, but get no more updates."
              okText="Remove"
              okButtonProps={{ danger: true }}
              onConfirm={() =>
                void run(
                  r.id,
                  () => deletePluginRepository(r.id),
                  "Repository removed",
                )
              }
            >
              <Button size="small" danger>
                Remove
              </Button>
            </Popconfirm>
          </Space>
        ),
    },
  ];

  return (
    <>
      <DataTable<Row>
        title="Repositories"
        extra={
          <Space>
            <Button
              onClick={() =>
                void run(
                  "refresh",
                  () => fetchPluginRepositories(true),
                  "Repositories checked",
                )
              }
              loading={busyId === "refresh"}
            >
              Check for updates
            </Button>
            <Button
              type="primary"
              icon={<Plus size={14} />}
              onClick={openCreate}
            >
              Add repository
            </Button>
          </Space>
        }
        rowKey={(r) => r.id}
        loading={reposQuery.isLoading}
        dataSource={rows}
        columns={columns}
        pagination={false}
      />
      {reposQuery.error ? (
        <Alert
          type="error"
          showIcon
          title="Repositories not loaded"
          description={errorText(reposQuery.error)}
        />
      ) : null}

      <FormDrawer
        open={drawerOpen}
        title={editing ? `Edit ${editing.name}` : "Add repository"}
        description="A GitHub repository whose tags publish a plugin release (zips per platform and a checksums file)."
        onClose={() => setDrawerOpen(false)}
        form={form}
        saving={saving}
        submitText={editing ? "Save" : "Add"}
      >
        <Form form={form} layout="vertical" onFinish={(v) => void save(v)}>
          <FormSection>
            <FormSection.Wide>
              <Form.Item
                name="url"
                label="GitHub repository"
                rules={[
                  { required: true, message: "Enter the repository URL" },
                  {
                    pattern: /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/?$/,
                    message: "Use https://github.com/<owner>/<repo>",
                  },
                ]}
              >
                <Input
                  placeholder="https://github.com/owner/plugin-repo"
                  disabled={Boolean(editing)}
                />
              </Form.Item>
            </FormSection.Wide>
            <Form.Item name="name" label="Name">
              <Input placeholder="owner/repo" />
            </Form.Item>
            <Form.Item name="kind" label="Kind">
              <Select options={KIND_OPTIONS} />
            </Form.Item>
            <FormSection.Wide>
              <Form.Item
                name="token"
                label={
                  kind === "private" ? "Read token" : "Read token (optional)"
                }
                rules={
                  kind === "private" && !editing?.has_token
                    ? [
                        {
                          required: true,
                          message: "A private repository needs a read token",
                        },
                      ]
                    : []
                }
                extra={
                  editing?.has_token
                    ? `Saved token ${editing.token_hint ?? ""}. Leave empty to keep it.`
                    : "GitHub fine-grained token with read-only Contents access to this repository. Stored encrypted; never shown again."
                }
              >
                <Input.Password autoComplete="off" placeholder="github_pat_…" />
              </Form.Item>
            </FormSection.Wide>
            <Form.Item name="enabled" label="Enabled" valuePropName="checked">
              <Switch />
            </Form.Item>
            <Form.Item
              name="include_prereleases"
              label="Include pre-releases"
              valuePropName="checked"
            >
              <Switch />
            </Form.Item>
          </FormSection>
        </Form>
      </FormDrawer>
    </>
  );
};

export default PluginRepositoriesPanel;
