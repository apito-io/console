import type { PluginConfig } from "./types";

export type PluginPageNotice = { kind: "inactive" | "blocked" | "declarative"; message: string };

/**
 * Why a plugin's console page cannot render here, or null when it can. Plugins are activated per
 * project: with no project selected, or in a project that has not turned the plugin on, its signed
 * bundle is not loaded, so the page says so instead of reporting a missing component.
 */
export function pluginPageNotice(
  config: Pick<PluginConfig, "activated" | "blockedReason" | "declarative" | "displayName" | "name">,
): PluginPageNotice | null {
  const name = config.displayName || config.name;
  if (config.blockedReason) {
    return { kind: "blocked", message: config.blockedReason };
  }
  if (config.activated === false) {
    return {
      kind: "inactive",
      message: `${name} is not turned on here. Open a project where it is activated, or turn it on in that project's Settings → Plugins.`,
    };
  }
  if (config.declarative) {
    return {
      kind: "declarative",
      message: "This plugin has no signed Console bundle. Open Project Settings → Plugins to configure it.",
    };
  }
  return null;
}
