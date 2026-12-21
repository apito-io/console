import { useEffect, useMemo, useState } from "react";
import { Alert, Button, Form, Input, Select, Typography, message } from "antd";
import FormDrawer from "../ui/FormDrawer";
import FormSection from "../ui/FormSection";
import "./model.css";
import { useNavigate } from "../../router/navigation";
import { STAGE_RELATION_TRANSITION } from "../../graphql/mutations/relationTransition";
import { PREVIEW_SCHEMA_RELATION_TRANSITION } from "../../graphql/queries/relationTransition";
import { graphqlFetcher } from "../../lib/graphqlFetcher";
import type { ConnectionInfo } from "../../types/model";

const { Text } = Typography;

const SHAPES = [
  { value: "1:1", label: "One to one", from: "has_one", to: "has_one" },
  { value: "1:N", label: "One to many", from: "has_many", to: "has_one" },
  { value: "N:1", label: "Many to one", from: "has_one", to: "has_many" },
  { value: "N:N", label: "Many to many", from: "has_many", to: "has_many" },
] as const;

const SAFETY_LABEL: Record<string, string> = {
  lossless_widening: "Lossless widening",
  conditional_narrowing: "Conditional narrowing",
  ownership_flip: "Ownership flip",
  blocked: "Blocked",
  no_op: "No change",
  unsupported_driver: "Unsupported",
};

const REVERSIBILITY_LABEL: Record<string, string> = {
  reversible_now: "Reversible now",
  conditionally_reversible: "Conditionally reversible",
  not_reversible_by_schema: "Backup required",
  blocked: "Blocked",
};

type Preview = {
  plan_hash?: string;
  kind?: string;
  safety?: string;
  reversibility?: string;
  blocked?: boolean;
  backup_required?: boolean;
  source_storage?: string;
  target_storage?: string;
  required_acknowledgement?: string;
  preview_json?: string;
  disclaimers?: string[];
  warnings?: string[];
  blockers?: string[];
};

type Props = {
  open: boolean;
  modelName: string;
  connection: ConnectionInfo | null;
  onClose: () => void;
  onStaged: () => Promise<void> | void;
};

function shapeOf(from?: string, to?: string) {
  return SHAPES.find((shape) => shape.from === from && shape.to === to)?.value ?? "";
}

