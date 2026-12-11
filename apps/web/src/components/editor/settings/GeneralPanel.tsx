import React, { useCallback } from "react";
import { ToolcraftSwitchControl } from "@openreel/ui";
import { ToolcraftButton as Button } from "@openreel/ui";
import { ToolcraftClickableCard as ClickableCard } from "@openreel/ui";
import { ToolcraftNumberInputControl } from "@openreel/ui";
import { ToolcraftSelectControl as Selector } from "@openreel/ui";
import { ToolcraftText as Text } from "@openreel/ui";
import { ToolcraftTextInputControl as TextInput } from "@openreel/ui";
import { useSettingsStore, SERVICE_REGISTRY, type TtsProvider, type LlmProvider, type AggregatorProvider } from "../../../stores/settings-store";
import { useProjectStore } from "../../../stores/project-store";
import { EDITING_FRAME_RATE_OPTIONS } from "../editing-frame-rate";
import { SUPPORTED_LANGUAGES, type LanguageCode } from "../../../i18n";
import { useTranslation } from "react-i18next";
import { t as i18nT } from "../../../i18n";

const ASPECT_PRESETS: Array<{ label: string; width: number; height: number }> = [
  { label: "16:9 Landscape (1080p)", width: 1920, height: 1080 },
  { label: "9:16 Vertical", width: 1080, height: 1920 },
  { label: "1:1 Square", width: 1080, height: 1080 },
  { label: "4:5 Portrait", width: 1080, height: 1350 },
  { label: "4:3 Standard", width: 1440, height: 1080 },
  { label: "21:9 Cinematic", width: 2560, height: 1080 },
  { label: "4K Landscape", width: 3840, height: 2160 },
];

const BACKGROUND_SWATCHES = [
  "#000000",
  "#FFFFFF",
  "#1E1E1E",
  "#2563EB",
  "#DC2626",
  "#16A34A",
  "#F59E0B",
  "#9333EA",
  "#DB2777",
  "#0EA5E9",
];

