import React from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { SortableDragHandleProvider } from "../../contexts/SortableDragHandleContext";

interface SortableFieldProps {
  value: React.ReactNode;
  sortableId: string;
}

const SortableField: React.FC<SortableFieldProps> = ({ value, sortableId }) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: sortableId });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <SortableDragHandleProvider value={{ setActivatorNodeRef, listeners, attributes }}>
      {/* eslint-disable-next-line no-restricted-syntax -- the position changes while dragging */}
      <div ref={setNodeRef} style={style}>
        {value}
      </div>
    </SortableDragHandleProvider>
  );
};

export default SortableField;
