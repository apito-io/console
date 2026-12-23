/**
 * Host slots for plugin record fields (manifest contributions.record_fields): values a
 * plugin keeps on a host record such as a tenant or a subscription. The engine stores them
 * as plugin id → key → value and validates them; these components show and edit them in the
 * host's own forms and lists without knowing any plugin.
 */
import React, { useEffect, useMemo, useState } from "react";
import { Form, Input, InputNumber, Select, Space, Switch, Tag, Tooltip } from "antd";
import type { ColumnsType } from "antd/es/table";
import { useQuery } from "@tanstack/react-query";

import type { PluginRecordFieldContribution } from "./contributions";
import pluginRegistry from "./PluginRegistry";
import { pluginFetch } from "./pluginRest";

export type PluginFieldValues = Record<string, Record<string, unknown>>;

/** List filter on one plugin field (engine PluginFieldFilter). */
export type PluginFieldFilter = { plugin: string; key: string; value?: string };

export type RegisteredRecordField = PluginRecordFieldContribution & {
  pluginId: string;
};

export type RecordFieldOption = { value: string; label: string };

/** Form path of a plugin field under `name` (default plugin_fields). */
export function pluginFieldPath(
  field: Pick<RegisteredRecordField, "pluginId" | "key">,
  name = "plugin_fields",
): [string, string, string] {
  return [name, field.pluginId, field.key];
}

/** Fields that activated, working plugins declare for entity, in plugin id order. */
export function recordFieldsFor(entity: string): RegisteredRecordField[] {
  const plugins = Array.from(pluginRegistry.getState().plugins.values())
    .filter((p) => p.config.activated && !p.config.blockedReason)
    .sort((a, b) => a.config.name.localeCompare(b.config.name));
  const out: RegisteredRecordField[] = [];
  for (const p of plugins) {
    for (const f of p.config.contributions?.record_fields ?? []) {
      if (f.entity === entity) out.push({ ...f, pluginId: p.config.name });
    }
  }
  return out;
}

/** recordFieldsFor, kept up to date as plugins load. */
export function usePluginRecordFields(entity: string): RegisteredRecordField[] {
  const [version, setVersion] = useState(0);
  useEffect(() => pluginRegistry.subscribe(() => setVersion((v) => v + 1)), []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => recordFieldsFor(entity), [version, entity]);
}

/** Reads a plugin's option list: [{value, label}] or {options|data: [...]}. */
export function parseRecordFieldOptions(raw: unknown): RecordFieldOption[] {
  const list = Array.isArray(raw)
    ? raw
    : Array.isArray((raw as { options?: unknown })?.options)
      ? (raw as { options: unknown[] }).options
      : Array.isArray((raw as { data?: unknown })?.data)
        ? (raw as { data: unknown[] }).data
        : [];
  return list
    .map((o) => {
      const item = o as { value?: unknown; label?: unknown };
      const value = item?.value == null ? "" : String(item.value);
      const label = item?.label == null || item.label === "" ? value : String(item.label);
      return { value, label };
    })
    .filter((o) => o.value !== "");
}

/** The choices of a select field: fixed values, or the plugin's options route. */
export function useRecordFieldOptions(field: RegisteredRecordField): {
  options: RecordFieldOption[];
  loading: boolean;
} {
  const rest = field.type === "select" ? field.options?.rest : undefined;
  const query = useQuery({
    queryKey: ["plugin-record-field-options", field.pluginId, rest],
    queryFn: async () => parseRecordFieldOptions(await pluginFetch(field.pluginId, rest!)),
    enabled: Boolean(rest),
    staleTime: 60_000,
  });
  const fixed = useMemo(
    () =>
      (field.options?.values ?? []).map((o) => ({ value: o.value, label: o.label || o.value })),
    [field.options?.values],
  );
  if (!rest) return { options: fixed, loading: false };
  return { options: query.data ?? [], loading: query.isLoading };
}

function formatFieldValue(
  field: RegisteredRecordField,
  value: unknown,
  options: RecordFieldOption[],
): string {
  if (value === null || value === undefined || value === "") return "";
  switch (field.type) {
    case "select": {
      const v = String(value);
      return options.find((o) => o.value === v)?.label ?? v;
    }
    case "boolean":
      return value ? "Yes" : "No";
    case "money":
      return typeof value === "number"
        ? value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
        : String(value);
    default:
      return String(value);
  }
}

