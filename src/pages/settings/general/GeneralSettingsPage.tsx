import React, { useState, useEffect, useMemo } from "react";
import {
  Button,
  Checkbox,
  Form,
  Input,
  InputNumber,
  Modal,
  Select,
  Skeleton,
  Typography,
  message,
} from "antd";
import { useTour } from "../../../contexts/TourContext";
import { useAuth } from "../../../contexts/AuthContext";
import {
  useGetSettingsQuery,
  useGetProjectPluginsQuery,
  useUpdateSettingsMutation,
} from "../../../generated_gql/tanstack-query";
import { ConsoleCard } from "../../../components/console";
import FormSection from "../../../components/ui/FormSection";
import ClientRuntimeSection from "./ClientRuntimeSection";
import { readClientRuntime, wireClientRuntime } from "./clientRuntime";
import { useSettingsPageMeta } from "../../../contexts/SettingsPageMetaContext";
import { useNavigate } from "../../../router/navigation";
import DatabaseEngineCards from "../database/DatabaseEngineCards";
import {
  assignProjectDatabase,
  fetchDatabaseConnections,
  type DatabaseConnection,
  type DatabaseEngine,
} from "../database/api";

const { Text } = Typography;
const MIN_IDLE_TENANT_RETENTION_DAYS = 90;

const LANGUAGES: Record<string, string> = {
  en: "English",
  es: "Spanish",
  fr: "French",
  de: "German",
  it: "Italian",
  pt: "Portuguese",
  ru: "Russian",
  ja: "Japanese",
  ko: "Korean",
  zh: "Chinese",
  ar: "Arabic",
  hi: "Hindi",
};

