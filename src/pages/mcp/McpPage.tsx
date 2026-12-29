import React from "react";
import { Alert, Button, Collapse, Typography } from "antd";
import { useLocation, useNavigate } from "../../router/navigation";
import DeviceApprovalPage from "../sync/DeviceApprovalPage";
import CommandSteps from "../../components/ui/CommandSteps";
import { ConsoleCard } from "../../components/console";
import "../../components/console/ConsoleShell.css";
import "./McpPage.css";

const { Text, Paragraph } = Typography;

const cursorLocalConfig = `{
  "mcpServers": {
    "apito": {
      "command": "apito",
      "args": ["mcp", "serve", "--transport", "http", "--account", "local"]
    }
  }
}`;

const remoteURLConfig = `{
  "mcpServers": {
    "apito-cloud": { "type": "http", "url": "https://api.apito.io/mcp" },
    "apito-local": { "type": "http", "url": "http://localhost:4055/mcp" },
    "apito-enterprise": { "type": "http", "url": "https://enterprise.example.com/mcp" }
  }
}`;

const exampleQueries = [
  "List models in my Apito project",
  "Create a model named blog_post",
  "Add a text field to model blog_post",
  "Get schema versioning status",
  "Summarize the schema draft for review before I publish in Console",
  "Upsert a row in model task after schema is published",
];

const McpDocsPage: React.FC = () => {
  const navigate = useNavigate();

  const steps = [
    {
      title: "Add Apito as an HTTP MCP server",
      detail: (
        <>
          Paste only the URL into Cursor or Claude. Do not paste an <Text code>apt_</Text> token
          or a project <Text code>ak_</Text> key. Local Studio uses{" "}
          <Text code>http://localhost:4055/mcp</Text>.
        </>
      ),
      text: "https://api.apito.io/mcp",
    },
    {
      title: "Approve access",
      detail:
        "The first request opens this page. Choose the projects, then click Give MCP access. The client stores the credential.",
    },
    {
      title: "Ask for something",
      detail: "A good first prompt:",
      text: exampleQueries[0],
    },
  ];

  return (
    <div className="console-page mcp-page">
      <ConsoleCard
        title="Connect an assistant"
        extra={
          <Button
            href="https://apito.io/docs/platform/mcp/"
            target="_blank"
            rel="noopener noreferrer"
          >
            MCP docs
          </Button>
        }
      >
        <CommandSteps steps={steps} />
      </ConsoleCard>

      <Alert
        type="info"
        showIcon
        title="Assistants start read-only"
        description={
          <>
            A connection approved with <Text strong>MCP assistant</Text> (the default) sees only
            the read tools. To let an assistant change schema and data, reconnect it and pick{" "}
            <Text strong>MCP advanced</Text> on the approval screen. Schema changes stay in a
            draft until you publish them here.
          </>
        }
        action={<Button onClick={() => navigate("/access-token")}>MCP tokens</Button>}
      />

      <Collapse
        items={[
          {
            key: "examples",
            label: "More example prompts",
            children: (
              <ul className="mcp-page__list">
                {exampleQueries.slice(1).map((q) => (
                  <li key={q}>{q}</li>
                ))}
              </ul>
            ),
          },
          {
            key: "remote",
            label: "Config file for several servers",
            children: <pre className="console-code-block">{remoteURLConfig}</pre>,
          },
          {
            key: "local",
            label: "Older stdio bridge",
            children: (
              <>
                <Paragraph type="secondary">
                  <Text code>apito mcp serve --transport http</Text> bridges a stdio client to the
                  same URL. It does not embed a token.{" "}
                  <Text code>APITO_MCP_RUNTIME=node</Text> is the retired Node runtime, and the npm{" "}
                  <Text code>apito-mcp</Text> package is deprecated and does not serve tools.
                </Paragraph>
                <pre className="console-code-block">{cursorLocalConfig}</pre>
              </>
            ),
          },
        ]}
      />
    </div>
  );
};

const McpPage: React.FC = () => {
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const deviceCode = params.get("device_code")?.trim() ?? "";
  const requestId = params.get("request_id")?.trim() ?? "";
  if (deviceCode || requestId) {
    return <DeviceApprovalPage audience="mcp" />;
  }
  return <McpDocsPage />;
};

export default McpPage;
