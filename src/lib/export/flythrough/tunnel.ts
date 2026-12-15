import * as THREE from "three";
import { TUNNEL_DEFAULT_COLOR } from "@/lib/track/shape2d";
import { createTunnelGeometry } from "@/lib/track/tunnel-geometry";
import type { TunnelShape } from "@/lib/types";
import { getGateLadderYawRadians, makeMat } from "./shared";

export function addTunnelSceneShapes(shape: TunnelShape, scene: THREE.Scene) {
  const group = new THREE.Group();
  group.position.set(shape.x, 0, shape.y);
  group.rotation.y = getGateLadderYawRadians(shape.rotation);
  group.add(
    new THREE.Mesh(
      createTunnelGeometry(shape),
      makeMat(shape.color ?? TUNNEL_DEFAULT_COLOR)
    )
  );
  scene.add(group);
}
