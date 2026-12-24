// @vitest-environment happy-dom
import { fireEvent, cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import {
  RaceLineOverlays,
  useRaceLineCurtain,
} from "@/components/canvas/preview3d/RaceLineOverlays";
import { useFlyThrough } from "@/components/canvas/preview3d/useFlyThrough";
import { usePresentationStore } from "@/store/presentation";
afterEach(() => {
  cleanup();
  usePresentationStore.getState().setRaceLineCurtain(true);
});
function Probe() {
  return <output>{String(useRaceLineCurtain())}</output>;
}
it.each([true, false])(
  "keeps the orbit curtain preference (%s) across flight, pause and return",
  (preferred) => {
    usePresentationStore.getState().setRaceLineCurtain(preferred);

    function Preview() {
      const flight = useFlyThrough(true, true);
      return (
        <RaceLineOverlays view={flight.flyMode ? "flight" : "orbit"}>
          <button onClick={flight.startFlyThrough}>Start</button>
          <button onClick={() => flight.setPlaying(false)}>Pause</button>
          <button onClick={flight.stopFlyThrough}>Stop</button>
          <button onClick={flight.releaseCamera}>Release</button>
          <Probe />
        </RaceLineOverlays>
      );
    }
    render(<Preview />);
    const visible = () => screen.getByRole("status").textContent === "true";
    expect(visible()).toBe(preferred);
    fireEvent.click(screen.getByText("Start"));
    expect(visible()).toBe(false);
    fireEvent.click(screen.getByText("Pause"));
    expect(visible()).toBe(false);
    fireEvent.click(screen.getByText("Stop"));
    expect(visible()).toBe(false);
    expect(usePresentationStore.getState().raceLineCurtain).toBe(preferred);
    fireEvent.click(screen.getByText("Release"));
    expect(visible()).toBe(preferred);
  }
);
it("keeps transparent output independent of the interactive view", () => {
  render(
    <>
      <RaceLineOverlays view="transparent">
        <Probe />
      </RaceLineOverlays>
      <RaceLineOverlays view="orbit">
        <Probe />
      </RaceLineOverlays>
    </>
  );
  expect(screen.getAllByRole("status").map((node) => node.textContent)).toEqual(
    ["false", "true"]
  );
});
