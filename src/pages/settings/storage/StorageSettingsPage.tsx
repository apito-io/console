import React, { useEffect, useMemo } from "react";
import { Button, Checkbox, Form, Input, Radio, message } from "antd";
import { useAuth } from "../../../contexts/AuthContext";
import {
  useGetProjectStorageQuery,
  useUpdateProjectStorageSettingsMutation,
} from "../../../generated_gql/tanstack-query";
import { settingsKeys } from "../../../lib/queryKeys";
import { useQueryClient } from "@tanstack/react-query";
import { ConsoleCard } from "../../../components/console";
import FormSection from "../../../components/ui/FormSection";
import { useSettingsPageMeta } from "../../../contexts/SettingsPageMetaContext";

type StorageMode = "free" | "custom";

type StorageSettingsPayload = {
  use_free_cloud_storage: boolean;
  endpoint?: string | null;
  region?: string | null;
  bucket?: string | null;
  access_key_id?: string | null;
  has_secret_access_key: boolean;
  public_base_url?: string | null;
  force_path_style?: boolean | null;
};

type UpdateProjectStorageInput = {
  use_free_cloud_storage?: boolean | null;
  endpoint?: string | null;
  region?: string | null;
  bucket?: string | null;
  access_key_id?: string | null;
  secret_access_key?: string | null;
  public_base_url?: string | null;
  force_path_style?: boolean | null;
};

const StorageSettingsPage: React.FC = () => {
  const [form] = Form.useForm();
  const queryClient = useQueryClient();
  const { decodeTokenData } = useAuth();
  const tokenData = decodeTokenData();
  const projectId = tokenData?.project_id ?? "";

  const { data, isLoading: loading } = useGetProjectStorageQuery(
    { _id: projectId },
    { enabled: Boolean(projectId) },
  );

  const { mutateAsync: saveSettings, isPending: saving } = useUpdateProjectStorageSettingsMutation({
    onSuccess: () => {
      message.success("Storage settings saved");
      void queryClient.invalidateQueries({
        queryKey: settingsKeys.storage(),
      });
      if (projectId) {
        void queryClient.invalidateQueries({
          queryKey: useGetProjectStorageQuery.getKey({ _id: projectId }),
        });
      }
    },
    onError: (e) =>
      message.error(e instanceof Error ? e.message : "Failed to save storage settings"),
  });

  const snapshot = data?.getProject?.storage_settings as StorageSettingsPayload | undefined;

  const initial = useMemo(() => {
    const useFree = snapshot?.use_free_cloud_storage ?? true;
    return {
      storage_mode: (useFree ? "free" : "custom") as StorageMode,
      endpoint: snapshot?.endpoint ?? "",
      region: snapshot?.region ?? "",
      bucket: snapshot?.bucket ?? "",
      access_key_id: snapshot?.access_key_id ?? "",
      public_base_url: snapshot?.public_base_url ?? "",
      force_path_style: Boolean(snapshot?.force_path_style),
    };
  }, [snapshot]);

  useEffect(() => {
    form.setFieldsValue(initial);
  }, [form, initial]);

  const storageMode = Form.useWatch("storage_mode", form) as StorageMode | undefined;
  const isFreeMode = storageMode !== "custom";

  const onFinish = async (values: Record<string, unknown>) => {
    const mode = String(values.storage_mode || "free") as StorageMode;
    const useFree = mode === "free";

    if (useFree) {
      await saveSettings({
        input: { use_free_cloud_storage: true },
      });
      return;
    }

    const endpoint = String(values.endpoint ?? "").trim();
    const bucket = String(values.bucket ?? "").trim();
    const accessKeyId = String(values.access_key_id ?? "").trim();
    const secret = String(values.secret_access_key ?? "").trim();

    if (!endpoint || !bucket || !accessKeyId) {
      message.error("Endpoint, bucket, and access key are required for custom storage.");
      return;
    }
    if (!snapshot?.has_secret_access_key && !secret) {
      message.error("Secret access key is required for first-time custom storage setup.");
      return;
    }

    const input: UpdateProjectStorageInput = {
      use_free_cloud_storage: false,
      endpoint,
      bucket,
      access_key_id: accessKeyId,
      region: String(values.region ?? "").trim() || null,
      public_base_url: String(values.public_base_url ?? "").trim() || null,
      force_path_style: Boolean(values.force_path_style),
    };
    if (secret !== "") {
      input.secret_access_key = secret;
    }
    await saveSettings({ input });
  };

  useSettingsPageMeta({
    title: "Storage",
    description: "Where uploaded files are kept.",
    actions: (
      <Button type="primary" onClick={() => form.submit()} loading={saving}>
        Save
      </Button>
    ),
  });

  return (
    <ConsoleCard>
      <Form form={form} layout="vertical" onFinish={onFinish} disabled={loading && !snapshot}>
        <FormSection>
          <FormSection.Wide>
            <Form.Item
              name="storage_mode"
              label="Keep files in"
              extra={isFreeMode ? "Up to 500 MB per project. Nothing to set up." : undefined}
            >
              <Radio.Group
                options={[
                  { value: "free", label: "Apito storage (free)" },
                  { value: "custom", label: "My own S3 storage" },
                ]}
              />
            </Form.Item>
          </FormSection.Wide>
        </FormSection>
        {isFreeMode ? null : (
          <>
            <FormSection title="Your storage">
              <FormSection.Wide>
                <Form.Item
                  name="endpoint"
                  label="Endpoint"
                  rules={[{ required: true, message: "Enter the endpoint" }]}
                >
                  <Input placeholder="https://s3.amazonaws.com" />
                </Form.Item>
              </FormSection.Wide>
              <Form.Item
                name="bucket"
                label="Bucket"
                rules={[{ required: true, message: "Enter the bucket" }]}
              >
                <Input placeholder="my-uploads" />
              </Form.Item>
              <Form.Item name="region" label="Region">
                <Input placeholder="us-east-1" />
              </Form.Item>
              <Form.Item
                name="access_key_id"
                label="Access key ID"
                rules={[{ required: true, message: "Enter the access key" }]}
              >
                <Input autoComplete="off" />
              </Form.Item>
              <Form.Item
                name="secret_access_key"
                label="Secret access key"
                rules={
                  snapshot?.has_secret_access_key
                    ? []
                    : [{ required: true, message: "Enter the secret key" }]
                }
                extra={
                  snapshot?.has_secret_access_key ? "Leave empty to keep the saved one." : undefined
                }
              >
                <Input.Password autoComplete="new-password" />
              </Form.Item>
            </FormSection>
            <FormSection advanced>
              <FormSection.Wide>
                <Form.Item name="public_base_url" label="Public address of the files">
                  <Input placeholder="https://cdn.example.com" />
                </Form.Item>
              </FormSection.Wide>
              <FormSection.Wide>
                <Form.Item
                  name="force_path_style"
                  valuePropName="checked"
                  extra="MinIO and some other providers need this."
                >
                  <Checkbox>Put the bucket name in the path</Checkbox>
                </Form.Item>
              </FormSection.Wide>
            </FormSection>
          </>
        )}
      </Form>
    </ConsoleCard>
  );
};

export default StorageSettingsPage;