const GeneralSettingsPage: React.FC = () => {
  const [form] = Form.useForm();
  const [modal, modalHolder] = Modal.useModal();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { checkProjectStatus } = useTour();
  const { decodeTokenData } = useAuth();
  const navigate = useNavigate();
  const isSaaSProject = decodeTokenData()?.project_type === 1;
  const iconWatch = Form.useWatch("project_icon", form);

  const { data: pluginData } = useGetProjectPluginsQuery({ limit: 100, page: 1 });
  const enabledExtensionCount = (pluginData?.getProjectPlugins ?? []).filter(
    (plugin) => plugin?.enable,
  ).length;

  // Fetch current project settings
  const { data: settingsData, isLoading: settingsLoading, refetch } = useGetSettingsQuery();

  const { mutateAsync: updateSettings } = useUpdateSettingsMutation({
    onSuccess: () => {
      message.success("Settings saved");
      setIsSubmitting(false);
      void refetch();
    },
    onError: (error) => {
      message.error(`Could not save: ${error instanceof Error ? error.message : "Unknown error"}`);
      setIsSubmitting(false);
    },
  });

  const project = settingsData?.currentProject;
  const [dbConnections, setDbConnections] = useState<DatabaseConnection[]>([]);
  const [dbEngine, setDbEngine] = useState<DatabaseEngine>("sqlite");

  useEffect(() => {
    void fetchDatabaseConnections()
      .then((data) => {
        setDbConnections(data.connections);
        if (
          data.selectedEngine === "sqlite" ||
          data.selectedEngine === "postgresql" ||
          data.selectedEngine === "mysql" ||
          data.selectedEngine === "mongodb"
        ) {
          setDbEngine(data.selectedEngine);
        }
      })
      .catch(() => undefined);
  }, []);

  // Derive initial form values from project
  const initialValues = useMemo(() => {
    if (!project) return undefined;
    return {
      id: project.id,
      name: project.name,
      description: project.description,
      project_icon: (project as { project_icon?: string | null }).project_icon || "",
      settings: {
        locals: project.settings?.locals || [],
        default_locale: project.settings?.default_locale,
        enable_revision_history: project.settings?.enable_revision_history || false,
        system_graphql_hooks: project.settings?.system_graphql_hooks || false,
        default_storage_plugin: project.settings?.default_storage_plugin,
        default_function_plugin: project.settings?.default_function_plugin,
        idle_tenant_retention_days:
          project.settings?.idle_tenant_retention_days ?? MIN_IDLE_TENANT_RETENTION_DAYS,
        auto_soft_delete_idle_tenants: project.settings?.auto_soft_delete_idle_tenants ?? false,
        client_runtime: readClientRuntime(project.settings),
      },
    };
  }, [project]);

  // Whenever project changes, reset and populate the form
  useEffect(() => {
    if (initialValues) {
      form.resetFields();
      form.setFieldsValue(initialValues);
    }
  }, [initialValues, form]);

  const onFinish = async (values: any) => {
    setIsSubmitting(true);
    try {
      await updateSettings({
        name: values.name,
        description: values.description,
        project_icon: values.project_icon?.trim() || "",
        settings: {
          ...values.settings,
          client_runtime: wireClientRuntime(values.settings?.client_runtime),
        } as typeof values.settings,
      });
    } catch (error) {
      console.error("Update error:", error);
      setIsSubmitting(false);
    }
  };

  const handleResetTour = () => {
    modal.confirm({
      title: "Start the tour again?",
      content: "Your progress in the tour is cleared. Your project does not change.",
      okText: "Start again",
      onOk() {
        // Clear all tour-related localStorage flags
        localStorage.removeItem("tour-dismissed");
        localStorage.removeItem("tour-completed");
        localStorage.removeItem("tour-waiting-for-model");
        localStorage.removeItem("tour-waiting-for-tenant");
        localStorage.removeItem("tour-waiting-for-fields");
        localStorage.removeItem("tour-waiting-for-content");
        localStorage.removeItem("tour-waiting-for-query");
        localStorage.removeItem("tour-skip-tenant-step");
        localStorage.removeItem("project-has-fields");
        localStorage.removeItem("project-has-content");
        localStorage.removeItem("project-has-run-query");

        // Clear session storage
        sessionStorage.clear();

        message.success("The tour starts again on the next page you open.");

        // Refresh tour status
        setTimeout(() => {
          checkProjectStatus();
        }, 500);
      },
    });
  };

  const changeEngine = (engine: DatabaseEngine) => {
    if (engine === dbEngine) return;
    modal.confirm({
      title: "Use another database?",
      content: "The project starts using it at once. Existing records are not copied.",
      okText: "Change database",
      okButtonProps: { danger: true },
      onOk: async () => {
        try {
          await assignProjectDatabase(engine);
          setDbEngine(engine);
          message.success("Database changed");
        } catch (error: unknown) {
          message.error(error instanceof Error ? error.message : "Could not change the database");
        }
      },
    });
  };

  const languages = (Form.useWatch(["settings", "locals"], form) as string[] | undefined) ?? [];

  useSettingsPageMeta({
    title: "General",
    description: "Name, languages and app releases of this project.",
    actions: (
      <Button type="primary" onClick={() => form.submit()} loading={isSubmitting}>
        Save
      </Button>
    ),
  });

  if (settingsLoading) {
    return <Skeleton active paragraph={{ rows: 8 }} />;
  }

  return (
    <div className="settings-cards">
      {modalHolder}
      <Form
        form={form}
        layout="vertical"
        onFinish={onFinish}
        preserve={false}
        initialValues={initialValues}
        className="settings-cards"
      >
        <ConsoleCard title="Project">
          <FormSection>
            <Form.Item
              name="name"
              label="Name"
              rules={[{ required: true, message: "Enter a name" }]}
            >
              <Input />
            </Form.Item>
            <Form.Item name="id" label="Project ID">
              <Input disabled />
            </Form.Item>
            <FormSection.Wide>
              <Form.Item
                name="description"
                label="Description"
                rules={[{ required: true, message: "Enter a description" }]}
              >
                <Input.TextArea rows={2} />
              </Form.Item>
            </FormSection.Wide>
            <FormSection.Wide>
              <Form.Item
                name="project_icon"
                label="Logo link"
                extra={
                  iconWatch ? (
                    <img src={iconWatch} alt="Logo preview" className="settings-logo" />
                  ) : (
                    "Printed on invoices and receipts."
                  )
                }
              >
                <Input placeholder="https://" />
              </Form.Item>
            </FormSection.Wide>
          </FormSection>
          <FormSection title="Content languages">
            <Form.Item name={["settings", "locals"]} label="Languages">
              <Select
                mode="multiple"
                optionFilterProp="label"
                options={Object.entries(LANGUAGES).map(([value, label]) => ({ value, label }))}
              />
            </Form.Item>
            <Form.Item name={["settings", "default_locale"]} label="Default language">
              <Select
                showSearch
                optionFilterProp="label"
                options={languages.map((value) => ({ value, label: LANGUAGES[value] ?? value }))}
              />
            </Form.Item>
          </FormSection>
          <FormSection advanced>
            <Form.Item name={["settings", "default_storage_plugin"]} label="Default storage plugin">
              <Input />
            </Form.Item>
            <Form.Item
              name={["settings", "default_function_plugin"]}
              label="Default function plugin"
            >
              <Input />
            </Form.Item>
            <FormSection.Wide>
              <Form.Item name={["settings", "enable_revision_history"]} valuePropName="checked">
                <Checkbox>Keep a history of every record</Checkbox>
              </Form.Item>
            </FormSection.Wide>
            <FormSection.Wide>
              <Form.Item name={["settings", "system_graphql_hooks"]} valuePropName="checked">
                <Checkbox>Let system GraphQL calls run hooks</Checkbox>
              </Form.Item>
            </FormSection.Wide>
          </FormSection>
        </ConsoleCard>

        {isSaaSProject ? (
          <ConsoleCard title="Idle tenants">
            <FormSection description="Tenants nobody has signed in to for this long show under the Idle tab.">
              <Form.Item
                name={["settings", "idle_tenant_retention_days"]}
                label="Days without a sign-in"
                rules={[
                  { required: true, message: "Enter a number of days" },
                  {
                    type: "number",
                    min: MIN_IDLE_TENANT_RETENTION_DAYS,
                    message: `At least ${MIN_IDLE_TENANT_RETENTION_DAYS} days`,
                  },
                ]}
              >
                <InputNumber min={MIN_IDLE_TENANT_RETENTION_DAYS} />
              </Form.Item>
              <FormSection.Wide>
                <Form.Item
                  name={["settings", "auto_soft_delete_idle_tenants"]}
                  valuePropName="checked"
                  extra="Tenants on a paid plan are never touched, and deleted ones can be restored."
                >
                  <Checkbox>Move idle tenants on a free plan to Deleted every day</Checkbox>
                </Form.Item>
              </FormSection.Wide>
            </FormSection>
          </ConsoleCard>
        ) : null}

        <ConsoleCard title="App releases and maintenance">
          <ClientRuntimeSection />
        </ConsoleCard>
      </Form>

      <ConsoleCard title="Database">
        <DatabaseEngineCards
          mode="settings"
          connections={dbConnections}
          selected={dbEngine}
          onSelect={changeEngine}
        />
      </ConsoleCard>

      <ConsoleCard title="More">
        <div className="settings-row">
          <Text>
            {enabledExtensionCount === 1
              ? "1 plugin is turned on."
              : `${enabledExtensionCount} plugins are turned on.`}
          </Text>
          <Button onClick={() => navigate("/console/settings/plugins")}>Manage plugins</Button>
        </div>
        <div className="settings-row">
          <Text>Take the quick start tour again.</Text>
          <Button onClick={handleResetTour}>Start again</Button>
        </div>
      </ConsoleCard>
    </div>
  );
};

export default GeneralSettingsPage;
