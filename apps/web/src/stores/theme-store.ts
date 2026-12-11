import { create } from "zustand";
import { persist } from "zustand/middleware";

export type ThemeMode = "light" | "dark" | "auto";

interface ThemeState {
  mode: ThemeMode;
  isDark: boolean;
  setMode: (mode: ThemeMode) => void;
  toggleTheme: () => void;
}

const isDesktopPlatform = (): boolean =>
  typeof window !== "undefined" && window.openreel?.platform === "desktop";

const syncDocumentTheme = (isDark: boolean, isDesktop: boolean): void => {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  if (isDesktop) {
    root.classList.add("openreel-desktop", "dark");
    root.dataset.theme = "dark";
    return;
  }
  if (isDark) {
    root.classList.add("dark");
    root.dataset.theme = "dark";
  } else {
    root.classList.remove("dark");
    root.dataset.theme = "light";
  }
};

const getSystemTheme = (): "light" | "dark" => {
  if (typeof window === "undefined") return "dark";
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
};

const calculateIsDark = (mode: ThemeMode): boolean => {
  if (isDesktopPlatform()) {
    return true;
  }
  if (mode === "auto") {
    return getSystemTheme() === "dark";
  }
  return mode === "dark";
};

const initialDesktop = isDesktopPlatform();
if (initialDesktop) {
  syncDocumentTheme(true, true);
}

export const useThemeStore = create<ThemeState>()(
  persist(
    (set, get) => ({
      mode: initialDesktop ? "dark" : "light",
      isDark: initialDesktop,

      setMode: (mode: ThemeMode) => {
        const isDesktop = isDesktopPlatform();
        const nextMode: ThemeMode = isDesktop ? "dark" : mode;
        const isDark = isDesktop ? true : calculateIsDark(nextMode);
        set({ mode: nextMode, isDark });
        syncDocumentTheme(isDark, isDesktop);
      },

      toggleTheme: () => {
        if (isDesktopPlatform()) {
          get().setMode("dark");
          return;
        }
        const currentMode = get().mode;
        const nextMode: ThemeMode =
          currentMode === "light"
            ? "dark"
            : currentMode === "dark"
              ? "auto"
              : "light";
        get().setMode(nextMode);
      },
    }),
    {
      name: "openreel-theme",
      onRehydrateStorage: () => (state) => {
        if (state) {
          const isDesktop = isDesktopPlatform();
          if (isDesktop) {
            state.mode = "dark";
            state.isDark = true;
            syncDocumentTheme(true, true);
            return;
          }
          const isDark = calculateIsDark(state.mode);
          state.isDark = isDark;
          syncDocumentTheme(isDark, false);
        }
      },
    },
  ),
);

if (typeof window !== "undefined") {
  const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");

  mediaQuery.addEventListener("change", (e) => {
    if (isDesktopPlatform()) return;
    const state = useThemeStore.getState();
    if (state.mode === "auto") {
      const isDark = e.matches;
      useThemeStore.setState({ isDark });
      syncDocumentTheme(isDark, false);
    }
  });
}
