import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useProjectStore } from "../../../stores/project-store";
import { GeneralPanel } from "./GeneralPanel";

describe("GeneralPanel project frame rate", () => {
  const originalUpdateSettings = useProjectStore.getState().updateSettings;
  const originalProject = useProjectStore.getState().project;
  const updateSettings = vi.fn();

  beforeEach(() => {
    updateSettings.mockResolvedValue({ success: true });
    useProjectStore.setState({
      project: {
        ...originalProject,
        settings: { ...originalProject.settings, frameRate: 30 },
      },
      updateSettings: updateSettings as unknown as typeof originalUpdateSettings,
    });
  });

  afterEach(() => {
    cleanup();
    updateSettings.mockReset();
    useProjectStore.setState({
      project: originalProject,
      updateSettings: originalUpdateSettings,
    });
  });

  it("changes the project editing timebase to 60 fps", () => {
    render(<GeneralPanel />);

    const selector = screen.getByRole("combobox", {
      name: "Editing frame rate",
    });
    expect(selector).toHaveValue("30");
    expect(screen.getByRole("option", { name: "60 fps" })).toBeTruthy();

    fireEvent.change(selector, { target: { value: "60" } });

    expect(updateSettings).toHaveBeenCalledWith({ frameRate: 60 });
  });

  it("omits social platform branding and keeps preset cards and Apply button layout intact", () => {
    const { container } = render(<GeneralPanel />);

    expect(container.textContent).not.toMatch(/TikTok|Reels|YouTube/i);

    const presetCard = screen.getByRole("button", { name: "9:16 Vertical" });
    expect(presetCard.className).toContain("flex-col");
    const presetTexts = presetCard.querySelectorAll("span");
    expect(presetTexts.length).toBeGreaterThanOrEqual(2);
    expect(presetTexts[0].className).toContain("block");
    expect(presetTexts[1].className).toContain("block");

    const applyButton = screen.getByRole("button", { name: "Apply" });
    expect(applyButton.className).toContain("shrink-0");
    expect(applyButton.className).toContain("whitespace-nowrap");

    const widthField = screen
      .getByRole("spinbutton", { name: "Width" })
      .closest('[data-slot="toolcraft-number-input-control"]');
    expect(widthField?.className).toContain("flex-1");
  });
});
