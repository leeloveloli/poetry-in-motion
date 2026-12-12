import * as T from 'three';
import {noise,shared,common,sin,cos,PI,exp,pow,mix,random,smooth,max,min,abs,floor,surface} from './ink.js';
export const houseX=5.45, angle=-.22;
const track=[[0,5.45],[3.8,4.62],[7,3.08],[10,.19],[12.8,-.96],[15.5,.38],[18,1.29],[21,.87],[24,0],[30,-2]];
export function path(z){
  if(z<0)return houseX;
  let i=1;
  while(i<track.length-1&&track[i][0]<z)i++;
  const [a,x]=track[i-1],[b,y]=track[i],t=(z-a)/(b-a);
  const [c,u]=track[max(i-2,0)],[d,v]=track[min(i+1,track.length-1)];
  return mix(x,y,t*t*(3-2*t))+(b-a)*t*(1-t)*((1-t)*(y-u)/(b-c)-t*(v-x)/(d-a));
}
export const shore=z=>-2.18-1.77*sin(z*.344-2.86)-.86*sin(z*.78-.2)-2.37*smooth(14,22,z)-2.7*smooth(1,-5,z);
export const farbank=z=>-17.5+4.4*sin(z*.306)+2*cos(z*.66)-3.5*smooth(-2,12,z);
export function terrain(x,z){
  const bank=max(x-shore(z),farbank(z)-x);
  const ripples=noise(x*.65+z*.2)*.25+.2*noise(z*.76-x*.57)+.08*noise(z*2.1+x);
  let y=-1.12*(1-smooth(-.72,.98,bank+.5*(ripples-.3)));
  if(bank<-.82)return y;
  const d=abs(x-path(z));
  const hill=smooth(5.7,21,abs(x-4)-1.4*sin(z*.39))+smooth(-10,-31,z)*.83;
  const rough=.38+noise(x*.19+z*.08)*.8+.37*noise(z*.28-x*.13);
  const courtyard=max(smooth(4.4,6,z),smooth(5,8,abs(x-5.45)),smooth(-5,-8,z));
  y+=(hill*(2.93*rough)*smooth(0,11,bank)+ripples-.12)*smooth(.7,3.3,d)*courtyard;
  y+=(smooth(4.55,22,z)*.92+(.127*sin(z*.42)+.07*noise(z*1.27+x*.95))*smooth(5,10,z))*smooth(-.28,2.1,bank);
  y-=.105*smooth(1.48,.6,d)*smooth(3.75,6,z);
  return y;
}