export default function RelationshipConfigurationDrawer({
  open,
  modelName,
  connection,
  onClose,
  onStaged,
}: Props) {
  const navigate = useNavigate();
  const [peerRelation, setPeerRelation] = useState("");
  const [target, setTarget] = useState("");
  const [preview, setPreview] = useState<Preview | null>(null);
  const [acknowledgement, setAcknowledgement] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const edge = useMemo(() => {
    if (!connection?.model) return null;
    const known = connection.known_as || "";
    if (connection.type === "backward") {
      return {
        fromModel: connection.model,
        toModel: modelName,
        knownAs: known,
        fromRelation: peerRelation,
        toRelation: connection.relation || "",
      };
    }
    return {
      fromModel: modelName,
      toModel: connection.model,
      knownAs: known,
      fromRelation: connection.relation || "",
      toRelation: peerRelation,
    };
  }, [connection, modelName, peerRelation]);

  useEffect(() => {
    if (!open || !connection?.model) return;
    let cancelled = false;
    setPreview(null);
    setAcknowledgement("");
    setError("");
    setPeerRelation("");
    void graphqlFetcher<{
      projectModelsInfo?: Array<{ connections?: ConnectionInfo[] | null } | null> | null;
    }>(
      `query PeerConnections($model_name: String) {
        projectModelsInfo(model_name: $model_name) {
          connections { model relation type known_as }
        }
      }`,
      { model_name: connection.model },
    )()
      .then((data) => {
        if (cancelled) return;
        const known = connection.known_as || "";
        const match = data.projectModelsInfo?.[0]?.connections?.find(
          (item) => item?.model === modelName && (item.known_as || "") === known,
        );
        setPeerRelation(match?.relation || "");
      })
      .catch((err: unknown) => {
        if (!cancelled)
          setError(
            err instanceof Error ? err.message : "Could not load the other side of this relation",
          );
      });
    return () => {
      cancelled = true;
    };
  }, [open, connection, modelName]);

  const currentShape = shapeOf(edge?.fromRelation, edge?.toRelation);

  useEffect(() => {
    if (!open || !edge || !target || !edge.fromRelation || !edge.toRelation) return;
    const shape = SHAPES.find((item) => item.value === target);
    if (!shape) return;
    let cancelled = false;
    setLoading(true);
    setError("");
    void graphqlFetcher<{ previewSchemaRelationTransition: Preview }>(
      PREVIEW_SCHEMA_RELATION_TRANSITION,
      {
        from_model: edge.fromModel,
        to_model: edge.toModel,
        known_as: edge.knownAs,
        from_relation: edge.fromRelation,
        to_relation: edge.toRelation,
        target_from_relation: shape.from,
        target_to_relation: shape.to,
      },
    )()
      .then((data) => {
        if (!cancelled) setPreview(data.previewSchemaRelationTransition);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setPreview(null);
          setError(err instanceof Error ? err.message : "Preview failed");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, edge, target]);

  const requiredAck = preview?.required_acknowledgement || "";
  const canStage = Boolean(
    preview &&
    !preview.blocked &&
    preview.plan_hash &&
    (!requiredAck || acknowledgement === requiredAck) &&
    !loading,
  );

  const stage = async () => {
    if (!edge || !preview?.plan_hash) return;
    const shape = SHAPES.find((item) => item.value === target);
    if (!shape) return;
    setLoading(true);
    try {
      await graphqlFetcher(STAGE_RELATION_TRANSITION, {
        from_model: edge.fromModel,
        to_model: edge.toModel,
        known_as: edge.knownAs,
        from_relation: edge.fromRelation,
        to_relation: edge.toRelation,
        target_from_relation: shape.from,
        target_to_relation: shape.to,
        plan_hash: preview.plan_hash,
        acknowledgement,
      })();
      message.success("Added to the draft. Publish it under Schema changes.");
      await onStaged();
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not stage the migration");
    } finally {
      setLoading(false);
    }
  };

  const downloadConflicts = () => {
    const blob = new Blob(
      [preview?.preview_json || JSON.stringify(preview?.blockers || [], null, 2)],
      {
        type: "application/json",
      },
    );
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "relation-transition-conflicts.json";
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <FormDrawer
      title="Change relation"
      description={edge ? `${edge.fromModel} → ${edge.toModel}` : modelName}
      open={open}
      onClose={onClose}
      saving={loading}
      footer={
        <div className="form-drawer__footer">
          <Button onClick={() => navigate("/console/settings/schema-changes")}>
            Open schema changes
          </Button>
          <Button
            type="primary"
            disabled={!canStage}
            loading={loading}
            onClick={() => void stage()}
          >
            Add to draft
          </Button>
        </div>
      }
    >
      <Form layout="vertical">
        <FormSection description="This only prepares the change. Nothing happens to your data until you publish it under Schema changes.">
          <Form.Item label="Now">
            <Input
              value={SHAPES.find((s) => s.value === currentShape)?.label ?? "Loading…"}
              disabled
            />
          </Form.Item>
          <Form.Item label="Change to">
            <Select
              value={target || undefined}
              placeholder="Choose"
              options={SHAPES.map((shape) => ({
                value: shape.value,
                label: shape.label,
                disabled: shape.value === currentShape,
              }))}
              onChange={setTarget}
            />
          </Form.Item>
          {connection?.known_as ? (
            <Form.Item label="Known as">
              <Input value={connection.known_as} disabled />
            </Form.Item>
          ) : null}
        </FormSection>
        <div className="model-form-stack">
          {error ? <Alert type="error" showIcon title={error} /> : null}
          {preview ? (
            <>
              <Alert
                type={preview.blocked ? "error" : "info"}
                showIcon
                title={SAFETY_LABEL[preview.safety || ""] || preview.safety || "Preview"}
                description={
                  <>
                    <div>
                      {REVERSIBILITY_LABEL[preview.reversibility || ""] || preview.reversibility}
                    </div>
                    <div>
                      {preview.source_storage || "current storage"} →{" "}
                      {preview.target_storage || "target storage"}
                    </div>
                  </>
                }
              />
              {(preview.disclaimers || []).map((line) => (
                <Alert key={line} type="warning" showIcon title={line} />
              ))}
              {(preview.warnings || []).map((line) => (
                <Text key={line} type="secondary">
                  {line}
                </Text>
              ))}
              {(preview.blockers || []).length > 0 ? (
                <Button onClick={downloadConflicts}>Download the conflict report</Button>
              ) : null}
              {requiredAck ? (
                <Form.Item label={`Type ${requiredAck} to continue`}>
                  <Input
                    value={acknowledgement}
                    onChange={(event) => setAcknowledgement(event.target.value)}
                  />
                </Form.Item>
              ) : null}
            </>
          ) : null}
        </div>
      </Form>
    </FormDrawer>
  );
}
