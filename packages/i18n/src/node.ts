import i18next, { type TOptions } from "i18next";
import zhCN from "./locales/zh-CN.json";
import type { LanguageCode } from "./index";

const nodeI18n = i18next.createInstance();

void nodeI18n.init({
  lng: "en",
  fallbackLng: "en",
  supportedLngs: ["en", "zh-CN"],
  load: "currentOnly",
  resources: {
    "zh-CN": { translation: zhCN },
  },
  keySeparator: false,
  nsSeparator: false,
  returnEmptyString: false,
  returnNull: false,
  interpolation: { escapeValue: false },
});

export function normalizeLanguage(value: unknown): LanguageCode {
  if (typeof value !== "string") return "en";
  const normalized = value.trim().toLowerCase();
  return normalized === "zh" ||
    normalized.startsWith("zh-") ||
    normalized.startsWith("zh_")
    ? "zh-CN"
    : "en";
}

export function detectDesktopLanguage(
  locales?: string | readonly string[] | null,
): LanguageCode {
  if (typeof locales === "string") {
    return locales.trim().length > 0 ? normalizeLanguage(locales) : "en";
  }

  if (Array.isArray(locales)) {
    const firstNonEmpty = locales.find(
      (locale): locale is string =>
        typeof locale === "string" && locale.trim().length > 0,
    );
    return firstNonEmpty ? normalizeLanguage(firstNonEmpty) : "en";
  }

  return "en";
}

export function translateNode(
  key: string,
  language: LanguageCode = "en",
  options?: TOptions,
): string {
  return nodeI18n.t(key, { ...options, lng: language });
}
