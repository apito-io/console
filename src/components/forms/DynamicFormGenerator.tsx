import React, { useState } from "react";
import { Button, Checkbox, DatePicker, Form, Input, InputNumber, Select, Switch, Tag } from "antd";
import type { FormInstance } from "antd/es/form";
import dayjs from "dayjs";
import localeData from "dayjs/plugin/localeData";
import weekday from "dayjs/plugin/weekday";

// rc-picker (Ant Design DatePicker) calls dayjs#weekday(); extend once at module load.
dayjs.extend(weekday);
dayjs.extend(localeData);
import FormSection from "../ui/FormSection";
import RepeatItem from "../ui/RepeatItem";
import "./DynamicFormGenerator.css";
import ReactDraft from "./ReactDraft";
import { usePluginManager } from "../../plugins/PluginManager";
import type { LoadedPlugin } from "../../plugins/types";
import { Plus, X } from "lucide-react";
import { resolveListFieldSubType } from "../../utils/resolveListFieldSubType";
import { Field_Sub_Type_Enum } from "../../generated_gql/tanstack-query";

interface FieldDefinition {
  serial: number;
  identifier: string;
  label: string;
  input_type: string;
  field_type: string;
  field_sub_type?: string;
  description?: string;
  system_generated: boolean;
  plugin_id?: string;
  plugin_field_type?: string;
  sub_field_info?: FieldDefinition[];
  validation?: {
    as_title?: boolean;
    char_limit?: number;
    double_range_limit?: [number, number];
    fixed_list_elements?: string[];
    fixed_list_element_type?: string;
    hide?: boolean;
    is_email?: boolean;
    is_gallery?: boolean;
    is_multi_choice?: boolean;
    is_password?: boolean;
    int_range_limit?: [number, number];
    locals?: string[];
    placeholder?: string;
    required?: boolean;
    unique?: boolean;
  };
}

interface DynamicFormGeneratorProps {
  fields: FieldDefinition[];
  form: FormInstance;
  initialValues?: Record<string, unknown>;
  disabled?: boolean;
  parentPath?: (string | number)[];
}

