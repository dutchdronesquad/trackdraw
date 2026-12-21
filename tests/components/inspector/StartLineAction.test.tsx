// @vitest-environment happy-dom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, it, expect } from "vitest";
import { getRaceLineProfile } from "@/lib/track/race-line-profile";
import {
  StartLineAction,
  StartSection,
} from "@/components/inspector/views/polyline/StartSection";
import { useEditor } from "@/store/editor";
import { createDefaultDesign } from "@/lib/track/design";
import { gateDraft, polylineDraft } from "../../helpers/editor-store";

afterEach(cleanup);

it("creates the dotted line from the pads and reopens it from either endpoint", () => {
  const gate = { ...gateDraft({ x: 10, y: 10 }), id: "gate" };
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
  fireEvent.click(
    screen.getByRole("button", { name: "Add dotted start line" })
  );
  expect(useEditor.getState().track.design.shapeById.lap).toMatchObject({
    startFinishId: "gate",
    leadIn: { padsId: "pads" },
  });
  expect(useEditor.getState().session.selection).toEqual(["lap"]);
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
  expect(screen.getAllByRole("textbox")).toEqual([
    screen.getByRole("textbox", { name: "Join before gate" }),
  ]);
});
