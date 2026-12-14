import { useTranslations } from "use-intl";

export function UiPreviewNotice() {
  const t = useTranslations("common.uiPreview");
  return (
    <aside
      role="status"
      title={t("description")}
      className="pointer-events-none fixed right-2 bottom-2 z-[100] max-w-[calc(100vw-1rem)] rounded-md bg-amber-100 px-3 py-1.5 text-xs text-amber-950 shadow-sm"
    >
      {t("notice")}
    </aside>
  );
}
