import { passageBadges } from "@/lib/track/passage-labels";
import { memo, useEffect, useMemo } from "react";
import { useThree } from "@react-three/fiber";
import { CanvasTexture } from "three";
import { getShapeTopY } from "@/components/canvas/preview3d/items/TrackItem3D";
import type { PolylineShape, Shape, TrackDesign } from "@/lib/types";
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
    <>
      {" "}
      {!draft && (
        <PassageLabels3D
          design={design}
          numbers={numbers}
          positions={positions}
        />
      )}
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
    </>
  );
});

const passageVertexShader = `attribute float row; uniform float rowHeight;
 uniform float diameter; uniform float side; varying vec2 tile;
 void main(){
 float i=float(gl_VertexID);
 tile=vec2(mod(i,side),floor(i/side));
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
 gl_Position.y+=row*rowHeight*gl_Position.w;
 gl_PointSize=diameter;
 }`;

const passageFragmentShader = `uniform sampler2D atlas; uniform float side; varying vec2 tile;
 void main(){
 vec2 uv=gl_PointCoord;
 uv.y=(uv.y-0.5)*4.0+0.5;
 if(uv.y<0.0 || uv.y>1.0)discard;
 gl_FragColor=texture2D(atlas,(tile+uv)/side);
 }`;

// A second batch only for linked visits. Bearings are map-relative even when
// the pilot orbits the scene. The screen-space offset stacks repeated visits.
function PassageLabels3D({
  design,
  numbers,
  positions,
}: {
  design: TrackDesign;
  numbers: ReadonlyMap<string, number>;
  positions: Float32Array;
}) {
  const dpr = useThree((s) => s.viewport.dpr);
  const height = useThree((s) => s.size.height);
  const data = useMemo(() => {
    const xyz: number[] = [],
      offsets: number[] = [],
      labels: string[] = [];
    for (const [id, badge] of passageBadges(design, true) ?? []) {
      const n = numbers.get(id);
      if (!n) continue;
      const i = (n - 1) * 3;
      badge.rows.forEach((text, j) => {
        xyz.push(positions[i], positions[i + 1], positions[i + 2]);
        offsets.push(badge.rows.length - j);
        labels.push(text);
      });
    }
    return {
      positions: new Float32Array(xyz),
      offsets: new Float32Array(offsets),
      key: labels.join("\n"),
    };
  }, [design, numbers, positions]);
  const texture = useMemo(() => {
    if (!data.key) return null;
    const labels = data.key.split("\n");
    const canvas = document.createElement("canvas");
    const side = Math.ceil(Math.sqrt(labels.length));
    canvas.width = side * 160;
    canvas.height = side * 40;
    const ctx = canvas.getContext("2d")!;
    ctx.font = "bold 22px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    labels.forEach((text, i) => {
      const x = ((i % side) + 0.5) * 160,
        y = (Math.floor(i / side) + 0.5) * 40;
      const w = Math.min(156, ctx.measureText(text).width + 18);
      ctx.fillStyle = "#111827";
      ctx.beginPath();
      ctx.roundRect(x - w / 2, y - 18, w, 36, 10);
      ctx.fill();
      ctx.fillStyle = "#99f6e4";
      ctx.fillText(text, x, y + 1, 140);
    });
    const atlas = new CanvasTexture(canvas);
    atlas.flipY = false;
    return atlas;
  }, [data.key]);
  useEffect(() => () => texture?.dispose(), [texture]);
  const uniforms = useMemo(
    () => ({
      atlas: { value: texture },
      side: { value: Math.ceil(Math.sqrt(data.offsets.length)) },
      diameter: { value: 80 * dpr },
      rowHeight: { value: 40 / Math.max(1, height) },
    }),
    [texture, data.offsets.length, dpr, height]
  );
  if (!texture) return null;
  return (
    <points renderOrder={13} raycast={() => null} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          args={[data.positions, 3]}
        />
        <bufferAttribute attach="attributes-row" args={[data.offsets, 1]} />
      </bufferGeometry>
      <shaderMaterial
        transparent
        depthTest={false}
        depthWrite={false}
        toneMapped={false}
        uniforms={uniforms}
        vertexShader={passageVertexShader}
        fragmentShader={passageFragmentShader}
      />
    </points>
  );
}
