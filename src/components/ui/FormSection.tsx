import React from "react";
import { Collapse } from "antd";
import "./FormSection.css";

interface FormSectionProps {
  title?: React.ReactNode;
  description?: React.ReactNode;
  /** Closed by default, for options few people change. */
  advanced?: boolean;
  /** Uses the whole width, for a table inside a form. */
  full?: boolean;
  /** Fields. Wrap one in `FormSection.Wide` to give it the whole row. */
  children: React.ReactNode;
}

const Wide: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="form-section__wide">{children}</div>
);

/** A group of form fields: two per row when there is room, never wider than 640px. */
const FormSection: React.FC<FormSectionProps> & { Wide: typeof Wide } = ({
  title,
  description,
  advanced = false,
  full = false,
  children,
}) => {
  const fields = <div className="form-section__fields">{children}</div>;
  const note = description ? (
    <p className="form-section__description">{description}</p>
  ) : null;

  if (advanced) {
    return (
      <Collapse
        ghost
        className={`form-section form-section--advanced${full ? " form-section--full" : ""}`}
        items={[
          {
            key: "advanced",
            label: title ?? "Advanced",
            // Closed fields must still be part of the submitted form.
            forceRender: true,
            children: (
              <>
                {note}
                {fields}
              </>
            ),
          },
        ]}
      />
    );
  }

  return (
    <section className={`form-section${full ? " form-section--full" : ""}`}>
      {title ? <h3 className="form-section__title">{title}</h3> : null}
      {note}
      {fields}
    </section>
  );
};

FormSection.Wide = Wide;

export default FormSection;
