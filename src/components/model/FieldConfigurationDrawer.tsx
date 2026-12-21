import React, { useState, useContext, useEffect, useRef, useMemo } from "react";
import { Alert, Button, Checkbox, Form, Input, InputNumber, Select, message } from "antd";
import pluralize from "pluralize";
import { type FieldTypeOption } from "../../constants/fieldTypes";
import { type FieldInfo } from "../../types/model";
import { ContentContext } from "../../contexts/ContentContext";
import { useConsoleExtensions } from "../../contexts/ConsoleExtensionsContext";
import { buildFieldIdentifier } from "../../utils/identifierBuilder";
import { useTourTracking } from "../../hooks/useTourTracking";
import { useQueryClient } from "@tanstack/react-query";
import {
  Field_Sub_Type_Enum,
  Field_Type_Enum,
  Input_Type_Enum,
  useUpsertFieldToModelMutation,
  useGetOnlyModelsInfoQuery,
  useUpdateModelRelationMutation,
  Relation_Type_Enum,
} from "../../generated_gql/tanstack-query";
import FormDrawer from "../ui/FormDrawer";
import FormSection from "../ui/FormSection";
import FieldOptionList from "./FieldOptionList";
import "./model.css";
import { invalidateModelQueries } from "../../lib/schemaCache";
import { resolveListFieldSubType } from "../../utils/resolveListFieldSubType";

interface FieldConfigurationDrawerProps {
  isVisible: boolean;
  onClose: () => void;
  /** Goes back to the choice of field types. */
  onBack?: () => void;
  fieldOption: FieldTypeOption | null;
  repeatedFieldIdentifier?: string;
  onFieldCreated: () => void;
  selectedField?: FieldInfo;
  isEditing?: boolean;
  modelName: string; // Add modelName prop
}

interface ContentContextType {
  state: {
    target: string;
    single_page?: boolean;
    single_page_uuid?: string;
    has_connections?: boolean;
  };
}

const validateMessages = {
  required: "${label} is required!",
};