const ledger=surface(2048,2048);
ledger.fillStyle='white';
ledger.fillRect(0,0,2048,2048);
ledger.setTransform(32,0,0,32,1024,1024);
export function shade(x,z,w,d,alpha=.42,turn=0){
  ledger.save();
  ledger.translate(x,z);ledger.rotate(turn);ledger.scale(w,d);
  let grad=ledger.createRadialGradient(0,0,0,0,0,1);
  grad.addColorStop(0,'rgba(0,0,0,'+alpha+')');grad.addColorStop(.42,'rgba(0,0,0,'+alpha*.58+')');
  grad.addColorStop(1,'rgba(0,0,0,0)');
  ledger.fillStyle=grad;
  ledger.fillRect(-1,-1,2,2);
  ledger.restore();
}
export function valley(scene){
  const rd=random(413);
  const steps=surface(768,2048);
  steps.setTransform(64,0,0,64,256,0);
  for(let i=0;i<45;i++){
    const z=2.6+i*.545;
    const x=path(z)+(i%2?.131:-.131)+rd()*.066;
    const turn=Math.atan2(path(z-.42)-path(z+.42),.84);
    steps.save();
    steps.translate(x,z);steps.rotate(-turn+(i%2?.09:-.09));
    steps.fillStyle='#ffffff';
    steps.beginPath();steps.ellipse(0,-.037,.064,.106,0,0,PI*2);steps.fill();
    steps.fillRect(-.047,.058,.094,.075);
    steps.restore();
  }
  shade(houseX,-1,9.4,6.1,.69,.22);
  shade(houseX,.8,5.45,1.43,.88,.22);
  shade(4.69,3.59,2.9,.75,.38,.22);
  for(let s of [-1,1]){
    for(let i=1.2;i<=6.5;i+=.64){
      shade(houseX+s*i*cos(angle)+3.6*sin(angle),3.6*cos(angle)-s*i*sin(angle),.76,.42,.42);
    }
  }
  const N=376;
  const geo=new T.PlaneGeometry(1,1,N,N);
  geo.rotateX(-PI/2);
  const pos=geo.attributes.position;
  const data=[];
  for(let i=0;i<pos.count;i++){
    let x=pos.getX(i)*66,z=pos.getZ(i)*69+2;
    x*=1+smooth(17,33,abs(x));z*=1+smooth(24,34,abs(z));
    const d=abs(x-path(z));
    pos.setXYZ(i,x,terrain(x,z),z);
    data.push(d,max(x-shore(z),farbank(z)-x));
  }
  geo.computeVertexNormals();
  geo.setAttribute('trail',new T.Float32BufferAttribute(data,2));
  const shadowMap=new T.CanvasTexture(ledger.canvas);
  shadowMap.flipY=false;
  const prints=new T.CanvasTexture(steps.canvas);
  prints.flipY=false;
  const material=new T.ShaderMaterial({
    uniforms:{...shared,prints:{value:prints},shadows:{value:shadowMap},guest:{value:new T.Vector2()},pup:{value:new T.Vector2()}},
    side:T.DoubleSide,vertexShader:`
      attribute vec2 trail;
      varying vec3 place,nrm;
      varying vec2 info;
      void main(){
        place=position;nrm=normal;info=trail;
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
      }`,
    fragmentShader:common+`
      uniform sampler2D shadows,prints;
      uniform vec2 guest,pup;
      varying vec3 place,nrm;
      varying vec2 info;
      float shadow(vec2 d){return exp(-dot(d,d));}
      void main(){
        vec2 p=place.xz;
        if(place.y<-.51)discard;
        float tide=fb(p*.79);
        float grit=fb(p*8.2);
        float flakes=n(p*85.);
        vec3 normal=normalize(nrm);
        float hill=clamp(1.-normal.y,0.,1.);
        float dust=fb(p*vec2(2.7,5.5));
        float frost=.46*grit+.3*tide+.24*dust;
        float path=(1.-smoothstep(.52,1.48,info.x+(frost-.5)*1.9))*smoothstep(1.,5.,p.y);
        float shade=texture2D(shadows,p/64.+.5).r;
        shade*=1.-.85*shadow((p-guest)*vec2(1.83,2.85));
        shade*=1.-.89*shadow((p-pup)*vec2(2.5,1.97));
        vec2 stride=(p+vec2(4.,0.)+.046*(grit-.5))/vec2(12.,32.);
        float trace=texture2D(prints,stride).a*smoothstep(guest.y,guest.y+.33,p.y);
        float lit=.907-.72*hill-.17*normal.x-.14*normal.z+.27*(frost-.5);
        lit-=path*(.17+.45*(.5-dust))+.51*trace;
        lit-=.34*path*(1.-smoothstep(.2,.36,grit+.2*(flakes-.5)));
        lit*=.41+.59*shade;
        vec3 snow=mix(vec3(.374,.481,.55),vec3(.993,1.,.994),clamp(lit,0.,1.));
        float crag=smoothstep(.26,.56,hill+.38*(.5-frost)+.12*(.5-flakes));
        snow=mix(snow,vec3(.142,.206,.249)+.33*(frost-.42),crag);
        snow=mix(snow,vec3(.15,.242,.267)+.21*grit,(1.-smoothstep(-.5,-.14,place.y))*.86);
        float warm=shadow((p-vec2(4.15,1.6))*vec2(.79,.76))+.56*shadow((p-vec2(7.2,1.87))*vec2(.69,.93));
        snow=mix(snow,vec3(1.,.64,.28),warm*(.42+.22*night));
        float haze=smoothstep(21.,54.,length(place-cameraPosition));
        gl_FragColor=pigment(mix(snow,vec3(.902,.925,.935),haze));
      }`
  });
  scene.add(new T.Mesh(geo,material));
  rocksAndGrass(scene,rd);
  return material.uniforms;
}

