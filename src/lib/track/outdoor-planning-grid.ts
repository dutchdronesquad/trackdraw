import * as THREE from "three";

/** A bounded metre grid: decorative scenery never expands the project's field. */
export function createOutdoorPlanningGrid(
  width: number,
  height: number,
  gridStep: number
) {
  // Match the existing export guard against pathological sub-millimetre grids.
  const step = Math.max(
    Number.isFinite(gridStep) && gridStep > 0 ? gridStep : 1,
    Math.max(width, height) / 4096
  );
  const grid = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
      uniforms: { cellSize: { value: step } },
      vertexShader: `
        varying vec2 fieldPosition;
        void main() {
          fieldPosition = (modelMatrix * vec4(position, 1.0)).xz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float cellSize;
        varying vec2 fieldPosition;
        float line(float spacing) {
          vec2 p = fieldPosition / spacing;
          vec2 derivative = max(fwidth(p), vec2(0.00001));
          vec2 distanceToLine = abs(fract(p - 0.5) - 0.5) / derivative;
          float coverage = 1.0 - smoothstep(0.35, 1.0, min(distanceToLine.x, distanceToLine.y));
          // Fade dense minor lines before they alias near the horizon.
          return coverage * (1.0 - smoothstep(0.3, 0.9, max(derivative.x, derivative.y)));
        }
        void main() {
          float minor = line(cellSize);
          float major = line(cellSize * 5.0);
          // Near-white lines stay visible over the grass without changing route colours.
          gl_FragColor = vec4(vec3(0.90, 0.96, 0.83), max(minor * 0.24, major * 0.52));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    })
  );
  grid.name = "outdoor-planning-grid";
  grid.rotation.x = -Math.PI / 2;
  // Ground is -0.018 m; preserve all equipment's existing zero elevation.
  grid.position.y = 0.006;
  grid.renderOrder = 1;
  return grid;
}
