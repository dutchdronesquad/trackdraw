import * as THREE from "three";
import type { FieldSpec } from "@/lib/types";
import type { OutdoorQuality } from "./outdoor-presentation";

type HallField = Pick<FieldSpec, "width" | "height" | "ceilingHeight">;

// Each side and the roof can disappear independently, in one draw call each.
function structure(name: string) {
  const transforms: THREE.Matrix4[] = [];
  const colors: THREE.Color[] = [];
  function box(
    color: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    angle = 0
  ) {
    const matrix = new THREE.Matrix4().makeRotationX(angle);
    matrix.scale(new THREE.Vector3(w, h, d)).setPosition(x, y, z);
    transforms.push(matrix);
    colors.push(new THREE.Color(color));
  }
  function build() {
    const mesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(),
      new THREE.MeshBasicMaterial({ toneMapped: false }),
      transforms.length
    );
    mesh.name = name;
    transforms.forEach((m, i) => {
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, colors[i]);
    });
    return mesh;
  }
  return { box, build };
}

function wall(
  length: number,
  clearance: number,
  stands: boolean,
  full: boolean
) {
  const { box, build } = structure(stands ? "Bleachers" : "End wall");
  // Local +Z points into the hall.
  const h = clearance;
  box(0x263953, 0, h * 0.6, -0.1, length, h * 1.2, 0.2);
  box(0xef9459, 0, h * 0.46, 0.04, length, 0.045, 0.06);
  const bays = Math.min(48, Math.max(2, Math.round(length / 5)));
  const step = length / bays;
  for (let i = 0; i < bays; i++) {
    const x = (i + 0.5) * step - length / 2;
    box(0x86aac9, x, h * 0.75, 0.04, step * 0.91, h * 0.26, 0.06);
    box(0x112339, x - step / 2, h * 0.6, 0.12, 0.19, h * 1.2, 0.24);
    box(0x213856, x, h * 0.75, 0.09, step, 0.065, 0.05);
    if (full)
      for (let j = -1; j <= 1; j++)
        box(
          0x203650,
          x + j * step * 0.23,
          h * 0.75,
          0.1,
          0.055,
          h * 0.27,
          0.06
        );
    if (!stands) box(0x122741, x, h * 0.19, 0.07, step * 0.89, h * 0.38, 0.12);
  }
  if (stands) {
    const rows = full ? 8 : 4;
    const seats = Math.min(96, Math.ceil(length / (full ? 1.25 : 2.5)));
    const palette = [0xbb552f, 0x245084, 0x43729b, 0xe68843, 0x142a43];
    for (let j = 0; j < rows; j++) {
      const z = 3.6 - (j * 3) / rows,
        y = h * (0.1 + (j * 0.29) / rows);
      box(0x13253a, 0, y / 2, z, length, y, 3.1 / rows);
      for (let i = 0; i < seats; i++)
        box(
          palette[(i * 3 + j * 2 + (i % 4)) % 5],
          length * ((i + 0.5) / seats - 0.5),
          y + h * 0.014,
          z,
          (length / seats) * 0.93,
          h * 0.028,
          2.4 / rows
        );
    }
    box(0x56b1da, 0, h * 0.1, 4, length, 0.045, 0.08);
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
  box(0x152338, 0, h * 1.2 + 0.1, 0, width, 0.2, depth);
  const beamScale = Math.min(1, h / 2);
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

function court(
  width: number,
  depth: number,
  full: boolean,
  columns: number,
  rows: number
) {
  const canvas = document.createElement("canvas");
  const size = full ? 2048 : 768;
  const scale = size / Math.max(width, depth);
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(depth * scale));
  const ctx = canvas.getContext("2d")!;
  ctx.scale(scale, scale);
  ctx.fillStyle = "#374f6b";
  ctx.fillRect(0, 0, width, depth);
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
  ctx.translate(width / 2, depth / 2);
  const w = width - 4,
    d = depth - 10;
  ctx.lineWidth = Math.max(0.045, 1 / scale);
  ctx.strokeStyle = "#acc7d6";
  ctx.strokeRect(-w / 2, -d / 2, w, d);
  const count = Math.min(4, Math.max(1, Math.floor(w / d)));
  const lane = w / count;
  const r = Math.min(lane, d) * 0.13;
  for (let i = 0; i < count; i++) {
    ctx.save();
    ctx.translate((i + 0.5 - count / 2) * lane, 0);
    ctx.strokeStyle = "#c89959";
    ctx.strokeRect(-lane * 0.42, -d * 0.44, lane * 0.84, d * 0.88);
    ctx.beginPath();
    ctx.moveTo(-lane * 0.42, 0);
    ctx.lineTo(lane * 0.42, 0);
    ctx.stroke();
    ctx.strokeStyle = "#8399b1";
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
    for (let end = 0; end < 2; end++) {
      ctx.strokeRect(-r, d * 0.44 - r * 1.4, 2 * r, r * 1.4);
      ctx.beginPath();
      ctx.arc(0, d * 0.44, r * 2, Math.PI, 2 * Math.PI);
      ctx.stroke();
      ctx.rotate(Math.PI);
    }
    ctx.restore();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = full ? 4 : 1;
  return map;
}

export function createSportsHall(
  { width, height, ceilingHeight }: HallField,
  quality: OutdoorQuality
) {
  const full = quality === "full";
  const span = Math.max(width, height);
  // Only the presentation uses this fallback. The lowest fixture starts at the configured ceiling.
  const h = ceilingHeight ?? THREE.MathUtils.clamp(span * 0.18, 5, 12);
  const w = width + 4,
    d = height + 10;
  const columns = Math.min(32, Math.max(1, Math.round(w / 6)));
  const rows = Math.min(32, Math.max(2, Math.round(d / 6)));
  const group = new THREE.Group();
  group.position.set(width / 2, 0, height / 2);
  const top = roof(w, d, h, columns, rows, full);
  group.add(top);
  const sides = [0, 1, 2, 3].map((i) => {
    const mesh = wall(i % 2 ? d : w, h, i % 2 === 0, full);
    mesh.rotation.y = (i * Math.PI) / 2;
    mesh.translateZ(-(i % 2 ? w : d) / 2);
    group.add(mesh);
    return mesh;
  });
  const map = court(w, d, full, columns, rows);
  const reflection = { value: 1 };
  const material = new THREE.MeshLambertMaterial({ map });
  if (full) {
    // Project the regular light array onto a virtual plane below the floor.
    // No second scene render or reflection texture is needed.
    material.onBeforeCompile = (shader) => {
      shader.uniforms.reflectionStrength = reflection;
      shader.uniforms.hallSize = { value: new THREE.Vector3(w, h, d) };
      shader.uniforms.lampCount = { value: new THREE.Vector2(columns, rows) };
      shader.fragmentShader =
        "uniform float reflectionStrength; uniform vec3 hallSize; uniform vec2 lampCount;\n" +
        shader.fragmentShader.replace(
          "#include <opaque_fragment>",
          `
        vec3 ray = transformDirectionByInverseViewMatrix(-vViewPosition, viewMatrix);
        vec2 lightUV = vMapUv + vec2(ray.x,-ray.z) * hallSize.y / (max(-ray.y,0.001)*hallSize.xz);
        vec2 delta = (fract(lightUV*lampCount)-0.5)*hallSize.xz/lampCount;
        if(all(lessThan(abs(lightUV-0.5),vec2(0.5)))) {
          delta /= vec2(1.6,0.75);
          outgoingLight += reflectionStrength*vec3(0.065,0.062,0.055)*exp(-dot(delta,delta)*1.6);
        }
        #include <opaque_fragment>`
        );
    };
  }
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, d), material);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.018;
  floor.receiveShadow = full;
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
    fog: new THREE.Fog(0x101c2c, span * 2 + 30, span * 3 + 80),
    updateCamera({ x, y, z }: THREE.Vector3) {
      fade(top, Math.min(h - y, x + 1, width + 1 - x, z + 1, height + 1 - z));
      reflection.value = top.material.opacity;
      fade(sides[0], z + 0.8);
      fade(sides[1], x + 1);
      fade(sides[2], height + 0.8 - z);
      fade(sides[3], width + 1 - x);
    },
    dispose() {
      group.removeFromParent();
      for (const mesh of [top, ...sides]) {
        mesh.dispose();
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
      key.dispose();
      floor.geometry.dispose();
      material.dispose();
      map.dispose();
    },
  };
}
