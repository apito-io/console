import React, { useMemo, useState } from "react";
import { Button, message } from "antd";
import { useProjectsQuery } from "../projects/queries";
import {
  useAccessTokensQuery,
  useAccessTokenCatalogQuery,
  useAdministrableProjectsQuery,
  useCreateAccessTokenMutation,
  useRevokeAccessTokenMutation,
  useRotateAccessTokenMutation,
} from "./queries";
import { AccessTokensTable } from "./AccessTokensTable";
import { CreateAccessTokenForm, type SimpleProjectOption } from "./CreateAccessTokenForm";
import { RevealTokenModal } from "./RevealTokenModal";
import type { CreateAccessTokenPayload } from "./types";
import { Plus } from "lucide-react";
import FilterBar from "../../components/ui/FilterBar";
import FormDrawer from "../../components/ui/FormDrawer";
import { useProjectSpaceMeta } from "../../contexts/ProjectSpaceMetaContext";
import { useLocation } from "../../router/navigation";
import { effectiveStatus, resolveAccessTokenCatalog } from "./accessTokenUtils";
import "../../components/console/ConsoleShell.css";

const SyncPage: React.FC = () => {
  const { data: tokenData, isLoading: tokensLoading } = useAccessTokensQuery();
  const { data: catalog, isLoading: catalogLoading } = useAccessTokenCatalogQuery();
  const { data: administrableData, isLoading: administrableLoading } =
    useAdministrableProjectsQuery();
  const { data: projectListData, isLoading: projectListLoading } = useProjectsQuery();

  const createMutation = useCreateAccessTokenMutation();
  const revokeMutation = useRevokeAccessTokenMutation();
  const rotateMutation = useRotateAccessTokenMutation();

  const [busyId, setBusyId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  // A new key per opening gives an empty form each time.
  const [createKey, setCreateKey] = useState(0);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<string>();
  // Other pages link here with ?preset=… to show only their tokens.
  const { search: query } = useLocation();
  const linkedPreset = new URLSearchParams(query).get("preset") || undefined;
  const [preset, setPreset] = useState(linkedPreset);
  const [seenQuery, setSeenQuery] = useState(query);
  if (seenQuery !== query) {
    setSeenQuery(query);
    setPreset(linkedPreset);
  }
  const [reveal, setReveal] = useState<{ open: boolean; token: string | null; name?: string }>({
    open: false,
    token: null,
  });

  const administrableProjects = useMemo(
    () =>
      administrableData?.projects.filter(
        (p, i, self) => i === self.findIndex((x) => x.id === p.id),
      ) ?? [],
    [administrableData],
  );

  const projectTypeById = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of projectListData?.body ?? []) {
      map.set(p.id, p.project_type ?? 0);
    }
    return map;
  }, [projectListData]);

  const projectOptions: SimpleProjectOption[] = useMemo(() => {
    // Prefer full membership list for the picker; administrable is a subset for "all admin".
    const fromList = (projectListData?.body ?? []).map((p) => ({
      id: p.id,
      name: p.name,
      isSaas: projectTypeById.get(p.id) === 1,
    }));
    if (fromList.length > 0) {
      return fromList.filter(
        (p, i, self) => i === self.findIndex((x) => x.id === p.id),
      );
    }
    return administrableProjects.map((p) => ({
      id: p.id,
      name: p.name,
      isSaas: projectTypeById.get(p.id) === 1,
    }));
  }, [administrableProjects, projectListData, projectTypeById]);

  const projectNameById = useMemo(() => {
    const map: Record<string, string> = {};
    for (const p of projectOptions) map[p.id] = p.name;
    return map;
  }, [projectOptions]);

  const projectsLoading = administrableLoading || projectListLoading;
  const tokens = tokenData?.tokens ?? [];

  const handleCreate = async (payload: CreateAccessTokenPayload) => {
    try {
      const result = await createMutation.mutateAsync(payload);
      message.success(result.message || "Access token created.");
      setCreateOpen(false);
      setReveal({ open: true, token: result.token, name: payload.name });
    } catch {
      // error surfaced via mutation's onError
    }
  };

  const handleRevoke = async (id: string) => {
    setBusyId(id);
    try {
      await revokeMutation.mutateAsync({ id });
    } finally {
      setBusyId(null);
    }
  };

  const handleRotate = async (id: string) => {
    setBusyId(id);
    try {
      const result = await rotateMutation.mutateAsync({ id });
      message.success(result.message || "Access token rotated.");
      setReveal({ open: true, token: result.token, name: result.record?.name });
    } finally {
      setBusyId(null);
    }
  };

  const actions = useMemo(
    () => (
      <Button
        type="primary"
        icon={<Plus size={16} strokeWidth={1.75} />}
        onClick={() => {
          setCreateKey((key) => key + 1);
          setCreateOpen(true);
        }}
      >
        New token
      </Button>
    ),
    [],
  );
  useProjectSpaceMeta({ actions });

  const needle = search.trim().toLowerCase();
  const visible = tokens.filter(
    (token) =>
      (!needle || (token.name ?? "").toLowerCase().includes(needle)) &&
      (!status || effectiveStatus(token) === status) &&
      (!preset || token.preset === preset),
  );

  return (
    <div className="console-page">
      <AccessTokensTable
        tokens={visible}
        presets={catalog?.presets}
        projectNameById={projectNameById}
        loading={tokensLoading}
        busyId={busyId}
        onRevoke={handleRevoke}
        onRotate={handleRotate}
        emptyText={
          tokens.length > 0 ? "No token matches these filters." : "No access tokens yet."
        }
        toolbar={
          <FilterBar
            search={{ value: search, onChange: setSearch, placeholder: "Search by name" }}
            filters={[
              {
                key: "status",
                label: "Status",
                value: status,
                onChange: setStatus,
                options: [
                  { value: "active", label: "Active" },
                  { value: "expired", label: "Expired" },
                  { value: "revoked", label: "Revoked" },
                ],
              },
              {
                key: "preset",
                label: "Used for",
                value: preset,
                onChange: setPreset,
                options: resolveAccessTokenCatalog(catalog).presets.map((item) => ({
                  value: item.id,
                  label: item.label,
                })),
              },
            ]}
            onClear={() => {
              setSearch("");
              setStatus(undefined);
              setPreset(undefined);
            }}
          />
        }
      />

      <CreateAccessTokenForm
        key={createKey}
        catalog={catalog}
        catalogLoading={catalogLoading}
        administrableProjects={administrableProjects}
        projectOptions={projectOptions}
        projectsLoading={projectsLoading}
        isSubmitting={createMutation.isPending}
        onSubmit={handleCreate}
        frame={({ fields, submit, dirty }) => (
          <FormDrawer
            open={createOpen}
            title="New access token"
            description="The secret is shown once, after you create it."
            onClose={() => setCreateOpen(false)}
            onSubmit={submit}
            dirty={dirty}
            saving={createMutation.isPending}
            submitText="Create token"
          >
            {fields}
          </FormDrawer>
        )}
      />

      <RevealTokenModal
        open={reveal.open}
        token={reveal.token}
        tokenName={reveal.name}
        onClose={() => setReveal({ open: false, token: null })}
      />
    </div>
  );
};

export default SyncPage;
