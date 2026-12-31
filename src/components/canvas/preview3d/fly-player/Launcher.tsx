import { useTranslations } from "use-intl";
import { Clapperboard, RectangleGoggles, Wind } from "lucide-react";
import { s } from "./context";

/** Where the player will appear, with the ways to start it. */
export function FlyPlayerLauncher({
  hasPath,
  raised = false,
  docked = false,
  onFpv,
  onCinematic,
}: {
  hasPath: boolean;
  /** Stay clear of the navigation at the bottom of the mobile layout. */
  raised?: boolean;
  /** The canvas ends below the rounded top of the editor dock. */
  docked?: boolean;
  onFpv: () => void;
  onCinematic?: () => void;
}) {
  const t = useTranslations("editor.preview3dOverlay");
  const place = (docked && "docked") || (raised && "raised");
  if (!hasPath)
    return <p className={s("launch surface hint", place)}>{t("drawRoute")}</p>;
  if (!onCinematic)
    return (
      <div className={s("launch surface", place)}>
        <button type="button" className={s("start")} onClick={onFpv}>
          <Wind aria-hidden="true" />
          {t("flyThrough")}
        </button>
      </div>
    );
  return (
    <div
      role="group"
      aria-label={t("flyThrough")}
      className={s("launch surface", place)}
    >
      <span className="@max-[520px]/preview:hidden!">
        <Wind aria-hidden="true" />
        {t("flyThrough")}
      </span>
      <button type="button" onClick={onFpv}>
        <RectangleGoggles aria-hidden="true" />
        {t("race.fpv")}
      </button>
      <button type="button" className={s("start")} onClick={onCinematic}>
        <Clapperboard aria-hidden="true" />
        {t("race.cinematic")}
      </button>
    </div>
  );
}
