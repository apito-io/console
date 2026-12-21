import React from "react";
import { Button, Drawer, Modal, type FormInstance } from "antd";
import { useCompactShell } from "../mobile/useCompactShell";
import "./FormDrawer.css";

interface FormDrawerProps {
  open: boolean;
  title: React.ReactNode;
  /** One line under the title. */
  description?: React.ReactNode;
  onClose: () => void;
  /** Turns on the Save button and the warning about unsaved changes. */
  form?: FormInstance;
  /** For forms that keep their own state: turns on Save without `form`. */
  onSubmit?: () => void;
  /** With `onSubmit`: true when closing would lose something. */
  dirty?: boolean;
  submitText?: string;
  saving?: boolean;
  /** Desktop width. Phones always use the whole screen. */
  width?: number;
  /** Replaces the default Cancel and Save buttons. */
  footer?: React.ReactNode;
  children: React.ReactNode;
}

/** Side panel for creating or editing one thing. Full screen on phones. */
const FormDrawer: React.FC<FormDrawerProps> = ({
  open,
  title,
  description,
  onClose,
  form,
  onSubmit,
  dirty = false,
  submitText = "Save",
  saving = false,
  width = 560,
  footer,
  children,
}) => {
  const compact = useCompactShell();
  const [modal, modalHolder] = Modal.useModal();

  const requestClose = () => {
    if (saving) return;
    if (!dirty && !form?.isFieldsTouched()) {
      onClose();
      return;
    }
    modal.confirm({
      title: "Discard your changes?",
      content: "What you typed here has not been saved.",
      okText: "Discard",
      okButtonProps: { danger: true },
      cancelText: "Keep editing",
      onOk: onClose,
    });
  };

  return (
    <Drawer
      open={open}
      onClose={requestClose}
      destroyOnHidden
      size={compact ? "100%" : width}
      rootClassName={`form-drawer${compact ? " form-drawer--compact" : ""}`}
      title={
        <div>
          <div className="form-drawer__title">{title}</div>
          {description ? (
            <div className="form-drawer__description">{description}</div>
          ) : null}
        </div>
      }
      footer={
        footer ??
        (form || onSubmit ? (
          <div className="form-drawer__footer">
            <Button onClick={requestClose} disabled={saving}>
              Cancel
            </Button>
            <Button
              type="primary"
              loading={saving}
              onClick={() => (onSubmit ? onSubmit() : form?.submit())}
            >
              {submitText}
            </Button>
          </div>
        ) : null)
      }
    >
      {children}
      {modalHolder}
    </Drawer>
  );
};

export default FormDrawer;