/** One plugin field value as text (select values show their label). */
export const PluginFieldValue: React.FC<{
  field: RegisteredRecordField;
  value: unknown;
  empty?: React.ReactNode;
}> = ({ field, value, empty = "—" }) => {
  const { options } = useRecordFieldOptions(field);
  const text = formatFieldValue(field, value, options);
  return <>{text === "" ? empty : text}</>;
};

/** The value of field in a record's plugin_fields. */
export function readPluginField(
  values: PluginFieldValues | null | undefined,
  field: Pick<RegisteredRecordField, "pluginId" | "key">,
): unknown {
  return values?.[field.pluginId]?.[field.key];
}

const FieldInput: React.FC<{
  field: RegisteredRecordField;
  value?: unknown;
  onChange?: (v: unknown) => void;
  disabled?: boolean;
}> = ({ field, value, onChange, disabled }) => {
  const { options, loading } = useRecordFieldOptions(field);
  const off = disabled || field.read_only;
  switch (field.type) {
    case "select":
      return (
        <Select
          allowClear={!field.required}
          showSearch
          optionFilterProp="label"
          loading={loading}
          disabled={off}
          options={options}
          value={(value as string | undefined) ?? undefined}
          onChange={(v) => onChange?.(v ?? "")}
        />
      );
    case "number":
    case "money":
      return (
        <InputNumber
          style={{ width: "100%" }}
          disabled={off}
          step={field.type === "money" ? 0.01 : 1}
          value={typeof value === "number" ? value : undefined}
          onChange={(v) => onChange?.(v ?? undefined)}
        />
      );
    case "boolean":
      return <Switch disabled={off} checked={Boolean(value)} onChange={(v) => onChange?.(v)} />;
    case "date":
      return (
        <Input
          type="date"
          disabled={off}
          value={typeof value === "string" ? value.slice(0, 10) : ""}
          onChange={(e) => onChange?.(e.target.value)}
        />
      );
    default:
      return (
        <Input
          disabled={off}
          value={(value as string | undefined) ?? ""}
          onChange={(e) => onChange?.(e.target.value)}
        />
      );
  }
};

/**
 * Form items for the plugin fields of entity, inside the host's antd Form. Values live at
 * [name, pluginId, key]; give the form the record's plugin_fields as initial value of name.
 */
export const PluginRecordFieldItems: React.FC<{
  entity: string;
  name?: string;
  disabled?: boolean;
}> = ({ entity, name = "plugin_fields", disabled }) => {
  const fields = usePluginRecordFields(entity);
  if (fields.length === 0) return null;
  return (
    <>
      {fields.map((field) => (
        <Form.Item
          key={`${field.pluginId}.${field.key}`}
          name={pluginFieldPath(field, name)}
          label={field.label}
          tooltip={field.help}
          valuePropName={field.type === "boolean" ? "checked" : "value"}
          rules={
            field.required && !field.read_only
              ? [{ required: true, message: `${field.label} is required` }]
              : undefined
          }
        >
          {field.type === "boolean" ? (
            <Switch disabled={disabled || field.read_only} />
          ) : (
            <FieldInput field={field} disabled={disabled} />
          )}
        </Form.Item>
      ))}
    </>
  );
};

/**
 * The plugin_fields change to send for a form: every editable field the user filled, and
 * null for one that had a value and was emptied (the engine removes it). Read-only fields
 * are never sent. Undefined when nothing changed.
 */
