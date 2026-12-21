import React, { useState, useMemo, useEffect } from "react";
import { fieldTypeOptions, type FieldTypeOption } from "../../constants/fieldTypes";
import type { FieldInfo } from "../../types/model";
import { Field_Type_Enum, Input_Type_Enum } from "../../generated_gql/tanstack-query";
import { resolveListFieldSubType } from "../../utils/resolveListFieldSubType";
import SingleFieldOption from "./SingleFieldOption";
import FieldConfigurationDrawer from "./FieldConfigurationDrawer";
import { usePluginManager } from "../../plugins/PluginManager";
import FormDrawer from "../ui/FormDrawer";
import "./model.css";

interface RightSidebarProps {
  repeatedFieldIdentifier?: string;
  isVisible: boolean;
  onClose: () => void;
  onFieldCreated?: () => void;
  selectedField?: FieldInfo | null; // For editing existing fields
  isEditing?: boolean;
  modelName: string; // Add modelName prop
}

const RightSidebar: React.FC<RightSidebarProps> = ({
  repeatedFieldIdentifier = "",
  isVisible,
  onClose,
  onFieldCreated,
  selectedField,
  isEditing = false,
  modelName,
}) => {
  const [isFieldConfigDrawer, setIsFieldConfigDrawer] = useState(false);
  const [selectedFieldOption, setSelectedFieldOption] = useState<FieldTypeOption | null>(null);
  const [, pluginAPI] = usePluginManager();

  // Reset inner drawer state when outer sidebar closes
  useEffect(() => {
    if (!isVisible) {
      setIsFieldConfigDrawer(false);
      setSelectedFieldOption(null);
    }
  }, [isVisible]);

  // Convert plugin fields to FieldTypeOption format
  const pluginFieldOptions = useMemo(() => {
    const pluginFields = pluginAPI.getPluginFields();
    return pluginFields.map((field): FieldTypeOption => ({
      example_json: { [field.type]: "Cloudinary asset" },
      root_json_name: field.type,
      field_type: (field.storageType as FieldTypeOption["field_type"]) || Field_Type_Enum.Media,
      input_type: Input_Type_Enum.String,
      label: field.label,
      description: field.description || "",
      plugin_id: field.pluginId,
      plugin_field_type: field.type,
    }));
  }, [pluginAPI]);

  // Leaving the field form while editing closes everything. There is no list to go back to.
  const closeAll = () => {
    setIsFieldConfigDrawer(false);
    setSelectedFieldOption(null);
    onClose();
  };

  const handleFieldCreated = () => {
    onFieldCreated?.();
    closeAll();
  };

  const chooseType = (option: FieldTypeOption) => {
    setSelectedFieldOption(option);
    setIsFieldConfigDrawer(true);
  };

  // If editing an existing field, show the configuration drawer directly
  useEffect(() => {
    if (isEditing && selectedField) {
      const resolvedSubType = resolveListFieldSubType(selectedField);
      const fieldOption =
        (selectedField.plugin_field_type
          ? pluginFieldOptions.find(
              (option) => option.plugin_field_type === selectedField.plugin_field_type,
            )
          : undefined) ??
        fieldTypeOptions.find(
          (option) =>
            option.field_type === selectedField.field_type &&
            (option.field_type !== Field_Type_Enum.List ||
              option.field_sub_type === resolvedSubType),
        ) ??
        fieldTypeOptions.find((option) => option.field_type === selectedField.field_type);
      if (fieldOption) {
        setSelectedFieldOption(fieldOption);
        setIsFieldConfigDrawer(true);
      } else {
        // Clear stale state if field not found (e.g. system relation field)
        setSelectedFieldOption(null);
        setIsFieldConfigDrawer(false);
      }
    }
  }, [isEditing, selectedField, pluginFieldOptions]);

  const relationOption = fieldTypeOptions.find((option) => option.field_type === "relation");
  const typeList = (options: FieldTypeOption[]) => (
    <div className="field-types">
      {options.map((option) => (
        <SingleFieldOption
          key={`${option.plugin_id ?? ""}${option.label}`}
          option={option}
          onSelect={chooseType}
        />
      ))}
    </div>
  );

  return (
    <>
      <FormDrawer
        title={
          repeatedFieldIdentifier ? `Add a field to ${repeatedFieldIdentifier}` : "Add a field"
        }
        description={
          <>
            Choose what it holds.{" "}
            <a
              href="https://apito.io/docs/model/database-design"
              target="_blank"
              rel="noreferrer"
              className="link-inline"
            >
              Read the guide
            </a>
          </>
        }
        open={isVisible && !isEditing && !isFieldConfigDrawer}
        onClose={onClose}
      >
        {typeList(fieldTypeOptions.filter((option) => option.field_type !== "relation"))}
        {relationOption && !repeatedFieldIdentifier ? (
          <>
            <h3 className="form-section__title">Link to another model</h3>
            {typeList([relationOption])}
          </>
        ) : null}
        {pluginFieldOptions.length > 0 ? (
          <>
            <h3 className="form-section__title">From plugins</h3>
            {typeList(pluginFieldOptions)}
          </>
        ) : null}
      </FormDrawer>

      <FieldConfigurationDrawer
        isVisible={isVisible && isFieldConfigDrawer}
        onClose={closeAll}
        onBack={isEditing ? undefined : () => setIsFieldConfigDrawer(false)}
        fieldOption={selectedFieldOption}
        repeatedFieldIdentifier={repeatedFieldIdentifier}
        onFieldCreated={handleFieldCreated}
        selectedField={isEditing ? selectedField || undefined : undefined}
        isEditing={isEditing}
        modelName={modelName}
      />
    </>
  );
};

export default RightSidebar;
