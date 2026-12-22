// @vitest-environment happy-dom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { InventorySection } from "@/components/inspector/sections/InventorySection";
import { normalizeDesign } from "@/lib/track/design";
import type { InventoryProfile } from "@/lib/types";
import { shapesTranslate } from "../../helpers/shapes-translate";

const emptyStock: InventoryProfile = {
  gate: 0,
  ladder: 0,
  divegate: 0,
  startfinish: 0,
  flag: 0,
  cone: 0,
  barrier: 0,
  gymbench: 0,
  vaultingbox: 0,
  tunnel: 0,
};

function gate(id: string, x: number) {
  return {
    id,
    kind: "gate" as const,
    x,
    y: 0,
    rotation: 0,
    width: 2,
    height: 2,
  };
}

function createDesign(inventory: Partial<InventoryProfile>) {
  return normalizeDesign({
    id: "design-inventory",
    version: 1,
    title: "Inventory",
    description: "",
    tags: [],
    authorName: "",
    inventory: { ...emptyStock, ...inventory },
    field: { width: 60, height: 40, origin: "tl", gridStep: 1, ppm: 20 },
    shapes: [
      gate("gate-1", 0),
      gate("gate-2", 4),
      gate("gate-3", 8),
      { id: "flag-1", kind: "flag", x: 0, y: 6, rotation: 0, radius: 0.25 },
    ],
    createdAt: "2026-12-16T10:00:00.000Z",
    updatedAt: "2026-12-16T10:00:00.000Z",
  });
}

function renderInventory(inventory: Partial<InventoryProfile>) {
  const updateInventory = vi.fn();
  render(
    <InventorySection
      design={createDesign(inventory)}
      tShapes={shapesTranslate}
      updateInventory={updateInventory}
    />
  );
  return { updateInventory };
}

describe("InventorySection", () => {
  afterEach(() => {
    cleanup();
  });

  it("lists placed types first and summarizes the shortage", () => {
    renderInventory({ gate: 2, flag: 4 });

    expect(screen.getByText("1 short")).toBeTruthy();
    expect(screen.getByText("3 in layout · 1 short")).toBeTruthy();
    expect(screen.getByText("1 in layout")).toBeTruthy();
    expect(screen.queryByLabelText("Cone in stock")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Show 8 other types" }));
    expect(screen.getByLabelText("Cone in stock")).toBeTruthy();
  });

  it("shows buildable once the stock covers the layout", () => {
    renderInventory({ gate: 3, flag: 1 });

    expect(screen.getByText("Buildable")).toBeTruthy();
    expect(screen.queryByText(/short/)).toBeNull();
  });

  it("keeps shortage warnings off until stock is entered", () => {
    renderInventory({});

    expect(screen.getByText("3 in layout")).toBeTruthy();
    expect(screen.queryByText("Buildable")).toBeNull();
    expect(screen.queryByText(/short/)).toBeNull();
  });

  it("updates stock with the stepper and the count field", () => {
    const { updateInventory } = renderInventory({ gate: 2, flag: 4 });

    fireEvent.click(
      screen.getByRole("button", { name: "Add one Gate to stock" })
    );
    expect(updateInventory).toHaveBeenLastCalledWith(
      expect.objectContaining({ gate: 3, flag: 4 })
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Remove one Flag from stock" })
    );
    expect(updateInventory).toHaveBeenLastCalledWith(
      expect.objectContaining({ gate: 2, flag: 3 })
    );

    const field = screen.getByLabelText("Gate in stock");
    fireEvent.focus(field);
    fireEvent.change(field, { target: { value: "12" } });
    fireEvent.blur(field);
    expect(updateInventory).toHaveBeenLastCalledWith(
      expect.objectContaining({ gate: 12 })
    );
  });
});
