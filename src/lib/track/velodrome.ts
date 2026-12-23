import * as THREE from "three";
import {
  bankPoint,
  alkmaarNets,
  pillarOffset,
  straightAngle,
  concourseHeight,
  trackWidth,
} from "./alkmaar";
import {
  roofHeight,
  roofPanels,
  eave,
  perimeter,
  type wallSegments,
} from "./alkmaar-shell";
import { structure } from "./hall-structure";

export function paintInfield(ctx: CanvasRenderingContext2D, lines = false) {
  if (!lines) {
    ctx.fillStyle = "#bfbcb5";
    ctx.beginPath();
    ctx.roundRect(-48.3, -25, 96.6, 50, 25);
    ctx.fill();
    ctx.fillStyle = "#72868f";
    ctx.fillRect(-23, -21, 46, 42);
    // Bake contact shadows for the trackside furniture into the floor.
    function shade(x: number, z: number, w: number, d: number) {
      ctx.save();
      ctx.translate(x, z);
      ctx.scale(w, d);
      const gradient = ctx.createRadialGradient(0, 0, 0.2, 0, 0, 1);
      gradient.addColorStop(0, "#17152578");
      gradient.addColorStop(1, "#17152500");
      ctx.fillStyle = gradient;
      ctx.fillRect(-1, -1, 2, 2);
      ctx.restore();
    }
    shade(-5, 21.92, 1.5, 0.75);
    for (let i = 0; i < 4; i++) shade(-3.52 + i * 0.66, 21.93, 0.52, 0.52);
    for (const side of [-1, 1]) {
      for (const x of [-15, 15]) shade(x, 21.6 * side, 2.7, 0.58);
      for (const z of [-5, 5]) shade(side * 26, z, 1.8, 3.8);
      for (const z of [-10.5, 10.5]) shade(side * 27, z, 1.9, 1);
    }
    for (const side of [-1, 1]) {
      const x = side * pillarOffset;
      const shadow = ctx.createRadialGradient(x, 0, 0.5, x, 0, 3);
      shadow.addColorStop(0, "#151717aa");
      shadow.addColorStop(1, "#15171700");
      ctx.fillStyle = shadow;
      ctx.fillRect(x - 3, -3, 6, 6);
    }
    return;
  }
  ctx.strokeStyle = "#454a4a";
  ctx.lineWidth = 0.065;
  ctx.setLineDash([0.65, 0.55]);
  ctx.beginPath();
  ctx.roundRect(-45, -21.8, 90, 43.6, 21.8);
  ctx.stroke();
  ctx.setLineDash([]);
  paintSportpaleisLines(ctx);
}

// Metres from the centre of the 46 × 42 m Sportpaleis floor plan.
// Paint in crossing order so the white and yellow lines remain uninterrupted.
function paintSportpaleisLines(ctx: CanvasRenderingContext2D) {
  function line(x: number, y: number, endX: number, endY: number) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(endX, endY);
    ctx.stroke();
  }

  function circle(x: number, radius: number) {
    ctx.beginPath();
    ctx.arc(x, 0, radius, 0, 2 * Math.PI);
    ctx.stroke();
  }

  function goals() {
    ctx.strokeRect(-20, -10, 40, 20);
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side, 1);
      ctx.strokeRect(20, -1.5, 1, 3);
      ctx.beginPath();
      ctx.arc(20, 1.5, 4.5, Math.PI / 2, Math.PI);
      ctx.arc(20, -1.5, 4.5, Math.PI, 1.5 * Math.PI);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(20, 0, 9, Math.PI / 2, 1.5 * Math.PI);
      ctx.stroke();
      line(13, -0.5, 13, 0.5);
      ctx.restore();
    }
  }

  ctx.save();
  ctx.lineWidth = 0.1;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.strokeStyle = "#000000";
  ctx.strokeRect(-23, -21, 46, 42);
  ctx.save();
  ctx.rotate(Math.PI / 2);
  goals();
  ctx.restore();

  ctx.strokeStyle = "#22b573";
  goals();

  ctx.strokeStyle = "#ed1c24";
  ctx.strokeRect(-13.88, -7.43, 27.76, 14.86);
  line(0, -7.43, 0, 7.43);
  circle(0, 1.77);
  for (const side of [-1, 1]) {
    circle(side * 8.13, 1.77);
    for (const end of [-1, 1]) {
      line(side * 13.88, end * 2.96, side * 7.77, end * 1.73);
    }
  }

  ctx.strokeStyle = "#000000";
  circle(0, 3);
  line(-10, 0, 10, 0);

  ctx.strokeStyle = "#ffffff";
  for (const x of [-15.07, 0, 15.07]) {
    ctx.strokeRect(x - 5.485, -11.89, 10.97, 23.78);
    ctx.strokeRect(x - 4.115, -11.89, 8.23, 23.78);
    for (const y of [-6.4, 6.4]) line(x - 4.115, y, x + 4.115, y);
    line(x, -6.4, x, 6.4);
  }

  ctx.strokeStyle = "#ffff00";
  for (const x of [-12, 12]) {
    for (const y of [-12, 12]) {
      ctx.strokeRect(x - 9, y - 4.5, 18, 9);
      for (const offset of [-3, 0, 3]) {
        line(x + offset, y - 4.5, x + offset, y + 4.5);
      }
    }
  }
  ctx.restore();
}

