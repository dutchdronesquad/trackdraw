import { Spinner } from "@/components/ui/spinner";
import { useTranslations } from "use-intl";

export function Loading3D() {
  const t = useTranslations("editor");

  return (
    <div
      role="status"
      className="text-foreground bg-canvas pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 text-xs"
    >
      <Spinner className="size-5" />
      {t("shell.loading3d")}
    </div>
  );
}
