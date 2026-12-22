import * as THREE from "three";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import type { FieldSpec } from "@/lib/types";
import type { OutdoorQuality } from "./outdoor-presentation";

import { alkmaarField } from "./alkmaar";
import { alkmaarFloor, wallSegments, eave } from "./alkmaar-shell";
import { structure } from "./hall-structure";
import {
  createVelodrome,
  paintInfield,
  alkmaarWall,
  alkmaarRoof,
} from "./velodrome";

type HallField = Pick<FieldSpec, "width" | "height" | "ceilingHeight">;

function wall(
  length: number,
  clearance: number,
  stands: boolean,
  full: boolean
) {
  const { box, build } = structure(stands ? "Bleachers" : "End wall");
  // Local +Z points into the hall.
  const h = clearance;
  box(0x152338, 0, h * 0.6, -0.1, length, h * 1.2, 0.2);
  box(0xef9459, 0, h * 0.46, 0.04, length, 0.045, 0.06);
  const bays = Math.min(48, Math.max(2, Math.round(length / 5)));
  const step = length / bays;
  for (let i = 0; i < bays; i++) {
    const x = (i + 0.5) * step - length / 2;
    box(0x506887, x, h * 0.75, 0.04, step * 0.91, h * 0.26, 0.06);
    box(0x091525, x - step / 2, h * 0.6, 0.12, 0.19, h * 1.2, 0.24);
    box(0x0b1729, x, h * 0.75, 0.09, step, 0.065, 0.05);
    if (full)
      for (let j = -1; j <= 1; j++)
        box(
          0x0b1729,
          x + j * step * 0.23,
          h * 0.75,
          0.1,
          0.055,
          h * 0.27,
          0.06
        );
    if (!stands) {
      box(0x0c182b, x, h * 0.19, 0.07, step * 0.89, h * 0.38, 0.12);
      if (full)
        for (let k = 0; k < 6; k++)
          box(
            0x45536a,
            x,
            h * (0.394 + k * 0.009),
            0.13,
            step * 0.8,
            0.02,
            0.025
          );
      if (i === 1 || i === bays - 2) {
        const door = Math.min(2.5, h * 0.34);
        box(0x405c6e, x, door / 2, 0.16, 2, door, 0.08);
        box(0x091529, x, door / 2, 0.21, 0.03, door, 0.03);
        box(0x99a9b5, x, door * 0.44, 0.22, 1.8, 0.06, 0.03);
        box(0x89eac0, x, door * 1.1, 0.2, 0.55, 0.16, 0.03);
      }
    }
  }
  if (stands) {
    const rows = Math.min(full ? 10 : 5, Math.max(3, Math.floor(h)));
    const blocks = Math.min(12, Math.max(1, Math.round(length / 11)));
    const block = length / blocks;
    const seats = Math.min(
      24,
      Math.max(2, Math.floor((block - 1.4) / (full ? 0.53 : 1.15)))
    );
    const pitch = (block - 1.4) / seats;
    const rise = Math.min(0.32, (h * 0.3) / rows),
      run = 3.45 / rows;
    const base = Math.min(0.95, h * 0.095);
    const palette = [0x1b3552, 0x203e63, 0x304c70, 0x233d60];
    box(0x102039, 0, base / 2, 3.98, length, base, 0.1);
    box(0x56b1da, 0, base, 4, length, 0.035, 0.08);
    for (let j = 0; j < rows; j++) {
      const z = 3.95 - (j + 0.5) * run,
        y = base + j * rise;
      box(0x0d1b2b, 0, y / 2, z, length, y, run);
      for (let k = 0; k < blocks; k++) {
        const start = k * block - length / 2;
        box(0x637080, start + 0.7, y, z, 1.35, 0.04, run);
        const rail = Math.min(0.85, h * 0.09);
        if (full && j % 3 === 0)
          box(0x92a3b6, start + 0.7, y + rail / 2, z, 0.04, rail, 0.04);
        if (j === 0)
          box(
            0xb4bfcd,
            start + 0.7,
            y + rail + (rise * (rows - 1)) / 2,
            3.95 - 1.725,
            0.045,
            0.045,
            Math.hypot(run, rise) * rows,
            Math.atan2(rise, run)
          );
        for (let i = 0; i < seats; i++) {
          const x = start + 1.4 + (i + 0.5) * pitch;
          const stripe =
            j === Math.floor(rows * 0.4) ||
            (rows >= 8 && j === Math.floor(rows * 0.3));
          const color = stripe
            ? 0xa44521
            : palette[(i * 7 + j * j + k * j + i * j) % 4];
          if (full) box(color, x, y + 0.035, z, pitch * 0.9, 0.065, run * 0.9);
          box(
            color,
            x,
            y + rise * 0.55,
            z - run * 0.36,
            pitch * 0.9,
            rise,
            0.055,
            0.15
          );
        }
      }
    }
  }
  return build();
}

