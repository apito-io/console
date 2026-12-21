import { Button } from "antd";
import CommandSteps from "../../components/ui/CommandSteps";
import { ConsoleCard } from "../../components/console";
import { CLI_DOCS_URL, INSTALL_CLI_COMMAND } from "../../constants/links";
import { useLocation } from "../../router/navigation";
import DeviceApprovalPage from "./DeviceApprovalPage";

const STEPS = [
  { title: "Install the CLI", detail: "For macOS and Linux.", text: INSTALL_CLI_COMMAND },
  {
    title: "Sign in",
    detail:
      "Choose this server, then open the link the command prints. It brings you back here to approve the login.",
    text: "apito login",
  },
  {
    title: "Sync",
    detail:
      "Copies schema, functions or content between two accounts. Schema changes arrive as drafts, which you publish from the console.",
    text: "apito sync",
  },
];

/** `apito login` opens this page with a device code. From the menu there is none. */
const CliConnectPage = () => {
  const hasCode = new URLSearchParams(useLocation().search).get("device_code")?.trim();
  if (hasCode) return <DeviceApprovalPage audience="cli" />;
  return (
    <div className="console-page">
      <ConsoleCard
        title="Get started"
        extra={
          <Button href={CLI_DOCS_URL} target="_blank" rel="noopener noreferrer">
            CLI docs
          </Button>
        }
      >
        <CommandSteps steps={STEPS} />
      </ConsoleCard>
    </div>
  );
};

export default CliConnectPage;
