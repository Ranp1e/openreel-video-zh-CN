import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import { ensureLocaleLoaded, i18n } from "../../../i18n";
import { useSettingsStore } from "../../../stores/settings-store";
import { SettingsDialog } from "./SettingsDialog";

vi.mock("./GeneralPanel", () => ({
  GeneralPanel: () => <div>General panel content</div>,
}));
vi.mock("./ApiKeysPanel", () => ({
  ApiKeysPanel: () => <div>API keys panel content</div>,
}));
vi.mock("./McpPanel", () => ({
  McpPanel: () => <div>MCP panel content</div>,
}));

describe("SettingsDialog localization", () => {
  beforeEach(async () => {
    useSettingsStore.setState({
      settingsOpen: true,
      settingsTab: "general",
      language: "en",
    });
    await i18n.changeLanguage("en");
  });

  afterEach(async () => {
    cleanup();
    await i18n.changeLanguage("en");
    useSettingsStore.setState({ settingsOpen: false });
  });

  it("rerenders the dialog immediately when the language changes", async () => {
    render(<SettingsDialog />);

    expect(screen.getByText("Settings")).toBeInTheDocument();
    expect(screen.getByText("General")).toBeInTheDocument();
    expect(screen.getByText("API Keys")).toBeInTheDocument();

    await act(async () => {
      await ensureLocaleLoaded("zh-CN");
      await i18n.changeLanguage("zh-CN");
    });

    expect(screen.getByText("设置")).toBeInTheDocument();
    expect(screen.getByText("通用")).toBeInTheDocument();
    expect(screen.getByText("API 密钥")).toBeInTheDocument();
    expect(
      screen.getByText(
        "配置偏好设置，并管理外部服务的 API 密钥。",
      ),
    ).toBeInTheDocument();
  });
});
