import * as THREE from "three";

/**
 * Three.js models for TrackDraw's own, unbranded obstacles. The Studio
 * preview, flythrough export and TrackDraw Viewer build the same models.
 *
 * Stated widths and heights are the clear opening. `thick` is the frame's
 * front-to-back depth; the fabric panel around the opening is wider.
 */

const TRIM_COLOR = "#f8fafc";
const LEG_COLOR = "#cbd5e1";
const FOOT_COLOR = "#334155";
const SELECTED_COLOR = "#60a5fa";
const PANEL_WIDTH_FACTOR = 1.7;
const LEG_RADIUS = 0.04;
const CORNER_RADIUS_FACTOR = 0.08;
// Keeps trim just in front of the panel it covers.
const TRIM_LIFT = 0.004;

export interface ObstacleModel {
  group: THREE.Group;
  setSelected: (selected: boolean) => void;
  dispose: () => void;
}

export interface ElevatedObstacleModel extends ObstacleModel {
  setElevation: (elevation: number) => void;
}

export interface DiveGateModel extends ObstacleModel {
  setPose: (pose: { elevation: number; tilt: number }) => void;
}

/** Width of the panel that surrounds an opening, in meters. */
export function getFramePanelWidth(thick = 0.2) {
  return thick * PANEL_WIDTH_FACTOR;
}

export function getConeHeight(radius: number) {
  return radius * 2.76;
}

type Opening = { bottom: number; top: number; toFloor: boolean };

function traceRounded(
  path: THREE.Path,
  halfWidth: number,
  { bottom, top, toFloor }: Opening,
  radius: number
) {
  const r = Math.max(
    0,
    Math.min(radius, halfWidth, (top - bottom) / (toFloor ? 1 : 2))
  );
  const base = toFloor ? 0 : r;
  path.moveTo(-halfWidth + base, bottom);
  path.lineTo(halfWidth - base, bottom);
  if (base) path.absarc(halfWidth - r, bottom + r, r, -Math.PI / 2, 0, false);
  path.lineTo(halfWidth, top - r);
  path.absarc(halfWidth - r, top - r, r, 0, Math.PI / 2, false);
  path.lineTo(-halfWidth + r, top);
  path.absarc(-halfWidth + r, top - r, r, Math.PI / 2, Math.PI, false);
  path.lineTo(-halfWidth, bottom + base);
  if (base)
    path.absarc(-halfWidth + r, bottom + r, r, Math.PI, Math.PI * 1.5, false);
}

/** Walks an arch's inner edge back from right to left, starting at the floor. */
function traceInnerArch(
  path: THREE.Path,
  halfWidth: number,
  { bottom, top }: Opening,
  radius: number
) {
  const r = Math.max(0, Math.min(radius, halfWidth, top - bottom));
  path.lineTo(halfWidth, bottom);
  path.lineTo(halfWidth, top - r);
  path.absarc(halfWidth - r, top - r, r, 0, Math.PI / 2, false);
  path.lineTo(-halfWidth + r, top);
  path.absarc(-halfWidth + r, top - r, r, Math.PI / 2, Math.PI, false);
  path.lineTo(-halfWidth, bottom);
}

function traceOuterArch(
  path: THREE.Path,
  halfWidth: number,
  { bottom, top }: Opening,
  radius: number
) {
  const r = Math.max(0, Math.min(radius, halfWidth, top - bottom));
  path.moveTo(-halfWidth, bottom);
  path.lineTo(-halfWidth, top - r);
  path.absarc(-halfWidth + r, top - r, r, Math.PI, Math.PI / 2, true);
  path.lineTo(halfWidth - r, top);
  path.absarc(halfWidth - r, top - r, r, Math.PI / 2, 0, true);
  path.lineTo(halfWidth, bottom);
}

function extrude(shapes: THREE.Shape[], depth: number) {
  const geometry = new THREE.ExtrudeGeometry(shapes, {
    depth,
    bevelEnabled: false,
    curveSegments: 12,
  });
  geometry.translate(0, 0, -depth / 2);
  return geometry;
}

