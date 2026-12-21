import React, { useState } from "react";
import { PanelLeft } from "lucide-react";
import MobileMenuButton from "../mobile/MobileMenuButton";
import MobileNavDrawer from "../mobile/MobileNavDrawer";
import { useMobileShellNav } from "../mobile/useMobileShellNav";
import { readFlag, writeFlag } from "../../lib/localFlags";
import "./ConsoleShell.css";

const NAV_HIDDEN_KEY = "apito.nav.hidden";

export interface ConsoleShellFrameProps {
  sidebar: React.ReactNode;
  /** Gets the button that opens (phone) or hides (desktop) the sidebar. */
  renderTopBar: (navButton: React.ReactNode) => React.ReactNode;
  children: React.ReactNode;
  /** Modals and overlays that live beside the main column. */
  overlays?: React.ReactNode;
}

/** Sidebar, top bar and main column shared by every signed-in page. */
const ConsoleShellFrame: React.FC<ConsoleShellFrameProps> = ({
  sidebar,
  renderTopBar,
  children,
  overlays,
}) => {
  const { compact, navOpen, setNavOpen } = useMobileShellNav();
  const [navHidden, setNavHidden] = useState(() => readFlag(NAV_HIDDEN_KEY));

  const toggleNav = () => {
    writeFlag(NAV_HIDDEN_KEY, !navHidden);
    setNavHidden(!navHidden);
  };

  const className = [
    "console-shell",
    compact ? "console-shell--compact" : "",
    !compact && navHidden ? "console-shell--nav-hidden" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={className}>
      {compact ? (
        <MobileNavDrawer open={navOpen} onClose={() => setNavOpen(false)}>
          {sidebar}
        </MobileNavDrawer>
      ) : navHidden ? null : (
        sidebar
      )}
      <div className="console-main">
        {renderTopBar(
          compact ? (
            <MobileMenuButton onClick={() => setNavOpen(true)} />
          ) : (
            <button
              type="button"
              className="console-icon-button"
              aria-label={navHidden ? "Show sidebar" : "Hide sidebar"}
              aria-expanded={!navHidden}
              onClick={toggleNav}
            >
              <PanelLeft size={16} strokeWidth={1.75} />
            </button>
          ),
        )}
        {children}
      </div>
      {overlays}
    </div>
  );
};

export default ConsoleShellFrame;
