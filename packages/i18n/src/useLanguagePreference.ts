import { useCallback, useEffect, useRef, useState } from "react";
import {
  detectInitialLanguage,
  ensureLocaleLoaded,
  i18n,
  normalizeLanguage,
  type LanguageCode,
} from "./index";

const SETTINGS_STORAGE_KEY = "openreel-settings";

function persistLanguage(language: LanguageCode): void {
  if (typeof window === "undefined") return;

  let settings: { version: number; state: Record<string, unknown> } = {
    version: 7,
    state: {},
  };
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as {
        version?: number;
        state?: Record<string, unknown>;
      };
      if (parsed && typeof parsed === "object") {
        settings = {
          version: parsed.version ?? 7,
          state: parsed.state ?? {},
        };
      }
    }
  } catch {
    // Keep the default settings shape when persisted data is unreadable.
  }

  settings.state.language = language;
  window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
}

export function useLanguagePreference(): readonly [
  LanguageCode,
  (language: LanguageCode) => Promise<void>,
] {
  const [language, setLanguage] = useState<LanguageCode>(detectInitialLanguage);
  const requestRef = useRef(0);

  const applyLanguage = useCallback(
    async (next: LanguageCode, shouldPersist: boolean) => {
      const normalized = normalizeLanguage(next);
      const request = ++requestRef.current;
      setLanguage(normalized);
      if (shouldPersist) {
        persistLanguage(normalized);
      }

      try {
        await ensureLocaleLoaded(normalized);
        if (request !== requestRef.current) return;
        await i18n.changeLanguage(normalized);
      } catch {
        if (request !== requestRef.current) return;
        setLanguage("en");
        if (shouldPersist) {
          persistLanguage("en");
        }
        await i18n.changeLanguage("en");
      }
    },
    [],
  );

  const changeLanguage = useCallback(
    (next: LanguageCode) => applyLanguage(next, true),
    [applyLanguage],
  );

  useEffect(() => {
    const initial = detectInitialLanguage();
    void applyLanguage(initial, false);
  }, [applyLanguage]);

  return [language, changeLanguage] as const;
}

export { LanguageSelector } from "./LanguageSelector";
