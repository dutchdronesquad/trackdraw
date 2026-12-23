// @vitest-environment happy-dom
import React, { useLayoutEffect, useRef } from "react";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FlyPlayer } from "@/components/canvas/preview3d/fly-player/FlyPlayer";
import { FlyPlayerLauncher } from "@/components/canvas/preview3d/fly-player/Launcher";
import { useFlyPlayer } from "@/components/canvas/preview3d/fly-player/useFlyPlayer";
import { playhead, useFlythroughPlayback } from "@/store/flythrough-playback";
import { useFpvSettings } from "@/store/fpv-settings";
import type { PolylineShape } from "@/lib/types";

const line: PolylineShape = {
  kind: "polyline",
  id: "a",
  x: 0,
  y: 0,
  rotation: 0,
  points: [
    { x: 0, y: 0 },
    { x: 40, y: 0 },
  ],
};
const field = { width: 60, height: 40, ppm: 20, origin: "tl", gridStep: 1 };

type Player = ReturnType<typeof useFlyPlayer>;
let player: Player;
function Harness({
  shapes = [line],
  active = true,
  cinematic = true,
}: {
  shapes?: PolylineShape[];
  active?: boolean;
  cinematic?: boolean;
}) {
  const host = useRef<HTMLDivElement>(null);
  const current = useFlyPlayer({
    shapes,
    field: field as Parameters<typeof useFlyPlayer>[0]["field"],
    speedMps: 7,
    hasPath: true,
    active,
    cinematic,
  });
  useLayoutEffect(() => {
    player = current;
  });
  return (
    <div ref={host}>
      <canvas data-testid="scene" />
      {current.open ? (
        <FlyPlayer
          player={current}
          host={host}
          active={active}
          onExit={current.close}
        />
      ) : (
        <FlyPlayerLauncher
          hasPath
          onFpv={current.startFpv}
          onCinematic={cinematic ? current.startCinematic : undefined}
        />
      )}
    </div>
  );
}
const button = (name: string | RegExp) =>
  screen.getAllByRole("button", { name })[0];
const pressed = (name: string) => button(name).getAttribute("aria-pressed");
const key = (name: string) => fireEvent.keyDown(document.body, { key: name });

beforeEach(() => {
  useFlythroughPlayback.getState().reset();
});
afterEach(cleanup);

