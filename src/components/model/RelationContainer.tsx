import React, { useState } from "react";
import { Tag, message } from "antd";
import { capitalize } from "lodash";
import pluralize from "pluralize";
import type { ConnectionInfo } from "../../types/model";
import type { SchemaOverlayChangeKind } from "../../types/schemaDraftOverlay";
import RowMenu from "../ui/RowMenu";
import SchemaRow from "./SchemaRow";
import { useDeleteConnectionFromModelMutation } from "../../generated_gql/tanstack-query";
import DeleteConfirmModal from "../common/DeleteConfirmModal";
import { Database, Settings, Trash2 } from "lucide-react";

interface RelationContainerProps {
  connection: ConnectionInfo;
  index: number;
  onOpneDrawer: (index: number) => void;
  modelName: string;
  overlayKind?: SchemaOverlayChangeKind;
  draftVersionLabel?: string;
  onMutationCompleted?: () => void | Promise<void>;
}

const RelationContainer: React.FC<RelationContainerProps> = ({
  connection,
  index,
  onOpneDrawer,
  modelName,
  overlayKind = "live",
  draftVersionLabel,
  onMutationCompleted,
}) => {
  const [isDeleteModalVisible, setIsDeleteModalVisible] = useState(false);
  const [isDeleteLoader, setIsDeleteLoader] = useState(false);

  const { model, relation, known_as } = connection;

  const { mutateAsync: deleteConnectionFromModel } =
    useDeleteConnectionFromModelMutation();

  const deleteRelation = async () => {
    setIsDeleteLoader(true);
    try {
      await deleteConnectionFromModel({
        from: modelName,
        to: model || "",
        known_as: known_as || undefined,
      });
      message.success(`${model} Relation Deleted!`);
      setIsDeleteModalVisible(false);
      await onMutationCompleted?.();
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Failed to delete relation";
      message.error(`Failed to delete relation: ${errorMessage}`);
    } finally {
      setIsDeleteLoader(false);
    }
  };

  const _replace = (str: string) => str.replace(/_/g, " ");

  const isRemoved = overlayKind === "removed";

  const menuItems = [
    {
      key: "configure",
      label: "Configure",
      icon: <Settings size={16} strokeWidth={1.75} />,
      disabled: isRemoved,
      onClick: () => onOpneDrawer(index),
    },
    {
      key: "delete",
      label: "Delete",
      icon: <Trash2 size={16} strokeWidth={1.75} />,
      danger: true,
      disabled: isRemoved,
      onClick: () => setIsDeleteModalVisible(true),
    },
  ];

  return (
    <>
      <SchemaRow
        name={capitalize(model)}
        overlayKind={overlayKind}
        draftVersionLabel={draftVersionLabel}
        icon={<Database size={16} strokeWidth={1.75} />}
        tags={
          <>
            {known_as?.trim() ? <span className="schema-row__code">{known_as}</span> : null}
            <Tag>{connection.type || "unknown"}</Tag>
          </>
        }
        meta={
          <>
            {capitalize(modelName)} {_replace(relation || "")}{" "}
            {relation === "has_many" ? pluralize(model || "") : capitalize(model || "")}
            {known_as?.trim() ? ` · GraphQL field: ${known_as}` : null}
          </>
        }
        actions={<RowMenu label={`${model || "relation"} relation`} items={menuItems} />}
      />

      <DeleteConfirmModal
        loader={isDeleteLoader}
        isVisible={isDeleteModalVisible}
        setIsVisible={setIsDeleteModalVisible}
        handleModelConfirm={deleteRelation}
        title="Delete Relation"
        description="Write DELETE in the box to confirm deletion of this relation:"
      />
    </>
  );
};

export default RelationContainer;