// The high landings meet the exit thresholds below the eaves. The short
// diagonal walls connect them to the low aisle behind the straights.
const exitHeight = 5;
function concourseGeometry(count: number) {
  const vertices: number[] = [],
    indices: number[] = [];
  // Match the bank subdivisions exactly. Each quarter runs from the middle
  // of a straight to the tip of a bend, passing both corners of the shell.
  const [stand, shoulder, tip] = perimeter.slice(1, 4);
  const quarter = count / 4;
  for (let i = 0; i < count; i++) {
    const edge = bankPoint((250 * i) / count, 7.23);
    const step = i % (quarter * 2);
    const t = Math.min(step, quarter * 2 - step) / quarter;
    const signX = i < 2 * quarter ? 1 : -1;
    const signZ = step < quarter ? -signX : signX;
    const offset = THREE.MathUtils.clamp((t - 0.4) / 0.2, 0, 1);
    const [x, z] =
      t < 0.4
        ? [(stand[0] * t) / 0.4, stand[1]]
        : t < 0.6
          ? [
              THREE.MathUtils.lerp(stand[0], shoulder[0], offset),
              THREE.MathUtils.lerp(stand[1], shoulder[1], offset),
            ]
          : [
              THREE.MathUtils.lerp(shoulder[0], tip[0], (t - 0.6) / 0.4),
              THREE.MathUtils.lerp(shoulder[1], tip[1], (t - 0.6) / 0.4),
            ];
    const rise = exitHeight - concourseHeight;
    const inner = Math.min(
      edge.z - concourseHeight,
      rise * THREE.MathUtils.smoothstep(t, 0.32, 0.68)
    );
    // Keep a level landing at each end of the ramp, including the door sill.
    const outer = rise * THREE.MathUtils.smoothstep(offset, 0.25, 0.75);
    const wallX = x * signX,
      wallZ = -z * signZ;
    const landing = 1.5 / Math.hypot(wallX - edge.x, wallZ - edge.y);
    vertices.push(
      edge.x,
      inner,
      edge.y,
      THREE.MathUtils.lerp(wallX, edge.x, landing),
      outer,
      THREE.MathUtils.lerp(wallZ, edge.y, landing),
      wallX,
      outer,
      wallZ
    );
    for (let k = 0; k < 2; k++) {
      const a = i * 3 + k,
        b = ((i + 1) % count) * 3 + k;
      indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(vertices, 3)
  );
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function alkmaarWall(
  { length, stands, centerX, yaw }: (typeof wallSegments)[number],
  full: boolean
) {
  const { box, build } = structure(stands ? "Grandstand" : "End gallery");
  box(0x393336, 0, eave / 2, -0.15, length + 0.14, eave, 0.3);
  const bays = Math.round(length / 5),
    step = length / bays;
  for (let i = 0; i < bays; i++) {
    const x = (i + 0.5) * step - length / 2;
    box(0x655f59, x, 6.2, 0.1, step - 0.12, 1.65, 0.2);
    box(0x363d43, x, 6.2, 0.23, step, 0.1, 0.07);
    box(0x151f26, x - step / 2, eave / 2, 0.25, 0.24, eave, 0.45);
    box(0x776e62, x, 4, 0.2, step - 0.2, 4, 0.3);
  }
  for (let row = 1; row < 7; row++)
    box(0x433e3e, 0, row, 0.36, length, 0.05, 0.06);
  if (!stands)
    for (const side of [-1, 1]) {
      const x = side * length * 0.33;
      const sill =
        Math.abs(centerX + x * Math.cos(yaw)) > 35
          ? exitHeight
          : concourseHeight;
      box(0x34333a, x, sill + 1.1, 0.45, 3, 2.2, 0.4);
      box(0xfffdeb, x, sill + 1.05, 0.7, 1.8, 2.1, 0.1);
      box(0x58505a, x, sill + 1.05, 0.82, 0.08, 2.1, 0.1);
      box(0x883448, x, sill + 0.04, 0.86, 2, 0.08, 0.4);
      box(0x78edbb, x, sill + 2.06, 0.85, 0.74, 0.18, 0.08);
    }
  if (stands) {
    const front = concourseHeight + 0.68;
    box(0x3d393e, 0, 6.04, 0.62, 54, 0.96, 0.25);
    box(0x242128, 0, 6.7, 0.83, 54, 0.38, 1.6);
    for (let i = -25; i <= 25; i++)
      box(0x827268, i, 6.68, 1.66, 0.25, 0.25, 0.08);
    for (const sign of [-1, 1]) {
      for (let row = 0; row < 5; row++) {
        const z = 5.8 - row * 0.86,
          y = front + row * 0.43;
        box(0x46454a, sign * 15, y / 2, z, 24, y, 0.89);
        box(0xaaa79c, sign * 15, y, z + 0.38, 24, 0.055, 0.1);
        for (let i = 0; i < 40; i++) {
          const x = sign * (4 + i * 0.55 + (i >= 20 ? 1 : 0));
          const color = [0xc64e26, 0x202c62, 0xecd2a2, 0xac3520, 0xe89233][
            (i * 7 + row * 3 + Math.floor(i / 4)) % 5
          ];
          box(color, x, y + 0.52, z - 0.18, 0.49, 0.59, 0.11, 0.14);
          if (full) box(color, x, y + 0.26, z + 0.03, 0.48, 0.1, 0.43);
        }
      }
    }
    // Front aisle and stair handrails.
    for (const side of [-1, 1]) {
      for (const offset of [2.95, 15, 27]) {
        box(0xb9bdc2, side * offset, front + 1.7, 4.1, 0.07, 0.07, 4.8, 0.46);
        for (let step = 0; step < 5; step++)
          box(
            0x9a9993,
            side * offset,
            front + 0.45 + step * 0.43,
            5.8 - step * 0.86,
            0.06,
            1,
            0.06
          );
      }
    }
    box(0x111921, 0, concourseHeight + 1.47, 0.5, 5, 2.94, 0.3);
    box(0x78edbb, 0, concourseHeight + 3.18, 0.6, 1.2, 0.45, 0.12);
  }
  return build();
}

function timber(full: boolean) {
  const canvas = document.createElement("canvas");
  canvas.width = full ? 2048 : 1024;
  canvas.height = full ? 768 : 384;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(canvas.width / 25, canvas.height / 8);
  let seed = 42;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  ctx.fillStyle = "#987751";
  ctx.fillRect(0, 0, 25, 8);
  for (let row = 0; row < 100; row++) {
    const y = row * 0.08;
    for (let x = -random() * 4; x < 25;) {
      const length = 2 + random() * 4;
      ctx.fillStyle =
        "hsl(" + (34 + random() * 6) + " 40% " + (64 + random() * 15) + "%)";
      ctx.fillRect(x, y, length - 0.009, 0.075);
      ctx.fillStyle = "#65390820";
      for (let j = 0; j < 4; j++)
        ctx.fillRect(
          x + random(),
          y + 0.06 * random(),
          random() * length,
          0.01
        );
      x += length;
    }
  }
  for (const [offset, width, color] of [
    [0, 0.22, "#faf5dc"],
    [0.22, 0.55, "#65a5d9"],
    [0.97, 0.055, "#242326"],
    [1.65, 0.065, "#c62533"],
    [3.4, 0.075, "#254f9c"],
  ] as const) {
    ctx.fillStyle = color;
    ctx.fillRect(0, offset, 25, width);
  }
  const shade = ctx.createLinearGradient(0, 0, 0, 8);
  shade.addColorStop(0, "#ffffed22");
  shade.addColorStop(0.85, "#34220400");
  shade.addColorStop(1, "#32211699");
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, 25, 8);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.anisotropy = full ? 8 : 2;
  return texture;
}

export function createVelodrome(
  group: THREE.Group,
  roof: THREE.InstancedMesh,
  full: boolean
) {
  const count = full ? 400 : 160;
  const positions: number[] = [],
    uv: number[] = [],
    indices: number[] = [],
    colors: number[] = [];
  const { box, build } = structure("Track rail", true);
  const netParts = structure("Net edging");
  const braces = structure("Pillar braces", true);
  for (let i = 0; i <= count; i++) {
    const s = (250 * i) / count;
    const edge = bankPoint(s, 7.23);
    const inner = bankPoint(s, -0.77);
    for (const [p, h, v] of [
      [inner, -0.009, 1],
      [edge, edge.z, 0],
      [edge, -0.015, 0],
    ] as const) {
      positions.push(p.x, h, p.y);
      uv.push(s / 25, v);
      const light =
        h < -0.01
          ? 0.09
          : (0.93 + 0.07 * Math.cos((s * Math.PI * 2) / 6.25)) *
            (v === 0 ? 0.55 : 1.15);
      colors.push(light, light, light);
    }
    if (i === count) break;
    const j = i * 3;
    indices.push(
      j,
      j + 3,
      j + 1,
      j + 1,
      j + 3,
      j + 4,
      j + 1,
      j + 4,
      j + 2,
      j + 2,
      j + 4,
      j + 5
    );
    const next = bankPoint((250 * (i + 1)) / count, 7.23);
    const dx = next.x - edge.x,
      dz = next.y - edge.y;
    const yaw = -Math.atan2(dz, dx);
    const len = Math.hypot(dx, dz);
    const slope = Math.atan2(next.z - edge.z, len);
    for (const [height, thickness, color] of [
      [0.42, 0.5, 0xe4ded2],
      [0.07, 0.2, 0x483a4c],
      [0.71, 0.08, 0x7b5636],
      [1.08, 0.07, 0xa9a5a1],
    ]) {
      box(
        color,
        (edge.x + next.x) / 2,
        (edge.z + next.z) / 2 + height,
        (edge.y + next.y) / 2,
        0.1,
        thickness,
        Math.hypot(len, next.z - edge.z) + 0.025,
        -slope,
        yaw + Math.PI / 2
      );
    }
    if (i % (full ? 4 : 2) === 0)
      box(0x767a80, edge.x, edge.z + 0.89, edge.y, 0.055, 0.56, 0.055);
  }
  const concourse = new THREE.Mesh(
    concourseGeometry(count),
    new THREE.MeshLambertMaterial({ color: 0x817d76 })
  );
  concourse.name = "Raised concourse";
  concourse.position.y = concourseHeight;
  group.add(concourse);
  const geometry = new THREE.BufferGeometry();
  geometry.setIndex(indices);
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3)
  );
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  const map = timber(full);
  const bank = new THREE.Mesh(
    geometry,
    new THREE.MeshPhongMaterial({
      map,
      vertexColors: true,
      side: THREE.DoubleSide,
      specular: 0x544e41,
      shininess: 22,
    })
  );
  bank.name = "Sportpaleis Alkmaar";
  const posts = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.5, 0.5, 10.8, 24),
    new THREE.MeshLambertMaterial({ color: 0xfaf7e9 }),
    2
  );
  for (let i = 0; i < 2; i++) {
    const x = (i * 2 - 1) * pillarOffset;
    posts.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, 5.4, 0));
    box(0x4b5355, x, 0.14, 0, 1.25, 0.28, 1.25);
    for (let j = 0; j < 10; j++) {
      const angle = (Math.PI * j) / 5;
      braces.box(
        0xf3efe2,
        x + 7 * Math.sin(angle),
        6.87,
        7 * Math.cos(angle),
        0.24,
        0.24,
        14.82,
        -Math.atan2(4.85, 14),
        angle
      );
    }
  }
  // Folded safety nets beside the two pillars and equipment at the ends.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      const x = (24.65 + i * 0.075) * side;
      netParts.box(
        i % 2 ? 0x1c1b22 : 0x343338,
        x,
        3.82,
        0,
        0.085,
        7.6,
        0.68 - i * 0.035
      );
    }
    for (const z of [-5, 5]) {
      const x = side * 26;
      box(0x233541, x, 0.64, z, 1.4, 1.28, 4.2);
      for (let i = 0; i < 5; i++) {
        box(0x36557d, x - side * 0.1, i * 0.24 + 0.21, z, 1.4, 0.21, 4);
      }
    }
  }
  // Keep the timing stripes parallel to the planks on the straights.
  const middle = bankPoint(0, trackWidth / 2 - 0.77);
  for (const side of [-1, 1]) {
    for (const [color, x, width, offset] of [
      [0xfaf7eb, 16, 0.66, 0.006],
      [0x251d1c, 16, 0.075, 0.014],
      [0xb23027, 0, 0.085, 0.006],
    ]) {
      box(
        color,
        side * x,
        middle.z + offset,
        -side * middle.y,
        width,
        0.009,
        trackWidth - 0.1,
        -side * straightAngle
      );
    }
  }
  // Hanging mesh at the equipment bays, clear of the blue apron. Retract
  // with the roof in overview so the plan and route remain readable.
  const meshCanvas = document.createElement("canvas");
  meshCanvas.width = meshCanvas.height = 32;
  const meshCtx = meshCanvas.getContext("2d")!;
  meshCtx.fillStyle = "#101216";
  meshCtx.fillRect(0, 0, 32, 2);
  meshCtx.fillRect(0, 0, 2, 32);
  const weave = new THREE.CanvasTexture(meshCanvas);
  weave.wrapS = weave.wrapT = THREE.RepeatWrapping;
  // One continuous run around the octagonal infield. World-sized UVs
  // keep mesh spacing constant on both the long and diagonal panels.
  const vertices: number[] = [],
    texCoords: number[] = [],
    faces: number[] = [];
  let distance = 0;
  function panelBetween([x, z]: number[], [ex, ez]: number[]) {
    const length = Math.hypot(ex - x, ez - z);
    const n = full ? Math.ceil(length * 3) : 1;
    const start = vertices.length / 3;
    for (let j = 0; j <= n; j++) {
      const t = j / n;
      const fold = j === n ? 0 : 0.075 * Math.sin(j * 2.35);
      const u = (distance + length * t) / 0.105;
      const px = x + (ex - x) * t,
        pz = z + (ez - z) * t;
      vertices.push(px + fold, 0.025, pz + fold, px, alkmaarNets.height, pz);
      texCoords.push(u, 0, u, 70);
      const k = start + j * 2;
      if (j < n) faces.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
    distance += length;
    netParts.beam(0x19191c, [x, 0.04, z], [ex, 0.04, ez], 0.05, 0.075);
    netParts.beam(0x242735, [x, 7.43, z], [ex, 7.43, ez], 0.09);
  }
  for (const [a, b] of alkmaarNets.panels) panelBetween(a, b);
  const panels = new THREE.BufferGeometry();
  panels.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(vertices, 3)
  );
  panels.setAttribute("uv", new THREE.Float32BufferAttribute(texCoords, 2));
  panels.setIndex(faces);
  const net = new THREE.Mesh(
    panels,
    new THREE.MeshBasicMaterial({
      map: weave,
      transparent: true,
      opacity: 0.6,
      depthWrite: false,
      side: THREE.DoubleSide,
      forceSinglePass: true,
    })
  );
  net.name = "Infield netting";
  roof.add(net);
  for (const side of [-1, 1]) {
    braces.box(0x343b49, side * 38, 7.72, 0, 0.32, 0.58, 21);
    for (const z of [-10.5, 10.5]) {
      for (let j = 0; j < 7; j++)
        netParts.box(
          j % 2 ? 0x29272b : 0x151619,
          38 * side + j * 0.048,
          3.72,
          z,
          0.055,
          7.44,
          0.15 + j * 0.019
        );
      box(0x263344, side * 27, 0.15, z, 2.4, 0.15, 0.85);
      box(0x2b51a0, side * 27, 0.85, z, 2.2, 1.3, 0.16);
      box(0xd0d5da, side * 27, 1.5, z, 2.22, 0.04, 0.17);
    }
  }
  // Low benches just outside the long nets.
  for (const side of [-1, 1]) {
    for (const x of [-15, 15]) {
      for (const row of [0, 1]) {
        box(0x746352, x, 0.46, side * (21.48 + row * 0.21), 3.7, 0.075, 0.19);
      }
      for (const dx of [-1.5, 0, 1.5])
        box(0x272d34, x + dx, 0.215, side * 21.58, 0.075, 0.43, 0.42);
    }
    // A mix of pale, blue and red fascia panels without additional ads.
    for (let i = 0; i < 10; i++) {
      const x = (i - 4.5) * 4.5;
      box(
        [0xe5e4d7, 0x53558a, 0xe6e1d6, 0xb5473c, 0xebe6d7][i % 5],
        x,
        concourseHeight + 0.42,
        -side * (bankPoint(0, 7.23).y + 0.07),
        4.46,
        0.51,
        0.035
      );
    }
  }
  // Timing desk and four seats along the concrete strip on the home straight.
  box(0xece7db, -5, 0.77, 21.92, 1.82, 0.065, 0.72);
  for (const x of [-5.8, -4.2])
    for (const z of [21.64, 22.2])
      box(0x656361, x, 0.37, z, 0.045, 0.74, 0.045);
  box(0x252327, -5, 1.01, 21.92, 0.52, 0.36, 0.065);
  box(0x423e3e, -5, 0.83, 21.92, 0.32, 0.045, 0.29);
  for (let i = 0; i < 4; i++) {
    const x = -3.52 + i * 0.66;
    box(0xe2ddd1, x, 0.46, 21.93, 0.48, 0.06, 0.47);
    box(0xe9e5db, x, 0.7, 22.16, 0.47, 0.45, 0.05, 0.12);
    for (const dx of [-0.19, 0.19])
      for (const z of [21.75, 22.11])
        box(0x797670, x + dx, 0.23, z, 0.028, 0.46, 0.028);
  }
  const deck = roofPanels(braces, full);
  const rail = build(),
    supports = braces.build();
  const sign = document.createElement("canvas");
  sign.width = 1024;
  sign.height = 80;
  const ctx = sign.getContext("2d")!;
  ctx.fillStyle = "#332f45";
  ctx.fillRect(0, 0, 1024, 80);
  ctx.fillStyle = "#fff6e6";
  ctx.font = "bold 58px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("SPORTPALEIS   ALKMAAR", 512, 61);
  const label = new THREE.CanvasTexture(sign);
  label.colorSpace = THREE.SRGBColorSpace;
  const panel = new THREE.Mesh(
    new THREE.PlaneGeometry(10, 0.76),
    new THREE.MeshBasicMaterial({ map: label })
  );
  panel.position.set(0, concourseHeight + 0.42, bankPoint(0, 7.23).y + 0.1);
  const opposite = panel.clone();
  opposite.position.z *= -1;
  opposite.rotation.y = Math.PI;
  group.add(panel, opposite);
  roof.add(deck.mesh);
  const glow = fixtureGlow();
  const edging = netParts.build();
  let netProgress = 1,
    roofOpacity = 1;
  function updateNets() {
    const alpha = roofOpacity * netProgress;
    net.visible = edging.visible = alpha > 0;
    net.material.opacity = 0.6 * alpha;
    edging.material.opacity = alpha;
    edging.material.transparent = alpha < 1;
    edging.material.depthWrite = alpha === 1;
  }
  roof.add(supports, glow, edging);
  group.add(bank, rail, posts);
  return {
    bank,
    roofAt: deck.heightAt,
    setNetProgress(value: number) {
      netProgress = value;
      updateNets();
    },
    fadeRoof(opacity: number) {
      deck.mesh.material.opacity = opacity;
      deck.mesh.material.transparent = opacity < 1;
      deck.mesh.material.depthWrite = opacity === 1;
      glow.material.uniforms.fade.value = opacity;
      roofOpacity = opacity;
      updateNets();
      supports.material.opacity = opacity;
      supports.material.transparent = opacity < 1;
      supports.material.depthWrite = opacity === 1;
    },
    dispose() {
      deck.mesh.geometry.dispose();
      deck.mesh.material.dispose();
      glow.dispose();
      glow.geometry.dispose();
      glow.material.dispose();
      net.geometry.dispose();
      net.material.dispose();
      weave.dispose();
      label.dispose();
      panel.material.dispose();
      panel.geometry.dispose();
      concourse.geometry.dispose();
      concourse.material.dispose();
      map.dispose();
      geometry.dispose();
      bank.material.dispose();
      for (const mesh of [posts, rail, supports, edging]) {
        mesh.dispose();
        mesh.material.dispose();
        mesh.geometry.dispose();
      }
    },
  };
}

