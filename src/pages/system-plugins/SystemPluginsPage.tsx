import React, { useMemo, useState } from "react";
import {
  Alert,
  Button,
  Col,
  Empty,
  Pagination,
  Row,
  Segmented,
  Space,
  Spin,
  Tabs,
  message,
} from "antd";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../../contexts/AuthContext";
import { isSuperAdminFromToken } from "../../utils/superAdmin";
import { useProjectSpaceMeta } from "../../contexts/ProjectSpaceMetaContext";
import FilterBar from "../../components/ui/FilterBar";
import FormDrawer from "../../components/ui/FormDrawer";
import MarketplacePluginCard from "../../components/plugins/MarketplacePluginCard";
import PluginDetailsDrawerBody from "../../components/plugins/PluginDetailsDrawerBody";
import PluginRepositoriesPanel from "../../components/plugins/PluginRepositoriesPanel";
import { PluginGlyph } from "../../components/plugins/pluginIcons";
import {
  fetchPluginCatalog,
  filterMarketplace,
  installCatalogPlugin,
  restartCatalogPlugin,
  uninstallCatalogPlugin,
  updateCatalogPlugin,
  type CatalogPlugin,
  type MarketplaceTab,
  withInstalledManifest,
} from "../../services/pluginCatalog";
import "../../components/console/ConsoleShell.css";

/** Full rows at one, two and three cards wide. */
const PAGE_SIZE = 12;

/** General is the catalogue; Settings holds where plugins come from. */
type PluginsSection = "general" | "settings";

