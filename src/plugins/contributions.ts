/** console: the project console sidebar (default). workspace: the workspace sidebar. */
export type PluginNavArea = "console" | "workspace";

export type PluginNavPlacement = {
  area?: PluginNavArea | string;
  after?: string;
  before?: string;
  group?: string;
  settings?: boolean;
  hidden?: boolean;
  label?: string;
  path?: string;
  icon?: string;
};

export type PluginAPIOperation = {
  name: string;
  description?: string;
  args?: string;
  returns?: string;
};

export type PluginRESTOperation = {
  method: string;
  path: string;
  description?: string;
  access?: "protected" | "public" | string;
};

export type PluginAPIContribution = {
  scope?: "system" | "project" | string;
  queries?: PluginAPIOperation[];
  mutations?: PluginAPIOperation[];
  rest?: PluginRESTOperation[];
  events?: string[];
};

export type PluginUIRoute = {
  path: string;
  title?: string;
};

export type PluginSettingsSurface = {
  path?: string;
  label?: string;
  /** Host settings section, e.g. "monetization". Empty: the plugin pages. */
  group?: string;
};

export type PluginUIContribution = {
  ui_available?: boolean;
  routes?: PluginUIRoute[];
  navigation?: PluginNavPlacement[];
  settings?: PluginSettingsSurface[];
  component_ids?: string[];
};

export type PluginFieldContribution = {
  id: string;
  label: string;
  icon?: string;
  storage_type: string;
  form_component?: string;
  display_component?: string;
  validation_schema?: string;
  content_form?: boolean;
};

/** contributions.events: the engine events a plugin subscribes to. */
export type PluginEventsContribution = {
  contract_version?: number;
  handler?: string;
  subscribe?: string[];
};

export type PluginRecordFieldType =
  | "text"
  | "select"
  | "number"
  | "money"
  | "date"
  | "boolean";

/** contributions.record_fields: a value the plugin keeps on a host record. */
export type PluginRecordFieldContribution = {
  /** Host entity, e.g. tenant or subscription. */
  entity: string;
  key: string;
  label: string;
  type: PluginRecordFieldType | string;
  help?: string;
  /** Select options: fixed values, or a GET route of the plugin answering [{value, label}]. */
  options?: {
    rest?: string;
    values?: Array<{ value: string; label?: string }>;
  };
  required?: boolean;
  /** Only the plugin itself sets it; the console shows it. */
  read_only?: boolean;
  list_column?: boolean;
  filter?: boolean;
};

/** contributions.billing: the plugin checks billing changes before the engine saves them. */
export type PluginBillingContribution = {
  contract_version?: number;
  handler?: string;
  on?: string[];
  timeout_ms?: number;
};

/** contributions.engine_access: the plugin gets an engine token with these capabilities. */
export type PluginEngineAccessContribution = {
  capabilities?: string[];
  scope?: "system" | "project" | string;
};

export type PluginContributions = {
  api?: PluginAPIContribution;
  ui?: PluginUIContribution;
  fields?: PluginFieldContribution[];
  events?: PluginEventsContribution;
  record_fields?: PluginRecordFieldContribution[];
  billing?: PluginBillingContribution;
  engine_access?: PluginEngineAccessContribution;
};

export type ContributionBadge = "API" | "UI" | "Fields" | "Settings" | "Events";

export function contributionBadges(
  contributions?: PluginContributions | null,
): ContributionBadge[] {
  if (!contributions) return [];
  const badges: ContributionBadge[] = [];
  const api = contributions.api;
  if (
    api &&
    ((api.queries && api.queries.length > 0) ||
      (api.mutations && api.mutations.length > 0) ||
      (api.rest && api.rest.length > 0))
  ) {
    badges.push("API");
  }
  const ui = contributions.ui;
  if (ui && (ui.ui_available || (ui.routes && ui.routes.length > 0))) {
    badges.push("UI");
  }
  if (contributions.fields && contributions.fields.length > 0) {
    badges.push("Fields");
  }
  if (ui?.settings && ui.settings.length > 0) {
    badges.push("Settings");
  }
  if (
    (contributions.events?.subscribe &&
      contributions.events.subscribe.length > 0) ||
    (api?.events && api.events.length > 0)
  ) {
    badges.push("Events");
  }
  return badges;
}

/** The plugin's sidebar entry in the project console (area console or unset). */
export function primaryNavPlacement(
  contributions?: PluginContributions | null,
): PluginNavPlacement | undefined {
  return contributions?.ui?.navigation?.find(
    (item) =>
      !item.hidden && !item.settings && (item.area ?? "console") === "console",
  );
}

/** The plugin's entries in the workspace sidebar. */
export function workspaceNavPlacements(
  contributions?: PluginContributions | null,
): PluginNavPlacement[] {
  return (contributions?.ui?.navigation ?? []).filter(
    (item) => !item.hidden && !item.settings && item.area === "workspace",
  );
}
