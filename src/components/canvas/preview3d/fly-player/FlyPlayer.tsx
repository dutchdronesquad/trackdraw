import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type RefObject,
} from "react";
import { useTranslations } from "use-intl";
import { Pause, Play, X } from "lucide-react";
import { playhead, useFlythroughPlayback } from "@/store/flythrough-playback";
import { useEditor } from "@/store/editor";
import type { FlyCamera } from "../race-camera";
import {
  FlyPlayerProvider,
  initialPanel,
  s,
  useFly,
  type Panel,
  type Tray,
} from "./context";
import { Deck } from "./Deck";
import { Hairline, useMarks } from "./LapLine";
import { PlayerButton } from "./parts";
import { RATES, type FlyPlayerState } from "./useFlyPlayer";

const REST_AFTER = 2600;
const DRAG_DISTANCE = 6;
const cameraKeys: Record<string, FlyCamera> = {
  "1": "fpv",
  "2": "director",
  "3": "follow",
  "4": "orbit",
  "5": "top",
};

function isTyping(target: EventTarget | null) {
  return (
    target instanceof Element &&
    !!target.closest("input, textarea, select, [contenteditable=true]")
  );
}

type Message = { text: string; back?: boolean; id: number };

/** The controls of both fly-through modes, on top of the 3D view in `host`. */
export function FlyPlayer({
  player,
  host,
  active,
  onExit,
}: {
  player: FlyPlayerState;
  host: RefObject<HTMLElement | null>;
  active: boolean;
  onExit: () => void;
}) {
  const t = useTranslations("editor.preview3dOverlay");
  const title = useEditor((state) => state.track.design.title);
  const [panel, set] = useState<Panel>(initialPanel);
  const setPanel = useCallback(
    (next: Partial<Panel>) => set((current) => ({ ...current, ...next })),
    []
  );
  const [message, setMessage] = useState<Message | null>(null);
  const say = useCallback(
    (text: string, back = false) =>
      setMessage((last) => ({ text, back, id: (last?.id ?? 0) + 1 })),
    []
  );

  // Name a camera when it takes over, unless its own button is in view.
  const [camera, setCamera] = useState(player.camera);
  if (camera !== player.camera) {
    setCamera(player.camera);
    const taken = message?.back && player.camera === "orbit";
    if (!taken && panel.tray !== "camera")
      say(t(`player.camera.${player.camera}`));
  }
  const [exports, setExports] = useState(player.exports);
  const [failed, setFailed] = useState(player.failed);
  if (exports !== player.exports) {
    setExports(player.exports);
    setPanel({ exported: true, tray: "export" });
  }
  if (failed !== player.failed) {
    setFailed(player.failed);
    if (player.failed) setPanel({ exported: false, tray: "export" });
  }

  const toggleTray = useCallback(
    (tray: Tray) =>
      set((current) => ({
        ...current,
        tray: current.tray === tray ? null : tray,
        exported: false,
      })),
    []
  );
  const toggleFull = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void host.current?.requestFullscreen?.().catch(() => {});
  }, [host]);
  useEffect(() => {
    const element = host.current;
    const change = () =>
      setPanel({ full: !!element && document.fullscreenElement === element });
    document.addEventListener("fullscreenchange", change);
    return () => {
      document.removeEventListener("fullscreenchange", change);
      if (element && document.fullscreenElement === element)
        void document.exitFullscreen();
    };
  }, [host, setPanel]);
  const hide = useCallback(() => {
    setPanel({ hidden: true, tray: null });
    say(
      window.matchMedia("(pointer: coarse)").matches
        ? t("player.hiddenTouch")
        : t("player.hidden")
    );
  }, [say, setPanel, t]);

  const context = useMemo(
    () => ({
      player,
      panel,
      setPanel,
      toggleTray,
      toggleFull,
      hide,
      exit: onExit,
      title,
    }),
    [player, panel, setPanel, toggleTray, toggleFull, hide, onExit, title]
  );
  return (
    <FlyPlayerProvider value={context}>
      <Stage host={host} active={active} message={message} say={say} />
    </FlyPlayerProvider>
  );
}

