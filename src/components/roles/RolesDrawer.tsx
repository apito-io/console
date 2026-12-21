import React, { useEffect, useMemo } from "react";
import { Alert, Form, Input } from "antd";
import type { RolesDrawerProps, RoleFormData } from "../../types/roles";
import { normalizeApiPermissions } from "../../types/roles";
import { seedPermissions } from "../../lib/apiPermissions";
import FormDrawer from "../ui/FormDrawer";
import FormSection from "../ui/FormSection";
import ApiPermissionsTable from "./ApiPermissionsTable";
import LogicPermissionsSection from "./LogicPermissionsSection";

const RolesDrawer: React.FC<RolesDrawerProps> = ({
  visible,
  onClose,
  roleKey,
  rolesData,
  permissionsData,
  onSubmit,
  loading,
}) => {
  const [form] = Form.useForm<RoleFormData>();

  const isEditMode = roleKey !== null;
  const existingRole = roleKey ? rolesData?.currentProject?.roles?.[roleKey] : null;
  const isSystemGenerated = Boolean(existingRole?.system_generated);
  const isAdminRole = Boolean(existingRole?.is_admin);
  const formLocked = isSystemGenerated || isAdminRole;

  const models = useMemo(
    () =>
      (permissionsData?.listPermissionsAndScopes?.models || []).filter(
        (m): m is string => m !== null,
      ),
    [permissionsData],
  );
  const functions = useMemo(
    () =>
      (permissionsData?.listPermissionsAndScopes?.functions || []).filter(
        (f): f is string => f !== null,
      ),
    [permissionsData],
  );

  useEffect(() => {
    if (!visible) return;
    form.resetFields();
    // A custom role lists its models one by one. The engine ignores `*` on it.
    const existing = normalizeApiPermissions(existingRole?.api_permissions);
    delete existing["*"];
    form.setFieldsValue({
      name: isEditMode ? (roleKey ?? "") : "",
      logic_executions: (existingRole?.logic_executions || []).filter(
        (f: string | null): f is string => f !== null,
      ),
      api_permissions: seedPermissions(models, existing),
    });
  }, [visible, isEditMode, roleKey, existingRole, form, models]);

  const handleSubmit = async (values: RoleFormData) => {
    if (formLocked) return;
    try {
      await onSubmit({
        ...values,
        is_admin: false,
        api_permissions: normalizeApiPermissions(values.api_permissions),
      });
    } catch (error) {
      console.error("Error submitting role:", error);
    }
  };

  return (
    <FormDrawer
      title={isEditMode ? `Edit role ${roleKey}` : "Create role"}
      open={visible}
      onClose={onClose}
      form={formLocked ? undefined : form}
      submitText={isEditMode ? "Save" : "Create"}
      saving={loading}
      width={860}
    >
      {isSystemGenerated ? (
        <Alert
          title="This role is made by the system and cannot be changed."
          type="info"
          showIcon
          className="console-mb-md"
        />
      ) : null}
      {isAdminRole ? (
        <Alert
          title="Admin access cannot be given or changed here. Use the built-in admin role."
          type="warning"
          showIcon
          className="console-mb-md"
        />
      ) : null}
      <Form form={form} layout="vertical" onFinish={handleSubmit} disabled={formLocked}>
        <FormSection>
          <FormSection.Wide>
            <Form.Item
              name="name"
              label="Role name"
              rules={[
                { required: true, message: "Enter a role name" },
                { min: 3, message: "At least 3 characters" },
                { max: 50, message: "At most 50 characters" },
                {
                  pattern: /^[a-zA-Z0-9_-]+$/,
                  message: "Letters, numbers, hyphens and underscores only",
                },
              ]}
            >
              <Input
                placeholder="cashier"
                disabled={isEditMode || formLocked}
                maxLength={50}
              />
            </Form.Item>
          </FormSection.Wide>
        </FormSection>
        <FormSection title="Data" description="What this role can do with each model." full>
          <FormSection.Wide>
            <Form.Item name="api_permissions" noStyle>
              <ApiPermissionsTable models={models} disabled={formLocked} />
            </Form.Item>
          </FormSection.Wide>
        </FormSection>
        <FormSection title="Functions" description="Functions this role can call." full>
          <FormSection.Wide>
            <Form.Item name="logic_executions" noStyle>
              <LogicPermissionsSection functions={functions} disabled={formLocked} />
            </Form.Item>
          </FormSection.Wide>
        </FormSection>
      </Form>
    </FormDrawer>
  );
};

export default RolesDrawer;
