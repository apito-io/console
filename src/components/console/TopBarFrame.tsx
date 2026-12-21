import React from "react";
import { useNavigate } from "../../router/navigation";
import AccountMenu from "./AccountMenu";
import "./ConsoleShell.css";

export interface TopBarSegment {
  label: string;
  path?: string;
}

interface TopBarFrameProps {
  /** Sidebar button. */
  leading?: React.ReactNode;
  breadcrumbs: TopBarSegment[];
  /** Page or product actions, left of the account menu. */
  children?: React.ReactNode;
}

const TopBarFrame: React.FC<TopBarFrameProps> = ({
  leading,
  breadcrumbs,
  children,
}) => {
  const navigate = useNavigate();
  return (
    <header className="console-topbar">
      <div className="console-topbar-leading">
        {leading}
        <nav className="console-breadcrumb" aria-label="Breadcrumb">
          {breadcrumbs.map((segment, index) => (
            <React.Fragment key={`${segment.label}-${index}`}>
              {index > 0 ? (
                <span className="console-breadcrumb-divider">/</span>
              ) : null}
              {index === breadcrumbs.length - 1 || !segment.path ? (
                <span className="console-breadcrumb-segment current">
                  {segment.label}
                </span>
              ) : (
                <button
                  type="button"
                  className="console-breadcrumb-segment"
                  onClick={() => navigate(segment.path!)}
                >
                  {segment.label}
                </button>
              )}
            </React.Fragment>
          ))}
        </nav>
      </div>
      <div className="console-topbar-actions">
        {children}
        <AccountMenu variant="avatar" />
      </div>
    </header>
  );
};

export default TopBarFrame;
