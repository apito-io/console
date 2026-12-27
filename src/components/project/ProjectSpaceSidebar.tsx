import React, { useMemo, useState } from "react";
import { Button, Tooltip } from "antd";
import { ArrowRight, ChevronDown, ChevronRight, FolderKanban, Puzzle } from "lucide-react";
import { useLocation, useNavigate } from "../../router/navigation";
import {
  buildProjectNavGroups,
  isProjectNavActive,
  isProjectNavChildActive,
  type ProjectExtensionNavItem,
  type ProjectNavGroup,
  type ProjectNavItem,
} from "../../constants/projectNavigation";
import { useAuth } from "../../contexts/AuthContext";
import { usePluginManager } from "../../plugins/PluginManager";
import { useConsoleExtensions } from "../../contexts/ConsoleExtensionsContext";
import { readFlag, writeFlag } from "../../lib/localFlags";
import { useProjectsQuery } from "../../pages/projects/queries";
import {
  getRecentProjectIdFromCookie,
  selectProjectsList,
} from "../../pages/projects/selectors";
import { assetUrl } from "../../utils/url";
import { getLogoPath, getProductName } from "../../utils/env";
import AccountMenu from "../console/AccountMenu";
import HelpMenu from "../console/HelpMenu";
import "../console/ConsoleShell.css";

interface ProjectSpaceSidebarProps {
  extensionNavItems?: ProjectExtensionNavItem[];
  extraNavItems?: ProjectNavItem[];
}

const groupFlag = (key: string) => `apito.nav.open.${key}`;

/** One sidebar row, with its sub-pages while it is open. */
const NavRow: React.FC<{ item: ProjectNavItem }> = ({ item }) => {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const Icon = item.icon;
  const active = isProjectNavActive(item, pathname);
  const children = item.children ?? [];
  const Chevron = active ? ChevronDown : ChevronRight;

  return (
    <>
      <button
        type="button"
        className={`console-nav-item${active ? " active" : ""}`}
        aria-current={active ? "page" : undefined}
        onClick={() => navigate(item.path)}
      >
        <span className="console-nav-item-main">
          <Icon size={16} strokeWidth={1.75} />
          <span>{item.label}</span>
        </span>
        {children.length > 0 ? (
          <Chevron size={16} className="console-nav-chevron" />
        ) : null}
      </button>
      {active && children.length > 0 ? (
        <div className="console-nav-nested">
          {children.map((child) => (
            <button
              key={child.key}
              type="button"
              className={`console-nav-model-item${
                isProjectNavChildActive(child, pathname) ? " active" : ""
              }`}
              onClick={() => navigate(child.path)}
            >
              {child.label}
            </button>
          ))}
        </div>
      ) : null}
    </>
  );
};

/** A group shown under its label as a compact row: each item an icon with its short name under it. */
const NavIconRow: React.FC<{ group: ProjectNavGroup }> = ({ group }) => {
  const navigate = useNavigate();
  const { pathname } = useLocation();

  return (
    <section className="console-sidebar-section" aria-label={group.label}>
      {group.label ? <div className="console-sidebar-section-label">{group.label}</div> : null}
      <div className="console-sidebar-icon-row" role="group" aria-label={group.label}>
        {group.items.map((item) => {
          const Icon = item.icon;
          const active = isProjectNavActive(item, pathname);
          return (
            <Tooltip key={item.key} title={item.label} placement="top">
              <button
                type="button"
                className={`console-nav-icon${active ? " active" : ""}`}
                aria-label={item.label}
                aria-current={active ? "page" : undefined}
                onClick={() => navigate(item.path)}
              >
                <Icon size={16} strokeWidth={1.75} />
                <span className="console-nav-icon-label">{item.shortLabel ?? item.label}</span>
              </button>
            </Tooltip>
          );
        })}
      </div>
    </section>
  );
};

