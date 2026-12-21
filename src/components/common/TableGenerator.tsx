import React, { useMemo } from "react";
import { Modal, Tag, type TableProps } from "antd";
import DataTable, { type DataTableProps } from "../ui/DataTable";
import type { DataColumn } from "../ui/columns";
import RowMenu from "../ui/RowMenu";
import ExpandedRowContent from "./ExpandedRowContent";
import { EMPTY_VALUE, formatDate } from "../../lib/format";
import { classifyFields, formatFieldName, getSimpleDisplayValue } from "../../utils/dataTypes";

type RecordRow = Record<string, unknown>;

export interface RecordField {
  identifier?: string | null;
  label?: string | null;
  serial?: number | null;
}

interface TableGeneratorProps extends Pick<
  DataTableProps<RecordRow>,
  "title" | "extra" | "viewKey" | "loading"
> {
  data: RecordRow[];
  /** The model's fields, for their labels and order. */
  fields?: RecordField[];
  emptyText?: string;
  /** Leave out when nothing can be done with a selection. */
  selection?: {
    keys: React.Key[];
    onChange: (keys: React.Key[]) => void;
    /** Use `radio` when only one record may be chosen. */
    type?: "checkbox" | "radio";
  };
  onEdit?: (record: RecordRow) => void;
  onDelete?: (record: RecordRow) => void;
  onDuplicate?: (record: RecordRow) => void;
  onRelation?: (record: RecordRow) => void;
  pagination?: TableProps<RecordRow>["pagination"];
}

/** Columns beside the first one, the status and the date. The rest open with the row. */
const SIDE_COLUMNS = 2;
const TITLE_FIELDS = ["name", "title", "label", "email", "phone"];

/** The records of any model. Columns come from the model's fields. */
const TableGenerator: React.FC<TableGeneratorProps> = ({
  data,
  fields,
  emptyText = "No records yet.",
  selection,
  onEdit,
  onDelete,
  onDuplicate,
  onRelation,
  pagination,
  ...table
}) => {
  const [modal, modalHolder] = Modal.useModal();
  const { simpleFields, complexFields } = useMemo(() => classifyFields(data), [data]);

  const labels = new Map(fields?.map((field) => [field.identifier, field.label]));
  const serials = new Map(fields?.map((field) => [field.identifier, field.serial ?? 0]));
  const labelOf = (key: string) => labels.get(key) || formatFieldName(key);
  const position = (key: string) => serials.get(key) ?? Number.MAX_SAFE_INTEGER;

  const ordered = [...simpleFields].sort((a, b) => position(a) - position(b));
  const titleField = TITLE_FIELDS.find((key) => ordered.includes(key)) ?? ordered[0];
  const others = ordered.filter((key) => key !== titleField);
  const nameOf = (record: RecordRow) =>
    String((titleField && record[titleField]) || record.id || "this record");

  const columns: DataColumn<RecordRow>[] = [
    {
      title: titleField ? labelOf(titleField) : "Record",
      key: titleField ?? "id",
      priority: "main",
      render: (_, record) => <span className="mono-cell-title">{nameOf(record)}</span>,
    },
    ...others.map((key, index): DataColumn<RecordRow> => ({
      title: labelOf(key),
      key,
      ellipsis: true,
      priority: index < SIDE_COLUMNS ? "secondary" : "detail",
      render: (_, record) =>
        record[key] == null || record[key] === ""
          ? EMPTY_VALUE
          : getSimpleDisplayValue(record[key]),
    })),
    {
      // "meta." keeps these apart from fields of the model with the same name.
      title: "Status",
      key: "meta.status",
      priority: "main",
      width: 120,
      render: (_, record) => {
        const status = (record.meta as { status?: string } | undefined)?.status || "draft";
        return (
          <Tag color={status === "published" ? "green" : "orange"} className="console-capitalize">
            {status}
          </Tag>
        );
      },
    },
    {
      title: "Created",
      key: "meta.created_at",
      width: 140,
      render: (_, record) =>
        formatDate((record.meta as { created_at?: string } | undefined)?.created_at),
    },
    {
      title: "ID",
      key: "meta.id",
      priority: "detail",
      render: (_, record) => String(record.id),
    },
  ];

  if (onEdit || onDelete || onDuplicate || onRelation) {
    columns.push({
      title: "",
      key: "actions",
      width: 56,
      align: "right",
      render: (_, record) => (
        <RowMenu
          label={nameOf(record)}
          items={[
            ...(onEdit ? [{ key: "edit", label: "Edit", onClick: () => onEdit(record) }] : []),
            ...(onRelation
              ? [{ key: "relations", label: "Relations", onClick: () => onRelation(record) }]
              : []),
            ...(onDuplicate
              ? [{ key: "duplicate", label: "Duplicate", onClick: () => onDuplicate(record) }]
              : []),
            ...(onDelete
              ? [
                  { type: "divider" as const },
                  {
                    key: "delete",
                    label: "Delete",
                    danger: true,
                    onClick: () => {
                      modal.confirm({
                        title: `Delete “${nameOf(record)}”?`,
                        content: "This can't be undone.",
                        okText: "Delete",
                        okButtonProps: { danger: true },
                        onOk: () => onDelete(record),
                      });
                    },
                  },
                ]
              : []),
          ]}
        />
      ),
    });
  }

  return (
    <>
      {modalHolder}
      <DataTable<RecordRow>
        {...table}
        columns={columns}
        dataSource={data}
        rowKey={(record) => String(record.id)}
        locale={{ emptyText }}
        rowSelection={
          selection
            ? {
                type: selection.type,
                selectedRowKeys: selection.keys,
                onChange: selection.onChange,
              }
            : undefined
        }
        onRow={onEdit ? (record) => ({ onClick: () => onEdit(record) }) : undefined}
        rowDetails={
          complexFields.length > 0
            ? (record) => (
                <ExpandedRowContent
                  record={record}
                  complexFields={complexFields}
                  labelOf={labelOf}
                />
              )
            : undefined
        }
        pagination={pagination ?? { pageSize: 20, showSizeChanger: false, hideOnSinglePage: true }}
      />
    </>
  );
};

export default TableGenerator;
