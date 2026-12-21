import React from "react";
import { Button, message } from "antd";
import { Copy } from "lucide-react";
import "./CommandSteps.css";

export interface CommandStep {
  title: string;
  detail?: React.ReactNode;
  /** The text to show and copy. */
  text?: string;
  /** Shown instead of, or below, the text. */
  extra?: React.ReactNode;
}

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    message.success("Copied");
  } catch {
    message.error("Could not copy");
  }
}

/** Numbered steps, each with something to copy. */
const CommandSteps: React.FC<{ steps: readonly CommandStep[] }> = ({ steps }) => (
  <ol className="command-steps">
    {steps.map((step, index) => (
      <li key={step.title} className="command-steps__item">
        <span className="command-steps__number" aria-hidden>
          {index + 1}
        </span>
        <div className="command-steps__body">
          <div className="command-steps__title">{step.title}</div>
          {step.detail ? <div className="command-steps__detail">{step.detail}</div> : null}
          {step.text ? (
            <div className="command-steps__code">
              <pre>{step.text}</pre>
              <Button
                type="text"
                aria-label={`Copy: ${step.title}`}
                icon={<Copy size={14} strokeWidth={1.75} />}
                onClick={() => copy(step.text as string)}
              />
            </div>
          ) : null}
          {step.extra}
        </div>
      </li>
    ))}
  </ol>
);

export default CommandSteps;
