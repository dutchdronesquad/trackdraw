import * as THREE from "three";
import type { getLeadIn } from "./lead-in";

export function createLeadIn3D(
  branch: NonNullable<ReturnType<typeof getLeadIn>>,
  offset: number
) {
  const vertices = branch.samples.map(
    (p) => new THREE.Vector3(p.x, (p.z ?? 0) + offset, p.y)
  );
  const line = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(vertices),
    new THREE.LineDashedMaterial({
      color: "#64748b",
      dashSize: 0.14,
      gapSize: 0.14,
    })
  );
  line.computeLineDistances();
  const marker = new THREE.Mesh(
    new THREE.SphereGeometry(0.13, 12, 8),
    new THREE.MeshBasicMaterial({ color: "#64748b" })
  );
  marker.position.copy(vertices.at(-1)!);
  line.raycast = marker.raycast = () => {};
  line.add(marker);
  return line;
}
