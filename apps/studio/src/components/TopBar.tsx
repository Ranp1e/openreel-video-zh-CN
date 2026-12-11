import { Logo } from "./Logo";
import { Menubar } from "./Menubar";
import type { View, ProjectState } from "../App";
import { useTranslation } from "react-i18next";
import { LanguageSelector } from "@openreel/i18n/react";

export function TopBar({ project, view, onHome }: { project: ProjectState; view: View; onHome: () => void }) {
  const { t } = useTranslation();
  return (
    <header className="flex h-10 items-center gap-3 border-b border-zinc-800 bg-zinc-950 px-4 text-xs text-zinc-300">
      <button type="button" onClick={onHome} className="flex items-center gap-2">
        <Logo size={16} className="text-zinc-300" />
        <span className="text-zinc-500">{t("Studio")}</span>
      </button>
      {view !== "hub" && <span className="text-zinc-700">›</span>}
      {view !== "hub" && <span>{t(project.name)}</span>}
      <div className="ml-auto flex items-center gap-2">
        <LanguageSelector className="h-6 rounded border border-zinc-700 bg-zinc-900 px-1 text-[11px] text-zinc-300" />
        <Menubar view={view} />
      </div>
    </header>
  );
}