function roof(
  width: number,
  depth: number,
  h: number,
  columns: number,
  rows: number,
  full: boolean
) {
  const { box, build } = structure("Trusses");
  box(0x0d1828, 0, h * 1.2 + 0.1, 0, width, 0.2, depth);
  const beamScale = Math.min(1, h / 2);
  if (full) {
    for (let i = 0; i < Math.min(160, depth); i++)
      box(0x33465a, 0, h * 1.19, i - depth / 2, width, 0.06 * beamScale, 0.065);
    for (const side of [-1, 1]) {
      const z = side * depth * 0.38;
      const radius = Math.min(0.36, h * 0.039);
      // A faceted duct and mounting bands share the roof draw call.
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6;
        box(
          [
            0x687889, 0x556578, 0x435369, 0x304357, 0x2a3949, 0x435769,
            0x67788b, 0x7d8c99, 0x8596a2, 0x748591, 0x6a7b86, 0x788897,
          ][i],
          0,
          h * 1.05 + Math.cos(a) * radius,
          z + Math.sin(a) * radius,
          width,
          0.012 * beamScale,
          radius * 0.55,
          a
        );
      }
      const bands = Math.min(80, Math.floor(width / 3));
      for (let i = 0; i < bands; i++)
        box(
          0x233345,
          width * ((i + 0.5) / bands - 0.5),
          h * 1.05,
          z,
          0.05,
          radius * 2.15,
          radius * 2.15
        );
    }
  }
  const segments = rows * (full ? 2 : 1);
  const dz = depth / segments,
    rise = h * 0.14;
  for (let j = 0; j < segments; j++)
    box(
      0x41556a,
      0,
      h * 1.19,
      j * dz - depth / 2,
      width,
      0.12 * beamScale,
      0.09
    );
  for (let i = 0; i < columns; i++) {
    const x = width * ((i + 0.5) / columns - 0.5);
    for (const level of [1.04, 1.18])
      box(0x546d84, x, h * level, 0, 0.18, 0.13 * beamScale, depth);
    for (let j = 0; j < segments; j++) {
      box(
        0x8597a8,
        x,
        h * 1.11,
        (j + 0.5) * dz - depth / 2,
        0.095,
        0.095 * beamScale,
        Math.hypot(dz, rise),
        (j % 2 ? 1 : -1) * Math.atan2(rise, dz)
      );
    }
    for (let j = 0; j < rows; j++) {
      const z = depth * ((j + 0.5) / rows - 0.5);
      box(0x101b2c, x, h * 1.02, z, 2.6, h * 0.03, 0.78);
      box(0xfff2d5, x, h * 1.0025, z, 2.45, h * 0.005, 0.65);
    }
  }
  return build();
}

// Only the surrounding walkway and stands extend beyond the measured court.
const sideSpace = 2;
const standSpace = 5;

