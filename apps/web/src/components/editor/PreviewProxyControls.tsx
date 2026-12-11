import React, { useState } from "react";
import type { MediaItem } from "@openreel/core";
import type { PreviewProxyPreset } from "../../services/preview-proxy-cache";
import { previewProxyCache, usePreviewProxyStore } from "../../stores/preview-proxy-store";
import { useTranslation } from "react-i18next";
import { t as i18nT } from "../../i18n";

const labels = { low: "Up to 540p · Faster", medium: "Up to 720p · Balanced", high: "Up to 1080p · Clearer" };
export const PreviewProxyBadge: React.FC<{ mediaId: string }> = ({ mediaId }) => {
  const { t } = useTranslation();
  const entry = usePreviewProxyStore((state) => state.entries[mediaId]);
  if (!entry) return null;
  const label =
    entry.status === "ready"
      ? entry.enabled
        ? t("Proxy preview")
        : t("Original preview")
      : entry.status === "encoding"
        ? t("Proxy {{percent}}%", { percent: Math.round(entry.progress * 100) })
        : entry.status === "queued"
          ? t("Proxy queued")
          : t("Original preview");
  return <span className="absolute z-10 left-1 top-1 max-w-[calc(100%-8px)] truncate rounded bg-black/75 px-1.5 py-0.5 text-[9px] text-white pointer-events-none">{label}</span>;
};

export const PreviewProxyControls: React.FC<{ item: MediaItem }> = ({ item }) => {
  const { t } = useTranslation();
  const entry = usePreviewProxyStore((state) => state.entries[item.id]);
  const [preset, setPreset] = useState<PreviewProxyPreset>(entry?.preset ?? "medium");
  const busy = entry?.status === "queued" || entry?.status === "encoding";
  const heavy = item.metadata.width >= 3840 || item.metadata.height >= 2160 || item.metadata.duration >= 600 || item.metadata.fileSize >= 500 * 1024 * 1024;
  if (item.type !== "video" || item.isPlaceholder || item.isPending) return null;
  return (
    <section aria-label={i18nT("Preview performance for {{value1}}", { value1: item.name })} className="min-w-0 rounded-lg border border-border bg-bg-2 p-3 space-y-2">
      <div className="text-xs font-semibold text-fg-2">{t("Smoother preview ")}{heavy && <span className="font-normal text-accent">{t("· Recommended")}</span>}</div>
      <p className="text-[11px] text-fg-muted leading-relaxed">{t("Create a smaller copy for editing. Exports always use your original video. Cached in this tab, up to 256 MB.")}</p>
      <label className="block text-[11px] text-fg-muted">{t("Preview quality ")}<select aria-label={t("Proxy quality")} value={preset} onChange={(event) => setPreset(event.target.value as PreviewProxyPreset)} disabled={busy} className="mt-1 min-h-[40px] w-full min-w-0 rounded border border-border bg-bg px-2 text-xs text-fg-2">
          {Object.entries(labels).map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}
        </select>
      </label>
      {entry?.status === "ready" && entry.width && entry.height && <p className="text-[11px] text-fg-muted">{t("Proxy ready · ")}{entry.width} × {entry.height} · {((entry.blob?.size ?? 0) / 1024 / 1024).toFixed(1)} MB</p>}
      {busy ? <>
        <div role="status" className="text-[11px] text-fg-muted">{entry.status === "queued" ? t("Queued — one video at a time") : t("Creating proxy · {{percent}}%", { percent: Math.round(entry.progress * 100) })}</div>
        <progress aria-label={i18nT("Proxy progress for {{value1}}", { value1: item.name })} value={entry.progress} max={1} className="w-full h-1.5 accent-[var(--accent)]" />
        <button type="button" className="min-h-[40px] w-full rounded border border-border text-xs text-fg-2" onClick={() => previewProxyCache.remove(item.id)}>{t("Cancel proxy")}</button>
      </> : <>
        {entry?.status === "ready" && <div className="flex gap-1" role="group" aria-label={t("Preview source")}>
          <button type="button" aria-pressed={!entry.enabled} onClick={() => previewProxyCache.setEnabled(item.id, false)} className={`min-h-[40px] flex-1 rounded border text-xs ${!entry.enabled ? "border-accent text-accent" : "border-border text-fg-muted"}`}>{t("Original")}</button>
          <button type="button" aria-pressed={entry.enabled} onClick={() => previewProxyCache.setEnabled(item.id, true)} className={`min-h-[40px] flex-1 rounded border text-xs ${entry.enabled ? "border-accent text-accent" : "border-border text-fg-muted"}`}>{t("Proxy")}</button>
        </div>}
        {entry?.error && <p role="status" className="text-[11px] text-status-warning break-words">{t(entry.error)}</p>}
        <button type="button" onClick={() => previewProxyCache.request(item, preset)} className="min-h-[40px] w-full rounded border border-accent/40 bg-accent-soft text-xs text-accent">{entry?.status === "ready" ? t("Recreate proxy") : t("Create preview proxy")}</button>
        {entry?.status === "ready" && <button type="button" onClick={() => previewProxyCache.remove(item.id)} className="min-h-[40px] w-full text-[11px] text-fg-muted">{t("Remove cached proxy")}</button>}
      </>}
    </section>
  );
};
