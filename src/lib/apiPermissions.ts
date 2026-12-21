import {
  EMPTY_MODEL_PERMISSIONS,
  normalizeApiPermissions,
  normalizeModelPermissions,
  type ApiPermissions,
  type ModelPermissions,
} from "../types/roles";

const OPERATIONS = ["read", "create", "update", "delete"] as const;

export const isReadable = (perms?: ModelPermissions): boolean =>
  Boolean(perms?.read && perms.read !== "none");

export const isWritable = (perms?: ModelPermissions): boolean =>
  [perms?.create, perms?.update, perms?.delete].some((level) => Boolean(level && level !== "none"));

/** "Read, Create" or "No access". */
export function accessSummary(perms?: ModelPermissions): string {
  const allowed = OPERATIONS.filter((op) => perms?.[op] && perms[op] !== "none");
  if (allowed.length === 0) return "No access";
  if (allowed.length === OPERATIONS.length) return "Read and write";
  return allowed.map((op) => op[0].toUpperCase() + op.slice(1)).join(", ");
}

export function countAccess(models: string[], value: ApiPermissions) {
  return {
    total: models.length,
    readable: models.filter((model) => isReadable(value[model])).length,
    writable: models.filter((model) => isWritable(value[model])).length,
  };
}

/** Changes only the named models. Every other model keeps what it has. */
export function patchPermissions(
  value: ApiPermissions,
  models: string[],
  patch: Partial<ModelPermissions>,
): ApiPermissions {
  const next = { ...value };
  for (const model of models) {
    next[model] = { ...EMPTY_MODEL_PERMISSIONS, ...next[model], ...patch };
  }
  return next;
}

/** One entry per model. A `*` entry, when there is one, fills the models without their own. */
export function seedPermissions(models: string[], existing?: ApiPermissions): ApiPermissions {
  const wildcard = existing?.["*"] ? normalizeModelPermissions(existing["*"]) : null;
  const seeded: ApiPermissions = wildcard ? { "*": wildcard } : {};
  for (const model of models) {
    if (model === "*") continue;
    seeded[model] = existing?.[model]
      ? normalizeModelPermissions(existing[model])
      : { ...(wildcard ?? EMPTY_MODEL_PERMISSIONS) };
  }
  return seeded;
}

/** Keeps a `*` ceiling. Rows that only repeat it must not replace it. */
export function permissionsForSave(
  formPermissions: ApiPermissions,
  existing?: ApiPermissions,
): ApiPermissions {
  const normalized = normalizeApiPermissions(formPermissions);
  const ceiling = existing?.["*"] ?? normalized["*"];
  if (!ceiling) return normalized;
  const wildcard = normalizeModelPermissions(ceiling);
  const out: ApiPermissions = { "*": wildcard };
  for (const [model, perms] of Object.entries(normalized)) {
    if (model === "*" || OPERATIONS.every((op) => perms[op] === wildcard[op])) continue;
    out[model] = perms;
  }
  return out;
}

/** `*` stands for every function, now and later. */
export const ALL_FUNCTIONS = "*";

/** Ticks and unticks the functions on screen. Ones hidden by the search stay as they were. */
export function mergeFunctionChoice(
  value: string[],
  visible: string[],
  checked: string[],
): string[] {
  const hidden = value.filter((name) => name !== ALL_FUNCTIONS && !visible.includes(name));
  return [...new Set([...hidden, ...checked])];
}
