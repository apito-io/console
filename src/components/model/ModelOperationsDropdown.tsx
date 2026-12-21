import React, { useState } from "react";
import { Dropdown, Button, Modal, Form, Input, message } from "antd";
import { useQueryClient } from "@tanstack/react-query";
import { canonicalizeModelName } from "../../utils/apitoNaming";
import {
  useUpdateModelMutation,
  useGetModelDetailsQuery,
  UpdateModelTypeEnum,
} from "../../generated_gql/tanstack-query";
import type { MenuProps } from "antd";
import ModelNamePreview from "./ModelNamePreview";
import { modelNameRules } from "./modelNameRules";
import DeleteConfirmModal from "../common/DeleteConfirmModal";
import { useConsoleExtensions } from "../../contexts/ConsoleExtensionsContext";
import { invalidateModelQueries } from "../../lib/schemaCache";
import { Copy, Ellipsis, Pencil, Trash2 } from "lucide-react";

interface ModelOperationsDropdownProps {
  modelName: string;
  onModelUpdated: () => void;
}

interface RenameFormData {
  newName: string;
}

interface DuplicateFormData {
  sourceModel: string;
  duplicateName: string;
}

const ModelOperationsDropdown: React.FC<ModelOperationsDropdownProps> = ({
  modelName,
  onModelUpdated,
}) => {
  const [isRenameModalVisible, setIsRenameModalVisible] = useState(false);
  const [isDuplicateModalVisible, setIsDuplicateModalVisible] = useState(false);
  const [isDeleteModalVisible, setIsDeleteModalVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [renameForm] = Form.useForm<RenameFormData>();
  const [duplicateForm] = Form.useForm<DuplicateFormData>();

  const queryClient = useQueryClient();
  const { onSchemaMutationCompleted } = useConsoleExtensions();
  const { mutateAsync: updateModelMutation } = useUpdateModelMutation();

  const handleRename = async (values: RenameFormData) => {
    setLoading(true);
    try {
      const canonicalNew = canonicalizeModelName(values.newName);
      const result = await updateModelMutation({
        model_name: modelName,
        type: UpdateModelTypeEnum.Rename,
        new_name: canonicalNew,
      });

      if (result.updateModel) {
        message.success(`Model "${modelName}" renamed to "${canonicalNew}" successfully`);
        setIsRenameModalVisible(false);
        renameForm.resetFields();
        await invalidateModelQueries(queryClient, canonicalNew);
        onModelUpdated();
        await onSchemaMutationCompleted?.();
      }
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : "Failed to rename model";
      message.error(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteSubmit = async () => {
    setLoading(true);
    try {
      const result = await updateModelMutation({
        model_name: modelName,
        type: UpdateModelTypeEnum.Delete,
      });

      if (result.updateModel) {
        message.success(`Model "${modelName}" deleted successfully`);
        setIsDeleteModalVisible(false);
        await invalidateModelQueries(queryClient);
        onModelUpdated();
        await onSchemaMutationCompleted?.();
      }
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : "Failed to delete model";
      message.error(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = () => {
    setIsDeleteModalVisible(true);
  };

  const handleDuplicateSubmit = async (values: DuplicateFormData) => {
    setLoading(true);
    try {
      const modelDetailsData = await queryClient.fetchQuery({
        queryKey: useGetModelDetailsQuery.getKey({ model_name: modelName }),
        queryFn: useGetModelDetailsQuery.fetcher({ model_name: modelName }),
      });

      const modelInfo = modelDetailsData?.projectModelsInfo?.[0];
      if (!modelInfo) {
        throw new Error("Could not fetch model details");
      }

      const dupCanonical = canonicalizeModelName(values.duplicateName);
      const result = await updateModelMutation({
        model_name: values.sourceModel,
        new_name: dupCanonical,
        type: UpdateModelTypeEnum.Duplicate,
      });

      if (result.updateModel) {
        message.success(`Model "${modelName}" duplicated as "${dupCanonical}" successfully`);
        setIsDuplicateModalVisible(false);
        duplicateForm.resetFields();
        await invalidateModelQueries(queryClient, dupCanonical);
        onModelUpdated();
        await onSchemaMutationCompleted?.();
      }
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : "Failed to duplicate model";
      message.error(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const handleDuplicate = () => {
    setIsDuplicateModalVisible(true);
  };

  const menuItems: MenuProps["items"] = [
    {
      key: "rename",
      label: "Rename",
      icon: <Pencil size={16} strokeWidth={1.75} />,
      onClick: (e) => {
        e.domEvent?.stopPropagation();
        setIsRenameModalVisible(true);
      },
    },
    {
      key: "duplicate",
      label: "Duplicate",
      icon: <Copy size={16} strokeWidth={1.75} />,
      onClick: (e) => {
        e.domEvent?.stopPropagation();
        handleDuplicate();
      },
    },
    {
      type: "divider",
    },
    {
      key: "delete",
      label: "Delete",
      icon: <Trash2 size={16} strokeWidth={1.75} />,
      danger: true,
      onClick: (e) => {
        e.domEvent?.stopPropagation();
        handleDelete();
      },
    },
  ];

  return (
    <>
      <Dropdown menu={{ items: menuItems }} trigger={["click"]} placement="bottomRight">
        <Button
          type="text"
          icon={<Ellipsis size={16} strokeWidth={1.75} />}
          aria-label={`Actions for ${modelName}`}
          onClick={(e) => e.stopPropagation()}
        />
      </Dropdown>

      <Modal
        title={`Rename “${modelName}”`}
        okText="Rename"
        width={440}
        open={isRenameModalVisible}
        onCancel={() => {
          setIsRenameModalVisible(false);
          renameForm.resetFields();
        }}
        onOk={() => renameForm.submit()}
        confirmLoading={loading}
        destroyOnHidden
      >
        <Form
          form={renameForm}
          layout="vertical"
          onFinish={handleRename}
          preserve={false}
          initialValues={{ newName: modelName }}
        >
          <Form.Item name="newName" label="New name" rules={modelNameRules}>
            <Input autoFocus />
          </Form.Item>
          <Form.Item shouldUpdate noStyle>
            {() => {
              const raw = renameForm.getFieldValue("newName") as string | undefined;
              return <ModelNamePreview rawName={raw} />;
            }}
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={`Duplicate “${modelName}”`}
        okText="Duplicate"
        width={440}
        open={isDuplicateModalVisible}
        onCancel={() => {
          setIsDuplicateModalVisible(false);
          duplicateForm.resetFields();
        }}
        onOk={() => duplicateForm.submit()}
        confirmLoading={loading}
        destroyOnHidden
      >
        <Form
          form={duplicateForm}
          layout="vertical"
          onFinish={handleDuplicateSubmit}
          preserve={false}
          initialValues={{
            sourceModel: modelName,
            duplicateName: `${modelName}_copy`,
          }}
        >
          <Form.Item name="sourceModel" hidden>
            <Input />
          </Form.Item>

          <Form.Item name="duplicateName" label="Name of the copy" rules={modelNameRules}>
            <Input autoFocus />
          </Form.Item>
        </Form>
      </Modal>

      <DeleteConfirmModal
        isVisible={isDeleteModalVisible}
        setIsVisible={setIsDeleteModalVisible}
        loader={loading}
        title={`Delete “${modelName}”?`}
        description="The model and all of its records are removed. This can't be undone."
        handleModelConfirm={() => void handleDeleteSubmit()}
      />
    </>
  );
};

export default ModelOperationsDropdown;