const DynamicFormGenerator: React.FC<DynamicFormGeneratorProps> = ({
  fields,
  form,
  // initialValues, // Removed unused parameter
  disabled = false,
  parentPath = [],
}) => {
  const [pluginState, pluginAPI] = usePluginManager();
  const [editableHiddenFields, setEditableHiddenFields] = useState<Set<string>>(new Set());

  // Helper function to normalize date values for DatePicker
  const normalizeDateValue = (value: any) => {
    if (!value) return null;

    // If it's already a dayjs object, return it
    if (dayjs.isDayjs(value)) {
      return value.isValid() ? value : null;
    }

    // If it's a string or number, try to parse it
    if (typeof value === "string" || typeof value === "number") {
      const parsed = dayjs(value);
      return parsed.isValid() ? parsed : null;
    }

    if (value instanceof Date) {
      const parsed = dayjs(value);
      return parsed.isValid() ? parsed : null;
    }

    return null;
  };

  // Helper function to normalize rich text content for ReactDraft
  const normalizeRichTextValue = (value: any) => {
    if (!value) return "";

    // If it's a string, return it (assume it's markdown)
    if (typeof value === "string") {
      return value;
    }

    // If it's an object with markdown property, return the markdown
    if (typeof value === "object" && value.markdown) {
      return value.markdown;
    }

    // If it's an object with html property, return the html
    if (typeof value === "object" && value.html) {
      return value.html;
    }

    // If it's an object with text property, return the text
    if (typeof value === "object" && value.text) {
      return value.text;
    }

    // Fallback to empty string
    return "";
  };

  // Media values are stored as `{ url }` (or gallery arrays); Input needs a string.
  const normalizeMediaUrl = (value: unknown): string => {
    if (!value) return "";
    if (typeof value === "string") return value;
    if (Array.isArray(value)) {
      const first = value[0];
      return normalizeMediaUrl(first);
    }
    if (typeof value === "object") {
      const obj = value as Record<string, unknown>;
      if (typeof obj.url === "string") return obj.url;
      if (typeof obj.src === "string") return obj.src;
    }
    return "";
  };

  const mediaValueFromUrlInput = (eventOrString: unknown, previous: unknown): unknown => {
    const url =
      typeof eventOrString === "string"
        ? eventOrString
        : eventOrString &&
            typeof eventOrString === "object" &&
            "target" in eventOrString &&
            (eventOrString as { target?: { value?: string } }).target?.value != null
          ? String((eventOrString as { target: { value?: string } }).target.value ?? "")
          : "";
    // Gallery fields keep array shape; single media stays `{ url }`.
    if (Array.isArray(previous)) {
      if (!url.trim()) return [];
      const first =
        previous[0] && typeof previous[0] === "object"
          ? { ...(previous[0] as object), url }
          : { url };
      return [first];
    }
    if (previous && typeof previous === "object" && !Array.isArray(previous)) {
      return { ...(previous as object), url };
    }
    return { url };
  };

  const getValidationRules = (field: FieldDefinition) => {
    const rules: any[] = [];

    if (field.validation?.required && !field.validation?.is_password) {
      rules.push({
        required: true,
        message: `${field.label || field.identifier} is required`,
      });
    }

    if (field.validation?.is_email) {
      rules.push({
        type: "email",
        message: "Please enter a valid email address",
      });
    }

    if (Array.isArray(field.validation?.char_limit) && field.validation.char_limit.length > 0) {
      const maxChar = field.validation.char_limit[0];
      if (typeof maxChar === "number" && maxChar > 0) {
        rules.push({
          max: maxChar,
          message: `Maximum ${maxChar} characters allowed`,
        });
      }
    }

    if (
      Array.isArray(field.validation?.int_range_limit) &&
      field.validation.int_range_limit.length > 0
    ) {
      const [min, max] = field.validation.int_range_limit;
      if (min !== undefined) {
        rules.push({
          type: "number",
          min,
          message: `Minimum value is ${min}`,
        });
      }
      if (max !== undefined) {
        rules.push({
          type: "number",
          max,
          message: `Maximum value is ${max}`,
        });
      }
    }

    return rules;
  };

  const getFieldPath = (identifier: string) => {
    // Check if we're inside a Form.List (repeated field)
    // If parentPath is just a number (like [0] or [1]), we're inside Form.List
    if (parentPath.length === 1 && typeof parentPath[0] === "number") {
      // Inside Form.List - use relative path: [index, fieldName]
      return [parentPath[0], identifier];
    }

    // Top level fields
    if (parentPath.length === 0) {
      return ["form", identifier];
    }

    // Nested object fields or other cases
    return [...parentPath, identifier];
  };

  const toggleHiddenFieldEdit = (fieldId: string) => {
    setEditableHiddenFields((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(fieldId)) {
        newSet.delete(fieldId);
      } else {
        newSet.add(fieldId);
      }
      return newSet;
    });
  };

  const renderField = (field: FieldDefinition): React.ReactNode => {
    const locked = Boolean(field.validation?.hide) && !editableHiddenFields.has(field.identifier);
    return renderFieldContent(
      field,
      getFieldPath(field.identifier),
      field.field_type,
      disabled || locked || field.system_generated,
    );
  };

  /** What people should know before they type: the note, and the name the API uses. */
  const fieldHint = (field: FieldDefinition) => (
    <>
      {field.description ? <div>{field.description}</div> : null}
      <div>API name: {field.identifier}</div>
    </>
  );

  const renderLabel = (field: FieldDefinition) => (
    <span className="record-label">
      {field.label || field.identifier}
      {field.validation?.locals?.map((locale) => (
        <Tag key={locale}>{locale.toUpperCase()}</Tag>
      ))}
      {field.system_generated ? <Tag>Set by the system</Tag> : null}
      {field.validation?.hide ? (
        <>
          <Tag>Hidden</Tag>
          {field.system_generated ? null : (
            <Button
              type="link"
              className="link-inline"
              disabled={disabled}
              onClick={() => toggleHiddenFieldEdit(field.identifier)}
            >
              {editableHiddenFields.has(field.identifier) ? "Lock" : "Edit"}
            </Button>
          )}
        </>
      ) : null}
    </span>
  );

  const renderFieldContent = (
    field: FieldDefinition,
    fieldPath: (string | number)[],
    fieldType: string,
    isFieldDisabled: boolean,
  ): React.ReactNode => {
    const pluginFields = pluginAPI.getPluginFields();
    const pluginField =
      pluginFields.find(
        (pf) =>
          (field.plugin_field_type && pf.type === field.plugin_field_type) || pf.type === fieldType,
      ) ??
      pluginFields.find(
        (pf) =>
          Boolean(field.plugin_id) &&
          pf.pluginId === field.plugin_id &&
          pf.storageType === fieldType,
      );

    if (pluginField) {
      const allPlugins = Array.from(pluginState.plugins.values());
      const ownerPlugin = allPlugins.find((plugin: LoadedPlugin) =>
        plugin.config.fields?.some((f) => f.type === pluginField.type),
      );
      if (ownerPlugin && ownerPlugin.loaded && !ownerPlugin.config.blockedReason) {
        const FormComponent = pluginAPI.getPluginComponent(
          ownerPlugin.config.name,
          "forms",
          pluginField.formComponent,
        ) as
          | React.ComponentType<{
              disabled?: boolean;
              field?: unknown;
              pluginField?: unknown;
              placeholder?: string;
            }>
          | undefined;
        if (FormComponent) {
          return (
            <Form.Item
              name={fieldPath}
              label={renderLabel(field)}
              tooltip={fieldHint(field)}
              rules={getValidationRules(field)}
            >
              <FormComponent
                disabled={isFieldDisabled}
                field={field}
                pluginField={pluginField}
                placeholder={field.validation?.placeholder}
              />
            </Form.Item>
          );
        }
      }
      return (
        <Form.Item
          name={fieldPath}
          label={renderLabel(field)}
          tooltip={fieldHint(field)}
          rules={getValidationRules(field)}
        >
          <Input
            disabled={isFieldDisabled}
            placeholder={`${pluginField.label} unavailable — activate ${pluginField.pluginId || "the plugin"}`}
          />
        </Form.Item>
      );
    }

    switch (fieldType) {
      case "text":
        if (field.validation?.is_password) {
          return (
            <Form.Item
              name={fieldPath}
              label={renderLabel(field)}
              tooltip={fieldHint(field)}
              rules={getValidationRules(field)}
            >
              <Input.Password
                disabled={isFieldDisabled}
                placeholder={field.validation?.placeholder}
              />
            </Form.Item>
          );
        }
        return (
          <Form.Item
            name={fieldPath}
            label={renderLabel(field)}
            tooltip={fieldHint(field)}
            rules={getValidationRules(field)}
          >
            <Input disabled={isFieldDisabled} placeholder={field.validation?.placeholder} />
          </Form.Item>
        );

      case "multiline":
        return (
          <Form.Item
            name={fieldPath}
            label={renderLabel(field)}
            tooltip={fieldHint(field)}
            rules={getValidationRules(field)}
            getValueFromEvent={(markdownContent) => {
              // Return markdown structure for the server
              return { markdown: markdownContent };
            }}
            getValueProps={(value) => ({
              value: normalizeRichTextValue(value),
            })}
          >
            <ReactDraft disabled={isFieldDisabled} placeholder={field.validation?.placeholder} />
          </Form.Item>
        );

      case "number":
        return (
          <Form.Item
            name={fieldPath}
            label={renderLabel(field)}
            tooltip={fieldHint(field)}
            rules={getValidationRules(field)}
          >
            <InputNumber
              disabled={isFieldDisabled}
              placeholder={field.validation?.placeholder}
              min={
                Array.isArray(field.validation?.int_range_limit) &&
                field.validation?.int_range_limit.length > 0
                  ? field.validation?.int_range_limit[0]
                  : undefined
              }
              max={
                Array.isArray(field.validation?.int_range_limit) &&
                field.validation?.int_range_limit.length > 1
                  ? field.validation?.int_range_limit[1]
                  : undefined
              }
            />
          </Form.Item>
        );

      case "boolean":
        return (
          <Form.Item
            name={fieldPath}
            label={renderLabel(field)}
            tooltip={fieldHint(field)}
            valuePropName="checked"
          >
            <Switch disabled={isFieldDisabled} />
          </Form.Item>
        );

      case "date":
        return (
          <Form.Item
            name={fieldPath}
            label={renderLabel(field)}
            tooltip={fieldHint(field)}
            rules={getValidationRules(field)}
            getValueFromEvent={(date) => date}
            getValueProps={(value) => ({
              value: normalizeDateValue(value),
            })}
          >
            <DatePicker disabled={isFieldDisabled} placeholder={field.validation?.placeholder} />
          </Form.Item>
        );

      case "list": {
        const listElements = field.validation?.fixed_list_elements || [];
        const listSub = resolveListFieldSubType({
          field_type: "list",
          field_sub_type: field.field_sub_type,
          validation: field.validation,
        });
        const isMultiChoice = listSub === Field_Sub_Type_Enum.MultiSelect;

        if (listElements.length > 0) {
          if (isMultiChoice) {
            return (
              <Form.Item
                name={fieldPath}
                label={renderLabel(field)}
                tooltip={fieldHint(field)}
                rules={getValidationRules(field)}
              >
                <Checkbox.Group disabled={isFieldDisabled}>
                  {listElements.map((option) => (
                    <Checkbox key={option} value={option}>
                      {option}
                    </Checkbox>
                  ))}
                </Checkbox.Group>
              </Form.Item>
            );
          } else {
            return (
              <Form.Item
                name={fieldPath}
                label={renderLabel(field)}
                tooltip={fieldHint(field)}
                rules={getValidationRules(field)}
              >
                <Select
                  disabled={isFieldDisabled}
                  placeholder={field.validation?.placeholder || "Choose one"}
                >
                  {listElements.map((option) => (
                    <Select.Option key={option} value={option}>
                      {option}
                    </Select.Option>
                  ))}
                </Select>
              </Form.Item>
            );
          }
        }

        // Dynamic list (no fixed elements)
        return (
          <Form.Item label={renderLabel(field)} tooltip={fieldHint(field)}>
            <Form.List name={fieldPath}>
              {(fields, { add, remove }) => (
                <>
                  {fields.map(({ key, name, ...restField }, index) => (
                    <div key={key} className="record-list__row">
                      <Form.Item {...restField} name={[name]} rules={getValidationRules(field)}>
                        <Input disabled={isFieldDisabled} aria-label={`Entry ${index + 1}`} />
                      </Form.Item>
                      {isFieldDisabled ? null : (
                        <Button
                          type="text"
                          aria-label={`Remove entry ${index + 1}`}
                          icon={<X size={16} />}
                          onClick={() => remove(name)}
                        />
                      )}
                    </div>
                  ))}
                  {isFieldDisabled ? null : (
                    <Button type="dashed" block icon={<Plus size={16} />} onClick={() => add()}>
                      Add entry
                    </Button>
                  )}
                </>
              )}
            </Form.List>
          </Form.Item>
        );
      }

      case "object": {
        if (!field.sub_field_info || field.sub_field_info.length === 0) {
          return null;
        }

        // Use same path logic as old project for object fields
        let objectPath: string[] = ["form", String(field.identifier)];
        if (parentPath.length > 0) {
          objectPath = [...parentPath.map(String), String(field.identifier)];
        }

        return (
          <div className="record-group">
            <p className="record-group__title">{renderLabel(field)}</p>
            <div className="record-group__box">
              <DynamicFormGenerator
                fields={field.sub_field_info}
                form={form}
                disabled={isFieldDisabled}
                parentPath={objectPath}
              />
            </div>
          </div>
        );
      }

      case "repeated": {
        if (!field.sub_field_info || field.sub_field_info.length === 0) {
          return null;
        }

        // Exact same logic as old project
        let _path: string[] = ["form", String(field.identifier)];
        if (parentPath.length > 0) {
          _path = [...parentPath.map(String), String(field.identifier)];
        }

        return (
          <Form.List name={_path}>
            {(fields, { add, remove }) => (
              <div className="record-group">
                <p className="record-group__title">{renderLabel(field)}</p>
                {fields.map((item, index) => (
                  <RepeatItem
                    key={item.key}
                    onRemove={isFieldDisabled ? undefined : () => remove(item.name)}
                    removeLabel={`Remove ${field.label || field.identifier} ${index + 1}`}
                  >
                    <DynamicFormGenerator
                      fields={field.sub_field_info!}
                      form={form}
                      disabled={isFieldDisabled}
                      parentPath={[item.name]}
                    />
                  </RepeatItem>
                ))}
                {isFieldDisabled ? null : (
                  <Button type="dashed" block icon={<Plus size={16} />} onClick={() => add()}>
                    Add {field.label || field.identifier}
                  </Button>
                )}
              </div>
            )}
          </Form.List>
        );
      }

      case "media":
        // Full uploader is still TODO; URL input must not render `{url}` as [object Object].
        return (
          <Form.Item
            name={fieldPath}
            label={renderLabel(field)}
            tooltip={fieldHint(field)}
            rules={getValidationRules(field)}
            getValueProps={(value) => ({ value: normalizeMediaUrl(value) })}
            getValueFromEvent={(eventOrString) =>
              mediaValueFromUrlInput(eventOrString, form.getFieldValue(fieldPath))
            }
          >
            <Input disabled={isFieldDisabled} placeholder="https://" allowClear />
          </Form.Item>
        );

      case "geo":
        // Read-only: typing here used to replace the coordinates with plain text.
        return (
          <Form.Item
            name={fieldPath}
            label={renderLabel(field)}
            tooltip={fieldHint(field)}
            getValueProps={(value) => ({ value: value ? JSON.stringify(value) : "" })}
          >
            <Input disabled placeholder="Locations can only be set through the API" />
          </Form.Item>
        );

      default:
        return (
          <Form.Item
            name={fieldPath}
            label={renderLabel(field)}
            tooltip={fieldHint(field)}
            rules={getValidationRules(field)}
          >
            <Input disabled={isFieldDisabled} />
          </Form.Item>
        );
    }
  };

  // Short values share a row. Everything else needs the full width.
  const isShort = (field: FieldDefinition) =>
    ["number", "boolean", "date"].includes(field.field_type) ||
    (field.field_type === "list" &&
      Boolean(field.validation?.fixed_list_elements?.length) &&
      resolveListFieldSubType({
        field_type: "list",
        field_sub_type: field.field_sub_type,
        validation: field.validation,
      }) !== Field_Sub_Type_Enum.MultiSelect);

  return (
    <FormSection>
      {[...fields]
        .sort((a, b) => a.serial - b.serial)
        .map((field) =>
          isShort(field) ? (
            <div key={field.identifier}>{renderField(field)}</div>
          ) : (
            <FormSection.Wide key={field.identifier}>{renderField(field)}</FormSection.Wide>
          ),
        )}
    </FormSection>
  );
};

export default DynamicFormGenerator;
