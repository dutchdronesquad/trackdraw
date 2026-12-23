import {
  MathUtils,
  Box3,
  InstancedMesh,
  Matrix4,
  Ray,
  Mesh,
  Triangle,
  Vector3,
  type Object3D,
  type BufferGeometry,
} from "three";

// Snapshot only physical track items, excluding the hall, helpers and labels.
// Bucket triangles in world space so queries never walk the whole scene.
export function raceObstacles(scene: Object3D) {
  // Keep contiguous faces together. The same batch can occupy multiple
  // grid cells, but a sight line needs to test it only once.
  type Batch = {
    bounds: Box3;
    faces: Triangle[];
    deck?: string;
    lastRay: number;
  };
  const grid = new Map<number, Map<number, Batch[]>>();
  const large: Batch[] = [];
  const cell = (x: number) => Math.floor(x / 2);
  const box = new Box3();
  function add(geometry: BufferGeometry, matrix: Matrix4, deck?: string) {
    const vertices = geometry.getAttribute("position");
    const index = geometry.index;
    if (!vertices) return;
    const transformed: Vector3[] = [];
    function vertex(i: number) {
      const key = index ? index.getX(i) : i;
      return (transformed[key] ??= new Vector3()
        .fromBufferAttribute(vertices, key)
        .applyMatrix4(matrix));
    }
    const count = index?.count ?? vertices.count;
    const stride = 24 * 3;
    for (let start = 0; start + 2 < count; start += stride) {
      const bounds = new Box3();
      const faces: Triangle[] = [];
      for (let i = start; i + 2 < Math.min(start + stride, count); i += 3) {
        const face = new Triangle(vertex(i), vertex(i + 1), vertex(i + 2));
        faces.push(face);
        bounds
          .expandByPoint(face.a)
          .expandByPoint(face.b)
          .expandByPoint(face.c);
      }
      const batch = {
        bounds: bounds.expandByScalar(1e-7),
        faces,
        deck,
        lastRay: 0,
      };
      box.copy(bounds).expandByScalar(0.9);
      const left = cell(box.min.x),
        right = cell(box.max.x),
        near = cell(box.min.z),
        far = cell(box.max.z);
      if (
        !Number.isSafeInteger(left) ||
        !Number.isSafeInteger(right) ||
        !Number.isSafeInteger(near) ||
        !Number.isSafeInteger(far) ||
        (right - left + 1) * (far - near + 1) > 64
      ) {
        large.push(batch);
        continue;
      }
      for (let x = left; x <= right; x++) {
        let row = grid.get(x);
        if (!row) {
          row = new Map();
          grid.set(x, row);
        }
        for (let z = near; z <= far; z++) {
          const list = row.get(z);
          if (list) list.push(batch);
          else row.set(z, [batch]);
        }
      }
    }
  }
  scene.traverseVisible((root) => {
    if (!root.userData.raceObstacle) return;
    root.updateWorldMatrix(true, true);
    root.traverseVisible((mesh) => {
      if (!(mesh instanceof Mesh)) return;
      const materials = Array.isArray(mesh.material)
        ? mesh.material
        : [mesh.material];
      if (materials.every((m) => !m.visible || m.opacity === 0)) return;
      if (mesh instanceof InstancedMesh) {
        const transform = new Matrix4();
        for (let i = 0; i < mesh.count; i++) {
          mesh.getMatrixAt(i, transform);
          add(mesh.geometry, transform.premultiply(mesh.matrixWorld));
        }
      } else add(mesh.geometry, mesh.matrixWorld, root.userData.startPadId);
    });
  });
  const closest = new Vector3();
  const empty: Batch[] = [];
  // Test sight lines against the same physical geometry used by the pilots.
  // Cells include a 0.9 m pad, so samples at most 1.6 m apart cover the ray.
  const ray = new Ray();
  const hit = new Vector3();
  const sample = new Vector3();
  let query = 0;
  function obscured(eye: Vector3, target: Vector3) {
    ray.origin.copy(eye);
    ray.direction.subVectors(target, eye).normalize();
    const length = eye.distanceTo(target);
    query++;
    function blocks(batch: Batch) {
      if (batch.lastRay === query) return false;
      batch.lastRay = query;
      if (!ray.intersectsBox(batch.bounds)) return false;
      for (const { a, b, c } of batch.faces) {
        if (
          ray.intersectTriangle(a, b, c, false, hit) &&
          hit.distanceToSquared(eye) < length * length
        )
          return true;
      }
      return false;
    }
    if (large.some(blocks)) return true;
    const steps = Math.min(128, Math.ceil(length / 1.6));
    let previous: Batch[] | undefined;
    for (let i = 0; i <= steps && steps > 0; i++) {
      sample.lerpVectors(eye, target, i / steps);
      const nearby = grid.get(cell(sample.x))?.get(cell(sample.z));
      if (nearby !== previous && nearby?.some(blocks)) return true;
      previous = nearby;
    }
    return false;
  }
  const clearance = (point: Vector3, away?: Vector3, ignoreDeck?: string) => {
    let best = 0.9 ** 2;
    const nearby = grid.get(cell(point.x))?.get(cell(point.z)) ?? empty;
    for (const list of [large, nearby])
      for (const { bounds, faces, deck } of list) {
        if (ignoreDeck && deck === ignoreDeck) continue;
        if (bounds.clampPoint(point, closest).distanceToSquared(point) >= best)
          continue;
        for (const tri of faces) {
          tri.closestPointToPoint(point, closest);
          const squared = closest.distanceToSquared(point);
          if (squared < best) {
            best = squared;
            away?.subVectors(point, closest).normalize();
          }
        }
      }
    return Math.sqrt(best);
  };
  return Object.assign(clearance, { obscured });
}

