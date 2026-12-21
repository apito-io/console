import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button, Collapse, Dropdown, Input, Select, Table, Typography } from "antd";
import type { ColumnsType } from "antd/es/table";
import { ChevronDown } from "lucide-react";
import type {
  ApiPermissions,
  ApiPermissionsTableProps,
  CrudOperation,
  ModelPermissions,
} from "../../types/roles";
import {
  CREATE_PERMISSION_OPTIONS,
  CRUD_PERMISSION_OPTIONS,
  PERMISSION_PRESETS,
} from "../../types/roles";
import { accessSummary, countAccess, patchPermissions } from "../../lib/apiPermissions";
import { useCompactShell } from "../mobile/useCompactShell";
import "./roles.css";

const OPERATIONS: { key: CrudOperation; label: string }[] = [
  { key: "read", label: "Read" },
  { key: "create", label: "Create" },
  { key: "update", label: "Update" },
  { key: "delete", label: "Delete" },
];
const PAGE_SIZE = 50;

const optionsFor = (operation: CrudOperation) =>
  operation === "create" ? CREATE_PERMISSION_OPTIONS : CRUD_PERMISSION_OPTIONS;

interface ScopeSelectProps {
  model: string;
  operation: CrudOperation;
  level: string;
  disabled: boolean;
  onSet: (models: string[], patch: Partial<ModelPermissions>) => void;
}

// Memoized: a change to one model must not redraw every select in the table.
const ScopeSelect = React.memo<ScopeSelectProps>(
  ({ model, operation, level, disabled, onSet }) => (
    <Select
      className="permission-select"
      disabled={disabled}
      value={level}
      options={optionsFor(operation)}
      popupMatchSelectWidth={false}
      aria-label={`${model} ${operation}`}
      onChange={(next) => onSet([model], { [operation]: next } as Partial<ModelPermissions>)}
    />
  ),
);
ScopeSelect.displayName = "ScopeSelect";

const EMPTY: ApiPermissions = {};

/**
 * What a role or plan may do with each model.
 *
 * Use it inside `<Form.Item name="api_permissions" noStyle>`. It always hands back the whole
 * set, because the engine replaces everything it had with what is saved: models hidden by the
 * search or on another page have to be part of the value.
 */
const ApiPermissionsTable: React.FC<ApiPermissionsTableProps> = ({
  models,
  value = EMPTY,
  onChange,
  disabled = false,
}) => {
  const compact = useCompactShell();
  const [search, setSearch] = useState("");

  const latest = useRef({ value, onChange });
  useEffect(() => {
    latest.current = { value, onChange };
  });
  const setPermissions = useCallback(
    (targets: string[], patch: Partial<ModelPermissions>) =>
      latest.current.onChange?.(patchPermissions(latest.current.value, targets, patch)),
    [],
  );

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q ? models.filter((model) => model.toLowerCase().includes(q)) : models;
  }, [models, search]);
  const rows = useMemo(() => shown.map((model) => ({ model })), [shown]);
  const counts = countAccess(models, value);
  const target = search.trim() ? `the ${shown.length} shown` : "all models";
  const bulkDisabled = disabled || shown.length === 0;

  const scope = (model: string, operation: CrudOperation) => (
    <ScopeSelect
      model={model}
      operation={operation}
      level={value[model]?.[operation] ?? "none"}
      disabled={disabled}
      onSet={setPermissions}
    />
  );

  const columns: ColumnsType<{ model: string }> = [
    {
      title: "Model",
      key: "model",
      render: (_, { model }) => <span className="permission-model">{model}</span>,
    },
    ...OPERATIONS.map(({ key, label }) => ({
      key,
      width: 152,
      title: (
        <Dropdown
          trigger={["click"]}
          disabled={bulkDisabled}
          menu={{
            items: optionsFor(key).map((option) => ({
              key: option.value,
              label: `Set ${target} to “${option.label}”`,
              onClick: () =>
                setPermissions(shown, { [key]: option.value } as Partial<ModelPermissions>),
            })),
          }}
        >
          <Button type="text" size="small" aria-label={`Set ${label.toLowerCase()} for ${target}`}>
            {label}
            <ChevronDown size={14} />
          </Button>
        </Dropdown>
      ),
      render: (_: unknown, { model }: { model: string }) => scope(model, key),
    })),
  ];

  const emptyText = search.trim() ? "No models match." : "No models yet.";

  return (
    <div className="permission-editor">
      <Typography.Text type="secondary">
        {counts.total} models · {counts.readable} readable · {counts.writable} writable
      </Typography.Text>
      <div className="permission-editor__tools">
        <Input
          allowClear
          placeholder="Search models"
          aria-label="Search models"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <Dropdown
          trigger={["click"]}
          disabled={bulkDisabled}
          menu={{
            items: PERMISSION_PRESETS.map((preset) => ({
              key: preset.id,
              label: preset.label,
              onClick: () => setPermissions(shown, preset.permissions),
            })),
          }}
        >
          <Button>
            Set {target} to…
            <ChevronDown size={14} />
          </Button>
        </Dropdown>
      </div>
      {compact ? (
        shown.length > 0 ? (
          <Collapse
            className="permission-list"
            items={shown.map((model) => ({
              key: model,
              label: (
                <span className="permission-list__label">
                  <span className="permission-model">{model}</span>
                  <span className="permission-list__summary">{accessSummary(value[model])}</span>
                </span>
              ),
              children: (
                <div className="permission-list__fields">
                  {OPERATIONS.map(({ key, label }) => (
                    <div key={key}>
                      <div className="permission-list__operation">{label}</div>
                      {scope(model, key)}
                    </div>
                  ))}
                </div>
              ),
            }))}
          />
        ) : (
          <Typography.Text type="secondary">{emptyText}</Typography.Text>
        )
      ) : (
        <Table
          className="mono-table"
          size="small"
          rowKey="model"
          dataSource={rows}
          columns={columns}
          scroll={{ y: 420 }}
          pagination={
            shown.length > PAGE_SIZE
              ? { pageSize: PAGE_SIZE, showSizeChanger: false, showTotal: (n) => `${n} models` }
              : false
          }
          locale={{ emptyText }}
        />
      )}
    </div>
  );
};

export default ApiPermissionsTable;
