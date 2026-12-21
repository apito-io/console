import type { FunctionGraphQLExposure } from "./logicApi";

export type EditorDraft = {
  name: string;
  source: string;
  description: string;
  runtime: "deno" | "wasm";
  graphqlExposure: FunctionGraphQLExposure;
  capabilities: string[];
  restSecret?: string;
  activeRevisionId?: string | null;
  baselineSource: string;
  /** `settingsKey` of what the engine has, to notice unsaved settings. */
  baselineSettings: string;
  isCreate: boolean;
  existsOnServer: boolean;
};

type FunctionSettings = Pick<
  EditorDraft,
  "description" | "runtime" | "graphqlExposure" | "capabilities"
>;

export const settingsKey = (s: FunctionSettings): string =>
  JSON.stringify([s.description, s.runtime, s.graphqlExposure, s.capabilities]);
