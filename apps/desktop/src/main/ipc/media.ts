import path from "node:path";
import { randomUUID } from "node:crypto";
import { ensureConfiguredTempDir } from "../../shared/paths-config";
import {
  MediaJob,
  buildProxyArgs,
  buildTranscodeArgs,
  buildExtractAudioArgs,
  type ProxyPreset,
  type TranscodeContainer,
} from "../sidecar/media-job";
import { probeAudioStreams as probe, type AudioStreamInfo } from "../sidecar/probe-streams";

function tmpPath(ext: string): string {
  const tempDir = ensureConfiguredTempDir();
  return path.join(tempDir, `openreel-${randomUUID()}.${ext}`);
}

export async function generateProxy(args: {
  srcPath: string;
  preset: ProxyPreset;
}): Promise<{ outPath: string }> {
  const outPath = tmpPath("mp4");
  await new MediaJob(buildProxyArgs(args.srcPath, outPath, args.preset)).run();
  return { outPath };
}

export async function transcode(args: {
  srcPath: string;
  container: TranscodeContainer;
  videoBitrateKbps: number;
  audioBitrateKbps: number;
}): Promise<{ outPath: string }> {
  const outPath = tmpPath(args.container);
  await new MediaJob(
    buildTranscodeArgs(args.srcPath, outPath, {
      container: args.container,
      videoBitrateKbps: args.videoBitrateKbps,
      audioBitrateKbps: args.audioBitrateKbps,
    }),
  ).run();
  return { outPath };
}

export async function extractAudioWav(args: {
  srcPath: string;
  streamIndex?: number;
}): Promise<{ outPath: string }> {
  const outPath = tmpPath("wav");
  await new MediaJob(buildExtractAudioArgs(args.srcPath, outPath, args.streamIndex)).run();
  return { outPath };
}

export async function probeAudioStreams(args: {
  srcPath: string;
}): Promise<{ streams: AudioStreamInfo[] }> {
  return { streams: await probe(args.srcPath) };
}
