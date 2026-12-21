// @vitest-environment happy-dom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, it, expect } from "vitest";
import { getRaceLineProfile } from "@/lib/track/race-line-profile";
import {
  StartLineAction,
  StartSection,
} from "@/components/inspector/views/polyline/StartSection";
import { useEditor } from "@/store/editor";
import {
  createDefaultDesign,
  serializeDesign,
  parseDesign,
} from "@/lib/track/design";
import { gateDraft, polylineDraft } from "../../helpers/editor-store";

afterEach(cleanup);

it.each([true, false])(
  "links pads to the timing gate without a join setting (already marked %s)",
  (marked) => {
    const gate = {
      ...gateDraft({ x: 10, y: 10 }),
      id: "gate",
      meta: marked ? { timing: { role: "start_finish" } } : undefined,
    };
    const pads = {
      kind: "startfinish",
      width: 3,
      x: 1,
      y: 5,
      rotation: 0,
      id: "pads",
    } as const;
    const lap = {
      ...polylineDraft({
        closed: true,
        points: [
          { x: 10, y: 10 },
          { x: 20, y: 10 },
          { x: 20, y: 18 },
          { x: 5, y: 18 },
        ],
      }),
      id: "lap",
    };
    const editor = useEditor.getState();
    editor.replaceDesign({
      ...createDefaultDesign(),
      shapeOrder: ["pads", "gate", "lap"],
      shapeById: { gate, pads, lap },
    });
    const view = render(<StartLineAction id="pads" />);
    if (!marked)
      fireEvent.click(
        screen.getByRole("button", { name: "Set as start/finish" })
      );
    expect(useEditor.getState().track.design.shapeById.lap).toMatchObject({
      startFinishId: "gate",
      leadIn: { padsId: "pads" },
    });
    for (const id of ["pads", "gate"]) {
      editor.setSelection([id]);
      view.rerender(<StartLineAction id={id} />);
      fireEvent.click(
        screen.getByRole("button", { name: "Edit dotted start line" })
      );
      expect(useEditor.getState().session.selection).toEqual(["lap"]);
    }

    const design = useEditor.getState().track.design;
    const line = design.shapeById.lap;
    if (line.kind !== "polyline") throw new Error("Missing Race Line");
    view.rerender(
      <StartSection
        design={design}
        line={line}
        profile={getRaceLineProfile(design, line)}
        unitSystem="metric"
      />
    );
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.getByText("Gate 1")).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: "Remove dotted start line" })
    );
    const removed = useEditor.getState().track.design;
    expect(removed.shapeById.lap).toMatchObject({
      leadIn: null,
      points: line.points,
    });
    expect(removed.shapeById.gate).toEqual(design.shapeById.gate);
    expect(removed.shapeById.pads).toEqual(design.shapeById.pads);
    const saved = JSON.parse(JSON.stringify(serializeDesign(removed)));
    editor.replaceDesign(parseDesign(saved)!);
    editor.nudgeShapes(["pads"], 1, 0);
    expect(useEditor.getState().track.design.shapeById.lap).toMatchObject({
      leadIn: null,
    });
    view.rerender(<StartLineAction id="pads" />);
    fireEvent.click(
      screen.getByRole("button", { name: "Restore dotted start line" })
    );
    expect(useEditor.getState().track.design.shapeById.lap).toMatchObject({
      startFinishId: "gate",
      leadIn: { padsId: "pads" },
    });
  }
);
