import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { i18n } from "../../../i18n";
import { useSettingsStore } from "../../../stores/settings-store";
import { GeneralPanel } from "./GeneralPanel";

async function resetToEnglish(): Promise<void> {
  useSettingsStore.getState().setLanguage("en");
  await waitFor(() => expect(i18n.language).toBe("en"));
}

describe("GeneralPanel language setting", () => {
  beforeEach(async () => {
    localStorage.clear();
    await resetToEnglish();
  });

  afterEach(async () => {
    cleanup();
    await resetToEnglish();
    localStorage.clear();
  });

  it("switches to zh-CN, rerenders, and persists the selection", async () => {
    render(<GeneralPanel />);

    const selector = screen.getByRole("combobox", { name: "Language" });
    expect(selector).toHaveValue("en");
    expect(screen.getByRole("option", { name: "English" })).toBeTruthy();
    expect(screen.getByRole("option", { name: "简体中文" })).toBeTruthy();

    fireEvent.change(selector, { target: { value: "zh-CN" } });

    await waitFor(() => {
      expect(i18n.language).toBe("zh-CN");
      expect(screen.getByRole("combobox", { name: "语言" })).toHaveValue(
        "zh-CN",
      );
    });

    expect(
      JSON.parse(localStorage.getItem("openreel-settings") ?? "{}").state
        .language,
    ).toBe("zh-CN");
    expect(screen.getByText("项目合成")).toBeInTheDocument();
  });
});
