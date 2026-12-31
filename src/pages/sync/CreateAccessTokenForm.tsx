import { useMemo, useState, type ReactNode } from "react";
import {
  Alert,
  Button,
  Checkbox,
  Collapse,
  DatePicker,
  Form,
  Input,
  Select,
  Segmented,
  Skeleton,
  Tag,
  Tooltip,
  Typography,
} from "antd";
import dayjs from "dayjs";
import { ShieldAlert } from "lucide-react";
import { ConsoleCard } from "../../components/console";
import FormSection from "../../components/ui/FormSection";
import type {
  AccessTokenCatalog,
  AccessTokenPreset,
  AdministrableProject,
  CapabilityDescriptor,
  CreateAccessTokenPayload,
  ProjectGrantMode,
  TenantGrantMode,
} from "./types";
import {
  capabilityLabel,
  groupCapabilitiesByGroup,
  FALLBACK_ACCESS_TOKEN_CATALOG,
  hasDangerSelection,
  resolveAccessTokenCatalog,
} from "./accessTokenUtils";
import { useProjectTenantsQuery } from "./tenantSearch";
import TokenTemplatePicker from "./TokenTemplatePicker";
import "./CreateAccessTokenForm.css";
import "../../components/console/ConsoleShell.css";

const { TextArea } = Input;
const { Text } = Typography;

function ProjectTenantSelect({
  projectId,
  value,
  onChange,
}: {
  projectId: string;
  value: string[];
  onChange: (value: string[]) => void;
}) {
  const { data, isLoading, isError, error } = useProjectTenantsQuery(projectId);
  const options = (data?.searchTenants?.tenants ?? [])
    .filter((t): t is NonNullable<typeof t> => !!t?.id)
    .map((t) => ({
      value: t.id as string,
      label: t.name?.trim() ? `${t.name} (${t.id})` : (t.id as string),
    }));

  return (
    <Select
      mode="tags"
      className="console-flex-1"
      placeholder={
        isLoading ? "Loading tenants…" : "Select or enter tenant IDs"
      }
      value={value}
      onChange={onChange}
      options={options}
      loading={isLoading}
      showSearch
      optionFilterProp="label"
      notFoundContent={
        isLoading
          ? "Loading…"
          : isError
            ? (error as Error)?.message || "Failed to load tenants"
            : "No tenants found"
      }
    />
  );
}

export interface SimpleProjectOption {
  id: string;
  name: string;
  isSaas?: boolean;
}

export interface AccessTokenFormFrame {
  fields: ReactNode;
  submit: () => void;
  /** Something was typed or chosen. */
  dirty: boolean;
}

export interface CreateAccessTokenFormProps {
  catalog?: AccessTokenCatalog;
  catalogLoading?: boolean;
  administrableProjects: AdministrableProject[];
  projectOptions: SimpleProjectOption[];
  projectsLoading?: boolean;
  isSubmitting?: boolean;
  lockedPreset?: string;
  /** When set, the form shows only these presets, in this order. Custom stays in the list when included. */
  allowedPresets?: string[];
  grantNote?: string;
  defaultName?: string;
  /** Starting values asked for by the caller, such as a CLI asking for more access. The user still reviews and submits. */
  initialValues?: AccessTokenFormInitialValues;
  /** Permissions a caller is adding; their groups start open and each is marked "New". */
  highlightCapabilities?: string[];
  submitLabel?: string;
  cardLabel?: string;
  /** Shown in the card above the fields. */
  intro?: ReactNode;
  /** Puts the form somewhere other than a card, such as a drawer with its own buttons. */
  frame?: (form: AccessTokenFormFrame) => ReactNode;
  onSubmit: (payload: CreateAccessTokenPayload) => Promise<void> | void;
}

export interface AccessTokenFormInitialValues {
  preset?: string;
  capabilities?: string[];
  projectGrantMode?: ProjectGrantMode;
  projectIds?: string[];
  tenantGrantMode?: TenantGrantMode;
}

interface Draft {
  name: string;
  description: string;
  duration: dayjs.Dayjs | null;
  preset: string;
  projectGrantMode: ProjectGrantMode;
  projectIds: string[];
  tenantGrantMode: TenantGrantMode;
  tenantIdsByProject: Record<string, string[]>;
  capabilities: string[];
  acknowledgeDanger: boolean;
}

