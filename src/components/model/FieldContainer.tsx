import React, { useState } from "react";
import { Badge, Button } from "antd";
import type { FieldInfo, DrawerParam } from "../../types/model";
import type { SchemaOverlayChangeKind } from "../../types/schemaDraftOverlay";
import { useSortableDragHandle } from "../../contexts/SortableDragHandleContext";
import RowMenu from "../ui/RowMenu";
import SchemaRow from "./SchemaRow";
import {
  ArrowLeftRight,
  Calendar,
  ChevronDown,
  ChevronRight,
  Copy,
  Database,
  FileText,
  GripVertical,
  Menu,
  Pencil,
  Settings,
  ToggleLeft,
  Trash2,
  Upload,
} from "lucide-react";

interface FieldContainerProps {
  field: FieldInfo;
  openDrawer: (data: DrawerParam) => void;
  objectIdentifier: string;
  children?: React.ReactNode;
  overlayKind?: SchemaOverlayChangeKind;
  draftVersionLabel?: string;
  disableActions?: boolean;
  overlayPreviousLabel?: string;
}

const FieldContainer: React.FC<FieldContainerProps> = ({
  field,
  openDrawer,
  objectIdentifier,
  children,
  overlayKind = "live",
  draftVersionLabel,
  disableActions = false,
  overlayPreviousLabel,
}) => {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const dragHandle = useSortableDragHandle();

  const getFieldIcon = (fieldType?: string) => {
    switch (fieldType) {
      case "text":
        return <FileText size={16} strokeWidth={1.75} />;
      case "richtext":
        return <Pencil size={16} strokeWidth={1.75} />;
      case "datetime":
        return <Calendar size={16} strokeWidth={1.75} />;
      case "file":
        return <Upload size={16} strokeWidth={1.75} />;
      case "boolean":
        return <ToggleLeft size={16} strokeWidth={1.75} />;
      case "repeated":
      case "array":
        return <Menu size={16} strokeWidth={1.75} />;
      case "object":
        return <Database size={16} strokeWidth={1.75} />;
      default:
        return <FileText size={16} strokeWidth={1.75} />;
    }
  };

  const isSystemRelation = field.system_generated && field.field_type === "relation";
  const isRemoved = overlayKind === "removed";

  const menuItems = [
    {
      key: "configure",
      label: isSystemRelation ? "Configure (System Relation)" : "Configure",
      icon: <Settings size={16} strokeWidth={1.75} />,
      disabled: isSystemRelation || isRemoved || disableActions,
      onClick: () =>
        openDrawer({
          field,
          type: "configure",
          objectIdentifier,
        }),
    },
    {
      key: "rename",
      label: "Rename",
      icon: <Pencil size={16} strokeWidth={1.75} />,
      disabled: isRemoved || disableActions,
      onClick: () =>
        openDrawer({
          field,
          type: "rename",
          objectIdentifier,
        }),
    },
    {
      key: "duplicate",
      label: "Duplicate",
      icon: <Copy size={16} strokeWidth={1.75} />,
      disabled: isRemoved || disableActions,
      onClick: () =>
        openDrawer({
          field,
          type: "duplicate",
          objectIdentifier,
        }),
    },
    {
      key: "changeType",
      label: "Change Type",
      icon: <ArrowLeftRight size={16} strokeWidth={1.75} />,
      disabled: isRemoved || disableActions,
      onClick: () =>
        openDrawer({
          field,
          type: "changeType",
          objectIdentifier,
        }),
    },
    {
      type: "divider" as const,
    },
    {
      key: "delete",
      label: "Delete",
      icon: <Trash2 size={16} strokeWidth={1.75} />,
      danger: true,
      disabled: isRemoved || disableActions,
      onClick: () =>
        openDrawer({
          field,
          type: "delete",
          objectIdentifier,
        }),
    },
  ];

  const isCollapsibleField =
    field.field_type === "object" ||
    field.field_type === "repeated" ||
    field.field_type === "array";

  const typeLabel = `${field.field_type || "Unknown"} field`;
  const canCollapse = isCollapsibleField && Boolean(children);

  return (
    <SchemaRow
      name={field.label || field.identifier || ""}
      overlayKind={overlayKind}
      draftVersionLabel={draftVersionLabel}
      handle={
        <div
          ref={dragHandle?.setActivatorNodeRef}
          {...(dragHandle?.listeners ?? {})}
          {...(dragHandle?.attributes ?? {})}
          className={`schema-row__handle${dragHandle ? " schema-row__handle--active" : ""}`}
        >
          <GripVertical size={16} strokeWidth={1.75} />
        </div>
      }
      icon={getFieldIcon(field.field_type)}
      tags={
        <>
          {field.identifier && field.identifier !== field.label ? (
            <span className="schema-row__code">{field.identifier}</span>
          ) : null}
          {field.validation?.required ? <Badge status="error" text="Required" /> : null}
          {field.system_generated ? <Badge status="default" text="System" /> : null}
        </>
      }
      meta={
        <>
          {field.description ? `${typeLabel} · ${field.description}` : typeLabel}
          {overlayPreviousLabel ? (
            <>
              {" · "}
              <del>was {overlayPreviousLabel}</del>
            </>
          ) : null}
        </>
      }
      actions={
        <>
          {canCollapse ? (
            <Button
              type="text"
              aria-label={isCollapsed ? "Show nested fields" : "Hide nested fields"}
              aria-expanded={!isCollapsed}
              icon={
                isCollapsed ? (
                  <ChevronRight size={16} strokeWidth={1.75} />
                ) : (
                  <ChevronDown size={16} strokeWidth={1.75} />
                )
              }
              onClick={() => setIsCollapsed(!isCollapsed)}
            />
          ) : null}
          <RowMenu label={field.label || field.identifier || "field"} items={menuItems} />
        </>
      }
    >
      {canCollapse && !isCollapsed ? children : null}
    </SchemaRow>
  );
};

export default FieldContainer;
