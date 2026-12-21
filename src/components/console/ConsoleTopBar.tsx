import React, { useMemo } from "react";
import { Code2, Puzzle } from "lucide-react";
import { useLocation, useNavigate } from "../../router/navigation";
import { getConsoleBreadcrumbs } from "../../constants/consoleNavigation";
import { useConsoleExtensions } from "../../contexts/ConsoleExtensionsContext";
import ConsoleTourAction from "./ConsoleTourAction";
import TopBarFrame from "./TopBarFrame";

interface ConsoleTopBarProps {
  selectedModel?: string | null;
  leading?: React.ReactNode;
  trailing?: React.ReactNode;
}

const ConsoleTopBar: React.FC<ConsoleTopBarProps> = ({
  selectedModel,
  leading,
  trailing,
}) => {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { settingsSidebarItems } = useConsoleExtensions();
  const extensionTitles = useMemo(
    () => Object.fromEntries((settingsSidebarItems ?? []).map((item) => [item.key, item.label])),
    [settingsSidebarItems],
  );

  return (
    <TopBarFrame
      leading={leading}
      breadcrumbs={getConsoleBreadcrumbs(pathname, selectedModel, extensionTitles)}
    >
      {pathname.includes("/console/settings") ? null : (
        <>
          <button
            type="button"
            className="console-topbar-action"
            onClick={() => navigate("/console/plugins")}
          >
            <Puzzle size={16} strokeWidth={1.75} />
            Plugins
          </button>
          <button
            type="button"
            className="console-topbar-action"
            onClick={() => window.open("https://github.com/apito-io", "_blank")}
          >
            <Code2 size={16} strokeWidth={1.75} />
            Source
          </button>
          <span className="console-topbar-divider" />
          <ConsoleTourAction />
        </>
      )}
      {trailing}
    </TopBarFrame>
  );
};

export default ConsoleTopBar;
