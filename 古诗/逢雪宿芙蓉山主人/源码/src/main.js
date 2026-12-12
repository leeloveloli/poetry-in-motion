import * as T from 'three';
import {shared,inkPass,random,PI,sin,cos,max,min,mix,saturate,smooth,abs,exp} from './ink.js';
import {mountains} from './mountains.js';
import {valley,terrain,houseX,angle,path,river} from './valley.js';
import {forest} from './forest.js';
import {buildCottage} from './cottage.js';
import {makeFigures} from './figures.js';
import {createSound} from './sound.js';

const $=id=>document.getElementById(id);
const view=$('view'), notice=$('notice');
const body=document.body;
const settings=matchMedia('(prefers-reduced-motion: reduce)');
const rnd=random(9817);
function buttonStroke(){
  const c=$('stroke').getContext('2d');
  for(let i=0;i<470;i++){
    const y=rnd()*2-1,f=Math.sqrt(1-y*y);
    const x=96-57*f+23*rnd()+12*y;
    const end=527+67*f+40*rnd()-19*y;
    c.lineWidth=rnd()*6+1;
    c.strokeStyle='rgba(20,39,45,'+(abs(y)>.89?.16:.66)+')';
    c.beginPath();
    c.moveTo(x,99+76*y);
    c.bezierCurveTo(187,88+y*88,422,98+y*82,end,92+y*73+6*rnd());
    c.stroke();
  }
  for(let i=0;i<87;i++){
    let x=rnd()*96;
    c.fillStyle='#25363893';c.beginPath();
    c.ellipse(i%2?x:648-x,42+rnd()*111,rnd()*6+.3,rnd()*1.98+.35,-.08,0,PI*2);c.fill();
  }
}
function snowfall(scene){
  const geometry=new T.BufferGeometry();
  const xyz=[],a=[];
  for(let i=0;i<11900;i++){
    xyz.push(43*rnd()-20,rnd()*17,rnd()*49-17);
    a.push(rnd()*6.28,rnd(),rnd()**2.3);
  }
  geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geometry.setAttribute('seed',new T.Float32BufferAttribute(a,3));
  const size={value:1};
  const snow=new T.Points(geometry,new T.ShaderMaterial({
    uniforms:{...shared,size},transparent:true,depthWrite:false,
    vertexShader:`
      uniform float time,size,night;
      attribute vec3 seed; varying float opacity;
      void main(){
        float t=time;
        vec3 p=position;
        p.y=mod(p.y-t*(.51+.72*seed.y)+.22*cos(t+seed.x),17.)-1.;
        p.x=mod(p.x+20.-t*(.33+.36*seed.z+night*.69)+.47*sin(p.y*.65+seed.x+t*.4),43.)-20.;
        p.z+=.69*sin(seed.x+t*.58+position.z);
        vec4 mv=viewMatrix*vec4(p,1.);
        float d=-mv.z;
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp((.034+seed.z*.099)*size/max(.12,d),1.4,16.);
        opacity=(.54+seed.y*.45)*smoothstep(.35,2.,d)*(1.-smoothstep(15.,32.,d));
      }`,
    fragmentShader:`varying float opacity;
    void main(){
      vec2 q=gl_PointCoord-.5;q.x-=q.y*.39;
      float d=length(q*vec2(2.45,1.86));
      gl_FragColor=vec4(1.,1.,1.,(1.-smoothstep(.41,1.,d))*opacity);
    }`
  }));
  snow.frustumCulled=false;snow.renderOrder=12;snow.layers.set(1);scene.add(snow);
  return size;
}

