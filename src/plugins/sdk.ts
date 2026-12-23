import React from "react";
import * as antd from "antd";
import { message } from "antd";
import type { PluginConfig } from "./types";
import pluginRegistry from "./PluginRegistry";
import { pluginFetch } from "./pluginRest";
import { getPublicRestUrl, getRestUrl, SYSTEM_GRAPHQL_URL } from "../constants/api";
import {
  QueryClient,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { pluginUIKit, type PluginUIKit } from "./ui/kit";
import {
  PluginFieldValue,
  PluginRecordFieldItems,
  pluginFieldsForSubmit,
  usePluginRecordFields,
} from "./recordFields";

export const APITO_PLUGIN_SDK_VERSION = "1.2.0";

export type PluginRestClient = {
  get: (path: string, init?: RequestInit) => Promise<unknown>;
  post: (path: string, body?: unknown, init?: RequestInit) => Promise<unknown>;
};

export type ApitoPluginSDK = {
  version: string;
  register: (config: PluginConfig) => void;
  projectId: () => string;
  rest: (pluginId: string) => PluginRestClient;
  url: (path: string) => string;
  publicUrl: (path: string) => string;
  saveProjectEnv: (pluginId: string, env: Record<string, string>) => Promise<void>;
  notify: typeof message;
  /** 1.2: the console's components, so plugin pages look like console pages. */
  ui: PluginUIKit;
  /** 1.2: system GraphQL with the signed-in session and project. Throws the first error. */
  graphql: <T = Record<string, unknown>>(
    query: string,
    variables?: Record<string, unknown>,
  ) => Promise<T>;
  /** 1.2: the console's react-query client and hooks (one cache with the console). */
  queryClient: () => QueryClient | undefined;
  reactQuery: {
    useQuery: typeof useQuery;
    useMutation: typeof useMutation;
    useQueryClient: typeof useQueryClient;
  };
  /** 1.2: plugin record fields of host entities (tenant, subscription, ...). */
  recordFields: {
    usePluginRecordFields: typeof usePluginRecordFields;
    PluginRecordFieldItems: typeof PluginRecordFieldItems;
    PluginFieldValue: typeof PluginFieldValue;
    pluginFieldsForSubmit: typeof pluginFieldsForSubmit;
  };
};

/** Runs a system GraphQL operation with the console session. Throws the first error. */
export async function systemGraphQL<T = Record<string, unknown>>(
  query: string,
  variables?: Record<string, unknown>,
): Promise<T> {
  const projectId = projectIdReader();
  const res = await fetch(SYSTEM_GRAPHQL_URL, {
    method: "POST",
    credentials: "include",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      "X-Use-Cookies": "true",
      ...(projectId ? { "X-Apito-Project-ID": projectId } : {}),
    },
    body: JSON.stringify({ query, variables: variables ?? {} }),
  });
  const body = (await res.json().catch(() => ({}))) as {
    data?: T;
    errors?: Array<{ message?: string }>;
  };
  if (!res.ok || (body.errors && body.errors.length > 0)) {
    throw new Error(body.errors?.[0]?.message || `HTTP ${res.status}`);
  }
  return (body.data ?? {}) as T;
}

let sharedQueryClient: QueryClient | undefined;

/** The console's QueryClient, shared with plugin bundles. */
export function setPluginSDKQueryClient(client: QueryClient) {
  sharedQueryClient = client;
}

async function saveProjectEnv(pluginId: string, env: Record<string, string>) {
  const env_vars = Object.entries(env).map(([key, value]) => ({ key, value }));
  const projectId = projectIdReader();
  const res = await fetch(SYSTEM_GRAPHQL_URL, {
    method: "POST",
    credentials: "include",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      "X-Use-Cookies": "true",
      ...(projectId ? { "X-Apito-Project-ID": projectId } : {}),
    },
    body: JSON.stringify({
      query:
        "mutation($id: String!, $env_vars: [PluginConfigEnvVarsPayload]) { upsertPlugin(id: $id, env_vars: $env_vars, enable: true) { id enable } }",
      variables: { id: pluginId, env_vars },
    }),
  });
  const body = (await res.json().catch(() => ({}))) as {
    errors?: Array<{ message?: string }>;
  };
  if (!res.ok || (body.errors && body.errors.length > 0)) {
    throw new Error(body.errors?.[0]?.message || `HTTP ${res.status}`);
  }
}

let projectIdReader: () => string = () => "";

export function setPluginSDKProjectIdReader(reader: () => string) {
  projectIdReader = reader;
}

export function installPluginSDK() {
  if (typeof window === "undefined") {
    return;
  }
  const sdk: ApitoPluginSDK = {
    version: APITO_PLUGIN_SDK_VERSION,
    register: (config) => pluginRegistry.registerPlugin(config),
    projectId: () => projectIdReader(),
    rest: (pluginId) => ({
      get: (path, init) => pluginFetch(pluginId, path, init),
      post: (path, body, init) =>
        pluginFetch(pluginId, path, {
          ...init,
          method: "POST",
          body: body === undefined ? undefined : JSON.stringify(body),
        }),
    }),
    url: (path) => getRestUrl(path),
    publicUrl: (path) => getPublicRestUrl(path),
    saveProjectEnv,
    notify: message,
    ui: pluginUIKit,
    graphql: systemGraphQL,
    queryClient: () => sharedQueryClient,
    reactQuery: { useQuery, useMutation, useQueryClient },
    recordFields: {
      usePluginRecordFields,
      PluginRecordFieldItems,
      PluginFieldValue,
      pluginFieldsForSubmit,
    },
  };
  window.ApitoPluginSDK = sdk;
  window.PluginRegistry = {
    registerPlugin: (config) => pluginRegistry.registerPlugin(config),
    getPlugin: (name) => pluginRegistry.getPlugin(name),
  };
  // Must be the same React/antd instance the console bundled. CDN copies in
  // open-core/index.html make antd Upload click handlers no-op.
  window.React = React;
  window.antd = antd;
}

declare global {
  interface Window {
    React?: typeof React;
    antd?: unknown;
    ApitoPluginSDK?: ApitoPluginSDK;
    PluginRegistry?: {
      registerPlugin: (config: PluginConfig) => void;
      getPlugin?: (name: string) => unknown;
    };
  }
}
