import { memo, useEffect, useMemo } from "react";
import { useThree } from "@react-three/fiber";
import { CanvasTexture } from "three";
import { getShapeTopY } from "@/components/canvas/preview3d/items/TrackItem3D";
import type { PolylineShape, Shape } from "@/lib/types";
import { useEditor } from "@/store/editor";
import { editorObstacleNumbers } from "./obstacle-numbers";

const vertexShader = `
 uniform float diameter;
 uniform float side;
 varying vec2 tile;
 void main(){
   float i=float(gl_VertexID);
   tile=vec2(mod(i,side),floor(i/side));
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
   gl_PointSize=diameter;
 }`;

const fragmentShader = `
 uniform sampler2D atlas;
 uniform float side;
 varying vec2 tile;
 void main(){
   gl_FragColor=texture2D(atlas,(tile+gl_PointCoord)/side);
 }`;

// One texture for the whole sequence, reused when positions or order change.
function numberAtlas(side: number) {
  const tile = 64;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = side * tile;
  const ctx = canvas.getContext("2d")!;
  ctx.font = "bold 34px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (let i = 0; i < side * side; i++) {
    const x = ((i % side) + 0.5) * tile,
      y = (Math.floor(i / side) + 0.5) * tile;
    ctx.fillStyle = "#0f172a";
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, 29, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#fff";
    ctx.fillText(String(i + 1), x, y + 1, 48);
  }
  const texture = new CanvasTexture(canvas);
  texture.flipY = false;
  return texture;
}

// A single draw call. Camera motion only updates Three's projection matrix.
export const ObstacleNumbers3D = memo(function ObstacleNumbers3D({
  shapes,
  draft,
}: {
  shapes: readonly Shape[];
  draft: PolylineShape | null;
}) {
  const design = useEditor((s) => s.track.design);
  const dpr = useThree((s) => s.viewport.dpr);
  const numbers = editorObstacleNumbers(design, draft ?? undefined);
  const side = Math.max(1, Math.ceil(Math.sqrt(numbers.size)));
  const atlas = useMemo(() => numberAtlas(side), [side]);
  useEffect(() => () => atlas.dispose(), [atlas]);
  const uniforms = useMemo(
    () => ({
      atlas: { value: atlas },
      side: { value: side },
      diameter: { value: 22 * dpr },
    }),
    [atlas, side, dpr]
  );
  const positions = useMemo(() => {
    const values = new Float32Array(numbers.size * 3);
    for (const shape of shapes) {
      const n = numbers.get(shape.id);
      if (n !== undefined)
        values.set([shape.x, getShapeTopY(shape) + 0.65, shape.y], (n - 1) * 3);
    }
    return values;
  }, [numbers, shapes]);
  if (!numbers.size) return null;
  return (
    <points renderOrder={12} raycast={() => null} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <shaderMaterial
        transparent
        depthTest={false}
        depthWrite={false}
        toneMapped={false}
        uniforms={uniforms}
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
      />
    </points>
  );
});
