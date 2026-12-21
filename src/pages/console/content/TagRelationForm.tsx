import React, { useMemo, useState } from "react";
import { Alert, Button, Empty, Modal, Skeleton, Tabs, message } from "antd";
import {
  useGetModelDetailsQuery,
  useGetMultipleDataQuery,
  useUpdateSingleDataMutation,
} from "../../../generated_gql/tanstack-query";
import pluralize from "pluralize";
import TableGenerator from "../../../components/common/TableGenerator";
import FormDrawer from "../../../components/ui/FormDrawer";
import { Plus } from "lucide-react";
import "../../../components/console/ConsoleShell.css";

/** The engine is asked for this many at once. */
const LINKED_LIMIT = 50;
const AVAILABLE_LIMIT = 100;

interface TagRelationFormProps {
  open: boolean;
  onClose: () => void;
  recordId: string;
  modelName: string;
}

interface ConnectionData {
  model: string;
  relation: string;
  type: string;
  known_as: string;
}

const connectionKey = (connection: ConnectionData) =>
  `${connection.model}:${connection.known_as}:${connection.type}`;
const isMany = (connection: ConnectionData) => connection.relation === "has_many";
const otherSide = (connection: ConnectionData) =>
  isMany(connection) ? pluralize(connection.model) : connection.model;

interface RelationSelectionDrawerProps {
  visible: boolean;
  onClose: () => void;
  connectionData: ConnectionData | null;
  recordId: string;
  modelName: string;
  onSuccess: () => void;
}

const RelationSelectionDrawer: React.FC<RelationSelectionDrawerProps> = ({
  visible,
  onClose,
  connectionData,
  recordId,
  modelName,
  onSuccess,
}) => {
  const [selectedRowKeys, setSelectedRowKeys] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  const { mutateAsync: updateSingleData } = useUpdateSingleDataMutation({
    onSuccess: () => {
      message.success("Relations updated");
      setSelectedRowKeys([]);
      onSuccess();
      onClose();
    },
    onError: (error) => {
      message.error(
        `Could not update: ${error instanceof Error ? error.message : "Update failed"}`,
      );
    },
  });

  const {
    data: availableData,
    isLoading: availableDataLoading,
    error: availableDataError,
    refetch: refetchAvailable,
  } = useGetMultipleDataQuery(
    {
      model: connectionData?.model || "",
      limit: AVAILABLE_LIMIT,
      page: 1,
      connection: connectionData
        ? {
            _id: recordId,
            model: connectionData.model,
            to_model: modelName,
            relation_type: connectionData.relation,
            known_as: connectionData.known_as || "",
            connection_type: connectionData.type,
          }
        : undefined,
      intersect: true,
    },
    { enabled: Boolean(connectionData && visible) },
  );

  const availableRecords = useMemo(() => {
    if (!availableData?.getModelData?.results) return [];

    return availableData.getModelData.results
      .filter((item) => item && item.id)
      .map((item) => ({
        id: item!.id!,
        ...item!.data,
        meta: item!.meta,
      }));
  }, [availableData]);

  const handleConnect = async () => {
    if (!connectionData || selectedRowKeys.length === 0) return;

    setLoading(true);
    try {
      const model = connectionData.known_as !== "" ? connectionData.known_as : connectionData.model;
      const key = model.concat(connectionData.relation === "has_many" ? "_ids" : "_id");
      const connect = {
        [key]: connectionData.relation === "has_many" ? selectedRowKeys : selectedRowKeys[0],
      };

      await updateSingleData({
        _id: recordId,
        model_name: modelName,
        connect,
      });
    } catch (error) {
      console.error("Connect error:", error);
    } finally {
      setLoading(false);
    }
  };

  if (!connectionData) return null;

  return (
    <FormDrawer
      title={`Connect ${otherSide(connectionData)}`}
      description={isMany(connectionData) ? "Choose one or more records." : "Choose one record."}
      width={760}
      open={visible}
      onClose={onClose}
      saving={loading}
      footer={
        <div className="form-drawer__footer">
          <Button onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button
            type="primary"
            loading={loading}
            disabled={selectedRowKeys.length === 0}
            onClick={handleConnect}
          >
            {selectedRowKeys.length > 1 ? `Connect ${selectedRowKeys.length}` : "Connect"}
          </Button>
        </div>
      }
    >
      {availableDataError ? (
        <Alert
          title="The records could not be loaded"
          description={availableDataError instanceof Error ? availableDataError.message : undefined}
          type="error"
          showIcon
          action={<Button onClick={() => refetchAvailable()}>Retry</Button>}
        />
      ) : (
        <TableGenerator
          title={
            availableRecords.length >= AVAILABLE_LIMIT
              ? `First ${AVAILABLE_LIMIT} records`
              : undefined
          }
          data={availableRecords}
          loading={availableDataLoading}
          emptyText="Nothing left to connect."
          selection={{
            keys: selectedRowKeys,
            onChange: (keys) => setSelectedRowKeys(keys.map(String)),
            type: isMany(connectionData) ? "checkbox" : "radio",
          }}
        />
      )}
    </FormDrawer>
  );
};

