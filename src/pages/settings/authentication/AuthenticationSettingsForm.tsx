import React, { useEffect, useMemo, useState } from "react";
import { Alert, Button, Form, message } from "antd";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../../../contexts/AuthContext";
import {
  useGetProjectAuthenticationQuery,
  useGetProjectRolesQuery,
  useUpdateProjectAuthenticationSettingsMutation,
} from "../../../generated_gql/tanstack-query";
import { settingsKeys } from "../../../lib/queryKeys";
import { useSettingsPageMeta } from "../../../contexts/SettingsPageMetaContext";
import { ConsoleCard } from "../../../components/console";
import AuthenticationSettingsTabs, { type AuthSettingsTabKey } from "./AuthenticationSettingsTabs";
import { OAUTH_PROVIDER_META } from "./OAuthProviderTab";
import { buildAuthSettingsInput, storedAuthFormValues } from "./authSettingsInput";

const AuthenticationSettingsForm: React.FC = () => {
  const { decodeTokenData } = useAuth();
  const projectId = decodeTokenData()?.project_id ?? "";
  // A new project gets a fresh form, so nothing typed or loaded for the last one carries over.
  return <ProjectAuthenticationSettingsForm key={projectId} projectId={projectId} />;
};

const ProjectAuthenticationSettingsForm: React.FC<{ projectId: string }> = ({ projectId }) => {
  const [form] = Form.useForm();
  const [activeTab, setActiveTab] = useState<AuthSettingsTabKey>("general");
  const queryClient = useQueryClient();

  const { data, isError } = useGetProjectAuthenticationQuery(
    { _id: projectId },
    { enabled: Boolean(projectId) },
  );

  const { data: rolesData, isLoading: rolesLoading } = useGetProjectRolesQuery();

  const rolesList = rolesData?.currentProject?.roles
    ? Object.keys(rolesData.currentProject.roles)
    : [];

  const { mutateAsync: saveSettings, isPending: saving } =
    useUpdateProjectAuthenticationSettingsMutation({
      onSuccess: () => {
        message.success("Authentication settings saved");
        void queryClient.invalidateQueries({
          queryKey: settingsKeys.authentication(),
        });
        void queryClient.invalidateQueries({
          queryKey: useGetProjectAuthenticationQuery.getKey({ _id: projectId }),
        });
      },
      onError: (e) =>
        message.error(e instanceof Error ? e.message : "Failed to save authentication settings"),
    });

  const snapshot = data?.getProject?.authentication_settings;
  const ready = Boolean(snapshot);

  const hasSecrets = useMemo(
    () => ({
      google: Boolean(snapshot?.has_google_client_secret),
      facebook: Boolean(snapshot?.has_facebook_client_secret),
      github: Boolean(snapshot?.has_github_client_secret),
      x: Boolean(snapshot?.has_x_client_secret),
      linkedin: Boolean(snapshot?.has_linkedin_client_secret),
    }),
    [snapshot],
  );

  const stored = useMemo(() => (snapshot ? storedAuthFormValues(snapshot) : null), [snapshot]);

  useEffect(() => {
    if (!stored) return;
    // Fill in what is stored without marking it as edited (setFieldsValue would mark every
    // field touched). Fields the admin is editing in another tab keep what they typed.
    form.setFields(
      Object.entries(stored)
        .filter(([name]) => !form.isFieldTouched(name))
        .map(([name, value]) => ({ name, value, touched: false })),
    );
  }, [form, stored]);

  const onFinish = async (values: Record<string, unknown>) => {
    if (!stored) return;
    const input = buildAuthSettingsInput(activeTab, values, stored);
    if (!input) {
      message.info("Nothing to save: these settings are unchanged");
      return;
    }

    await saveSettings({ input });
    if (activeTab !== "general") {
      form.resetFields([OAUTH_PROVIDER_META[activeTab].clientSecretField]);
    }
  };

  // Each tab is saved on its own, so the button says which one.
  useSettingsPageMeta({
    title: "Authentication",
    description: "How the users of your app sign in.",
    actions: (
      <Button
        type="primary"
        onClick={() => form.submit()}
        loading={saving}
        disabled={!ready}
      >
        Save {activeTab === "general" ? "password" : OAUTH_PROVIDER_META[activeTab].name} settings
      </Button>
    ),
  });

  return (
    <ConsoleCard>
      {isError && !ready ? (
        <Alert
          type="error"
          showIcon
          style={{ marginBottom: 16 }}
          message="Could not load the authentication settings. Reload the page to try again."
        />
      ) : null}
      <Form form={form} layout="vertical" onFinish={onFinish} disabled={!ready}>
        <AuthenticationSettingsTabs
          activeKey={activeTab}
          onChange={setActiveTab}
          rolesList={rolesList}
          rolesLoading={rolesLoading}
          hasSecrets={hasSecrets}
          enabled={{
            general: Boolean(snapshot?.enable_general_auth),
            google: Boolean(snapshot?.enable_google_auth),
            facebook: Boolean(snapshot?.enable_facebook_auth),
            github: Boolean(snapshot?.enable_github_auth),
            x: Boolean(snapshot?.enable_x_auth),
            linkedin: Boolean(snapshot?.enable_linkedin_auth),
          }}
        />
      </Form>
    </ConsoleCard>
  );
};

export default AuthenticationSettingsForm;
