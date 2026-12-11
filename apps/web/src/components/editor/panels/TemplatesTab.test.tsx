import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { TemplateSummary } from "@openreel/core";
import { TemplatesTab } from "./TemplatesTab";
import { useEngineStore } from "../../../stores/engine-store";
import { useProjectStore } from "../../../stores/project-store";

const mockTemplates: TemplateSummary[] = [
  {
    id: "builtin-blank",
    name: "Blank Project",
    category: "personal",
    thumbnailUrl: null,
    placeholderCount: 0,
    duration: 0,
  },
  {
    id: "builtin-lower-third",
    name: "Lower Third",
    category: "lower-third",
    thumbnailUrl: null,
    placeholderCount: 2,
    duration: 5,
  },
  {
    id: "custom-user-template",
    name: "My Custom Template",
    category: "custom",
    thumbnailUrl: null,
    placeholderCount: 0,
    duration: 12,
  },
];

describe("TemplatesTab", () => {
  const applyTemplateMock = vi.fn(() => ({
    project: {
      ...useProjectStore.getState().project,
      name: "Applied Project",
    },
    missingPlaceholders: [],
    textClips: [],
  }));

  const loadTemplateMock = vi.fn(async (id: string) => ({
    id,
    name: "Lower Third",
    description: "",
    category: "lower-third" as const,
    thumbnailUrl: null,
    previewUrl: null,
    createdAt: 0,
    modifiedAt: 0,
    settings: { width: 1920, height: 1080, frameRate: 30, sampleRate: 48000, channels: 2 },
    timeline: { tracks: [], subtitles: [], duration: 5, markers: [] },
    placeholders: [],
    tags: [],
    version: "1.0.0",
  }));

  beforeEach(() => {
    vi.restoreAllMocks();
    useEngineStore.setState({
      getTemplateEngine: vi.fn(async () => ({
        initialize: vi.fn(async () => {}),
        listTemplates: vi.fn(async () => mockTemplates),
        loadTemplate: loadTemplateMock,
        applyTemplate: applyTemplateMock,
      })) as unknown as ReturnType<typeof useEngineStore.getState>["getTemplateEngine"],
    });
  });

  afterEach(() => {
    cleanup();
  });

  it("renders all general categories including Custom without social categories and uses auto-height cards", async () => {
    render(<TemplatesTab />);

    await waitFor(() => expect(screen.getByText("Blank Project")).toBeTruthy());

    expect(screen.getByRole("checkbox", { name: "Custom" })).toBeTruthy();
    expect(screen.queryByRole("checkbox", { name: "Social Media" })).toBeNull();
    expect(screen.queryByRole("checkbox", { name: "YouTube" })).toBeNull();
    expect(screen.queryByRole("checkbox", { name: "TikTok" })).toBeNull();
    expect(screen.queryByRole("checkbox", { name: "Instagram" })).toBeNull();

    const card = screen.getByRole("button", { name: "Lower Third" });
    expect(card.getAttribute("data-toolcraft-clickable-card")).toBe("");
    expect(card.className).toContain("h-auto");
    expect(card.className).toContain("overflow-hidden");
    expect(card.className).not.toContain("h-8");
    const thumb = card.querySelector(".aspect-video");
    expect(thumb?.className).toContain("overflow-hidden");
    expect(thumb?.className).toContain("shrink-0");
  });

  it("filters by custom category and confirms before replacing an existing timeline", async () => {
    useProjectStore.setState((state) => ({
      project: {
        ...state.project,
        timeline: {
          ...state.project.timeline,
          tracks: [
            {
              id: "t1",
              type: "video",
              name: "Video",
              clips: [],
              transitions: [],
              locked: false,
              hidden: false,
              muted: false,
              solo: false,
            },
          ],
        },
      },
    }));

    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(true);

    render(<TemplatesTab />);

    await waitFor(() => expect(screen.getByText("My Custom Template")).toBeTruthy());

    fireEvent.click(screen.getByRole("checkbox", { name: "Custom" }));
    expect(screen.getByText("My Custom Template")).toBeTruthy();
    expect(screen.queryByText("Blank Project")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "My Custom Template" }));

    await waitFor(() => expect(confirmSpy).toHaveBeenCalledWith(
      "Applying a template will replace your current project. Continue?",
    ));
    await waitFor(() => expect(loadTemplateMock).toHaveBeenCalledWith("custom-user-template"));
  });
});