/** Fabric frame around one or more stacked openings, standing on y = 0. */
function createFramePanels({
  width,
  openingHeight,
  levels,
  thick,
  toFloor,
}: {
  width: number;
  openingHeight: number;
  levels: number;
  thick: number;
  toFloor: boolean;
}) {
  const size = Math.min(width, openingHeight);
  const panel = getFramePanelWidth(thick);
  // Stacked openings share a bar; keep some opening on very thick frames.
  const sharedHalf = Math.min(panel / 2, openingHeight * 0.4);
  const radius = size * CORNER_RADIUS_FACTOR;
  const half = width / 2;
  const top = levels * openingHeight;
  const openings = Array.from({ length: levels }, (_, index): Opening => ({
    bottom: index * openingHeight + (index > 0 ? sharedHalf : 0),
    top: (index + 1) * openingHeight - (index < levels - 1 ? sharedHalf : 0),
    toFloor: index === 0 && toFloor,
  }));

  const body = new THREE.Shape();
  const outer: Opening = {
    bottom: toFloor ? 0 : -panel,
    top: top + panel,
    toFloor,
  };
  if (toFloor) {
    traceOuterArch(body, half + panel, outer, radius + panel);
    traceInnerArch(body, half, openings[0], radius);
  } else {
    traceRounded(body, half + panel, outer, radius + panel);
  }
  for (const opening of openings) {
    if (opening.toFloor) continue;
    const hole = new THREE.Path();
    traceRounded(hole, half, opening, radius);
    body.holes.push(hole);
  }

  // White edge around every opening. It also lines the inside of the frame.
  const edge = panel * 0.16;
  const inner = half - TRIM_LIFT;
  const trims = openings.map((opening) => {
    const trim = new THREE.Shape();
    const inside: Opening = {
      ...opening,
      bottom: opening.toFloor ? 0 : opening.bottom + TRIM_LIFT,
      top: opening.top - TRIM_LIFT,
    };
    const outside: Opening = {
      ...opening,
      bottom: opening.toFloor ? 0 : opening.bottom - edge,
      top: opening.top + edge,
    };
    if (opening.toFloor) {
      traceOuterArch(trim, half + edge, outside, radius + edge);
      traceInnerArch(trim, inner, inside, radius);
    } else {
      traceRounded(trim, half + edge, outside, radius + edge);
      const hole = new THREE.Path();
      traceRounded(hole, inner, inside, radius);
      trim.holes.push(hole);
    }
    return trim;
  });

  // Slanted dark lower legs with a white line above them.
  const lowerLegs: THREE.Shape[] = [];
  if (toFloor) {
    const cut = openingHeight * 0.2;
    const slant = Math.min(panel * 0.75, openingHeight * 0.2);
    const slice = (side: number, from: number | null, to: number) => {
      const near = side * (half + edge);
      const far = side * (half + panel);
      const shape = new THREE.Shape();
      shape.moveTo(near, from === null ? 0 : from + slant);
      shape.lineTo(far, from ?? 0);
      shape.lineTo(far, to);
      shape.lineTo(near, to + slant);
      shape.closePath();
      return shape;
    };
    for (const side of [-1, 1]) {
      lowerLegs.push(slice(side, null, cut));
      trims.push(slice(side, cut, cut + panel * 0.34));
    }
  }

  return {
    body: extrude([body], thick),
    trim: extrude(trims, thick + TRIM_LIFT * 2),
    lowerLegs: lowerLegs.length
      ? extrude(lowerLegs, thick + TRIM_LIFT * 2)
      : null,
  };
}

function litMaterial(
  color: string,
  emissiveIntensity: number,
  roughness = 0.75
) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    emissive: color,
    emissiveIntensity,
  });
}

function shade(color: string) {
  return `#${new THREE.Color(color)
    .lerp(new THREE.Color("#0b1220"), 0.5)
    .getHexString()}`;
}

/** Collects meshes so selection and disposal stay in one place. */
function createModelBase() {
  const group = new THREE.Group();
  const selectable: {
    material: THREE.MeshStandardMaterial;
    emissive: THREE.Color;
    intensity: number;
    selectedIntensity: number;
  }[] = [];
  const mesh = (
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    parent: THREE.Object3D = group
  ) => {
    const result = new THREE.Mesh(geometry, material);
    result.castShadow = true;
    result.receiveShadow = true;
    parent.add(result);
    return result;
  };
  return {
    group,
    mesh,
    selectable(material: THREE.MeshStandardMaterial, selectedIntensity = 0.45) {
      selectable.push({
        material,
        emissive: material.emissive.clone(),
        intensity: material.emissiveIntensity,
        selectedIntensity,
      });
      return material;
    },
    setSelected(selected: boolean) {
      for (const entry of selectable) {
        if (selected) entry.material.emissive.set(SELECTED_COLOR);
        else entry.material.emissive.copy(entry.emissive);
        entry.material.emissiveIntensity = selected
          ? entry.selectedIntensity
          : entry.intensity;
      }
    },
    dispose() {
      const geometries = new Set<THREE.BufferGeometry>();
      const materials = new Set<THREE.Material>();
      group.traverse((object) => {
        if (!(object instanceof THREE.Mesh)) return;
        geometries.add(object.geometry);
        for (const material of [object.material].flat())
          materials.add(material);
      });
      geometries.forEach((geometry) => geometry.dispose());
      materials.forEach((material) => material.dispose());
    },
  };
}

