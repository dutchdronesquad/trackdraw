import * as THREE from "three";
import { createOutdoorPlanningGrid } from "./outdoor-planning-grid";

export type OutdoorQuality = "full" | "low";

const OUTDOOR_HORIZON = "#c2d7e0";
const SUN = new THREE.Vector3(-0.59, 0.65, 0.48).normalize();

function random(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function grassTexture(quality: OutdoorQuality, extent: number) {
  const size = quality === "full" ? 256 : 128;
  const next = random(1064);
  const data = new Uint8Array(size * size * 4);
  const layers = [4, 16, 32].map((period) => ({
    period,
    values: Array.from({ length: period ** 2 }, next),
  }));
  const sample = (x: number, y: number, layer: (typeof layers)[number]) => {
    const { period, values } = layer;
    const u = (x * period) / size;
    const v = (y * period) / size;
    const i = Math.floor(u);
    const j = Math.floor(v);
    const blend = (t: number) => t * t * (3 - 2 * t);
    const at = (a: number, b: number) =>
      values[(a % period) + (b % period) * period];
    const s = blend(u - i);
    const t = blend(v - j);
    return THREE.MathUtils.lerp(
      THREE.MathUtils.lerp(at(i, j), at(i + 1, j), s),
      THREE.MathUtils.lerp(at(i, j + 1), at(i + 1, j + 1), s),
      t
    );
  };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const patch = sample(x, y, layers[0]);
      const grain =
        sample(x, y, layers[1]) * 13 +
        sample(x, y, layers[2]) * 9 +
        next() * 13 -
        17;
      const mowing = Math.cos((y / size) * 8 * Math.PI) * 2.8;
      const i = (y * size + x) * 4;
      data[i] = 78 + patch * 24 + grain * 0.65 + mowing;
      data[i + 1] = 108 + patch * 22 + grain * 0.8 + mowing;
      data[i + 2] = 47 + patch * 13 + grain * 0.5 + mowing;
      data[i + 3] = 255;
    }
  }
  const texture = new THREE.DataTexture(data, size, size);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = quality === "full" ? 4 : 1;
  texture.repeat.setScalar(extent / 24);
  texture.needsUpdate = true;
  return texture;
}

function grassMaterial(texture: THREE.Texture, quality: OutdoorQuality) {
  const material = new THREE.MeshStandardMaterial({
    map: texture,
    roughness: 1,
    ...(quality === "full" ? { bumpMap: texture, bumpScale: 0.035 } : {}),
  });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying vec2 grassWorld;"
      )
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\ngrassWorld = (modelMatrix * vec4(transformed, 1.0)).xz;"
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
      varying vec2 grassWorld;
      float grassHash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float grassNoise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(grassHash(i), grassHash(i + vec2(1, 0)), f.x),
                   mix(grassHash(i + vec2(0, 1)), grassHash(i + 1.0), f.x), f.y);
      }`
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
      // Blend an offset, rotated sample of the same tile to break up aerial repeats.
      vec2 secondUV = mat2(0.8, 0.6, -0.6, 0.8) * grassWorld / 41.0;
      diffuseColor.rgb = mix(diffuseColor.rgb, texture2D(map, secondUV).rgb, 0.42);
      float grassPatch = grassNoise(grassWorld * 0.055) * 0.65
                  + grassNoise(grassWorld * 0.19) * 0.35;
      diffuseColor.rgb *= mix(vec3(0.82, 0.89, 0.75), vec3(1.13, 1.07, 0.96), grassPatch);
      // Broad, very subtle mowing bands follow the field rather than the texture tile.
      diffuseColor.rgb *= 1.0 + sin(grassWorld.y * 0.7) * 0.018;`
      );
  };
  return material;
}

