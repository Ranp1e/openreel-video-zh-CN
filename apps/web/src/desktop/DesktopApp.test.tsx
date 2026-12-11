import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { fireEvent, render } from "@testing-library/react";
import type React from "react";
import { Button } from "@astryxdesign/core/Button";

import { DesktopApp } from "./DesktopApp";
import { useProjectStore } from "../stores/project-store";
import type { ProjectState } from "../stores/project-store";
import { useUIStore } from "../stores/ui-store";
import { useSettingsStore } from "../stores/settings-store";
import { useThemeStore } from "../stores/theme-store";

vi.mock("../stores/project-store", () => ({
  useProjectStore: vi.fn(),
}));

vi.mock("./editor/EditorBootstrapGate", () => ({
  EditorBootstrapGate: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
}));

vi.mock("./pages/EditPage", () => ({
  EditPage: () => null,
}));

vi.mock("./editor/DesktopExportButton", () => ({
  DesktopExportButton: () => <Button label="Video Export" />,
}));

vi.mock("../components/editor/settings/SettingsDialog", () => ({
  SettingsDialog: () => <div data-testid="desktop-settings-dialog" />,
}));

const mockedUseProjectStore = vi.mocked(useProjectStore);

function mockHasProject(value: boolean): void {
  mockedUseProjectStore.mockImplementation((selector) =>
    selector({ hasOpenProject: value } as unknown as ProjectState),
  );
}

beforeEach(() => {
  const panels = useUIStore.getState().panels;
  useUIStore.setState({
    desktopPage: "edit",
    panels: {
      ...panels,
      agentChat: { ...panels.agentChat, visible: false },
    },
  });
  useSettingsStore.setState({ settingsOpen: false, settingsTab: "general" });
  (window as unknown as { openreel: unknown }).openreel = {
    platform: "desktop",
    win: { minimize: () => {}, toggleMaximize: () => {}, close: () => {}, isMaximized: async () => false },
  };
});
afterEach(() => {
  delete (window as unknown as { openreel?: unknown }).openreel;
  vi.clearAllMocks();
});

describe("DesktopApp", () => {
  it("applies the desktop theme class to its root and documentElement for portals", () => {
    mockHasProject(false);
    const { container, unmount } = render(<DesktopApp />);
    expect(container.querySelector(".openreel-desktop")).not.toBeNull();
    expect(document.documentElement.classList.contains("openreel-desktop")).toBe(true);
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(document.documentElement.dataset.theme).toBe("dark");
    unmount();
    expect(document.documentElement.classList.contains("openreel-desktop")).toBe(false);
  });

  it("shows the start screen and hides the workspace when no project is open", () => {
    mockHasProject(false);
    const { getByText, queryByTestId } = render(<DesktopApp />);
    expect(getByText("New Project")).toBeTruthy();
    expect(queryByTestId("desktop-workspace")).toBeNull();
  });

  it("renders the title bar and workspace when a project is open", () => {
    mockHasProject(true);
    const { getByText, getByTestId } = render(<DesktopApp />);
    expect(getByText("OpenReel")).toBeTruthy();
    expect(getByTestId("desktop-workspace")).toBeTruthy();
  });

  it("keeps video editing actions available for stale motion state", () => {
    mockHasProject(true);
    const editView = render(<DesktopApp />);
    expect(editView.getByRole("button", { name: "Video Export" })).toBeTruthy();
    editView.unmount();

    useUIStore.setState({ desktopPage: "motion" });
    const motionView = render(<DesktopApp />);
    expect(motionView.getByRole("button", { name: "Video Export" })).toBeTruthy();
    expect(motionView.getByRole("button", { name: "AI Editor" })).toBeTruthy();
  });

  it("toggles the AI Editor side panel from the desktop title bar", () => {
    mockHasProject(true);
    const view = render(<DesktopApp />);
    const button = view.getByRole("button", { name: "AI Editor" });

    expect(button).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(button);

    expect(useUIStore.getState().panels.agentChat.visible).toBe(true);
    expect(button).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(button);
    expect(useUIStore.getState().panels.agentChat.visible).toBe(false);
  });

  it("keeps settings reachable from the desktop title bar", () => {
    mockHasProject(false);
    const view = render(<DesktopApp />);

    fireEvent.click(view.getByRole("button", { name: "Settings" }));

    expect(useSettingsStore.getState().settingsOpen).toBe(true);
    expect(view.getByTestId("desktop-settings-dialog")).toBeTruthy();
  });

  it("forces dark theme mode and ignores stale light persistence on desktop", async () => {
    localStorage.setItem(
      "openreel-theme",
      JSON.stringify({ state: { mode: "light", isDark: false }, version: 0 }),
    );
    useThemeStore.getState().setMode("light");
    expect(useThemeStore.getState().mode).toBe("dark");
    expect(useThemeStore.getState().isDark).toBe(true);

    await useThemeStore.persist.rehydrate();
    expect(useThemeStore.getState().mode).toBe("dark");
    expect(useThemeStore.getState().isDark).toBe(true);
    expect(document.documentElement.classList.contains("openreel-desktop")).toBe(true);
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(document.documentElement.dataset.theme).toBe("dark");

    localStorage.removeItem("openreel-theme");
    document.documentElement.classList.remove("openreel-desktop", "dark");
    delete document.documentElement.dataset.theme;
  });
});