const TagRelationForm: React.FC<TagRelationFormProps> = ({
  open,
  onClose,
  recordId,
  modelName,
}) => {
  const [modal, modalHolder] = Modal.useModal();
  const [chosenTab, setChosenTab] = useState("");
  const [selectedRowKeys, setSelectedRowKeys] = useState<string[]>([]);
  const [drawerVisible, setDrawerVisible] = useState(false);

  const { mutateAsync: updateSingleData } = useUpdateSingleDataMutation({
    onSuccess: () => {
      message.success("Relations updated");
      setSelectedRowKeys([]);
      void refetchRelationData();
    },
    onError: (error) => {
      message.error(
        `Could not update: ${error instanceof Error ? error.message : "Update failed"}`,
      );
    },
  });

  const {
    data: modelDetailsData,
    isLoading: modelLoading,
    error: modelError,
  } = useGetModelDetailsQuery({ model_name: modelName }, { enabled: Boolean(open && modelName) });

  const modelInfo = modelDetailsData?.projectModelsInfo?.[0];
  const connections: ConnectionData[] = useMemo(() => {
    return (modelInfo?.connections || [])
      .filter((conn): conn is NonNullable<typeof conn> => conn !== null)
      .map((conn) => ({
        model: conn.model ?? "",
        relation: conn.relation ?? "",
        type: conn.type ?? "",
        known_as: conn.known_as ?? "",
      }));
  }, [modelInfo]);

  // Two relations can lead to the same model, so the model's name alone is not enough.
  const activeConnection =
    connections.find((connection) => connectionKey(connection) === chosenTab) ?? connections[0];

  // Fetch data for the active connection
  const {
    data: relationData,
    isLoading: relationLoading,
    error: relationError,
    refetch: refetchRelationData,
  } = useGetMultipleDataQuery(
    {
      model: activeConnection?.model ?? "",
      limit: LINKED_LIMIT,
      page: 1,
      connection: activeConnection
        ? {
            _id: recordId,
            model: activeConnection.model,
            to_model: modelName,
            relation_type: activeConnection.relation,
            known_as: activeConnection.known_as || "",
            connection_type: activeConnection.type,
          }
        : undefined,
    },
    { enabled: Boolean(open && recordId && activeConnection) },
  );

  // Transform relation data to table format
  const relationTableData = useMemo(() => {
    if (!relationData?.getModelData?.results) return [];

    return relationData.getModelData.results
      .filter((item) => item && item.id)
      .map((item) => ({
        id: item!.id!,
        ...item!.data,
        meta: item!.meta,
      }));
  }, [relationData]);

  const handleDisconnectSelected = async () => {
    if (!activeConnection || selectedRowKeys.length === 0) return;

    const model =
      activeConnection.known_as !== "" ? activeConnection.known_as : activeConnection.model;
    const key = model.concat(activeConnection.relation === "has_many" ? "_ids" : "_id");
    const disconnect = {
      [key]: activeConnection.relation === "has_many" ? selectedRowKeys : selectedRowKeys[0],
    };

    try {
      await updateSingleData({
        _id: recordId,
        model_name: modelName,
        disconnect,
      });
    } catch (error) {
      console.error("Disconnect error:", error);
    }
  };

  const confirmDisconnect = () => {
    modal.confirm({
      title:
        selectedRowKeys.length > 1
          ? `Disconnect ${selectedRowKeys.length} records?`
          : "Disconnect this record?",
      content: "The records themselves stay.",
      okText: "Disconnect",
      onOk: handleDisconnectSelected,
    });
  };

  const renderBody = () => {
    if (modelLoading) return <Skeleton active />;
    if (modelError) {
      return (
        <Alert
          title="The relations could not be loaded"
          description={modelError instanceof Error ? modelError.message : undefined}
          type="error"
          showIcon
        />
      );
    }
    if (!activeConnection) {
      return (
        <Empty description="This model has no relations." image={Empty.PRESENTED_IMAGE_SIMPLE} />
      );
    }
    return (
      <>
        <Tabs
          activeKey={connectionKey(activeConnection)}
          onChange={(key) => {
            setChosenTab(key);
            setSelectedRowKeys([]);
          }}
          items={connections.map((connection) => ({
            key: connectionKey(connection),
            label: connection.known_as || otherSide(connection),
          }))}
        />
        {relationError ? (
          <Alert
            title="The records could not be loaded"
            description={relationError instanceof Error ? relationError.message : undefined}
            type="error"
            showIcon
            action={<Button onClick={() => refetchRelationData()}>Retry</Button>}
          />
        ) : (
          <TableGenerator
            title={
              relationTableData.length >= LINKED_LIMIT
                ? `First ${LINKED_LIMIT} records`
                : "Connected"
            }
            extra={
              selectedRowKeys.length > 0 ? (
                <Button danger onClick={confirmDisconnect}>
                  Disconnect{selectedRowKeys.length > 1 ? ` ${selectedRowKeys.length}` : ""}
                </Button>
              ) : (
                <Button
                  type="primary"
                  icon={<Plus size={16} />}
                  onClick={() => setDrawerVisible(true)}
                >
                  Connect
                </Button>
              )
            }
            data={relationTableData}
            loading={relationLoading}
            emptyText="Nothing connected yet."
            selection={{
              keys: selectedRowKeys,
              onChange: (keys) => setSelectedRowKeys(keys.map(String)),
              type: isMany(activeConnection) ? "checkbox" : "radio",
            }}
          />
        )}
      </>
    );
  };

  return (
    <FormDrawer
      title={`Relations of this ${modelName}`}
      description={`ID ${recordId}`}
      width={760}
      open={open}
      onClose={onClose}
    >
      {modalHolder}
      {renderBody()}
      <RelationSelectionDrawer
        visible={drawerVisible}
        onClose={() => setDrawerVisible(false)}
        connectionData={activeConnection ?? null}
        recordId={recordId}
        modelName={modelName}
        onSuccess={() => void refetchRelationData()}
      />
    </FormDrawer>
  );
};

export default TagRelationForm;