function sky() {
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(1, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        horizon: { value: new THREE.Color(OUTDOOR_HORIZON) },
        zenith: { value: new THREE.Color("#438dc4") },
        sunDirection: { value: SUN },
      },
      vertexShader: `
        varying vec3 direction;
        void main() {
          direction = position;
          vec4 clip = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
          gl_Position = clip.xyww;
        }
      `,
      fragmentShader: `
        varying vec3 direction;
        uniform vec3 horizon;
        uniform vec3 zenith;
        uniform vec3 sunDirection;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }
        float noise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
                     mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y);
        }
        void main() {
          vec3 ray = normalize(direction);
          float h = max(0.0, ray.y);
          vec3 color = mix(horizon, zenith, pow(h, 0.57));
          vec2 p = ray.xz / max(h + 0.15, 0.15) * 4.0 + vec2(3.2, 1.7);
          float clouds = noise(p) * 0.56 + noise(p * 2.1) * 0.28 + noise(p * 4.3) * 0.16;
          color = mix(color, vec3(0.94, 0.96, 1.0),
                      smoothstep(0.56, 0.76, clouds) * smoothstep(0.025, 0.22, h) * 0.76);
          float sun = max(dot(ray, sunDirection), 0.0);
          color += vec3(1.0, 0.78, 0.49) *
                   (pow(sun, 20.0) * 0.14 + smoothstep(0.99965, 0.99985, sun) * 1.3);
          gl_FragColor = vec4(color, 1.0);
          #include <tonemapping_fragment>
          // Fog is blended after tone mapping in Three. Match it below the
          // horizon and keep distant ridges out of aerial course views.
          gl_FragColor.rgb = mix(horizon, gl_FragColor.rgb, smoothstep(0.0, 0.12, h));
          float ridge = 0.018 + 0.052 * noise(ray.xz * 6.0) + 0.012 * noise(ray.xz * 25.0);
          float haze = smoothstep(-0.006, 0.012, ray.y) * (1.0 - smoothstep(ridge - 0.003, ridge, ray.y));
          gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.19, 0.30, 0.24), haze * 0.46);
          #include <colorspace_fragment>
        }
      `,
    })
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  return mesh;
}

function addScenery(
  group: THREE.Group,
  width: number,
  height: number,
  quality: OutdoorQuality
) {
  const total = 72;
  const stride = quality === "full" ? 1 : 3;
  const count = total / stride;
  const next = random(42107);
  const standard = (color: string) =>
    new THREE.MeshStandardMaterial({ color, roughness: 1, flatShading: true });
  const crowns = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1, quality === "full" ? 1 : 0),
    standard("#ffffff"),
    count * 3
  );
  // Rounded overlapping crowns keep the silhouette organic in both quality levels.
  crowns.material.flatShading = false;
  const trunks = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.11, 0.2, 1, 5),
    standard("#685746"),
    count
  );
  const transform = new THREE.Object3D();
  const color = new THREE.Color();
  for (let i = 0; i < total; i++) {
    const index = i / stride;
    const keep = i % stride === 0;
    // Small groves with clear gaps instead of a uniform ring of identical trees.
    const grove = Math.floor(i / 6);
    const angle = (grove / 12) * Math.PI * 2 + (next() - 0.5) * 0.38;
    const dx = Math.cos(angle);
    const dz = Math.sin(angle);
    // Intersect the ray with the field plus a buffer before adding the treeline.
    const distance =
      Math.min(
        (width / 2 + 24) / Math.abs(dx),
        (height / 2 + 24) / Math.abs(dz)
      ) +
      next() * 30 +
      (i % 3) * 7;
    const x = dx * distance;
    const z = dz * distance;
    const treeHeight = 4.5 + next() * 6.5;
    const radius = treeHeight * (0.19 + next() * 0.11);
    transform.position.set(x, treeHeight * 0.28, z);
    transform.scale.set(1, treeHeight * 0.58, 1);
    transform.rotation.set(0, angle, 0);
    transform.updateMatrix();
    if (keep) trunks.setMatrixAt(index, transform.matrix);
    for (let layer = 0; layer < 3; layer++) {
      const spread = layer === 0 ? 0 : radius * 0.55;
      const branchAngle = angle + layer * 2.4;
      transform.position.set(
        x + Math.cos(branchAngle) * spread,
        treeHeight * (layer === 0 ? 0.76 : 0.59 + next() * 0.09),
        z + Math.sin(branchAngle) * spread
      );
      transform.scale.set(
        radius * (0.85 + next() * 0.25),
        treeHeight * (layer === 0 ? 0.29 : 0.24),
        radius * (0.85 + next() * 0.25)
      );
      transform.rotation.set(next() * 0.3, branchAngle, next() * 0.3);
      transform.updateMatrix();

      color.setHSL(
        0.25 + next() * 0.065,
        0.27 + next() * 0.12,
        0.16 + next() * 0.07
      );
      if (keep) {
        crowns.setMatrixAt(index * 3 + layer, transform.matrix);
        crowns.setColorAt(index * 3 + layer, color);
      }
    }
  }
  group.add(trunks, crowns);

  const shelter = new THREE.Group();
  shelter.position.set(width / 2 + 10, 0, -height / 2 - 12);
  const wall = new THREE.Mesh(
    new THREE.BoxGeometry(7, 2.7, 4),
    standard("#aa9a80")
  );
  wall.position.y = 1.35;
  const roofSection = new THREE.Shape()
    .moveTo(-2.3, 0)
    .lineTo(0, 1.2)
    .lineTo(2.3, 0)
    .closePath();
  const roof = new THREE.Mesh(
    new THREE.ExtrudeGeometry(roofSection, { depth: 7.6, bevelEnabled: false }),
    standard("#485554")
  );
  roof.rotation.y = Math.PI / 2;
  roof.position.set(-3.8, 2.7, 0);
  const door = new THREE.Mesh(
    new THREE.BoxGeometry(1.3, 2.05, 0.05),
    standard("#554e44")
  );
  door.position.set(-1.7, 1.025, 2.02);
  shelter.add(wall, roof, door);
  group.add(shelter);
}

