import * as THREE from "three";

/** A bounded metre grid: decorative scenery never expands the project's field. */
export function createOutdoorPlanningGrid(
  width: number,
  height: number,
  gridStep: number,
  geometry: THREE.BufferGeometry = new THREE.PlaneGeometry(width, height)
) {
  // Match the existing export guard against pathological sub-millimetre grids.
  const step = Math.max(
    Number.isFinite(gridStep) && gridStep > 0 ? gridStep : 1,
    Math.max(width, height) / 4096
  );
  const grid = new THREE.Mesh(
    geometry,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
      uniforms: {
        fieldSize: { value: new THREE.Vector2(width, height) },
        cellSize: { value: step },
        opacity: { value: 1 },
      },
      vertexShader: `
        varying vec2 fieldPosition;
        void main() {
          fieldPosition = (modelMatrix * vec4(position, 1.0)).xz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec2 fieldSize;
        uniform float cellSize;
        uniform float opacity;
        varying vec2 fieldPosition;
        float line(float spacing) {
          vec2 p = fieldPosition / spacing;
          vec2 derivative = max(fwidth(p), vec2(0.00001));
          vec2 distanceToLine = abs(fract(p - 0.5) - 0.5) / derivative;
          float coverage = 1.0 - smoothstep(0.18, 0.86, min(distanceToLine.x, distanceToLine.y));
          // Fade dense minor lines before they alias near the horizon.
          return coverage * (1.0 - smoothstep(0.065, 0.19, max(derivative.x, derivative.y)));
        }
        void main() {
          if(any(lessThan(fieldPosition,vec2(0.))) || any(greaterThan(fieldPosition,fieldSize))) discard;
          float minor = line(cellSize);
          float major = line(cellSize * 5.0);
          float broad = line(cellSize * 25.0);
          // Keep the hierarchy when individual cells shrink below a few pixels.
          float density = max(fwidth(fieldPosition.x), fwidth(fieldPosition.y)) / cellSize;
          float alpha = max(minor * 0.15, major * 0.36);
          alpha = max(alpha, broad * 0.30 * smoothstep(0.22, 0.65, density));
          // Near-white lines stay visible over the grass without changing route colours.
          gl_FragColor = vec4(vec3(0.90, 0.96, 0.83), alpha * opacity);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    })
  );
  grid.name = "outdoor-planning-grid";
  grid.rotation.x = -Math.PI / 2;
  // Ground is -0.018 m; preserve all equipment's existing zero elevation.
  grid.position.set(width / 2, 0.006, height / 2);
  grid.renderOrder = 1;
  return grid;
}
