import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { i18n } from "@openreel/i18n";
import { LanguageSelector } from "@openreel/i18n/react";

describe("shared LanguageSelector", () => {
  beforeEach(async () => {
    localStorage.clear();
    await i18n.changeLanguage("en");
  });

  afterEach(async () => {
    cleanup();
    await i18n.changeLanguage("en");
    localStorage.clear();
  });

  it("switches to zh-CN and persists the preference", async () => {
    render(<LanguageSelector />);

    const selector = screen.getByRole("combobox", { name: "Language" });
    expect(selector).toHaveValue("en");

    fireEvent.change(selector, { target: { value: "zh-CN" } });

    await waitFor(() => {
      expect(i18n.language).toBe("zh-CN");
      expect(selector).toHaveValue("zh-CN");
    });
    expect(
      JSON.parse(localStorage.getItem("openreel-settings") ?? "{}").state
        .language,
    ).toBe("zh-CN");
    expect(document.documentElement.lang).toBe("zh-CN");
  });

  it("restores a persisted zh-CN preference", async () => {
    localStorage.setItem(
      "openreel-settings",
      JSON.stringify({ version: 7, state: { language: "zh-CN" } }),
    );

    render(<LanguageSelector />);

    await waitFor(() => {
      expect(i18n.language).toBe("zh-CN");
      expect(screen.getByRole("combobox", { name: "语言" })).toHaveValue(
        "zh-CN",
      );
    });
  });
});
