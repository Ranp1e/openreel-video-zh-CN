import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  ensureConfiguredTempDir,
  ensureConfiguredTempDirAsync,
  getDefaultPathsConfig,
  pathsConfigFilePath,
  readPathsConfig,
  resetPathsConfig,
  resolveConfiguredPaths,
  updatePathsConfig,
  writePathsConfig,
} from "../src/shared/paths-config";
import { endpointFilePath } from "../src/shared/mcp";

describe("paths-config", () => {
  let tmpRoot: string;
  let prevPathsFile: string | undefined;
  let prevEndpointFile: string | undefined;

  beforeEach(() => {
    tmpRoot = mkdtempSync(path.join(os.tmpdir(), "openreel-paths-test-"));
    prevPathsFile = process.env.OPENREEL_PATHS_FILE;
    prevEndpointFile = process.env.OPENREEL_MCP_ENDPOINT_FILE;
    process.env.OPENREEL_PATHS_FILE = path.join(tmpRoot, "OpenReel", "paths.json");
    delete process.env.OPENREEL_MCP_ENDPOINT_FILE;
  });

  afterEach(() => {
    if (prevPathsFile === undefined) delete process.env.OPENREEL_PATHS_FILE;
    else process.env.OPENREEL_PATHS_FILE = prevPathsFile;
    if (prevEndpointFile === undefined) delete process.env.OPENREEL_MCP_ENDPOINT_FILE;
    else process.env.OPENREEL_MCP_ENDPOINT_FILE = prevEndpointFile;
    rmSync(tmpRoot, { recursive: true, force: true });
  });

  it("does not import electron in shared/paths-config.ts", () => {
    const src = readFileSync(
      path.resolve(__dirname, "../src/shared/paths-config.ts"),
      "utf8",
    );
    expect(src).not.toMatch(/from\s+["']electron["']/);
    expect(src).not.toMatch(/require\(["']electron["']\)/);
  });

  it("uses ~/.openreel as default mcpDir and honors OPENREEL_PATHS_FILE", () => {
    const defaults = getDefaultPathsConfig();
    expect(defaults.mcpDir).toBe(path.join(os.homedir(), ".openreel"));
    expect(pathsConfigFilePath()).toBe(path.resolve(process.env.OPENREEL_PATHS_FILE!));
    expect(endpointFilePath()).toBe(
      path.join(os.homedir(), ".openreel", "mcp-endpoint.json"),
    );
  });

  it("falls back to defaults when paths.json is missing or corrupt", () => {
    const defaults = getDefaultPathsConfig("D:\\Apps\\OpenReel");
    expect(resolveConfiguredPaths("D:\\Apps\\OpenReel")).toEqual(defaults);

    const file = pathsConfigFilePath();
    writePathsConfig(defaults);
    writeFileSync(file, "{not-valid-json", "utf8");
    expect(readPathsConfig()).toEqual({});
    expect(resolveConfiguredPaths("D:\\Apps\\OpenReel")).toEqual(defaults);
  });

  it("reads UTF-16LE BOM files written by NSIS including Chinese Unicode paths", () => {
    const file = pathsConfigFilePath();
    writePathsConfig(getDefaultPathsConfig());
    const payload = {
      installDir: path.join(tmpRoot, "程序安装"),
      projectDir: path.join(tmpRoot, "视频工程", "项目"),
      exportDir: path.join(tmpRoot, "导出视频"),
      mcpDir: path.join(tmpRoot, "MCP配置"),
      tempDir: path.join(tmpRoot, "临时缓存"),
    };
    const jsonText = JSON.stringify(payload, null, 2);
    const bom = Buffer.from([0xff, 0xfe]);
    const utf16 = Buffer.from(jsonText, "utf16le");
    writeFileSync(file, Buffer.concat([bom, utf16]));

    const resolved = resolveConfiguredPaths();
    expect(resolved).toEqual(payload);
    expect(endpointFilePath()).toBe(path.join(payload.mcpDir, "mcp-endpoint.json"));
  });

  it("reads UTF-8 with BOM and writes atomic UTF-8 without leftover temp files", () => {
    const file = pathsConfigFilePath();
    writePathsConfig(getDefaultPathsConfig());
    const payload = {
      installDir: path.join(tmpRoot, "install"),
      projectDir: path.join(tmpRoot, "projects"),
      exportDir: path.join(tmpRoot, "exports"),
      mcpDir: path.join(tmpRoot, "mcp"),
      tempDir: path.join(tmpRoot, "temp"),
    };
    const utf8Bom = Buffer.from([0xef, 0xbb, 0xbf]);
    writeFileSync(
      file,
      Buffer.concat([utf8Bom, Buffer.from(JSON.stringify(payload), "utf8")]),
    );
    expect(resolveConfiguredPaths()).toEqual(payload);

    const updated = updatePathsConfig({
      exportDir: path.join(tmpRoot, "exports-v2"),
      mcpDir: path.join(tmpRoot, "mcp-v2"),
    });
    expect(updated.installDir).toBe(payload.installDir);
    expect(updated.exportDir).toBe(path.join(tmpRoot, "exports-v2"));
    expect(endpointFilePath()).toBe(
      path.join(tmpRoot, "mcp-v2", "mcp-endpoint.json"),
    );

    const filesInDir = readdirSync(path.dirname(file));
    expect(filesInDir.filter((name) => name.endsWith(".tmp"))).toEqual([]);

    const reset = resetPathsConfig(payload.installDir);
    expect(reset.installDir).toBe(payload.installDir);
    expect(reset.mcpDir).toBe(path.join(os.homedir(), ".openreel"));
    expect(existsSync(file)).toBe(true);
  });

  it("prioritizes OPENREEL_MCP_ENDPOINT_FILE over configured mcpDir", () => {
    updatePathsConfig({ mcpDir: path.join(tmpRoot, "custom-mcp") });
    const override = path.join(tmpRoot, "explicit-endpoint.json");
    process.env.OPENREEL_MCP_ENDPOINT_FILE = override;
    expect(endpointFilePath()).toBe(override);
  });

  it("ensures configured tempDir or falls back safely if configured tempDir is a file", async () => {
    const validTemp = path.join(tmpRoot, "writable-temp");
    updatePathsConfig({ tempDir: validTemp });
    expect(ensureConfiguredTempDir()).toBe(validTemp);
    expect(existsSync(validTemp)).toBe(true);
    expect(await ensureConfiguredTempDirAsync()).toBe(validTemp);
    expect(
      readdirSync(validTemp).filter((name) => name.startsWith(".openreel-write-probe-")),
    ).toEqual([]);

    const blockingFile = path.join(tmpRoot, "not-a-dir");
    writeFileSync(blockingFile, "x", "utf8");
    updatePathsConfig({ tempDir: path.join(blockingFile, "nested") });
    const fallbackSync = ensureConfiguredTempDir();
    const fallbackAsync = await ensureConfiguredTempDirAsync();
    expect(fallbackSync.startsWith(os.tmpdir())).toBe(true);
    expect(fallbackAsync.startsWith(os.tmpdir())).toBe(true);
  });
});
