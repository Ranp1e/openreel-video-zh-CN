import { dialog, shell, BrowserWindow } from "electron";
import { promises as fs } from "node:fs";
import type { FileHandle } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { resolveConfiguredPaths, ensureConfiguredTempDirAsync } from "../../shared/paths-config";

export class FileWriterRegistry {
  private handles = new Map<string, FileHandle>();
  private paths = new Map<string, string>();

  async open(path: string): Promise<string> {
    const id = randomUUID();
    this.handles.set(id, await fs.open(path, "w"));
    this.paths.set(id, path);
    return id;
  }

  async writeChunk(id: string, data: ArrayBuffer | Uint8Array, position: number): Promise<void> {
    const fh = this.handles.get(id);
    if (!fh) throw new Error(`unknown write handle ${id}`);
    const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
    await fh.write(bytes, 0, bytes.byteLength, position);
  }

  async close(id: string): Promise<void> {
    const fh = this.handles.get(id);
    if (!fh) return;
    await fh.close();
    this.handles.delete(id);
    this.paths.delete(id);
  }

  async abort(id: string): Promise<void> {
    const fh = this.handles.get(id);
    const p = this.paths.get(id);
    if (fh) await fh.close();
    this.handles.delete(id);
    this.paths.delete(id);
    if (p) await fs.rm(p, { force: true });
  }
}

export const fileWriters = new FileWriterRegistry();

const PROJECT_EXTENSIONS = new Set([".oreel", ".openreel", ".json"]);

function hasProjectFilter(
  filters: { name: string; extensions: string[] }[],
): boolean {
  return filters.some((filter) =>
    filter.extensions.some((ext) => {
      const normalized = ext.replace(/^\./, "").toLowerCase();
      return normalized === "oreel" || normalized === "openreel";
    }),
  );
}

function isProjectTarget(
  defaultPath: string,
  filters: { name: string; extensions: string[] }[],
): boolean {
  const ext = path.extname(defaultPath).toLowerCase();
  if (PROJECT_EXTENSIONS.has(ext)) return true;
  return hasProjectFilter(filters);
}

export async function showSaveDialog(args: {
  defaultPath: string;
  filters: { name: string; extensions: string[] }[];
}): Promise<string | null> {
  const win = BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0];
  const rawDefault = args.defaultPath?.trim() || "untitled";
  let resolvedDefaultPath = rawDefault;

  if (!path.isAbsolute(rawDefault)) {
    const paths = resolveConfiguredPaths();
    const targetDir = isProjectTarget(rawDefault, args.filters)
      ? paths.projectDir
      : paths.exportDir;
    await fs.mkdir(targetDir, { recursive: true });
    resolvedDefaultPath = path.join(targetDir, path.basename(rawDefault));
  }

  const opts: Electron.SaveDialogOptions = {
    defaultPath: resolvedDefaultPath,
    filters: args.filters,
  };
  const res = win
    ? await dialog.showSaveDialog(win, opts)
    : await dialog.showSaveDialog(opts);
  return res.canceled || !res.filePath ? null : res.filePath;
}

export async function showOpenDialog(args: {
  defaultPath?: string;
  filters: { name: string; extensions: string[] }[];
}): Promise<string | null> {
  const win = BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0];
  let resolvedDefaultPath: string | undefined;
  const trimmedDefault = args.defaultPath?.trim();
  if (trimmedDefault) {
    if (path.isAbsolute(trimmedDefault)) {
      resolvedDefaultPath = trimmedDefault;
    } else {
      const paths = resolveConfiguredPaths();
      const targetDir = hasProjectFilter(args.filters)
        ? paths.projectDir
        : paths.exportDir;
      await fs.mkdir(targetDir, { recursive: true });
      resolvedDefaultPath = path.join(targetDir, path.basename(trimmedDefault));
    }
  } else if (hasProjectFilter(args.filters)) {
    const paths = resolveConfiguredPaths();
    await fs.mkdir(paths.projectDir, { recursive: true });
    resolvedDefaultPath = paths.projectDir;
  }

  const opts: Electron.OpenDialogOptions = {
    filters: args.filters,
    properties: ["openFile"],
    ...(resolvedDefaultPath ? { defaultPath: resolvedDefaultPath } : {}),
  };
  const res = win
    ? await dialog.showOpenDialog(win, opts)
    : await dialog.showOpenDialog(opts);
  return res.canceled || res.filePaths.length === 0 ? null : res.filePaths[0];
}

export async function readTextFile(args: { path: string }): Promise<string> {
  return fs.readFile(args.path, "utf8");
}

export async function readFileBytes(args: { path: string }): Promise<ArrayBuffer> {
  const buf = await fs.readFile(args.path);
  return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;
}

export async function writeTextFile(args: { path: string; data: string }): Promise<void> {
  await fs.writeFile(args.path, args.data, "utf8");
}

export async function revealInFolder(args: { path: string }): Promise<void> {
  shell.showItemInFolder(args.path);
}

export async function tempFilePath(args: { ext: string }): Promise<string> {
  const safeExt = args.ext.replace(/[^a-zA-Z0-9]/g, "") || "bin";
  const tempDir = await ensureConfiguredTempDirAsync();
  return path.join(tempDir, `openreel-mat-${randomUUID()}.${safeExt}`);
}
