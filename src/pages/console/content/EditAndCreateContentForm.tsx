import React, { useEffect, useState } from "react";
import { Alert, Button, Form, Skeleton, Tabs, Tag, Typography, message } from "antd";
import {
  useGetModelDetailsQuery,
  useGetSingleDataQuery,
  useCreateModelDataMutation,
  useUpdateSingleDataMutation,
} from "../../../generated_gql/tanstack-query";
import DynamicFormGenerator from "../../../components/forms/DynamicFormGenerator";
import { useTourTracking } from "../../../hooks/useTourTracking";
import FormDrawer from "../../../components/ui/FormDrawer";
import ConsoleCard from "../../../components/console/ConsoleCard";
import { formatDate } from "../../../lib/format";
import "../../../components/console/ConsoleShell.css";

interface EditAndCreateContentFormProps {
  contentData?: {
    model: string;
    id?: string;
    action: "create" | "edit";
    [key: string]: unknown;
  };
  formType: "create" | "edit";
  onContentCreated?: () => void;
  onContentEdited?: () => void;
  /** Shows the form in a side panel. Without it the form is part of the page. */
  drawer?: { open: boolean; onClose: () => void };
}

const EditAndCreateContentForm: React.FC<EditAndCreateContentFormProps> = ({
  contentData,
  formType,
  onContentCreated,
  onContentEdited,
  drawer,
}) => {
  const [form] = Form.useForm();
  const [activeLocale, setActiveLocale] = useState<string>("en");
  const [submitType, setSubmitType] = useState<"publish" | "draft">("publish");
  const [formErrors, setFormErrors] = useState<string[]>([]);
  const { trackContentAdded } = useTourTracking();

  const modelName = contentData?.model || "";
  const contentId = contentData?.id;
  const isEdit = formType === "edit" && contentId;

  const {
    data: formGenerationData,
    isLoading: formGenerationLoading,
    error: formGenerationError,
  } = useGetModelDetailsQuery({ model_name: modelName }, { enabled: Boolean(modelName) });

  const {
    data: formData,
    isLoading: formDataLoading,
    error: formDataError,
  } = useGetSingleDataQuery(
    {
      _id: contentId ?? "",
      model: modelName,
      local: activeLocale,
      revision: false,
      single_page_data: false,
    },
    { enabled: Boolean(isEdit && contentId && modelName) },
  );

  const { mutateAsync: createData, isPending: createLoading } = useCreateModelDataMutation({
    onSuccess: () => {
      message.success("Record created");
      trackContentAdded();
      onContentCreated?.();
    },
    onError: (error) => {
      message.error(
        `Failed to create ${modelName}: ${
          error instanceof Error ? error.message : "Create failed"
        }`,
      );
    },
  });

  const { mutateAsync: updateData, isPending: updateLoading } = useUpdateSingleDataMutation({
    onSuccess: () => {
      message.success(submitType === "draft" ? "Draft saved" : "Record published");
      onContentEdited?.();
    },
    onError: (error) => {
      message.error(
        `Failed to update ${modelName}: ${
          error instanceof Error ? error.message : "Update failed"
        }`,
      );
    },
  });

  useEffect(() => {
    if (formData?.getSingleData?.data && isEdit) {
      const initialValues = {
        form: formData.getSingleData.data,
      };

      form.setFieldsValue(initialValues);
    }
  }, [formData, form, isEdit]);

  const modelInfo = formGenerationData?.projectModelsInfo?.[0];
  const fields = (modelInfo as any)?.fields || [];
  const locales = (modelInfo as any)?.locals || ["en"];

  const onUpdate = async ({ status }: { status: string }) => {
    try {
      const { form: newFormData } = await form.validateFields();

      setFormErrors([]);

      if (isEdit) {
        await updateData({
          _id: formData?.getSingleData?._key || contentId || "",
          model_name: modelName,
          local: activeLocale,
          payload: newFormData,
          status,
          single_page_data: Boolean(contentData?.single_page_data),
        });
      } else {
        await createData({
          model_name: modelName,
          local: activeLocale,
          payload: newFormData,
          status,
        });
      }
    } catch (error: any) {
      if (error.errorFields) {
        const errors = error.errorFields
          .map((field: any) => field.errors?.join(", ") || "Validation error")
          .filter(Boolean);
        setFormErrors(errors);
        form.scrollToField(error.errorFields[0]?.name, { block: "center" });
      } else {
        console.error("Form submission error:", error);
      }
    }
  };

  const handleSubmit = async () => {
    await onUpdate({ status: "published" });
  };

  const handleSaveDraft = async () => {
    await onUpdate({ status: "draft" });
  };

  const saving = createLoading || updateLoading;
  const loadError = formGenerationError || (isEdit ? formDataError : null);

  const renderBody = () => {
    if (formGenerationLoading || (isEdit && formDataLoading)) return <Skeleton active />;
    if (loadError) {
      return (
        <Alert
          type="error"
          showIcon
          title="The record could not be loaded"
          description={loadError instanceof Error ? loadError.message : undefined}
        />
      );
    }
    if (!fields.length) {
      return (
        <Alert type="info" showIcon title={`Add fields to ${modelName} before adding records.`} />
      );
    }
    return (
      <Form
        form={form}
        layout="vertical"
        validateMessages={{
          required: "${label} is required",
          types: {
            email: "${label} is not a valid email",
            number: "${label} is not a valid number",
          },
        }}
      >
        {formErrors.length > 0 ? (
          <Alert
            type="error"
            showIcon
            className="console-mb-md"
            title="Not saved yet"
            description={formErrors.join(". ")}
          />
        ) : null}
        {locales.length > 1 ? (
          <Tabs
            activeKey={activeLocale}
            onChange={setActiveLocale}
            items={locales.map((locale: string) => ({ key: locale, label: locale.toUpperCase() }))}
          />
        ) : null}
        <DynamicFormGenerator fields={fields} form={form} disabled={saving} />
      </Form>
    );
  };

  const record = formData?.getSingleData;
  const meta = record?.meta;
  const status = meta?.status || "draft";
  const history = [
    meta?.created_at
      ? `Created ${formatDate(meta.created_at)}${
          meta.created_by?.first_name ? ` by ${meta.created_by.first_name}` : ""
        }`
      : "",
    meta?.updated_at
      ? `Edited ${formatDate(meta.updated_at)}${
          meta.last_modified_by?.first_name ? ` by ${meta.last_modified_by.first_name}` : ""
        }`
      : "",
  ].filter(Boolean);

  const facts =
    isEdit && record ? (
      <>
        {history.length > 0 ? <div>{history.join(" · ")}</div> : null}
        <Typography.Text type="secondary" copyable={{ text: record._key || record.id || "" }}>
          ID {record._key || record.id}
        </Typography.Text>
      </>
    ) : undefined;

  const ready = fields.length > 0 && !loadError && !formGenerationLoading;
  const actions = (
    <div className="form-drawer__footer">
      <Button
        loading={submitType === "draft" && saving}
        disabled={!ready || saving}
        onClick={() => {
          setSubmitType("draft");
          void handleSaveDraft();
        }}
      >
        Save draft
      </Button>
      <Button
        type="primary"
        loading={submitType === "publish" && saving}
        disabled={!ready || saving}
        onClick={() => {
          setSubmitType("publish");
          void handleSubmit();
        }}
      >
        Publish
      </Button>
    </div>
  );

  const statusTag = isEdit ? (
    <Tag color={status === "published" ? "green" : "orange"} className="console-capitalize">
      {status}
    </Tag>
  ) : null;

  if (drawer) {
    return (
      <FormDrawer
        open={drawer.open}
        onClose={drawer.onClose}
        form={form}
        saving={saving}
        width={720}
        title={
          <>
            {isEdit ? "Edit" : "New"} {modelName} {statusTag}
          </>
        }
        description={facts}
        footer={actions}
      >
        {renderBody()}
      </FormDrawer>
    );
  }

  return (
    <ConsoleCard title={statusTag ?? "New record"} extra={actions}>
      {facts ? <div className="console-mb-md">{facts}</div> : null}
      {renderBody()}
    </ConsoleCard>
  );
};

export default EditAndCreateContentForm;
