import { describe, expect, it } from "vitest";
import * as THREE from "three";
import {
  raceLineHeightColor,
  raceLinePalette,
  raceLineStrokes,
} from "@/lib/track/race-line-color";
import { colorRaceLineTube } from "@/lib/track/race-line-color-3d";
import {
  createDefaultDesign,
  normalizeDesign,
  serializeDesign,
  parseDesign,
  getDesignShapes,
} from "@/lib/track/design";
import { decodeDesign, encodeDesign } from "@/lib/share";
import { polylineToSvg } from "@/lib/export/svg/polyline";
import type { PolylineShape } from "@/lib/types";
const path: PolylineShape = {
  id: "line",
  kind: "polyline",
  rotation: 0,
  x: 0,
  y: 0,
  color: "#ff0044",
  points: [
    { x: 0, y: 0, z: 1 },
    { x: 8, y: 0, z: 4 },
  ],
};
describe("Race Line appearance", () => {
  it("uses the full local range, clamps overshoot and keeps flat lines blue", () => {
    expect([0, 1, 2.5, 4, 5].map((z) => raceLineHeightColor(z, 1, 4))).toEqual([
      "#2465f5",
      "#2465f5",
      "#8b5cf6",
      "#f97316",
      "#f97316",
    ]);
    expect(raceLineHeightColor(3, 3, 3)).toBe("#2465f5");
  });
  it("renders old lines by height without replacing their stored color on JSON and share round trips", () => {
    const design = normalizeDesign({
      ...serializeDesign(createDefaultDesign()),
      shapes: [path],
    });
    for (const copy of [
      parseDesign(JSON.parse(JSON.stringify(serializeDesign(design)))),
      decodeDesign(encodeDesign(design)),
    ]) {
      const saved = getDesignShapes(copy!)[0] as PolylineShape;
      expect(saved.color).toBe(path.color);
      expect(raceLinePalette(saved)(1)).toBe("#2465f5");
      const svg = polylineToSvg(saved, 20);
      expect(svg).toContain("#f97316");
      expect(svg).not.toContain(path.color);
    }
  });
  it("matches the projected stroke, SVG/PNG and every vertex of a 3D ring", () => {
    const line = path;
    const [stroke] = raceLineStrokes(line, 20);
    const curve = new THREE.LineCurve3(
      new THREE.Vector3(0, 1.3, 0),
      new THREE.Vector3(8, 4.3, 0)
    );
    const tube = new THREE.TubeGeometry(curve, 2, 0.1, 6);
    colorRaceLineTube(tube, line, 0.3);
    const attr = tube.getAttribute("color");
    const svg = polylineToSvg(line, 20);
    [stroke.from, stroke.mid, stroke.to].forEach((color, ring) => {
      expect(svg).toContain(color);
      for (let i = 0; i < 7; i++)
        expect(
          "#" +
            new THREE.Color()
              .fromBufferAttribute(attr, ring * 7 + i)
              .getHexString()
        ).toBe(color);
    });
    tube.dispose();
  });
});
