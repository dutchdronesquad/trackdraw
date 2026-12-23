import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { padPitch, startPads } from "@/lib/track/start-pads";
import { getShapeTimingMarker, getTimingMarkerColor } from "@/lib/track/timing";
import type { StartFinishShape } from "@/lib/types";

// Use the same batched deck, lane numbers and launch markings in Studio and MP4s.
export function startPadMesh(shape: StartFinishShape, selected = false) {
  const {
    width: w,
    depth: d,
    angle,
    slots,
    center,
    spacing,
  } = startPads(shape);
  const marker = getShapeTimingMarker(shape);
  const accent = selected
    ? "#60a5fa"
    : marker
      ? getTimingMarkerColor(marker)
      : (shape.color ?? "#f59e0b");
  const parts: THREE.BufferGeometry[] = [];
  const white = "#f1f6fc";
  for (const i of slots.keys()) {
    const x = (i - 1.5) * spacing;
    function add(g: THREE.BufferGeometry, color: string, tilted = true) {
      if (tilted) g.rotateX(-padPitch).translate(0, center.y, 0);
      const rgb = new THREE.Color(color);
      const colors = new THREE.BufferAttribute(
        new Float32Array(g.attributes.position.count * 3),
        3
      );
      for (let j = 0; j < colors.count; j++)
        colors.setXYZ(j, rgb.r, rgb.g, rgb.b);
      g.setAttribute("color", colors);
      parts.push(g.translate(x, 0, 0));
    }
    function bar(
      px: number,
      pz: number,
      width: number,
      depth: number,
      color: string,
      yaw = 0
    ) {
      add(
        new THREE.BoxGeometry(w * width, 0.002, d * depth)
          .rotateY(yaw)
          .translate(px * w, 0.001, pz * d),
        color
      );
    }
    // Thin non-slip deck over an open, triangulated folding stand.
    const dark = "#131b27";
    const rail = "#617185";
    const back = d * 0.4 * Math.cos(padPitch);
    const height = center.y + d * 0.4 * Math.sin(padPitch) - 0.035;
    for (const sign of [-1, 1]) {
      const legX = sign * w * 0.39;
      const frontHeight = center.y - d * 0.4 * Math.sin(padPitch) - 0.025;
      add(
        new THREE.BoxGeometry(0.032, frontHeight, 0.032).translate(
          legX,
          frontHeight / 2,
          -back
        ),
        rail,
        false
      );
      add(
        new THREE.BoxGeometry(0.035, 0.025, back * 2.35).translate(
          legX,
          0.018,
          0
        ),
        dark,
        false
      );
      add(
        new THREE.BoxGeometry(0.028, height, 0.028).translate(
          legX,
          height / 2,
          back
        ),
        rail,
        false
      );
      add(
        new THREE.BoxGeometry(0.024, Math.hypot(height, back * 1.58), 0.024)
          .rotateX(Math.atan2(back * 1.58, height))
          .translate(legX, height / 2, back * 0.21),
        accent,
        false
      );
      for (const end of [-1, 1]) {
        add(
          new THREE.BoxGeometry(0.057, 0.025, 0.085).translate(
            legX,
            0.0125,
            end * back
          ),
          dark,
          false
        );
      }
      add(
        new THREE.BoxGeometry(w * 0.055, 0.037, d).translate(
          sign * w * 0.474,
          -0.021,
          0
        ),
        accent
      );
    }
    add(
      new THREE.BoxGeometry(0.78 * w, 0.025, 0.026).translate(0, 0.038, back),
      rail,
      false
    );
    add(new THREE.BoxGeometry(w, 0.034, d).translate(0, -0.022, 0), dark);
    add(
      new THREE.BoxGeometry(w * 0.89, 0.008, d * 0.99).translate(0, -0.004, 0),
      "#303e4e"
    );
    add(
      new THREE.RingGeometry(w * 0.305, w * 0.325, 48)
        .rotateX(-Math.PI / 2)
        .translate(0, 0.001, 0),
      white
    );
    for (const side of [-1, 1]) {
      bar(0.46 * side, 0, 0.065, 0.98, accent);
      bar(0.135 * side, -0.36, 0.3, 0.05, accent, side * -0.42);
      bar(0.31 * side, 0.36, 0.15, 0.035, white);
    }
    // Seven-segment stencil at the rear edge.
    const glyph = ["bc", "abged", "abgcd", "fgbc"][i];
    for (const [j, key] of Array.from("agd").entries())
      if (glyph.includes(key)) bar(0, 0.29 + 0.078 * j, 0.12, 0.021, white);
    for (const [j, key] of Array.from("fbec").entries())
      if (glyph.includes(key))
        bar(
          j % 2 ? 0.054 : -0.054,
          0.33 + 0.078 * Math.floor(j / 2),
          0.026,
          0.067,
          white
        );
  }
  const mesh = new THREE.Mesh(
    mergeGeometries(parts),
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.72,
      metalness: 0.1,
    })
  );
  mesh.position.set(shape.x, 0, shape.y);
  mesh.rotation.y = -angle;
  mesh.receiveShadow = mesh.castShadow = true;
  return mesh;
}
export function addStartFinishSceneShapes(
  shape: StartFinishShape,
  scene: THREE.Scene
) {
  scene.add(startPadMesh(shape));
}
