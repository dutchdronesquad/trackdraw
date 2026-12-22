import * as THREE from "three";
// Each side and the roof can disappear independently, in one draw call each.
export function structure(name: string, shaded = false) {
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
  function beam(
    color: number,
    from: THREE.Vector3Tuple,
    to: THREE.Vector3Tuple,
    width: number,
    height = width
  ) {
    const a = new THREE.Vector3(...from);
    const b = new THREE.Vector3(...to);
    const delta = b.clone().sub(a);
    box(
      color,
      (a.x + b.x) / 2,
      (a.y + b.y) / 2,
      (a.z + b.z) / 2,
      width,
      height,
      delta.length(),
      -Math.atan2(delta.y, Math.hypot(delta.x, delta.z)),
      Math.atan2(delta.x, delta.z)
    );
  }
  function build() {
    const geometry = new THREE.BoxGeometry();
    if (shaded) {
      // Give the narrow flanges contrast even on devices without shadow maps.
      const shades = [0.72, 0.56, 1, 0.81, 0.95, 0.69].flatMap((level) =>
        Array(12).fill(level)
      );
      geometry.setAttribute(
        "color",
        new THREE.Float32BufferAttribute(shades, 3)
      );
    }
    const mesh = new THREE.InstancedMesh(
      geometry,
      new THREE.MeshBasicMaterial({ toneMapped: false, vertexColors: shaded }),
      transforms.length
    );
    mesh.name = name;
    transforms.forEach((m, i) => {
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, colors[i]);
    });
    return mesh;
  }
  return { box, beam, build };
}
