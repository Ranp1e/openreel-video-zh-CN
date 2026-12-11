import { describe, it, expect } from "vitest";
import { buildMenuTemplate } from "../src/main/app-menu";
import { detectDesktopLanguage, normalizeLanguage } from "@openreel/i18n/src/node";

describe("buildMenuTemplate", () => {
  it("includes the app menu first on mac and not on others", () => {
    const mac = buildMenuTemplate("darwin");
    expect(mac[0].label).toBe("OpenReel");
    const win = buildMenuTemplate("win32");
    expect(win[0].label).toBe("File");
  });
  it("has File/Edit/View/Window/Help groups", () => {
    const labels = buildMenuTemplate("win32").map((m) => m.label);
    for (const l of ["File", "Edit", "View", "Window", "Help"]) expect(labels).toContain(l);
  });
  it("File>New uses CmdOrCtrl+N", () => {
    const file = buildMenuTemplate("win32").find((m) => m.label === "File");
    const item = file?.submenu?.find((s) => s.label === "New Project");
    expect(item?.accelerator).toBe("CmdOrCtrl+N");
  });
  it("exposes settings with the platform shortcut", () => {
    const macApp = buildMenuTemplate("darwin")[0];
    expect(macApp.submenu?.find((item) => item.actionId === "settings")?.accelerator)
      .toBe("Cmd+,");

    const windowsEdit = buildMenuTemplate("win32").find(
      (menu) => menu.label === "Edit",
    );
    expect(
      windowsEdit?.submenu?.find((item) => item.actionId === "settings")
        ?.accelerator,
    ).toBe("Ctrl+,");
  });

  it("localizes display labels without changing stable ids or shortcuts", () => {
    const file = buildMenuTemplate("win32", "zh-CN")[0];
    expect(file.label).toBe("File");
    expect(file.displayLabel).toBe("文件");

    const newProject = file.submenu?.find((item) => item.actionId === "newProject");
    expect(newProject?.label).toBe("New Project");
    expect(newProject?.displayLabel).toBe("新建项目");
    expect(newProject?.accelerator).toBe("CmdOrCtrl+N");
  });

  it("localizes top-level and macOS menu labels for Chinese vs English", () => {
    const winZh = buildMenuTemplate("win32", "zh-CN").map((item) => item.displayLabel);
    expect(winZh).toEqual(["文件", "编辑", "视图", "窗口", "帮助"]);

    const winEn = buildMenuTemplate("win32", "en").map((item) => item.displayLabel);
    expect(winEn).toEqual(["File", "Edit", "View", "Window", "Help"]);

    const macZh = buildMenuTemplate("darwin", "zh-CN");
    expect(macZh[0].displayLabel).toBe("OpenReel");
    expect(macZh[0].submenu?.find((item) => item.actionId === "settings")?.displayLabel).toBe(
      "设置…",
    );
    expect(macZh[0].submenu?.find((item) => item.role === "quit")?.displayLabel).toBe("退出");
  });
});

describe("detectDesktopLanguage", () => {
  it("detects zh-CN for Chinese locales and falls back to en otherwise", () => {
    expect(detectDesktopLanguage("zh-CN")).toBe("zh-CN");
    expect(detectDesktopLanguage("zh-Hans-CN")).toBe("zh-CN");
    expect(detectDesktopLanguage("zh-TW")).toBe("zh-CN");
    expect(detectDesktopLanguage("zh_HK")).toBe("zh-CN");
    expect(detectDesktopLanguage("zh")).toBe("zh-CN");
    expect(detectDesktopLanguage(["zh-CN", "en-US"])).toBe("zh-CN");
    expect(detectDesktopLanguage(["", "zh-Hans"])).toBe("zh-CN");

    expect(detectDesktopLanguage("en-US")).toBe("en");
    expect(detectDesktopLanguage("ja-JP")).toBe("en");
    expect(detectDesktopLanguage(["en-US", "zh-CN"])).toBe("en");
    expect(detectDesktopLanguage([])).toBe("en");
    expect(detectDesktopLanguage("")).toBe("en");
    expect(detectDesktopLanguage(null)).toBe("en");
    expect(detectDesktopLanguage(undefined)).toBe("en");
  });

  it("normalizes arbitrary language values consistently with renderer i18n", () => {
    expect(normalizeLanguage("zh-Hans")).toBe("zh-CN");
    expect(normalizeLanguage("zh_CN")).toBe("zh-CN");
    expect(normalizeLanguage("en-US")).toBe("en");
    expect(normalizeLanguage(null)).toBe("en");
  });
});