function footGeometry(radius: number) {
  const geometry = new THREE.CylinderGeometry(radius * 0.88, radius, 0.05, 28);
  geometry.translate(0, 0.025, 0);
  return geometry;
}

function footMaterial() {
  return new THREE.MeshStandardMaterial({ color: FOOT_COLOR, roughness: 0.85 });
}

function legMaterial() {
  return new THREE.MeshStandardMaterial({ color: LEG_COLOR, roughness: 0.5 });
}

function legGeometry() {
  const geometry = new THREE.CylinderGeometry(LEG_RADIUS, LEG_RADIUS, 1, 12);
  geometry.translate(0, 0.5, 0);
  return geometry;
}

/**
 * Gate, ladder or tower: `levels` stacked openings above `elevation`. The
 * group stays on the floor so elevated frames keep their legs under them.
 */
export function createUprightFrameModel({
  width,
  openingHeight,
  levels = 1,
  elevation = 0,
  thick = 0.2,
  color,
}: {
  width: number;
  openingHeight: number;
  levels?: number;
  elevation?: number;
  thick?: number;
  color: string;
}): ElevatedObstacleModel {
  const base = createModelBase();
  const panel = getFramePanelWidth(thick);
  const bodyMaterial = base.selectable(litMaterial(color, 0.08), 0.5);
  const trimMaterial = base.selectable(litMaterial(TRIM_COLOR, 0.06));
  const lowerMaterial = base.selectable(litMaterial(shade(color), 0.06));
  const frame = new THREE.Group();
  base.group.add(frame);

  const legX = width / 2 + panel / 2;
  const feet = footGeometry(Math.max(panel * 0.74, 0.12));
  const footMat = footMaterial();
  const legs = legGeometry();
  const legMat = legMaterial();
  const legMeshes = [-legX, legX].map((x) => {
    base.mesh(feet, footMat).position.x = x;
    const leg = base.mesh(legs, legMat);
    leg.position.x = x;
    return leg;
  });

  let standing: boolean | null = null;
  const setElevation = (next: number) => {
    const height = Math.max(next, 0);
    const toFloor = height === 0;
    if (toFloor !== standing) {
      for (const child of frame.children.slice()) {
        frame.remove(child);
        (child as THREE.Mesh).geometry.dispose();
      }
      const panels = createFramePanels({
        width,
        openingHeight,
        levels,
        thick,
        toFloor,
      });
      base.mesh(panels.body, bodyMaterial, frame);
      base.mesh(panels.trim, trimMaterial, frame);
      if (panels.lowerLegs) base.mesh(panels.lowerLegs, lowerMaterial, frame);
      standing = toFloor;
    }
    frame.position.y = height;
    for (const leg of legMeshes) {
      leg.visible = height > panel;
      leg.scale.y = Math.max(height - panel / 2, 0.01);
    }
  };
  setElevation(elevation);

  return {
    group: base.group,
    setSelected: base.setSelected,
    setElevation,
    dispose() {
      base.dispose();
      // Not in the scene graph while the frame is raised.
      lowerMaterial.dispose();
    },
  };
}

