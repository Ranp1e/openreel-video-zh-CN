import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

export interface OpenReelPathsConfig {
  installDir: string;
  projectDir: string;
  exportDir: string;
  mcpDir: string;
  tempDir: string;
}

export type OpenReelPathsPatch = Partial<
  Pick<OpenReelPathsConfig, "projectDir" | "exportDir" | "mcpDir" | "tempDir">
>;

const CONFIG_KEYS: readonly (keyof OpenReelPathsConfig)[] = [
  "installDir",
  "projectDir",
  "exportDir",
  "mcpDir",
  "tempDir",
];

/**
 * Location of the shared OpenReel paths manifest (`paths.json`).
 * Electron-free so NSIS (on install), Electron main (before app.whenReady),
 * Aurora host child processes, and the standalone mcp-shim all agree.
 */
export function pathsConfigFilePath(): string {
  const override = process.env.OPENREEL_PATHS_FILE?.trim();
  if (override && override.length > 0) {
    return path.resolve(override);
  }
  if (process.platform === "win32") {
    const appData =
      process.env.APPDATA?.trim() || path.join(os.homedir(), "AppData", "Roaming");
    return path.join(appData, "OpenReel", "paths.json");
  }
  return path.join(os.homedir(), ".openreel", "paths.json");
}

export function getDefaultPathsConfig(installDirOverride?: string): OpenReelPathsConfig {
  const home = os.homedir();
  const installDir = installDirOverride?.trim()
    ? path.resolve(installDirOverride.trim())
    : path.dirname(process.execPath);
  const tempDir =
    process.platform === "win32"
      ? path.join(
          process.env.LOCALAPPDATA?.trim() || os.tmpdir(),
          "OpenReel",
          "Temp",
        )
      : path.join(os.tmpdir(), "openreel-cache");

  return {
    installDir,
    projectDir: path.join(home, "Documents", "OpenReel", "Projects"),
    exportDir: path.join(home, "Documents", "OpenReel", "Exports"),
    mcpDir: path.join(home, ".openreel"),
    tempDir,
  };
}

function decodePathsBuffer(buf: Buffer): string {
  if (buf.length >= 2 && buf[0] === 0xff && buf[1] === 0xfe) {
    return buf.subarray(2).toString("utf16le");
  }
  if (buf.length >= 3 && buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf) {
    return buf.subarray(3).toString("utf8");
  }
  return buf.toString("utf8");
}

function normalizePathValue(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  return path.resolve(trimmed);
}

export function readPathsConfig(): Partial<OpenReelPathsConfig> {
  const file = pathsConfigFilePath();
  if (!existsSync(file)) return {};

  try {
    const rawText = decodePathsBuffer(readFileSync(file)).replace(/^\uFEFF/, "");
    const parsed = JSON.parse(rawText) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }
    const record = parsed as Record<string, unknown>;
    const out: Partial<OpenReelPathsConfig> = {};
    for (const key of CONFIG_KEYS) {
      const normalized = normalizePathValue(record[key]);
      if (normalized) {
        out[key] = normalized;
      }
    }
    return out;
  } catch {
    return {};
  }
}

export function resolveConfiguredPaths(installDirOverride?: string): OpenReelPathsConfig {
  const defaults = getDefaultPathsConfig(installDirOverride);
  const stored = readPathsConfig();
  return {
    installDir: stored.installDir ?? defaults.installDir,
    projectDir: stored.projectDir ?? defaults.projectDir,
    exportDir: stored.exportDir ?? defaults.exportDir,
    mcpDir: stored.mcpDir ?? defaults.mcpDir,
    tempDir: stored.tempDir ?? defaults.tempDir,
  };
}

export function writePathsConfig(config: OpenReelPathsConfig): void {
  const file = pathsConfigFilePath();
  mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
  try {
    writeFileSync(tmp, `${JSON.stringify(config, null, 2)}\n`, "utf8");
    renameSync(tmp, file);
  } catch (error) {
    try {
      rmSync(tmp, { force: true });
    } catch {
      // best-effort temp cleanup
    }
    throw error;
  }
}

export function updatePathsConfig(
  patch: OpenReelPathsPatch,
  installDirOverride?: string,
): OpenReelPathsConfig {
  const current = resolveConfiguredPaths(installDirOverride);
  const next: OpenReelPathsConfig = {
    installDir: current.installDir,
    projectDir: normalizePathValue(patch.projectDir) ?? current.projectDir,
    exportDir: normalizePathValue(patch.exportDir) ?? current.exportDir,
    mcpDir: normalizePathValue(patch.mcpDir) ?? current.mcpDir,
    tempDir: normalizePathValue(patch.tempDir) ?? current.tempDir,
  };
  writePathsConfig(next);
  return next;
}

export function resetPathsConfig(installDirOverride?: string): OpenReelPathsConfig {
  const defaults = getDefaultPathsConfig(installDirOverride);
  const current = resolveConfiguredPaths(installDirOverride);
  const next: OpenReelPathsConfig = {
    installDir: current.installDir,
    projectDir: defaults.projectDir,
    exportDir: defaults.exportDir,
    mcpDir: defaults.mcpDir,
    tempDir: defaults.tempDir,
  };
  writePathsConfig(next);
  return next;
}

function probeFilePath(dir: string): string {
  return path.join(
    dir,
    `.openreel-write-probe-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
  );
}

function ensureWritableDirSync(dir: string): boolean {
  const probe = probeFilePath(dir);
  try {
    mkdirSync(dir, { recursive: true });
    writeFileSync(probe, "");
    try {
      unlinkSync(probe);
    } catch {
      // best-effort cleanup
    }
    return true;
  } catch {
    return false;
  }
}

async function ensureWritableDirAsync(dir: string): Promise<boolean> {
  const probe = probeFilePath(dir);
  try {
    await mkdir(dir, { recursive: true });
    await writeFile(probe, "");
    try {
      await unlink(probe);
    } catch {
      // best-effort cleanup
    }
    return true;
  } catch {
    return false;
  }
}

export function ensureConfiguredTempDir(): string {
  const configured = resolveConfiguredPaths().tempDir;
  if (ensureWritableDirSync(configured)) {
    return configured;
  }
  const fallback = path.join(os.tmpdir(), "openreel-cache");
  if (ensureWritableDirSync(fallback)) {
    return fallback;
  }
  return os.tmpdir();
}

export async function ensureConfiguredTempDirAsync(): Promise<string> {
  const configured = resolveConfiguredPaths().tempDir;
  if (await ensureWritableDirAsync(configured)) {
    return configured;
  }
  const fallback = path.join(os.tmpdir(), "openreel-cache");
  if (await ensureWritableDirAsync(fallback)) {
    return fallback;
  }
  return os.tmpdir();
}
