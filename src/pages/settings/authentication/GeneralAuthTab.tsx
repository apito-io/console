import React from "react";
import { Checkbox, Form, Radio, Select } from "antd";
import FormSection from "../../../components/ui/FormSection";

export type GeneralAuthTabProps = {
  rolesList: string[];
  rolesLoading: boolean;
};

const RESERVED_DEFAULT_ROLES = new Set(["admin", "owner", "login", "login_bootstrap"]);

const GeneralAuthTab: React.FC<GeneralAuthTabProps> = ({ rolesList, rolesLoading }) => {
  const assignableRoles = rolesList.filter(
    (role) => !RESERVED_DEFAULT_ROLES.has(role.trim().toLowerCase()),
  );
  return (
    <FormSection>
      <FormSection.Wide>
        <Form.Item name="enable_general_auth" valuePropName="checked">
          <Checkbox>Let people sign in with a password</Checkbox>
        </Form.Item>
      </FormSection.Wide>
      <Form.Item name="general_authentication_method" label="They sign in with their">
        <Radio.Group
          options={[
            { value: "email", label: "Email" },
            { value: "phone", label: "Phone" },
          ]}
        />
      </Form.Item>
      <Form.Item
        name="default_registration_role"
        label="Role of new users"
        extra="Used when nobody chose another role."
      >
        <Select
          allowClear
          loading={rolesLoading}
          options={[
            { value: "", label: "None" },
            ...assignableRoles.map((role) => ({ value: role, label: role })),
          ]}
        />
      </Form.Item>
    </FormSection>
  );
};

export default GeneralAuthTab;