/** Horizontal or tilted square opening on four slim legs. */
export function createDiveGateModel({
  size,
  elevation,
  tilt,
  thick = 0.2,
  color,
}: {
  size: number;
  elevation: number;
  tilt: number;
  thick?: number;
  color: string;
}): DiveGateModel {
  const base = createModelBase();
  const frame = new THREE.Group();
  base.group.add(frame);
  const panels = createFramePanels({
    width: size,
    openingHeight: size,
    levels: 1,
    thick,
    toFloor: false,
  });
  for (const geometry of [panels.body, panels.trim])
    geometry.translate(0, -size / 2, 0);
  base.mesh(panels.body, base.selectable(litMaterial(color, 0.08), 0.5), frame);
  base.mesh(panels.trim, base.selectable(litMaterial(TRIM_COLOR, 0.06)), frame);

  const panel = getFramePanelWidth(thick);
  const reach = size / 2 + panel / 2;
  const radius = Math.min(0.055, panel * 0.2);
  const legs = new THREE.CylinderGeometry(radius, radius, 1, 16);
  legs.translate(0, 0.5, 0);
  const aluminium = litMaterial("#788693", 0.17, 0.38);
  const graphite = litMaterial("#36404c", 0.16, 0.65);
  const steel = litMaterial("#dce3e9", 0.08, 0.38);
  const accent = litMaterial(color, 0.12);

  // The raised socket carries the same colour as the fabric, above a rubber sole.
  const feet = new THREE.LatheGeometry(
    [
      [0, 0],
      [3.7, 0],
      [3.7, 0.55],
      [3.3, 0.9],
      [1.85, 1.15],
      [1.45, 2.2],
      [1.45, 4.9],
      [1.32, 5.2],
      [0, 5.2],
    ].map(([x, y]) => new THREE.Vector2(x * radius, y * radius)),
    24
  );
  const band = new THREE.CylinderGeometry(
    1.48 * radius,
    1.48 * radius,
    1.6 * radius,
    20,
    1,
    true
  );
  band.translate(0, 3.65 * radius, 0);
  const socket = new THREE.CylinderGeometry(
    1.26 * radius,
    1.26 * radius,
    3.2 * radius,
    16
  );
  socket.translate(0, -2 * radius, 0);

  // The posts meet the nominal square corners. Bridge the distance from
  // each pivot to the centreline of the rounded fabric corner along its diagonal.
  const cornerRadius = size * CORNER_RADIUS_FACTOR + panel / 2;
  const inset = cornerRadius * (1 - Math.SQRT1_2);
  const tab = new THREE.BoxGeometry(
    Math.SQRT2 * inset,
    2.4 * radius,
    2 * radius
  );
  const hinge = new THREE.CylinderGeometry(
    1.6 * radius,
    1.6 * radius,
    2.6 * radius,
    20
  );
  const pin = new THREE.CylinderGeometry(
    0.78 * radius,
    0.78 * radius,
    2.85 * radius,
    16
  );
  hinge.rotateZ(Math.PI / 2);
  pin.rotateZ(Math.PI / 2);
  const supports = [-1, 1].flatMap((side) =>
    [-1, 1].map((end) => {
      const support = new THREE.Group();
      support.position.x = side * reach;
      const leg = base.mesh(legs, aluminium, support);
      const foot = base.mesh(feet, graphite, support);
      base.mesh(band, accent, foot);
      const pivot = base.mesh(hinge, graphite, support);
      base.mesh(socket, graphite, pivot);
      base.mesh(pin, steel, pivot);
      const bracket = base.mesh(tab, graphite, frame);
      bracket.position.set(
        side * (reach - inset / 2),
        end * (reach - inset / 2),
        0
      );
      bracket.rotation.z = (side * end * Math.PI) / 4;
      base.group.add(support);
      return { support, leg, foot, pivot, bracket, end };
    })
  );

  const setPose = (pose: { elevation: number; tilt: number }) => {
    const angle = THREE.MathUtils.degToRad(pose.tilt);
    frame.position.y = pose.elevation;
    frame.rotation.x = -Math.PI / 2 + angle;
    for (const { support, leg, foot, pivot, bracket, end } of supports) {
      const height = pose.elevation + end * reach * Math.sin(angle);
      support.visible = height > 0.05;
      support.position.z = -end * reach * Math.cos(angle);
      bracket.visible = support.visible;
      if (!support.visible) continue;
      leg.scale.y = height;
      pivot.position.y = height;
      // Compress both fittings together when a tilted corner nearly touches the ground.
      const fittingScale = Math.min(1, height / ((3.6 + 5.2) * radius));
      pivot.scale.y = fittingScale;
      foot.scale.y = fittingScale;
    }
  };
  setPose({ elevation, tilt });

  return {
    group: base.group,
    setSelected: base.setSelected,
    setPose,
    dispose: base.dispose,
  };
}

