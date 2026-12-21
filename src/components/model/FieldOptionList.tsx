import React from "react";
import { Button, Form, Input } from "antd";
import { Plus, X } from "lucide-react";
import "./model.css";

interface FieldOptionListProps {
  /** Where the list of texts lives in the form. */
  name: (string | number)[];
}

/** The choices of a dropdown or multi-select field, one input each. */
const FieldOptionList: React.FC<FieldOptionListProps> = ({ name }) => (
  <Form.List name={name} initialValue={[""]}>
    {(fields, { add, remove }) => (
      <>
        {fields.map((field, index) => (
          <div key={field.key} className="field-options__row">
            <Form.Item
              name={field.name}
              validateTrigger={["onChange", "onBlur"]}
              rules={[
                { required: true, whitespace: true, message: "Type an option or remove this one" },
              ]}
            >
              <Input placeholder={`Option ${index + 1}`} aria-label={`Option ${index + 1}`} />
            </Form.Item>
            {fields.length > 1 ? (
              <Button
                type="text"
                aria-label={`Remove option ${index + 1}`}
                icon={<X size={16} />}
                onClick={() => remove(field.name)}
              />
            ) : null}
          </div>
        ))}
        <Button type="dashed" block icon={<Plus size={16} />} onClick={() => add("")}>
          Add option
        </Button>
      </>
    )}
  </Form.List>
);

export default FieldOptionList;
