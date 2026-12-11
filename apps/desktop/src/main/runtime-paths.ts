import { app, BrowserWindow, dialog, shell } from "electron";
import { mkdirSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  getDefaultPathsConfig,
  pathsConfigFilePath,
  resolveConfiguredPaths,
  writePathsConfig,
  type OpenReelPathsConfig,
  type OpenReelPathsPatch,
} from "../shared/paths-config";
import { endpointFilePath } from "../shared/mcp";
import { relocateMcpEndpointFile } from "./mcp/server";
import type { PathsGetResult } from "../shared/ipc-contract";

let startupProjectDir: string | null = null;
let activeUserDataDir: string | null = null;

function defaultInstallDir(): string {
  return app.isPackaged ? path.dirname(app.getPath("exe")) : process.cwd();
}

function ensureDirWithFallback(
  label: string,
  configuredPath: string,
  fallbackPath: string,
  lastResortPath?: string,
): string {
  try {
    mkdirSync(configuredPath, { recursive: true });
    return configuredPath;
  } catch (error) {
    console.warn(
      `[paths] failed to access configured ${label} (${configuredPath}), falling back to ${fallbackPath}:`,
      error,
    );
    try {
      mkdirSync(fallbackPath, { recursive: true });
      return fallbackPath;
    } catch (fallbackError) {
      console.warn(
        `[paths] failed to create fallback ${label} (${fallbackPath}):`,
        fallbackError,
      );
      if (lastResortPath) {
        try {
          mkdirSync(lastResortPath, { recursive: true });
        } catch {
          // ignore
        }
        return lastResortPath;
      }
    }
    return fallbackPath;
  }
}

function applyTempEnv(tempDir: string): void {
  try {
    app.setPath("temp", tempDir);
  } catch (error) {
    console.warn(`[paths] failed to set Electron temp path (${tempDir}):`, error);
  }
  process.env.TMP = tempDir;
  process.env.TEMP = tempDir;
  process.env.TMPDIR = tempDir;
  process.env.OPENREEL_TEMP_DIR = tempDir;
}

/**
 * Applies configured runtime paths synchronously before GPU cache migration,
 * single-instance locking, and Chromium userData initialization.
 */
export function applyConfiguredRuntimePaths(): OpenReelPathsConfig {
  const installOverride = defaultInstallDir();
  const defaults = getDefaultPathsConfig(installOverride);
  const configured = resolveConfiguredPaths(installOverride);

  let projectDir = ensureDirWithFallback("projectDir", configured.projectDir, defaults.projectDir);
  const exportDir = ensureDirWithFallback("exportDir", configured.exportDir, defaults.exportDir);
  const mcpDir = ensureDirWithFallback("mcpDir", configured.mcpDir, defaults.mcpDir);
  const tempDir = ensureDirWithFallback(
    "tempDir",
    configured.tempDir,
    defaults.tempDir,
    os.tmpdir(),
  );

  let userDataDir = path.join(projectDir, ".openreel-appdata");
  try {
    mkdirSync(userDataDir, { recursive: true });
  } catch (error) {
    const fallbackUserData = path.join(defaults.projectDir, ".openreel-appdata");
    console.warn(
      `[paths] failed to create userData dir (${userDataDir}), falling back to ${fallbackUserData}:`,
      error,
    );
    projectDir = defaults.projectDir;
    userDataDir = fallbackUserData;
    try {
      mkdirSync(userDataDir, { recursive: true });
    } catch (fallbackError) {
      console.warn(
        `[paths] failed to create fallback userData dir (${userDataDir}):`,
        fallbackError,
      );
    }
  }

  try {
    app.setPath("userData", userDataDir);
  } catch (error) {
    console.warn(`[paths] failed to set Electron userData path (${userDataDir}):`, error);
  }

  applyTempEnv(tempDir);

  startupProjectDir = projectDir;
  activeUserDataDir = userDataDir;

  return {
    installDir: configured.installDir,
    projectDir,
    exportDir,
    mcpDir,
    tempDir,
  };
}

export function getPathsState(): PathsGetResult {
  const installOverride = defaultInstallDir();
  const defaults = getDefaultPathsConfig(installOverride);
  const config = resolveConfiguredPaths(installOverride);
  const currentUserData = activeUserDataDir ?? app.getPath("userData");
  const initialProject = startupProjectDir ?? config.projectDir;

  return {
    config,
    defaults,
    configFile: pathsConfigFilePath(),
    activeUserDataDir: currentUserData,
    restartRequired: config.projectDir !== initialProject,
  };
}

export function updateRuntimePaths(patch: OpenReelPathsPatch): PathsGetResult {
  const installOverride = defaultInstallDir();
  const current = resolveConfiguredPaths(installOverride);
  const previousEndpointFile = endpointFilePath();

  const next: OpenReelPathsConfig = {
    installDir: current.installDir,
    projectDir: patch.projectDir?.trim() ? path.resolve(patch.projectDir.trim()) : current.projectDir,
    exportDir: patch.exportDir?.trim() ? path.resolve(patch.exportDir.trim()) : current.exportDir,
    mcpDir: patch.mcpDir?.trim() ? path.resolve(patch.mcpDir.trim()) : current.mcpDir,
    tempDir: patch.tempDir?.trim() ? path.resolve(patch.tempDir.trim()) : current.tempDir,
  };

  // Validate and create all target directories before persisting paths.json.
  mkdirSync(next.projectDir, { recursive: true });
  mkdirSync(path.join(next.projectDir, ".openreel-appdata"), { recursive: true });
  mkdirSync(next.exportDir, { recursive: true });
  mkdirSync(next.mcpDir, { recursive: true });
  mkdirSync(next.tempDir, { recursive: true });

  writePathsConfig(next);
  applyTempEnv(next.tempDir);
  relocateMcpEndpointFile(previousEndpointFile);

  return getPathsState();
}

export function resetRuntimePaths(): PathsGetResult {
  const defaults = getDefaultPathsConfig(defaultInstallDir());
  return updateRuntimePaths({
    projectDir: defaults.projectDir,
    exportDir: defaults.exportDir,
    mcpDir: defaults.mcpDir,
    tempDir: defaults.tempDir,
  });
}

export async function browseDirectory(args?: {
  defaultPath?: string;
  title?: string;
}): Promise<string | null> {
  const win = BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0];
  const opts: Electron.OpenDialogOptions = {
    properties: ["openDirectory", "createDirectory"],
    ...(args?.defaultPath?.trim() ? { defaultPath: path.resolve(args.defaultPath.trim()) } : {}),
    ...(args?.title?.trim() ? { title: args.title.trim() } : {}),
  };
  const res = win ? await dialog.showOpenDialog(win, opts) : await dialog.showOpenDialog(opts);
  return res.canceled || res.filePaths.length === 0 ? null : res.filePaths[0];
}

export async function openDirectory(targetPath: string): Promise<void> {
  const resolved = path.resolve(targetPath);
  mkdirSync(resolved, { recursive: true });
  const err = await shell.openPath(resolved);
  if (err) {
    throw new Error(err);
  }
}
