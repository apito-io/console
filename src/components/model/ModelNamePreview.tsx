import React from "react";
import {
  camelFromCanonical,
  canonicalizeModelName,
  pascalFromCanonical,
} from "../../utils/apitoNaming";
import "./model.css";

interface ModelNamePreviewProps {
  rawName?: string;
}

/** Shows what the typed name becomes in the API. */
const ModelNamePreview: React.FC<ModelNamePreviewProps> = ({ rawName }) => {
  if (!rawName || typeof rawName !== "string") return null;

  try {
    const canonical = canonicalizeModelName(rawName);
    const single = camelFromCanonical(canonical);
    const pascal = pascalFromCanonical(canonical);
    return (
      <dl className="model-name-preview">
        <dt>Saved as</dt>
        <dd>{canonical}</dd>
        <dt>Queries</dt>
        <dd>
          {single}, {single}List
        </dd>
        <dt>Mutations</dt>
        <dd>
          create{pascal}, update{pascal}, delete{pascal}
        </dd>
      </dl>
    );
  } catch {
    return null;
  }
};

export default ModelNamePreview;
