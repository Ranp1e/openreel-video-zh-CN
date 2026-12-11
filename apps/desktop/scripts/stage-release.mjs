#!/usr/bin/env node
import { createHash } from "node:crypto";
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
} from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const EXPECTED_FFMPEG_SHA256 =
  "04e1307997530f9cf2fe35cba2ca7e8875ca91da02f89d6c7243df819c94ad00";

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const DESKTOP_DIR = path.resolve(SCRIPT_DIR, "..");
const CANDIDATE_BUILD_DIRS = [
  path.join(DESKTOP_DIR, "release"),
  path.join(DESKTOP_DIR, "release-build"),
];
const TARGET_RELEASE_DIR = path.resolve(DESKTOP_DIR, "..", "..", "..", "release");
const SOURCE_FFMPEG_PATH = path.join(
  DESKTOP_DIR,
  "resources",
  "bin",
  "win32-x64",
  "ffmpeg.exe",
);

function sha256File(filePath) {
  const hash = createHash("sha256");
  hash.update(readFileSync(filePath));
  return hash.digest("hex");
}

function findInstallerExe(releaseDir) {
  if (!existsSync(releaseDir)) {
    return null;
  }
  const candidates = readdirSync(releaseDir).filter((name) => {
    if (!name.toLowerCase().endsWith(".exe")) return false;
    if (name.toLowerCase().includes("uninstaller")) return false;
    return /^OpenReel-.*\.exe$/i.test(name);
  });
  if (candidates.length === 0) {
    return null;
  }
  candidates.sort((a, b) => {
    const mtimeA = statSync(path.join(releaseDir, a)).mtimeMs;
    const mtimeB = statSync(path.join(releaseDir, b)).mtimeMs;
    return mtimeB - mtimeA;
  });
  return path.join(releaseDir, candidates[0]);
}

function resolveBuildArtifacts() {
  const sourceFlagIdx = process.argv.indexOf("--source");
  if (sourceFlagIdx !== -1 && process.argv[sourceFlagIdx + 1]) {
    const explicitDir = path.resolve(DESKTOP_DIR, process.argv[sourceFlagIdx + 1]);
    const installerSrc = findInstallerExe(explicitDir);
    const winUnpackedSrc = path.join(explicitDir, "win-unpacked");
    if (!installerSrc || !existsSync(winUnpackedSrc)) {
      throw new Error(`Missing installer .exe or win-unpacked in ${explicitDir}`);
    }
    return { installerSrc, winUnpackedSrc };
  }

  const found = [];
  for (const dir of CANDIDATE_BUILD_DIRS) {
    const installerSrc = findInstallerExe(dir);
    const winUnpackedSrc = path.join(dir, "win-unpacked");
    if (installerSrc && existsSync(winUnpackedSrc)) {
      found.push({
        installerSrc,
        winUnpackedSrc,
        mtimeMs: statSync(installerSrc).mtimeMs,
      });
    }
  }
  if (found.length === 0) {
    throw new Error(
      `No complete build (installer .exe + win-unpacked) found in ${CANDIDATE_BUILD_DIRS.join(" or ")}`,
    );
  }
  found.sort((a, b) => b.mtimeMs - a.mtimeMs);
  return found[0];
}

function cleanDirectory(targetDir) {
  mkdirSync(targetDir, { recursive: true });
  for (const entry of readdirSync(targetDir)) {
    const entryPath = path.join(targetDir, entry);
    try {
      rmSync(entryPath, { recursive: true, force: true, maxRetries: 3, retryDelay: 200 });
    } catch (error) {
      const code = error && typeof error === "object" && "code" in error ? error.code : "";
      throw new Error(
        `Failed to remove old release entry "${entryPath}" (${code || error}). Ensure OpenReel.exe is closed.`,
      );
    }
  }
}

function main() {
  if (!existsSync(SOURCE_FFMPEG_PATH)) {
    throw new Error(`Bundled source ffmpeg.exe not found: ${SOURCE_FFMPEG_PATH}`);
  }
  const sourceSha = sha256File(SOURCE_FFMPEG_PATH);
  if (sourceSha !== EXPECTED_FFMPEG_SHA256) {
    throw new Error(
      `Source ffmpeg.exe SHA256 mismatch: expected ${EXPECTED_FFMPEG_SHA256}, got ${sourceSha}`,
    );
  }

  const { installerSrc, winUnpackedSrc } = resolveBuildArtifacts();

  console.log(`[stage-release] Cleaning ${TARGET_RELEASE_DIR}...`);
  cleanDirectory(TARGET_RELEASE_DIR);

  const installerDest = path.join(TARGET_RELEASE_DIR, path.basename(installerSrc));
  const portableDest = path.join(TARGET_RELEASE_DIR, "portable");

  console.log(`[stage-release] Copying installer -> ${installerDest}`);
  cpSync(installerSrc, installerDest);

  console.log(`[stage-release] Copying portable app -> ${portableDest}`);
  cpSync(winUnpackedSrc, portableDest, { recursive: true });

  const portableFfmpeg = path.join(
    portableDest,
    "resources",
    "bin",
    "win32-x64",
    "ffmpeg.exe",
  );
  if (!existsSync(portableFfmpeg)) {
    throw new Error(`Staged portable ffmpeg.exe not found: ${portableFfmpeg}`);
  }
  const portableSha = sha256File(portableFfmpeg);
  if (portableSha !== EXPECTED_FFMPEG_SHA256) {
    throw new Error(
      `Portable ffmpeg.exe SHA256 mismatch: expected ${EXPECTED_FFMPEG_SHA256}, got ${portableSha}`,
    );
  }

  const installerStat = statSync(installerDest);
  const ffmpegStat = statSync(portableFfmpeg);
  console.log("[stage-release] Staging complete:");
  console.log(`  Installer: ${installerDest} (${installerStat.size} bytes)`);
  console.log(`  Portable:  ${portableDest}`);
  console.log(`  FFmpeg:    ${portableFfmpeg} (${ffmpegStat.size} bytes)`);
  console.log(`  SHA256:    ${portableSha}`);
}

main();