function Stage({
  host,
  active,
  message,
  say,
}: {
  host: RefObject<HTMLElement | null>;
  active: boolean;
  message: Message | null;
  say: (text: string, back?: boolean) => void;
}) {
  const { player, panel } = useFly();
  const root = useRef<HTMLDivElement>(null);
  const pulse = useRef<HTMLDivElement>(null);
  const flash = useCallback((play: boolean) => {
    const element = pulse.current;
    if (!element?.animate) return;
    element.dataset.play = String(play);
    element.animate(
      [
        { opacity: 0.9, scale: 0.85 },
        { opacity: 0, scale: 1.25 },
      ],
      { duration: 480, easing: "ease-out" }
    );
  }, []);
  const togglePlay = useCallback(() => {
    if (player.problem) return;
    player.setPlaying(!player.playing);
    flash(!player.playing);
  }, [flash, player]);
  usePointer({ host, root, say, togglePlay });
  useShortcuts({ root, active, say, togglePlay });

  const awake = panel.awake && !panel.hidden;
  return (
    <div
      ref={root}
      className={s("player")}
      data-fly-player
      data-awake={awake ? "" : undefined}
      data-hidden={panel.hidden ? "" : undefined}
    >
      <div className={s("shade")} />
      <CropFrame />
      <div ref={pulse} className={s("pulse")} aria-hidden="true">
        <Play />
        <Pause />
      </div>
      <Deck />
      <Hairline />
      <Note message={message} />
      <Help />
    </div>
  );
}

type Latest = {
  player: FlyPlayerState;
  panel: Panel;
  togglePlay: () => void;
};
/** Listeners on the page live as long as the player and read its last state. */
function useLatest(togglePlay: () => void) {
  const { player, panel } = useFly();
  const latest = useRef<Latest>({ player, panel, togglePlay });
  useEffect(() => {
    latest.current = { player, panel, togglePlay };
  });
  return latest;
}

/**
 * The controls rest while the lap plays and return on the first sign of
 * interest. A drag on the scene takes the camera, a click pauses.
 */
function usePointer({
  host,
  root,
  say,
  togglePlay,
}: {
  host: RefObject<HTMLElement | null>;
  root: RefObject<HTMLDivElement | null>;
  say: (text: string, back?: boolean) => void;
  togglePlay: () => void;
}) {
  const t = useTranslations("editor.preview3dOverlay");
  const { player, panel, setPanel } = useFly();
  const latest = useLatest(togglePlay);
  const wakeUp = useRef(() => {});
  const taken = t("player.taken");

  useEffect(() => {
    const element = host.current;
    if (!element) return;
    let timer = 0;
    let over = false;
    let dragging = false;
    let at = { x: 0, y: 0 };
    let down: { x: number; y: number; id: number; awake: boolean } | null =
      null;
    let touch = false;
    const onScene = (event: Event) => event.target instanceof HTMLCanvasElement;
    const controls = (event: Event) =>
      event.target instanceof Element && !!root.current?.contains(event.target);

    function rest() {
      const { player, panel } = latest.current;
      if (
        !player.playing ||
        player.problem ||
        player.video ||
        panel.tray ||
        panel.help ||
        over ||
        useFlythroughPlayback.getState().scrubbing ||
        root.current?.querySelector(":focus-visible, [data-player-menu=open]")
      )
        return later();
      setPanel({ awake: false });
    }
    function later() {
      window.clearTimeout(timer);
      timer = window.setTimeout(rest, REST_AFTER);
    }
    function wake() {
      const { panel } = latest.current;
      if (panel.hidden) return;
      if (!panel.awake) setPanel({ awake: true });
      later();
    }
    wakeUp.current = wake;

    function press(event: PointerEvent) {
      touch = event.pointerType !== "mouse";
      if (!onScene(event) || dragging) return;
      down = {
        x: event.clientX,
        y: event.clientY,
        id: event.pointerId,
        awake: latest.current.panel.awake,
      };
    }
    function move(event: PointerEvent) {
      if (
        down?.id === event.pointerId &&
        !dragging &&
        Math.hypot(event.clientX - down.x, event.clientY - down.y) >=
          DRAG_DISTANCE
      ) {
        dragging = true;
        const { player } = latest.current;
        if (
          player.racing &&
          player.view !== "orbit" &&
          !player.video &&
          !player.problem
        ) {
          player.grabRef.current = {
            pointerId: event.pointerId,
            pointerType: event.pointerType,
            isPrimary: event.isPrimary,
            clientX: event.clientX,
            clientY: event.clientY,
            button: 0,
            buttons: 1,
            bubbles: true,
            cancelable: true,
          };
          say(taken, true);
          player.setCamera("orbit");
        }
      }
      if (event.pointerType !== "mouse") return;
      if (Math.hypot(event.clientX - at.x, event.clientY - at.y) < 3) return;
      at = { x: event.clientX, y: event.clientY };
      over = controls(event);
      // Steering the camera is watching, not looking for buttons.
      if (dragging) {
        if (latest.current.panel.awake) setPanel({ awake: false });
      } else wake();
    }
    function release(event: PointerEvent) {
      if (down?.id !== event.pointerId) return;
      latest.current.player.grabRef.current = null;
      // The click that ends a drag must not count as a tap.
      window.setTimeout(() => {
        dragging = false;
        down = null;
      });
    }
    function click(event: MouseEvent) {
      if (!onScene(event) || dragging || !down) return;
      const { player, panel, togglePlay } = latest.current;
      if (player.video) return;
      if (panel.hidden) {
        setPanel({ hidden: false, awake: true });
        return later();
      }
      if (panel.tray) return setPanel({ tray: null });
      if (touch) {
        setPanel({ awake: !down.awake });
        return later();
      }
      togglePlay();
      wake();
    }
    function leave() {
      over = false;
      later();
    }
    function focus(event: FocusEvent) {
      if (controls(event)) wake();
    }
    function key(event: KeyboardEvent) {
      if (!event.metaKey && !event.ctrlKey && !isTyping(event.target)) wake();
    }
    // Before the shortcuts, which keep their keys to themselves.
    window.addEventListener("keydown", key, true);
    element.addEventListener("pointerdown", press, true);
    element.addEventListener("pointermove", move);
    element.addEventListener("click", click);
    element.addEventListener("pointerleave", leave);
    element.addEventListener("focusin", focus);
    window.addEventListener("pointerup", release, true);
    window.addEventListener("pointercancel", release, true);
    later();
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", key, true);
      element.removeEventListener("pointerdown", press, true);
      element.removeEventListener("pointermove", move);
      element.removeEventListener("click", click);
      element.removeEventListener("pointerleave", leave);
      element.removeEventListener("focusin", focus);
      window.removeEventListener("pointerup", release, true);
      window.removeEventListener("pointercancel", release, true);
    };
  }, [host, latest, root, say, setPanel, taken]);

  // Anything that changes what plays shows itself.
  useEffect(() => {
    wakeUp.current();
  }, [player.playing, player.racing, player.video, panel.tray, panel.hidden]);

  const cursor =
    !panel.awake || panel.hidden ? "none" : player.racing ? "grab" : "";
  useEffect(() => {
    const canvas = host.current?.querySelector("canvas");
    if (!canvas) return;
    canvas.style.cursor = cursor;
    return () => {
      canvas.style.cursor = "";
    };
  }, [cursor, host]);
}

