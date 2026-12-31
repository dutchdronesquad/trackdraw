import type { EditorTool } from "@/lib/editor/tool-registry";
import type { Shape } from "@/lib/types";

export type DockMode =
  "idle" | "draw" | "place" | "multi" | "line" | "obstacle";

/** The dock always follows the editor state, so it can never disagree with it. */
export function getDockMode({
  activeTool,
  multiSelect,
  selected,
}: {
  activeTool: EditorTool;
  multiSelect: boolean;
  selected: readonly Shape[];
}): DockMode {
  if (activeTool === "polyline") return "draw";
  if (activeTool !== "select" && activeTool !== "grab") return "place";
  if (multiSelect || selected.length > 1) return "multi";
  if (!selected.length) return "idle";
  return selected[0].kind === "polyline" ? "line" : "obstacle";
}

/** Room the canvas leaves for the resting dock, in CSS pixels. */
export const DOCK_SPACE = { bottom: 44, right: 72 };
