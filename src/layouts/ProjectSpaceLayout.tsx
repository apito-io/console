import React, { useEffect } from "react";
import ProjectSpaceSidebar from "../components/project/ProjectSpaceSidebar";
import ProjectSpaceTopBar from "../components/project/ProjectSpaceTopBar";
import ConsolePageHeader from "../components/console/ConsolePageHeader";
import ConsolePageBody from "../components/console/ConsolePageBody";
import ConsoleShellFrame from "../components/console/ConsoleShellFrame";
import type { NavigationConfig } from "../constants/navigation";
import {
  getProjectPageConfig,
  type ProjectExtensionNavItem,
  type ProjectNavItem,
} from "../constants/projectNavigation";
import { useLocation } from "../router/navigation";
import {
  ProjectSpaceMetaProvider,
  useProjectSpaceMetaContext,
} from "../contexts/ProjectSpaceMetaContext";
import { useProjectExtensionNavItems } from "../lib/projectExtensionNav";
import { useAuth } from "../contexts/AuthContext";
import { posthogClient } from "../lib/consoleAnalytics";

export interface ProjectSpaceLayoutProps {
  navigationOverride?: NavigationConfig;
  /** The host app's own items. Each one names its sidebar group. */
  extraNavItems?: ProjectNavItem[];
  extensionNavItems?: ProjectExtensionNavItem[];
  topBarTrailing?: React.ReactNode;
  children: React.ReactNode;
}

const ProjectSpaceChrome: React.FC<ProjectSpaceLayoutProps> = ({
  navigationOverride,
  extraNavItems,
  extensionNavItems,
  topBarTrailing,
  children,
}) => {
  const { meta } = useProjectSpaceMetaContext();
  const { decodeTokenData } = useAuth();
  const token = decodeTokenData();
  const projectId = token?.project_id;
  const contextExtensionItems = useProjectExtensionNavItems();
  const mergedExtensions = extensionNavItems ?? contextExtensionItems;

  useEffect(() => {
    const ph = posthogClient();
    if (!ph) return;
    const host = window.location.hostname;
    if (host === "localhost" || host === "127.0.0.1") return;
    try {
      if (projectId) {
        ph.group("project", projectId);
      }
    } catch {
      /* ignore analytics failures */
    }
  }, [projectId]);

  const { pathname } = useLocation();
  const page = getProjectPageConfig(pathname, navigationOverride);
  const title = meta.title ?? page?.title;
  // A page that names itself also describes itself.
  const description =
    meta.description ?? (meta.title ? undefined : page?.subtitle);
  const showPageHeader =
    !meta.hideHeader && Boolean(title || description || meta.actions);

  return (
    <ConsoleShellFrame
      sidebar={
        <ProjectSpaceSidebar
          extraNavItems={extraNavItems}
          extensionNavItems={mergedExtensions}
        />
      }
      renderTopBar={(navButton) => (
        <ProjectSpaceTopBar
          navigationOverride={navigationOverride}
          leading={navButton}
          trailing={topBarTrailing}
        />
      )}
    >
      {showPageHeader ? (
        <ConsolePageHeader
          title={title}
          description={description}
          actions={meta.actions}
        />
      ) : null}

      <ConsolePageBody variant="project-space" fullWidth={meta.fullWidth}>
        {children}
      </ConsolePageBody>
    </ConsoleShellFrame>
  );
};

const ProjectSpaceLayout: React.FC<ProjectSpaceLayoutProps> = ({
  children,
  ...chromeProps
}) => {
  return (
    <ProjectSpaceMetaProvider>
      <ProjectSpaceChrome {...chromeProps}>{children}</ProjectSpaceChrome>
    </ProjectSpaceMetaProvider>
  );
};

export default ProjectSpaceLayout;