function paintFloor(
  canvas: HTMLCanvasElement,
  width: number,
  depth: number,
  full: boolean,
  columns: number,
  rows: number,
  alkmaar: boolean
) {
  const size = full ? 2048 : 768;
  const scale = size / Math.max(width, depth);
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(depth * scale));
  const ctx = canvas.getContext("2d")!;
  ctx.scale(canvas.width / width, canvas.height / depth);
  ctx.fillStyle = alkmaar ? "#53585d" : "#374f6b";
  ctx.fillRect(0, 0, width, depth);
  if (alkmaar) {
    ctx.save();
    ctx.translate(width / 2, depth / 2);
    paintInfield(ctx);
    ctx.restore();
  }
  // Bake broad pools of light into the surface, including on touch devices.
  const radius = Math.min(width / columns, depth / rows) * 0.8;
  for (let i = 0; i < columns; i++)
    for (let j = 0; j < rows; j++) {
      const x = ((i + 0.5) * width) / columns,
        y = ((j + 0.5) * depth) / rows;
      const glow = ctx.createRadialGradient(x, y, 0, x, y, radius);
      glow.addColorStop(0, "#cfeaff24");
      glow.addColorStop(1, "#cfeaff00");
      ctx.fillStyle = glow;
      ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    }
  if (alkmaar) return scale;
  // Stagger the maple strips deterministically across exports and previews.
  let seed = 153;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const strip = Math.max(0.15, width / 600, depth / (full ? 320 : 120));
  for (let y = 0; y < depth; y += strip) {
    for (let x = -random() * strip * 12; x < width;) {
      const size = (8 + random() * 11) * strip;
      ctx.fillStyle = random() > 0.42 ? "#f4bf8907" : "#060f210b";
      ctx.fillRect(x, y, size, strip * 0.94);
      x += size;
    }
  }
  // Bake the walkway into the existing map so the court stays distinct with the grid on.
  ctx.fillStyle = "#101c2c99";
  ctx.fillRect(0, 0, width, standSpace);
  ctx.fillRect(0, depth - standSpace, width, standSpace);
  ctx.fillRect(0, standSpace, sideSpace, depth - 2 * standSpace);
  ctx.fillRect(
    width - sideSpace,
    standSpace,
    sideSpace,
    depth - 2 * standSpace
  );
  return scale;
}

