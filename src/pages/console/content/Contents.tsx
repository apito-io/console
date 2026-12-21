import React, { useState, useEffect, useMemo, useCallback } from "react";
import { Button, Empty, message } from "antd";
import { useNavigate } from "../../../router/navigation";
import { useQueryClient } from "@tanstack/react-query";
import {
  useGetMultipleDataQuery,
  useGetModelDetailsQuery,
  useDeleteModelDataMutation,
  useDuplicateModelDataMutation,
} from "../../../generated_gql/tanstack-query";
import { useContentContext, type ContentState } from "../../../contexts/ContentContext";
import { isTargetOf } from "../../../lib/contentTarget";
import { useConsoleExtensions } from "../../../contexts/ConsoleExtensionsContext";
import EditAndCreateContentForm from "./EditAndCreateContentForm";
import TableGenerator from "../../../components/common/TableGenerator";
import TagRelationForm from "./TagRelationForm";
import { invalidateContentQueries, invalidateContentRows } from "../../../lib/schemaCache";
import ConsolePageHeader from "../../../components/console/ConsolePageHeader";
import "../../../components/console/ConsoleShell.css";
import { Plus } from "lucide-react";

const DEFAULT_PAGE_SIZE = 50;

interface ContentsProps {
  modelName: string;
}

interface ContentRecord {
  id: string;
  [key: string]: unknown;
}

