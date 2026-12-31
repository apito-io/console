import { useId } from "react";
import { Tag } from "antd";
import type { AccessTokenPreset } from "./types";
import "./TokenTemplatePicker.css";

interface TokenTemplatePickerProps {
  templates: AccessTokenPreset[];
  value: string;
  onChange: (id: string) => void;
  /** Permissions ticked so far on Custom; shown instead of "Your choice" once there are any. */
  customCount?: number;
}

function facts(template: AccessTokenPreset, customCount = 0): string {
  const count =
    template.id === "custom"
      ? customCount
      : (template.capabilities?.length ?? 0);
  const permissions =
    template.id === "custom" && count === 0
      ? "Your choice"
      : `${count} ${count === 1 ? "permission" : "permissions"}`;
  return template.default_days
    ? `${permissions} · ${template.default_days} days`
    : permissions;
}

/** Cards to start a token from. Real radio buttons, so arrow keys and screen readers work. */
export default function TokenTemplatePicker({
  templates,
  value,
  onChange,
  customCount = 0,
}: TokenTemplatePickerProps) {
  const name = useId();
  return (
    <div className="token-templates">
      <div
        role="radiogroup"
        aria-label="Template"
        className={`token-templates__grid token-templates__grid--${
          templates.length > 4 ? "many" : templates.length
        }`}
      >
        {templates.map((template) => (
          <label key={template.id} className="token-template">
            <input
              type="radio"
              name={name}
              value={template.id}
              checked={value === template.id}
              onChange={() => onChange(template.id)}
            />
            <span className="token-template__title">
              {template.label}
              {template.danger ? (
                <Tag className="mono-badge--danger">Danger</Tag>
              ) : null}
            </span>
            {template.description ? (
              <span className="token-template__help">
                {template.description}
              </span>
            ) : null}
            <span className="token-template__facts">
              {facts(template, customCount)}
            </span>
          </label>
        ))}
      </div>
    </div>
  );
}
