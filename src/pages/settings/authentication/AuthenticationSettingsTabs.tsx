import React from "react";
import { Badge, Tabs } from "antd";
import GeneralAuthTab from "./GeneralAuthTab";
import OAuthProviderTab, { OAUTH_PROVIDER_META, type OAuthProviderId } from "./OAuthProviderTab";

export type AuthSettingsTabKey = "general" | OAuthProviderId;

const PROVIDERS: OAuthProviderId[] = ["google", "facebook", "github", "x", "linkedin"];

export type AuthenticationSettingsTabsProps = {
  activeKey: AuthSettingsTabKey;
  onChange: (key: AuthSettingsTabKey) => void;
  rolesList: string[];
  rolesLoading: boolean;
  hasSecrets: Record<OAuthProviderId, boolean>;
  /** The ways to sign in that are turned on, as saved. */
  enabled: Record<AuthSettingsTabKey, boolean>;
};

const AuthenticationSettingsTabs: React.FC<AuthenticationSettingsTabsProps> = ({
  activeKey,
  onChange,
  rolesList,
  rolesLoading,
  hasSecrets,
  enabled,
}) => {
  const label = (key: AuthSettingsTabKey, text: string) =>
    enabled[key] ? (
      <span title="On">
        <Badge status="success" text={text} />
      </span>
    ) : (
      text
    );
  return (
    <Tabs
      activeKey={activeKey}
      onChange={(key) => onChange(key as AuthSettingsTabKey)}
      items={[
        {
          key: "general",
          label: label("general", "Password"),
          children: <GeneralAuthTab rolesList={rolesList} rolesLoading={rolesLoading} />,
        },
        ...PROVIDERS.map((provider) => ({
          key: provider,
          label: label(provider, OAUTH_PROVIDER_META[provider].name),
          children: <OAuthProviderTab provider={provider} hasClientSecret={hasSecrets[provider]} />,
        })),
      ]}
    />
  );
};

export default AuthenticationSettingsTabs;
