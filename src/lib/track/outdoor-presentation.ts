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

function grassMaterial(
  texture: THREE.Texture,
  quality: OutdoorQuality,
  width: number,
  height: number
) {
  const material = new THREE.MeshStandardMaterial({
    map: texture,
    roughness: 1,
    ...(quality === "full" ? { bumpMap: texture, bumpScale: 0.035 } : {}),
  });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.fieldSize = { value: new THREE.Vector2(width, height) };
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
      uniform vec2 fieldSize;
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
      // Mown turf stops at the actual field boundary. Let rough grass grow beyond it.
      vec2 margin=abs(grassWorld-fieldSize*.5)-fieldSize*.5;
      float edge=max(margin.x,margin.y);
      float rough=smoothstep(.0,.28,edge);
      float band=sin(grassWorld.y*1.04);
      float stripe=1.+.065*smoothstep(-.25,.25,band)-.032;
      vec3 turf=diffuseColor.rgb*vec3(.92,1.04,1.24)*stripe;
      vec3 verge=diffuseColor.rgb*mix(vec3(.48,.62,.56),vec3(.94,.88,.67),grassPatch);
      diffuseColor.rgb=mix(turf,verge,rough);
      // A fine chalk perimeter fades before it aliases at a grazing angle.
      float pixel=max(fwidth(edge),.001);
      float chalk=(1.-smoothstep(.025,.025+pixel,abs(edge)))*min(1.,.07/pixel);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.68,.74,.56),chalk*.55);`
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
          vec2 p = ray.xz / max(h + 0.15, 0.15) * 2.7 + vec2(3.2, 1.7);
          float clouds = noise(p) * 0.56 + noise(p * 2.1) * 0.28 + noise(p * 4.3) * 0.16;
          color = mix(color, vec3(0.94, 0.96, 1.0),
                      smoothstep(0.51, 0.73, clouds) * smoothstep(0.025, 0.22, h) * 0.76);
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
    count * (quality === "full" ? 9 : 3)
  );
  // Rounded overlapping crowns keep the silhouette organic in both quality levels.
  crowns.material.flatShading = false;
  if (quality === "full") {
    // Vary the silhouette and leaf colour at shared vertices without adding triangles.
    const positions = crowns.geometry.getAttribute("position");
    const shades = new THREE.BufferAttribute(
      new Float32Array(positions.count * 3),
      3
    );
    for (let i = 0; i < positions.count; i++) {
      const x = positions.getX(i),
        y = positions.getY(i),
        z = positions.getZ(i);
      const n = Math.sin(13 * x + 29 * y + 41 * z);
      const scale = 1 + n * 0.135;
      positions.setXYZ(i, x * scale, y * scale, z * scale);
      const light = 0.84 + 0.19 * y + 0.18 * n;
      shades.setXYZ(i, light, light, light);
    }
    crowns.geometry.setAttribute("color", shades);
    crowns.material.vertexColors = true;
  }
  const trunks = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.11, 0.2, 1, 5),
    standard("#685746"),
    count
  );
  // Soft contact patches anchor distant trees beyond the course shadow map.
  const shade = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `
      varying vec2 offset;
      void main(){
        offset=uv*2.-1.;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
      fragmentShader: `
      varying vec2 offset;
      void main(){
        gl_FragColor=vec4(.04,.09,.08,.42*(1.-smoothstep(.05,1.,dot(offset,offset))));
      }`,
    }),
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
    if (keep) {
      trunks.setMatrixAt(index, transform.matrix);
      transform.position.set(x + radius * 0.55, -0.012, z - radius * 0.45);
      transform.rotation.set(-Math.PI / 2, 0, 0.68);
      transform.scale.set(radius * 4, radius * 2.7, 1);
      transform.updateMatrix();
      shade.setMatrixAt(index, transform.matrix);
    }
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
        if (quality === "full") {
          // Smaller sunlit clusters break the smooth silhouettes without extra draw calls.
          for (let side = 0; side < 2; side++) {
            const lobe = layer * 2 + side;
            const angle = branchAngle + side * 1.24;
            transform.position.set(
              x + Math.cos(angle) * radius,
              treeHeight * (0.56 + (0.21 * (lobe % 3)) / 2),
              z + Math.sin(angle) * radius
            );
            transform.scale.set(radius * 0.6, radius * 0.76, radius * 0.59);
            transform.updateMatrix();
            const slot = count * 3 + index * 6 + lobe;
            crowns.setMatrixAt(slot, transform.matrix);
            crowns.setColorAt(
              slot,
              color.clone().multiplyScalar(1.05 + layer * 0.18)
            );
          }
        }
      }
    }
  }
  group.add(trunks, crowns, shade);

  const shelter = new THREE.Group();
  shelter.name = "clubhouse";
  shelter.position.set(width / 2 + 10, 0, -height / 2 - 12);
  // One batch for the clubhouse, its shaded veranda and the split rail fence.
  const pieces = new THREE.InstancedMesh(
    new THREE.BoxGeometry(),
    standard("#ffffff"),
    48
  );
  let used = 0;
  function box(
    tint: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number
  ) {
    transform.position.set(x, y, z);
    transform.rotation.set(0, 0, 0);
    transform.scale.set(w, h, d);
    transform.updateMatrix();
    pieces.setMatrixAt(used, transform.matrix);
    pieces.setColorAt(used++, color.set(tint));
  }
  box("#c1ab84", 0, 1.35, 0, 7, 2.7, 4);
  box("#66513b", 0, 0.14, 2.7, 7.7, 0.28, 1.6);
  box("#433c33", -1.75, 1.24, 2.035, 1.16, 2, 0.08);
  box("#253942", 1.3, 1.54, 2.045, 3.35, 1.25, 0.1);
  box("#526975", -3.53, 1.5, 0, 0.08, 1.2, 2.35);
  for (let i = 0; i < 4; i++)
    box("#efe3cd", -0.36 + i * 1.11, 1.54, 2.12, 0.065, 1.32, 0.08);
  box("#364848", 0, 2.63, 2.92, 7.8, 0.16, 2);
  for (const x of [-3.48, -0.77, 3.48])
    box("#6e4b31", x, 1.4, 3.42, 0.15, 2.5, 0.15);
  for (let i = 0; i < 10; i++) {
    box("#977d58", -4.5 - 2.6 * i, 0.59, 4.2, 0.15, 1.2, 0.15);
    if (i < 9)
      for (const y of [0.48, 0.95])
        box("#b29b75", -5.8 - 2.6 * i, y, 4.2, 2.62, 0.12, 0.08);
  }
  pieces.count = used;
  pieces.castShadow = quality === "full";
  pieces.receiveShadow = quality === "full";
  shelter.add(pieces);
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
  roof.castShadow = quality === "full";
  shelter.add(roof);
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
    grassMaterial(texture, quality, width, height)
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
