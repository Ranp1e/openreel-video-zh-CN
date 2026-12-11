import { useState, useCallback } from "react";
import {
  Smartphone,
  Monitor,
  Square,
  ChevronRight,
  Check,
  Info,
} from "@/icons/lucide-compat";
import { ToolcraftButton as Button } from "@openreel/ui";
import { ToolcraftSelectableCard as SelectableCard } from "@openreel/ui";
import { ToolcraftText as Text } from "@openreel/ui";
import { ToolcraftTextInputControl } from "@openreel/ui";
import { useProjectStore } from "../../stores/project-store";
import { useAnalytics, AnalyticsEvents } from "../../hooks/useAnalytics";
import { createProjectSettingsFromPreset } from "@openreel/core";
import { useTranslation } from "react-i18next";

interface StartFromScratchProps {
  onProjectCreated?: () => void;
}

interface FormatPreset {
  readonly id: string;
  readonly name: string;
  readonly width: number;
  readonly height: number;
  readonly frameRate: number;
}

interface PresetGroup {
  readonly platform: string;
  readonly presets: readonly FormatPreset[];
}

const PRESET_GROUPS: PresetGroup[] = [
  {
    platform: "Vertical (9:16)",
    presets: [
      { id: "vertical-30", name: "9:16 Vertical", width: 1080, height: 1920, frameRate: 30 },
      { id: "vertical-60", name: "9:16 HD 60fps", width: 1080, height: 1920, frameRate: 60 },
    ],
  },
  {
    platform: "Square (1:1)",
    presets: [
      { id: "square-30", name: "1:1 Square", width: 1080, height: 1080, frameRate: 30 },
    ],
  },
  {
    platform: "Horizontal (16:9)",
    presets: [
      { id: "horizontal-1080", name: "16:9 Full HD", width: 1920, height: 1080, frameRate: 30 },
      { id: "horizontal-4k", name: "16:9 4K UHD", width: 3840, height: 2160, frameRate: 24 },
      { id: "horizontal-60", name: "16:9 HD 60fps", width: 1920, height: 1080, frameRate: 60 },
    ],
  },
  {
    platform: "Other",
    presets: [
      { id: "portrait-4-5", name: "4:5 Portrait", width: 1080, height: 1350, frameRate: 30 },
      { id: "ultrawide-21-9", name: "21:9 Ultrawide", width: 2560, height: 1080, frameRate: 30 },
    ],
  },
];

const ALL_FORMAT_PRESETS = PRESET_GROUPS.flatMap((group) => group.presets);

const PRESET_ICONS: Record<string, React.ElementType> = {
  "Vertical (9:16)": Smartphone,
  "Square (1:1)": Square,
  "Horizontal (16:9)": Monitor,
  Other: Square,
};

export const StartFromScratch: React.FC<StartFromScratchProps> = ({
  onProjectCreated,
}) => {
  const { t } = useTranslation();
  const createNewProject = useProjectStore((state) => state.createNewProject);
  const updateSettings = useProjectStore((state) => state.updateSettings);
  const { track } = useAnalytics();
  const [selectedPreset, setSelectedPreset] = useState<string>("horizontal-1080");
  const [projectName, setProjectName] = useState("");
  const [isCreating, setIsCreating] = useState(false);

  const preset =
    ALL_FORMAT_PRESETS.find((p) => p.id === selectedPreset) ??
    ALL_FORMAT_PRESETS[0];

  const handleCreate = useCallback(async () => {
    setIsCreating(true);

    const settings = createProjectSettingsFromPreset(preset);
    createNewProject(
      projectName.trim() || `${t(preset.name)} ${t("Project")}`,
    );
    await updateSettings(settings);

    track(AnalyticsEvents.PROJECT_CREATED, {
      preset: selectedPreset,
      width: preset.width,
      height: preset.height,
      frameRate: preset.frameRate,
      source: "start_from_scratch",
    });

    setTimeout(() => {
      setIsCreating(false);
      onProjectCreated?.();
    }, 100);
  }, [
    createNewProject,
    updateSettings,
    preset,
    projectName,
    onProjectCreated,
    track,
    selectedPreset,
    t,
  ]);

  return (
    <div className="space-y-6">
      <div>
        <Text type="label" color="primary" weight="medium" className="text-sm text-text-primary mb-2 block">
          {t("Project Name")}</Text>
        <ToolcraftTextInputControl
          label={t("Project Name")}
          isLabelHidden
          value={projectName}
          onChange={setProjectName}
          placeholder={t("My Awesome Video")}
          className="max-w-md bg-background-tertiary border-border text-text-primary"
        />
      </div>

      <div>
        <Text type="label" color="primary" weight="medium" className="text-sm text-text-primary mb-4 block">
          {t("Select Format")}</Text>

        <div className="grid md:grid-cols-2 gap-6">
          {PRESET_GROUPS.map((group) => {
            const GroupIcon = PRESET_ICONS[group.platform] || Square;

            return (
              <div key={group.platform} className="space-y-3">
                <div className="flex items-center gap-2 text-xs text-text-muted font-medium">
                  <GroupIcon size={14} />
                  <span>{t(group.platform)}</span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {group.presets.map((presetData) => {
                    const isSelected = selectedPreset === presetData.id;

                    return (
                      <SelectableCard
                        key={presetData.id}
                        label={t(presetData.name)}
                        isSelected={isSelected}
                        onChange={() => setSelectedPreset(presetData.id)}
                        onClick={() => setSelectedPreset(presetData.id)}
                        variant={isSelected ? "green" : "muted"}
                        padding={3}
                        className={`flex items-center gap-3 p-3 rounded-lg border transition-all duration-200 text-left ${
                          isSelected
                            ? "border-primary bg-primary/10"
                            : "border-border bg-background hover:border-border-hover hover:bg-background-tertiary"
                        }`}
                      >
                        <div
                          className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-colors ${
                            isSelected
                              ? "border-primary bg-primary"
                              : "border-border"
                          }`}
                        >
                          {isSelected && (
                            <Check size={12} className="text-black" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <Text type="supporting" color="primary" weight="medium" display="block" className="text-xs text-text-primary truncate">
                            {t(presetData.name)}
                          </Text>
                          <Text type="supporting" color="secondary" display="block" className="text-[10px] text-text-muted">
                            {presetData.width}×{presetData.height}
                          </Text>
                        </div>
                      </SelectableCard>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="flex items-start gap-3 p-4 bg-background-tertiary rounded-xl border border-border">
        <Info size={16} className="text-primary flex-shrink-0 mt-0.5" />
        <div>
          <Text type="supporting" color="primary" weight="medium" display="block" className="text-sm text-text-primary">
            {t(preset.name)} {t(" Format")}</Text>
          <Text type="supporting" color="secondary" display="block" className="text-xs text-text-muted mt-1">
            {preset.width}×{preset.height}{t("px • ")}{preset.frameRate}{t("fps")}</Text>
        </div>
      </div>

      <div className="flex items-center justify-end gap-3">
        <Button
          label={isCreating ? t("Creating...") : t("Create Project")}
          icon={isCreating ? (
            <div className="w-4 h-4 border-2 border-black/30 border-t-black rounded-full animate-spin" />
          ) : (
            <ChevronRight size={16} aria-hidden />
          )}
          variant="primary"
          onClick={handleCreate}
          isDisabled={isCreating}
          className="shadow-glow"
        />
      </div>
    </div>
  );
};

export default StartFromScratch;