function paintCourtLines(
  canvas: HTMLCanvasElement,
  w: number,
  d: number,
  scale: number
) {
  const ctx = canvas.getContext("2d")!;
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.scale(
    canvas.width / (w + 2 * sideSpace),
    canvas.height / (d + 2 * standSpace)
  );
  ctx.lineWidth = Math.max(Math.min(0.075, Math.min(w, d) * 0.003), 1 / scale);
  ctx.strokeStyle = "#58b7e9";
  ctx.strokeRect(-w / 2, -d / 2, w, d);
  ctx.strokeStyle = "#bec9d6";
  const length = Math.min(w * 0.88, d * 1.32);
  const breadth = Math.min(d * 0.82, w * 0.61);
  const r = Math.min(length * 0.15, breadth * 0.24);
  ctx.strokeRect(-length / 2, -breadth / 2, length, breadth);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  for (let side = 0; side < 2; side++) {
    ctx.beginPath();
    ctx.arc(-length / 2, 0, r * 0.66, -Math.PI / 2, Math.PI / 2);
    ctx.stroke();
    ctx.rotate(Math.PI);
  }
  const count = Math.min(4, Math.max(1, Math.round(length / 17)));
  const lane = length / count;
  for (let i = 0; i < count; i++) {
    ctx.save();
    ctx.translate((i + 0.5 - count / 2) * lane, 0);
    ctx.strokeStyle = "#a5b6cd";
    ctx.strokeRect(-lane * 0.47, -breadth * 0.54, lane * 0.94, breadth * 1.08);
    ctx.beginPath();
    ctx.moveTo(-lane * 0.47, 0);
    ctx.lineTo(lane * 0.47, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, Math.min(lane, breadth) * 0.125, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = "#dca650";
    ctx.strokeRect(-lane * 0.25, -breadth * 0.275, lane * 0.5, breadth * 0.55);
    ctx.strokeRect(-lane * 0.25, -breadth * 0.09, lane * 0.5, breadth * 0.18);
    ctx.restore();
  }
}

// Render a softened fixed-size reflection only while the camera is inside.
function createFloorReflection(geometry: THREE.BufferGeometry, matte: boolean) {
  const mirror = new Reflector(geometry, {
    textureWidth: 768,
    textureHeight: 432,
    multisample: 0,
  });
  const texture = mirror.getRenderTarget().texture;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  const shader = mirror.material as THREE.ShaderMaterial;
  shader.transparent = true;
  shader.depthWrite = false;
  shader.uniforms.strength = { value: 1 };
  if (matte) shader.defines.MATTE_FLOOR = 1;
  shader.fragmentShader = `
    uniform sampler2D tDiffuse;
    uniform float strength;
    varying vec4 vUv;
    void main(){
      vec2 uv=vUv.xy/vUv.w;
      float grain=fract(sin(dot(floor(uv*vec2(3200.,1900.)),vec2(12.9898,78.233)))*43758.545);
      vec3 image=textureLod(tDiffuse,uv+(grain-.5)*vec2(.002,.007),.85+grain*.65).rgb;
      #ifdef MATTE_FLOOR
        // Soft highlights and fine grain on the synthetic sports surface.
        vec3 soft=textureLod(tDiffuse,uv+(grain-.5)*vec2(.01,.045),2.1).rgb;
        float light=0.;
        for(int i=0;i<5;i++){
          vec2 offset=vec2(0.,(float(i)-2.+grain-.5)*.012);
          light+=dot(textureLod(tDiffuse,uv+offset,1.8).rgb,vec3(.2126,.7152,.0722))*.2;
        }
        gl_FragColor=vec4(mix(soft,image,.18)+vec3(.24*grain),strength*(.1+.25*smoothstep(.32,.85,light)));
      #else
        gl_FragColor=vec4(image,strength*.135);
      #endif
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;
  return mirror;
}

export function createSportsHall(
  { width, height, ceilingHeight }: HallField,
  quality: OutdoorQuality,
  venue: "hall" | "alkmaar" = "hall"
) {
  const alkmaar = venue === "alkmaar";
  const full = quality === "full";
  // Model coordinates are metres at the venue's published sport floor size.
  const sx = alkmaar ? width / alkmaarField.width : 1;
  const sz = alkmaar ? height / alkmaarField.height : 1;
  const span = alkmaar ? Math.max(120 * sx, 78 * sz) : Math.max(width, height);
  // Only the presentation uses this fallback. The lowest fixture starts at the configured ceiling.
  const h = alkmaar
    ? eave
    : (ceilingHeight ?? THREE.MathUtils.clamp(span * 0.18, 5, 12));
  const w = alkmaar ? 120 : width + 2 * sideSpace,
    d = alkmaar ? 78 : height + 2 * standSpace;
  const columns = Math.min(32, Math.max(1, Math.round(w / 6)));
  const rows = Math.min(32, Math.max(2, Math.round(d / 6)));
  const group = new THREE.Group();
  group.scale.set(sx, 1, sz);
  group.position.set(width / 2, 0, height / 2);
  const top = alkmaar ? alkmaarRoof() : roof(w, d, h, columns, rows, full);
  group.add(top);
  const track = alkmaar ? createVelodrome(group, top, full) : null;
  const sides = alkmaar
    ? wallSegments.map(({ length, stands, yaw, centerX, centerZ, clock }) => {
        const mesh = alkmaarWall(length, stands, full, clock);
        mesh.rotation.y = yaw;
        mesh.position.set(centerX, 0, centerZ);
        return mesh;
      })
    : [0, 1, 2, 3].map((i) => {
        const mesh = wall(i % 2 ? d : w, h, i % 2 === 0, full);
        mesh.rotation.y = (i * Math.PI) / 2;
        mesh.translateZ(-(i % 2 ? w : d) / 2);
        return mesh;
      });
  group.add(...sides);
  const canvas = document.createElement("canvas");
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = full ? 4 : 1;
  const scale = paintFloor(canvas, w, d, full, columns, rows, alkmaar);
  const material = new THREE.MeshLambertMaterial({ map });
  const floor = new THREE.Mesh(
    alkmaar ? alkmaarFloor() : new THREE.PlaneGeometry(w, d),
    material
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.018;
  floor.receiveShadow = full;
  // Keep the wood and lighting static while the painted lines fade independently.
  const lines = document.createElement("canvas");
  lines.width = canvas.width;
  lines.height = canvas.height;
  if (alkmaar) {
    const ctx = lines.getContext("2d")!;
    ctx.scale(lines.width / w, lines.height / d);
    ctx.translate(w / 2, d / 2);
    paintInfield(ctx, true);
  } else paintCourtLines(lines, width, height, scale);
  const lineMap = new THREE.CanvasTexture(lines);
  lineMap.colorSpace = map.colorSpace;
  lineMap.anisotropy = map.anisotropy;
  const markings = new THREE.Mesh(
    floor.geometry,
    new THREE.MeshLambertMaterial({
      map: lineMap,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  markings.name = "court-markings";
  markings.receiveShadow = full;
  floor.add(markings);
  const mirror = full ? createFloorReflection(floor.geometry, alkmaar) : null;
  if (mirror) floor.add(mirror);
  const key = new THREE.DirectionalLight(0xfff6e8, 1.65);
  const bound = Math.hypot(w, d) / 2 + h;
  key.position.set(-bound * 0.25, bound * 1.5, bound * 0.3);
  if (full) {
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    Object.assign(key.shadow.camera, {
      left: -bound,
      right: bound,
      top: bound,
      bottom: -bound,
      far: bound * 3,
    });
    key.shadow.camera.updateProjectionMatrix();
    key.shadow.normalBias = 0.025;
  }
  group.add(
    floor,
    key,
    key.target,
    new THREE.HemisphereLight(0xdcecff, 0x8798ba, 1.65)
  );
  function fade(mesh: typeof top, distance: number) {
    const alpha = THREE.MathUtils.smoothstep(
      distance,
      0,
      Math.min(1, h * 0.25)
    );
    mesh.visible = alpha > 0;
    mesh.material.opacity = alpha;
    mesh.material.transparent = alpha < 1;
    mesh.material.depthWrite = alpha === 1;
  }
  return {
    group,
    bank: track?.bank,
    setNetProgress: track?.setNetProgress,
    fog: new THREE.Fog(0x101c2c, span * 2 + 30, span * 3 + 80),
    setCourtMarkings(opacity: number) {
      markings.material.opacity = opacity;
      markings.visible = opacity > 0;
    },
    updateCamera({ x, y, z }: THREE.Vector3) {
      const dx = (x - width / 2) / sx,
        dz = (z - height / 2) / sz;
      if (track) {
        let clearance = track.roofAt(dx, dz) - y;
        wallSegments.forEach((side, i) => {
          const distance = side.clearance(dx, dz);
          fade(sides[i], distance);
          clearance = Math.min(clearance, distance);
        });
        fade(top, clearance);
        track.fadeRoof(top.material.opacity);
      } else {
        const halfWidth = width / 2 + 1,
          halfDepth = height / 2 + 1;
        fade(
          top,
          Math.min(h - y, halfWidth - Math.abs(dx), halfDepth - Math.abs(dz))
        );
        fade(sides[0], halfDepth + dz - 0.2);
        fade(sides[1], halfWidth + dx);
        fade(sides[2], halfDepth - dz - 0.2);
        fade(sides[3], halfWidth - dx);
      }
      if (mirror) {
        mirror.visible = top.visible;
        (mirror.material as THREE.ShaderMaterial).uniforms.strength.value =
          top.material.opacity;
      }
    },
    dispose() {
      group.removeFromParent();
      for (const mesh of [top, ...sides]) {
        mesh.dispose();
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
      track?.dispose();
      mirror?.dispose();
      key.dispose();
      floor.geometry.dispose();
      material.dispose();
      map.dispose();
      markings.material.dispose();
      lineMap.dispose();
    },
  };
}
