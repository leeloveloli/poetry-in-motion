import * as T from 'three';
import {shared,common,random,mix,sin,cos,PI,pow,noise,surface,map} from './ink.js';

// 夜空：上深下浅的墨蓝底色加纸纹，四周没有月亮，诗里没有写。
export function sky(scene){
  const dome=new T.Mesh(new T.SphereGeometry(460,48,24),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,fog:false,uniforms:{...shared},
    vertexShader:`varying vec3 dir; void main(){dir=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:common+`
      varying vec3 dir;
      void main(){
        float h=clamp(dir.y,-.25,1.);
        vec3 low=vec3(.235,.305,.395),mid=vec3(.105,.150,.245),high=vec3(.040,.058,.120);
        vec3 c=mix(low,mid,smoothstep(-.06,.30,h));
        c=mix(c,high,smoothstep(.26,.92,h));
        c+=(fb(gl_FragCoord.xy*.006)-.5)*.034;
        gl_FragColor=vec4(c,1.);
      }`
  }));
  dome.renderOrder=-10;
  scene.add(dome);

  const rnd=random(77);
  const count=2600,positions=[],seeds=[];
  for(let i=0;i<count;i++){
    const u=.02+.98*pow(rnd(),.82),a=rnd()*PI*2,s=Math.sqrt(1-u*u);
    positions.push(430*s*cos(a),430*u,430*s*sin(a));
    seeds.push(rnd(),rnd(),rnd());
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('seed',new T.Float32BufferAttribute(seeds,3));
  const size={value:1};
  const points=new T.Points(geometry,new T.ShaderMaterial({
    uniforms:{...shared,size},transparent:true,depthWrite:false,fog:false,
    vertexShader:`
      uniform float time,size;
      attribute vec3 seed;
      varying float glow;varying float warm;
      void main(){
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        float tw=.58+.42*sin(time*(.7+seed.y*2.4)+seed.x*43.);
        glow=tw*(.45+.55*seed.z);
        warm=seed.x;
        gl_PointSize=clamp(size*(.0019+.0052*seed.z*seed.z)*(0.7+.3*tw),1.2,9.);
      }`,
    fragmentShader:`
      varying float glow;varying float warm;
      void main(){
        float d=length(gl_PointCoord-.5)*2.;
        float a=(1.-smoothstep(.18,1.,d))*glow;
        vec3 c=mix(vec3(.86,.92,1.),vec3(1.,.93,.76),smoothstep(.35,.75,warm));
        gl_FragColor=vec4(c,a);
      }`
  }));
  points.frustumCulled=false;
  points.renderOrder=-9;
  scene.add(points);
  return {size};
}

// 远山：三层山脊剪影，越远越淡。
export function ridges(scene){
  const layers=[[-150,34,0x2b3a4b,3.1],[-260,58,0x253242,7.7],[-380,84,0x1f2b3a,12.9]];
  for(const [z,amp,color,seed] of layers){
    const positions=[],indices=[];
    const steps=220,width=1500;
    for(let i=0;i<=steps;i++){
      const x=-width/2+width*i/steps;
      const y=-36+amp*(.56*noise(i*.045+seed)+.29*noise(i*.16+seed*3)+.15*noise(i*.47+seed*5));
      positions.push(x,y,z,x,-260,z);
      if(i<steps){const a=i*2;indices.push(a,a+1,a+2,a+1,a+3,a+2);}
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    g.setIndex(indices);
    const m=new T.Mesh(g,new T.MeshBasicMaterial({color,side:T.DoubleSide}));
    scene.add(m);
  }
}

// 楼下的山：楼立在一座孤峰的顶上，山体向下延伸。
export function peak(scene){
  const rings=34,segs=72,height=150;
  const positions=[],colors=[],indices=[];
  for(let j=0;j<=rings;j++){
    const t=j/rings,y=-t*height;
    const radius=mix(13,150,pow(t,1.55))*(1+.2*(noise(j*.61)-.5));
    for(let i=0;i<=segs;i++){
      const a=i/segs*PI*2;
      const rr=radius*(1+.15*sin(3*a+j*.31)+.09*sin(7*a+1.3+j*.2)+.05*sin(13*a+j));
      positions.push(rr*cos(a),y+(j?3*sin(5*a+j):0),rr*sin(a));
      const k=.62+.5*noise(i*.9+j*1.7)+.28*(1-t);
      const c=new T.Color(0x1b2631).multiplyScalar(k);
      c.toArray(colors,colors.length);
    }
  }
  for(let j=0;j<rings;j++)for(let i=0;i<segs;i++){
    const a=j*(segs+1)+i,b=a+1,c=a+segs+1,d=c+1;
    indices.push(a,c,b,b,c,d);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.setIndex(indices);
  const m=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
  scene.add(m);
  // 峰顶的平台
  const top=new T.Mesh(new T.CircleGeometry(13.5,48),new T.MeshBasicMaterial({color:0x232e39}));
  top.rotation.x=-PI/2;top.position.y=-.02;
  scene.add(top);
}

// 可以摘的星：九颗亮星悬在最高一层的窗外，伸手可及。
export function reachStars(){
  const c=surface(128,128);
  const g=c.createRadialGradient(64,64,0,64,64,64);
  g.addColorStop(0,'rgba(255,250,232,1)');
  g.addColorStop(.16,'rgba(255,226,150,.92)');
  g.addColorStop(.45,'rgba(255,196,96,.28)');
  g.addColorStop(1,'rgba(255,180,80,0)');
  c.fillStyle=g;c.fillRect(0,0,128,128);
  c.strokeStyle='rgba(255,244,214,.75)';c.lineWidth=2.4;c.lineCap='round';
  for(const [x0,y0,x1,y1] of [[10,64,118,64],[64,10,64,118]]){c.beginPath();c.moveTo(x0,y0);c.lineTo(x1,y1);c.stroke();}
  const texture=map(c);
  const rnd=random(4207);
  const stars=[];
  for(let i=0;i<9;i++){
    const material=new T.SpriteMaterial({map:texture,transparent:true,depthWrite:false,depthTest:false,fog:false,blending:T.AdditiveBlending});
    const sprite=new T.Sprite(material);
    // 星星按镜头最后所在的窗前三尺布成环，伸手可及，也不会与屋檐重叠。
    const home=new T.Vector3(mix(-10,10,(i+.5)/9)+(rnd()-.5)*1.4,mix(68.4,74.5,rnd()),mix(4.4,6.4,rnd()));
    sprite.position.copy(home);
    sprite.renderOrder=6;
    stars.push({sprite,material,home,k:0,state:'sky',slot:i,phase:rnd()*PI*2,hold:0});
  }
  return stars;
}

// 顶层窗里透出的灯光光晕。
export function glow(y){
  const c=surface(128,128);
  const g=c.createRadialGradient(64,64,0,64,64,64);
  g.addColorStop(0,'rgba(255,206,120,.85)');
  g.addColorStop(.35,'rgba(255,180,90,.3)');
  g.addColorStop(1,'rgba(255,160,70,0)');
  c.fillStyle=g;c.fillRect(0,0,128,128);
  const s=new T.Sprite(new T.SpriteMaterial({map:map(c),transparent:true,depthWrite:false,fog:false,blending:T.AdditiveBlending}));
  s.scale.setScalar(15);
  s.position.set(0,y,0);
  s.renderOrder=4;
  return s;
}
