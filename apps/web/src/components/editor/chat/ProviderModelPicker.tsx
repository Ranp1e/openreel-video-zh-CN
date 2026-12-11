import type { JSX } from "react";
import { useState } from "react";
import {
  ToolcraftButton as Button,
  ToolcraftIconButton as IconButton,
  ToolcraftPopover as Popover,
  ToolcraftSelectControl as Selector,
  ToolcraftText as Text,
  ToolcraftTextInputControl as TextInput,
} from "@openreel/ui";
import { Settings2 } from "@/icons/lucide-compat";
import {
  useSettingsStore,
  type LlmProvider,
} from "../../../stores/settings-store";
import { discoverCompatibleModels } from "../../../services/agent/model-discovery";
import {
  getSecret,
  isSessionUnlocked,
} from "../../../services/secure-storage";
import { useTranslation } from "react-i18next";
import { t as i18nT } from "../../../i18n";

const PROVIDERS: ReadonlyArray<{ id: LlmProvider; label: string }> = [
  { id: "openai-compatible", label: "OpenAI-compatible" },
  { id: "anthropic-compatible", label: "Anthropic-compatible" },
];

interface ProviderModelPickerProps {
  readonly disabled?: boolean;
}

export function ProviderModelPicker({
  disabled = false,
}: ProviderModelPickerProps): JSX.Element {
  const { t } = useTranslation();
  const provider = useSettingsStore((s) => s.defaultLlmProvider);
  const baseUrl = useSettingsStore((s) => s.llmBaseUrl);
  const model = useSettingsStore((s) => s.llmModel);
  const configuredServices = useSettingsStore((s) => s.configuredServices);
  const setProvider = useSettingsStore((s) => s.setDefaultLlmProvider);
  const setBaseUrl = useSettingsStore((s) => s.setLlmBaseUrl);
  const setModel = useSettingsStore((s) => s.setLlmModel);
  const openSettings = useSettingsStore((s) => s.openSettings);
  const [open, setOpen] = useState(false);
  const [discoveredModels, setDiscoveredModels] = useState<
    Array<{ id: string; label: string }>
  >([]);
  const [discoveryStatus, setDiscoveryStatus] = useState<
    "idle" | "loading" | "ready" | "error"
  >("idle");
  const [discoveryMessage, setDiscoveryMessage] = useState("");

  const providerLabel =
    PROVIDERS.find((item) => item.id === provider)?.label ?? "Not configured";
  const currentModel = model.trim();

  const discoverModels = async (): Promise<void> => {
    if (!provider) {
      setDiscoveryStatus("error");
      setDiscoveryMessage(t("Choose an API format first."));
      return;
    }
    if (!baseUrl.trim()) {
      setDiscoveryStatus("error");
      setDiscoveryMessage(t("Enter the endpoint base URL first."));
      return;
    }
    if (configuredServices.includes(provider) && !isSessionUnlocked()) {
      setDiscoveryStatus("error");
      setDiscoveryMessage(t("Unlock API keys before loading models."));
      return;
    }

    setDiscoveryStatus("loading");
    setDiscoveryMessage("");
    try {
      const apiKey = isSessionUnlocked() ? ((await getSecret(provider)) ?? "") : "";
      const models = await discoverCompatibleModels({
        provider,
        baseUrl,
        apiKey,
      });
      setDiscoveredModels(models);
      setDiscoveryStatus(models.length > 0 ? "ready" : "error");
      setDiscoveryMessage(
        models.length > 0
          ? t(models.length === 1 ? "{{count}} model found." : "{{count}} models found.", {
              count: models.length,
            })
          : t("The endpoint returned no models. Enter a model ID manually."),
      );
    } catch (error) {
      setDiscoveredModels([]);
      setDiscoveryStatus("error");
      setDiscoveryMessage(
        error instanceof Error
          ? error.message
          : t("Could not load models from this endpoint."),
      );
    }
  };

  return (
    <Popover
      isOpen={open}
      onOpenChange={setOpen}
      placement="below"
      alignment="end"
      width={360}
      label={t("AI endpoint and model")}
      content={
        <div className="space-y-3 p-3">
          <div>
            <Text type="body" color="primary" className="text-[12px] font-medium">
              {t("Connect any compatible model")}</Text>
            <Text type="supporting" color="secondary" className="mt-0.5 block text-[10px] leading-relaxed">
              {t("Choose the API format, then use your own host and model. OpenReel does not select a vendor or model for you.")}</Text>
          </div>

          <Selector
            label={t("API format")}
            size="sm"
            width="100%"
            value={provider ?? ""}
            options={[
              { value: "", label: t("Choose API format…") },
              ...PROVIDERS.map((item) => ({ value: item.id, label: t(item.label) })),
            ]}
            onChange={(value) => {
              setProvider((value || null) as LlmProvider | null);
              setDiscoveredModels([]);
              setDiscoveryStatus("idle");
              setDiscoveryMessage("");
            }}
          />

          <TextInput
            label={t("Base URL")}
            value={baseUrl}
            onChange={(value) => {
              setBaseUrl(value);
              setDiscoveredModels([]);
              setDiscoveryStatus("idle");
            }}
            placeholder={
              provider === "anthropic-compatible"
                ? "https://gateway.example/v1"
                : "http://localhost:11434/v1"
            }
            width="100%"
          />

          <div className="space-y-2 rounded-md border border-border bg-bg-2 p-2">
            <div className="flex items-end gap-2">
              <div className="min-w-0 flex-1">
                <TextInput
                  label={t("Model ID")}
                  value={model}
                  onChange={setModel}
                  placeholder={t("Enter any tool-capable model ID")}
                  width="100%"
                />
              </div>
              <Button
                label={discoveryStatus === "loading" ? t("Loading…") : t("Load models")}
                size="sm"
                variant="secondary"
                isDisabled={discoveryStatus === "loading" || !provider || !baseUrl.trim()}
                onClick={() => void discoverModels()}
              />
            </div>

            {discoveredModels.length > 0 && (
              <Selector
                label={t("Models from endpoint")}
                size="sm"
                width="100%"
                value={
                  discoveredModels.some((item) => item.id === currentModel)
                    ? currentModel
                    : ""
                }
                options={[
                  { value: "", label: t("Choose a discovered model…") },
                  ...discoveredModels.map((item) => ({
                    value: item.id,
                    label: item.label === item.id ? item.id : `${item.label} · ${item.id}`,
                  })),
                ]}
                onChange={(value) => {
                  if (value) setModel(value);
                }}
              />
            )}

            {discoveryStatus !== "idle" && discoveryStatus !== "loading" && (
              <Text
                type="supporting"
                color={discoveryStatus === "error" ? "danger" : "secondary"}
                className="block text-[10px] leading-relaxed"
              >
                {discoveryMessage}
              </Text>
            )}
          </div>

          <Text type="supporting" color="secondary" className="block text-[10px] leading-relaxed">
            {t("Model discovery uses GET /models. If your gateway does not expose it, enter the model ID manually. Browser endpoints must allow CORS.")}</Text>

          <Button
            label={t("Manage optional API key")}
            size="sm"
            variant="secondary"
            onClick={() => {
              setOpen(false);
              openSettings("api-keys");
            }}
            className="w-full"
          />
        </div>
      }
    >
      <IconButton
        label={i18nT("AI settings: {{value1}}, {{value2}}", { value1: t(providerLabel), value2: currentModel || t("no model selected") })}
        icon={<Settings2 size={14} aria-hidden />}
        size="sm"
        variant="ghost"
        isDisabled={disabled}
        className="grid h-7 w-7 place-items-center rounded-md text-fg-2 transition-colors hover:bg-hover hover:text-fg"
      />
    </Popover>
  );
}
