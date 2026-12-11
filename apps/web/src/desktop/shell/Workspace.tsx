import type { JSX } from "react";
import { lazy, Suspense } from "react";
import { EditorBootstrapGate } from "../editor/EditorBootstrapGate";
import { useTranslation } from "react-i18next";

const EditPage = lazy(() =>
  import("../pages/EditPage").then((module) => ({ default: module.EditPage })),
);
export function Workspace(): JSX.Element {
  const { t } = useTranslation();
  return (
    <div className="flex h-full min-h-0 flex-col bg-bg text-fg" data-testid="desktop-workspace">
      <EditorBootstrapGate>
        <Suspense fallback={<div className="grid h-full place-items-center text-sm text-fg-muted">{t("Loading…")}</div>}>
          <div className="min-h-0 flex-1">
            <EditPage />
          </div>
        </Suspense>
      </EditorBootstrapGate>
    </div>
  );
}
