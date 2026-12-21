import CommandSteps from "../../components/ui/CommandSteps";
import { ConsoleCard } from "../../components/console";
import { INSTALL_CLI_COMMAND } from "../../constants/links";

const STEPS = [
  {
    title: "Install the Apito CLI",
    detail: "Installs the apito command on macOS and Linux.",
    text: INSTALL_CLI_COMMAND,
  },
  {
    title: "Set up Apito MCP",
    detail:
      "Opens this console, approves access, and writes a client config with no token in it.",
    text: "apito mcp connect",
  },
  {
    title: "Paste this prompt",
    detail: "Give this to your agent after MCP is connected.",
    text: "Build me a SaaS financial tracker. Each tenant is a household. Add accounts, transactions, categories, and monthly budgets. Use Apito MCP to create the models and keep each household's data separate.",
  },
];

/** Shown while the account has no project yet. */
export default function ProjectStartGuide() {
  return (
    <ConsoleCard className="console-mt-md" title="Or start from your terminal">
      <CommandSteps steps={STEPS} />
    </ConsoleCard>
  );
}
