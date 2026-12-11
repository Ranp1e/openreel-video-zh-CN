import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ensureLocaleLoaded, i18n } from "../../../i18n";
import type { OpenReelPathsGetResult } from "../../../types/global";
import { PathsSection } from "./PathsSection";

function makePathsState(
  overrides: Partial<OpenReelPathsGetResult> = {},
): OpenReelPathsGetResult {
  const defaults = {
    installDir: "C:\\Program Files\\OpenReel",
    projectDir: "C:\\Users\\Demo\\Documents\\OpenReel\\Projects",
    exportDir: "C:\\Users\\Demo\\Documents\\OpenReel\\Exports",
    mcpDir: "C:\\Users\\Demo\\.openreel",
    tempDir: "C:\\Users\\Demo\\AppData\\Local\\OpenReel\\Temp",
  };
  return {
    config: { ...defaults, ...overrides.config },
    defaults,
    configFile: "C:\\Users\\Demo\\AppData\\Roaming\\OpenReel\\paths.json",
    activeUserDataDir:
      "C:\\Users\\Demo\\Documents\\OpenReel\\Projects\\.openreel-appdata",
    restartRequired: false,
    ...overrides,
  };
}

describe("PathsSection", () => {
  beforeEach(async () => {
    await i18n.changeLanguage("en");
  });

  afterEach(async () => {
    cleanup();
    vi.restoreAllMocks();
    Reflect.deleteProperty(window, "openreel");
    await i18n.changeLanguage("en");
  });

  it("renders all 5 directories and the active mcp-endpoint.json path", async () => {
    const initial = makePathsState();
    const get = vi.fn().mockResolvedValue(initial);
    const getStatus = vi.fn().mockResolvedValue({
      running: true,
      url: "http://127.0.0.1:4400/mcp",
      port: 4400,
      token: "token",
      shimPath: "C:\\Program Files\\OpenReel\\resources\\app.asar.unpacked\\dist\\mcp-shim\\index.js",
      endpointFile: "C:\\Users\\Demo\\.openreel\\mcp-endpoint.json",
    });

    Object.defineProperty(window, "openreel", {
      configurable: true,
      value: {
        platform: "desktop",
        paths: {
          get,
          update: vi.fn(),
          browse: vi.fn(),
          open: vi.fn(),
          reset: vi.fn(),
        },
        mcp: {
          getStatus,
        },
        app: {
          relaunch: vi.fn(),
        },
      },
    });

    render(<PathsSection />);

    await waitFor(() =>
      expect(screen.getByText(initial.config.installDir)).toBeInTheDocument(),
    );
    expect(screen.getByText(initial.config.projectDir)).toBeInTheDocument();
    expect(screen.getByText(initial.config.exportDir)).toBeInTheDocument();
    expect(screen.getByText(initial.config.mcpDir)).toBeInTheDocument();
    expect(screen.getByText(initial.config.tempDir)).toBeInTheDocument();
    expect(
      screen.getByText("C:\\Users\\Demo\\.openreel\\mcp-endpoint.json"),
    ).toBeInTheDocument();

    // Read-only install dir has Open Folder only; 4 editable dirs have Change… + Open Folder
    expect(screen.getAllByRole("button", { name: "Change…" })).toHaveLength(4);
    expect(screen.getAllByRole("button", { name: "Open Folder" })).toHaveLength(5);
    for (const btn of screen.getAllByRole("button")) {
      expect(btn.className).toContain("shrink-0");
      expect(btn.className).toContain("whitespace-nowrap");
    }
  });

  it("updates projectDir, shows restart banner, and triggers app.relaunch on Restart Now", async () => {
    const initial = makePathsState();
    const nextProjectDir = "D:\\VideoProjects\\OpenReel";
    const updated = makePathsState({
      config: { ...initial.config, projectDir: nextProjectDir },
      restartRequired: true,
    });

    const browse = vi.fn().mockResolvedValue(nextProjectDir);
    const update = vi.fn().mockResolvedValue(updated);
    const relaunch = vi.fn().mockResolvedValue(undefined);

    Object.defineProperty(window, "openreel", {
      configurable: true,
      value: {
        platform: "desktop",
        paths: {
          get: vi.fn().mockResolvedValue(initial),
          update,
          browse,
          open: vi.fn(),
          reset: vi.fn(),
        },
        mcp: {
          getStatus: vi.fn().mockResolvedValue({
            running: true,
            url: "http://127.0.0.1:4400/mcp",
            port: 4400,
            token: "token",
            shimPath: "",
            endpointFile: "C:\\Users\\Demo\\.openreel\\mcp-endpoint.json",
          }),
        },
        app: {
          relaunch,
        },
      },
    });

    render(<PathsSection />);
    await waitFor(() =>
      expect(screen.getByText(initial.config.projectDir)).toBeInTheDocument(),
    );

    const changeButtons = screen.getAllByRole("button", { name: "Change…" });
    await act(async () => {
      fireEvent.click(changeButtons[0]);
    });

    expect(browse).toHaveBeenCalledWith({
      defaultPath: initial.config.projectDir,
      title: "Select Project Directory",
    });
    expect(update).toHaveBeenCalledWith({ projectDir: nextProjectDir });

    await waitFor(() =>
      expect(
        screen.getByText("Restart required to apply new Project Directory"),
      ).toBeInTheDocument(),
    );

    const restartBtn = screen.getByRole("button", { name: "Restart Now" });
    await act(async () => {
      fireEvent.click(restartBtn);
    });
    expect(relaunch).toHaveBeenCalledTimes(1);
  });

  it("opens folders and resets paths to defaults", async () => {
    const custom = makePathsState({
      config: {
        installDir: "C:\\Program Files\\OpenReel",
        projectDir: "D:\\Custom\\Projects",
        exportDir: "D:\\Custom\\Exports",
        mcpDir: "D:\\Custom\\MCP",
        tempDir: "D:\\Custom\\Temp",
      },
    });
    const resetResult = makePathsState();
    const open = vi.fn().mockResolvedValue(undefined);
    const reset = vi.fn().mockResolvedValue(resetResult);

    Object.defineProperty(window, "openreel", {
      configurable: true,
      value: {
        platform: "desktop",
        paths: {
          get: vi.fn().mockResolvedValue(custom),
          update: vi.fn(),
          browse: vi.fn(),
          open,
          reset,
        },
        mcp: {
          getStatus: vi.fn().mockResolvedValue({
            running: true,
            url: "http://127.0.0.1:4400/mcp",
            port: 4400,
            token: "token",
            shimPath: "",
            endpointFile: "D:\\Custom\\MCP\\mcp-endpoint.json",
          }),
        },
        app: {
          relaunch: vi.fn(),
        },
      },
    });

    render(<PathsSection />);
    await waitFor(() =>
      expect(screen.getByText("D:\\Custom\\Exports")).toBeInTheDocument(),
    );

    const openButtons = screen.getAllByRole("button", { name: "Open Folder" });
    await act(async () => {
      fireEvent.click(openButtons[0]); // Install Dir
    });
    expect(open).toHaveBeenCalledWith("C:\\Program Files\\OpenReel");

    const resetBtn = screen.getByRole("button", { name: "Reset to Defaults" });
    await act(async () => {
      fireEvent.click(resetBtn);
    });
    expect(reset).toHaveBeenCalledTimes(1);
    await waitFor(() =>
      expect(screen.getByText(resetResult.config.exportDir)).toBeInTheDocument(),
    );
  });

  it("renders Chinese translations cleanly in zh-CN locale", async () => {
    await ensureLocaleLoaded("zh-CN");
    await i18n.changeLanguage("zh-CN");

    const initial = makePathsState();
    Object.defineProperty(window, "openreel", {
      configurable: true,
      value: {
        platform: "desktop",
        paths: {
          get: vi.fn().mockResolvedValue(initial),
          update: vi.fn(),
          browse: vi.fn(),
          open: vi.fn(),
          reset: vi.fn(),
        },
        mcp: {
          getStatus: vi.fn().mockResolvedValue({
            running: false,
            url: "",
            port: 0,
            token: "",
            shimPath: "",
            endpointFile: "C:\\Users\\Demo\\.openreel\\mcp-endpoint.json",
          }),
        },
        app: {
          relaunch: vi.fn(),
        },
      },
    });

    render(<PathsSection />);
    await waitFor(() =>
      expect(screen.getByText("安装目录")).toBeInTheDocument(),
    );
    expect(screen.getByText("工程目录")).toBeInTheDocument();
    expect(screen.getByText("导出目录")).toBeInTheDocument();
    expect(screen.getByText("MCP 保存目录")).toBeInTheDocument();
    expect(screen.getByText("临时 / 代理缓存目录")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "重置为默认值" })).toBeInTheDocument();
  });
});
