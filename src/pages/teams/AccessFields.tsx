import React from "react";
import { Checkbox, Form, Select, Switch } from "antd";
import FormSection from "../../components/ui/FormSection";
import { CONSOLE_SECTIONS } from "../../constants/consoleSections";

/** What a teammate may open. Used for inviting and for editing. */
const AccessFields: React.FC<{ projects: { id: string; name?: string }[] }> = ({ projects }) => {
  const isAdmin = Form.useWatch("make_admin");
  return (
    <>
      <FormSection.Wide>
        <Form.Item
          name="project_ids"
          label="Projects"
          rules={[{ required: true, message: "Select at least one project" }]}
        >
          <Select
            mode="multiple"
            optionFilterProp="label"
            placeholder="Projects this person can open"
            options={projects.map((project) => ({
              value: project.id,
              label: project.name || project.id,
            }))}
          />
        </Form.Item>
      </FormSection.Wide>
      <FormSection.Wide>
        <Form.Item
          name="make_admin"
          label="Full project admin"
          valuePropName="checked"
          extra="Admins can open every console section on these projects."
        >
          <Switch />
        </Form.Item>
      </FormSection.Wide>
      {isAdmin ? null : (
        <FormSection.Wide>
          <Form.Item
            name="administrative_permissions"
            label="Console sections"
            rules={[{ required: true, message: "Pick at least one section" }]}
          >
            <Checkbox.Group
              className="teams-sections"
              options={CONSOLE_SECTIONS.map((section) => ({
                value: section.value,
                label: section.label,
              }))}
            />
          </Form.Item>
        </FormSection.Wide>
      )}
    </>
  );
};

export default AccessFields;