export function river(scene,renderer,camera){
  const mirror=new T.PerspectiveCamera();
  const reflection=new T.WebGLRenderTarget(760,460);
  reflection.texture.colorSpace=T.SRGBColorSpace;
  const surface=new T.Mesh(new T.PlaneGeometry(95,118),new T.ShaderMaterial({
    uniforms:{...shared,image:{value:reflection.texture}},
    vertexShader:`varying vec4 projected;varying vec3 p;
    void main(){p=(modelMatrix*vec4(position,1.)).xyz;projected=projectionMatrix*viewMatrix*vec4(p,1.);gl_Position=projected;}`,
    fragmentShader:common+`
      varying vec4 projected;varying vec3 p;
      uniform sampler2D image;
      void main(){
        vec2 u=.5+.5*projected.xy/projected.w;
        vec2 a=p.xz*vec2(1.72,12.);
        float wave=fb(a+time*vec2(.23,.48));
        float broken=n(a*vec2(3.,6.)-time*.97);
        float shiver=wave-.5+.29*(broken-.5);
        vec2 uv=vec2(u.x,1.-u.y)+vec2(.018,.125)*shiver;
        vec3 reflected=sRGBTransferOETF(texture2D(image,uv)).rgb;
        vec3 water=mix(vec3(.161,.3,.351),reflected,.33+.38*smoothstep(3.,25.,distance(p,cameraPosition)));
        water+=.16*shiver;
        float dazzle=1.-smoothstep(0.,.22,abs(normalize(p-cameraPosition).x+.14));
        water+=dazzle*(.21+.64*smoothstep(.1,.34,shiver))*vec3(.8,.316,.128);
        water+=smoothstep(.71,.86,wave+.12*(broken-.5))*.45;
        gl_FragColor=pigment(mix(water,vec3(.887,.919,.93),smoothstep(23.,58.,distance(p,cameraPosition))));
      }`
  }));
  surface.rotation.x=-PI/2;surface.position.y=-.42;
  scene.add(surface);
  const last=new T.Matrix4();
  let aspect=0;
  return ()=>{
    if(last.equals(camera.matrixWorld)&&aspect===camera.aspect)return;
    aspect=camera.aspect;
    last.copy(camera.matrixWorld);
    mirror.copy(camera);
    mirror.position.y=-.84-camera.position.y;
    mirror.rotation.x=-camera.rotation.x;
    mirror.rotation.z=-camera.rotation.z;
    mirror.layers.set(0);
    surface.visible=false;
    renderer.setRenderTarget(reflection);
    renderer.render(scene,mirror);
    renderer.setRenderTarget(null);
    surface.visible=true;
  };
}