function fixtures(
  place: (x: number, y: number, z: number, strip: boolean) => void
) {
  for (const side of [-1, 1]) {
    for (const z of [2.4, 7.1, 11.8])
      for (let x = -18; x <= 18; x += 3)
        place(x, roofHeight(z) - 0.56, side * z, true);
    for (let x = -39; x <= 39; x += 3) place(x, 7.53, side * 23, false);
  }
}

// A single batch of camera-facing soft halos, depth tested against the beams.
function fixtureGlow() {
  const centers: THREE.Matrix4[] = [];
  fixtures((x, y, z, strip) =>
    centers.push(
      new THREE.Matrix4()
        .makeScale(strip ? 3.4 : 2.1, 1, 1)
        .setPosition(x, y - 0.07, z)
    )
  );
  const material = new THREE.ShaderMaterial({
    uniforms: { fade: { value: 1 } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
    varying vec2 offset;
    void main(){
      vec4 center=modelViewMatrix*instanceMatrix[3];
      offset=position.xy*2.;
      center.xy+=position.xy*instanceMatrix[0].x;
      center.z+=.14;
      gl_Position=projectionMatrix*center;
    }`,
    fragmentShader: `
    varying vec2 offset;
    uniform float fade;
    void main(){
      float r=dot(offset,offset);
      float halo=.23*exp(-5.*r)+.7*exp(-48.*r);
      gl_FragColor=vec4(1.,.93,.8,halo*fade);
    }`,
  });
  const glow = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(),
    material,
    centers.length
  );
  centers.forEach((m, i) => glow.setMatrixAt(i, m));
  return glow;
}

// The ridge follows the straights. The roof pitches down to the red steel frame.
export function alkmaarRoof() {
  const { box, beam, build } = structure("Trusses", true);

  const white = 0xc6c5bf,
    red = 0x8d3436;
  for (const side of [-1, 1]) {
    beam(red, [side * 24, 7.9, -18], [side * 24, 7.9, 18], 0.33, 0.68);
    beam(0x56212b, [side * 24, 7.56, -18], [side * 24, 7.56, 18], 0.54, 0.06);
    box(0x343b49, 0, 7.72, side * 20.8, 48, 0.58, 0.32);
    box(0x171f2d, 0, 7.43, side * 20.8, 48, 0.055, 0.52);
    box(0x45495a, 0, 7.98, side * 20.8, 48, 0.06, 0.52);
    for (let i = 1; i <= 5; i++) {
      const z = side * i * 2.6;
      box(
        0x626878,
        0,
        roofHeight(z) - 0.045,
        z,
        48 - 1.25 * Math.abs(z),
        0.15,
        0.1
      );
    }
    for (const end of [-1, 1]) {
      beam(
        red,
        [side * 24, 7.9, end * 18],
        [side * 24, 7.72, end * 20.8],
        0.31,
        0.53
      );
      beam(red, [side * 24, 10.72, 0], [side * 24, 7.9, end * 12], 0.16, 0.19);
      beam(
        0x3c4656,
        [side * 24, 7.72, end * 20.8],
        [side * 38, 7.72, end * 10.5],
        0.34,
        0.58
      );
    }
    // Twin rails beside the suspended square lighting truss.
    for (const offset of [-0.09, 0.09])
      box(0x242732, 0, 8.57, side * 6.7 + offset, 48, 0.17, 0.08);
    for (let x = -16; x <= 16; x += 2) {
      beam(
        0x646473,
        [x, 10.82, 0],
        [x, roofHeight(13) - 0.07, side * 13],
        0.075,
        0.13
      );
      if (x % 8 === 0) {
        beam(
          white,
          [x, 10.72, 0],
          [x, roofHeight(13) - 0.18, side * 13],
          0.23,
          0.23
        );
        box(0x272528, x, 8.7, side * 10, 0.3, 0.4, 0.32);
        box(0x545365, x, 8.06, side * 20.8, 0.09, 0.22, 0.1);
      }
    }
    for (const z of [2.4, 7.1, 11.8]) {
      const h = roofHeight(z) - 0.46;
      box(0x656671, 0, h + 0.09, side * z, 39, 0.14, 0.19);
    }
    box(0x666569, 0, 7.84, side * 23, 80, 0.11, 0.21);
  }
  for (let x = -24; x < 24; x += 3) {
    beam(white, [x, 9.03, 0], [x + 1.5, 10.72, 0], 0.1);
    beam(white, [x + 1.5, 10.72, 0], [x + 3, 9.03, 0], 0.1);
    box(0x757477, x, 9.84, 0, 0.07, 1.69, 0.07);
  }
  box(white, 0, 9.03, 0, 48, 0.2, 0.17);
  for (let side = 0; side < 4; side++) {
    const yaw = (side * Math.PI) / 2;
    const point = (u: number, h: number): THREE.Vector3Tuple => [
      6 * Math.sin(yaw) + u * Math.cos(yaw),
      h,
      6 * Math.cos(yaw) - u * Math.sin(yaw),
    ];
    for (const h of [7.6, 7.92])
      beam(0xeeeeea, point(-6, h), point(6, h), 0.055);
    for (let i = -6; i < 6; i += 0.5) {
      beam(0xd0d0cc, point(i, 7.6), point(i + 0.25, 7.92), 0.032);
      beam(0xd0d0cc, point(i + 0.25, 7.92), point(i + 0.5, 7.6), 0.032);
    }
    beam(0x373a40, point(6, 7.92), point(6, 10), 0.026);
  }
  fixtures((x, y, z, strip) => {
    box(
      strip ? 0x767578 : 0x383335,
      x,
      y + (strip ? 0.1 : 0.19),
      z,
      strip ? 1.67 : 0.34,
      strip ? 0.14 : 0.3,
      strip ? 0.48 : 0.32
    );
    box(0xfffbe9, x, y, z, strip ? 1.62 : 0.29, 0.08, strip ? 0.42 : 0.28);
  });
  return build();
}
