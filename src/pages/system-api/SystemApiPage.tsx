import React, { useMemo, useState } from "react";
import { Button, Tabs, Typography } from "antd";
import "../../lib/editorWorkers";
import { GraphiQL } from "graphiql";
import { createGraphiQLFetcher } from "@graphiql/toolkit";
import { explorerPlugin } from "@graphiql/plugin-explorer";
import "graphiql/style.css";
import "@graphiql/plugin-explorer/style.css";
import { ConsoleCard } from "../../components/console";
import "../../components/console/ConsoleShell.css";
import DataTable from "../../components/ui/DataTable";
import { SYSTEM_GRAPHQL_URL, getPublicRestUrl } from "../../constants/api";
import { useProjectSpaceMeta } from "../../contexts/ProjectSpaceMetaContext";

const { Text } = Typography;

interface ApiEndpoint {
  method: string;
  endpoint: string;
  description: string;
}

const ENDPOINTS: ApiEndpoint[] = [
  {
    method: "POST",
    endpoint: "/system/graphql",
    description: "GraphQL endpoint for system operations",
  },
  {
    method: "POST",
    endpoint: "/system/project/list",
    description: "List the projects of the current user",
  },
  { method: "POST", endpoint: "/system/project/create", description: "Create a project" },
  { method: "POST", endpoint: "/system/project/switch", description: "Switch project" },
  { method: "GET", endpoint: "/system/user/profile", description: "Read the current user" },
  { method: "POST", endpoint: "/system/user/profile", description: "Update the current user" },
];

const HEADERS = {
  Accept: "application/json",
  "Content-Type": "application/json",
  "X-Use-Cookies": "true",
};

const DEFAULT_QUERY = `# Welcome to GraphiQL Explorer
# 
# This is an interactive GraphQL IDE for the Apito System API.
# Use the Explorer panel on the left to build queries visually,
# or write queries directly in this editor.
#
# Example queries to get you started:

query GetCurrentUser {
  getCurrentUser {
    email
    first_name
    last_name
    project_limit
    subscription_status
    is_verified
  }
}

query GetUserProjects {
  getUserProjects {
    id
    name
    description
    database_type
    status
    created_at
  }
}`;

const CURL_EXAMPLE = `curl -X POST ${getPublicRestUrl("/system/project/list")} \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \\
  --data '{}'`;

const GRAPHQL_EXAMPLE = `query {
  getCurrentUser {
    email
    first_name
    last_name
    project_limit
  }
}`;

const Explorer: React.FC = () => {
  const fetcher = useMemo(
    () =>
      createGraphiQLFetcher({
        url: SYSTEM_GRAPHQL_URL,
        headers: HEADERS,
        fetch: (url, args) => fetch(url, { ...args, headers: HEADERS, credentials: "include" }),
      }),
    [],
  );
  const explorer = useMemo(() => explorerPlugin(), []);
  return (
    <div className="console-graphiql-shell">
      <GraphiQL
        fetcher={fetcher}
        plugins={[explorer]}
        visiblePlugin={explorer}
        defaultQuery={DEFAULT_QUERY}
        shouldPersistHeaders
      />
    </div>
  );
};

const Reference: React.FC = () => (
  <div className="console-stack">
    <DataTable<ApiEndpoint>
      title="Endpoints"
      rowKey={(row) => `${row.method} ${row.endpoint}`}
      dataSource={ENDPOINTS}
      pagination={false}
      columns={[
        {
          title: "Endpoint",
          key: "endpoint",
          priority: "main",
          render: (_, row) => <Text code>{row.endpoint}</Text>,
        },
        { title: "Method", dataIndex: "method", priority: "secondary", width: 100 },
        { title: "What it does", dataIndex: "description", priority: "secondary" },
      ]}
    />
    <ConsoleCard title="Examples">
      <p className="console-section-title console-section-title--flush">List projects (cURL)</p>
      <pre className="console-code-block console-mb-md">{CURL_EXAMPLE}</pre>
      <p className="console-section-title console-section-title--flush">Current user (GraphQL)</p>
      <pre className="console-code-block">{GRAPHQL_EXAMPLE}</pre>
    </ConsoleCard>
  </div>
);

/** The engine's own API: what it offers, and a place to try it. */
const SystemApiPage: React.FC = () => {
  const [tab, setTab] = useState("reference");
  const actions = useMemo(
    () => (
      <Button href="https://apito.io/docs" target="_blank" rel="noreferrer">
        Documentation
      </Button>
    ),
    [],
  );
  useProjectSpaceMeta({ actions });

  return (
    <div className="console-page">
      <Tabs
        activeKey={tab}
        onChange={setTab}
        items={[
          { key: "reference", label: "Reference", children: <Reference /> },
          { key: "graphiql", label: "GraphQL explorer", children: <Explorer /> },
        ]}
      />
    </div>
  );
};

export default SystemApiPage;
