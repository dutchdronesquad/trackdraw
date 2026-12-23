import { useState } from "react";
import { useTranslations } from "use-intl";
import {
  ChevronDown,
  Clapperboard,
  Download,
  EyeOff,
  Maximize,
  Minimize,
  Pause,
  Play,
  RectangleGoggles,
  RotateCcw,
  SlidersHorizontal,
  X,
} from "lucide-react";
import {
  formatFlythroughTime,
  useFlythroughPlayback,
} from "@/store/flythrough-playback";
import { useFpvSettings } from "@/store/fpv-settings";
import { s, useFly } from "./context";
import { LapLine, Time, TotalTime, useShots } from "./LapLine";
import { PlayerButton, PlayerMenu, Tip } from "./parts";
import { cameraIcons, Tray } from "./Tray";
import { RATES } from "./useFlyPlayer";

export function LinePicker() {
  const t = useTranslations("editor.preview3dOverlay");
  const { lines, course, setLine } = useFly().player;
  const speed = useFpvSettings((state) => state.settings.speedMps);
  if (!course) return null;
  const named = lines.map((line, index) => ({
    value: line.id,
    text: line.name || t("groundMarkers.route", { number: index + 1 }),
    note: formatFlythroughTime(line.length / speed),
  }));
  return (
    <PlayerMenu
      className="lines"
      label={t("player.raceLine")}
      value={course.line.id}
      options={named}
      onPick={setLine}
    >
      <span>{named.find(({ value }) => value === course.line.id)?.text}</span>
      <ChevronDown aria-hidden="true" />
    </PlayerMenu>
  );
}

function ModeSwitch() {
  const t = useTranslations("editor.preview3dOverlay");
  const { player } = useFly();
  if (!player.cinematic) return null;
  return (
    <div
      className={s("mode")}
      role="group"
      aria-label={t("player.mode")}
      data-at={player.racing ? 1 : 0}
    >
      <button
        type="button"
        aria-pressed={!player.racing}
        aria-label={t("race.fpv")}
        aria-keyshortcuts="1"
        onClick={() => player.setCamera("fpv")}
      >
        <RectangleGoggles aria-hidden="true" />
        {t("race.fpv")}
      </button>
      <button
        type="button"
        aria-pressed={player.racing}
        aria-label={t("race.cinematic")}
        onClick={() => {
          if (!player.racing) player.setCamera(player.view);
        }}
      >
        <Clapperboard aria-hidden="true" />
        <span className={s("long")}>{t("race.cinematic")}</span>
        <span className={s("short")}>{t("player.cinematicShort")}</span>
      </button>
    </div>
  );
}

/** Always says who has the camera, and for the director also which shot is on. */
function CameraButton() {
  const t = useTranslations("editor.preview3dOverlay");
  const { player, panel, toggleTray } = useFly();
  const { fov, uptilt } = useFpvSettings((state) => state.settings);
  const { camera } = player;
  const shots = useShots();
  const shot = useFlythroughPlayback((state) =>
    state.progress < 0
      ? "opening"
      : shots.find(({ end }) => state.progress < end)?.name
  );
  const Icon = cameraIcons[camera];
  const name = t(`player.camera.${camera}`);
  const detail =
    camera === "fpv"
      ? uptilt
        ? t("player.lensTilt", { fov, uptilt })
        : t("player.lens", { fov })
      : camera === "director"
        ? t(`player.shot.${shot ?? "trackside"}`)
        : camera === "follow"
          ? player.count > 1
            ? t("player.pack")
            : t("player.drone")
          : camera === "orbit"
            ? t("player.yours")
            : t("player.course");
  return (
    <button
      type="button"
      className={s("btn cam")}
      aria-label={t("player.cameraButton", { camera: name, detail })}
      aria-expanded={panel.tray === "camera"}
      aria-keyshortcuts="C"
      data-camera-button
      data-tip="above"
      onClick={() => toggleTray("camera")}
    >
      <Icon key={camera} aria-hidden="true" className={s("popIn")} />
      <span className={s("who")}>
        <b>{name}</b>
        <small key={detail}>{detail}</small>
      </span>
      <ChevronDown aria-hidden="true" className={s("caret")} />
      <Tip label={t("camera")} shortcut="C" />
    </button>
  );
}

