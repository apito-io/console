import React from "react";
import { useLocation } from "../../router/navigation";
import { getProjectBreadcrumbs } from "../../constants/projectNavigation";
import type { NavigationConfig } from "../../constants/navigation";
import TopBarFrame from "../console/TopBarFrame";

interface ProjectSpaceTopBarProps {
  navigationOverride?: NavigationConfig;
  leading?: React.ReactNode;
  trailing?: React.ReactNode;
}

const ProjectSpaceTopBar: React.FC<ProjectSpaceTopBarProps> = ({
  navigationOverride,
  leading,
  trailing,
}) => {
  const { pathname } = useLocation();
  return (
    <TopBarFrame
      leading={leading}
      breadcrumbs={getProjectBreadcrumbs(pathname, navigationOverride)}
    >
      {trailing}
    </TopBarFrame>
  );
};

export default ProjectSpaceTopBar;
