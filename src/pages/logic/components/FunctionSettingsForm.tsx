import { useState } from "react";
import { Alert, Button, Form, Input, Select, Space, Typography, message } from "antd";
import { Copy, Eye, EyeOff } from "lucide-react";
import FormSection from "../../../components/ui/FormSection";
import type { FunctionGraphQLExposure } from "../logicApi";
import { restCallableUrl } from "../logicApi";

type Props = {
  projectId: string;
  name: string;
  isCreate: boolean;
  onNameChange: (name: string) => void;
  graphqlExposure: FunctionGraphQLExposure;
  onGraphqlExposureChange: (v: FunctionGraphQLExposure) => void;
  runtime: "deno" | "wasm";
  onRuntimeChange: (v: "deno" | "wasm") => void;
  capabilities: string[];
  onCapabilitiesChange: (caps: string[]) => void;
  restSecret?: string;
  description: string;
  onDescriptionChange: (v: string) => void;
};

const CAPABILITY_OPTIONS = [
  { value: "data.read:food", label: "data.read:food" },
  { value: "data.read:*", label: "data.read:* (all models)" },
];

export function FunctionSettingsForm({
  projectId,
  name,
  isCreate,
  onNameChange,
  graphqlExposure,
  onGraphqlExposureChange,
  runtime,
  onRuntimeChange,
  capabilities,
  onCapabilitiesChange,
  restSecret,
  description,
  onDescriptionChange,
}: Props) {
  const [reveal, setReveal] = useState(false);
  const restUrl = projectId && name ? restCallableUrl(projectId, name) : "";

  const copy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      message.success(`${label} copied`);
    } catch {
      message.error("Copy failed");
    }
  };

  const publicGraphqlExample =
    graphqlExposure === "Mutation"
      ? `mutation { ${name || "fn"}(payload: { limit: 10 }) }`
      : `query { ${name || "fn"}(payload: { limit: 10 }) }`;

  return (
    <Form layout="vertical">
      <FormSection title="Function">
        <Form.Item label="Name" required>
          <Input
            value={name}
            disabled={!isCreate}
            onChange={(e) => onNameChange(e.target.value)}
            placeholder="listFoodNames"
          />
        </Form.Item>
        <Form.Item label="GraphQL type" tooltip="A query only reads. A mutation changes something.">
          <Select
            value={graphqlExposure}
            onChange={onGraphqlExposureChange}
            options={[
              { value: "Query", label: "Query (reads)" },
              { value: "Mutation", label: "Mutation (writes)" },
            ]}
          />
        </Form.Item>
        <FormSection.Wide>
          <Form.Item label="Description">
            <Input.TextArea
              rows={2}
              value={description}
              onChange={(e) => onDescriptionChange(e.target.value)}
            />
          </Form.Item>
        </FormSection.Wide>
        <FormSection.Wide>
          <Form.Item
            label="Data access"
            tooltip="The engine enforces this. The code cannot give itself more."
          >
            <Select
              mode="tags"
              value={capabilities}
              onChange={onCapabilitiesChange}
              options={CAPABILITY_OPTIONS}
              placeholder="data.read:food"
            />
          </Form.Item>
        </FormSection.Wide>
      </FormSection>

      <FormSection title="Endpoints">
        <FormSection.Wide>
          {restUrl ? (
            <div className="logic-stack">
              <div>
                <p className="logic-label">REST</p>
                <Typography.Text code copyable={{ text: restUrl }} className="logic-endpoint">
                  {restUrl}
                </Typography.Text>
              </div>
              <div>
                <p className="logic-label">X-Fn-Hash header</p>
                {restSecret ? (
                  <Space wrap>
                    <Typography.Text code className="logic-endpoint">
                      {reveal ? restSecret : "••••••••••••••••"}
                    </Typography.Text>
                    <Button
                      icon={reveal ? <EyeOff size={14} /> : <Eye size={14} />}
                      onClick={() => setReveal((v) => !v)}
                      aria-label={reveal ? "Hide secret" : "Show secret"}
                    />
                    <Button
                      icon={<Copy size={14} />}
                      onClick={() => copy(restSecret, "Secret")}
                      aria-label="Copy secret"
                    />
                  </Space>
                ) : (
                  <Typography.Text type="secondary">
                    Save the draft once to get a secret.
                  </Typography.Text>
                )}
              </div>
              <div>
                <p className="logic-label">GraphQL</p>
                <Typography.Text
                  code
                  copyable={{ text: publicGraphqlExample }}
                  className="logic-endpoint"
                >
                  {publicGraphqlExample}
                </Typography.Text>
              </div>
            </div>
          ) : (
            <Alert
              type="info"
              showIcon
              title={
                projectId ? "Name the function to see its endpoints." : "Select a project first."
              }
            />
          )}
        </FormSection.Wide>
      </FormSection>

      <FormSection advanced title="Runtime">
        <Form.Item label="Runtime">
          <Select
            value={runtime}
            onChange={onRuntimeChange}
            options={[
              { value: "deno", label: "Deno / TypeScript (recommended)" },
              { value: "wasm", label: "WASM (prebuilt)" },
            ]}
          />
        </Form.Item>
      </FormSection>
    </Form>
  );
}