function rocksAndGrass(scene,rnd){
  const locations=[],colors=[],indexes=[];
  const add=(pt,col)=>{
    locations.push(...pt);colors.push(col.r,col.g,col.b);
  };
  function rock(x,z,w,h,d,aboveWater=false){
    const y=aboveWater?-.47:terrain(x,z)-.09;
    if(!aboveWater&&y<-.85)return;
    if(!aboveWater)shade(x,z,1.58*w+.18,1.55*d+.13,.86);
    const start=locations.length/3;
    const tilt=rnd()*.91-.47,spin=rnd()*6.28;
    const n=11;
    const shape=Array.from({length:n},()=>.73+.45*rnd());
    const base=new T.Color(0x162731),ash=new T.Color(0x657981);
    for(let j=0;j<6;j++)for(let i=0;i<n;i++){
      const a=i/n*PI*2+spin;
      const s=shape[i]*[.87,1,.86,.87,.56,.0][j];
      const dy=[-.64,.14,.64,.71,.93,1][j]+(j===5?0:.13*sin(a*3.1+spin)+tilt*cos(a));
      const ink=j>=3?new T.Color(0xc3d1d7).lerp(new T.Color(0xf8fbfa),j>3?.76+rnd()*.24:rnd()*.44):base.clone().lerp(ash,.09+rnd()*.69+.19*sin(a));
      add([x+w*cos(a)*s,y+dy*h,z+d*sin(a)*s],ink);
      if(j){
        const b=start+j*n+i,c=start+j*n+(i+1)%n;
        indexes.push(b-n,b,c,c,c-n,b-n);
      }
    }
  }
  for(let i=0;i<204;i++){
    const z=-18+rnd()*43;
    const x=(i%3===1?farbank(z):shore(z))+(rnd()-.55)*2.28;
    const w=.078+.69*pow(rnd(),3);
    rock(x,z,w,w*(rnd()*.47+.33),w*.83,terrain(x,z)<-.5);
  }
  for(let i=0;i<36;i++){
    const z=1+rnd()*25;
    const x=shore(z)-.65-rnd()*13;
    const w=.095+pow(rnd(),3)*.81;
    rock(x,z,w,w*(.31+.6*rnd()),w*.77,true);
  }
  for(let i=0;i<185;i++){
    const z=6+rnd()*19,s=(i%2?1:-1);
    const x=path(z)+s*(1.25+4.61*rnd());
    const w=.07+pow(rnd(),3)*.47;
    rock(x,z,w,w*(.28+rnd()*.57),w*.75);
  }
  for(let i=0;i<208;i++){
    const x=rnd()*32-12,z= -14+rnd()*35;
    if(x<11.8&&x>-1.4&&z>-7&&z<5||abs(x-path(z))<2.5) continue;
    if(z<4&&x<10&&x>shore(z)) continue;
    if(x<shore(z)&&x>farbank(z))continue;
    if(z>2 && x>-11 && x<10)continue;
    const w=.15+1.42*rnd();
    rock(x,z,w,w*(.48+rnd()*.53),w*.69);
  }
  for(let i=0;i<192;i++){
    const z=4.36+rnd()*20;
    const x=i%3===0?shore(z)+rnd()*.85:path(z)+(i%2?-1:1)*(1.16+pow(rnd(),1.4)*6.3);
    const y=terrain(x,z);
    if(y<-.17) continue;
    const height=.085+pow(rnd(),1.5)*.37;
    shade(x,z,.45,.23,.45);
    for(let j=0;j<12;j++){
      const a=rnd()*PI*2;
      const len=(.23+rnd())*height;
      const b=x+.16*sin(a),e=z+.175*cos(a),dx=sin(a)*len*.78,dz=cos(a)*len*.76;
      let w=.005+rnd()*.009;
      const n=locations.length/3;
      const ink=new T.Color(0x223037).lerp(new T.Color(0x968978),rnd()*.79);
      add([b-w,y-.078,e],ink);add([b+w,y-.078,e],ink);
      add([b+dx*.31-w*.49,y+len*.68,e+dz*.38],ink);
      add([b+dx*.31+w*.49,y+len*.68,e+dz*.38],ink);
      add([b+dx,y+len*(.5+.57*rnd()),e+dz],ink);
      indexes.push(n,n+1,n+2,n+1,n+2,n+3,n+2,n+3,n+4);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(locations,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.setIndex(indexes);
  const inkStone=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true});
  inkStone.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,shared);
    shader.vertexShader='varying vec3 pebble;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\npebble=position;');
    shader.fragmentShader='varying vec3 pebble;\n'+common+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 a=vec2(pebble.x+.41*pebble.z-.26*pebble.y,pebble.y+.29*pebble.x);
      float pits=fb(a*vec2(9.,3.));
      float seams=n(a*vec2(42.,12.)+pits*4.);
      float drag=n(a*vec2(68.,148.));
      float tone=(pits-.5)*1.96+(seams-.5)*.49+(drag-.5)*.37;
      float paper=smoothstep(.24,.62,diffuseColor.g);
      diffuseColor.rgb*=1.+clamp(tone,-.85,1.)*(1.-.93*paper);
    `);
  };
  scene.add(new T.Mesh(geo,inkStone));
}
