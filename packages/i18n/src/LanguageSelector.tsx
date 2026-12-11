import type { JSX } from "react";
import { useTranslation } from "react-i18next";
import { SUPPORTED_LANGUAGES, type LanguageCode } from "./index";
import { useLanguagePreference } from "./useLanguagePreference";

export function LanguageSelector({
  className,
}: {
  className?: string;
}): JSX.Element {
  const { t } = useTranslation();
  const [language, changeLanguage] = useLanguagePreference();

  return (
    <select
      aria-label={t("Language")}
      className={className}
      value={language}
      onChange={(event) => {
        void changeLanguage(event.target.value as LanguageCode);
      }}
    >
      {SUPPORTED_LANGUAGES.map(({ code, label }) => (
        <option key={code} value={code}>
          {label}
        </option>
      ))}
    </select>
  );
}