const Contents: React.FC<ContentsProps> = ({ modelName }) => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { state } = useContentContext();
  // Until the layout has caught up, the state may still describe the previous model.
  const contentState: Partial<ContentState> = isTargetOf(state.target, modelName) ? state : {};
  const { schemaDraftOverlay } = useConsoleExtensions();
  // `key` gives every opening a fresh form.
  const [editor, setEditor] = useState<{ key: number; open: boolean; id?: string }>({
    key: 0,
    open: false,
  });
  const [relations, setRelations] = useState<{ open: boolean; id?: string }>({ open: false });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);

  const refreshContentQueries = useCallback(async () => {
    await invalidateContentQueries(queryClient);
  }, [queryClient]);

  const { mutateAsync: deleteModelData } = useDeleteModelDataMutation({
    onSuccess: async () => {
      message.success("Record deleted");
      await refreshContentQueries();
    },
    onError: (error) => {
      message.error(
        `Could not delete: ${error instanceof Error ? error.message : "Delete failed"}`,
      );
    },
  });

  const { mutateAsync: duplicateModelData } = useDuplicateModelDataMutation({
    onSuccess: async () => {
      message.success("Record duplicated");
      await refreshContentQueries();
    },
    onError: (error) => {
      message.error(
        `Could not duplicate: ${error instanceof Error ? error.message : "Duplicate failed"}`,
      );
    },
  });

  // Use the selected model from ContentContext or props
  const currentModel = contentState.target || modelName || "";
  const isUnpublishedDraftModel =
    Boolean(currentModel) && schemaDraftOverlay?.getModelChangeKind(currentModel) === "added";

  useEffect(() => {
    setPage(1);
  }, [currentModel]);

  // Check if this is a single page model
  const isSinglePageModel = contentState.single_page || !!contentState.single_page_uuid;

  // Fetch model details to check for connections
  const { data: modelDetailsData } = useGetModelDetailsQuery(
    { model_name: currentModel },
    { enabled: Boolean(currentModel) && !isUnpublishedDraftModel },
  );

  const {
    data: contentData,
    isLoading: loading,
    error,
    refetch,
  } = useGetMultipleDataQuery(
    {
      model: currentModel,
      limit: pageSize,
      page,
    },
    { enabled: Boolean(currentModel) && !isSinglePageModel && !isUnpublishedDraftModel },
  );

  const total = contentData?.getModelData?.count ?? 0;

  // Transform GraphQL data to table format
  const tableData = useMemo(() => {
    if (!contentData?.getModelData?.results) return [];

    return contentData.getModelData.results
      .filter((item) => item && item.id)
      .map((item) => ({
        id: item!.id!,
        ...item!.data,
        meta: item!.meta,
      }));
  }, [contentData]);

  const openEditor = (id?: string) => setEditor((last) => ({ key: last.key + 1, open: true, id }));
  const closeEditor = () => setEditor((last) => ({ ...last, open: false }));

  const handleDelete = async (record: ContentRecord) => {
    await deleteModelData({
      model_name: currentModel,
      _id: record.id as string,
    });
  };

  const handleDuplicate = async (record: ContentRecord) => {
    await duplicateModelData({
      model_name: currentModel,
      _id: record.id as string,
    });
  };

  if (isUnpublishedDraftModel) {
    return (
      <div className="console-pad-md">
        <Empty
          description={`Publish your schema draft first. ${currentModel} is only in the draft, so it holds no records yet.`}
          image={Empty.PRESENTED_IMAGE_SIMPLE}
        >
          <Button type="primary" onClick={() => navigate(`/console/model/${currentModel}`)}>
            Back to the model
          </Button>
        </Empty>
      </div>
    );
  }

  // Handle error state (keep table shell visible while paginating)
  if (error && !contentData) {
    const graphqlMessage =
      error instanceof Error
        ? error.message
        : typeof error === "object" &&
            error !== null &&
            "message" in error &&
            typeof (error as { message: unknown }).message === "string"
          ? (error as { message: string }).message
          : "Failed to load content data";
    return (
      <div className="console-pad-sm">
        <Empty description={graphqlMessage} image={Empty.PRESENTED_IMAGE_SIMPLE}>
          <Button type="primary" onClick={() => refetch()}>
            Retry
          </Button>
        </Empty>
      </div>
    );
  }

  // Check if current model has connections for relation button
  const modelInfo = modelDetailsData?.projectModelsInfo?.[0];
  const modelConnections = modelInfo?.connections || [];
  const hasConnections = contentState.has_connections || modelConnections.length > 0;

  if (!modelName) {
    return (
      <div className="console-pad-md">
        <Empty description="Choose a model first." image={Empty.PRESENTED_IMAGE_SIMPLE}>
          <Button type="primary" onClick={() => navigate("/console/model")}>
            Open models
          </Button>
        </Empty>
      </div>
    );
  }

  if (isSinglePageModel) {
    const id = contentState.single_page_uuid;
    return (
      <>
        <ConsolePageHeader
          title={<span className="console-capitalize">{currentModel}</span>}
          description="This model holds one record."
        />
        <div className="console-page-body">
          <EditAndCreateContentForm
            key={`${currentModel}-${id ?? "new"}`}
            contentData={{ model: currentModel, id, action: id ? "edit" : "create" }}
            formType={id ? "edit" : "create"}
            onContentCreated={refreshContentQueries}
            onContentEdited={() => invalidateContentRows(queryClient)}
          />
        </div>
      </>
    );
  }

  return (
    <>
      <ConsolePageHeader
        title={<span className="console-capitalize">{currentModel}</span>}
        actions={
          <Button
            type="primary"
            icon={<Plus size={16} />}
            onClick={() => openEditor()}
            data-tour="create-content-button"
          >
            New record
          </Button>
        }
      />

      <div className="console-page-body">
        <TableGenerator
          data={tableData}
          fields={(modelInfo?.fields ?? []).filter((field) => field != null)}
          loading={loading}
          viewKey={`content.${currentModel}`}
          onEdit={(record) => openEditor(record.id as string)}
          onDelete={(record) => handleDelete(record as ContentRecord)}
          onDuplicate={(record) => handleDuplicate(record as ContentRecord)}
          onRelation={
            hasConnections
              ? (record) => setRelations({ open: true, id: record.id as string })
              : undefined
          }
          pagination={{
            current: page,
            pageSize,
            total,
            showSizeChanger: true,
            showTotal: (count, range) => `${range[0]}-${range[1]} of ${count}`,
            onChange: (nextPage, nextPageSize) => {
              setPage(nextPageSize === pageSize ? nextPage : 1);
              setPageSize(nextPageSize);
            },
          }}
        />
      </div>

      <EditAndCreateContentForm
        key={editor.key}
        contentData={{
          model: currentModel,
          id: editor.id,
          action: editor.id ? "edit" : "create",
        }}
        formType={editor.id ? "edit" : "create"}
        drawer={{ open: editor.open, onClose: closeEditor }}
        onContentCreated={async () => {
          closeEditor();
          await refreshContentQueries();
        }}
        onContentEdited={async () => {
          closeEditor();
          await invalidateContentRows(queryClient);
        }}
      />

      <TagRelationForm
        key={relations.id}
        open={relations.open}
        onClose={() => setRelations((last) => ({ ...last, open: false }))}
        recordId={relations.id ?? ""}
        modelName={currentModel}
      />
    </>
  );
};

export default Contents;
