import React, { useState, useContext, useEffect, useMemo, useRef } from "react";
import {
  Typography,
  Button,
  Space,
  Empty,
  message,
  Alert,
  Skeleton,
} from "antd";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  closestCorners,
  DragOverlay,
} from "@dnd-kit/core";
import { restrictToVerticalAxis } from "@dnd-kit/modifiers";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { useParams, useLocation, useNavigate } from "../../router/navigation";
import {
  useGetModelDetailsQuery,
  useGetOnlyModelsInfoQuery,
  useRearrangeFieldSerialMutation,
} from "../../generated_gql/tanstack-query";
import {
  ContentContext,
  type ContentContextType,
} from "../../contexts/ContentContext";
import { isTargetOf } from "../../lib/contentTarget";
import {
  dedupeFieldsByIdentifier,
  fieldRowId,
  fieldIdentifierFromSortableId,
  nestedSortableId,
  parentIdentifierFromSortableId,
  rootSortableId,
} from "../../utils/modelFields";
import type { FieldInfo, SubFieldInfo, DrawerParam } from "../../types/model";
import FieldContainer from "../../components/model/FieldContainer";
import RelationContainer from "../../components/model/RelationContainer";
import RelationshipConfigurationDrawer from "../../components/model/RelationshipConfigurationDrawer";
import SchemaOverlayBadge, {
  schemaOverlayTextStyle,
} from "../../components/model/SchemaOverlayBadge";
import RightSidebar from "../../components/model/RightSidebar";
import SortableField from "../../components/model/SortableField";
import FieldOperationDialogs, {
  type FieldOperation,
} from "../../components/model/FieldOperationDialogs";
import FormDrawer from "../../components/ui/FormDrawer";
import "../../components/ui/DataTable.css";
import { useConsoleExtensions } from "../../contexts/ConsoleExtensionsContext";
import { useQueryClient } from "@tanstack/react-query";
import { invalidateModelQueries } from "../../lib/schemaCache";
import ConsolePageHeader from "../../components/console/ConsolePageHeader";
import "../../components/console/ConsoleShell.css";
import { CirclePlus, Info } from "lucide-react";

const { Text } = Typography;

