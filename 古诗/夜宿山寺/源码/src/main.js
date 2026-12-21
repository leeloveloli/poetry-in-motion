import * as T from 'three';
import {shared,inkPass,random,PI,sin,cos,max,min,mix,saturate,smooth,abs,exp,atan2} from './ink.js';
import {sky,ridges,peak,reachStars,glow} from './night.js';
import {buildTower} from './tower.js';
import {createSound} from './sound.js';

const $=id=>document.getElementById(id);
const view=$('view'),notice=$('notice'),body=document.body;
const settings=matchMedia('(prefers-reduced-motion: reduce)');
const rnd=random(9817);

// 入画漫游按钮上那一笔浓墨
function buttonStroke(){
  const c=$('stroke').getContext('2d');
  for(let i=0;i<470;i++){
    const y=rnd()*2-1,f=Math.sqrt(1-y*y);
    const x=96-57*f+23*rnd()+12*y;
    const end=527+67*f+40*rnd()-19*y;
    c.lineWidth=rnd()*6+1;
    c.strokeStyle='rgba(244,236,216,'+(abs(y)>.89?.16:.72)+')';
    c.beginPath();
    c.moveTo(x,99+76*y);
    c.bezierCurveTo(187,88+y*88,422,98+y*82,end,92+y*73+6*rnd());
    c.stroke();
  }
  for(let i=0;i<87;i++){
    const x=rnd()*96;
    c.fillStyle='#f6efdc8c';
    c.beginPath();
    c.ellipse(i%2?x:648-x,42+rnd()*111,rnd()*6+.3,rnd()*1.98+.35,-.08,0,PI*2);
    c.fill();
  }
}