export const GeneralPanel: React.FC = () => {
  const { t } = useTranslation();
  const {
    autoSave,
    autoSaveInterval,
    language,
    defaultTtsProvider,
    defaultLlmProvider,
    llmBaseUrl,
    llmModel,
    defaultAggregator,
    configuredServices,
    setAutoSave,
    setAutoSaveInterval,
    setLanguage,
    setDefaultTtsProvider,
    setDefaultLlmProvider,
    setLlmBaseUrl,
    setLlmModel,
    setDefaultAggregator,
  } = useSettingsStore();

  const projectWidth = useProjectStore((s) => s.project.settings.width);
  const projectHeight = useProjectStore((s) => s.project.settings.height);
  const projectFrameRate = useProjectStore(
    (s) => s.project.settings.frameRate,
  );
  const updateProjectSettings = useProjectStore((s) => s.updateSettings);
  const backgroundFillMode = useProjectStore(
    (s) => s.project.timeline.backgroundFillMode,
  );
  const layoutBackgroundColor = useProjectStore(
    (s) => s.project.timeline.layoutBackgroundColor,
  );
  const setCanvasBackground = useProjectStore((s) => s.setCanvasBackground);

  const [draftWidth, setDraftWidth] = React.useState(String(projectWidth));
  const [draftHeight, setDraftHeight] = React.useState(String(projectHeight));

  React.useEffect(() => {
    setDraftWidth(String(projectWidth));
    setDraftHeight(String(projectHeight));
  }, [projectWidth, projectHeight]);

  const applyDimensions = useCallback(
    async (width: number, height: number) => {
      const w = Math.max(16, Math.min(7680, Math.round(width)));
      const h = Math.max(16, Math.min(7680, Math.round(height)));
      await updateProjectSettings({ width: w, height: h });
    },
    [updateProjectSettings],
  );

  const handleApplyCustom = useCallback(() => {
    const w = Number(draftWidth);
    const h = Number(draftHeight);
    if (Number.isFinite(w) && Number.isFinite(h) && w > 0 && h > 0) {
      applyDimensions(w, h);
    }
  }, [draftWidth, draftHeight, applyDimensions]);

  const ttsProviders = SERVICE_REGISTRY.filter((s) => s.id === "elevenlabs");

  const llmProviders = SERVICE_REGISTRY.filter(
    (s) => s.id === "openai-compatible" || s.id === "anthropic-compatible",
  );

  const aggregatorProviders = SERVICE_REGISTRY.filter(
    (s) =>
      s.id === "kie-ai" ||
      s.id === "freepik" ||
      configuredServices.includes(s.id),
  );
  return (
    <div className="space-y-6 pb-4">
      <div className="flex items-center justify-between">
        <Text type="supporting" color="secondary" className="text-sm">
          {t("Language")}
        </Text>
        <Selector
          label={t("Language")}
          isLabelHidden
          size="md"
          width={180}
          value={language}
          onChange={(value) => setLanguage(value as LanguageCode)}
          options={SUPPORTED_LANGUAGES.map(({ code, label }) => ({
            label,
            value: code,
          }))}
        />
      </div>

      <div className="h-px bg-border" />

      {/* Project Composition */}
      <div className="space-y-4">
        <div>
          <Text type="body" color="primary" display="block" className="text-sm font-medium">
            {t("Project Composition")}</Text>
          <Text type="supporting" color="secondary" display="block" className="mt-0.5 text-xs">
            {t("Set the canvas dimensions for your project. Pick a preset aspect ratio or enter custom values.")}</Text>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {ASPECT_PRESETS.map((preset) => {
            const isActive =
                preset.width === projectWidth && preset.height === projectHeight;
            return (
              <ClickableCard
                key={preset.label}
                label={t(preset.label)}
                onClick={() => applyDimensions(preset.width, preset.height)}
                padding={3}
                variant={isActive ? "green" : "muted"}
                className={`flex flex-col items-start gap-1 text-left text-xs border ${
                  isActive
                    ? "border-primary bg-primary/10 text-text-primary"
                    : "border-border bg-background-tertiary text-text-secondary hover:text-text-primary hover:border-primary/40"
                }`}
              >
                <Text type="supporting" color="inherit" display="block" className="font-medium">
                  {t(preset.label)}
                </Text>
                <Text type="supporting" color="secondary" display="block" className="text-[10px]">
                  {preset.width} × {preset.height}
                </Text>
              </ClickableCard>
            );
          })}
        </div>

        <div className="flex items-end gap-2">
          <ToolcraftNumberInputControl
            label={t("Width")}
            size="md"
            className="flex-1 min-w-0"
            min={16}
            max={7680}
            value={Number.isFinite(Number(draftWidth)) ? Number(draftWidth) : null}
            onChange={(value) => setDraftWidth(String(value))}
          />
          <ToolcraftNumberInputControl
            label={t("Height")}
            size="md"
            className="flex-1 min-w-0"
            min={16}
            max={7680}
            value={Number.isFinite(Number(draftHeight)) ? Number(draftHeight) : null}
            onChange={(value) => setDraftHeight(String(value))}
          />
          <Button
            label={t("Apply")}
            onClick={handleApplyCustom}
            variant="primary"
            size="md"
            className="shrink-0 whitespace-nowrap"
          />
        </div>

        <div className="flex items-center justify-between gap-4 rounded-lg border border-border bg-background-tertiary p-3">
          <div>
            <Text type="supporting" color="primary" display="block" className="text-sm font-medium">
              {t("Editing frame rate")}</Text>
            <Text type="supporting" color="secondary" className="mt-0.5 block text-[11px]">
              {t("Controls preview playback, frame stepping, and the default export rate. Existing clip timing stays unchanged.")}</Text>
          </div>
          <Selector
            label={t("Editing frame rate")}
            isLabelHidden
            size="md"
            width={160}
            value={String(projectFrameRate)}
            onChange={(value) => {
              const frameRate = Number(value);
              if (Number.isFinite(frameRate) && frameRate > 0) {
                void updateProjectSettings({ frameRate });
              }
            }}
            options={EDITING_FRAME_RATE_OPTIONS.map((option) => ({
              label: t(option.label),
              value: String(option.value),
            }))}
          />
        </div>

        <div className="space-y-2">
          <Text type="supporting" color="secondary" display="block" className="text-xs font-medium">
            {t("Background fill")}</Text>
          <Text type="supporting" color="secondary" display="block" className="text-[11px]">
            {t("Fills the canvas around clips that don't match the aspect ratio.")}</Text>
          <div className="flex flex-wrap items-center gap-2">
            <ClickableCard
              label={t("No background fill")}
              onClick={() => setCanvasBackground(undefined, undefined)}
              padding={2}
              variant={!backgroundFillMode ? "green" : "muted"}
              className={`border px-3 py-1.5 text-xs ${
                !backgroundFillMode
                  ? "border-primary bg-primary/10 text-text-primary"
                  : "border-border bg-background-tertiary text-text-secondary hover:text-text-primary"
              }`}
            >
              {t("None")}</ClickableCard>
            <ClickableCard
              label={t("Blur background fill")}
              onClick={() =>
                setCanvasBackground("blur", layoutBackgroundColor)
              }
              padding={2}
              variant={backgroundFillMode === "blur" ? "green" : "muted"}
              className={`border px-3 py-1.5 text-xs ${
                backgroundFillMode === "blur"
                  ? "border-primary bg-primary/10 text-text-primary"
                  : "border-border bg-background-tertiary text-text-secondary hover:text-text-primary"
              }`}
            >
              {t("Blur")}</ClickableCard>
            {BACKGROUND_SWATCHES.map((hex) => {
              const isActive =
                backgroundFillMode === "color" &&
                layoutBackgroundColor?.toLowerCase() === hex.toLowerCase();
              return (
                <ClickableCard
                  key={hex}
                  label={i18nT("Background color {{value1}}", { value1: hex })}
                  onClick={() => setCanvasBackground("color", hex)}
                  padding={0}
                  variant="transparent"
                  style={{ backgroundColor: hex }}
                  className={`h-6 w-6 rounded-full border-2 transition-transform ${
                    isActive
                      ? "border-primary scale-110"
                      : "border-border hover:scale-105"
                  }`}
                />
              );
            })}
          </div>
        </div>
      </div>

      <div className="h-px bg-border" />

      {/* Auto-save */}
      <div className="space-y-4">
        <Text type="body" color="primary" display="block" className="text-sm font-medium">
          {t("Auto-Save")}</Text>

        <div className="flex items-center justify-between">
          <div>
            <Text type="supporting" color="secondary" display="block" className="text-sm">
              {t("Enable auto-save")}</Text>
            <Text type="supporting" color="secondary" display="block" className="mt-0.5 text-xs">
              {t("Automatically save your project at regular intervals")}</Text>
          </div>
          <ToolcraftSwitchControl
            ariaLabel={t("Enable auto-save")}
            checked={autoSave}
            onCheckedChange={setAutoSave}
            showLabel={false}
          />
        </div>

        {autoSave && (
          <div className="flex items-center gap-3">
            <Text type="supporting" color="secondary" className="whitespace-nowrap text-sm">
              {t("Save every")}</Text>
            <Selector
              label={t("Auto-save interval")}
              isLabelHidden
              size="md"
              width={150}
              value={String(autoSaveInterval)}
              onChange={(value) => setAutoSaveInterval(Number(value))}
              options={[
                { label: t("1 minute"), value: "1" },
                { label: t("2 minutes"), value: "2" },
                { label: t("5 minutes"), value: "5" },
                { label: t("10 minutes"), value: "10" },
                { label: t("15 minutes"), value: "15" },
                { label: t("30 minutes"), value: "30" },
              ]}
            />
          </div>
        )}
      </div>

      <div className="h-px bg-border" />

      {/* AI connections */}
      <div className="space-y-4">
        <Text type="body" color="primary" display="block" className="text-sm font-medium">
          {t("AI Connections")}</Text>
        <Text type="supporting" color="secondary" display="block" className="text-xs">
          {t("Connect a compatible endpoint you control. OpenReel does not choose a vendor or model for you.")}</Text>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <Text type="supporting" color="secondary" className="text-sm">
              {t("Text to Speech/Voice To Speech/Sound Effects")}</Text>
            <Selector
              label={t("Text to Speech provider")}
              isLabelHidden
              size="md"
              width={180}
              value={defaultTtsProvider}
              onChange={(value) => setDefaultTtsProvider(value as TtsProvider)}
              options={ttsProviders.map((s) => ({ label: t(s.label), value: s.id }))}
            />
          </div>

          <div className="flex items-center justify-between">
            <Text type="supporting" color="secondary" className="text-sm">
              {t("AI Assistant API format")}</Text>
            <Selector
              label={t("AI Assistant API format")}
              isLabelHidden
              size="md"
              width={180}
              value={defaultLlmProvider ?? ""}
              onChange={(value) =>
                setDefaultLlmProvider((value || null) as LlmProvider | null)
              }
              options={[
                { label: t("Choose API format…"), value: "" },
                ...llmProviders.map((s) => ({ label: t(s.label), value: s.id })),
              ]}
            />
          </div>

          {defaultLlmProvider ? (
            <div className="space-y-3 rounded-lg border border-border bg-background-tertiary p-3">
              <div>
                <Text type="supporting" color="secondary" display="block" className="text-sm font-medium">
                  {t(
                    defaultLlmProvider === "anthropic-compatible"
                      ? "Anthropic-compatible endpoint"
                      : "OpenAI-compatible endpoint",
                  )}
                </Text>
                <Text type="supporting" color="secondary" className="mt-0.5 block text-xs">
                  {t("Enter your API host and the exact tool-capable model ID exposed by that host.")}</Text>
              </div>
              <TextInput
                label={t("Base URL")}
                value={llmBaseUrl}
                onChange={setLlmBaseUrl}
                placeholder={
                  defaultLlmProvider === "anthropic-compatible"
                    ? "https://gateway.example/v1"
                    : "http://localhost:11434/v1"
                }
                width="100%"
              />
              <TextInput
                label={t("Model ID")}
                value={llmModel}
                onChange={setLlmModel}
                placeholder={t("Enter any model ID from your endpoint")}
                width="100%"
              />
              <Text type="supporting" color="secondary" className="block text-[11px] leading-relaxed">
                {t("Load available models from the AI chat settings, or enter an ID manually when discovery is unavailable. API keys are optional.")}</Text>
            </div>
          ) : (
            <div className="rounded-lg border border-dashed border-border bg-background-tertiary p-3">
              <Text type="supporting" color="secondary" className="block text-xs">
                {t("Choose an API format to configure your host and model.")}</Text>
            </div>
          )}

          <div className="flex items-center justify-between">
            <div>
              <Text type="supporting" color="secondary" display="block" className="text-sm">
                {t("AI Aggregator")}</Text>
              <Text type="supporting" color="secondary" display="block" className="mt-0.5 text-xs">
                {t("Video/image generation, upscaling, and creative AI tools")}</Text>
            </div>
            <Selector
              label={t("AI Aggregator provider")}
              isLabelHidden
              size="md"
              width={180}
              value={defaultAggregator}
              onChange={(value) => setDefaultAggregator(value as AggregatorProvider)}
              options={aggregatorProviders.map((s) => ({ label: t(s.label), value: s.id }))}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
