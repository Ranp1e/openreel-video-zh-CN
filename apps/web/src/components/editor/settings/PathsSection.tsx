import React, { useCallback, useEffect, useState } from "react";
import { AlertTriangle, FolderOpen, RefreshCw, RotateCcw } from "@/icons/lucide-compat";
import { ToolcraftButton as Button } from "@openreel/ui";
import { ToolcraftText as Text } from "@openreel/ui";
import { useTranslation } from "react-i18next";
import { t as i18nT } from "../../../i18n";
import { toast } from "../../../stores/notification-store";
import type {
  OpenReelPathsGetResult,
  OpenReelPathsPatch,
} from "../../../types/global";

type EditablePathKey = keyof OpenReelPathsPatch;

function joinEndpointFallback(mcpDir: string): string {
  const trimmed = mcpDir.replace(/[\\/]+$/, "");
  const sep = trimmed.includes("\\") ? "\\" : "/";
  return `${trimmed}${sep}mcp-endpoint.json`;
}

export const PathsSection: React.FC = () => {
  const { t } = useTranslation();
  const [pathsState, setPathsState] = useState<OpenReelPathsGetResult | null>(null);
  const [mcpEndpointFile, setMcpEndpointFile] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const isDesktop =
    typeof window !== "undefined" && window.openreel?.platform === "desktop";

  const refresh = useCallback(async () => {
    const pathsApi = window.openreel?.paths;
    if (!pathsApi) {
      setLoading(false);
      return;
    }
    try {
      const next = await pathsApi.get();
      setPathsState(next);
      if (window.openreel?.mcp?.getStatus) {
        try {
          const mcpStatus = await window.openreel.mcp.getStatus();
          setMcpEndpointFile(
            mcpStatus.endpointFile || joinEndpointFallback(next.config.mcpDir),
          );
        } catch {
          setMcpEndpointFile(joinEndpointFallback(next.config.mcpDir));
        }
      } else {
        setMcpEndpointFile(joinEndpointFallback(next.config.mcpDir));
      }
    } catch (error) {
      toast.error(
        i18nT("Failed to load storage paths"),
        error instanceof Error ? error.message : i18nT("Unknown error"),
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const syncAfterMutation = useCallback(async (next: OpenReelPathsGetResult) => {
    setPathsState(next);
    if (window.openreel?.mcp?.getStatus) {
      try {
        const mcpStatus = await window.openreel.mcp.getStatus();
        setMcpEndpointFile(
          mcpStatus.endpointFile || joinEndpointFallback(next.config.mcpDir),
        );
      } catch {
        setMcpEndpointFile(joinEndpointFallback(next.config.mcpDir));
      }
    } else {
      setMcpEndpointFile(joinEndpointFallback(next.config.mcpDir));
    }
  }, []);

  const handleOpen = useCallback(async (targetPath: string, key: string) => {
    const pathsApi = window.openreel?.paths;
    if (!pathsApi) return;
    setBusyKey(`open:${key}`);
    try {
      await pathsApi.open(targetPath);
    } catch (error) {
      toast.error(
        i18nT("Failed to open folder"),
        error instanceof Error ? error.message : i18nT("Unknown error"),
      );
    } finally {
      setBusyKey(null);
    }
  }, []);

  const handleChange = useCallback(
    async (key: EditablePathKey, currentPath: string, browseTitle: string) => {
      const pathsApi = window.openreel?.paths;
      if (!pathsApi) return;
      setBusyKey(`change:${key}`);
      try {
        const selected = await pathsApi.browse({
          defaultPath: currentPath,
          title: browseTitle,
        });
        if (!selected || selected === currentPath) {
          return;
        }
        const next = await pathsApi.update({ [key]: selected });
        await syncAfterMutation(next);
        toast.success(i18nT("Storage path updated"));
      } catch (error) {
        toast.error(
          i18nT("Failed to update storage path"),
          error instanceof Error ? error.message : i18nT("Unknown error"),
        );
      } finally {
        setBusyKey(null);
      }
    },
    [syncAfterMutation],
  );

  const handleReset = useCallback(async () => {
    const pathsApi = window.openreel?.paths;
    if (!pathsApi) return;
    setBusyKey("reset");
    try {
      const next = await pathsApi.reset();
      await syncAfterMutation(next);
      toast.success(i18nT("Restored default storage paths"));
    } catch (error) {
      toast.error(
        i18nT("Failed to reset storage paths"),
        error instanceof Error ? error.message : i18nT("Unknown error"),
      );
    } finally {
      setBusyKey(null);
    }
  }, [syncAfterMutation]);

  const handleRelaunch = useCallback(async () => {
    const appApi = window.openreel?.app;
    if (!appApi) return;
    setBusyKey("relaunch");
    try {
      await appApi.relaunch();
    } catch (error) {
      toast.error(
        i18nT("Failed to restart application"),
        error instanceof Error ? error.message : i18nT("Unknown error"),
      );
      setBusyKey(null);
    }
  }, []);

  if (!isDesktop || !window.openreel?.paths) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <FolderOpen size={28} className="mb-3 text-text-muted" />
        <Text type="body" color="primary" display="block" className="text-sm font-medium">
          {t("Desktop only")}
        </Text>
        <Text type="supporting" color="secondary" display="block" className="mt-1 max-w-sm text-xs">
          {t("Custom installation, project, export, MCP, and cache directories are managed in the OpenReel desktop app.")}
        </Text>
      </div>
    );
  }

  if (loading && !pathsState) {
    return (
      <div className="py-12 text-center">
        <Text type="supporting" color="secondary" className="text-xs">
          {t("Loading storage paths…")}
        </Text>
      </div>
    );
  }

  const config = pathsState?.config;
  if (!config) {
    return (
      <div className="py-12 text-center">
        <Text type="supporting" color="secondary" className="text-xs">
          {t("Storage path configuration is unavailable.")}
        </Text>
      </div>
    );
  }

  const editableItems: Array<{
    key: EditablePathKey;
    title: string;
    description: string;
    value: string;
    browseTitle: string;
    extraLabel?: string;
    extraValue?: string;
  }> = [
    {
      key: "projectDir",
      title: t("Project Directory"),
      description: t(
        "Default location for saving and opening .oreel projects. Local autosave and app data (.openreel-appdata) also follow this directory.",
      ),
      value: config.projectDir,
      browseTitle: t("Select Project Directory"),
      extraLabel: t("Active local app data"),
      extraValue: pathsState.activeUserDataDir,
    },
    {
      key: "exportDir",
      title: t("Export Directory"),
      description: t("Default destination folder when saving exported videos, audio, or motion renders."),
      value: config.exportDir,
      browseTitle: t("Select Export Directory"),
    },
    {
      key: "mcpDir",
      title: t("MCP Save Directory"),
      description: t("Directory where the desktop app and mcp-shim read and write mcp-endpoint.json."),
      value: config.mcpDir,
      browseTitle: t("Select MCP Save Directory"),
      extraLabel: t("Active endpoint file"),
      extraValue: mcpEndpointFile || joinEndpointFallback(config.mcpDir),
    },
    {
      key: "tempDir",
      title: t("Temp / Proxy Cache Directory"),
      description: t("Stores media proxies, transcode outputs, and temporary export files instead of the system temp directory."),
      value: config.tempDir,
      browseTitle: t("Select Temp / Proxy Cache Directory"),
    },
  ];

  return (
    <div className="space-y-5 pb-4">
      <div>
        <Text type="body" color="primary" display="block" className="text-sm font-medium">
          {t("Paths & Storage")}
        </Text>
        <Text type="supporting" color="secondary" display="block" className="mt-0.5 text-xs">
          {t("Configure where OpenReel stores projects, exports, MCP endpoint files, and temporary proxy caches.")}
        </Text>
      </div>

      {pathsState.restartRequired && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-lg border border-status-warning/40 bg-status-warning/10 p-3"
        >
          <div className="flex min-w-0 items-start gap-2.5">
            <AlertTriangle
              size={16}
              className="mt-0.5 shrink-0 text-status-warning"
              aria-hidden
            />
            <div className="min-w-0">
              <Text type="supporting" color="primary" display="block" className="text-xs font-medium">
                {t("Restart required to apply new Project Directory")}
              </Text>
              <Text type="supporting" color="secondary" display="block" className="mt-0.5 text-[11px]">
                {t("Local autosave and app data (.openreel-appdata) switch to the new directory after restarting OpenReel.")}
              </Text>
            </div>
          </div>
          <Button
            label={t("Restart Now")}
            size="sm"
            variant="primary"
            onClick={() => void handleRelaunch()}
            isDisabled={busyKey !== null}
            icon={<RefreshCw size={14} aria-hidden />}
            className="shrink-0 whitespace-nowrap"
          />
        </div>
      )}

      {/* 1. Install Directory (read-only) */}
      <div className="space-y-2 rounded-lg border border-border bg-background-tertiary p-3.5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Text type="body" color="primary" display="block" className="text-sm font-medium">
                {t("Install Directory")}
              </Text>
              <span className="shrink-0 rounded border border-border bg-background px-1.5 py-0.5 text-[10px] font-medium text-text-secondary">
                {t("Read-only")}
              </span>
            </div>
            <Text type="supporting" color="secondary" display="block" className="mt-0.5 text-xs">
              {t("Location of the OpenReel application executable and bundled resources.")}
            </Text>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <code
            className="min-w-0 flex-1 break-all rounded bg-background px-2.5 py-1.5 font-mono text-xs text-text-secondary"
            title={config.installDir}
          >
            {config.installDir}
          </code>
          <div className="flex shrink-0 items-center gap-2">
            <Button
              label={t("Open Folder")}
              size="sm"
              variant="secondary"
              onClick={() => void handleOpen(config.installDir, "installDir")}
              isDisabled={busyKey !== null}
              icon={<FolderOpen size={14} aria-hidden />}
              className="shrink-0 whitespace-nowrap"
            />
          </div>
        </div>
      </div>

      {/* 2-5. Editable Paths */}
      {editableItems.map((item) => (
        <div
          key={item.key}
          className="space-y-2 rounded-lg border border-border bg-background-tertiary p-3.5"
        >
          <div>
            <Text type="body" color="primary" display="block" className="text-sm font-medium">
              {item.title}
            </Text>
            <Text type="supporting" color="secondary" display="block" className="mt-0.5 text-xs">
              {item.description}
            </Text>
          </div>

          <div className="flex items-center gap-2">
            <code
              className="min-w-0 flex-1 break-all rounded bg-background px-2.5 py-1.5 font-mono text-xs text-text-secondary"
              title={item.value}
            >
              {item.value}
            </code>
            <div className="flex shrink-0 items-center gap-2">
              <Button
                label={t("Change…")}
                size="sm"
                variant="secondary"
                onClick={() => void handleChange(item.key, item.value, item.browseTitle)}
                isDisabled={busyKey !== null}
                className="shrink-0 whitespace-nowrap"
              />
              <Button
                label={t("Open Folder")}
                size="sm"
                variant="secondary"
                onClick={() => void handleOpen(item.value, item.key)}
                isDisabled={busyKey !== null}
                icon={<FolderOpen size={14} aria-hidden />}
                className="shrink-0 whitespace-nowrap"
              />
            </div>
          </div>

          {item.extraValue && (
            <div className="flex items-baseline gap-2 pt-0.5">
              <Text type="supporting" color="secondary" className="shrink-0 text-[11px]">
                {item.extraLabel}:
              </Text>
              <code
                className="min-w-0 flex-1 break-all font-mono text-[11px] text-text-muted"
                title={item.extraValue}
              >
                {item.extraValue}
              </code>
            </div>
          )}
        </div>
      ))}

      <div className="h-px bg-border" />

      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0 flex-1">
          <Text type="supporting" color="secondary" display="block" className="text-xs">
            {t("Paths manifest file")}
          </Text>
          <code
            className="mt-0.5 block min-w-0 break-all font-mono text-[11px] text-text-muted"
            title={pathsState.configFile}
          >
            {pathsState.configFile}
          </code>
        </div>
        <Button
          label={t("Reset to Defaults")}
          size="sm"
          variant="secondary"
          onClick={() => void handleReset()}
          isDisabled={busyKey !== null}
          icon={<RotateCcw size={14} aria-hidden />}
          className="shrink-0 whitespace-nowrap"
        />
      </div>
    </div>
  );
};
