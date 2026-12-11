import i18next, { type TOptions } from "i18next";
import { initReactI18next } from "react-i18next";

export const SUPPORTED_LANGUAGES = [
  { code: "en", label: "English" },
  { code: "zh-CN", label: "简体中文" },
] as const;

export type LanguageCode = (typeof SUPPORTED_LANGUAGES)[number]["code"];

const SETTINGS_STORAGE_KEY = "openreel-settings";
let zhCNLoadPromise: Promise<void> | null = null;

export function normalizeLanguage(value: unknown): LanguageCode {
  if (typeof value !== "string") return "en";
  const normalized = value.trim().toLowerCase();
  return normalized === "zh" ||
    normalized.startsWith("zh-") ||
    normalized.startsWith("zh_")
    ? "zh-CN"
    : "en";
}

function readPersistedLanguage(): string | null {
  if (typeof window === "undefined") return null;

  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { state?: { language?: unknown } } | null;
    const language = parsed?.state?.language;
    return typeof language === "string" && language.trim().length > 0
      ? language
      : null;
  } catch {
    return null;
  }
}

function detectBrowserLanguage(): LanguageCode {
  const navigatorLocale =
    typeof navigator !== "undefined"
      ? navigator.languages?.find(
          (locale) => typeof locale === "string" && locale.trim().length > 0,
        ) ??
        (typeof navigator.language === "string" &&
        navigator.language.trim().length > 0
          ? navigator.language
          : undefined)
      : undefined;
  const browserLocale =
    navigatorLocale ??
    (typeof Intl !== "undefined"
      ? Intl.DateTimeFormat().resolvedOptions().locale
      : undefined);
  return normalizeLanguage(browserLocale);
}

export function detectInitialLanguage(): LanguageCode {
  const persistedLanguage = readPersistedLanguage();
  if (persistedLanguage !== null) {
    return normalizeLanguage(persistedLanguage);
  }
  return detectBrowserLanguage();
}

function updateDocumentLanguage(language: string): void {
  if (typeof document !== "undefined") {
    document.documentElement.lang = normalizeLanguage(language);
  }
}

const initialLanguage = detectInitialLanguage();

void i18next.use(initReactI18next).init({
  lng: initialLanguage,
  fallbackLng: "en",
  supportedLngs: ["en", "zh-CN"],
  load: "currentOnly",
  resources: {},
  keySeparator: false,
  nsSeparator: false,
  returnEmptyString: false,
  returnNull: false,
  interpolation: { escapeValue: false },
  react: { useSuspense: false },
});

updateDocumentLanguage(initialLanguage);
i18next.on("languageChanged", updateDocumentLanguage);

export const i18n = i18next;

export function t(key: string, options?: TOptions): string {
  return i18next.t(key, options);
}

export function ensureLocaleLoaded(language: LanguageCode): Promise<void> {
  if (
    language === "en" ||
    i18next.hasResourceBundle("zh-CN", "translation")
  ) {
    return Promise.resolve();
  }

  if (!zhCNLoadPromise) {
    zhCNLoadPromise = import("./locales/zh-CN.json")
      .then((module) => {
        i18next.addResourceBundle(
          "zh-CN",
          "translation",
          module.default,
          true,
          true,
        );
      })
      .catch((error: unknown) => {
        throw error;
      })
      .finally(() => {
        zhCNLoadPromise = null;
      });
  }

  return zhCNLoadPromise;
}
