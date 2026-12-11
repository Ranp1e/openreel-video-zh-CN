import "@testing-library/jest-dom/vitest";

Object.defineProperty(window.navigator, "language", {
  configurable: true,
  writable: true,
  value: "en-US",
});

Object.defineProperty(window.navigator, "languages", {
  configurable: true,
  writable: true,
  value: ["en-US"],
});

await import("@openreel/i18n");
