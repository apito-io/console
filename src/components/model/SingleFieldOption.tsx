import React from "react";
import type { FieldTypeOption } from "../../constants/fieldTypes";
import { generateIcon } from "../../utils/generateLabelAndIcon";
import "./model.css";

interface SingleFieldOptionProps {
  option: FieldTypeOption;
  onSelect: (option: FieldTypeOption) => void;
}

const SingleFieldOption: React.FC<SingleFieldOptionProps> = ({ option, onSelect }) => {
  const icon = generateIcon({
    field_type: option.field_type === "relation" ? "text" : option.field_type,
    field_sub_type: option.field_sub_type,
    input_type: option.input_type,
  } as Parameters<typeof generateIcon>[0]);

  return (
    <button type="button" className="field-type" onClick={() => onSelect(option)}>
      <span className="field-type__icon">{icon}</span>
      <span>
        <span className="field-type__name">{option.label}</span>
        <span className="field-type__text">{option.description}</span>
      </span>
    </button>
  );
};

export default SingleFieldOption;
