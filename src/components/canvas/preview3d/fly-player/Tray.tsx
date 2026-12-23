import { useEffect, useRef, useState } from "react";
import { useTranslations } from "use-intl";
import {
  Clapperboard,
  Download,
  Drone,
  Grid2x2,
  Keyboard,
  Orbit,
  RectangleGoggles,
  UsersRound,
  Video,
  X,
  type LucideIcon,
} from "lucide-react";
import { useIsTouchDevice } from "@/hooks/use-mobile";
import { useMeasurementUnitSystem } from "@/hooks/useMeasurementUnitSystem";
import { DEFAULT_FPV_SETTINGS, FPV_LIMITS } from "@/lib/track/fpv-settings";
import { findLocation } from "@/lib/track/locations";
import {
  formatFlythroughTime,
  playhead,
  useFlythroughPlayback,
} from "@/store/flythrough-playback";
import { useFpvSettings } from "@/store/fpv-settings";
import { useEnvironmentMode, usePresentationStore } from "@/store/presentation";
import { formatFpvSpeed } from "../fpv-settings-controls";
import type { FlyCamera, RaceView } from "../race-camera";
import {
  s,
  useFly,
  type Tray as TrayName,
  type VideoQuality,
  type VideoShape,
} from "./context";
import { LinePicker } from "./Deck";
import {
  PlayerButton,
  PlayerSegment,
  PlayerSlider,
  PlayerToggle,
} from "./parts";
import { showPreview } from "./previews";
import { PACK } from "./useFlyPlayer";

export const cameraIcons: Record<FlyCamera, LucideIcon> = {
  fpv: RectangleGoggles,
  director: Clapperboard,
  follow: Video,
  orbit: Orbit,
  top: Grid2x2,
};
const raceCameras: RaceView[] = ["director", "follow", "orbit", "top"];

function LiveView({ camera, every }: { camera: FlyCamera; every: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!canvas.current) return;
    return showPreview({
      canvas: canvas.current,
      camera,
      at: () => playhead.progress,
      every,
    });
  }, [camera, every]);
  return (
    <span className={s("view")}>
      <canvas ref={canvas} width={384} height={216} />
    </span>
  );
}

function RaceCameras() {
  const t = useTranslations("editor.preview3dOverlay");
  const { player, setPanel } = useFly();
  const touch = useIsTouchDevice();
  return (
    <div className={s("tiles")} role="group" aria-label={t("player.cameras")}>
      {raceCameras.map((id, index) => {
        const Icon = cameraIcons[id];
        return (
          <button
            key={id}
            type="button"
            className={s("tile")}
            aria-label={t(`player.camera.${id}`)}
            aria-pressed={player.camera === id}
            aria-keyshortcuts={String(index + 2)}
            onClick={() => {
              player.setCamera(id);
              // On a phone the tray covers the picture you just asked for.
              if (touch) setPanel({ tray: null });
            }}
          >
            <LiveView camera={id} every={touch ? 700 : 420} />
            <span className={s("cap")}>
              <Icon aria-hidden="true" />
              <b>{t(`player.camera.${id}`)}</b>
              <kbd>{index + 2}</kbd>
            </span>
            <small>{t(`player.cameraNote.${id}`)}</small>
          </button>
        );
      })}
    </div>
  );
}

function PilotCamera() {
  const t = useTranslations("editor.preview3dOverlay");
  const { settings, update } = useFpvSettings();
  const { fov, uptilt, bankingEnabled } = DEFAULT_FPV_SETTINGS;
  const changed =
    settings.fov !== fov ||
    settings.uptilt !== uptilt ||
    settings.bankingEnabled !== bankingEnabled;
  return (
    <div className={s("cols pilot")}>
      <div className={s("lens")}>
        <LiveView camera="fpv" every={120} />
      </div>
      <div className={s("col")}>
        {(["fov", "uptilt"] as const).map((key) => (
          <PlayerSlider
            key={key}
            label={t(key)}
            text={`${settings[key]}°`}
            value={settings[key]}
            min={FPV_LIMITS[key].min}
            max={FPV_LIMITS[key].max}
            onChange={(value) => update({ [key]: value })}
          />
        ))}
      </div>
      <div className={s("col")}>
        <PlayerToggle
          label={t("banking")}
          note={t("player.bankingNote")}
          on={settings.bankingEnabled}
          onChange={(on) => update({ bankingEnabled: on })}
        />
        <button
          type="button"
          className={s("link")}
          disabled={!changed}
          onClick={() => update({ fov, uptilt, bankingEnabled })}
        >
          {t("player.resetLens")}
        </button>
      </div>
    </div>
  );
}

