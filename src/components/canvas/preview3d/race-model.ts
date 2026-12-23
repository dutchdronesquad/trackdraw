import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Race } from "@/lib/track/race-simulation";

// Batch the frame, battery, camera, motors and prop guards into one draw call.
function airframe(accent: string) {
  const parts: THREE.BufferGeometry[] = [];
  const carbon = "#182033";
  function part(
    geometry: THREE.BufferGeometry,
    color: string,
    x = 0,
    y = 0,
    z = 0
  ) {
    const rgb = new THREE.Color(color);
    const colors = new THREE.BufferAttribute(
      new Float32Array(geometry.attributes.position.count * 3),
      3
    );
    for (let i = 0; i < colors.count; i++)
      colors.setXYZ(i, rgb.r, rgb.g, rgb.b);
    geometry.setAttribute("color", colors);
    parts.push(geometry.translate(x, y, z));
  }
  for (const sign of [-1, 1]) {
    part(
      new THREE.BoxGeometry(0.034, 0.024, 0.37).rotateY((sign * Math.PI) / 4),
      carbon
    );
    for (const side of [-1, 1]) {
      const x = sign * 0.12,
        z = side * 0.12;
      part(
        new THREE.CylinderGeometry(0.026, 0.023, 0.047, 10),
        carbon,
        x,
        0.02,
        z
      );
      for (let blade = 0; blade < 3; blade++) {
        part(
          new THREE.BoxGeometry(0.016, 0.006, 0.078)
            .translate(0, 0, 0.048)
            .rotateY((blade * Math.PI * 2) / 3 + sign * side * 0.4),
          "#586378",
          x,
          0.046,
          z
        );
      }
      part(
        new THREE.TorusGeometry(0.094, 0.006, 5, 24).rotateX(Math.PI / 2),
        accent,
        x,
        0.046,
        z
      );
      part(
        new THREE.CylinderGeometry(0.018, 0.018, 0.012, 8),
        "#ffffff",
        x,
        0.052,
        z
      );
    }
  }
  part(new THREE.BoxGeometry(0.11, 0.065, 0.22), carbon);
  part(new THREE.BoxGeometry(0.08, 0.046, 0.15), accent, 0, 0.052, 0);
  part(new THREE.BoxGeometry(0.09, 0.052, 0.04), carbon, 0, 0.048, 0);
  part(
    new THREE.CylinderGeometry(0.032, 0.032, 0.04, 12).rotateX(Math.PI / 2),
    "#608097",
    0,
    0.01,
    0.115
  );
  part(new THREE.BoxGeometry(0.108, 0.032, 0.015), accent, 0, 0, -0.116);
  const merged = mergeGeometries(parts);
  parts.forEach((part) => part.dispose());
  return merged;
}

// Rebuild a short tapered tube from distance samples, never from previous
// frames. The first frame of a restart therefore has no stale trail.
function lightTrail(accent: string, segments: number) {
  const geometry = new THREE.BufferGeometry();
  const sides = 6;
  const vertices = (segments + 1) * sides;
  const position = new THREE.BufferAttribute(new Float32Array(vertices * 3), 3);
  const colors = new THREE.BufferAttribute(new Float32Array(vertices * 4), 4);
  const color = new THREE.Color(accent);
  const indices: number[] = [];
  for (let i = 0; i <= segments; i++) {
    const fade = 1 - i / segments;
    for (let j = 0; j < sides; j++) {
      const a = i * sides + j,
        b = i * sides + ((j + 1) % sides);
      colors.setXYZW(a, color.r, color.g, color.b, fade * 0.94);
      if (i < segments) indices.push(a, b, a + sides, b, b + sides, a + sides);
    }
  }
  geometry.setIndex(indices);
  geometry.setAttribute("position", position);
  geometry.setAttribute("color", colors);
  const mesh = new THREE.Mesh(
    geometry,
    new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    })
  );
  mesh.frustumCulled = false;
  const axis = new THREE.Vector3(),
    right = new THREE.Vector3(),
    up = new THREE.Vector3();
  function draw(race: Race, distance: number, width: number) {
    const length = Math.min(4.5, distance, race.length * 0.45);
    let point = race.point(distance);
    for (let i = 0; i <= segments; i++) {
      const next = race.point(
        Math.max(0, distance - (length * (i + 1)) / segments)
      );
      if (i < segments) {
        axis.copy(point).sub(next).normalize();
        up.set(0, 1, 0);
        if (Math.abs(axis.y) > 0.95) up.set(1, 0, 0);
        right.crossVectors(axis, up).normalize();
        up.crossVectors(right, axis);
      }
      const radius = width * (1 - i / segments);
      for (let j = 0; j < sides; j++) {
        const angle = (j * 2 * Math.PI) / sides;
        const x = radius * Math.cos(angle),
          y = radius * Math.sin(angle);
        position.setXYZ(
          i * sides + j,
          point.x + right.x * x + up.x * y,
          point.y + right.y * x + up.y * y,
          point.z + right.z * x + up.z * y
        );
      }
      point = next;
    }
    position.needsUpdate = true;
  }
  return { mesh, draw };
}

export function createRacer(accent: string, reduced: boolean) {
  const drone = new THREE.Mesh(
    airframe(accent),
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.65,
      metalness: 0.1,
    })
  );
  const trail = lightTrail(accent, reduced ? 12 : 36);
  const group = new THREE.Group();
  group.name = "Race drone " + accent;
  // A small light keeps the pilot visible when the airframe is sub-pixel.
  const light = new THREE.Mesh(
    new THREE.SphereGeometry(1, 12, 8),
    new THREE.MeshBasicMaterial({ color: accent, toneMapped: false })
  );
  group.add(drone, trail.mesh, light);
  function draw(
    race: Race,
    distance: number | null,
    trails: boolean,
    camera: THREE.Camera
  ) {
    group.visible = distance !== null;
    if (distance === null) return;
    const pose = race.pose(distance);
    drone.position.copy(pose.position);
    drone.up.copy(pose.up);
    drone.lookAt(pose.position.clone().add(pose.forward));
    const range = camera.position.distanceTo(pose.position);
    light.position.copy(pose.position);
    light.scale.setScalar(range * 0.005);
    light.visible = range > 16;
    trail.mesh.visible = trails && distance > 0;
    if (trail.mesh.visible)
      trail.draw(race, distance, Math.max(0.032, range * 0.0026));
  }
  function dispose() {
    for (const mesh of [drone, trail.mesh, light]) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  }
  return { group, draw, dispose };
}
