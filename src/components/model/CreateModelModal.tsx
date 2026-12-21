import React from "react";
import { Checkbox, Form, Input, Modal, message } from "antd";
import { useQueryClient } from "@tanstack/react-query";
import { canonicalizeModelName } from "../../utils/apitoNaming";
import { useCreateModelMutation } from "../../generated_gql/tanstack-query";
import { useTourTracking } from "../../hooks/useTourTracking";
import ModelNamePreview from "./ModelNamePreview";
import { modelNameRules } from "./modelNameRules";
import { useConsoleExtensions } from "../../contexts/ConsoleExtensionsContext";
import { invalidateModelQueries } from "../../lib/schemaCache";
import { captureConsoleEvent } from "../../lib/consoleAnalytics";
import { useAuth } from "../../contexts/AuthContext";

interface CreateModelModalProps {
  visible: boolean;
  onCancel: () => void;
  onSuccess: () => void;
}

interface CreateModelFormData {
  name: string;
  singleRecord: boolean;
  isCommonModel: boolean;
}

const CreateModelModal: React.FC<CreateModelModalProps> = ({ visible, onCancel, onSuccess }) => {
  const [form] = Form.useForm<CreateModelFormData>();
  const queryClient = useQueryClient();
  const { trackModelCreated } = useTourTracking();
  const { decodeTokenData } = useAuth();
  const { onSchemaMutationCompleted } = useConsoleExtensions();
  const { mutateAsync: createModelMutation, isPending: loading } = useCreateModelMutation();

  const handleSubmit = async (values: CreateModelFormData) => {
    try {
      const canonicalName = canonicalizeModelName(values.name);
      const result = await createModelMutation({
        name: canonicalName,
        single_record: values.singleRecord || false,
        is_common_model: values.isCommonModel || false,
      });

      if (result.addModelToProject) {
        message.success(`Model "${canonicalName}" created successfully`);
        await invalidateModelQueries(queryClient);
        form.resetFields();

        localStorage.removeItem("tour-waiting-for-model");
        trackModelCreated();
        captureConsoleEvent("model_created", {
          project_id: decodeTokenData()?.project_id || "",
          field_count: 0,
        });

        onSuccess();
        await onSchemaMutationCompleted?.();
      }
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : "Failed to create model";
      message.error(errorMessage);
    }
  };

  const handleCancel = () => {
    form.resetFields();

    if (localStorage.getItem("tour-waiting-for-model") === "true") {
      localStorage.removeItem("tour-waiting-for-model");
      sessionStorage.setItem("tour-should-restart", "true");
    }

    onCancel();
  };

  return (
    <Modal
      title="New model"
      okText="Create"
      open={visible}
      onCancel={handleCancel}
      onOk={() => form.submit()}
      confirmLoading={loading}
      destroyOnHidden
      width={440}
    >
      <Form
        form={form}
        layout="vertical"
        onFinish={handleSubmit}
        preserve={false}
        initialValues={{ singleRecord: false, isCommonModel: false }}
      >
        <Form.Item name="name" label="Name" rules={modelNameRules}>
          <Input placeholder="Food order" autoFocus />
        </Form.Item>
        <Form.Item shouldUpdate noStyle>
          {() => {
            const raw = form.getFieldValue("name") as string | undefined;
            return <ModelNamePreview rawName={raw} />;
          }}
        </Form.Item>

        <Form.Item
          name="singleRecord"
          valuePropName="checked"
          extra="For settings and other things there is only one of."
        >
          <Checkbox>Holds only one record</Checkbox>
        </Form.Item>

        <Form.Item
          name="isCommonModel"
          valuePropName="checked"
          extra="Every tenant sees the same records, such as a global catalog."
        >
          <Checkbox>Shared by the whole project</Checkbox>
        </Form.Item>
      </Form>
    </Modal>
  );
};

export default CreateModelModal;
