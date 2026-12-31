import { expect, it } from "vitest";
import { getDockMode } from "@/lib/editor/mobile/dock-mode";
import type { Shape } from "@/lib/types";

const gate = { id: "gate", kind: "gate" } as Shape;
const line = { id: "line", kind: "polyline" } as Shape;
const mode = (
  selected: Shape[] = [],
  activeTool: Parameters<typeof getDockMode>[0]["activeTool"] = "select",
  multiSelect = false
) => getDockMode({ activeTool, multiSelect, selected });

it("follows the active tool before the selection", () => {
  expect(mode([gate], "polyline")).toBe("draw");
  expect(mode([gate], "cone")).toBe("place");
});

it("shows the controls of the selection", () => {
  expect(mode()).toBe("idle");
  expect(mode([], "grab")).toBe("idle");
  expect(mode([gate])).toBe("obstacle");
  expect(mode([line])).toBe("line");
  expect(mode([gate, line])).toBe("multi");
  expect(mode([], "select", true)).toBe("multi");
});
