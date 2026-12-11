import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

const mockDialog = vi.hoisted(() => ({
  showSaveDialog: vi.fn(),
  showOpenDialog: vi.fn(),
}));

const mockBrowserWindow = vi.hoisted(() => ({
  getFocusedWindow: vi.fn(() => undefined),
  getAllWindows: vi.fn(() => []),
}));

vi.mock("electron", () => ({
  app: {
    getVersion: () => "1.0.0-test",
    isPackaged: false,
    getPath: () => os.tmpdir(),
  },
  BrowserWindow: mockBrowserWindow,
  dialog: mockDialog,
  shell: {
    showItemInFolder: vi.fn(),
  },
  ipcMain: {
    on: vi.fn(),
    removeListener: vi.fn(),
  },
}));

import { updatePathsConfig } from "../src/shared/paths-config";
import { showOpenDialog, showSaveDialog, tempFilePath } from "../src/main/ipc/fs";
import {
  getMcpStatus,
  relocateMcpEndpointFile,
  startMcpServer,
  stopMcpServer,
} from "../src/main/mcp/server";

describe("paths runtime routing (fs & mcp)", () => {
  let tmpRoot: string;
  let prevPathsFile: string | undefined;
  let prevEndpointFile: string | undefined;

  beforeEach(() => {
    tmpRoot = mkdtempSync(path.join(os.tmpdir(), "openreel-runtime-test-"));
    prevPathsFile = process.env.OPENREEL_PATHS_FILE;
    prevEndpointFile = process.env.OPENREEL_MCP_ENDPOINT_FILE;
    process.env.OPENREEL_PATHS_FILE = path.join(tmpRoot, "paths.json");
    delete process.env.OPENREEL_MCP_ENDPOINT_FILE;

    updatePathsConfig({
      projectDir: path.join(tmpRoot, "Projects"),
      exportDir: path.join(tmpRoot, "Exports"),
      mcpDir: path.join(tmpRoot, "MCP-A"),
      tempDir: path.join(tmpRoot, "TempCache"),
    });

    mockDialog.showSaveDialog.mockReset().mockResolvedValue({
      canceled: false,
      filePath: path.join(tmpRoot, "chosen.oreel"),
    });
    mockDialog.showOpenDialog.mockReset().mockResolvedValue({
      canceled: false,
      filePaths: [path.join(tmpRoot, "opened.oreel")],
    });
    mockBrowserWindow.getFocusedWindow.mockReturnValue(undefined);
    mockBrowserWindow.getAllWindows.mockReturnValue([]);
  });

  afterEach(async () => {
    await stopMcpServer();
    if (prevPathsFile === undefined) delete process.env.OPENREEL_PATHS_FILE;
    else process.env.OPENREEL_PATHS_FILE = prevPathsFile;
    if (prevEndpointFile === undefined) delete process.env.OPENREEL_MCP_ENDPOINT_FILE;
    else process.env.OPENREEL_MCP_ENDPOINT_FILE = prevEndpointFile;
    rmSync(tmpRoot, { recursive: true, force: true });
  });

  it("routes save/open/temp dialogs safely even without a focused window", async () => {
    await showSaveDialog({
      defaultPath: "my-movie.oreel",
      filters: [{ name: "OpenReel Project", extensions: ["oreel"] }],
    });
    expect(mockDialog.showSaveDialog).toHaveBeenCalledWith({
      defaultPath: path.join(tmpRoot, "Projects", "my-movie.oreel"),
      filters: [{ name: "OpenReel Project", extensions: ["oreel"] }],
    });
    expect(existsSync(path.join(tmpRoot, "Projects"))).toBe(true);

    await showSaveDialog({
      defaultPath: "final-cut.mp4",
      filters: [{ name: "Video", extensions: ["mp4"] }],
    });
    expect(mockDialog.showSaveDialog).toHaveBeenLastCalledWith({
      defaultPath: path.join(tmpRoot, "Exports", "final-cut.mp4"),
      filters: [{ name: "Video", extensions: ["mp4"] }],
    });
    expect(existsSync(path.join(tmpRoot, "Exports"))).toBe(true);

    await showSaveDialog({
      defaultPath: "",
      filters: [{ name: "Video", extensions: ["mp4"] }],
    });
    expect(mockDialog.showSaveDialog).toHaveBeenLastCalledWith({
      defaultPath: path.join(tmpRoot, "Exports", "untitled"),
      filters: [{ name: "Video", extensions: ["mp4"] }],
    });

    await showOpenDialog({
      filters: [{ name: "OpenReel Project", extensions: ["oreel", "openreel"] }],
    });
    expect(mockDialog.showOpenDialog).toHaveBeenCalledWith({
      defaultPath: path.join(tmpRoot, "Projects"),
      filters: [{ name: "OpenReel Project", extensions: ["oreel", "openreel"] }],
      properties: ["openFile"],
    });

    const tmp = await tempFilePath({ ext: "png" });
    expect(path.dirname(tmp)).toBe(path.join(tmpRoot, "TempCache"));
    expect(existsSync(path.join(tmpRoot, "TempCache"))).toBe(true);
  });

  it("relocates mcp-endpoint.json only when the MCP server is running", async () => {
    const oldEndpoint = path.join(tmpRoot, "MCP-A", "mcp-endpoint.json");
    const newEndpoint = path.join(tmpRoot, "MCP-B", "mcp-endpoint.json");

    // When stopped, relocation deletes stale previousFilePath and does NOT write a new one.
    updatePathsConfig({ mcpDir: path.join(tmpRoot, "MCP-A") });
    rmSync(path.dirname(oldEndpoint), { recursive: true, force: true });
    await startMcpServer();
    await stopMcpServer();
    // Simulate stale file at old location before relocating while stopped:
    const staleDir = path.join(tmpRoot, "MCP-A");
    const staleFile = path.join(staleDir, "mcp-endpoint.json");
    rmSync(staleDir, { recursive: true, force: true });
    const { mkdirSync } = await import("node:fs");
    mkdirSync(staleDir, { recursive: true });
    writeFileSync(staleFile, "{}", "utf8");

    updatePathsConfig({ mcpDir: path.join(tmpRoot, "MCP-B") });
    relocateMcpEndpointFile(staleFile);
    expect(existsSync(staleFile)).toBe(false);
    expect(existsSync(newEndpoint)).toBe(false);

    // When running, relocation deletes old endpoint file and writes new one.
    await startMcpServer();
    expect(existsSync(newEndpoint)).toBe(true);
    const mcpC = path.join(tmpRoot, "MCP-C");
    const endpointC = path.join(mcpC, "mcp-endpoint.json");
    updatePathsConfig({ mcpDir: mcpC });
    relocateMcpEndpointFile(newEndpoint);
    expect(existsSync(newEndpoint)).toBe(false);
    expect(existsSync(endpointC)).toBe(true);
    expect(getMcpStatus().endpointFile).toBe(endpointC);
    const written = JSON.parse(readFileSync(endpointC, "utf8")) as { port: number; token: string };
    expect(written.port).toBe(getMcpStatus().port);
    expect(written.token).toBe(getMcpStatus().token);
  });
});
