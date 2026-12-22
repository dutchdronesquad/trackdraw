import * as THREE from "three";
// Each side and the roof can disappear independently, in one draw call each.
export function structure(name: string) {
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
    angle = 0,
    yaw = 0
  ) {
    const matrix = new THREE.Matrix4().makeRotationX(angle);
    if (yaw) matrix.premultiply(new THREE.Matrix4().makeRotationY(yaw));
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
