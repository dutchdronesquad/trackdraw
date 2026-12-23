import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { RacePlayback } from "@/lib/track/race-playback";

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
  // Rear antenna and battery strap remain legible in the chase shot.
  part(
    new THREE.CylinderGeometry(0.005, 0.005, 0.107, 6).rotateX(-0.47),
    carbon,
    0,
    0.065,
    -0.124
  );
  part(new THREE.BoxGeometry(0.036, 0.012, 0.014), accent, 0, 0.112, -0.148);
  const merged = mergeGeometries(parts);
  parts.forEach((part) => part.dispose());
  return merged;
}

function propellers() {
  const blades = Array.from({ length: 3 }, (_, i) =>
    new THREE.BoxGeometry(0.016, 0.004, 0.078)
      .translate(0, 0, 0.048)
      .rotateY((i * Math.PI * 2) / 3)
  );
  const geometry = mergeGeometries(blades);
  blades.forEach((blade) => blade.dispose());
  const mesh = new THREE.InstancedMesh(
    geometry,
    new THREE.MeshBasicMaterial({
      color: "#c8edff",
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    }),
    4
  );
  const matrix = new THREE.Matrix4();
  function spin(seconds: number) {
    for (let i = 0; i < 4; i++) {
      const x = i % 2 ? 1 : -1,
        z = i < 2 ? 1 : -1;
      matrix
        .makeRotationY(seconds * 23 * x * z + i * 0.65)
        .setPosition(0.12 * x, 0.046, 0.12 * z);
      mesh.setMatrixAt(i, matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }
  spin(0);
  return { mesh, spin };
}

function tailLamp(accent: string) {
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const radius =
      Math.hypot(
        ((i % size) + 0.5) / size - 0.5,
        (Math.floor(i / size) + 0.5) / size - 0.5
      ) * 2;
    data.set(
      [255, 255, 255, Math.round(255 * Math.max(0, 1 - radius) ** 3)],
      i * 4
    );
  }
  const map = new THREE.DataTexture(data, size, size);
  map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  const lamp = new THREE.Mesh(
    new THREE.PlaneGeometry(),
    new THREE.MeshBasicMaterial({
      transparent: true,
      map,
      color: accent,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    })
  );
  return lamp;
}

// Rebuild a short tapered tube from distance samples, never from previous
// frames. The first frame of a restart therefore has no stale trail.
function lightTrail(accent: string, segments: number) {
  const geometry = new THREE.BufferGeometry();
  const sides = 6;
  const vertices = (segments + 1) * sides;
  const position = new THREE.BufferAttribute(new Float32Array(vertices * 3), 3);
  const normals = new THREE.BufferAttribute(new Float32Array(vertices * 3), 3);
  const fades = new THREE.BufferAttribute(new Float32Array(vertices), 1);
  const color = new THREE.Color(accent);
  const indices: number[] = [];
  for (let i = 0; i <= segments; i++) {
    const fade = 1 - i / segments;
    for (let j = 0; j < sides; j++) {
      const a = i * sides + j,
        b = i * sides + ((j + 1) % sides);
      fades.setX(a, fade);
      if (i < segments) indices.push(a, b, a + sides, b, b + sides, a + sides);
    }
  }
  geometry.setIndex(indices);
  geometry.setAttribute("position", position);
  geometry.setAttribute("normal", normals);
  geometry.setAttribute("fade", fades);
  const mesh = new THREE.Mesh(
    geometry,
    // One tube provides a bright core and a softer halo, without a bloom pass.
    new THREE.ShaderMaterial({
      uniforms: { accent: { value: color } },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      forceSinglePass: true,
      vertexShader: `
       attribute float fade;
       varying float intensity;
       varying vec3 radial;
       varying vec3 eye;
       void main(){
         vec4 view=modelViewMatrix*vec4(position,1.);
         eye=-view.xyz;
         radial=normalMatrix*normal;
         intensity=fade;
         gl_Position=projectionMatrix*view;
       }`,
      fragmentShader: `
       uniform vec3 accent;
       varying float intensity;
       varying vec3 radial;
       varying vec3 eye;
       void main(){
         float facing=abs(dot(normalize(radial),normalize(eye)));
         float core=smoothstep(.65,.97,facing);
         vec3 tint=mix(accent,vec3(1.),.43*core*intensity);
         gl_FragColor=vec4(tint,intensity*(.46*facing+.54*core));
         #include <colorspace_fragment>
       }`,
    })
  );
  mesh.frustumCulled = false;
  const axis = new THREE.Vector3(),
    right = new THREE.Vector3(),
    up = new THREE.Vector3();
  function draw(
    race: RacePlayback,
    distance: number,
    width: number,
    index: number
  ) {
    const length = Math.min(
      5 + Math.min(width * 15, 6),
      distance,
      race.length * 0.4
    );
    let point = race.racerPoint(distance, index);
    for (let i = 0; i <= segments; i++) {
      const next = race.racerPoint(
        Math.max(0, distance - (length * (i + 1)) / segments),
        index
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
        const x = Math.cos(angle),
          y = Math.sin(angle);
        normals.setXYZ(
          i * sides + j,
          right.x * x + up.x * y,
          right.y * x + up.y * y,
          right.z * x + up.z * y
        );
        position.setXYZ(
          i * sides + j,
          point.x + radius * (right.x * x + up.x * y),
          point.y + radius * (right.y * x + up.y * y),
          point.z + radius * (right.z * x + up.z * y)
        );
      }
      point = next;
    }
    position.needsUpdate = true;
    normals.needsUpdate = true;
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
  const props = propellers();
  const lamp = tailLamp(accent);
  drone.add(props.mesh);
  const trail = lightTrail(accent, reduced ? 12 : 36);
  const group = new THREE.Group();
  group.name = "Race drone " + accent;
  // A small light keeps the pilot visible when the airframe is sub-pixel.
  const light = new THREE.Mesh(
    new THREE.SphereGeometry(1, 12, 8),
    new THREE.MeshBasicMaterial({ color: accent, toneMapped: false })
  );
  group.add(drone, trail.mesh, light, lamp);
  function draw(
    race: RacePlayback,
    distance: number | null,
    trails: boolean,
    camera: THREE.Camera,
    seconds = 0,
    index = 0
  ) {
    group.visible = distance !== null;
    if (distance === null) return;
    const pose = race.pose(distance, index);
    drone.position.copy(pose.position);
    drone.up.copy(pose.up);
    drone.lookAt(pose.position.clone().add(pose.forward));
    drone.rotateX(0.21);
    if (!reduced) props.spin(seconds);
    const range = camera.position.distanceTo(pose.position);
    lamp.position
      .set(0, 0, -0.14)
      .applyQuaternion(drone.quaternion)
      .add(pose.position);
    lamp.quaternion.copy(camera.quaternion);
    lamp.scale.setScalar(Math.max(0.43, range * 0.046));
    light.position.copy(pose.position);
    light.scale.setScalar(range * 0.005);
    light.visible = range > 16;
    trail.mesh.visible = trails && distance > 0;
    if (trail.mesh.visible)
      trail.draw(race, distance, Math.max(0.075, range * 0.006), index);
  }
  function dispose() {
    lamp.material.map?.dispose();
    lamp.material.dispose();
    lamp.geometry.dispose();
    props.mesh.dispose();
    for (const mesh of [drone, trail.mesh, light, props.mesh]) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  }
  return { group, draw, dispose };
}

// Reveal the complete authored line during the director's closing wide shot.
// Sample the route once and change the draw range, even when seeking backwards.
export function createLapTrace(race: RacePlayback, reduced: boolean) {
  const segments = THREE.MathUtils.clamp(
    Math.ceil(race.length * 4),
    64,
    reduced ? 384 : 1536
  );
  const sides = 4;
  const geometry = new THREE.TubeGeometry(
    race.curve,
    segments,
    THREE.MathUtils.clamp(race.length * 0.00086, 0.025, 0.19),
    sides,
    race.closed
  );
  const material = new THREE.MeshBasicMaterial({
    color: "#83eaff",
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.visible = false;
  function draw(progress: number) {
    const amount = THREE.MathUtils.smoothstep(progress, 0.81, 0.975);
    mesh.visible = amount > 0;
    geometry.setDrawRange(0, sides * 6 * Math.floor(segments * amount));
    material.opacity = 0.94 * THREE.MathUtils.smoothstep(progress, 0.81, 0.91);
  }
  return {
    mesh,
    draw,
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}
