import React from "react";
import type { SchemaOverlayChangeKind } from "../../types/schemaDraftOverlay";
import SchemaOverlayBadge from "./SchemaOverlayBadge";
import "./SchemaRow.css";

interface SchemaRowProps {
  name: string;
  icon: React.ReactNode;
  /** Shown before the icon, when the row can be dragged. */
  handle?: React.ReactNode;
  /** Small labels after the name. They wrap under it when there is no room. */
  tags?: React.ReactNode;
  /** The quiet line under the name. */
  meta?: React.ReactNode;
  actions?: React.ReactNode;
  overlayKind?: SchemaOverlayChangeKind;
  draftVersionLabel?: string;
  /** Nested rows. */
  children?: React.ReactNode;
}

/** One field or relation on the model page. */
const SchemaRow: React.FC<SchemaRowProps> = ({
  name,
  icon,
  handle,
  tags,
  meta,
  actions,
  overlayKind = "live",
  draftVersionLabel,
  children,
}) => {
  return (
    <div className={`schema-row schema-row--${overlayKind}`}>
      <div className="schema-row__line">
        {handle}
        <span className="schema-row__icon">{icon}</span>
        <div className="schema-row__text">
          <div className="schema-row__title">
            <span className="schema-row__name">{name}</span>
            <SchemaOverlayBadge kind={overlayKind} draftVersionLabel={draftVersionLabel} />
            {tags}
          </div>
          {meta ? <div className="schema-row__meta">{meta}</div> : null}
        </div>
        {actions ? <div className="schema-row__actions">{actions}</div> : null}
      </div>
      {children ? <div className="schema-row__children">{children}</div> : null}
    </div>
  );
};

export default SchemaRow;
