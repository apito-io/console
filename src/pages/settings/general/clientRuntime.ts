/** The "minimum version and maintenance" settings an app reads per platform. */
export const RUNTIME_PLATFORMS = [
  { id: "android", label: "Android" },
  { id: "ios", label: "iOS" },
  { id: "web", label: "Web" },
] as const;

type ExtraRow = { name?: string; value?: string };
type RuntimePlatformForm = {
  min_version_name?: string;
  min_build_number?: number;
  force_update?: boolean;
  store_url?: string;
  message_en?: string;
  message_bn?: string;
  maintenance?: boolean;
  maintenance_hours?: number;
  extra_rows?: ExtraRow[];
};

function extrasToRows(extras: unknown): ExtraRow[] {
  if (!Array.isArray(extras)) return [];
  const rows: ExtraRow[] = [];
  for (const item of extras) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    for (const [name, value] of Object.entries(item as Record<string, unknown>)) {
      rows.push({ name, value: value == null ? "" : String(value) });
    }
  }
  return rows;
}

function rowsToExtras(rows: ExtraRow[] | undefined): Array<Record<string, string>> {
  const out: Array<Record<string, string>> = [];
  for (const row of rows ?? []) {
    const name = row.name?.trim() ?? "";
    if (!name) continue;
    out.push({ [name]: row.value ?? "" });
  }
  return out;
}

function platformForm(raw: unknown): RuntimePlatformForm {
  const value = (raw ?? {}) as Record<string, unknown>;
  return {
    min_version_name:
      typeof value.min_version_name === "string" && value.min_version_name
        ? value.min_version_name
        : "0.0.0",
    min_build_number: Number(value.min_build_number ?? 0) || 0,
    force_update: value.force_update === true,
    store_url: typeof value.store_url === "string" ? value.store_url : "",
    message_en: typeof value.message_en === "string" ? value.message_en : "",
    message_bn: typeof value.message_bn === "string" ? value.message_bn : "",
    maintenance: value.maintenance === true,
    maintenance_hours: Number(value.maintenance_hours ?? 0) || 0,
    extra_rows: extrasToRows(value.extras),
  };
}

export function readClientRuntime(settings: unknown) {
  const runtime = (settings as { client_runtime?: Record<string, unknown> | null } | null)
    ?.client_runtime;
  return {
    android: platformForm(runtime?.android),
    ios: platformForm(runtime?.ios),
    web: platformForm(runtime?.web),
  };
}

export function wireClientRuntime(raw: Record<string, RuntimePlatformForm> | undefined) {
  const source = raw ?? {};
  const wire: Record<string, unknown> = {};
  for (const platform of RUNTIME_PLATFORMS) {
    const block = source[platform.id] ?? {};
    wire[platform.id] = {
      min_version_name: block.min_version_name || "0.0.0",
      min_build_number: Number(block.min_build_number ?? 0) || 0,
      force_update: block.force_update === true,
      store_url: block.store_url?.trim() ?? "",
      message_en: block.message_en ?? "",
      message_bn: block.message_bn ?? "",
      maintenance: block.maintenance === true,
      maintenance_hours: Number(block.maintenance_hours ?? 0) || 0,
      extras: rowsToExtras(block.extra_rows),
    };
  }
  return wire;
}