const initialDraft: Draft = {
  name: "",
  description: "",
  duration: null,
  preset: "cli_sync",
  projectGrantMode: "selected",
  projectIds: [],
  tenantGrantMode: "none",
  tenantIdsByProject: {},
  capabilities: [],
  acknowledgeDanger: false,
};

function riskTagClass(risk?: string): string {
  if (risk === "danger" || risk === "high") return "mono-badge--danger";
  return "";
}

export function CreateAccessTokenForm({
  catalog,
  catalogLoading,
  administrableProjects,
  projectOptions,
  projectsLoading,
  isSubmitting,
  lockedPreset,
  allowedPresets,
  grantNote = "",
  defaultName = "",
  initialValues,
  highlightCapabilities = [],
  submitLabel = "Generate access token",
  cardLabel = "Create access token",
  intro,
  frame,
  onSubmit,
}: CreateAccessTokenFormProps) {
  const [startDraft] = useState<Draft>(() => ({
    ...initialDraft,
    preset:
      lockedPreset ||
      initialValues?.preset ||
      allowedPresets?.[0] ||
      initialDraft.preset,
    name: defaultName,
    ...(initialValues?.capabilities
      ? { capabilities: initialValues.capabilities }
      : {}),
    ...(initialValues?.projectGrantMode
      ? { projectGrantMode: initialValues.projectGrantMode }
      : {}),
    ...(initialValues?.projectIds
      ? { projectIds: initialValues.projectIds }
      : {}),
    ...(initialValues?.tenantGrantMode
      ? { tenantGrantMode: initialValues.tenantGrantMode }
      : {}),
  }));
  const [draft, setDraft] = useState<Draft>(startDraft);
  const [showErrors, setShowErrors] = useState(false);

  const resolvedCatalog = useMemo(
    () => resolveAccessTokenCatalog(catalog),
    [catalog],
  );
  const usingFallbackCatalog = !catalog?.presets?.length;

  const visiblePresets = useMemo(() => {
    if (!allowedPresets?.length) return resolvedCatalog.presets;
    return allowedPresets.flatMap((id) => {
      const preset =
        resolvedCatalog.presets.find((item) => item.id === id) ??
        FALLBACK_ACCESS_TOKEN_CATALOG.presets.find((item) => item.id === id);
      return preset ? [preset] : [];
    });
  }, [allowedPresets, resolvedCatalog.presets]);

  const selectedPreset = useMemo<AccessTokenPreset | undefined>(
    () => visiblePresets.find((p) => p.id === draft.preset),
    [visiblePresets, draft.preset],
  );
  const isCustomPreset = draft.preset === "custom";

  const effectiveCapabilities = isCustomPreset
    ? draft.capabilities
    : (selectedPreset?.capabilities ?? []);

  const capabilityGroups = useMemo<Map<string, CapabilityDescriptor[]>>(
    () => groupCapabilitiesByGroup(resolvedCatalog.capabilities),
    [resolvedCatalog],
  );

  const hasDanger = hasDangerSelection(
    effectiveCapabilities,
    selectedPreset,
    resolvedCatalog,
  );

  const relevantProjectIds =
    draft.projectGrantMode === "all_admin_projects"
      ? administrableProjects.map((p) => p.id)
      : draft.projectIds;

  const saasRelevant = relevantProjectIds.some(
    (id) => projectOptions.find((p) => p.id === id)?.isSaas,
  );

  const projectNameLookup = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of projectOptions) map.set(p.id, p.name);
    for (const p of administrableProjects)
      if (!map.has(p.id)) map.set(p.id, p.name);
    return map;
  }, [projectOptions, administrableProjects]);

  const errors = {
    name: draft.name.trim() ? undefined : "Give the token a name.",
    preset: draft.preset ? undefined : "Choose what the token is for.",
    projects:
      draft.projectGrantMode === "selected" && draft.projectIds.length === 0
        ? "Select at least one project, or switch to all projects."
        : undefined,
    capabilities:
      isCustomPreset && draft.capabilities.length === 0
        ? "Pick at least one permission."
        : undefined,
    tenants:
      saasRelevant &&
      draft.tenantGrantMode === "selected" &&
      Object.values(draft.tenantIdsByProject).every((ids) => ids.length === 0)
        ? "Add at least one tenant, or choose a different option."
        : undefined,
    danger:
      hasDanger && !draft.acknowledgeDanger
        ? "Tick the box to continue."
        : undefined,
  };
  const canSubmit = Object.values(errors).every((error) => !error);
  /** Errors stay quiet until the first try. */
  const problem = (key: keyof typeof errors) =>
    showErrors && errors[key]
      ? { validateStatus: "error" as const, help: errors[key] }
      : {};

  const toggleCapability = (id: string, checked: boolean) => {
    setDraft((prev) => {
      const set = new Set(prev.capabilities);
      if (checked) {
        set.add(id);
        const implied =
          resolvedCatalog.capabilities.find((c) => c.id === id)?.implies ?? [];
        implied.forEach((i) => set.add(i));
      } else {
        set.delete(id);
      }
      return { ...prev, capabilities: Array.from(set) };
    });
  };

  const handleSubmit = async () => {
    if (!canSubmit) {
      setShowErrors(true);
      return;
    }
    const payload: CreateAccessTokenPayload = {
      name: draft.name.trim(),
      description: draft.description.trim() || undefined,
      duration: draft.duration ? draft.duration.format("YYYY-MM-DD") : "",
      preset: draft.preset,
      project_grant_mode: draft.projectGrantMode,
      project_ids:
        draft.projectGrantMode === "selected" ? draft.projectIds : [],
      tenant_grant_mode: saasRelevant ? draft.tenantGrantMode : "none",
      tenant_ids:
        saasRelevant && draft.tenantGrantMode === "selected"
          ? draft.tenantIdsByProject
          : undefined,
      capabilities: effectiveCapabilities,
      allowed_cidrs: [],
      acknowledge_danger: hasDanger ? draft.acknowledgeDanger : undefined,
    };
    // The caller leaves this form once the token exists. If the request fails,
    // what was typed stays.
    await onSubmit(payload);
  };

  const projectSelect = projectsLoading ? (
    <Skeleton.Input active className="console-skeleton-full" />
  ) : (
    <Select
      mode="multiple"
      className="console-control-full"
      placeholder="Select one or more projects"
      aria-label="Projects"
      optionFilterProp="label"
      value={draft.projectIds}
      onChange={(value) => setDraft((d) => ({ ...d, projectIds: value }))}
      options={projectOptions.map((p) => ({
        label: p.isSaas ? `${p.name} (SaaS)` : p.name,
        value: p.id,
      }))}
      notFoundContent="No projects available"
    />
  );

  const allProjectsNote = projectsLoading ? (
    <Skeleton.Input active className="console-skeleton-full" />
  ) : administrableProjects.length > 0 ? (
    <Tooltip
      title={administrableProjects
        .map((p) => `${p.name} (${p.role})`)
        .join(", ")}
    >
      <Text type="secondary" tabIndex={0}>
        {administrableProjects.length === 1
          ? "1 project now"
          : `${administrableProjects.length} projects now`}
        , checked again on every request.
      </Text>
    </Tooltip>
  ) : projectOptions.length > 0 ? (
    <Text type="secondary">
      You are not an admin of any project. Switch to Selected projects and pick
      from yours.
    </Text>
  ) : (
    <Text type="secondary">No projects found for this account.</Text>
  );

  const capabilityPicker = (
    <Collapse
      size="small"
      defaultActiveKey={Array.from(capabilityGroups.entries())
        .filter(([, caps]) =>
          caps.some((c) => highlightCapabilities.includes(c.id)),
        )
        .map(([group]) => group)}
      items={Array.from(capabilityGroups.entries()).map(([group, caps]) => {
        const selectedCount = caps.filter((c) =>
          draft.capabilities.includes(c.id),
        ).length;
        return {
          key: group,
          label: (
            <div className="token-capability-group-header">
              <span>{group}</span>
              <span className="token-capability-group-count">
                {selectedCount}/{caps.length} selected
              </span>
            </div>
          ),
          children: caps.map((cap) => (
            <div key={cap.id} className="token-capability-row">
              <div className="token-capability-row-main">
                <Checkbox
                  checked={draft.capabilities.includes(cap.id)}
                  onChange={(e) => toggleCapability(cap.id, e.target.checked)}
                >
                  {cap.label}
                </Checkbox>
                {highlightCapabilities.includes(cap.id) ? (
                  <Tag color="blue">New</Tag>
                ) : null}
                {cap.description ? (
                  <span className="token-capability-row-desc">
                    {cap.description}
                  </span>
                ) : null}
                {cap.implies && cap.implies.length > 0 ? (
                  <span className="token-capability-row-implies">
                    Includes:{" "}
                    {cap.implies
                      .map((i) => capabilityLabel(i, resolvedCatalog))
                      .join(", ")}
                  </span>
                ) : null}
              </div>
              {cap.risk ? (
                <Tag className={riskTagClass(cap.risk)}>{cap.risk}</Tag>
              ) : null}
            </div>
          )),
        };
      })}
    />
  );

  const mainFields = (
    <FormSection>
      {lockedPreset ? null : (
        <FormSection.Wide>
          <Form.Item
            label="Start from a template"
            required
            {...problem("preset")}
          >
            {catalogLoading ? (
              <Skeleton active title={false} paragraph={{ rows: 3 }} />
            ) : (
              <TokenTemplatePicker
                templates={visiblePresets}
                value={draft.preset}
                onChange={(preset) => setDraft((d) => ({ ...d, preset }))}
                customCount={draft.capabilities.length}
              />
            )}
          </Form.Item>
          {usingFallbackCatalog && !catalogLoading ? (
            <Alert
              type="warning"
              showIcon
              className="console-mb-md"
              title="Showing the built-in list. This engine did not return its own, so some choices may be missing."
            />
          ) : null}
          {isCustomPreset ? (
            <Form.Item
              label="Permissions"
              required
              {...problem("capabilities")}
            >
              {capabilityPicker}
            </Form.Item>
          ) : null}
        </FormSection.Wide>
      )}

      <Form.Item
        label="Name"
        htmlFor="token-name"
        required
        {...problem("name")}
      >
        <Input
          id="token-name"
          value={draft.name}
          onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
          placeholder="e.g. CI deploy pipeline"
          maxLength={120}
        />
      </Form.Item>
      <Form.Item label="Expires" htmlFor="token-expiry">
        <DatePicker
          id="token-expiry"
          className="console-control-full"
          format="YYYY-MM-DD"
          placeholder={
            selectedPreset?.default_days
              ? `In ${selectedPreset.default_days} days`
              : "Preset default"
          }
          value={draft.duration}
          onChange={(value) => setDraft((d) => ({ ...d, duration: value }))}
          disabledDate={(current) =>
            current != null && current < dayjs().endOf("day")
          }
        />
      </Form.Item>

      <FormSection.Wide>
        <Form.Item label="Projects" required {...problem("projects")}>
          <Segmented
            block
            className="console-mb-sm"
            value={draft.projectGrantMode}
            onChange={(value) =>
              setDraft((d) => ({
                ...d,
                projectGrantMode: value as ProjectGrantMode,
              }))
            }
            options={[
              { label: "Selected projects", value: "selected" },
              { label: "All I administer", value: "all_admin_projects" },
            ]}
          />
          {draft.projectGrantMode === "selected"
            ? projectSelect
            : allProjectsNote}
        </Form.Item>
      </FormSection.Wide>

      {saasRelevant ? (
        <FormSection.Wide>
          <Form.Item
            label="Tenants"
            extra="A SaaS project is included. Choose which of its tenants this token may use."
            {...problem("tenants")}
          >
            <Segmented
              block
              className="console-mb-sm"
              value={draft.tenantGrantMode}
              onChange={(value) =>
                setDraft((d) => ({
                  ...d,
                  tenantGrantMode: value as TenantGrantMode,
                }))
              }
              options={[
                { label: "None", value: "none" },
                { label: "All", value: "all" },
                { label: "Selected", value: "selected" },
              ]}
            />
            {draft.tenantGrantMode === "selected"
              ? relevantProjectIds
                  .filter(
                    (id) => projectOptions.find((p) => p.id === id)?.isSaas,
                  )
                  .map((id) => (
                    <div key={id} className="token-tenant-project-row">
                      <span className="token-tenant-project-label">
                        {projectNameLookup.get(id) ?? id}
                      </span>
                      <ProjectTenantSelect
                        projectId={id}
                        value={draft.tenantIdsByProject[id] ?? []}
                        onChange={(value) =>
                          setDraft((d) => ({
                            ...d,
                            tenantIdsByProject: {
                              ...d.tenantIdsByProject,
                              [id]: value,
                            },
                          }))
                        }
                      />
                    </div>
                  ))
              : null}
          </Form.Item>
        </FormSection.Wide>
      ) : null}
    </FormSection>
  );

  const noteField = (
    <Form.Item label="Note" htmlFor="token-note">
      <TextArea
        id="token-note"
        value={draft.description}
        onChange={(e) =>
          setDraft((d) => ({ ...d, description: e.target.value }))
        }
        placeholder="Where is this token used?"
        autoSize={{ minRows: 2 }}
        maxLength={500}
      />
    </Form.Item>
  );

  const permissionTags = (
    <div className="console-tag-stack">
      {effectiveCapabilities.map((id) => (
        <Tag key={id}>{capabilityLabel(id, resolvedCatalog)}</Tag>
      ))}
    </div>
  );

  const notices = (
    <>
      {hasDanger ? (
        <Alert
          type="error"
          showIcon
          icon={<ShieldAlert size={16} strokeWidth={1.75} />}
          title="This token can perform destructive actions"
          description={
            <Form.Item className="console-mb-0" {...problem("danger")}>
              <Checkbox
                checked={draft.acknowledgeDanger}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    acknowledgeDanger: e.target.checked,
                  }))
                }
              >
                I understand this token can delete data, publish schema, or make
                other changes that cannot be undone.
              </Checkbox>
            </Form.Item>
          }
        />
      ) : null}
      {showErrors && !canSubmit ? (
        <div role="alert" className="token-form-summary">
          Check the fields marked in red.
        </div>
      ) : null}
    </>
  );

  if (frame) {
    const fields = (
      <Form layout="vertical" component="div">
        {mainFields}
        <FormSection advanced title="Note and permissions">
          <FormSection.Wide>
            {noteField}
            <Form.Item label={`Permissions (${effectiveCapabilities.length})`}>
              {permissionTags}
              {grantNote ? (
                <Text className="console-help-text">{grantNote}</Text>
              ) : null}
            </Form.Item>
          </FormSection.Wide>
        </FormSection>
        {notices}
      </Form>
    );
    return frame({
      fields,
      submit: () => void handleSubmit(),
      dirty: draft !== startDraft,
    });
  }

  const projectCount = relevantProjectIds.length;
  const summary = [
    {
      label: "Projects",
      value:
        draft.projectGrantMode === "all_admin_projects"
          ? `All you administer (${projectCount})`
          : projectCount === 0
            ? "None chosen yet"
            : projectCount === 1
              ? (projectNameLookup.get(relevantProjectIds[0]) ??
                relevantProjectIds[0])
              : `${projectCount} projects`,
    },
    {
      label: "Expires",
      value: draft.duration
        ? draft.duration.format("YYYY-MM-DD")
        : selectedPreset?.default_days
          ? `In ${selectedPreset.default_days} days`
          : "Template default",
    },
    { label: "Permissions", value: String(effectiveCapabilities.length) },
  ];

  return (
    <ConsoleCard title={cardLabel}>
      <Form layout="vertical" component="div" className="token-page">
        <div className="token-page__columns">
          <div className="token-page__main">
            {intro}
            {mainFields}
            {noteField}
          </div>
          <aside className="token-page__side" aria-label="What this gives">
            <h3 className="token-page__heading">What this gives</h3>
            <dl className="token-page__facts">
              {summary.map((row) => (
                <div key={row.label}>
                  <dt>{row.label}</dt>
                  <dd>{row.value}</dd>
                </div>
              ))}
            </dl>
            {grantNote ? (
              <Text className="console-help-text">{grantNote}</Text>
            ) : null}
            {notices}
            <Button
              type="primary"
              block
              loading={isSubmitting}
              onClick={handleSubmit}
            >
              {submitLabel}
            </Button>
            {effectiveCapabilities.length > 0 ? (
              <div className="token-page__permissions">{permissionTags}</div>
            ) : null}
          </aside>
        </div>
      </Form>
    </ConsoleCard>
  );
}

export default CreateAccessTokenForm;
