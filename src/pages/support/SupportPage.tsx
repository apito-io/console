import React from "react";
import { Alert, Button } from "antd";
import { BookOpen, Bug, Building2, Mail, MessageCircle, type LucideIcon } from "lucide-react";
import { ConsoleCard } from "../../components/console";
import { useCompactShell } from "../../components/mobile/useCompactShell";
import { DISCORD_URL } from "../../constants/links";
import {
  getEnterpriseEmail,
  getSupportEmail,
  isSqliteBuilderProduct,
} from "../../utils/env";
import "../../components/console/ConsoleShell.css";
import "./SupportPage.css";

interface Contact {
  icon: LucideIcon;
  title: string;
  detail: string;
  /** Shown under the text, so it can be copied. */
  address?: string;
  action: string;
  href: string;
}

const SupportPage: React.FC = () => {
  const supportEmail = getSupportEmail();
  const enterpriseEmail = getEnterpriseEmail();
  const sqliteBuilder = isSqliteBuilderProduct();
  const compact = useCompactShell();

  const contacts: Contact[] = [
    {
      icon: Mail,
      title: "Support",
      detail: sqliteBuilder
        ? "Product issues, billing questions, and account help for SQLite Builder. Same inbox as Apito."
        : "Product issues, billing questions, and account help.",
      address: supportEmail,
      action: "Email support",
      href: `mailto:${supportEmail}`,
    },
    {
      icon: Building2,
      title: "Enterprise sales",
      detail: "Dedicated studio, custom limits, and procurement.",
      address: enterpriseEmail,
      action: "Email sales",
      href: `mailto:${enterpriseEmail}`,
    },
    {
      icon: MessageCircle,
      title: "Discord",
      detail: sqliteBuilder
        ? "Release notes and peer help, for SQLite Builder and Apito together."
        : "Release notes and peer help.",
      action: "Join Discord",
      href: DISCORD_URL,
    },
    {
      icon: BookOpen,
      title: "Docs",
      detail: "Guides and reference for the console, CLI, and SDKs.",
      action: "Open docs",
      href: "https://apito.io/docs",
    },
    {
      icon: Bug,
      title: "Report a bug",
      detail: "Opens a public GitHub issue. Email support if it contains private details.",
      action: "Report a bug",
      href: "https://github.com/apito-io/engine/issues/new",
    },
  ];

  return (
    <div className="console-page">
      {sqliteBuilder ? (
        <Alert
          type="info"
          showIcon
          className="console-mb-md"
          title="SQLite Builder is powered by Apito"
          description="SQLite Builder has its own product team. The engine behind this console is Apito, so support, enterprise sales, and Discord are the same people and the same inboxes."
        />
      ) : null}

      <div className="support-layout">
        <ConsoleCard styles={{ body: { padding: 0 } }}>
          <ul className="support-list">
            {contacts.map(({ icon: Icon, ...contact }) => {
              const external = contact.href.startsWith("http");
              return (
                <li key={contact.title} className="support-list__item">
                  <Icon size={18} strokeWidth={1.75} aria-hidden />
                  <div className="support-list__text">
                    <div className="support-list__title">{contact.title}</div>
                    <div>{contact.detail}</div>
                    {contact.address ? (
                      <a href={contact.href}>{contact.address}</a>
                    ) : null}
                  </div>
                  <Button
                    href={contact.href}
                    {...(external ? { target: "_blank", rel: "noopener noreferrer" } : null)}
                  >
                    {contact.action}
                  </Button>
                </li>
              );
            })}
          </ul>
        </ConsoleCard>

        {/* Phones get the "Join Discord" row; the live widget needs the room. */}
        {compact ? null : (
          <ConsoleCard title="Who is on Discord">
            <iframe
              className="support-discord"
              title="Apito Discord"
              src="https://discord.com/widget?id=794883412636467221&theme=light"
              loading="lazy"
              sandbox="allow-popups allow-popups-to-escape-sandbox allow-same-origin allow-scripts"
            />
          </ConsoleCard>
        )}
      </div>
    </div>
  );
};

export default SupportPage;