const FieldConfigurationDrawer: React.FC<FieldConfigurationDrawerProps> = ({
  isVisible,
  onClose,
  onBack,
  fieldOption,
  repeatedFieldIdentifier = "",
  onFieldCreated,
  selectedField,
  isEditing = false,
  modelName,
}) => {
  const [form] = Form.useForm();
  const [isLocal, setIsLocal] = useState(false);
  const [identifier, setIdentifier] = useState("");
  const [formError, setFormError] = useState<string>("");
  const isEditingRef = useRef(isEditing);
  const submitLockRef = useRef(false);
  useEffect(() => {
    isEditingRef.current = isEditing;
  }, [isEditing]);
  useEffect(() => {
    if (!isVisible) {
      submitLockRef.current = false;
    }
  }, [isVisible]);
  const context = useContext(ContentContext) as ContentContextType | null;
  const state = context?.state || { target: "" };
  // Use modelName prop as primary source, fallback to ContentContext
  const forwardModelName = modelName || state.target || "";
  const queryClient = useQueryClient();
  const messageApi = message;
  const { trackFieldAdded } = useTourTracking();
  const { FieldConfigurationRelationNotice, onSchemaMutationCompleted, schemaDraftOverlay } =
    useConsoleExtensions();
  const shouldRefetchLiveModelDetails =
    schemaDraftOverlay?.getModelChangeKind(modelName) !== "added";

  // Fetch available models for relation configuration
  const { data: modelsData } = useGetOnlyModelsInfoQuery();

  const availableModels = useMemo(() => {
    const live = modelsData?.projectModelsInfo ?? [];
    if (!schemaDraftOverlay?.hasDraft) {
      return live;
    }
    const names = new Set(live.map((m) => m?.name?.toLowerCase()).filter(Boolean) as string[]);
    const merged = [...live];
    for (const overlayModel of schemaDraftOverlay.models) {
      if (
        overlayModel.overlayMeta.kind === "removed" ||
        names.has(overlayModel.name.toLowerCase())
      ) {
        continue;
      }
      merged.push({
        name: overlayModel.name,
        single_page: overlayModel.single_page,
        single_page_uuid: overlayModel.single_page_uuid,
        system_generated: overlayModel.system_generated,
        has_connections: overlayModel.has_connections,
        enable_revision: overlayModel.enable_revision,
      });
      names.add(overlayModel.name.toLowerCase());
    }
    return merged;
  }, [modelsData?.projectModelsInfo, schemaDraftOverlay]);

  const watchedForwardRelatedModel = Form.useWatch(["forward", "model"], form) as
    string | undefined;

  const watchedBackwardRelation = Form.useWatch(["backward", "relation"], form) as
    Relation_Type_Enum | undefined;

  const modelList = availableModels
    ?.filter(
      (model) =>
        model &&
        model.name &&
        model.name !== forwardModelName &&
        (!model.system_generated || model.name === "users"),
    )
    .map((item) => item!.name);

  const relationKinds = [
    { value: Relation_Type_Enum.HasMany, label: "has many" },
    { value: Relation_Type_Enum.HasOne, label: "has one" },
  ];

  const invalidateAfterMutation = async () => {
    await invalidateModelQueries(
      queryClient,
      shouldRefetchLiveModelDetails ? modelName : undefined,
    );
  };

  const { mutateAsync: createModelRelation, isPending: relationLoading } =
    useUpdateModelRelationMutation({
      onSuccess: async () => {
        messageApi.success("Relation added.");
        await invalidateAfterMutation();
        onFieldCreated();
        await onSchemaMutationCompleted?.();
      },
      onError: (error) => {
        submitLockRef.current = false;
        console.error("Relation creation error:", error);
        const errorMessage = error instanceof Error ? error.message : "Unknown error occurred";
        setFormError(errorMessage);
        messageApi.error(errorMessage);
      },
    });

  const title =
    isEditing && selectedField
      ? `Edit ${selectedField.label || "field"}`
      : fieldOption?.field_type === "relation"
        ? "New relation"
        : `New field: ${fieldOption?.label ?? ""}`;

  const { mutateAsync: upsertFieldToModel, isPending: fieldLoading } =
    useUpsertFieldToModelMutation({
      onSuccess: async () => {
        submitLockRef.current = false;
        messageApi.success(isEditingRef.current ? "Field updated successfully." : "Field added.");
        form.resetFields();
        setIsLocal(false);
        setFormError("");
        trackFieldAdded();
        await invalidateAfterMutation();
        onFieldCreated();
        await onSchemaMutationCompleted?.();
      },
      onError: (error) => {
        submitLockRef.current = false;
        console.error("Field creation error:", error);
        const errorMessage = error instanceof Error ? error.message : "Unknown error occurred";
        setFormError(errorMessage);
      },
    });

  const loading = relationLoading || fieldLoading;

  const onFinish = async (values: Record<string, unknown>) => {
    if (!fieldOption || loading || submitLockRef.current) return;
    submitLockRef.current = true;

    const field_type = (
      isEditing && selectedField ? selectedField.field_type : fieldOption.field_type
    ) as Field_Type_Enum;
    const field_sub_type =
      isEditing && selectedField
        ? resolveListFieldSubType(selectedField)
        : fieldOption.field_sub_type;
    const input_type =
      isEditing && selectedField?.input_type
        ? (selectedField.input_type as Input_Type_Enum)
        : fieldOption.input_type;

    // Handle relation field creation
    if ((field_type as string) === "relation") {
      const forwardModel = (values?.forward as any)?.model;
      const forwardRelation = (values?.forward as any)?.relation;
      const backwardRelation = (values?.backward as any)?.relation;

      if (!forwardModel || !forwardRelation || !backwardRelation) {
        submitLockRef.current = false;
        messageApi.error("Fill in both sides of the relation");
        return;
      }

      const payload = {
        forward_connection_type: forwardRelation as Relation_Type_Enum,
        from: modelName,
        reverse_connection_type: backwardRelation as Relation_Type_Enum,
        to: forwardModel as string,
        known_as: values?.known_as as string | undefined,
      };
      try {
        await createModelRelation(payload);
      } catch {
        submitLockRef.current = false;
      }
      return;
    }

    // Build validation payload safely (remove empty keys and coerce numbers)
    const rawValidation = (values.validation || {}) as any;
    const validationPayload: Record<string, unknown> = { ...rawValidation };
    if (field_sub_type === Field_Sub_Type_Enum.MultiSelect) {
      validationPayload.is_multi_choice = true;
    } else if (field_sub_type === Field_Sub_Type_Enum.Dropdown) {
      validationPayload.is_multi_choice = false;
    }

    // Handle integer range [min, max] – optional
    if (rawValidation?.int_range_limit) {
      const minRaw = rawValidation.int_range_limit?.[0];
      const maxRaw = rawValidation.int_range_limit?.[1];
      const minNum =
        minRaw !== undefined && minRaw !== null && minRaw !== "" ? Number(minRaw) : null;
      const maxNum =
        maxRaw !== undefined && maxRaw !== null && maxRaw !== "" ? Number(maxRaw) : null;

      if (minNum === null && maxNum === null) {
        delete validationPayload.int_range_limit;
      } else {
        const range: number[] = [];
        if (minNum !== null) range.push(minNum);
        if (maxNum !== null) range.push(maxNum);
        validationPayload.int_range_limit = range;
      }
    }

    try {
      await upsertFieldToModel({
        model_name: modelName,
        field_label: (values.field_label as string) || "",
        field_type: field_type as Field_Type_Enum,
        field_sub_type,
        field_description: values.field_description as string,
        input_type,
        is_update: isEditing,
        parent_field: repeatedFieldIdentifier || undefined,
        validation: validationPayload,
        plugin_id: fieldOption.plugin_id,
        plugin_field_type: fieldOption.plugin_field_type,
      });
    } catch {
      submitLockRef.current = false;
    }
  };

  const onFormValueChange = (
    _changedValues: Record<string, unknown>,
    values: Record<string, unknown>,
  ) => {
    const label = (values?.field_label as string) || "";
    if (label) {
      setIdentifier(buildFieldIdentifier(label));
    }

    // Clear form error when user starts typing
    if (formError) {
      setFormError("");
    }
  };

  const getFormContent = () => {
    // When editing, use selectedField data; otherwise use fieldOption
    const fieldData = isEditing && selectedField ? selectedField : fieldOption;
    if (!fieldData) return null;

    const field_type = fieldData.field_type;
    const field_sub_type =
      field_type === Field_Type_Enum.List
        ? resolveListFieldSubType(fieldData as FieldInfo)
        : fieldData.field_sub_type;

    // Handle relation fields separately
    if (field_type === "relation") {
      const other = watchedForwardRelatedModel;
      const kind = (name: string[], label: string) => (
        <Form.Item name={name} rules={[{ required: true, message: "Choose one" }]}>
          <Select placeholder="has one or many" options={relationKinds} aria-label={label} />
        </Form.Item>
      );
      return (
        <>
          {FieldConfigurationRelationNotice ? (
            <FieldConfigurationRelationNotice
              drawerVisible={isVisible}
              isRelationField
              sourceModelName={forwardModelName}
              relatedModelName={other ?? ""}
            />
          ) : null}
          <FormSection
            title="How they link"
            description="Records stay independent. You connect them later from the content page."
          >
            <FormSection.Wide>
              <div className="relation-side">
                <span className="relation-side__name">Each {forwardModelName}</span>
                {kind(["forward", "relation"], `Each ${forwardModelName}`)}
                <Form.Item
                  name={["forward", "model"]}
                  rules={[{ required: true, message: "Choose a model" }]}
                >
                  <Select
                    placeholder="Model"
                    aria-label="Other model"
                    showSearch
                    options={modelList?.map((name) => ({ value: name, label: name }))}
                  />
                </Form.Item>
              </div>
              <div className="relation-side">
                <span className="relation-side__name">Each {other || "other model"}</span>
                {kind(["backward", "relation"], `Each ${other || "other model"}`)}
                <span className="relation-side__name">
                  {watchedBackwardRelation === Relation_Type_Enum.HasMany
                    ? pluralize(forwardModelName)
                    : forwardModelName}
                </span>
              </div>
            </FormSection.Wide>
          </FormSection>
          <FormSection advanced>
            <FormSection.Wide>
              <Form.Item
                name="known_as"
                label="Known as"
                extra={
                  <>
                    Only needed when two models are linked more than once.{" "}
                    <a
                      target="_blank"
                      rel="noreferrer"
                      className="link-inline"
                      href="https://apito.io/docs/console/models-fields#creating-relations-between-models"
                    >
                      Read the guide
                    </a>
                  </>
                }
              >
                <Input placeholder="Another name for this relation" />
              </Form.Item>
            </FormSection.Wide>
          </FormSection>
        </>
      );
    }

    const showLocalization =
      ![
        Field_Type_Enum.Geo,
        Field_Type_Enum.Date,
        Field_Type_Enum.Repeated,
        Field_Type_Enum.Boolean,
        Field_Type_Enum.Number,
        Field_Type_Enum.Media,
      ].includes(field_type as Field_Type_Enum) &&
      ![Field_Sub_Type_Enum.Dropdown, Field_Sub_Type_Enum.MultiSelect].includes(
        field_sub_type as Field_Sub_Type_Enum,
      );

    const showFixedListElements =
      field_type === Field_Type_Enum.List && field_sub_type !== Field_Sub_Type_Enum.DynamicList;

    const check = (key: string, label: string) => (
      <Form.Item name={["validation", key]} valuePropName="checked" noStyle>
        <Checkbox>{label}</Checkbox>
      </Form.Item>
    );

    return (
      <>
        <FormSection>
          <Form.Item
            name="field_label"
            label="Label"
            rules={[
              { required: true, message: "Enter a label" },
              { min: 2, message: "Use at least 2 characters" },
              { max: 50, message: "Use at most 50 characters" },
            ]}
            extra={isEditing ? "Use Rename to change it." : undefined}
          >
            <Input placeholder="Title" disabled={isEditing} />
          </Form.Item>
          <Form.Item label="Name in the API">
            <Input value={identifier} disabled placeholder="Made from the label" />
          </Form.Item>
          <FormSection.Wide>
            <Form.Item name="field_description" label="Description">
              <Input placeholder="What this field is for" />
            </Form.Item>
          </FormSection.Wide>
          <FormSection.Wide>
            <Form.Item name={["validation", "placeholder"]} label="Hint shown in the empty field">
              <Input />
            </Form.Item>
          </FormSection.Wide>
        </FormSection>

        {showFixedListElements ? (
          <FormSection title="Options">
            <FormSection.Wide>
              {/* Only text options exist for now. */}
              <Form.Item
                name={["validation", "fixed_list_element_type"]}
                initialValue="string"
                hidden
              >
                <Input />
              </Form.Item>
              <Form.Item>
                <FieldOptionList name={["validation", "fixed_list_elements"]} />
              </Form.Item>
            </FormSection.Wide>
          </FormSection>
        ) : null}

        <FormSection title="Rules">
          <FormSection.Wide>
            <Form.Item>
              <div className="model-form-stack">
                {check("required", "Required")}
                {field_type === Field_Type_Enum.Text ? (
                  <>
                    {check("unique", "No two records may have the same value")}
                    {check("is_email", "Must be an email address")}
                  </>
                ) : null}
                {field_type === Field_Type_Enum.Media
                  ? check("is_gallery", "Allow several files")
                  : null}
                {showLocalization ? (
                  <Checkbox checked={isLocal} onChange={() => setIsLocal(!isLocal)}>
                    Different text per language
                  </Checkbox>
                ) : null}
              </div>
            </Form.Item>
          </FormSection.Wide>
          {field_type === Field_Type_Enum.Text ? (
            <Form.Item name={["validation", "char_limit"]} label="Character limit">
              <Input type="number" placeholder="No limit" />
            </Form.Item>
          ) : null}
          {field_type === Field_Type_Enum.Number ? (
            <>
              <Form.Item name={["validation", "int_range_limit", 0]} label="Smallest value">
                <InputNumber placeholder="No limit" />
              </Form.Item>
              <Form.Item name={["validation", "int_range_limit", 1]} label="Largest value">
                <InputNumber placeholder="No limit" />
              </Form.Item>
            </>
          ) : null}
          {showLocalization && isLocal ? (
            <FormSection.Wide>
              <Form.Item
                name={["validation", "locals"]}
                label="Languages"
                initialValue={["en"]}
                extra="Add languages under Settings, General."
              >
                <Select
                  mode="multiple"
                  allowClear
                  optionFilterProp="label"
                  options={[
                    { value: "en", label: "English" },
                    { value: "es", label: "Spanish" },
                    { value: "fr", label: "French" },
                    { value: "de", label: "German" },
                  ]}
                />
              </Form.Item>
            </FormSection.Wide>
          ) : null}
        </FormSection>
      </>
    );
  };

  // Every opening starts clean, so nothing from the last field is carried over.
  useEffect(() => {
    if (!isVisible) return;
    form.resetFields();
    if (isEditing && selectedField) {
      // Normalize fixed_list_elements to string[]
      const normalizedElements = (selectedField.validation?.fixed_list_elements || [])
        .map((el) => String(el))
        .filter((el) => el.trim() !== "");

      // Normalize fixed_list_element_type to lowercase
      const normalizedType =
        selectedField.validation?.fixed_list_element_type?.toLowerCase() || "string";

      form.setFieldsValue({
        field_label: selectedField.label,
        field_description: selectedField.description,
        validation: {
          ...(selectedField.validation || {}),
          fixed_list_elements: normalizedElements,
          fixed_list_element_type: normalizedType,
        },
      });
      setIdentifier(selectedField.identifier || "");
      setIsLocal(!!selectedField.validation?.locals?.length);
    } else {
      setIdentifier("");
      setIsLocal(false);
    }
    // Clear form error when drawer opens or form resets
    setFormError("");
  }, [isVisible, isEditing, selectedField, fieldOption, form]);

  return (
    <FormDrawer
      title={title}
      description={
        onBack ? (
          <Button type="link" className="link-inline" onClick={onBack}>
            Choose another type
          </Button>
        ) : undefined
      }
      open={isVisible}
      onClose={onClose}
      form={form}
      saving={loading}
      submitText={
        isEditing ? "Save" : fieldOption?.field_type === "relation" ? "Add relation" : "Add field"
      }
    >
      {formError ? (
        <Alert type="error" showIcon title={formError} className="console-mb-md" />
      ) : null}
      <Form
        form={form}
        name="field_setting"
        layout="vertical"
        onFinish={onFinish}
        validateMessages={validateMessages}
        onValuesChange={onFormValueChange}
      >
        {getFormContent()}
      </Form>
    </FormDrawer>
  );
};

export default FieldConfigurationDrawer;
