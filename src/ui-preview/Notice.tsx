import { useTranslations } from "use-intl";

export function UiPreviewNotice() {
  const t = useTranslations("common.uiPreview");
  return (
    // On a phone the bottom belongs to the editor dock, so the notice shows
    // below the header and leaves by itself.
    <aside
      role="status"
      title={t("description")}
      className="pointer-events-none fixed right-2 bottom-2 z-[100] max-w-[calc(100vw-1rem)] rounded-md bg-amber-100 px-3 py-1.5 text-xs text-amber-950 shadow-sm max-lg:top-16 max-lg:bottom-auto max-lg:animate-[ui-preview-notice_6s_ease-in_forwards]"
    >
      {t("notice")}
    </aside>
  );
}