describe("Fly-through player", () => {
  it("offers both ways to fly, or explains what is missing", () => {
    const fpv = vi.fn();
    const race = vi.fn();
    const view = render(
      <FlyPlayerLauncher hasPath onFpv={fpv} onCinematic={race} />
    );
    fireEvent.click(button("Cinematic race"));
    expect(race).toHaveBeenCalledOnce();
    expect(fpv).not.toHaveBeenCalled();
    fireEvent.click(button("FPV"));
    expect(fpv).toHaveBeenCalledOnce();
    view.rerender(<FlyPlayerLauncher hasPath onFpv={fpv} />);
    fireEvent.click(button("Fly-Through"));
    expect(fpv).toHaveBeenCalledTimes(2);
    view.rerender(<FlyPlayerLauncher hasPath={false} onFpv={fpv} />);
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByText(/Draw the route/)).toBeTruthy();
  });

  it("keeps playing at the same place when switching between FPV and race", () => {
    render(<Harness />);
    fireEvent.click(button("Cinematic race"));
    expect(pressed("Cinematic race")).toBe("true");
    expect(player.simulation?.count).toBe(4);
    playhead.progress = 0.4;
    fireEvent.click(button("FPV"));
    expect(pressed("FPV")).toBe("true");
    expect(player.handoffRef.current?.progress).toBe(0.4);
    expect(player.flight.playing).toBe(true);
    expect(player.simulation).toBeNull();
    key(" ");
    expect(button("Play")).toBeTruthy();
    fireEvent.click(button("Cinematic race"));
    expect(player.playing).toBe(false);
  });

  it("changes cameras, drones and effects from one deck", () => {
    render(<Harness />);
    fireEvent.click(button("Cinematic race"));
    fireEvent.click(button(/^Camera: Director/));
    fireEvent.click(button("Top view"));
    expect(player.view).toBe("top");
    key("4");
    expect(player.view).toBe("orbit");
    key("s");
    expect(screen.getByRole("region", { name: "Settings" })).toBeTruthy();
    fireEvent.click(button("One"));
    expect(player.simulation?.count).toBe(1);
    key("t");
    expect(player.simulation?.trails).toBe(false);
    fireEvent.click(screen.getByRole("switch", { name: "Race Line" }));
    expect(player.simulation?.guide).toBe(false);
    key(">");
    expect(player.rate).toBe(1.5);
    key("e");
    fireEvent.click(button("9:16"));
    fireEvent.click(button("720p"));
    fireEvent.click(button("Export lap"));
    expect(player.video).toMatchObject({ width: 720, height: 1280 });
    expect(player.playing).toBe(false);
    key("Escape");
    expect(player.video).toBeNull();
  });

  it("takes one step back at a time with Escape", () => {
    render(<Harness />);
    fireEvent.click(button("Cinematic race"));
    key("c");
    fireEvent.click(button("Playback speed"));
    expect(screen.getByRole("menu")).toBeTruthy();
    key("Escape");
    expect(screen.queryByRole("menu")).toBeNull();
    expect(button(/^Camera:/).getAttribute("aria-expanded")).toBe("true");
    key("Escape");
    expect(button(/^Camera:/).getAttribute("aria-expanded")).toBe("false");
    key("?");
    expect(screen.getByRole("dialog")).toBeTruthy();
    key("Escape");
    expect(screen.queryByRole("dialog")).toBeNull();
    key("Escape");
    expect(button("FPV")).toBeTruthy();
    expect(player.open).toBe(false);
  });

  it("keeps its shortcuts away from Studio and from text fields", () => {
    const studio = vi.fn();
    window.addEventListener("keydown", studio);
    render(
      <>
        <input aria-label="Title" />
        <Harness />
      </>
    );
    key("h");
    expect(studio).toHaveBeenCalledOnce();
    fireEvent.click(button("Cinematic race"));
    key("t");
    expect(studio).toHaveBeenCalledOnce();
    fireEvent.keyDown(screen.getByRole("textbox"), { key: "t" });
    expect(studio).toHaveBeenCalledTimes(2);
    expect(player.trails).toBe(false);
    window.removeEventListener("keydown", studio);
  });

  it("gives you the camera when you drag the race, and pauses on a click", () => {
    render(<Harness />);
    fireEvent.click(button("Cinematic race"));
    const scene = screen.getByTestId("scene");
    const at = (x: number) => ({
      pointerId: 1,
      pointerType: "mouse",
      clientX: x,
      clientY: 10,
      bubbles: true,
    });
    fireEvent.pointerDown(scene, at(10));
    fireEvent.pointerMove(scene, at(12));
    expect(player.view).toBe("director");
    fireEvent.pointerMove(scene, at(30));
    expect(player.view).toBe("orbit");
    expect(player.playing).toBe(true);
    fireEvent.pointerUp(scene, at(30));
    fireEvent.click(scene);
    expect(player.playing).toBe(true);
    fireEvent.click(button("Back to director"));
    expect(player.view).toBe("director");
  });

  it("explains a line that is too short to race", () => {
    render(<Harness shapes={[{ ...line, points: [line.points[0]] }]} />);
    fireEvent.click(button("Cinematic race"));
    expect(screen.getByRole("alert").textContent).toMatch(
      /two distinct points/
    );
    expect(screen.queryByRole("button", { name: "Play" })).toBeNull();
  });

  it("flies the chosen line and forgets the race when the view closes", () => {
    const shapes = [line, { ...line, id: "b", name: "Sprint" }];
    const snapshot = structuredClone(shapes);
    const view = render(<Harness shapes={shapes} />);
    fireEvent.click(button("Cinematic race"));
    fireEvent.click(button("Race Line"));
    fireEvent.click(screen.getByRole("menuitemradio", { name: /Sprint/ }));
    expect(player.simulation?.lineId).toBe("b");
    fireEvent.click(button("FPV"));
    expect(player.course?.line.id).toBe("b");
    fireEvent.click(button("Cinematic race"));
    view.rerender(<Harness shapes={shapes} active={false} />);
    view.rerender(<Harness shapes={shapes} />);
    expect(player.open).toBe(false);
    expect(player.lineId).toBe("");
    expect(shapes).toEqual(snapshot);
  });

  it("only flies FPV in a read-only view and shares its settings", () => {
    render(<Harness cinematic={false} />);
    fireEvent.click(button("Fly-Through"));
    expect(screen.queryByRole("button", { name: "Cinematic race" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Export video" })).toBeNull();
    key("2");
    expect(player.camera).toBe("fpv");
    key("c");
    const tray = screen.getByRole("region", { name: "Pilot camera" });
    fireEvent.click(within(tray).getByRole("switch", { name: "Banking" }));
    expect(useFpvSettings.getState().settings.bankingEnabled).toBe(false);
    fireEvent.click(within(tray).getByRole("button", { name: "Reset lens" }));
    expect(useFpvSettings.getState().settings.bankingEnabled).toBe(true);
  });
});