function start(){
  buttonStroke();
  const gl=view.getContext('webgl2',{alpha:false,antialias:false,powerPreference:'high-performance'});
  if(!gl){notice.textContent='这幅画需要 WebGL2。请开启浏览器的硬件加速，再重新打开。';return;}
  const renderer=new T.WebGLRenderer({canvas:view,context:gl,alpha:false});
  const scene=new T.Scene();
  scene.fog=new T.Fog(0xe3e9e9,14,79);
  const camera=new T.PerspectiveCamera(46,1,.055,400);
  camera.rotation.order='YXZ';
  camera.layers.enable(1);
  const birds=mountains(scene);
  const ground=valley(scene);
  const house=new T.Group();
  house.position.x=houseX;house.rotation.y=angle;scene.add(house);
  const lamps=buildCottage(house);
  forest(scene);
  const {traveler,dog,update}=makeFigures(scene);
  const shine=river(scene,renderer,camera);
  const flakes=snowfall(scene);
  const pass=inkPass(renderer,scene,camera);
  const sound=createSound();
  let road=0,target=0,look=0,yaw=0,tilt=0,pitch=0,seconds=0,then=0,playing=false,audible=false,started=false;
  let barkTime=-10,wasNear=false,last=0;
  let drag=null,offset=0,side=0;
  const keys=new Set(), taps=new Set();
  const roadEnd=1.32;
  const limitRoad=value=>max(0,min(roadEnd,value));
  const sayings=[...document.querySelectorAll('.poem p')].map(el=>el.textContent);
  function resize(){
    const w=innerWidth,h=innerHeight;
    camera.aspect=w/h;
    camera.fov=46+smooth(1.3,.47,camera.aspect)*14;
    camera.updateProjectionMatrix();
    const factor=min(devicePixelRatio,2,Math.sqrt(2640000/(w*h)));
    renderer.setSize(Math.round(w*factor),Math.round(h*factor),false);
    pass.resize(view.width,view.height);
    flakes.value=view.height*.91;
  }
  window.addEventListener('resize',resize);
  resize();
  function pressed(id,value,description){
    const el=$(id);el.setAttribute('aria-pressed',String(value));
    el.title=description;el.setAttribute('aria-label',description);
  }
  function mute(on){
    audible=on;sound.setEnabled(on);
    pressed('audio',on,on?'关闭声音':'开启声音');
  }
  let choseSound=false;
  $('audio').onclick=()=>{choseSound=true;mute(!audible);};
  function play(value){
    playing=value;
    if(value){
      if(!choseSound&&!audible)mute(true);
      started=true;
      if(road>=1){road=last=yaw=pitch=offset=0;wasNear=false;barkTime=-10;}
      target=road;look=tilt=side=0;
    }
    refreshPlay();
  }
  function refreshPlay(){
    const label=playing?'暂停漫游':road>=1?'重新漫游':'继续漫游';
    if($('play').title!==label)pressed('play',playing,label);
  }
  function goHome(){
    keys.clear();taps.clear();road=target=look=yaw=tilt=pitch=side=offset=last=0;
    play(false);
    barkTime=-10;wasNear=started=false;
    clearView(false);
  }
  function clearView(hide){
    body.classList.toggle('clear',hide);
    for(const el of document.querySelectorAll('nav,.dock'))el.inert=hide;
    if(hide)view.focus();
  }
  $('hide').onclick=()=>clearView(true);
  $('home').onclick=goHome;
  $('walk').onclick=()=>{play(true);view.focus();};
  $('play').onclick=()=>{play(!playing);view.focus();};
  const slider=$('progress');
  slider.oninput=()=>{play(false);target=slider.valueAsNumber/1000;started=true;};
  if(!document.fullscreenEnabled)$('full').hidden=true;
  $('full').onclick=async()=>{
    if(document.fullscreenElement)await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  };
  document.addEventListener('fullscreenchange',()=>{const active=!!document.fullscreenElement;pressed('full',active,active?'退出全屏':'全屏');});
  function move(amount){
    if(playing)play(false);
    target=limitRoad(target+amount);started=true;
  }
  view.addEventListener('wheel',event=>{
    if(event.ctrlKey||event.metaKey)return;
    event.preventDefault();
    move(event.deltaY*(event.deltaMode? .009:.00037));
  },{passive:false});
  view.onpointerdown=e=>{
    if(drag)return;
    view.setPointerCapture(e.pointerId);
    drag={x:e.clientX,y:e.clientY,id:e.pointerId,a:look,b:tilt,p:target,moved:false};
  };
  view.onpointermove=e=>{
    if(!drag||drag.id!==e.pointerId)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(!drag.moved&&Math.hypot(dx,dy)<5)return;
    if(!drag.moved)drag.walk=e.pointerType!=='mouse'&&abs(dy)>abs(dx);
    drag.moved=true;
    if(drag.walk){
      move(0);target=limitRoad(drag.p-dy/innerHeight*.86);
    }else{
      look=drag.a+dx/min(innerWidth,innerHeight)*1.74;
      tilt=max(-.59,min(.53,drag.b+dy/innerHeight*.85));
    }
    started=true;
  };
  view.onpointerup=e=>{
    if(!drag||drag.id!==e.pointerId)return;
    if(!drag.moved&&body.classList.contains('clear'))clearView(false);
    drag=null;
  };
  view.onpointercancel=view.onlostpointercapture=()=>drag=null;
  window.onkeydown=e=>{
    if(e.metaKey||e.ctrlKey||e.altKey||e.target===slider&&e.key.startsWith('Arrow'))return;
    const key=e.code;
    if(key==='Space'&&e.target.tagName==='BUTTON')return;
    if(['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(key)){
      e.preventDefault();
      if(!e.repeat)taps.add(key);
      keys.add(key);started=true;
    }else if(!e.repeat){
      if(key==='Space'){e.preventDefault();play(!playing);}
      if(key==='Home'||key==='KeyR')goHome();
      if(key==='Escape')clearView(false);
      if(key==='KeyH')clearView(!body.classList.contains('clear'));
    }
  };
  window.onkeyup=e=>keys.delete(e.code);
  window.onblur=()=>{keys.clear();taps.clear();drag=null;};
  document.addEventListener('visibilitychange',()=>{then=0;});
  const down=(a,b)=>Number(keys.has(a)||keys.has(b)||taps.has(a)||taps.has(b));
  function frame(now){
    const dt=then?min(.095,(now-then)/1000):0;
    then=now;seconds+=dt;
    const forward=down('KeyW','ArrowUp')-down('KeyS','ArrowDown');
    if(forward)move(forward*dt*.083);
    const sideways=down('KeyD')-down('KeyA');
    if(sideways){
      if(playing)play(false);
      side=max(-1.22,min(1.22,side+sideways*dt*1.51));
    }
    offset+=(side-offset)*(1-exp(-8*dt));
    look+=dt*1.16*(down('ArrowLeft')-down('ArrowRight'));
    taps.clear();
    if(playing){
      target=road=min(1,road+dt/32);
      if(road>=1)play(false);
    } else {
      road+=(target-road)*(1-exp(-7.4*dt));
      if(abs(road-target)<.00006)road=target;
      refreshPlay();
    }
    // 第四句收在门前全景，手动行走还可以再往里走，跨过柴门。
    const p=saturate(road);
    const courtyard=saturate((road-1)/(roadEnd-1));
    yaw+=(look-yaw)*(1-exp(-11*dt));
    pitch+=(tilt-pitch)*(1-exp(-11*dt));
    const walking=abs(last-road)>.000075||abs(side-offset)>.028;
    last=road;
    if(!wasNear&&p>=.646){barkTime=seconds;sound.bark();wasNear=true;}
    if(p<.5)wasNear=false;
    sound.update(seconds,p,walking);
    if(!slider.matches(':active'))slider.value=Math.round(min(1,target)*1000);
    const phrase=sayings[p<.246?0:p<.594?1:p<.805?2:3];
    if($('line').textContent!==phrase)$('line').textContent=phrase;
    slider.setAttribute('aria-valuetext',phrase+'，'+Math.round(p*100)+'%');
    body.classList.toggle('moved',started);
    body.classList.toggle('dusk',p>.57);
    shared.time.value=seconds;
    shared.night.value=smooth(.13,1,p)*.94;
    const step=p-.072*p**9;
    const portrait=smooth(1.34,.52,camera.aspect);
    const z=mix(24-16.39*step+portrait*.79*smooth(.73,1,p),3.02,courtyard);
    const x=mix(mix(path(z),3.57-.62*portrait,smooth(.73,1,p)),path(z),courtyard)+offset*(1-.54*courtyard);
    const focus=mix(mix(.03+portrait*1.52,houseX-.32-1.43*portrait,smooth(.01,.90,p)),houseX-.26,courtyard);
    const head=1.69+1.19*(1-smooth(0,.44,p))-.205*smooth(.78,1,p);
    const groundY=mix(1,.13,smooth(0,.94,p));
    camera.position.set(x,groundY+head,z);
    const bob=settings.matches ? 0 : .011*sin(p*108);
    camera.position.y+=bob;
    const incline=mix(-.046+portrait*.078,-.067,smooth(0,.45,p))+.005*smooth(.75,1,p)-.036*courtyard;
    camera.rotation.set(incline+pitch,-Math.atan2(focus-x,z+.64)+yaw,0,'YXZ');
    camera.updateMatrixWorld();
    const distance=11.29*(p-.033*p**12)/.967;
    const tz=12.18-distance,tx=path(tz);
    traveler.position.set(tx,terrain(tx,tz)+smooth(1.9,1.32,tz)*.126+smooth(1.31,.94,tz)*.134,tz);
    traveler.rotation.y=Math.atan2(path(tz+.165)-path(tz-.165),.33);
    ground.guest.value.set(tx,tz);
    dog.position.set(2.59,terrain(2.59,4.61),4.61);
    dog.rotation.y=-.27-.16*cos(seconds*.55)+1.44*smooth(.62,.89,p);
    ground.pup.value.set(dog.position.x,dog.position.z);
    update(seconds,distance*1.118,seconds-barkTime<.97,1-smooth(.955,1,p));
    birds(seconds);lamps(seconds);
    shine();pass.draw();
    if(!notice.hidden)notice.hidden=true;
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
try{start();}catch(e){
  notice.textContent='画面未能打开。'+e.message;
  console.error(e);
}