/** Traffic cone with a square foot and a white band. */
export function createConeModel({
  radius,
  color,
}: {
  radius: number;
  color: string;
}): ObstacleModel {
  const base = createModelBase();
  const footHeight = radius * 0.16;
  const height = getConeHeight(radius) - footHeight;
  const radiusAt = (t: number) => radius * (0.82 - 0.66 * t);
  const foot = base.mesh(
    new THREE.BoxGeometry(radius * 2, footHeight, radius * 2),
    footMaterial()
  );
  foot.position.y = footHeight / 2;
  const bodyMaterial = base.selectable(litMaterial(color, 0.06, 0.7));
  const bandMaterial = base.selectable(litMaterial(TRIM_COLOR, 0.06, 0.7));
  for (const [from, to, material] of [
    [0, 0.42, bodyMaterial],
    [0.42, 0.68, bandMaterial],
    [0.68, 1, bodyMaterial],
  ] as const) {
    const part = base.mesh(
      new THREE.CylinderGeometry(
        radiusAt(to),
        radiusAt(from),
        (to - from) * height,
        28
      ),
      material
    );
    part.position.y = footHeight + ((from + to) / 2) * height;
  }
  return {
    group: base.group,
    setSelected: base.setSelected,
    dispose: base.dispose,
  };
}

/** Opaque banner on two posts, with chevrons that point along local -X, like in 2D. */
export function createBannerModel({
  width,
  height,
  color,
}: {
  width: number;
  height: number;
  color: string;
}): ObstacleModel {
  const base = createModelBase();
  const hem = Math.min(0.12, height * 0.08);
  const bottom = Math.min(0.08, height * 0.1);
  const clothHeight = height - bottom;
  const cloth = base.mesh(
    new THREE.BoxGeometry(width, clothHeight, 0.03),
    base.selectable(litMaterial(color, 0.04, 0.8), 0.3)
  );
  cloth.position.y = bottom + clothHeight / 2;

  const rect = (y: number) => {
    const shape = new THREE.Shape();
    shape.moveTo(-width / 2, y);
    shape.lineTo(width / 2, y);
    shape.lineTo(width / 2, y + hem);
    shape.lineTo(-width / 2, y + hem);
    shape.closePath();
    return shape;
  };
  // Three chevrons that fit both long, low and short, tall banners.
  const arm = Math.min(clothHeight * 0.25, width * 0.14);
  const stroke = arm * 0.8;
  const middle = bottom + clothHeight / 2;
  const chevrons = [-1, 0, 1].map((index) => {
    const x = index * arm * 1.7 + (arm + stroke) / 2;
    const shape = new THREE.Shape();
    shape.moveTo(x, middle - arm);
    shape.lineTo(x - stroke, middle - arm);
    shape.lineTo(x - stroke - arm, middle);
    shape.lineTo(x - stroke, middle + arm);
    shape.lineTo(x, middle + arm);
    shape.lineTo(x - arm, middle);
    shape.closePath();
    return shape;
  });
  base.mesh(
    extrude([rect(bottom), rect(height - hem), ...chevrons], 0.036),
    base.selectable(litMaterial(TRIM_COLOR, 0.04, 0.8), 0.3)
  );

  const posts = legGeometry();
  const postMaterial = legMaterial();
  const feet = footGeometry(0.25);
  const footMat = footMaterial();
  for (const x of [-width / 2, width / 2]) {
    const post = base.mesh(posts, postMaterial);
    post.position.x = x;
    post.scale.y = height;
    base.mesh(feet, footMat).position.x = x;
  }
  return {
    group: base.group,
    setSelected: base.setSelected,
    dispose: base.dispose,
  };
}

/** Outline of a post with a round foot, for use in one lathe geometry. */
export function getFootedPostProfile(height: number, radius = 0.05) {
  return [
    [0, 0],
    [0.25, 0],
    [0.22, 0.05],
    [radius, 0.05],
    [radius, height],
    [0, height],
  ].map(([x, y]) => new THREE.Vector2(x, y));
}

/** Two white chevrons on the lower part of a plain flag. */
export function createFlagArtwork(color: string) {
  const width = 64;
  const height = 320;
  const data = new Uint8Array(width * height * 4);
  const channels = (hex: string) => {
    const value = new THREE.Color(hex).getHex(THREE.SRGBColorSpace);
    return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
  };
  const base = channels(color);
  const trim = channels(TRIM_COLOR);
  for (let row = 0; row < height; row++) {
    for (let col = 0; col < width; col++) {
      // Row 0 is the bottom of the flag. The point of each chevron faces up.
      const offset = row + Math.abs(col - (width - 1) / 2) * 0.6;
      const cover = Math.max(
        ...[84, 116].map((center) =>
          Math.min(1, Math.max(0, 6.5 - Math.abs(offset - center)))
        )
      );
      const index = (row * width + col) * 4;
      for (let channel = 0; channel < 3; channel++)
        data[index + channel] = Math.round(
          base[channel] + (trim[channel] - base[channel]) * cover
        );
      data[index + 3] = 255;
    }
  }
  const texture = new THREE.DataTexture(data, width, height);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}
