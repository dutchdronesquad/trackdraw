import * as THREE from "three";
import { bankPoint, pillarOffset } from "./alkmaar";
import { structure } from "./hall-structure";

export function paintInfield(ctx: CanvasRenderingContext2D, lines = false) {
  if (!lines) {
    ctx.fillStyle = "#b4b8b2";
    ctx.beginPath();
    ctx.roundRect(-48.3, -25, 96.6, 50, 25);
    ctx.fill();
    ctx.fillStyle = "#4c697c";
    ctx.fillRect(-23, -21, 46, 42);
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
  ctx.lineWidth = 0.085;
  ctx.strokeStyle = "#f1f1db";
  ctx.strokeRect(-20, -10, 40, 20);
  for (let i = 0; i < 2; i++) {
    ctx.beginPath();
    ctx.arc(-20, 0, 6, -Math.PI / 2, Math.PI / 2);
    ctx.stroke();
    ctx.rotate(Math.PI);
  }
  ctx.strokeStyle = "#e1b658";
  for (const x of [-15, -5, 5, 15]) {
    ctx.strokeRect(x - 4.5, -9, 9, 18);
    ctx.strokeRect(x - 4.5, -3, 9, 6);
  }
  ctx.strokeStyle = "#9fcebe";
  for (const x of [-14, 0, 14]) {
    ctx.strokeRect(x - 5.48, -11.89, 10.96, 23.78);
    ctx.strokeRect(x - 4.11, -6.4, 8.22, 12.8);
  }
  ctx.strokeStyle = "#de8790";
  ctx.strokeRect(-10, -20, 20, 40);
  ctx.beginPath();
  ctx.arc(0, 0, 3, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-20, 0);
  ctx.lineTo(20, 0);
  ctx.moveTo(0, -20);
  ctx.lineTo(0, 20);
  ctx.stroke();
}

export function alkmaarWall(length: number, stands: boolean, full: boolean) {
  const { box, build } = structure(stands ? "Grandstand" : "End gallery");
  box(0x393336, 0, 5.5, -0.15, length, 11, 0.3);
  for (let i = 0; i < length / 5; i++) {
    const x = (i + 0.5) * 5 - length / 2;
    box(0x655f59, x, 8, 0.1, 4.87, 1.9, 0.2);
    box(0x363d43, x, 8, 0.23, 5, 0.1, 0.07);
    box(0x151f26, x - 2.5, 5.5, 0.25, 0.24, 11, 0.45);
    box(0x776e62, x, 4, 0.2, 4.8, 4, 0.3);
  }
  for (let row = 1; row <= 9; row++)
    box(0x433e3e, 0, row, 0.36, length, 0.05, 0.06);
  for (const side of [-1, 1]) {
    const x = side * (stands ? 36 : 14);
    box(0x34333a, x, 5, 0.45, 3, 7, 0.4);
    box(0xfffdeb, x, 7, 0.7, 1.8, 2.6, 0.1);
    box(0x58505a, x, 7, 0.82, 0.08, 2.7, 0.1);
    box(0x883448, x, 5, 0.86, 3, 0.18, 0.4);
  }
  if (!stands) {
    box(0x383538, 0, 7.56, 0.68, 5.9, 1.84, 0.46);
    box(0x121419, 0, 7.56, 0.95, 5.55, 1.5, 0.1);
    for (const x of [-1.6, -0.65, 0.65, 1.6]) {
      for (const y of [7.03, 8.09]) box(0xffc362, x, y, 1.02, 0.52, 0.08, 0.04);
      for (const dx of [-0.3, 0.3])
        box(0xffc362, x + dx, 7.56, 1.02, 0.08, 1.03, 0.04);
    }
    for (const y of [7.34, 7.78]) box(0xffc362, 0, y, 1.02, 0.12, 0.12, 0.04);
  }
  if (stands) {
    box(0xfffef3, 0, 5.25, 0.62, 54, 0.96, 0.25);
    box(0x242128, 0, 6, 0.83, 54, 0.38, 1.6);
    for (let i = -25; i <= 25; i++)
      box(0x827268, i, 5.98, 1.66, 0.25, 0.25, 0.08);
    for (const sign of [-1, 1]) {
      for (let row = 0; row < 5; row++) {
        const z = 5.8 - row * 0.86,
          y = 1.65 + row * 0.43;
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
        box(0xb9bdc2, side * offset, 3.35, 4.1, 0.07, 0.07, 4.8, 0.46);
        for (let step = 0; step < 5; step++)
          box(
            0x9a9993,
            side * offset,
            2.1 + step * 0.43,
            5.8 - step * 0.86,
            0.06,
            1,
            0.06
          );
      }
    }
    box(0x111921, 0, 2.1, 0.5, 5, 4.2, 0.3);
    box(0x78edbb, 0, 4.4, 0.6, 1.2, 0.45, 0.12);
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
        "hsl(" + (34 + random() * 6) + " 48% " + (64 + random() * 15) + "%)";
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
  const { box, build } = structure("Track rail");
  const braces = structure("Pillar braces");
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
          : (0.8 + 0.15 * Math.cos((s * Math.PI * 2) / 6.25)) *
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
        0xd5d4cb,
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
      box(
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
  // Timing line across the home straight, and pursuit lines opposite the stands.
  for (const side of [-1, 1]) {
    box(
      0xfaf7eb,
      side * 16,
      0.734,
      side * 28.14,
      0.66,
      0.025,
      7.88,
      (-side * Math.PI) / 18
    );
    box(
      0x251d1c,
      side * 16,
      0.75,
      side * 28.14,
      0.075,
      0.026,
      7.88,
      (-side * Math.PI) / 18
    );
    box(
      0xb23027,
      0,
      0.734,
      side * 28.14,
      0.085,
      0.025,
      7.88,
      (-side * Math.PI) / 18
    );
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
  weave.repeat.set(175, 76);
  const net = new THREE.Mesh(
    new THREE.PlaneGeometry(21, 9.12),
    new THREE.MeshBasicMaterial({
      map: weave,
      transparent: true,
      opacity: 0.74,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  for (const side of [-1, 1]) {
    const curtain = net.clone();
    curtain.rotation.y = Math.PI / 2;
    curtain.position.set(side * 38, 4.58, 0);
    roof.add(curtain);
    braces.box(0x282729, side * 38, 9.13, 0, 0.09, 0.11, 21);
    braces.box(0x282729, side * 38, 0.055, 0, 0.05, 0.08, 21);
    for (const z of [-10.5, 10.5]) {
      for (let j = 0; j < 7; j++)
        braces.box(
          j % 2 ? 0x29272b : 0x151619,
          38 * side + j * 0.048,
          4.56,
          z,
          0.055,
          9.1,
          0.15 + j * 0.019
        );
      box(0x263344, side * 27, 0.15, z, 2.4, 0.15, 0.85);
      box(0x2b51a0, side * 27, 0.85, z, 2.2, 1.3, 0.16);
      box(0xd0d5da, side * 27, 1.5, z, 2.22, 0.04, 0.17);
    }
  }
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
  panel.position.set(0, 2, -31.84);
  const opposite = panel.clone();
  opposite.position.z *= -1;
  opposite.rotation.y = Math.PI;
  group.add(panel, opposite);
  roof.add(supports);
  group.add(bank, rail, posts);
  return {
    bank,
    dispose() {
      net.geometry.dispose();
      net.material.dispose();
      weave.dispose();
      label.dispose();
      panel.material.dispose();
      panel.geometry.dispose();
      map.dispose();
      geometry.dispose();
      bank.material.dispose();
      for (const mesh of [posts, rail, supports]) {
        mesh.dispose();
        mesh.material.dispose();
        mesh.geometry.dispose();
      }
    },
  };
}

// Long glazed lantern over the court with painted steel girders and ribbed deck.
export function alkmaarRoof(full: boolean) {
  const { box, build } = structure("Trusses");
  for (const side of [-1, 1]) {
    box(0x585558, side * 45, 11, 0, 30, 0.16, 78);
    box(0x686569, 0, 11, side * 26, 60, 0.16, 26);
    box(0x632936, 0, 10, side * 13, 120, 0.72, 0.24);
    box(0x381e29, 0, 9.64, side * 13, 120, 0.07, 0.53);
    box(0x374150, 0, 8.52, side * 21, 120, 0.6, 0.36);
    box(0x955563, 0, 9.8, side * 32, 120, 0.38, 0.2);
  }
  for (const side of [-1, 1]) {
    // Spotlights along the sloped girder at the edge of the infield.
    for (let x = -42; x <= 42; x += 2) {
      box(0x27232a, x, 9.44, side * 14, 0.3, 0.36, 0.28);
      box(0xfffbe1, x, 9.23, side * 14, 0.28, 0.08, 0.28);
    }
    for (const end of [-1, 1]) {
      box(
        0x672a36,
        end * 37,
        9.6,
        side * 23,
        0.35,
        0.72,
        33,
        0,
        side * end * 0.91
      );
    }
  }
  if (full) {
    for (let z = -39; z < 39; z += 0.38)
      box(0x817e79, 0, 10.89, z, 120, 0.09, 0.08);
  }
  box(0xdddfe2, 0, 10.8, 0, 60, 0.12, 26);
  for (let i = 0; i < 20; i++)
    for (let j = 0; j < 10; j++)
      box(
        [0xfffefa, 0xf6faff, 0xe9f3fe][(i + j * 2) % 3],
        i * 3 - 28.5,
        10.7,
        j * 2.6 - 11.7,
        2.9,
        0.12,
        2.52
      );
  for (let x = -60; x <= 60; x += 6) {
    box(0x7d7772, x, 10.44, 0, 0.2, 0.29, 78);
    box(0x484148, x, 10.26, 0, 0.33, 0.06, 78);
    if (x % 24 === 0) {
      box(0x662d38, x, 9.66, 0, 0.22, 0.93, 78);
      box(0x46202e, x, 9.2, 0, 0.55, 0.09, 78);
    }
    for (const z of [-32, -24, -16, -8, 8, 16, 24, 32]) {
      box(0x27282b, x + 0.55, 9.92, z, 0.62, 0.34, 0.62);
      box(0xfff7da, x + 0.55, 9.72, z, 0.57, 0.07, 0.57);
    }
  }
  return build();
}