export type Clearance = ReturnType<typeof raceObstacles>;

// Keep every line in the same connected opening as the authored centre.
// Distance to the nearest surface is a bound on travel in *any* direction.
// Tight spots propagate upstream to let pilots merge before a gate.
export function fitRaceCorridor(
  centers: Vector3[],
  offsets: Vector3[],
  step: number,
  closed: boolean,
  clearance: Clearance
) {
  const n = centers.length - 1;
  const wrap = (i: number) =>
    closed ? MathUtils.euclideanModulo(i, n) : MathUtils.clamp(i, 0, n);
  const corrections = centers.map(() => new Vector3());
  const limits = centers.map(() => 0.6);
  const away = new Vector3();
  const pad = 0.26;
  const reach = Math.min(n, Math.ceil(1.6 / step));
  // A line grazing a crossbar can be moved slightly within its opening.
  // Never search for an unrelated route through a different level.
  for (let i = 0; i <= n; i++) {
    const p = centers[i].clone().add(corrections[i]);
    away.setScalar(0);
    const shift = pad + 0.04 - clearance(p, away);
    if (shift <= 0) continue;
    for (let k = -reach; k <= reach; k++) {
      const delta = corrections[wrap(i + k)];
      delta
        .addScaledVector(
          away,
          shift * (1 - MathUtils.smootherstep(Math.abs(k), 0, reach))
        )
        .clampLength(0, 0.32);
    }
  }
  if (closed) corrections[n].copy(corrections[0]);
  for (let i = 0; i <= n; i++) {
    centers[i].add(corrections[i]);
    centers[i].y = Math.max(0.23, centers[i].y);
  }
  let blocked = false;
  for (let i = 0; i < n; i++) {
    const start = centers[i],
      end = centers[i + 1];
    const distance = start.distanceTo(end);
    // Cap work for unusually long imported tracks. The subtracted half
    // interval makes a coarser check conservative as well.
    const count = MathUtils.clamp(Math.ceil(distance / 0.1), 1, 64);
    let nearest = Infinity;
    for (let j = 0; j < count; j++) {
      const p = start.clone().lerp(end, (j + 0.5) / count);
      nearest = Math.min(nearest, clearance(p) - distance / (2 * count));
    }
    if (nearest < 0.21) blocked = true;
    const available = Math.max(0, nearest - 0.21);
    if (available > 0.56) continue;
    for (let k = -reach; k <= reach + 1; k++) {
      const t = wrap(i + k);
      const ease = MathUtils.smootherstep(
        Math.min(Math.abs(k), Math.abs(k - 1)),
        0,
        reach
      );
      limits[t] = Math.min(limits[t], MathUtils.lerp(available, 0.6, ease));
    }
  }
  if (closed) limits[n] = limits[0];
  for (let i = 0; i <= n; i++) {
    offsets[i].clampLength(0, limits[i]);
    if (Math.abs(offsets[i].y) > centers[i].y - 0.21)
      offsets[i].multiplyScalar((centers[i].y - 0.21) / Math.abs(offsets[i].y));
  }
  return blocked;
}