function start(){
  buttonStroke();
  const gl=view.getContext('webgl2',{alpha:false,antialias:false,powerPreference:'high-performance'});
  if(!gl){notice.textContent='这幅画需要 WebGL2。请开启浏览器的硬件加速，再重新打开。';return;}
  const renderer=new T.WebGLRenderer({canvas:view,context:gl,alpha:false});
  const scene=new T.Scene();
  const camera=new T.PerspectiveCamera(46,1,.05,900);
  camera.rotation.order='YXZ';
  scene.add(camera);

  const heavens=sky(scene);
  ridges(scene);
  peak(scene);
  const tower=buildTower();
  scene.add(tower.group);
  const halo=glow(67.3);
  scene.add(halo);
  const stars=reachStars();
  for(const s of stars)scene.add(s.sprite);
  const pass=inkPass(renderer,scene,camera);
  const sound=createSound();

  let road=0,target=0,look=0,yaw=0,tilt=0,pitch=0,seconds=0,then=0,playing=false,audible=false,started=false;
  let drag=null,offset=0,side=0,hover=null;
  const keys=new Set(),taps=new Set();
  const limitRoad=value=>max(0,min(1,value));
  const sayings=[...document.querySelectorAll('.poem p')].map(el=>el.textContent);
  const pickAble=p=>p>=.3&&p<.8;

  function resize(){
    const w=innerWidth,h=innerHeight;
    camera.aspect=w/h;
    camera.fov=46+smooth(1.3,.47,camera.aspect)*14;
    camera.updateProjectionMatrix();
    const factor=min(devicePixelRatio,2,Math.sqrt(2640000/(w*h)));
    renderer.setSize(Math.round(w*factor),Math.round(h*factor),false);
    pass.resize(view.width,view.height);
    heavens.size.value=view.height;
    const spread=max(.42,min(1,camera.aspect/1.6));
    stars.forEach((s,i)=>{s.home.x=mix(-10,10,(i+.5)/9)*spread+(i%2?.7:-.7);});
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
  function refreshPlay(){
    const label=playing?'暂停漫游':road>=1?'重新漫游':'继续漫游';
    if($('play').title!==label)pressed('play',playing,label);
  }
  function play(value){
    playing=value;
    if(value){
      if(!choseSound&&!audible)mute(true);
      started=true;
      if(road>=1)road=target=yaw=pitch=offset=0;
      look=tilt=side=0;
    }
    refreshPlay();
  }
  function goHome(){
    keys.clear();taps.clear();
    road=target=look=yaw=tilt=pitch=side=offset=0;started=false;
    for(const s of stars){s.state='sky';s.k=0;s.hold=0;}
    play(false);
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
    move(event.deltaY*(event.deltaMode?.009:.00037));
  },{passive:false});

  // 屏幕坐标下离手指或鼠标最近的那颗星
  const projected=new T.Vector3();
  function starAt(x,y){
    let best=null,bestDistance=Infinity;
    for(const s of stars){
      if(s.state!=='sky')continue;
      projected.copy(s.sprite.position).project(camera);
      if(projected.z>1||projected.z<-1)continue;
      const px=(projected.x*.5+.5)*innerWidth,py=(-projected.y*.5+.5)*innerHeight;
      const reach=max(30,.034*innerHeight);
      const d=Math.hypot(px-x,py-y);
      if(d<reach&&d<bestDistance){best=s;bestDistance=d;}
    }
    return best;
  }
  function pluck(s){
    if(!pickAble(road))return;
    s.state='palm';s.k=0;
    sound.chimeAt(s.slot);
  }

  view.onpointerdown=e=>{
    if(drag)return;
    view.setPointerCapture(e.pointerId);
    drag={x:e.clientX,y:e.clientY,id:e.pointerId,a:look,b:tilt,p:target,moved:false};
  };
  view.onpointermove=e=>{
    if(!drag||drag.id!==e.pointerId){
      hover=e.pointerType==='mouse'?starAt(e.clientX,e.clientY):null;
      view.style.cursor=hover?'pointer':'';
      return;
    }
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
    if(!drag.moved){
      if(body.classList.contains('clear'))clearView(false);
      else{const s=starAt(e.clientX,e.clientY);if(s)pluck(s);}
    }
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

  const seat=new T.Vector3();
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
      target=road=min(1,road+dt/34);
      if(road>=1)play(false);
    }else{
      road+=(target-road)*(1-exp(-7.4*dt));
      if(abs(road-target)<.00006)road=target;
      refreshPlay();
    }
    const p=saturate(road);
    yaw+=(look-yaw)*(1-exp(-11*dt));
    pitch+=(tilt-pitch)*(1-exp(-11*dt));
    if(!slider.matches(':active'))slider.value=Math.round(p*1000);
    const phrase=sayings[p<.25?0:p<.6?1:p<.8?2:3];
    if($('line').textContent!==phrase)$('line').textContent=phrase;
    slider.setAttribute('aria-valuetext',phrase+'，'+Math.round(p*100)+'%');
    body.classList.toggle('moved',started);

    // 镜头：先在峰顶仰望危楼，再升到诗人窗外与他平视，最后退远回望。
    const g=smooth(0,.25,p),back=smooth(.84,1,p);
    // 镜头升到诗人窗外三尺处：仰望的仰角随镜头逼近自然变小，最后与诗人平视。
    const camY=mix(1.7,67.15,smooth(.22,.72,p)),camZ=mix(44,10.1,smooth(.3,.78,p));
    camera.position.set(offset*(1-.6*back)+.8,camY+mix(0,5,back),mix(camZ,17,back));
    camera.rotation.set(mix(atan2(66.15-camY,camZ),-atan2(4,17)*.7,back)+pitch,yaw,0,'YXZ');
    camera.updateMatrixWorld();
    shared.time.value=seconds;

    // 楼里的灯全程亮着，只有火光一样的轻微跳动。
    const hush=smooth(.6,.78,p);
    const flick=.78+.14*sin(seconds*2.3)+.08*sin(seconds*7.9)+.05*sin(seconds*13.1);
    tower.lampMat.color.setHSL(.095,.88,.46+.2*flick);
    halo.material.opacity=.5+.35*flick;

    // 诗人：第二句凭栏伸手摘星，第三句收手掩嘴，第四句仍站在廊上。
    const coverMouth=smooth(.66,.76,p)*(1-smooth(.9,1,p));
    tower.pose(coverMouth);
    tower.person.visible=p>.15;

    // 星星：可以摘，摘下后落在诗人手中；读到第四句时一颗一颗回到天上。
    const shown=smooth(.35,.58,p);
    const palmWorld=new T.Vector3();
    tower.person.updateMatrixWorld(true);
    tower.raisedHand.getWorldPosition(palmWorld);
    stars.forEach((s,i)=>{
      const sprite=s.sprite,material=s.material;
      const seatLocal=palmWorld.clone().add(seat.set((i%3-1)*.07,(Math.floor(i/3)-1)*.045,0).applyQuaternion(camera.quaternion));
      if(s.state==='palm'&&p>=.8){
        s.hold+=dt;
        if(s.hold>.18*i){s.state='sky';s.k=0;}
      }
      s.k=min(1,s.k+dt*(s.state==='sky'?.9:2.6));
      const e=s.k*s.k*(3-2*s.k);
      sprite.position.lerpVectors(s.home,seatLocal,s.state==='palm'?e:1-e);
      const twinkle=.78+.22*sin(seconds*(1.3+s.phase)+s.phase*3);
      const home=s.state==='sky';
      material.opacity=shown*(home?twinkle*(1-.35*hush):1);
      sprite.scale.setScalar(home?mix(2.3,1.7,hush)*twinkle:mix(.4,.13,s.k));
    });

    sound.update(seconds,smooth(0,.6,p),hush);
    if(hover&&(hover.state!=='sky'||!pickAble(p)))hover=null;
    pass.draw();
    if(!notice.hidden)notice.hidden=true;
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
try{start();}catch(e){
  notice.textContent='画面未能打开。'+e.message;
  console.error(e);
}
