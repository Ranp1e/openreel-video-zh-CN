import { describe, expect, it } from "vitest";
import { BUILTIN_TEMPLATES, TemplateEngine } from "./template-engine";
import { TEMPLATE_CATEGORIES } from "../types/template";
import { EDITING_TEMPLATE_CATEGORIES } from "../editing-templates/categories";
import { BUILT_IN_EDITING_TEMPLATES } from "../editing-templates/built-in-templates";
import {
  SOCIAL_MEDIA_CATEGORY_INFO,
  SOCIAL_MEDIA_PRESETS,
} from "../types/scriptable-template";

describe("Templates & categories social cleanup", () => {
  it("excludes social media templates from BUILTIN_TEMPLATES and retains general templates", () => {
    const ids = BUILTIN_TEMPLATES.map((t) => t.id);
    const categories = new Set<string>(BUILTIN_TEMPLATES.map((t) => t.category));

    expect(ids).toContain("builtin-blank");
    expect(ids).toContain("builtin-intro-title");
    expect(ids).toContain("builtin-lower-third");
    expect(ids).toContain("builtin-slideshow");

    expect(ids).not.toContain("builtin-youtube-intro");
    expect(ids).not.toContain("builtin-tiktok-promo");
    expect(ids).not.toContain("builtin-instagram-reel");
    expect(ids).not.toContain("builtin-youtube-shorts");
    expect(ids).not.toContain("builtin-quote-card");
    expect(ids).not.toContain("builtin-product-promo");
    expect(ids).not.toContain("builtin-countdown");

    expect(categories.has("social-media")).toBe(false);
    expect(categories.has("youtube")).toBe(false);
    expect(categories.has("tiktok")).toBe(false);
    expect(categories.has("instagram")).toBe(false);
  });

  it("excludes social categories from TEMPLATE_CATEGORIES and retains custom", () => {
    const ids = TEMPLATE_CATEGORIES.map((c) => c.id);
    expect(ids).toEqual([
      "business",
      "personal",
      "slideshow",
      "intro-outro",
      "lower-third",
      "motion",
      "custom",
    ]);
  });

  it("excludes social and social-hooks from editing templates and categories", () => {
    const categoryIds = EDITING_TEMPLATE_CATEGORIES.map((c) => c.id as string);
    expect(categoryIds).not.toContain("social");
    expect(categoryIds).not.toContain("social-hooks");

    for (const recipe of BUILT_IN_EDITING_TEMPLATES) {
      expect(recipe.category as string).not.toBe("social");
      expect(recipe.category as string).not.toBe("social-hooks");
    }
  });

  it("removes social platform items from SOCIAL_MEDIA_CATEGORY_INFO while keeping SOCIAL_MEDIA_PRESETS for deep links", () => {
    const infoIds = SOCIAL_MEDIA_CATEGORY_INFO.map((c) => c.id);
    expect(infoIds).toEqual([
      "intro",
      "outro",
      "promo",
      "lower-third",
      "slideshow",
      "custom",
    ]);
    expect(SOCIAL_MEDIA_PRESETS["youtube-video"]).toMatchObject({
      width: 1920,
      height: 1080,
      frameRate: 30,
    });
  });

  it("applies general built-in templates cleanly", () => {
    const engine = new TemplateEngine();
    const introTemplate = BUILTIN_TEMPLATES.find(
      (t) => t.id === "builtin-intro-title",
    );
    expect(introTemplate).toBeDefined();

    const result = engine.applyTemplate(introTemplate!, {
      title: { type: "text", value: "Opening Title" },
    });
    expect(result.project.name).toBe("Intro Title - Copy");
    expect(result.textClips.some((c) => c.text === "Opening Title")).toBe(true);
  });
});
