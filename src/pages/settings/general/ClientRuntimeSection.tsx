import React from "react";
import { Button, Checkbox, Form, Input, InputNumber, Tabs } from "antd";
import { Plus } from "lucide-react";
import FormSection from "../../../components/ui/FormSection";
import RepeatItem from "../../../components/ui/RepeatItem";
import { RUNTIME_PLATFORMS } from "./clientRuntime";

const PlatformFields: React.FC<{ platform: string }> = ({ platform }) => {
  const at = (name: string) => ["settings", "client_runtime", platform, name];
  return (
    <>
      <FormSection title="Update">
        <Form.Item name={at("min_version_name")} label="Oldest version allowed">
          <Input placeholder="0.0.0" />
        </Form.Item>
        <Form.Item name={at("min_build_number")} label="Oldest build allowed">
          <InputNumber min={0} />
        </Form.Item>
        <FormSection.Wide>
          <Form.Item name={at("store_url")} label="Store link">
            <Input placeholder="https://" />
          </Form.Item>
        </FormSection.Wide>
        <FormSection.Wide>
          <Form.Item name={at("force_update")} valuePropName="checked">
            <Checkbox>Older versions must update before they can continue</Checkbox>
          </Form.Item>
        </FormSection.Wide>
      </FormSection>

      <FormSection title="Maintenance">
        <FormSection.Wide>
          <Form.Item name={at("maintenance")} valuePropName="checked">
            <Checkbox>The app is closed for maintenance</Checkbox>
          </Form.Item>
        </FormSection.Wide>
        <Form.Item name={at("maintenance_hours")} label="Expected hours">
          <InputNumber min={0} />
        </Form.Item>
      </FormSection>

      <FormSection title="Message people see">
        <Form.Item name={at("message_en")} label="English">
          <Input.TextArea rows={2} />
        </Form.Item>
        <Form.Item name={at("message_bn")} label="Bangla">
          <Input.TextArea rows={2} />
        </Form.Item>
      </FormSection>

      <FormSection
        advanced
        title="Extra values"
        description="Your app reads these by name, such as min_corridor_m, ad_skip_on_fill_fail or hide_shop."
      >
        <FormSection.Wide>
          <Form.List name={at("extra_rows")}>
            {(fields, { add, remove }) => (
              <>
                {fields.map((field, index) => (
                  <RepeatItem
                    key={field.key}
                    onRemove={() => remove(field.name)}
                    removeLabel={`Remove value ${index + 1}`}
                  >
                    <Form.Item
                      name={[field.name, "name"]}
                      label="Name"
                      rules={[
                        {
                          pattern: /^[a-z][a-z0-9_]{0,63}$/,
                          message: "Lowercase letters, numbers and _ only",
                        },
                      ]}
                    >
                      <Input placeholder="min_corridor_m" />
                    </Form.Item>
                    <Form.Item name={[field.name, "value"]} label="Value">
                      <Input placeholder="50" />
                    </Form.Item>
                  </RepeatItem>
                ))}
                <Button
                  type="dashed"
                  block
                  icon={<Plus size={16} />}
                  onClick={() => add({ name: "", value: "" })}
                >
                  Add value
                </Button>
              </>
            )}
          </Form.List>
        </FormSection.Wide>
      </FormSection>
    </>
  );
};

/** One tab per platform. All three stay in the form, because saving sends them together. */
const ClientRuntimeSection: React.FC = () => (
  <Tabs
    items={RUNTIME_PLATFORMS.map((platform) => ({
      key: platform.id,
      label: platform.label,
      forceRender: true,
      children: <PlatformFields platform={platform.id} />,
    }))}
  />
);

export default ClientRuntimeSection;
