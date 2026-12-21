import * as THREE from "three";

// Extend the unbounded backdrop past the fog, without changing the course bounds.
export function gridTerrainSize(span: number) {
  return Math.max(1000, span * 4 + 600);
}

export const GRID_SKY_FRAGMENT = `
  uniform vec3 topColor;
  uniform vec3 horizonColor;
  varying vec3 vWorldPos;
  void main() {
    vec3 ray = normalize(vWorldPos);
    float h = max(0.0,ray.y);
    float t = 1.0-exp(-3.2*h);
    vec3 sky=mix(horizonColor,topColor,t);
    float glow=pow(max(0.0,dot(ray,normalize(vec3(.4,.25,-.6)))),9.0);
    sky+=horizonColor*glow*.23*smoothstep(0.0,.22,h);
    gl_FragColor=vec4(sky,1.0);
    #include <colorspace_fragment>
  }
`;

// Use the same centred graduations as the design grid, even on odd-sized fields.
export function gridBorder(
  width: number,
  height: number,
  step: number,
  color: string,
  accent: string
) {
  return {
    uniforms: {
      halfSize: { value: new THREE.Vector2(width / 2, height / 2) },
      spacing: { value: Math.max(step, 0.0001) },
      base: { value: new THREE.Color(color) },
      ink: { value: new THREE.Color(accent) },
    },
    vertexShader: `
      varying vec2 local;
      void main(){
        local=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
      }`,
    fragmentShader: `
      uniform vec2 halfSize;
      uniform float spacing;
      uniform vec3 base;
      uniform vec3 ink;
      varying vec2 local;
      float tick(float along,float period,float pixel){
        float dist=abs(fract(along/period+.5)-.5)*period;
        return (1.-smoothstep(.012,.012+pixel,dist))*(1.-smoothstep(.14,.46,pixel/period));
      }
      void main(){
        vec2 d=abs(local)-halfSize;
        vec2 footprint=max(fwidth(local),vec2(.0001));
        float edge=max(d.x,d.y);
        float along=d.x>d.y?local.y:local.x;
        float pixel=d.x>d.y?footprint.y:footprint.x;
        float minor=tick(along,spacing,pixel)*.6*step(edge,.15);
        float major=tick(along,spacing*5.,pixel)*step(edge,.32);
        float corners=smoothstep(-.85,-.8,min(d.x,d.y));
        float trim=1.-smoothstep(.045,.09,edge);
        vec3 tint=mix(base,ink,max(max(minor,major),max(trim*.7,corners)));
        gl_FragColor=vec4(tint,1.);
        #include <colorspace_fragment>
      }`,
  };
}

// A soft skirt separates the measured surface from the horizon without adding geometry.
export function gridSurround(
  width: number,
  height: number,
  color: string,
  horizon: string
) {
  return {
    uniforms: {
      halfSize: { value: new THREE.Vector2(width / 2, height / 2) },
      terrain: { value: new THREE.Color(color) },
      horizon: { value: new THREE.Color(horizon) },
    },
    vertexShader: `
      varying vec2 local;
      void main(){
        local=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      uniform vec2 halfSize;
      uniform vec3 terrain;
      uniform vec3 horizon;
      varying vec2 local;
      void main(){
        float outside=length(max(abs(local)-halfSize-.45,vec2(0.)));
        float span=max(halfSize.x,halfSize.y);
        float haze=smoothstep(0.,max(65.,span*3.),outside);
        float shade=.24*exp(-outside*.85);
        vec3 color=mix(terrain*(1.-shade),horizon,haze);
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`,
  };
}
