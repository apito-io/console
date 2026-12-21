import React from "react";
import { EMPTY_VALUE } from "../../lib/format";
import { formatFieldName } from "../../utils/dataTypes";

interface ExpandedRowContentProps {
  record: Record<string, unknown>;
  complexFields: string[];
  /** Turns a field's name into its label. */
  labelOf?: (key: string) => string;
}

const Value: React.FC<{ value: unknown }> = ({ value }) => {
  if (value == null || value === "") return <>{EMPTY_VALUE}</>;
  if (Array.isArray(value)) {
    if (value.length === 0) return <>{EMPTY_VALUE}</>;
    if (value.every((item) => item === null || typeof item !== "object")) {
      return <>{value.join(", ")}</>;
    }
    return (
      <>
        {value.map((item, index) => (
          <Value key={index} value={item} />
        ))}
      </>
    );
  }
  if (typeof value === "object") {
    return (
      <dl className="data-facts">
        {Object.entries(value).map(([key, inner]) => (
          <div key={key} className="data-facts__row">
            <dt>{formatFieldName(key)}</dt>
            <dd>
              <Value value={inner} />
            </dd>
          </div>
        ))}
      </dl>
    );
  }
  if (typeof value === "boolean") return <>{value ? "Yes" : "No"}</>;
  return <>{String(value)}</>;
};

/** Objects and lists of a record, which do not fit in a table cell. */
const ExpandedRowContent: React.FC<ExpandedRowContentProps> = ({
  record,
  complexFields,
  labelOf = formatFieldName,
}) => (
  <dl className="data-facts">
    {complexFields.map((key) => (
      <div key={key} className="data-facts__row">
        <dt>{labelOf(key)}</dt>
        <dd>
          <Value value={record[key]} />
        </dd>
      </div>
    ))}
  </dl>
);

export default ExpandedRowContent;
