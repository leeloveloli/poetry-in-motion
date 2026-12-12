import * as T from 'three';
import {noise,shared,common,sin,cos,PI,abs,exp,pow,mix,random,smooth,max} from './ink.js';

// 峰顶方向、相对海拔与峰宽。山脚的云气让几层山脊之间留出空白。
const spines=[
  [[-.83,.22,.25],[-.38,.176,.21],[-.04,.175,.12],[.096,.31,.135],[.25,.22,.16],[.55,.39,.23]],
  [[-.64,.18,.23],[-.35,.156,.13],[-.23,.113,.11],[.08,.195,.15],[.245,.32,.145],[.365,.28,.11],[.69,.37,.26]],
  [[-.84,.25,.16],[-.51,.143,.22],[-.328,.131,.13],[.012,.084,.135],[.24,.19,.19],[.423,.328,.197],[.615,.245,.15]],
  [[-.81,.24,.2],[-.58,.128,.18],[-.415,.079,.2],[-.245,.044,.11],[.145,.065,.175],[.41,.17,.244],[.71,.315,.241]],
  [[-.78,.21,.28],[-.52,.091,.18],[-.29,.015,.183],[.18,.043,.163],[.46,.116,.217],[.72,.216,.191]]
];

function height(a,k){
  const b=51.7*k+3.36;
  let h=.006;
  for(const [p,y,w] of spines[k]) h=max(h,y*exp(-pow(abs((a-p)/w),1.36)));
  const sides=smooth(.61,1.24,abs(a));
  const shoulder=.14+.32*noise(5*a+b)+.11*noise(12*a-b);
  h=mix(h,shoulder,sides);
  const cut=.047*noise(22*a+b)+.024*noise(43*a-b)+.012*noise(92*a+b)+.007*noise(181*a)+.003*noise(443*a-b);
  return h*(.82+.24*noise(16*a-b))+(cut-.045)*(.42+2.4*h);
}
function ridge(scene,k){
  const R=[224,153,107,73,49][k], N=1360,rows=28;
  const geometry=new T.BufferGeometry(),xyz=[],index=[],paint=[];
  for(let j=0;j<=rows;j++){
    const t=j/rows;
    for(let i=0;i<=N;i++){
      const f=i/N*2-1;
      const a=f*(.91+2.231593*f*f*f*f);
      const b=a+.115*t*sin(a*7+k*5)+.013*t*sin(a*31+3*k);
      const top=height(b,k),h=mix(top,-.205,t);
      const folds=.080*noise(b*17+k*31)+.035*noise(b*52-k)+.015*noise(b*117+t*5+k);
      const r=R*(1.06-folds-.215*t);
      xyz.push(r*sin(a),h*R,10-r*cos(a));
      const u=(b*R)*.46;
      paint.push(u,h*R*.46,t,folds);
      const ix=j*(N+1)+i;
      if(i*j>0)index.push(ix-N-2,ix-N-1,ix,ix-N-2,ix,ix-1);
    }
  }
  geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geometry.setAttribute('paint',new T.Float32BufferAttribute(paint,4));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const mat=new T.ShaderMaterial({
    uniforms:{...shared,layer:{value:k},scale:{value:R}},
    side:T.DoubleSide,
    vertexShader:`
    attribute vec4 paint;
    varying vec4 brush;
    varying vec3 norm,place;
    void main(){
      norm=normal;brush=paint;place=position;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    fragmentShader:common+`
    varying vec3 norm,place;
    varying vec4 brush;
    uniform float layer,scale;
    void main(){
      vec2 a=brush.xy;
      float level=place.y/scale;
      float ledge=fb(a*vec2(.83,.67));
      float ink=fb((a+vec2(ledge*.6,0.))*vec2(2.3,.48));
      float crack=n(vec2(18.*a.x+ink*7.,3.1*a.y));
      float tooth=fb(vec2(a.x*9.+ledge*4.,a.y*5.));
      vec3 normal=normalize(norm);
      float slope=dot(normal,vec3(.68,-.6,.26));
      float shade=.55+(.5-ink)*.78+slope*.32;
      shade+=.43*(.5-tooth)+.18*(.5-crack);
      float snow=smoothstep(.53,.83,.13+ink*.72+tooth*.25-slope*.31-brush.z*.24);
      float wash=.234+.137*layer;
      float spirit=clamp(shade,0.,1.)*(1.-.86*snow);
      float stratum=fb(vec2(a.x*.12-time*.009,level*34.+layer));
      float haze=smoothstep(-.01, .147-.017*layer,level+.115*(stratum-.54));
      float depth=wash*(.15+.85*spirit)*(.038+.962*haze);
      vec3 sky=vec3(.939,.950,.949);
      vec3 rock=vec3(.105,.192,.251);
      vec3 val=mix(sky,rock,depth);
      val+=.075*(ledge-.5)+.026*(crack-.5);
      gl_FragColor=pigment(val);
    }`
  });
  scene.add(new T.Mesh(geometry,mat));
}
function geese(scene) {
  const rnd=random(48);
  const flock=new T.Group();
  const birds=[];
  for(const [x,y,z] of [[0,0,0],[1.9,.32,-3],[3.7,1.02,-6],[6.7,1.65,-7],[-2.6,1.1,-4],[-3.95,1.7,-9],[-7,2.4,-8]]){
    const g=new T.BufferGeometry();
    const coords=new T.BufferAttribute(new Float32Array(9*3),3);
    g.setAttribute('position',coords);
    g.setIndex([0,1,2,1,3,2,2,3,4,2,4,5,4,6,5,6,7,5,4,8,5]);
    const bird=new T.Mesh(g,new T.MeshBasicMaterial({color:0x495256,side:T.DoubleSide,fog:false}));
    bird.position.set(x,y,z);bird.rotation.z=rnd()*.45-.24;bird.scale.setScalar(.91+rnd()*.39);
    birds.push({coords,phase:rnd()*7});flock.add(bird);
  }
  scene.add(flock);
  return t=>{
    flock.position.set(-25+Math.sin(.033*t)*8,17.32+sin(t*.23)*.35,-60);
    for(const {coords,phase} of birds){
      const wing=.15+.29*sin(2.65*t+phase)*(.5+.5*cos(t*.97+phase));
      coords.array.set([-.76,wing,0,-.4,.14+wing*.28,0,-.31,.035+wing*.29,0,
        -.12,.09,0,0,.025,0,.045,-.076,0,.32,.112+wing*.45,0,.69,wing*.95,0,.22,-.03,0]);
      coords.needsUpdate=true;
    }
  };
}
export function mountains(scene){
  const sky=new T.Mesh(new T.SphereGeometry(340,48,32),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:shared,
    vertexShader:`varying vec3 ray; void main(){ray=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}`,
    fragmentShader:common+`
      varying vec3 ray;
      void main(){
        vec3 d=normalize(ray);
        vec2 p=d.xy;
        float clouds=fb(vec2(p.x*7.+time*.009,p.y*24.)+vec2(27.,82.));
        float fibers=fb(vec2(p.x*43.+time*.02,p.y*135.));
        vec3 base=mix(vec3(.974,.97,.942),vec3(.76,.827,.868),smoothstep(.05,.63,d.y));
        base+=.09*(clouds-.5)+.045*(fibers-.5);
        vec3 sunDir=normalize(vec3(-.135,.187-.224*night,-1.));
        float r=distance(d,sunDir);
        float halo=exp(-6.1*r);
        float sun=(1.-smoothstep(.031,.033,r+.00075*(fibers-.5)))*clamp(.92+(clouds-.5)*1.5,.38,1.);
        base+=vec3(.115,.027,-.047)*halo;
        base=mix(base,vec3(.905,.448,.312)+.09*(fibers-.5),sun*(1.-smoothstep(.26,.72,night)));
        base=mix(base,vec3(.918,.937,.938),1.-smoothstep(-.03,.106,d.y));
        gl_FragColor=pigment(base);
      }`
  }));
  sky.frustumCulled=false;sky.renderOrder=-100;
  scene.add(sky);
  for(let i=0;i<5;i++)ridge(scene,i);
  return geese(scene);
}
