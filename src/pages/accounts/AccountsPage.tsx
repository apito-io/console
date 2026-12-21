import React, { useEffect, useState } from "react";
import { Button, Form, Input, Modal, message, Skeleton } from "antd";
import { useAuth } from "../../contexts/AuthContext";
import { isSuperAdminFromToken } from "../../utils/superAdmin";
import {
  useUserProfileQuery,
  useUpdateProfileMutation,
  useChangePasswordMutation,
} from "./queries";
import { ConsoleCard } from "../../components/console";
import FormSection from "../../components/ui/FormSection";
import "../../components/console/ConsoleShell.css";
import "./AccountsPage.css";

interface UserProfile {
  email: string;
  first_name: string;
  last_name: string;
  project_limit?: number;
}

interface PasswordChange {
  old_password: string;
  new_password: string;
  confirm: string;
}

const AccountsPage: React.FC = () => {
  const { decodeTokenData } = useAuth();
  const [profileForm] = Form.useForm();
  const [passwordForm] = Form.useForm();

  const profileQuery = useUserProfileQuery();
  const updateProfileM = useUpdateProfileMutation();
  const changePasswordM = useChangePasswordMutation();

  const tokenData = decodeTokenData();
  const [passwordOpen, setPasswordOpen] = useState(false);

  useEffect(() => {
    if (profileQuery.data) {
      profileForm.setFieldsValue(profileQuery.data);
    }
  }, [profileQuery.data, profileForm]);

  const updateProfile = async (values: UserProfile) => {
    await updateProfileM.mutateAsync(values as unknown as Record<string, unknown>);
  };

  const changePassword = async (values: PasswordChange) => {
    await changePasswordM.mutateAsync({
      old_password: values.old_password,
      new_password: values.new_password,
    });
    setPasswordOpen(false);
  };

  useEffect(() => {
    if (profileQuery.isError) {
      message.error("Failed to fetch profile data");
    }
  }, [profileQuery.isError]);

  const projectLimit = (profileQuery.data as UserProfile | undefined)?.project_limit;
  const profileLoading = profileQuery.isPending || profileQuery.isLoading;

  return (
    <div className="console-page account-page">
      <ConsoleCard title="Profile">
        {profileLoading ? (
          <Skeleton active paragraph={{ rows: 3 }} />
        ) : (
          <Form
            form={profileForm}
            layout="vertical"
            onFinish={updateProfile}
            initialValues={profileQuery.data || {}}
          >
            <FormSection>
              <Form.Item
                name="first_name"
                label="First name"
                rules={[{ required: true, message: "First name is required" }]}
              >
                <Input autoComplete="given-name" />
              </Form.Item>
              <Form.Item name="last_name" label="Last name">
                <Input autoComplete="family-name" />
              </Form.Item>
              <FormSection.Wide>
                <Form.Item
                  name="email"
                  label="Email"
                  extra={projectLimit ? `This account can have ${projectLimit} projects.` : undefined}
                  rules={[
                    { required: true, message: "Email is required" },
                    { type: "email", message: "Please enter a valid email" },
                  ]}
                >
                  <Input disabled />
                </Form.Item>
              </FormSection.Wide>
            </FormSection>
            {projectLimit ? (
              // Still part of the saved profile, as before.
              <Form.Item name="project_limit" hidden>
                <Input />
              </Form.Item>
            ) : null}
            <Button type="primary" htmlType="submit" loading={updateProfileM.isPending}>
              Save changes
            </Button>
          </Form>
        )}
      </ConsoleCard>

      <ConsoleCard title="Password">
        <div className="account-row">
          <span>Use at least 6 characters.</span>
          <Button onClick={() => setPasswordOpen(true)}>Change password</Button>
        </div>
      </ConsoleCard>

      {tokenData ? (
        <p className="account-session">
          Signed in as {tokenData.email}
          {tokenData.project_role ? ` · ${tokenData.project_role}` : ""}
          {tokenData.project_id ? ` in ${tokenData.project_id}` : ""}
          {isSuperAdminFromToken(tokenData) ? " · super admin" : ""}
        </p>
      ) : null}

      <Modal
        title="Change password"
        open={passwordOpen}
        onCancel={() => setPasswordOpen(false)}
        onOk={() => passwordForm.submit()}
        okText="Change password"
        confirmLoading={changePasswordM.isPending}
        afterClose={() => passwordForm.resetFields()}
        width={420}
        forceRender
      >
        <Form form={passwordForm} layout="vertical" onFinish={changePassword}>
          <Form.Item
            name="old_password"
            label="Current password"
            rules={[{ required: true, message: "Current password is required" }]}
          >
            <Input.Password autoComplete="current-password" />
          </Form.Item>
          <Form.Item
            name="new_password"
            label="New password"
            rules={[
              { required: true, message: "New password is required" },
              { min: 6, message: "Password must be at least 6 characters" },
            ]}
          >
            <Input.Password autoComplete="new-password" />
          </Form.Item>
          <Form.Item
            name="confirm"
            label="Confirm new password"
            dependencies={["new_password"]}
            rules={[
              { required: true, message: "Please confirm your password" },
              ({ getFieldValue }) => ({
                validator(_, value) {
                  if (!value || getFieldValue("new_password") === value) {
                    return Promise.resolve();
                  }
                  return Promise.reject(new Error("Passwords do not match"));
                },
              }),
            ]}
          >
            <Input.Password autoComplete="new-password" onPressEnter={() => passwordForm.submit()} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default AccountsPage;