function Playback() {
  const t = useTranslations("editor.preview3dOverlay");
  const { player } = useFly();
  const [turns, setTurns] = useState(0);
  return (
    <div className={s("left")}>
      <PlayerButton
        className="play"
        label={player.playing ? t("pause") : t("play")}
        shortcut={t("player.key.space")}
        keys="Space"
        onClick={() => player.setPlaying(!player.playing)}
      >
        <span className={s("swap")} data-on={player.playing ? "" : undefined}>
          <Play aria-hidden="true" />
          <Pause aria-hidden="true" />
        </span>
      </PlayerButton>
      <PlayerButton
        label={t("player.restart")}
        shortcut="R"
        onClick={() => {
          player.restart();
          setTurns(turns - 1);
        }}
      >
        <span className={s("spin")} style={{ rotate: `${turns * 360}deg` }}>
          <RotateCcw aria-hidden="true" />
        </span>
      </PlayerButton>
      <PlayerMenu
        className="speed"
        label={t("player.rate")}
        value={player.rate}
        options={RATES.map((rate) => ({ value: rate, text: `${rate}×` }))}
        onPick={(rate) => player.patch({ rate })}
      >
        <span className={s("num")}>{player.rate}×</span>
      </PlayerMenu>
    </div>
  );
}

function Rendering() {
  const t = useTranslations("editor.preview3dOverlay");
  const { player } = useFly();
  return (
    <div className={s("rendering")} role="status">
      <b className={s("num")}>{Math.round(player.rendered * 100)}%</b>
      <span>{t("player.rendering")}</span>
      <button
        type="button"
        className={s("link")}
        onClick={() => player.exportVideo(null)}
      >
        {t("player.cancel")}
      </button>
    </div>
  );
}

export function Deck() {
  const t = useTranslations("editor.preview3dOverlay");
  const { player, panel, toggleTray, toggleFull, hide, exit, title } = useFly();
  const rendering = !!player.video;
  return (
    <>
      <div className={s("top controls")}>
        <div className={s("lead")}>
          <PlayerButton
            icon={X}
            label={t("exitFlyThrough")}
            shortcut={t("exitShortcut")}
            keys="Escape"
            tip="below"
            onClick={exit}
          />
          <div className={s("title")}>
            <b>{title}</b>
            {player.lines.length > 1 && <LinePicker />}
          </div>
        </div>
        <div className={s("center")}>
          <ModeSwitch />
        </div>
        <div className={s("trail")}>
          <PlayerButton
            icon={EyeOff}
            label={t("player.hide")}
            shortcut="H"
            tip="left"
            onClick={hide}
          />
        </div>
      </div>
      <div
        className={s("deck controls surface")}
        role="group"
        aria-label={t("player.controls")}
        data-exporting={rendering ? "" : undefined}
      >
        <Tray />
        {player.problem ? (
          <p role="alert" className={s("problem")}>
            {t(`race.${player.problem}`)}
          </p>
        ) : (
          <div className={s("run")}>
            <Time />
            <LapLine />
            <TotalTime />
          </div>
        )}
        {rendering ? (
          <Rendering />
        ) : (
          <div className={s("row")}>
            {player.problem ? <div className={s("left")} /> : <Playback />}
            <div className={s("mid")}>
              <ModeSwitch />
            </div>
            <div className={s("right")}>
              <CameraButton />
              <PlayerButton
                icon={SlidersHorizontal}
                label={t("player.settings")}
                shortcut="S"
                expanded={panel.tray === "settings"}
                onClick={() => toggleTray("settings")}
              />
              {player.cinematic && (
                <PlayerButton
                  className="export"
                  icon={Download}
                  label={t("player.export")}
                  shortcut="E"
                  expanded={panel.tray === "export"}
                  onClick={() => toggleTray("export")}
                />
              )}
              <PlayerButton
                className="full"
                icon={panel.full ? Minimize : Maximize}
                label={
                  panel.full
                    ? t("player.leaveFullscreen")
                    : t("player.fullscreen")
                }
                shortcut="F"
                tip="end"
                onClick={toggleFull}
              />
            </div>
          </div>
        )}
      </div>
    </>
  );
}
