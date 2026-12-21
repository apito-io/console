import React, { useEffect, useState } from "react";
import { Alert, Form, Input, Modal, Select, message } from "antd";
import {
  Field_Operation_Type_Enum,
  useModelFieldOperationMutation,
} from "../../generated_gql/tanstack-query";
import type { FieldInfo } from "../../types/model";
import { buildDuplicateIdentifier, buildFieldIdentifier } from "../../utils/identifierBuilder";
import DeleteConfirmModal from "../common/DeleteConfirmModal";

export interface FieldOperation {
  type: "rename" | "duplicate" | "delete" | "changeType";
  field: FieldInfo;
}

interface FieldOperationDialogsProps {
  operation: FieldOperation | null;
  modelName: string;
  singlePage: boolean;
  onClose: () => void;
  onDone: () => Promise<void> | void;
}

const FIELD_TYPES = [
  { value: "text", label: "Text" },
  { value: "multiline", label: "Rich text" },
  { value: "number", label: "Number" },
  { value: "boolean", label: "Yes or no" },
  { value: "date", label: "Date and time" },
  { value: "media", label: "File" },
  { value: "list", label: "List" },
  { value: "object", label: "Object" },
  { value: "repeated", label: "List of objects" },
];

const labelRules = [
  { required: true, message: "Enter a label" },
  { min: 2, message: "Use at least 2 characters" },
  { max: 50, message: "Use at most 50 characters" },
];

/** Rename, duplicate, change type and delete: the small dialogs of one field. */
const FieldOperationDialogs: React.FC<FieldOperationDialogsProps> = ({
  operation,
  modelName,
  singlePage,
  onClose,
  onDone,
}) => {
  const [form] = Form.useForm<{ label?: string; fieldType?: string }>();
  const [saving, setSaving] = useState(false);
  const { mutateAsync: runOperation } = useModelFieldOperationMutation();
  // Kept while the dialog fades out, so its text does not change on the way.
  const [last, setLast] = useState<FieldOperation | null>(operation);
  if (operation && operation !== last) setLast(operation);

  const type = last?.type;
  const field = last?.field;
  const name = field?.label || field?.identifier || "";
  const startLabel = type === "duplicate" ? `${name}_copy` : name;

  useEffect(() => {
    if (!operation) return;
    form.resetFields();
    form.setFieldsValue({
      label: startLabel,
      fieldType: operation.field.field_type || "text",
    });
  }, [operation, startLabel, form]);

  const run = async (
    operationType: Field_Operation_Type_Enum,
    extra: { new_name?: string; changed_type?: string },
    success: string,
  ) => {
    if (!field) return;
    setSaving(true);
    try {
      await runOperation({
        type: operationType,
        model_name: modelName,
        field_name: field.identifier || "",
        parent_field: field.parent_field,
        single_page_model: singlePage,
        ...extra,
      });
      message.success(success);
      onClose();
      await onDone();
    } catch (error: unknown) {
      const text = error instanceof Error ? error.message : "That did not work";
      if (operationType === Field_Operation_Type_Enum.Delete) message.error(text);
      else
        form.setFields([{ name: type === "changeType" ? "fieldType" : "label", errors: [text] }]);
    } finally {
      setSaving(false);
    }
  };

  const submit = (values: { label?: string; fieldType?: string }) => {
    const label = values.label ?? "";
    const untouched = label === startLabel;
    if (type === "rename") {
      void run(
        Field_Operation_Type_Enum.Rename,
        { new_name: untouched ? buildFieldIdentifier(label) : label },
        `“${name}” is now “${label}”`,
      );
    } else if (type === "duplicate") {
      void run(
        Field_Operation_Type_Enum.Duplicate,
        { new_name: untouched ? buildDuplicateIdentifier(label) : label },
        `“${name}” copied to “${label}”`,
      );
    } else if (type === "changeType") {
      void run(
        Field_Operation_Type_Enum.ChangeType,
        { changed_type: values.fieldType },
        `The type of “${name}” changed`,
      );
    }
  };

  const text = {
    rename: { title: `Rename “${name}”`, ok: "Rename" },
    duplicate: { title: `Duplicate “${name}”`, ok: "Duplicate" },
    changeType: { title: `Change the type of “${name}”`, ok: "Change type" },
    delete: { title: "", ok: "" },
  }[type ?? "rename"];

  return (
    <>
      <Modal
        title={text.title}
        open={!!operation && operation.type !== "delete"}
        width={440}
        okText={text.ok}
        okButtonProps={{ danger: type === "changeType" }}
        confirmLoading={saving}
        onOk={() => form.submit()}
        onCancel={onClose}
        forceRender
      >
        <Form form={form} layout="vertical" onFinish={submit}>
          {type === "rename" ? (
            <Alert
              type="warning"
              showIcon
              className="console-mb-md"
              title="Apps that use the old name stop getting this field."
            />
          ) : null}
          {type === "changeType" ? (
            <>
              <Alert
                type="warning"
                showIcon
                className="console-mb-md"
                title="This deletes everything stored in the field, and its rules."
              />
              <Form.Item
                name="fieldType"
                label="New type"
                rules={[{ required: true, message: "Choose a type" }]}
              >
                <Select options={FIELD_TYPES} />
              </Form.Item>
            </>
          ) : (
            <Form.Item name="label" label="Label" rules={labelRules}>
              <Input />
            </Form.Item>
          )}
        </Form>
      </Modal>
      <DeleteConfirmModal
        isVisible={operation?.type === "delete"}
        setIsVisible={(visible) => {
          if (!visible) onClose();
        }}
        loader={saving}
        title={`Delete “${name}”?`}
        description="The field and everything stored in it are removed. This can't be undone."
        handleModelConfirm={() =>
          void run(Field_Operation_Type_Enum.Delete, {}, `“${name}” deleted`)
        }
      />
    </>
  );
};

export default FieldOperationDialogs;