export function pluginFieldsForSubmit(
  fields: RegisteredRecordField[],
  formValues: PluginFieldValues | null | undefined,
  initial?: PluginFieldValues | null,
): Record<string, Record<string, unknown>> | undefined {
  const out: Record<string, Record<string, unknown>> = {};
  for (const field of fields) {
    if (field.read_only) continue;
    const next = formValues?.[field.pluginId]?.[field.key];
    const before = initial?.[field.pluginId]?.[field.key];
    const blank = next === undefined || next === null || next === "";
    const beforeBlank = before === undefined || before === null || before === "";
    let send: unknown = undefined;
    if (blank) {
      if (!beforeBlank) send = null;
    } else if (next !== before) {
      send = next;
    }
    if (send !== undefined) {
      (out[field.pluginId] ??= {})[field.key] = send;
    }
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

/**
 * Form values from a record's stored plugin fields: every stored value (also of plugins that
 * have not loaded yet), and undefined for each declared field the record lacks, so
 * form.setFieldsValue also clears what a previous record left behind.
 */
export function pluginFieldFormValues(
  fields: RegisteredRecordField[],
  values?: PluginFieldValues | null,
): PluginFieldValues {
  const out: PluginFieldValues = {};
  for (const [pluginId, keys] of Object.entries(values ?? {})) {
    if (keys && typeof keys === "object") out[pluginId] = { ...keys };
  }
  for (const field of fields) {
    const own = (out[field.pluginId] ??= {});
    if (!(field.key in own)) own[field.key] = undefined;
  }
  return out;
}

/** Table columns for the list_column fields of entity. */
export function pluginFieldColumns<T>(
  fields: RegisteredRecordField[],
  read: (row: T) => PluginFieldValues | null | undefined,
): ColumnsType<T> {
  return fields
    .filter((f) => f.list_column)
    .map((field) => ({
      key: `plugin:${field.pluginId}:${field.key}`,
      title: field.label,
      render: (_: unknown, row: T) => (
        <PluginFieldValue field={field} value={readPluginField(read(row), field)} />
      ),
    }));
}

const FilterInput: React.FC<{
  field: RegisteredRecordField;
  value?: string;
  onChange: (v?: string) => void;
}> = ({ field, value, onChange }) => {
  const { options, loading } = useRecordFieldOptions(field);
  if (field.type === "select" || field.type === "boolean") {
    const choices =
      field.type === "boolean"
        ? [
            { value: "true", label: "Yes" },
            { value: "false", label: "No" },
          ]
        : options;
    return (
      <Select
        allowClear
        showSearch
        optionFilterProp="label"
        placeholder={field.label}
        loading={loading}
        options={choices}
        value={value}
        onChange={(v) => onChange(v || undefined)}
        style={{ minWidth: 160 }}
      />
    );
  }
  return (
    <Input.Search
      allowClear
      placeholder={field.label}
      defaultValue={value}
      onSearch={(v) => onChange(v.trim() || undefined)}
      style={{ width: 180 }}
    />
  );
};

/**
 * List filters for the filter fields of entity. The engine filters on one plugin field at a
 * time, so choosing one clears the others.
 */
export const PluginFieldFilterControls: React.FC<{
  entity: string;
  value?: PluginFieldFilter;
  onChange: (filter?: PluginFieldFilter) => void;
}> = ({ entity, value, onChange }) => {
  const fields = usePluginRecordFields(entity).filter((f) => f.filter);
  if (fields.length === 0) return null;
  return (
    <Space wrap>
      {fields.map((field) => {
        const active = value?.plugin === field.pluginId && value?.key === field.key;
        return (
          <FilterInput
            key={`${field.pluginId}.${field.key}`}
            field={field}
            value={active ? value?.value : undefined}
            onChange={(v) =>
              onChange(v === undefined ? undefined : { plugin: field.pluginId, key: field.key, value: v })
            }
          />
        );
      })}
    </Space>
  );
};

/** Read-only list of a record's plugin fields (for detail views). */
export const PluginFieldSummary: React.FC<{
  entity: string;
  values: PluginFieldValues | null | undefined;
}> = ({ entity, values }) => {
  const fields = usePluginRecordFields(entity);
  const shown = fields.filter((f) => readPluginField(values, f) !== undefined);
  if (shown.length === 0) return null;
  return (
    <Space wrap size={[4, 4]}>
      {shown.map((field) => (
        <Tooltip key={`${field.pluginId}.${field.key}`} title={field.help}>
          <Tag>
            {field.label}: <PluginFieldValue field={field} value={readPluginField(values, field)} />
          </Tag>
        </Tooltip>
      ))}
    </Space>
  );
};