const SystemPluginsPage: React.FC = () => {
  const { decodeTokenData } = useAuth();
  const isSuperAdmin = isSuperAdminFromToken(decodeTokenData());
  const queryClient = useQueryClient();
  const catalogQuery = useQuery({
    queryKey: ["system-plugin-catalog"],
    queryFn: fetchPluginCatalog,
  });
  const [section, setSection] = useState<PluginsSection>(() =>
    isSuperAdmin &&
    new URLSearchParams(window.location.search).get("section") === "settings"
      ? "settings"
      : "general",
  );
  const [tab, setTab] = useState<MarketplaceTab>("browse");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string | undefined>(
    () =>
      new URLSearchParams(window.location.search).get("category") ?? undefined,
  );
  const [trust, setTrust] = useState<string>();
  const [page, setPage] = useState(1);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [detail, setDetail] = useState<CatalogPlugin | null>(null);

  const plugins = useMemo(
    () => (catalogQuery.data?.plugins ?? []).map(withInstalledManifest),
    [catalogQuery.data?.plugins],
  );
  const categories = [
    ...new Set(
      [category, ...plugins.map((p) => p.category)].filter((c): c is string =>
        Boolean(c),
      ),
    ),
  ].sort();
  const visible = filterMarketplace(
    plugins,
    tab,
    query,
    category ?? "all",
    trust ?? "all",
  );
  /** A new filter starts at the first page. */
  const withReset =
    <T,>(set: (value: T) => void) =>
    (value: T) => {
      set(value);
      setPage(1);
    };
  const actions = useMemo(
    () =>
      isSuperAdmin ? (
        <Segmented<PluginsSection>
          value={section}
          onChange={setSection}
          options={[
            { value: "general", label: "General" },
            { value: "settings", label: "Settings" },
          ]}
        />
      ) : undefined,
    [isSuperAdmin, section],
  );
  useProjectSpaceMeta({
    description:
      "Install signed plugins on this engine. Project admins then turn them on in Project Settings → Plugins.",
    actions,
  });
  const installedCount = plugins.filter((p) => p.installed).length;
  const updateCount = plugins.filter((p) => p.update_available).length;

  const run = async (
    id: string,
    fn: () => Promise<{ success?: boolean; message?: string; error?: string }>,
  ) => {
    setBusyId(id);
    try {
      const res = await fn();
      if (res.success === false) {
        message.error(res.message || res.error || "Plugin operation failed");
      } else {
        message.success(res.message || "Done");
        await queryClient.invalidateQueries({
          queryKey: ["system-plugin-catalog"],
        });
      }
    } catch (err) {
      const ax = err as {
        response?: { data?: { message?: string; error?: string } };
      };
      message.error(
        ax.response?.data?.message ||
          ax.response?.data?.error ||
          (err instanceof Error ? err.message : "Plugin operation failed"),
      );
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="console-page console-stack">
      {section === "settings" ? (
        <PluginRepositoriesPanel />
      ) : (
        <>
          {catalogQuery.data?.registry_enabled === false ? (
            <Alert
              type="info"
              showIcon
              title="Remote registry flag is off"
              description="PLUGIN_REMOTE_REGISTRY_ENABLED=false. Showing locally installed plugins only."
            />
          ) : null}

          {catalogQuery.data?.message &&
          catalogQuery.data.message !== "ok" &&
          catalogQuery.data.registry_enabled !== false ? (
            <Alert
              type="warning"
              showIcon
              title="Signed catalog not loaded"
              description={
                catalogQuery.data.registry_error
                  ? `${catalogQuery.data.message} (${catalogQuery.data.registry_error})`
                  : catalogQuery.data.message
              }
            />
          ) : null}

          {catalogQuery.error ? (
            <Alert
              title="Failed to load catalog"
              description={
                catalogQuery.error instanceof Error
                  ? catalogQuery.error.message
                  : "Unknown error"
              }
              type="error"
              showIcon
              action={
                <Button
                  size="small"
                  onClick={() => void catalogQuery.refetch()}
                >
                  Retry
                </Button>
              }
            />
          ) : null}

          <FilterBar
            search={{
              value: query,
              onChange: withReset(setQuery),
              placeholder: "Search plugins",
            }}
            filters={[
              {
                key: "category",
                label: "Category",
                options: categories.map((value) => ({ value, label: value })),
                value: category,
                onChange: withReset(setCategory),
              },
              {
                key: "trust",
                label: "Publisher",
                options: [
                  { value: "official", label: "Official" },
                  { value: "community", label: "Community" },
                  { value: "third_party", label: "Third party" },
                  { value: "private", label: "Private" },
                ],
                value: trust,
                onChange: withReset(setTrust),
              },
            ]}
            onClear={() => {
              setQuery("");
              setCategory(undefined);
              setTrust(undefined);
              setPage(1);
            }}
          />

          <Tabs
            activeKey={tab}
            onChange={(k) => {
              setTab(k as MarketplaceTab);
              setPage(1);
            }}
            items={[
              { key: "browse", label: "Browse" },
              { key: "installed", label: `Installed (${installedCount})` },
              { key: "updates", label: `Updates (${updateCount})` },
            ]}
          />

          {catalogQuery.isLoading ? (
            <div className="console-drawer-loading">
              <Spin />
            </div>
          ) : visible.length === 0 ? (
            <Empty
              description={
                query
                  ? "No plugins match that search"
                  : tab === "updates"
                    ? "No updates available"
                    : "No plugins match"
              }
              image={Empty.PRESENTED_IMAGE_SIMPLE}
            />
          ) : (
            <>
              <Row gutter={[16, 16]}>
                {visible
                  .slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
                  .map((plugin) => (
                    <Col xs={24} md={12} xl={8} key={plugin.id}>
                      <MarketplacePluginCard
                        plugin={plugin}
                        isSuperAdmin={isSuperAdmin}
                        busy={busyId === plugin.id}
                        onOpen={setDetail}
                        onInstall={(p) =>
                          void run(p.id, () =>
                            installCatalogPlugin(p.id, p.plugin_version),
                          )
                        }
                        onUpdate={(p) =>
                          void run(p.id, () => updateCatalogPlugin(p.id))
                        }
                        onRestart={(p) =>
                          void run(p.id, () => restartCatalogPlugin(p.id))
                        }
                        onUninstall={(p) =>
                          void run(p.id, () =>
                            uninstallCatalogPlugin(p.id, true),
                          )
                        }
                      />
                    </Col>
                  ))}
              </Row>
              <Pagination
                align="end"
                hideOnSinglePage
                showSizeChanger={false}
                current={page}
                pageSize={PAGE_SIZE}
                total={visible.length}
                onChange={setPage}
              />
            </>
          )}
        </>
      )}

      <FormDrawer
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        width={760}
        title={
          detail ? (
            <Space align="center">
              <span
                className="marketplace-plugin-card__icon marketplace-plugin-card__icon--sm"
                aria-hidden
              >
                <PluginGlyph plugin={detail} size={18} />
              </span>
              <span>{detail.name || detail.id}</span>
            </Space>
          ) : null
        }
      >
        {detail ? <PluginDetailsDrawerBody plugin={detail} /> : null}
      </FormDrawer>
    </div>
  );
};

export default SystemPluginsPage;
