import React, { useMemo, useState } from "react";
import { Checkbox, Input, Typography } from "antd";
import type { LogicPermissionsSectionProps } from "../../types/roles";
import { ALL_FUNCTIONS, mergeFunctionChoice } from "../../lib/apiPermissions";
import "./roles.css";

const { Text } = Typography;

const SEARCH_THRESHOLD = 8;
const NONE: string[] = [];

/** Which functions may be called. Use inside `<Form.Item name="logic_executions" noStyle>`. */
const LogicPermissionsSection: React.FC<LogicPermissionsSectionProps> = ({
  functions,
  value = NONE,
  onChange,
  disabled = false,
  emptyMeansAll = false,
}) => {
  const [search, setSearch] = useState("");
  const all = value.includes(ALL_FUNCTIONS);

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q ? functions.filter((name) => name.toLowerCase().includes(q)) : functions;
  }, [functions, search]);

  const chosen = value.filter((name) => name !== ALL_FUNCTIONS).length;

  return (
    <div className="permission-editor">
      <Checkbox
        checked={all}
        disabled={disabled}
        onChange={(event) => onChange?.(event.target.checked ? [ALL_FUNCTIONS] : [])}
      >
        All functions, including new ones
      </Checkbox>
      {all ? null : (
        <>
          <Text type="secondary">
            {functions.length === 0
              ? "This project has no functions yet."
              : chosen === 0 && emptyMeansAll
                ? "None ticked: every function is allowed."
                : `${chosen} of ${functions.length} functions allowed`}
          </Text>
          {functions.length >= SEARCH_THRESHOLD ? (
            <div className="permission-editor__tools">
              <Input
                allowClear
                placeholder="Search functions"
                aria-label="Search functions"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>
          ) : null}
          {functions.length > 0 ? (
            <Checkbox.Group
              className="function-list"
              value={value}
              disabled={disabled}
              onChange={(checked) => onChange?.(mergeFunctionChoice(value, shown, checked))}
            >
              {shown.map((name) => (
                <Checkbox key={name} value={name}>
                  {name}
                </Checkbox>
              ))}
              {shown.length === 0 ? <Text type="secondary">No functions match.</Text> : null}
            </Checkbox.Group>
          ) : null}
        </>
      )}
    </div>
  );
};

export default LogicPermissionsSection;