const scenes = [
  { id: "design", label: "environmentGrid" },
  { id: "outdoor", label: "environmentDaylight" },
  { id: "hall", label: "environmentSportsHall" },
] as const;

function Environment() {
  const t = useTranslations("editor.preview3dOverlay");
  const mode = useEnvironmentMode();
  const setMode = usePresentationStore((state) => state.setMode);
  // A location belongs to the project and sets the field, so it stays put here.
  const venue = findLocation(mode);
  return (
    <div className={s("field")} role="group" aria-label={t("environment")}>
      <span>{t("environment")}</span>
      <div className={s("scenes")}>
        {venue ? (
          <p>
            {venue.thumbnail && <img src={venue.thumbnail} alt="" />}
            {venue.name}
          </p>
        ) : (
          scenes.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              aria-pressed={mode === id}
              onClick={() => setMode(id)}
            >
              <img src={`/assets/environments/${id}.webp`} alt="" />
              {t(label)}
            </button>
          ))
        )}
      </div>
    </div>
  );
}

function Settings() {
  const t = useTranslations("editor.preview3dOverlay");
  const { player, setPanel, toggleTray } = useFly();
  const { cinematic, racing } = player;
  const { unitSystem } = useMeasurementUnitSystem();
  const speed = useFpvSettings((state) => state.settings.speedMps);
  const update = useFpvSettings((state) => state.update);
  const nets = usePresentationStore((state) => state.safetyNets);
  const setNets = usePresentationStore((state) => state.setSafetyNets);
  const hasNets =
    findLocation(useEnvironmentMode())?.aids.includes("safetyNets");
  return (
    <div className={s("cols")}>
      <div className={s("col")}>
        {cinematic && (
          <PlayerSegment
            label={t("player.drones")}
            value={player.count}
            disabled={!racing}
            options={[
              { value: 1, text: t("player.one"), icon: Drone },
              { value: PACK, text: t("player.four"), icon: UsersRound },
            ]}
            onPick={(count) => player.patch({ count })}
          />
        )}
        <PlayerSlider
          label={t("speedMps")}
          text={formatFpvSpeed(speed, unitSystem, t)}
          value={speed}
          min={FPV_LIMITS.speedMps.min}
          max={FPV_LIMITS.speedMps.max}
          onChange={(speedMps) => update({ speedMps })}
        />
      </div>
      <div className={s("col")}>
        {cinematic && (
          <PlayerToggle
            label={t("race.trails")}
            note={racing ? undefined : t("player.raceOnly")}
            shortcut="T"
            disabled={!racing}
            on={player.trails}
            onChange={(trails) => player.patch({ trails })}
          />
        )}
        <PlayerToggle
          label={t("player.raceLine")}
          note={t("player.raceLineNote")}
          shortcut="L"
          on={player.guide}
          onChange={(guide) => player.patch({ guide })}
        />
        {hasNets && (
          <PlayerToggle
            label={t("safetyNets")}
            on={nets}
            onChange={(on) => setNets(on)}
          />
        )}
        {player.lines.length > 1 && (
          <div className={s("field onlyNarrow")}>
            <span>{t("player.flyAlong")}</span>
            <LinePicker />
          </div>
        )}
      </div>
      <div className={s("col wide")}>
        <Environment />
        <div className={s("foot")}>
          {cinematic && (
            <button
              type="button"
              className={s("link onlyNarrow")}
              onClick={() => toggleTray("export")}
            >
              <Download aria-hidden="true" />
              {t("player.export")}
            </button>
          )}
          <button
            type="button"
            className={s("link keys")}
            onClick={() => setPanel({ help: true, tray: null })}
          >
            <Keyboard aria-hidden="true" />
            {t("player.shortcuts")}
          </button>
        </div>
      </div>
    </div>
  );
}

