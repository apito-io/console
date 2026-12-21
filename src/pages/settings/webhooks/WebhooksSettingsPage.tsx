import React, { useState } from "react";
import { Button, Form, Input, Modal, Select, message } from "antd";
import { Plus } from "lucide-react";
import {
  useCreateSettingsWebhookMutation,
  useDeleteSettingsWeekhookMutation,
  useGetOnlyModelsInfoQuery,
  useGetSettingsWebhooksQuery,
  type CreateSettingsWebhookMutationVariables,
  type GetSettingsWebhooksQuery,
} from "../../../generated_gql/tanstack-query";
import { useSettingsPageMeta } from "../../../contexts/SettingsPageMetaContext";
import DataTable from "../../../components/ui/DataTable";
import type { DataColumn } from "../../../components/ui/columns";
import FormDrawer from "../../../components/ui/FormDrawer";
import FormSection from "../../../components/ui/FormSection";
import RowMenu from "../../../components/ui/RowMenu";
import { EMPTY_VALUE } from "../../../lib/format";

type WebhookRow = NonNullable<NonNullable<GetSettingsWebhooksQuery["listWebHooks"]>[number]>;

/** The events the engine sends. */
const EVENTS = [
  { value: "create", label: "Created" },
  { value: "update", label: "Updated" },
  { value: "delete", label: "Deleted" },
];
const eventLabel = (event: string) =>
  EVENTS.find((option) => option.value === event)?.label ?? event;

const errorText = (error: unknown, fallback: string) =>
  error instanceof Error ? error.message : fallback;

const WebhooksSettingsPage: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [form] = Form.useForm<CreateSettingsWebhookMutationVariables>();
  const [modal, modalHolder] = Modal.useModal();

  const { data, isLoading, refetch } = useGetSettingsWebhooksQuery();
  const { data: modelsData } = useGetOnlyModelsInfoQuery();
  const { mutateAsync: createWebhook, isPending: creating } = useCreateSettingsWebhookMutation();
  const { mutateAsync: deleteWebhook } = useDeleteSettingsWeekhookMutation();

  const webhooks = (data?.listWebHooks ?? []).filter((row): row is WebhookRow => row != null);
  const modelOptions = (modelsData?.projectModelsInfo ?? [])
    .map((model) => model?.name)
    .filter((name): name is string => Boolean(name))
    .map((name) => ({ value: name, label: name }));

  const create = async (values: CreateSettingsWebhookMutationVariables) => {
    try {
      await createWebhook(values);
      message.success("Webhook added");
      setOpen(false);
      form.resetFields();
      await refetch();
    } catch (error: unknown) {
      message.error(errorText(error, "Could not add the webhook"));
    }
  };

  const confirmDelete = (row: WebhookRow) => {
    modal.confirm({
      title: `Delete “${row.name || row.url}”?`,
      content: "Your server stops getting these calls at once.",
      okText: "Delete",
      okButtonProps: { danger: true },
      onOk: async () => {
        try {
          await deleteWebhook({ id: row.id ?? "" });
          message.success("Webhook deleted");
          await refetch();
        } catch (error: unknown) {
          message.error(errorText(error, "Could not delete the webhook"));
        }
      },
    });
  };

  useSettingsPageMeta({
    title: "Webhooks",
    description: "Call your server when a record changes through the API.",
    actions: (
      <Button type="primary" icon={<Plus size={16} />} onClick={() => setOpen(true)}>
        Add webhook
      </Button>
    ),
  });

  const columns: DataColumn<WebhookRow>[] = [
    {
      title: "Name",
      key: "name",
      priority: "main",
      render: (_, row) => <span className="mono-cell-title">{row.name || EMPTY_VALUE}</span>,
    },
    { title: "Model", key: "model", width: 160, render: (_, row) => row.model || EMPTY_VALUE },
    {
      title: "When a record is",
      key: "events",
      width: 220,
      render: (_, row) =>
        (row.events ?? [])
          .filter((event): event is string => Boolean(event))
          .map(eventLabel)
          .join(", ") || EMPTY_VALUE,
    },
    { title: "URL", key: "url", ellipsis: true, render: (_, row) => row.url || EMPTY_VALUE },
    {
      title: "Runs functions",
      key: "functions",
      priority: "detail",
      render: (_, row) => (row.logic_executions ?? []).filter(Boolean).join(", ") || EMPTY_VALUE,
    },
    {
      title: "",
      key: "actions",
      width: 56,
      align: "right",
      render: (_, row) => (
        <RowMenu
          label={row.name || "webhook"}
          items={[
            { key: "delete", label: "Delete", danger: true, onClick: () => confirmDelete(row) },
          ]}
        />
      ),
    },
  ];

  return (
    <>
      {modalHolder}
      <DataTable
        columns={columns}
        dataSource={webhooks}
        rowKey={(row) => row.id ?? row._key ?? ""}
        loading={isLoading}
        pagination={{ pageSize: 20, showSizeChanger: false, hideOnSinglePage: true }}
        locale={{ emptyText: "No webhooks yet." }}
      />

      <FormDrawer
        title="Add webhook"
        open={open}
        onClose={() => {
          setOpen(false);
          form.resetFields();
        }}
        form={form}
        saving={creating}
        submitText="Add webhook"
      >
        <Form form={form} layout="vertical" onFinish={create} autoComplete="off">
          <FormSection>
            <Form.Item
              name="name"
              label="Name"
              rules={[{ required: true, message: "Enter a name" }]}
            >
              <Input placeholder="New orders" />
            </Form.Item>
            <Form.Item
              name="model"
              label="Model"
              rules={[{ required: true, message: "Choose a model" }]}
            >
              <Select showSearch options={modelOptions} placeholder="Choose one" />
            </Form.Item>
            <FormSection.Wide>
              <Form.Item
                name="events"
                label="When a record is"
                rules={[{ required: true, message: "Choose at least one" }]}
              >
                <Select mode="multiple" options={EVENTS} placeholder="Choose one or more" />
              </Form.Item>
            </FormSection.Wide>
            <FormSection.Wide>
              <Form.Item
                name="url"
                label="URL to call"
                rules={[
                  { required: true, message: "Enter the URL" },
                  { type: "url", message: "Enter a full URL, starting with https://" },
                ]}
              >
                <Input placeholder="https://example.com/webhook" />
              </Form.Item>
            </FormSection.Wide>
          </FormSection>
        </Form>
      </FormDrawer>
    </>
  );
};

export default WebhooksSettingsPage;
