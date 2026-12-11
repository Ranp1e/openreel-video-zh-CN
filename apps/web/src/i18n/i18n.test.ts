import { createElement } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import zhCNJson from "@openreel/i18n/locales/zh-CN.json";
import { useLanguagePreference } from "@openreel/i18n/react";
import {
  detectInitialLanguage,
  ensureLocaleLoaded,
  i18n,
  normalizeLanguage,
  SUPPORTED_LANGUAGES,
  t,
} from "./index";
import { useSettingsStore } from "../stores/settings-store";

const zhCN = zhCNJson as Record<string, string>;

function setNavigatorLocales(
  language: string,
  languages: readonly string[],
): void {
  Object.defineProperty(window.navigator, "language", {
    configurable: true,
    writable: true,
    value: language,
  });
  Object.defineProperty(window.navigator, "languages", {
    configurable: true,
    writable: true,
    value: [...languages],
  });
}

async function resetToEnglish(): Promise<void> {
  useSettingsStore.getState().setLanguage("en");
  await vi.waitFor(() => expect(i18n.language).toBe("en"));
}

describe("i18n", () => {
  beforeEach(async () => {
    localStorage.clear();
    setNavigatorLocales("en-US", ["en-US"]);
    await resetToEnglish();
  });

  afterEach(async () => {
    cleanup();
    setNavigatorLocales("en-US", ["en-US"]);
    await resetToEnglish();
    localStorage.clear();
  });

  it("supports English and zh-CN while normalizing legacy and invalid values", () => {
    expect(SUPPORTED_LANGUAGES.map((language) => language.code)).toEqual([
      "en",
      "zh-CN",
    ]);
    expect(normalizeLanguage("zh")).toBe("zh-CN");
    expect(normalizeLanguage("zh-CN")).toBe("zh-CN");
    expect(normalizeLanguage("zh-Hans")).toBe("zh-CN");
    expect(normalizeLanguage("zh-SG")).toBe("zh-CN");
    expect(normalizeLanguage("zh-TW")).toBe("zh-CN");
    expect(normalizeLanguage("zh-HK")).toBe("zh-CN");
    expect(normalizeLanguage("zh_CN")).toBe("zh-CN");
    expect(normalizeLanguage("  ZH-cn  ")).toBe("zh-CN");
    expect(normalizeLanguage("en")).toBe("en");
    expect(normalizeLanguage("en-US")).toBe("en");
    expect(normalizeLanguage("fr")).toBe("en");
    expect(normalizeLanguage("")).toBe("en");
    expect(normalizeLanguage(null)).toBe("en");
    expect(normalizeLanguage(undefined)).toBe("en");
  });

  it("falls back to the English key when a translation is missing", async () => {
    await ensureLocaleLoaded("zh-CN");
    await i18n.changeLanguage("zh-CN");

    expect(t("Settings")).toBe("设置");
    expect(t("Definitely untranslated UI copy")).toBe(
      "Definitely untranslated UI copy",
    );
  });

  it("switches language and persists the selection", async () => {
    useSettingsStore.getState().setLanguage("zh-CN");

    await vi.waitFor(() => {
      expect(i18n.language).toBe("zh-CN");
      expect(t("Language")).toBe("语言");
    });

    expect(useSettingsStore.getState().language).toBe("zh-CN");
    expect(
      JSON.parse(localStorage.getItem("openreel-settings") ?? "{}").state
        .language,
    ).toBe("zh-CN");
    expect(document.documentElement.lang).toBe("zh-CN");
  });

  it("keeps the newest selection when an earlier locale load finishes late", async () => {
    useSettingsStore.getState().setLanguage("zh-CN");
    useSettingsStore.getState().setLanguage("en");

    await vi.waitFor(() => expect(i18n.language).toBe("en"));
    await ensureLocaleLoaded("zh-CN");
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(useSettingsStore.getState().language).toBe("en");
    expect(i18n.language).toBe("en");
    expect(document.documentElement.lang).toBe("en");
  });

  it("restores a persisted zh-CN selection and preserves other settings", async () => {
    localStorage.setItem(
      "openreel-settings",
      JSON.stringify({
        version: 7,
        state: { language: "zh", autoSave: false },
      }),
    );

    await useSettingsStore.persist.rehydrate();
    const initialLanguage = detectInitialLanguage();
    await ensureLocaleLoaded(initialLanguage);
    await i18n.changeLanguage(initialLanguage);

    expect(initialLanguage).toBe("zh-CN");
    expect(useSettingsStore.getState()).toMatchObject({
      language: "zh-CN",
      autoSave: false,
    });
    expect(t("Settings")).toBe("设置");
  });

  it("falls back to English for invalid or unreadable persisted state", async () => {
    localStorage.setItem(
      "openreel-settings",
      JSON.stringify({ version: 7, state: { language: "fr" } }),
    );
    await useSettingsStore.persist.rehydrate();

    expect(useSettingsStore.getState().language).toBe("en");
    expect(detectInitialLanguage()).toBe("en");

    localStorage.setItem("openreel-settings", "{broken JSON");
    expect(detectInitialLanguage()).toBe("en");
  });

  it("detects Chinese browser/OS locales when no settings are persisted", () => {
    localStorage.clear();

    setNavigatorLocales("zh-CN", ["zh-CN"]);
    expect(detectInitialLanguage()).toBe("zh-CN");

    setNavigatorLocales("en-US", ["zh-Hans-CN", "en-US"]);
    expect(detectInitialLanguage()).toBe("zh-CN");

    setNavigatorLocales("zh-TW", ["zh-TW"]);
    expect(detectInitialLanguage()).toBe("zh-CN");

    setNavigatorLocales("zh_HK", ["zh_HK"]);
    expect(detectInitialLanguage()).toBe("zh-CN");

    setNavigatorLocales("zh-SG", []);
    expect(detectInitialLanguage()).toBe("zh-CN");

    setNavigatorLocales("ja-JP", ["ja-JP"]);
    expect(detectInitialLanguage()).toBe("en");

    setNavigatorLocales("en-US", ["en-US"]);
    expect(detectInitialLanguage()).toBe("en");
  });

  it("lets explicit saved language override browser locale and falls back on missing or corrupted data", () => {
    setNavigatorLocales("zh-CN", ["zh-CN"]);

    localStorage.setItem(
      "openreel-settings",
      JSON.stringify({ version: 7, state: { language: "en" } }),
    );
    expect(detectInitialLanguage()).toBe("en");

    localStorage.setItem(
      "openreel-settings",
      JSON.stringify({ version: 7, state: { language: "" } }),
    );
    expect(detectInitialLanguage()).toBe("zh-CN");

    localStorage.setItem(
      "openreel-settings",
      JSON.stringify({ version: 7, state: { autoSave: false } }),
    );
    expect(detectInitialLanguage()).toBe("zh-CN");

    localStorage.setItem("openreel-settings", "{broken JSON");
    expect(detectInitialLanguage()).toBe("zh-CN");

    setNavigatorLocales("en-US", ["en-US"]);
    localStorage.setItem(
      "openreel-settings",
      JSON.stringify({ version: 7, state: { language: "zh-TW" } }),
    );
    expect(detectInitialLanguage()).toBe("zh-CN");
  });

  it("uses browser locale fallback on settings rehydrate when stored language is absent", async () => {
    setNavigatorLocales("zh-CN", ["zh-CN"]);
    useSettingsStore.setState({ language: "en" });

    localStorage.setItem(
      "openreel-settings",
      JSON.stringify({ version: 7, state: { autoSave: false } }),
    );
    await useSettingsStore.persist.rehydrate();

    expect(useSettingsStore.getState().language).toBe("zh-CN");
    expect(useSettingsStore.getState().autoSave).toBe(false);

    localStorage.setItem(
      "openreel-settings",
      JSON.stringify({ version: 7, state: { language: "en", autoSave: true } }),
    );
    await useSettingsStore.persist.rehydrate();

    expect(useSettingsStore.getState().language).toBe("en");
    expect(useSettingsStore.getState().autoSave).toBe(true);
  });

  it("hydrates useLanguagePreference on mount without writing to localStorage until explicitly changed", async () => {
    localStorage.clear();
    setNavigatorLocales("zh-CN", ["zh-CN"]);

    function Probe() {
      const [language, changeLanguage] = useLanguagePreference();
      return createElement(
        "div",
        null,
        createElement("span", { "data-testid": "pref-lang" }, language),
        createElement(
          "button",
          { type: "button", onClick: () => void changeLanguage("en") },
          "switch-en",
        ),
      );
    }

    render(createElement(Probe));

    await vi.waitFor(() => {
      expect(screen.getByTestId("pref-lang")).toHaveTextContent("zh-CN");
      expect(i18n.language).toBe("zh-CN");
      expect(t("Settings")).toBe("设置");
    });

    expect(localStorage.getItem("openreel-settings")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "switch-en" }));

    await vi.waitFor(() => {
      expect(screen.getByTestId("pref-lang")).toHaveTextContent("en");
      expect(i18n.language).toBe("en");
    });

    expect(
      JSON.parse(localStorage.getItem("openreel-settings") ?? "{}").state
        .language,
    ).toBe("en");
  });

  it("initializes settings store language from browser locale on cold start", async () => {
    localStorage.clear();
    setNavigatorLocales("zh-CN", ["zh-CN"]);
    vi.resetModules();

    const freshStoreModule = await import("../stores/settings-store");
    expect(freshStoreModule.useSettingsStore.getState().language).toBe("zh-CN");

    vi.resetModules();
  });

  it("only contains non-empty zh-CN translations", () => {
    for (const [key, value] of Object.entries(zhCN)) {
      expect(typeof value, `value for ${key}`).toBe("string");
      expect(value.trim().length, `value for ${key}`).toBeGreaterThan(0);
    }
  });
});