export function outdoorGroundExtent(width: number, height: number) {
  return Math.max(2000, Math.max(width, height) * 6 + 1000);
}

export function createOutdoorPresentation(
  {
    width,
    height,
    gridStep = 1,
  }: { width: number; height: number; gridStep?: number },
  quality: OutdoorQuality,
  showGrid = false
) {
  const span = Math.max(width, height);
  const extent = outdoorGroundExtent(width, height);
  const group = new THREE.Group();
  const landscape = new THREE.Group();
  landscape.position.set(width / 2, 0, height / 2);
  const texture = grassTexture(quality, extent);
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(extent, extent),
    grassMaterial(texture, quality)
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.018;
  ground.receiveShadow = quality === "full";
  landscape.add(ground);
  if (showGrid) group.add(createOutdoorPlanningGrid(width, height, gridStep));
  addScenery(landscape, width, height, quality);

  const sun = new THREE.DirectionalLight("#fff1d9", 2.2);
  const targetDistance = span * 0.75 + 30;
  sun.position.copy(SUN).multiplyScalar(targetDistance);
  if (quality === "full") {
    const bound = Math.hypot(width, height) / 2 + 14;
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, {
      left: -bound,
      right: bound,
      top: bound,
      bottom: -bound,
      near: 0.5,
      far: targetDistance + bound * 2,
    });
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.bias = -0.00028;
    sun.shadow.normalBias = 0.04;
    sun.shadow.radius = 2.4;
  }
  landscape.add(
    sun,
    sun.target,
    new THREE.HemisphereLight("#cbe6ff", "#7f8052", 1.48)
  );
  group.add(landscape, sky());
  const fog = new THREE.Fog(
    OUTDOOR_HORIZON,
    Math.max(55, span * 0.7),
    Math.max(240, span * 2 + 120)
  );

  return {
    group,
    fog,
    dispose() {
      group.removeFromParent();
      group.traverse((node) => {
        if (
          node instanceof THREE.InstancedMesh ||
          node instanceof THREE.DirectionalLight
        )
          node.dispose();
        if (node instanceof THREE.Mesh) {
          node.geometry.dispose();
          node.material.dispose();
        }
      });
      texture.dispose();
    },
  };
}