const shapes: VideoShape[] = ["16:9", "1:1", "9:16"];
const qualities: VideoQuality[] = ["720p", "1080p", "4K"];
const shortSide = { "720p": 720, "1080p": 1080, "4K": 2160 };

function videoSize(shape: VideoShape, quality: VideoQuality) {
  const [a, b] = shape.split(":").map(Number);
  const short = shortSide[quality];
  return a >= b
    ? { width: (short * a) / b, height: short }
    : { width: short, height: (short * b) / a };
}

function ExportVideo() {
  const t = useTranslations("editor.preview3dOverlay");
  const { player, panel, setPanel } = useFly();
  const touch = useIsTouchDevice();
  const { shape, quality, exported } = panel;
  const durationSeconds = useFlythroughPlayback(
    (state) => state.durationSeconds
  );
  const openingSeconds = useFlythroughPlayback((state) => state.openingSeconds);
  const size = videoSize(shape, quality);
  const fps = touch ? 30 : 60;
  return (
    <div className={s("cols")}>
      <div className={s("col")}>
        <PlayerSegment
          label={t("player.shape")}
          value={shape}
          options={shapes.map((value) => ({ value, text: value }))}
          onPick={(value) => setPanel({ shape: value })}
        />
        <PlayerSegment
          label={t("player.quality")}
          value={quality}
          // Encoding 4K needs more memory than phones give to a page.
          options={(touch ? qualities.slice(0, 2) : qualities).map((value) => ({
            value,
            text: value,
          }))}
          onPick={(value) => setPanel({ quality: value })}
        />
      </div>
      <div className={s("col wide summary")}>
        <p>
          <b>
            {exported
              ? t("player.exported")
              : t("player.exportFrom", {
                  camera: t(`player.camera.${player.camera}`),
                })}
          </b>
        </p>
        <p>
          {t("player.exportDetails", {
            duration: formatFlythroughTime(
              (durationSeconds ?? 0) + openingSeconds
            ),
            width: String(size.width),
            height: String(size.height),
            fps,
          })}{" "}
          {player.camera === "orbit" && t("player.exportOrbit")}
        </p>
        {player.failed ? (
          <p role="alert" className={s("alert")}>
            {t("player.failed")}
          </p>
        ) : (
          <p className={s("quiet")}>{t("player.exportFrame")}</p>
        )}
      </div>
      <div className={s("col end")}>
        <button
          type="button"
          className={s("primary")}
          disabled={!!player.problem}
          onClick={() => {
            setPanel({ tray: null, exported: false });
            player.exportVideo({ ...size, fps });
          }}
        >
          <Download aria-hidden="true" />
          {exported ? t("player.exportAgain") : t("player.exportLap")}
        </button>
      </div>
    </div>
  );
}

/** One slot for every secondary control. Its height is fixed, so switching never moves the deck. */
export function Tray() {
  const t = useTranslations("editor.preview3dOverlay");
  const { player, panel, setPanel } = useFly();
  const { tray } = panel;
  // Keep the content in place while the slot closes over it.
  const [last, setLast] = useState<TrayName | null>(tray);
  if (tray && tray !== last) setLast(tray);
  useEffect(() => {
    if (tray) return;
    const timer = setTimeout(() => setLast(null), 320);
    return () => clearTimeout(timer);
  }, [tray]);
  const show = tray ?? last;
  const fpv = player.camera === "fpv";
  const title =
    show === "camera"
      ? fpv
        ? t("player.pilotCamera")
        : t("camera")
      : show === "settings"
        ? t("player.settings")
        : t("player.export");
  return (
    <div className={s("tray")} data-open={tray ? "" : undefined} inert={!tray}>
      <div className={s("trayIn")}>
        {show && (
          <section aria-label={title} key={show + String(fpv)}>
            <header>
              <h2>{title}</h2>
              <PlayerButton
                className="small noTip"
                icon={X}
                label={t("player.close")}
                onClick={() => setPanel({ tray: null })}
              />
            </header>
            <div className={s("trayBody")}>
              {show === "camera" ? (
                fpv ? (
                  <PilotCamera />
                ) : (
                  <RaceCameras />
                )
              ) : show === "settings" ? (
                <Settings />
              ) : (
                <ExportVideo />
              )}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
