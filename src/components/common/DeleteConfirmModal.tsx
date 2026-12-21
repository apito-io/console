import React, { useState } from "react";
import { Form, Input, Modal, Typography } from "antd";

interface DeleteConfirmModalProps {
  isVisible: boolean;
  setIsVisible: (visible: boolean) => void;
  handleModelConfirm?: () => void;
  loader?: boolean;
  /** What the person has to type before the button works. */
  confirmText?: string;
  title?: string;
  description?: React.ReactNode;
}

/** Asks for a typed word before something is deleted for good. */
const DeleteConfirmModal: React.FC<DeleteConfirmModalProps> = ({
  isVisible,
  setIsVisible,
  handleModelConfirm,
  loader = false,
  confirmText = "DELETE",
  title = "Delete this?",
  description = "This can't be undone.",
}) => {
  const [typed, setTyped] = useState("");
  const ready = typed === confirmText;

  return (
    <Modal
      open={isVisible}
      title={title}
      width={440}
      okText="Delete"
      okButtonProps={{ danger: true, disabled: !ready, loading: loader }}
      onOk={() => handleModelConfirm?.()}
      onCancel={() => setIsVisible(false)}
      afterClose={() => setTyped("")}
    >
      <Typography.Paragraph>{description}</Typography.Paragraph>
      <Form layout="vertical" onFinish={() => ready && !loader && handleModelConfirm?.()}>
        <Form.Item label={`Type ${confirmText} to confirm`}>
          <Input
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            autoComplete="off"
            aria-label={`Type ${confirmText} to confirm`}
          />
        </Form.Item>
      </Form>
    </Modal>
  );
};

export default DeleteConfirmModal;
