import React from "react";
import { Button } from "antd";
import { X } from "lucide-react";
import "./RepeatItem.css";

interface RepeatItemProps {
  /** Labelled fields. They sit side by side when there is room and stack when there is not. */
  children: React.ReactNode;
  /** Leave out when this one cannot be removed. */
  onRemove?: () => void;
  /** For screen readers: "Remove BDT price". */
  removeLabel?: string;
}

/** One entry in a list people can add to: a price, a band, a product. */
const RepeatItem: React.FC<RepeatItemProps> = ({ children, onRemove, removeLabel = "Remove" }) => (
  <div className="repeat-item">
    <div className="repeat-item__fields">{children}</div>
    {onRemove ? (
      <Button
        type="text"
        aria-label={removeLabel}
        title={removeLabel}
        icon={<X size={16} strokeWidth={1.75} />}
        onClick={onRemove}
      />
    ) : null}
  </div>
);

export default RepeatItem;
