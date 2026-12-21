import type { QueryClient } from "@tanstack/react-query";
import { modelKeys, schemaKeys } from "./queryKeys";

const SCHEMA_QUERY_PREFIXES = [
  schemaKeys.all,
  ["schemaVersioningStatus"],
  ["schemaPreview"],
  ["schemaDiff"],
  ["schemaChangeEvents"],
  ["schemaVersions"],
  ["schemaChangeExecutionRecords"],
] as const;

export const MODEL_DOCUMENT_COUNTS_KEY = ["modelDocumentCounts"] as const;

/** Invalidate all schema versioning / draft overlay queries after a staged mutation. */
export function invalidateSchemaDraft(qc: QueryClient) {
  return Promise.all(
    SCHEMA_QUERY_PREFIXES.map((queryKey) =>
      qc.invalidateQueries({ queryKey: [...queryKey] })
    )
  );
}

/** Invalidate content table rows after an edit. Edits cannot change a document count. */
export function invalidateContentRows(qc: QueryClient) {
  return qc.invalidateQueries({ queryKey: ["GetMultipleData"] });
}

/** Invalidate sidebar document counts. They stay cached until rows are inserted or deleted. */
export function invalidateDocumentCounts(qc: QueryClient) {
  return qc.invalidateQueries({ queryKey: MODEL_DOCUMENT_COUNTS_KEY });
}

/** Invalidate content table rows and sidebar document counts after an insert or delete. */
export function invalidateContentQueries(qc: QueryClient) {
  return Promise.all([invalidateContentRows(qc), invalidateDocumentCounts(qc)]);
}

/** Invalidate model list + optional detail after schema or model mutations. */
export function invalidateModelQueries(
  qc: QueryClient,
  modelName?: string
) {
  const tasks: Promise<unknown>[] = [
    invalidateSchemaDraft(qc),
    qc.invalidateQueries({ queryKey: modelKeys.all }),
    qc.invalidateQueries({ queryKey: ["getOnlyModelsInfo"] }),
    qc.invalidateQueries({ queryKey: ["getModelDetails"] }),
    invalidateDocumentCounts(qc),
  ];
  if (modelName) {
    tasks.push(qc.invalidateQueries({ queryKey: modelKeys.detail(modelName) }));
  }
  return Promise.all(tasks);
}