const ModelPage: React.FC = () => {
  const queryClient = useQueryClient();
  const params = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const context = useContext(ContentContext) as ContentContextType | null;
  const { schemaDraftOverlay, onSchemaMutationCompleted } =
    useConsoleExtensions();

  const refreshSchemaView = async () => {
    hasLocalChanges.current = false;
    await onSchemaMutationCompleted?.();
  };

  // Get model name from ContentContext (set by left sidebar selection)
  const [resolvedModelName, setResolvedModelName] = useState<string>("");
  // Until the layout has caught up, the context may still describe the previous model.
  const target = isTargetOf(context?.state?.target ?? "", params?.model)
    ? (context?.state?.target ?? "")
    : "";
  const isSinglePage = Boolean(target && context?.state?.single_page);

  // Determine initial model name
  const initialModelName = target || params?.model || "";

  const [repeatedFieldIdentifier, setRepeatedFieldIdentifier] = useState("");
  const [isConnectionSettingDrawer, setIsConnectionSettingDrawer] =
    useState(false);
  const [selectedConnectionIndex, setSelectedConnectionIndex] = useState<
    number | null
  >(null);
  const [isRightSidebarVisible, setIsRightSidebarVisible] = useState(false);
  const [selectedFieldForEdit, setSelectedFieldForEdit] =
    useState<FieldInfo | null>(null);
  const [isEditingField, setIsEditingField] = useState(false);

  const [isModelSettingsDrawerVisible, setIsModelSettingsDrawerVisible] = useState(false);
  const [fieldOperation, setFieldOperation] = useState<FieldOperation | null>(null);


  const { mutateAsync: rearrangeFieldSerial } = useRearrangeFieldSerialMutation();

  // Local fields state for DnD operations
  const [localFields, setLocalFields] = useState<FieldInfo[]>([]);

  // Drag state management
  const [isDragging, setIsDragging] = useState(false);
  const [activeDragId, setActiveDragId] = useState<string | null>(null);
  const [dropIndicator, setDropIndicator] = useState<{
    parentId: string | null;
    index: number;
  } | null>(null);
  const isDraggingRef = useRef(false);
  const hasLocalChanges = useRef(false);

  // Fetch all models to resolve model name on page reload
  const { data: allModelsData } = useGetOnlyModelsInfoQuery();

  // Resolve correct model name when no context (page reload)
  useEffect(() => {
    if (target) {
      setResolvedModelName(target);
    } else if (params?.model && schemaDraftOverlay?.hasDraft) {
      const urlModelName = params.model.toLowerCase();
      const overlayMatch = schemaDraftOverlay.models.find(
        (model) => model.name.toLowerCase() === urlModelName
      );
      if (overlayMatch?.name) {
        setResolvedModelName(overlayMatch.name);
      } else if (allModelsData?.projectModelsInfo) {
        const actualModel = allModelsData.projectModelsInfo.find(
          (model) => model?.name?.toLowerCase() === urlModelName
        );
        if (actualModel?.name) {
          setResolvedModelName(actualModel.name);
        } else {
          setResolvedModelName(params.model);
        }
      } else {
        setResolvedModelName(params.model);
      }
    } else if (params?.model && allModelsData?.projectModelsInfo) {
      // Resolve from URL parameter (page reload)
      const urlModelName = params.model.toLowerCase();
      const actualModel = allModelsData.projectModelsInfo.find(
        (model) => model?.name?.toLowerCase() === urlModelName
      );

      if (actualModel?.name) {
        setResolvedModelName(actualModel.name);
      } else {
        setResolvedModelName(params.model);
      }
    } else if (initialModelName) {
      setResolvedModelName(initialModelName);
    }
  }, [
    target,
    params?.model,
    allModelsData?.projectModelsInfo,
    initialModelName,
    schemaDraftOverlay,
  ]);

  // Check for type=new query parameter and open create modal
  useEffect(() => {
    const searchParams = new URLSearchParams(location.search);
    const typeParam = searchParams.get("type");

    if (typeParam === "new") {
      // Programmatically trigger the "Add Model" button in the sidebar
      // This uses the existing modal in ConsoleLayout to avoid conflicts
      const addModelButton = document.querySelector(
        "button:has(.anticon-plus)"
      );

      if (addModelButton) {
        (addModelButton as HTMLButtonElement).click();

        // Clean up the URL parameter after triggering the modal
        searchParams.delete("type");
        const newSearch = searchParams.toString();
        const newPath = newSearch
          ? `${location.pathname}?${newSearch}`
          : location.pathname;
        navigate(newPath, { replace: true });
      }
    }
  }, [location.search, location.pathname, navigate]);

  const overlayModel = schemaDraftOverlay?.getModelOverlay(resolvedModelName);
  const modelChangeKind =
    schemaDraftOverlay?.getModelChangeKind(resolvedModelName) ?? "live";
  const useOverlayDetails = Boolean(
    schemaDraftOverlay?.hasDraft &&
      overlayModel &&
      overlayModel.overlayMeta.kind !== "removed"
  );
  const isPublishedModel = Boolean(
    allModelsData?.projectModelsInfo?.some(
      (model) =>
        model?.name?.toLowerCase() === resolvedModelName.toLowerCase()
    )
  );
  const skipLiveModelDetails =
    !resolvedModelName ||
    useOverlayDetails ||
    modelChangeKind === "added" ||
    !isPublishedModel ||
    Boolean(
      schemaDraftOverlay?.enabled &&
        schemaDraftOverlay?.hasDraft &&
        schemaDraftOverlay.loading
    );

  const {
    data: currentModelInfo,
    isLoading: loading,
    error,
    refetch: refetchModelDetails,
  } = useGetModelDetailsQuery(
    { model_name: resolvedModelName },
    { enabled: !skipLiveModelDetails }
  );

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        delay: 250,
        tolerance: 5,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const modelInfo = useOverlayDetails
    ? overlayModel
    : currentModelInfo?.projectModelsInfo?.[0];
  const modelOverlayKind =
    overlayModel?.overlayMeta.kind ??
    schemaDraftOverlay?.getModelChangeKind(resolvedModelName) ??
    "live";
  const fields = useMemo(() => {
    const raw = (modelInfo?.fields || [])
      .filter((field): field is NonNullable<typeof field> => field !== null)
      .map((field) => ({
        ...field,
        serial: field.serial ?? 0,
      })) as FieldInfo[];
    return dedupeFieldsByIdentifier(raw);
  }, [modelInfo?.fields]);
  const connections = (modelInfo?.connections || [])
    .filter((conn): conn is NonNullable<typeof conn> => conn !== null)
    .map((conn) => ({
      ...conn,
      model: conn.model ?? "",
      relation: conn.relation ?? "",
      type: conn.type ?? "",
      known_as: conn.known_as ?? "",
    }));

  // Create a stable dependency for fields
  const fieldsKey = useMemo(() => {
    return fields.map((f) => `${f.identifier}-${f.serial}`).join("|");
  }, [fields]);

  // Initialize local fields when fields change (but not during DnD operations)

  useEffect(() => {
    if (!isDragging && !isDraggingRef.current && !hasLocalChanges.current) {
      setLocalFields(fields);
    }
  }, [fieldsKey, isDragging]);

  // Root-level sortable items only. Nested lists will have their own SortableContext.
  const getRootSortableItems = (fieldList: FieldInfo[]): string[] => {
    return fieldList
      .filter((f) => !!f?.identifier)
      .map((f, idx) => rootSortableId(f, idx));
  };

  // Handle field operations (configure, rename, duplicate, delete)
  const openDrawerCallback = (data: DrawerParam) => {
    setRepeatedFieldIdentifier(data.objectIdentifier);

    switch (data.type) {
      case "configure":
        setSelectedFieldForEdit(data.field);
        setIsEditingField(true);
        setIsRightSidebarVisible(true);
        break;
      default:
        setFieldOperation({ type: data.type, field: data.field });
    }
  };

  // Handle connection/relationship operations
  const openConnectionDrawer = (index: number) => {
    setSelectedConnectionIndex(index);
    setIsConnectionSettingDrawer(true);
  };

  // Recursive function to render field structure with sub-fields
  const renderSingleStructure = (
    field: FieldInfo,
    parentPath: string[] = [],
    repeatIdentifier?: string
  ): React.ReactNode => {
    const repeatedFieldId = repeatIdentifier || "_root";
    const fieldPath = [...parentPath, field.identifier || ""].filter(Boolean);

    // Prepare nested content for collapsible fields
    let nestedContent = null;
    if (field.field_type === "repeated" || field.field_type === "object") {
      const currentRepeatedFieldId = field.identifier || "";

      nestedContent = (
        <div>
          <SortableContext
            items={(field.sub_field_info || [])
              .filter((sf) => !!sf?.identifier)
              .map((sf, idx) =>
                nestedSortableId(field.identifier || "", sf!, idx)
              )}
            strategy={verticalListSortingStrategy}
          >
            {field.sub_field_info?.length &&
              field.sub_field_info
                .slice()
                .sort(
                  (a: SubFieldInfo, b: SubFieldInfo) =>
                    (a.serial || 0) - (b.serial || 0)
                )
                .flatMap((subField: SubFieldInfo, sIdx: number, arr) => {
                  if (!subField?.identifier) return null;

                  const subFieldWithParent = {
                    ...subField,
                    parent_field: field.identifier,
                  };

                  const beforeIndicator =
                    dropIndicator &&
                    dropIndicator.parentId === field.identifier &&
                    dropIndicator.index === sIdx ? (
                      <div
                        key={`child-indicator-${field.identifier}-${sIdx}`}
                        className="model-drop-indicator"
                      />
                    ) : null;

                  return [
                    beforeIndicator,
                    <SortableField
                      key={fieldRowId(subFieldWithParent, sIdx)}
                      sortableId={nestedSortableId(
                        field.identifier || "",
                        subFieldWithParent,
                        sIdx
                      )}
                      value={renderSingleStructure(
                        subFieldWithParent,
                        fieldPath,
                        currentRepeatedFieldId
                      )}
                    />,
                    sIdx === arr.length - 1 &&
                    dropIndicator &&
                    dropIndicator.parentId === field.identifier &&
                    dropIndicator.index === arr.length ? (
                      <div
                        key={`child-indicator-end-${field.identifier}`}
                        className="model-drop-indicator"
                      />
                    ) : null,
                  ];
                })}
          </SortableContext>
          <Button
            type="dashed"
            block
            icon={<CirclePlus size={16} strokeWidth={1.75} />}
            onClick={() => {
              setRepeatedFieldIdentifier(currentRepeatedFieldId);
              setIsEditingField(false);
              setSelectedFieldForEdit(null);
              setIsRightSidebarVisible(true);
            }}
          >
            Add field to {currentRepeatedFieldId}
          </Button>
        </div>
      );
    }

    return (
      <FieldContainer
        field={field}
        openDrawer={openDrawerCallback}
        objectIdentifier={repeatedFieldId}
        overlayKind={
          schemaDraftOverlay?.getFieldOverlay(
            resolvedModelName,
            field.identifier || "",
            fieldPath.join(".")
          ).kind ?? "live"
        }
        draftVersionLabel={schemaDraftOverlay?.draftVersionLabel}
        disableActions={modelOverlayKind === "removed"}
        overlayPreviousLabel={
          schemaDraftOverlay?.getFieldOverlay(
            resolvedModelName,
            field.identifier || "",
            fieldPath.join(".")
          ).previousIdentifier
        }
      >
        {nestedContent}
      </FieldContainer>
    );
  };

  // Helper function to find field by identifier or sortable id
  const findFieldByIdentifier = (
    identifierOrSortableId: string,
    fieldList: FieldInfo[]
  ): FieldInfo | null => {
    const identifier = fieldIdentifierFromSortableId(identifierOrSortableId);
    for (const field of fieldList) {
      if (field.identifier === identifier) return field;
      if (field.sub_field_info) {
        for (const subField of field.sub_field_info) {
          if (subField?.identifier === identifier) return subField;
        }
      }
    }
    return null;
  };

  // Helper function to find parent field
  const findParentField = (
    identifierOrSortableId: string,
    fieldList: FieldInfo[]
  ): FieldInfo | null => {
    const parentFromSortable = parentIdentifierFromSortableId(
      identifierOrSortableId
    );
    if (parentFromSortable) {
      return (
        fieldList.find((field) => field.identifier === parentFromSortable) ??
        null
      );
    }

    const identifier = fieldIdentifierFromSortableId(identifierOrSortableId);
    for (const field of fieldList) {
      if (field.sub_field_info) {
        for (const subField of field.sub_field_info) {
          if (subField?.identifier === identifier) return field;
        }
      }
    }
    return null;
  };

  const resetDragState = () => {
    setIsDragging(false);
    isDraggingRef.current = false;
    setActiveDragId(null);
    setDropIndicator(null);
  };

  const onSortStart = (event?: any) => {
    setIsDragging(true);
    isDraggingRef.current = true;
    if (event && event.active && event.active.id) {
      setActiveDragId(event.active.id as string);
    }
  };

  const onSortEnd = async (event: DragEndEvent) => {
    const { active, over } = event;

    if (!active.id || !over?.id || active.id === over.id) {
      resetDragState();
      return;
    }

    const activeId = active.id as string;
    const overId = over.id as string;
    const sourceList = localFields.length > 0 ? localFields : fields;

    // Find the fields
    const activeField = findFieldByIdentifier(activeId, sourceList);
    const overField = findFieldByIdentifier(overId, sourceList);
    const activeParent = findParentField(activeId, sourceList);
    const overParent = findParentField(overId, sourceList);

    if (!activeField || !overField) {
      resetDragState();
      return;
    }

    // Determine move type
    // Consider drops directly on a parent container (object/repeated) as parent_to_child
    const overIsContainer =
      (overField?.field_type === "object" ||
        overField?.field_type === "repeated") &&
      true;

    let moveType: "child_to_parent" | "parent_to_child" | "reorder" | null =
      null;
    // Target parent identifier (used for parent_to_child, including cross-parent moves)
    let targetParentIdentifier: string | null = null;

    if (activeParent && !overParent && !overIsContainer) {
      // Moving from child to parent (root level)
      moveType = "child_to_parent";
    } else if (!activeParent && (overParent || overIsContainer)) {
      // Moving a root field into a parent's children. Allow dropping on either a child of the parent
      // or directly on the parent container itself
      moveType = "parent_to_child";
      targetParentIdentifier = overIsContainer
        ? overField?.identifier || null
        : overParent?.identifier || null;
    } else if (
      activeParent &&
      overParent &&
      activeParent.identifier === overParent.identifier
    ) {
      // Reordering within same child level
      moveType = "reorder";
    } else if (activeParent && (overParent || overIsContainer)) {
      // Moving a child under a different parent (cross-parent move)
      moveType = "parent_to_child";
      targetParentIdentifier = overIsContainer
        ? overField?.identifier || null
        : overParent?.identifier || null;
    } else if (!activeParent && !overParent) {
      // Reordering within root level
      moveType = "reorder";
    }

    if (!moveType) {
      message.warning(
        "Only one-level moves are allowed (parent ↔ child) or reordering within same level"
      );
      resetDragState();
      return;
    }

    const activeFieldIdentifier = fieldIdentifierFromSortableId(activeId);
    const overFieldIdentifier = fieldIdentifierFromSortableId(overId);

    try {
      // Create a deep copy of local fields to modify
      const updatedFields = JSON.parse(
        JSON.stringify(localFields)
      ) as FieldInfo[];

      // Calculate indices and insertion position BEFORE removing the field
      let newPosition: number;
      let insertionIndex: number = -1;

      if (moveType === "parent_to_child") {
        // Moving to child - position is the end of the child's sub_fields
        if (overIsContainer) {
          newPosition = overField.sub_field_info?.length || 0;
        } else if (overParent) {
          const parentField = (
            localFields.length > 0 ? localFields : fields
          ).find((f) => f.identifier === overParent.identifier);
          if (parentField?.sub_field_info) {
            const overIndex = parentField.sub_field_info.findIndex(
              (sf) => sf?.identifier === overFieldIdentifier
            );
            insertionIndex = overIndex;
            newPosition = overIndex;
          } else {
            newPosition = 0;
          }
        } else {
          newPosition = 0;
        }
      } else if (moveType === "child_to_parent") {
        // Moving to parent - position is the end of root fields
        newPosition = updatedFields.length;
      } else {
        // Reordering - find the position of the over field
        if (!activeParent && !overParent) {
          // Root level reordering
          const overIndex = updatedFields.findIndex(
            (f) => f.identifier === overFieldIdentifier
          );

          insertionIndex = overIndex;
          newPosition = overIndex;
        } else {
          // Child level reordering
          const parentField = updatedFields.find(
            (f) => f.identifier === activeParent?.identifier
          );
          if (parentField?.sub_field_info) {
            const overIndex = parentField.sub_field_info.findIndex(
              (sf) => sf?.identifier === overFieldIdentifier
            );

            insertionIndex = overIndex;
            newPosition = overIndex;
          } else {
            newPosition = 0;
          }
        }
      }

      // Find and remove the active field from its current location
      let removedField: FieldInfo | null = null;

      // Remove from root level
      const rootIndex = updatedFields.findIndex(
        (f) => f.identifier === activeFieldIdentifier
      );
      if (rootIndex !== -1) {
        removedField = updatedFields.splice(rootIndex, 1)[0];
      }

      // Remove from sub-fields if not found in root
      if (!removedField) {
        for (const field of updatedFields) {
          if (field.sub_field_info) {
            const subIndex = field.sub_field_info.findIndex(
              (sf) => sf?.identifier === activeFieldIdentifier
            );
            if (subIndex !== -1) {
              removedField = field.sub_field_info.splice(subIndex, 1)[0];
              break;
            }
          }
        }
      }

      if (!removedField) {
        message.error("Could not find field to move");
        resetDragState();
        return;
      }

      // Add the field to its new location
      if (moveType === "parent_to_child") {
        // Moving to child - add to the target parent's sub_field_info
        const targetId =
          (targetParentIdentifier ?? null) ||
          (overField.identifier ?? null) ||
          (overParent?.identifier ?? null);

        if (targetId) {
          const targetParentField = updatedFields.find(
            (f) => f.identifier === targetId
          );
          if (targetParentField) {
            if (!targetParentField.sub_field_info) {
              targetParentField.sub_field_info = [];
            }
            removedField.parent_field = targetParentField.identifier;
            if (
              typeof insertionIndex === "number" &&
              insertionIndex >= 0 &&
              insertionIndex <= targetParentField.sub_field_info.length
            ) {
              targetParentField.sub_field_info.splice(
                insertionIndex,
                0,
                removedField
              );
            } else {
              targetParentField.sub_field_info.push(removedField);
            }
          }
        }
      } else if (moveType === "child_to_parent") {
        // Moving to parent - add to root level
        removedField.parent_field = undefined;
        updatedFields.push(removedField);
      } else if (moveType === "reorder") {
        // Reordering within same level
        if (!activeParent && !overParent) {
          // Reordering within root level
          if (insertionIndex !== -1) {
            updatedFields.splice(insertionIndex, 0, removedField);
          } else {
            updatedFields.push(removedField);
          }
        } else if (activeParent && overParent) {
          // Reordering within child level
          const parentField = updatedFields.find(
            (f) => f.identifier === activeParent.identifier
          );
          if (parentField && parentField.sub_field_info) {
            if (insertionIndex !== -1) {
              parentField.sub_field_info.splice(
                insertionIndex,
                0,
                removedField
              );
            } else {
              parentField.sub_field_info.push(removedField);
            }
          }
        }
      }

      // Update serial numbers in the reordered fields (including nested fields)
      const updateSerials = (fieldList: FieldInfo[]) => {
        fieldList.forEach((field, index) => {
          if (field) {
            field.serial = index;
            // Update nested fields if they exist
            if (field.sub_field_info && field.sub_field_info.length > 0) {
              field.sub_field_info.forEach((subField, subIndex) => {
                if (subField) {
                  subField.serial = subIndex;
                }
              });
            }
          }
        });
      };

      updateSerials(updatedFields);

      // Update local fields for UI immediately
      setLocalFields(updatedFields);
      hasLocalChanges.current = true;

      // Determine move parameters
      const draggedFieldName = activeField.identifier!;

      // Calculate parent_id based on move type
      let parentId: string | null = null;
      if (moveType === "parent_to_child") {
        // Moving to child - parent_id should be the target field's identifier
        parentId =
          (targetParentIdentifier ?? null) ||
          (overField.identifier ?? null) ||
          (overParent?.identifier ?? null);
      } else if (moveType === "child_to_parent") {
        // Moving to parent - parent_id should be null (root level)
        parentId = null;
      } else if (moveType === "reorder") {
        // Reordering within same level - parent_id should be the current parent
        parentId = overParent?.identifier || null;
      }

      // Map move type to API format
      let apiMoveType: string;
      switch (moveType) {
        case "child_to_parent":
          apiMoveType = "child_to_parent";
          break;
        case "parent_to_child":
          apiMoveType = "parent_to_child";
          break;
        case "reorder":
          apiMoveType = "reorder";
          break;
        default:
          apiMoveType = "reorder";
      }

      const result = await rearrangeFieldSerial({
        model_name: resolvedModelName,
        field_name: draggedFieldName,
        move_type: apiMoveType,
        new_position: newPosition,
        parent_id: parentId,
      });

      if (result.rearrangeSerialOfField) {
        hasLocalChanges.current = false;
        await invalidateModelQueries(queryClient, resolvedModelName);
      }

      message.success("Field moved successfully");
    } catch (error) {
      console.error("Error moving field:", error);
      message.error("Failed to move field");
      setLocalFields(fields);
      hasLocalChanges.current = false;
    } finally {
      resetDragState();
    }
  };

  const pageLoading = useOverlayDetails
    ? schemaDraftOverlay?.loading && !overlayModel
    : Boolean(schemaDraftOverlay?.enabled && schemaDraftOverlay.loading) || loading;

  if (pageLoading) {
    return (
      <div className="console-page-body">
        <Skeleton active />
      </div>
    );
  }

  // Check if there are no models at all
  const hasOverlayModels =
    schemaDraftOverlay?.hasDraft && schemaDraftOverlay.models.length > 0;
  if (
    !hasOverlayModels &&
    allModelsData?.projectModelsInfo &&
    allModelsData.projectModelsInfo.length === 0
  ) {
    return (
      <div className="console-page-body">
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          className="console-mt-xl"
          description="No models yet. Add your first one with “Add model” in the sidebar."
        />
      </div>
    );
  }

  if (error) {
    return (
      <div className="console-page-body">
        <Alert
          type="error"
          showIcon
          title="The model could not be loaded"
          description={error instanceof Error ? error.message : undefined}
        />
      </div>
    );
  }

  return (
    <div className="console-scroll-fill">
      <ConsolePageHeader
        title={
          <>
            {overlayModel?.overlayMeta.previousName ? (
              <>
                <Text delete type="secondary">
                  {overlayModel.overlayMeta.previousName.charAt(0).toUpperCase() +
                    overlayModel.overlayMeta.previousName.slice(1)}
                </Text>
                {" → "}
              </>
            ) : null}
            {resolvedModelName
              ? resolvedModelName.charAt(0).toUpperCase() +
                resolvedModelName.slice(1)
              : ""}
            <SchemaOverlayBadge
              kind={modelOverlayKind}
              draftVersionLabel={schemaDraftOverlay?.draftVersionLabel}
            />
          </>
        }
        titleStyle={schemaOverlayTextStyle(modelOverlayKind)}
        badge={isSinglePage ? "Single Record" : "Multi Record"}
        description="Design and configure the schema for this model."
        actions={
          <Button
            type="text"
            icon={<Info size={16} strokeWidth={1.75} />}
            onClick={() => setIsModelSettingsDrawerVisible(true)}
            title="Model details"
            aria-label="Model details"
          />
        }
      />

      {/* Main Content */}
      <div className="console-page-body">
        <div className={`schema-columns${connections.length > 0 ? " schema-columns--two" : ""}`}>
          {/* Fields */}
          <section>
            <div className="schema-columns__head">
              <Space orientation="vertical" size={2}>
                <Text strong>Fields</Text>
                <Text type="secondary">Hold a field by its handle to move it.</Text>
              </Space>
            </div>

            {fields.length > 0 ? (
              <DndContext
                collisionDetection={closestCorners}
                sensors={sensors}
                modifiers={[restrictToVerticalAxis]}
                onDragStart={onSortStart}
                onDragOver={(event) => {
                  const { active, over } = event as any;
                  if (!active?.id || !over?.id) {
                    setDropIndicator(null);
                    return;
                  }

                  const activeId = active.id as string;
                  const overId = over.id as string;
                  const overFieldIdentifier =
                    fieldIdentifierFromSortableId(overId);
                  const sourceList =
                    localFields.length > 0 ? localFields : fields;

                  const activeParent = findParentField(activeId, sourceList);
                  const overField = findFieldByIdentifier(overId, sourceList);
                  const overParent = findParentField(overId, sourceList);
                  const overIsContainer =
                    (overField?.field_type === "object" ||
                      overField?.field_type === "repeated") &&
                    true;

                  let parentId: string | null = null;
                  let index = 0;

                  if (activeParent && !overParent && !overIsContainer) {
                    const overIndex = sourceList.findIndex(
                      (f) => f.identifier === overFieldIdentifier
                    );
                    parentId = null;
                    index = overIndex >= 0 ? overIndex : sourceList.length;
                  } else if (!activeParent && (overParent || overIsContainer)) {
                    parentId = overIsContainer
                      ? overField?.identifier || null
                      : overParent?.identifier || null;
                    if (overIsContainer) {
                      const target = sourceList.find(
                        (f) => f.identifier === parentId!
                      );
                      index = target?.sub_field_info?.length || 0;
                    } else {
                      const target = sourceList.find(
                        (f) => f.identifier === parentId!
                      );
                      const overIdx =
                        target?.sub_field_info?.findIndex(
                          (sf) => sf?.identifier === overFieldIdentifier
                        ) ?? -1;
                      index =
                        overIdx >= 0
                          ? overIdx
                          : target?.sub_field_info?.length || 0;
                    }
                  } else if (activeParent && (overParent || overIsContainer)) {
                    parentId = overIsContainer
                      ? overField?.identifier || null
                      : overParent?.identifier || null;
                    const target = sourceList.find(
                      (f) => f.identifier === parentId!
                    );
                    if (overIsContainer) {
                      index = target?.sub_field_info?.length || 0;
                    } else {
                      const overIdx =
                        target?.sub_field_info?.findIndex(
                          (sf) => sf?.identifier === overFieldIdentifier
                        ) ?? -1;
                      index =
                        overIdx >= 0
                          ? overIdx
                          : target?.sub_field_info?.length || 0;
                    }
                  } else {
                    const overIndex = sourceList.findIndex(
                      (f) => f.identifier === overFieldIdentifier
                    );
                    parentId = null;
                    index = overIndex >= 0 ? overIndex : sourceList.length;
                  }

                  setDropIndicator({ parentId, index });
                }}
                onDragEnd={onSortEnd}
              >
                <SortableContext
                  items={getRootSortableItems(
                    localFields.length > 0 ? localFields : fields
                  )}
                  strategy={verticalListSortingStrategy}
                >
                  {(localFields.length > 0 ? localFields : fields)
                    .slice()
                    .sort((a, b) => (a?.serial || 0) - (b?.serial || 0))
                    .flatMap((field, idx, arr) => {
                      if (!field?.identifier) return null;
                      const beforeIndicator =
                        dropIndicator &&
                        dropIndicator.parentId === null &&
                        dropIndicator.index === idx ? (
                          <div
                            key={`root-indicator-${idx}`}
                            className="model-drop-indicator"
                          />
                        ) : null;

                      return [
                        beforeIndicator,
                        <SortableField
                          key={fieldRowId(field as FieldInfo, idx)}
                          sortableId={rootSortableId(field as FieldInfo, idx)}
                          value={renderSingleStructure(
                            field as FieldInfo,
                            [],
                            repeatedFieldIdentifier
                          )}
                        />,
                        idx === arr.length - 1 &&
                        dropIndicator &&
                        dropIndicator.parentId === null &&
                        dropIndicator.index === arr.length ? (
                          <div
                            key={`root-indicator-end`}
                            className="model-drop-indicator"
                          />
                        ) : null,
                      ];
                    })}
                </SortableContext>
                {/* Drag preview overlay for cross-container feedback */}
                <DragOverlay>
                  {(() => {
                    const sourceList =
                      localFields.length > 0 ? localFields : fields;
                    const dragged = findFieldByIdentifier(
                      activeDragId || "",
                      sourceList
                    );
                    if (!dragged) return null;
                    return (
                      <div className="model-drag-overlay">
                        {dragged.label || dragged.identifier}
                      </div>
                    );
                  })()}
                </DragOverlay>
              </DndContext>
            ) : (
              <Empty
                description="No fields yet."
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                className="console-mt-xl"
              />
            )}

            <Button
              type="primary"
              icon={<CirclePlus size={16} strokeWidth={1.75} />}
              className="console-mt-lg"
              data-tour="add-fields-button"
              onClick={() => {
                setRepeatedFieldIdentifier("");
                setIsEditingField(false);
                setSelectedFieldForEdit(null);
                setIsRightSidebarVisible(true);
              }}
            >
              Add field
            </Button>
          </section>

          {/* Relations */}
          {connections.length > 0 && (
            <section>
              <div className="schema-columns__head">
                <Space orientation="vertical" size={2}>
                  <Text strong>Relations</Text>
                  <Text type="secondary">How this model links to other models.</Text>
                </Space>
              </div>

              {connections.map((connection, i) => (
                <RelationContainer
                  key={i}
                  connection={connection}
                  index={i}
                  onOpneDrawer={openConnectionDrawer}
                  modelName={resolvedModelName}
                  overlayKind={
                    schemaDraftOverlay?.getConnectionOverlay(
                      resolvedModelName,
                      connection
                    ).kind ?? "live"
                  }
                  draftVersionLabel={schemaDraftOverlay?.draftVersionLabel}
                  onMutationCompleted={refreshSchemaView}
                />
              ))}
            </section>
          )}
        </div>
      </div>

      {/* Right Sidebar for Field Selection and Configuration */}
      <RightSidebar
        isVisible={isRightSidebarVisible}
        onClose={() => {
          setIsRightSidebarVisible(false);
          setIsEditingField(false);
          setSelectedFieldForEdit(null);
          setRepeatedFieldIdentifier("");
        }}
        onFieldCreated={async () => {
          hasLocalChanges.current = false;
          await refreshSchemaView();
          if (!skipLiveModelDetails) {
            await refetchModelDetails();
          }
        }}
        repeatedFieldIdentifier={repeatedFieldIdentifier}
        selectedField={selectedFieldForEdit}
        isEditing={isEditingField}
        modelName={resolvedModelName}
      />

      <FieldOperationDialogs
        operation={fieldOperation}
        modelName={resolvedModelName}
        singlePage={isSinglePage}
        onClose={() => setFieldOperation(null)}
        onDone={async () => {
          await refreshSchemaView();
          if (!skipLiveModelDetails) {
            await refetchModelDetails();
          }
        }}
      />

      <RelationshipConfigurationDrawer
        open={isConnectionSettingDrawer}
        modelName={resolvedModelName}
        connection={
          selectedConnectionIndex == null
            ? null
            : connections[selectedConnectionIndex] ?? null
        }
        onClose={() => {
          setIsConnectionSettingDrawer(false);
          setSelectedConnectionIndex(null);
        }}
        onStaged={refreshSchemaView}
      />

      {/* Nothing here can be edited, so it only shows facts. */}
      <FormDrawer
        title="Model details"
        open={isModelSettingsDrawerVisible}
        onClose={() => setIsModelSettingsDrawerVisible(false)}
        width={440}
      >
        <dl className="data-facts">
          {[
            ["Name", modelInfo?.name],
            ["Holds", modelInfo?.single_page ? "One record" : "Many records"],
            ...(modelInfo?.single_page_uuid ? [["Record ID", modelInfo.single_page_uuid]] : []),
            ["Made by", modelInfo?.system_generated ? "Apito" : "You"],
          ].map(([label, value]) => (
            <div key={label} className="data-facts__row">
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </FormDrawer>
    </div>
  );
};

export default ModelPage;