const NavGroup: React.FC<{ group: ProjectNavGroup }> = ({ group }) => {
  const { pathname } = useLocation();
  const [choice, setChoice] = useState<boolean | null>(null);
  const hasActive = group.items.some((item) => isProjectNavActive(item, pathname));
  const open =
    !group.collapsible ||
    (choice ?? (hasActive || readFlag(groupFlag(group.key))));
  const Chevron = open ? ChevronDown : ChevronRight;

  const toggle = () => {
    writeFlag(groupFlag(group.key), !open);
    setChoice(!open);
  };

  return (
    <section className="console-sidebar-section" aria-label={group.label ?? "Main"}>
      {group.collapsible ? (
        <button
          type="button"
          className="console-sidebar-section-label console-sidebar-section-toggle"
          aria-expanded={open}
          onClick={toggle}
        >
          {group.label}
          <Chevron size={14} className="console-nav-chevron" />
        </button>
      ) : group.label ? (
        <div className="console-sidebar-section-label">{group.label}</div>
      ) : null}
      {open ? group.items.map((item) => <NavRow key={item.key} item={item} />) : null}
    </section>
  );
};

const ProjectSpaceSidebar: React.FC<ProjectSpaceSidebarProps> = ({
  extensionNavItems = [],
  extraNavItems = [],
}) => {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { decodeTokenData } = useAuth();
  const tokenData = decodeTokenData();
  const { resolveConsoleEntryPath, showHelpSupport } = useConsoleExtensions();
  const { data: projectsData } = useProjectsQuery();

  const recentProject = useMemo(() => {
    const recentId = getRecentProjectIdFromCookie();
    return recentId
      ? selectProjectsList(projectsData).find((p) => p.id === recentId)
      : undefined;
  }, [projectsData]);

  const [pluginState, pluginAPI] = usePluginManager();
  const pluginNavItems = useMemo(
    () =>
      pluginAPI.getPluginWorkspaceNavItems().map((item) => ({
        key: item.key,
        label: item.label,
        path: item.path,
        icon: Puzzle,
        placement: item.placement,
      })),
    // The registry state changes when plugins load; the API object is new each render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [pluginState],
  );
  const groups = useMemo(
    () => buildProjectNavGroups(extraNavItems, pluginNavItems),
    [extraNavItems, pluginNavItems],
  );
  const footer = groups.find((group) => group.key === "footer");

  return (
    <aside className="console-sidebar">
      <div className="console-sidebar-header">
        <button
          type="button"
          className="console-sidebar-brand"
          onClick={() => navigate("/projects")}
        >
          <img
            src={assetUrl(getLogoPath())}
            alt=""
            className="console-sidebar-brand-image"
          />
          <span>
            <span className="console-sidebar-brand-title">{getProductName()}</span>
            <span className="console-sidebar-brand-subtitle">
              {tokenData?.email?.split("@")[0] ?? "Workspace"}
            </span>
          </span>
        </button>

        {recentProject ? (
          <Button
            block
            icon={<ArrowRight size={14} />}
            iconPlacement="end"
            className="console-sidebar-recent"
            title={`Open ${recentProject.name}`}
            onClick={() =>
              navigate(
                resolveConsoleEntryPath?.(recentProject) ?? "/console/content",
              )
            }
          >
            <span>{recentProject.name || "Go to project"}</span>
          </Button>
        ) : null}
      </div>

      <nav className="console-sidebar-nav" aria-label="Workspace">
        {groups
          .filter((group) => group !== footer)
          .map((group) =>
            group.layout === "icons" ? (
              <NavIconRow key={group.key} group={group} />
            ) : (
              <NavGroup key={group.key} group={group} />
            ),
          )}

        {extensionNavItems.length > 0 ? (
          <section className="console-sidebar-section" aria-label="Plugins">
            <div className="console-sidebar-section-label">Plugins</div>
            {extensionNavItems.map((item) => (
              <button
                key={item.key}
                type="button"
                className={`console-nav-item${
                  item.path !== "#" && pathname.startsWith(item.path) ? " active" : ""
                }`}
                onClick={() => {
                  if (item.onClick) item.onClick();
                  else if (item.path !== "#") navigate(item.path);
                }}
              >
                <span className="console-nav-item-main">
                  {item.icon ?? <FolderKanban size={16} strokeWidth={1.75} />}
                  <span>{item.label}</span>
                </span>
              </button>
            ))}
          </section>
        ) : null}
      </nav>

      <div className="console-sidebar-footer">
        {footer?.items.map((item) => <NavRow key={item.key} item={item} />)}
        <HelpMenu showSales={showHelpSupport} />
        <AccountMenu variant="card" />
      </div>
    </aside>
  );
};

export default ProjectSpaceSidebar;