function useShortcuts({
  root,
  active,
  say,
  togglePlay,
}: {
  root: RefObject<HTMLDivElement | null>;
  active: boolean;
  say: (text: string) => void;
  togglePlay: () => void;
}) {
  const t = useTranslations("editor.preview3dOverlay");
  const { setPanel, toggleTray, toggleFull, hide, exit } = useFly();
  const marks = useMarks();
  const latest = useLatest(togglePlay);
  useEffect(() => {
    if (!active) return;
    function onKeyDown(event: KeyboardEvent) {
      const target = event.target instanceof Element ? event.target : null;
      if (
        event.defaultPrevented ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        isTyping(event.target)
      )
        return;
      // A dialog or menu of Studio itself keeps its own keys.
      const inside = !!target && !!root.current?.contains(target);
      if (!inside && target?.closest("[role=dialog], [role=menu]")) return;
      const { player, panel, togglePlay } = latest.current;
      const { seek, nudge } = useFlythroughPlayback.getState();
      const handled = () => {
        event.preventDefault();
        // Studio and the 2D plan listen for some of the same keys.
        event.stopImmediatePropagation();
      };
      const menu = root.current?.querySelector("[data-player-menu=open]");
      if (menu) {
        if (event.key !== "Escape") return;
        const trigger = menu.querySelector<HTMLElement>("[data-menu-trigger]");
        trigger?.click();
        trigger?.focus();
        return handled();
      }
      if (event.key === "Escape") {
        if (player.video) player.exportVideo(null);
        else if (panel.help) setPanel({ help: false });
        else if (panel.hidden) setPanel({ hidden: false });
        else if (panel.tray) setPanel({ tray: null });
        else if (panel.full) toggleFull();
        else exit();
        return handled();
      }
      if (player.video) return;
      const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
      if ((key === " " || key === "Enter") && target?.closest("button")) return;
      if (
        key.startsWith("Arrow") &&
        target?.closest("[role=slider]:not([data-lapline])")
      )
        return;

      const jump = (direction: 1 | -1) => {
        const at = playhead.progress;
        const next =
          direction > 0
            ? marks.find((mark) => mark.at > at + 0.012)
            : marks.filter((mark) => mark.at < at - 0.02).at(-1);
        seek(next?.at ?? 0);
      };
      const frame = (direction: 1 | -1) => {
        player.setPlaying(false);
        nudge(direction / 30);
      };
      const pace = (direction: 1 | -1) => {
        const next = RATES[RATES.indexOf(player.rate) + direction];
        if (next === undefined) return;
        player.patch({ rate: next });
        say(t("player.rateIs", { rate: String(next) }));
      };
      const actions: Record<string, () => void> = {
        " ": togglePlay,
        k: togglePlay,
        r: player.restart,
        ArrowRight: () => nudge(1),
        ArrowLeft: () => nudge(-1),
        "]": () => jump(1),
        "[": () => jump(-1),
        ".": () => frame(1),
        ",": () => frame(-1),
        ">": () => pace(1),
        "<": () => pace(-1),
        c: () => toggleTray("camera"),
        s: () => toggleTray("settings"),
        l: () => {
          player.patch({ guide: !player.guide });
          say(t(player.guide ? "player.raceLineOff" : "player.raceLineOn"));
        },
        f: toggleFull,
        h: () => (panel.hidden ? setPanel({ hidden: false }) : hide()),
        "?": () => setPanel({ help: !panel.help, tray: null }),
      };
      if (player.cinematic) {
        actions.e = () => toggleTray("export");
        if (player.racing)
          actions.t = () => {
            player.patch({ trails: !player.trails });
            say(t(player.trails ? "player.trailsOff" : "player.trailsOn"));
          };
        for (const [digit, camera] of Object.entries(cameraKeys))
          actions[digit] = () => player.setCamera(camera);
      }
      const action = actions[key];
      if (!action) return;
      handled();
      action();
    }
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [
    active,
    exit,
    hide,
    latest,
    marks,
    root,
    say,
    setPanel,
    t,
    toggleFull,
    toggleTray,
  ]);
}

/** One line about what just changed, gone before it is in the way. */
function Note({ message }: { message: Message | null }) {
  const t = useTranslations("editor.preview3dOverlay");
  const { player } = useFly();
  const [done, setDone] = useState(0);
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(
      () => setDone(message.id),
      message.back ? 4500 : 1700
    );
    return () => clearTimeout(timer);
  }, [message]);
  const show = !!message && done !== message.id;
  return (
    <div
      className={s("note surface")}
      role="status"
      data-show={show ? "" : undefined}
    >
      {message?.text}
      {message?.back && player.camera === "orbit" && (
        <button
          type="button"
          className={s("link")}
          tabIndex={show ? 0 : -1}
          onClick={() => player.setCamera("director")}
        >
          {t("player.backToDirector")}
        </button>
      )}
    </div>
  );
}

