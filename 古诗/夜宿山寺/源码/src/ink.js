import * as T from 'three';

export const {sin,cos,PI,max,min,abs,pow,sqrt,exp,floor,atan2} = Math;
export function random(seed) {
  return () => {
    seed = seed + 0x6D2B79F5 | 0; let v = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    v ^= v + Math.imul(v ^ (v >>> 7), 61 | v);
    return ((v ^ (v >>> 14)) >>> 0) / 4294967296;
  };
}
export const mix=(a,b,k)=>a+(b-a)*k, saturate=v=>max(0,min(1,v));
export function smooth(a,b,t) {
  t=saturate((t-a)/(b-a)); return t*t*(3-2*t);
}
const seed=random(217);
const table=Float32Array.from({length:4096},seed);
export function noise(t){
  let i=floor(t),f=t-i;
  return mix(table[i&4095],table[(i+1)&4095],f*f*(3-2*f));
}
export function surface(w,h){
  const c=document.createElement('canvas');
  c.width=w;c.height=h;return c.getContext('2d');
}
export function map(c){
  let t=new T.CanvasTexture(c.canvas);
  t.colorSpace=T.SRGBColorSpace;
  return t;
}
const fibers=new T.DataTexture(Uint8Array.from({length:256*256*4},()=>seed()*256),256,256);
fibers.wrapS=fibers.wrapT=T.RepeatWrapping;
fibers.magFilter=T.LinearFilter;
fibers.minFilter=T.LinearMipmapLinearFilter;
fibers.generateMipmaps=true;
fibers.needsUpdate=true;
export const shared={fibers:{value:fibers}, time:{value:0}, night:{value:0}};
export const common=`
uniform sampler2D fibers;
uniform float time,night;
float n(vec2 p){ return texture2D(fibers,p*(1./256.)).x; }
float fb(vec2 p){
  return n(p)*.52+n(p*2.09)*.27+n(p*4.25)*.14+n(p*9.)*.07;
}
vec4 pigment(vec3 c){
  return sRGBTransferEOTF(vec4(clamp(c,0.,1.),1.));
}
`;

// 以一张 256 像素的噪声底纹控制湿墨扩散、纸面起伏和飞白。
export function inkPass(renderer,scene,camera){
  const target=new T.WebGLRenderTarget(4,4,{samples:Math.min(4,renderer.capabilities.maxSamples)});
  target.texture.colorSpace=T.SRGBColorSpace;
  const ortho=new T.OrthographicCamera(-1,1,1,-1,0,2);
  const sheet=new T.Scene();
  const step={value:new T.Vector2()};
  sheet.add(new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms:{...shared,stepSize:step,image:{value:target.texture}},
    vertexShader:`varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:common+`
    varying vec2 v;
    uniform vec2 stepSize;
    uniform sampler2D image;
    vec3 color(vec2 p){return sRGBTransferOETF(texture2D(image,p)).rgb;}
    void main(){
      vec2 px=gl_FragCoord.xy;
      vec4 grain=texture2D(fibers,px/256.);
      vec2 curl=texture2D(fibers,px/1300.).rg-.5;
      vec2 u=v+stepSize*(curl*1.43+(grain.ba-.5)*.94);
      vec2 d=stepSize*1.18;
      vec3 c=color(u);
      vec3 around=.25*(color(u+vec2(d.x,0))+color(u-vec2(d.x,0))+
                        color(u+vec2(0,d.y))+color(u-vec2(0,d.y)));
      vec3 ink=min(c,around);
      c=mix(c,ink,.46)+.12*(around-c);
      c-=.21*max(vec3(0.),around-c);
      float density=1.-dot(c,vec3(.25,.65,.10));
      float grainStrength=.027+.029*density;
      float fleck=(grain.r+grain.g-1.)*grainStrength+(n(px*vec2(.105,.21))-.5)*.024;
      c+=fleck+(fb(px*.008)-.5)*.029;
      c*=vec3(1.015,1.,.974);
      c*=1.-.127*dot(v-.5,v-.5);
      vec3 blueHour=vec3(.48,.592,.72)*c+vec3(.024,.05,.075);
      float ember=smoothstep(.04,.36,c.r-c.b);
      c=mix(c,blueHour,night*(1.-ember));
      gl_FragColor=vec4(c,1.);
    }`
  })));
  return {
    resize(w,h){target.setSize(w,h);step.value.set(1/w,1/h);},
    draw(){
      renderer.setRenderTarget(target);
      renderer.render(scene,camera);
      renderer.setRenderTarget(null);
      renderer.render(sheet,ortho);
    }
  };
}
