import { useMemo } from "react";
import type { RacePlayback } from "@/lib/track/race-playback";

// One depth-tested draw call for the active lap. Keep distant dots legible
// and cap their screen size when the camera sweeps through a gate.
const vertexShader = `
 varying float alpha;
 void main(){
 vec4 view=modelViewMatrix*vec4(position,1.);
 gl_Position=projectionMatrix*view;
 gl_PointSize=clamp(35.*projectionMatrix[1][1]/max(.1,-view.z),3.5,8.);
 alpha=.73*smoothstep(.6,3.,-view.z);
 }`;
const fragmentShader = `
 varying float alpha;
 void main(){
 float r=length(gl_PointCoord-.5);
 gl_FragColor=vec4(.76,.91,1.,alpha*(1.-smoothstep(.29,.50,r)));
 }`;

export function RaceGuide({ race }: { race: RacePlayback }) {
  const dots = useMemo(() => {
    const n = Math.min(4096, Math.max(8, Math.round(race.length / 0.42)));
    const coords = new Float32Array(3 * (race.closed ? n : n + 1));
    for (let i = 0; i < coords.length / 3; i++)
      race.point((i * race.length) / n).toArray(coords, i * 3);
    return coords;
  }, [race]);
  return (
    <points frustumCulled={false} renderOrder={1}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[dots, 3]} />
      </bufferGeometry>
      <shaderMaterial
        transparent
        depthWrite={false}
        toneMapped={false}
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
      />
    </points>
  );
}