function CropFrame() {
  const { player, panel } = useFly();
  if (panel.tray !== "export" && !player.video) return null;
  const [a, b] = panel.shape.split(":").map(Number);
  return (
    <div className={s("crop")} aria-hidden="true">
      <i style={{ "--r": a / b } as CSSProperties} />
    </div>
  );
}

function Help() {
  const t = useTranslations("editor.preview3dOverlay");
  const { player, panel, setPanel } = useFly();
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (panel.help) root.current?.querySelector("button")?.focus();
  }, [panel.help]);
  if (!panel.help) return null;
  const race = player.cinematic;
  const groups: [string, [string[], string][]][] = [
    [
      t("player.help.playback"),
      [
        [[t("player.key.space")], t("player.help.play")],
        [["R"], t("player.restart")],
        [["←", "→"], t("player.help.second")],
        [["[", "]"], t("player.help.obstacle")],
        [[",", "."], t("player.help.frame")],
        [["<", ">"], t("player.help.rate")],
      ],
    ],
    [
      t("camera"),
      [
        ...(race
          ? Object.entries(cameraKeys).map(
              ([key, camera]): [string[], string] => [
                [key],
                camera === "fpv" ? t("race.fpv") : t(`player.camera.${camera}`),
              ]
            )
          : []),
        [["C"], t("player.help.camera")],
      ],
    ],
    [
      t("player.help.picture"),
      [
        ...(race ? ([[["T"], t("race.trails")]] as [string[], string][]) : []),
        [["L"], t("player.raceLine")],
        [["H"], t("player.hide")],
        [["F"], t("player.fullscreen")],
        [["S"], t("player.settings")],
        ...(race
          ? ([[["E"], t("player.export")]] as [string[], string][])
          : []),
        [[t("exitShortcut")], t("player.help.back")],
      ],
    ],
  ];
  const close = () => setPanel({ help: false });
  return (
    <div
      ref={root}
      className={s("help")}
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <div
        className={s("surface")}
        role="dialog"
        aria-label={t("player.shortcuts")}
      >
        <header>
          <h2>{t("player.shortcuts")}</h2>
          <PlayerButton
            className="small noTip"
            icon={X}
            label={t("player.close")}
            onClick={close}
          />
        </header>
        <div className={s("keysheet")}>
          {groups.map(([name, rows]) => (
            <section key={name}>
              <h3>{name}</h3>
              <dl>
                {rows.map(([keys, action]) => (
                  <div key={action}>
                    <dt>{action}</dt>
                    <dd>
                      {keys.map((key) => (
                        <kbd key={key}>{key}</kbd>
                      ))}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
