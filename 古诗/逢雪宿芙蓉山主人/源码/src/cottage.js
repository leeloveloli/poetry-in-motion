import * as THREE from 'three';

const ink = 0x172228, pine = 0x363537, bark = 0x584941, snow = 0xfbfaf3;
const { sin, cos, PI, abs, pow } = Math;
const rgb = c => new THREE.Color(c);
const shade = (c, amount) => rgb(c).multiplyScalar(amount);

function brushwork() {
  const positions = [], colors = [], indices = [];
  function face(points, tones) {
    const start = positions.length / 3;
    for (const [i, p] of points.entries()) {
      positions.push(...p);
      const c = Array.isArray(tones) ? tones[i] : tones;
      rgb(c).toArray(colors, colors.length);
      if (i > 1) indices.push(start, start+i-1, start+i);
    }
  }
  function block(x,y,z,w,h,d,c) {
    const [l,r,b,t,f,k] = [x-w/2,x+w/2,y-h/2,y+h/2,z+d/2,z-d/2];
    face([[l,b,f],[r,b,f],[r,t,f],[l,t,f]],c);
    face([[l,b,k],[r,b,k],[r,t,k],[l,t,k]],shade(c,.78));
    for (const u of [l,r]) face([[u,b,k],[u,b,f],[u,t,f],[u,t,k]],shade(c,u===l?.8:.66));
    face([[l,t,k],[r,t,k],[r,t,f],[l,t,f]],shade(c,1.17));
    face([[l,b,k],[r,b,k],[r,b,f],[l,b,f]],shade(c,.58));
  }
  function pole(start, end, radius, c, tip=radius, n=6, endgrain=c) {
    const a = new THREE.Vector3(...start), b = new THREE.Vector3(...end);
    const dir = b.clone().sub(a).normalize();
    const u = new THREE.Vector3(0,0,1);
    if (abs(dir.z) > .9) u.set(1,0,0);
    u.cross(dir).normalize();
    const v = dir.clone().cross(u);
    const left = [], right = [];
    for (let i=0; i<n; i++) {
      const angle = i*2*PI/n;
      const offset = u.clone().multiplyScalar(cos(angle)).addScaledVector(v,sin(angle));
      left.push(a.clone().addScaledVector(offset,radius).toArray());
      right.push(b.clone().addScaledVector(offset,tip).toArray());
    }
    for (let i=0; i<n; i++) {
      const j = (i+1)%n;
      const normal = u.clone().multiplyScalar(cos((i+.5)*2*PI/n)).addScaledVector(v,sin((i+.5)*2*PI/n));
      const light = .89 + normal.y*.27 - normal.x*.17 + normal.z*.13;
      face([left[i],left[j],right[j],right[i]],shade(c,light));
    }
    face(left,shade(c,.7));
    face(right,endgrain);
  }
  function finish(scene, name) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    g.setIndex(indices);
    const m = new THREE.Mesh(g,new THREE.MeshBasicMaterial({side:THREE.DoubleSide, vertexColors:true}));
    m.name = name;
    scene.add(m);
    return m;
  }
  return {face, block, pole, finish};
}

function roof({face, pole, block}, rand) {
  // 两坡的雪面、檐口和椽子共用一条起翘曲线。
  const point = (s,u,v,dy=0) => {
    const x = u*(4.04+.33*v*v);
    const y = 2.81 + 1.51*pow(1-v,1.56) + (.16+.32*v*v)*pow(abs(u),6)
        + .025*sin(5*u+2*v) - .044*(1-u*u);
    return [x,y+dy,-2.25+s*v*(s>0?3.63:3.17)];
  };
  const cap = (s,u,v) => {
    const depth = .155 + .026*sin(8*u+9*v) + .012*sin(24*u-16*v) + .01*sin(87*u+4*v);
    const p = point(s,u,v,depth);
    p[2] += s*v*v*v*(.038*sin(39*u)+.022*cos(71*u));
    return p;
  };
  for (const s of [-1,1]) {
    const rows=13, cols=72;
    const strips = [];
    for (let j=0; j<=rows; j++) {
      const v=j/rows, row=[];
      for (let i=0; i<=cols; i++) {
        const u=i*2/cols-1;
        const light = .5+.19*sin(u*10+v*3)+.13*cos(7*v+4*u)+.1*sin(21*u+7*v)+rand(.09);
        const c = rgb(0xccd6d8).lerp(rgb(snow),light);
        row.push({p:cap(s,u,v),c});
      }
      strips.push(row);
    }
    for (let i=0; i<cols; i++) {
      const a=i*2/cols-1,b=(i+1)*2/cols-1;
      for(let j=0; j<rows; j++) {
        const q = [strips[j][i],strips[j][i+1],strips[j+1][i+1],strips[j+1][i]];
        face(q.map(t=>t.p),q.map(t=>t.c));
        const v=j/rows,w=(j+1)/rows;
        face([point(s,a,v,-.13),point(s,b,v,-.13),point(s,b,w,-.13),point(s,a,w,-.13)],shade(ink,.77+rand(.35)));
      }
      const lip = u => point(s,u,1,.016+rand(.046));
      face([cap(s,a,1),cap(s,b,1),lip(b),lip(a)],shade(0xc6d2d5,.93+rand(.1)));
      face([point(s,a,1,.065),point(s,b,1,.065),point(s,b,1,-.14),point(s,a,1,-.14)],shade(pine,.65+rand(.56)));
      pole(point(s,a,.87,-.155),point(s,a,1,-.181),.041,ink,.046,5,shade(bark,.65+rand(.5)));
      for(let n=0;n<3;n++) {
        const u=a+rand(b-a),p=point(s,u,1,-.01-rand(.125));
        face([p,[p[0]+.026,p[1],p[2]],[p[0]+rand(.04)-.02,p[1]-rand(.12),p[2]+s*rand(.14)]],n===0?bark:ink);
      }
      if (s===1 && rand(1)<.23) {
        const [x,y,z]=point(s,a,1,-.01);
        face([[x-.018,y,z+.05],[x+.018,y,z+.05],[x+.008,y-.075-rand(.16),z+.05]], [0xd8e2e2,snow,0x97a5b0]);
      }
      // 雪中露出的草梗和笔尖收细的灰痕。
      for (let n=0;n<2;n++) {
        const u=a+rand(b-a),v=.58+rand(.41);
        const p=cap(s,u,v), q=cap(s,u+.004,v), r=cap(s,u+.006,v-rand(.19));
        for (const m of [p,q,r]) m[1]+=.012;
        face([p,q,r],n===0?0xb5c3c7:0xd5dddf);
      }
    }
    for (const u of [-1,1]) {
      for (let j=0; j<rows; j++) {
        const a=j/rows,b=(j+1)/rows;
        face([point(s,u,a,-.145),point(s,u,b,-.145),cap(s,u,b),cap(s,u,a)],ink);
        pole(cap(s,u,a),cap(s,u,b),.053,0xd3dcde,.05);
      }
      pole(point(s,u*.95,.89,-.075),point(s,u,1,.09),.105,ink,.054);
    }
  }
  for (let i=0; i<40; i++) {
    const u=i/20-1, v=(i+1)/20-1;
    pole(point(1,u,0,.15),point(1,v,0,.15),.13,ink);
    pole(point(1,u,0,.251),point(1,v,0,.251),.094,snow,.098);
  }
  for (const s of [-1,1]) {
    pole(point(1,s*.9,0,.13),[s*4.3,4.8,-2.25],.135,ink,.058);
    pole(point(1,s*.92,0,.255),[s*4.26,4.87,-2.25],.079,snow,.027);
  }
  // 灶台的石烟道。
  const X=2.48, Z=-2.87;
  block(X,4.16,Z,.45,1.68,.46,0x414549);
  for(let i=0; i<7;i++) {
    const y=4.16+i*.12;
    block(X,y,Z,.47,.106,.48,shade(0x62686a,.57+rand(.51)));
    block(X+rand(.32)-.16,y,Z+.242,.013,.106,.006,ink);
  }
  block(X,4.98,Z,.57,.143,.57,ink);
  for (const s of [-1,1]) {
    block(X+s*.239,5.072,Z,.102,.073,.57,snow);
    block(X,5.072,Z+s*.235,.38,.072,.10,snow);
  }
}

function house(draw, lamps, rand) {
  const { face, block, pole }=draw;
  block(0,1.27,-2.3,7.18,3.14,4.6,ink);
  block(0,.018,-1.92,7.45,.35,5.86,0x485058);
  for(let i=0;i<20;i++) block(-3.51+i*.37,.21,.5,.363,.091,1.04,shade(0x62534a,.7+rand(.4)));
  for (let i=0; i<36; i++) {
    const x=-3.5+i*.2;
    const wood=shade(0x61544c,.58+rand(.44));
    const c1=shade(wood,.62), c2=shade(wood,.48);
    face([[x-.096,.25,.006],[x+.096,.25,.006],[x+.096,1.5,.006],[x-.096,1.5,.006]],[c1,c1,wood,wood]);
    face([[x-.096,1.5,.006],[x+.096,1.5,.006],[x+.096,2.86,.006],[x-.096,2.86,.006]],[wood,wood,c2,c2]);
    for(let j=0;j<6;j++) {
      const u=x+rand(.17)-.085, y=.32+rand(2.17);
      face([[u,y,.008],[u+.008,y,.008],[u+rand(.02)-.01,y+rand(.54),.008]],j%2?shade(wood,.41):shade(wood,1.17));
    }
  }
  for (const s of [-1,1]) {
    const x=3.59*s;
    face([[x,2.83,.005],[x,4.31,-2.25],[x,2.83,-4.61]],0x2c3032);
    for(let i=0; i<23; i++) {
      const z=-.1-i*.2;
      block(x,1.5,z,.035,2.66,.195,shade(0x4d4744,.64+rand(.49)));
    }
    for (const y of [.36,2.42,2.75]) block(x,y,-2.3,.136,.119,4.68,ink);
    for (const z of [0,-2.25,-4.6]) block(x,1.3,z,.158,3.19,.19,ink);
    for (let i=0; i<5; i++) {
      const h=1.48-i*.24;
      block(x,2.58+h/2,-2.25+.48*i,.125,h,.066,pine);
      if(i) block(x,2.58+h/2,-2.25-.46*i,.125,h,.066,pine);
    }
    // 侧墙的小窗只有一扇，向山路透出微光。
    block(x,1.53,-1.35,.135,1.14,1.27,ink);
    lamps.block(x,1.53,-1.35,.155,1,1.16,0xffb56a);
    for(let i=0;i<6;i++) block(x+s*.084,1.53,-1.91+i*.225,.043,.99,.035,pine);
    for (const y of [1.19,1.87]) block(x+s*.092,y,-1.35,.04,.044,1.19,pine);
    block(x,1.01,-1.35,.35,.064,1.39,ink);
    for (const u of [1.02,3.48]) {
      const p = s*u;
      block(p,1.53,.055,.14,2.91,.141,ink);
      block(p,1.50,.91,.155,2.84,.155,ink);
      block(p-.06,1.51,.992,.023,2.78,.008,0x60524a);
      block(p,.33,.91,.237,.17,.252,0x666460);
      block(p,2.43,.91,.224,.118,.222,pine);
      block(p,2.62,.53,.232,.155,1.35,ink);
      pole([p,2.14,.91],[p+(u<2?1:-1)*s*.48,2.627,.91],.052,pine,.067,5);
    }
  }
  for (const y of [.32,2.34,2.66]) block(0,y,.038,7.23,.131,.13,ink);
  block(0,2.62,.907,7.92,.156,.2,ink);
  block(0,2.68,.998,7.77,.046,.027,bark);
  for (const s of [-1,1]) {
    const x=s*2.12;
    block(x,1.55,.072,1.93,1.39,.087,ink);
    // 纸窗灯色由中心向窗框渐暗，格心疏、边条密。
    const pane = (i,j) => [x-.86+i*.215,.956+j*.195,.124];
    const glow = (i,j) => {
      const d=Math.hypot((i-4.1)/5,(j-2.8)/3.8);
      return rgb(0xffe7ac).lerp(rgb(0xf48336),Math.min(1,d**1.6*.79+rand(.07)));
    };
    for(let i=0;i<8;i++) for(let j=0;j<6;j++) {
      lamps.face([pane(i,j),pane(i+1,j),pane(i+1,j+1),pane(i,j+1)],
        [glow(i,j),glow(i+1,j),glow(i+1,j+1),glow(i,j+1)]);
    }
    for(let i=0; i<=8; i++) block(x-.866+i*.216,1.541,.153,i%4?.029:.061,1.21,.058,0x4b352c);
    for (const y of [.964,1.117,1.959,2.11]) block(x,y,.157,1.79,.036,.053,pine);
    for(let i=0;i<8;i++) {
      const p=x-.76+i*.216;
      for(const y of [1.038,2.032]) block(p,y,.149,.019,.155,.04,pine);
    }
    block(x,.892,.132,2.03,.115,.275,ink);
    block(x,.952,.22,1.89,.017,.087,0xd69252);
    block(x,2.192,.15,2.025,.127,.2,pine);
  }
  // 门的两扇微有错位，门缝和门槛漏光。
  block(0,1.33,.074,1.71,2.177,.16,ink);
  lamps.block(0,1.29,.151,1.44,2.024,.019,0xffaa55);
  for (const s of [-1,1]) {
    const x=s*.37;
    block(x,.812,.182,.719,1.04,.033,pine);
    for(let j=0; j<5; j++) block(s*(.083+j*.141),.82,.204,.134,.834,.024,shade(bark,.66+rand(.29)));
    for (const y of [.365,1.26,2.26]) block(x,y,.187,.724,.115,.091,ink);
    for(const dx of [-.308,.308]) block(x+dx,1.33,.208,.086,1.947,.057,0x463931);
    for(let j=-2; j<=2; j++) block(x+j*.091,1.762,.184,.022,.898,.055,pine);
    for(const y of [1.45,2.08]) block(x,y,.205,.556,.029,.026,pine);
    pole([s*.133,1.139,.209],[s*.133,1.139,.251],.064,ink,.061,10,0x937550);
    for(let i=0;i<10;i++){
      const p=t=>[s*.133+.057*sin(t*PI/5),1.093+.066*cos(t*PI/5),.263];
      pole(p(i),p(i+1),.0095,0xb39764,.0095,4);
    }
    block(s*.817,1.31,.141,.139,2.22,.157,ink);
    block(s*.789,1.34,.224,.017,2.15,.012,bark);
  }
  block(0,.126,1.185,2.25,.227,.397,0x716e66);
  block(0,.044,1.56,2.54,.145,.373,0x949690);
  for (const s of [-1,1]) block(s*.963,.12,1.56,.589,.022,.356,0xdfe3e0);
  // 墙角的柴垛。
  for(let j=0; j<5;j++) for(let i=0; i<8-j;i++) {
    const x=1.469+i*.224+j*.113, y=.373+j*.194;
    const z=.71+rand(.224);
    const r=.102+rand(.015);
    pole([x,y,.191],[x+.027,y,z],r,pine,r,8,shade(0x917260,.63+rand(.45)));
    pole([x+.027,y,z],[x+.027,y,z+.004],r*.59,bark,r*.52,7,0x66503f);
  }
}

function fence({pole, face}, rand) {
  for(const s of [-1,1]) {
    const path = t => [s*(1.28+Math.min(t,5.09)),3.6+.087*sin(t*2.2)-Math.max(0,t-5.09)];
    const rail = (t,y) => {
      const [x,z]=path(t);
      return [x,y+.054*sin(3*t+s),z];
    };
    for (let i=0;i<7;i++) {
      const t=i*1.018, u=t+1.018;
      const [x,z]=path(t);
      const h=i===0?2.093+rand(.12):.89+rand(.4);
      const r=i===0?.104:.059+rand(.017);
      const dx=rand(.124)-.062;
      pole([x,-.16,z],[x+dx,h,z],r*1.24,ink,r,7,bark);
      pole([x+dx,h-.009,z],[x+dx,h+r*.57,z],r*1.16,snow,r*.8);
      for (const y of [.293,.748]) {
        pole(rail(t,y),rail(u,y),.041,pine,.037,6);
        for(const dy of [-.044,.045]) {
          const b=rail(t,y+dy);
          pole([x+dx*y/h,b[1]-.011,z],[x+dx*y/h,b[1]+.012,z],r*1.21,0x827464);
        }
        if(y>.7) {
          const a=rail(t,y+.044),b=rail(t+.6+rand(.394),y+.041);
          pole(a,b,.033,0xd9e0df,.021,5);
        }
      }
      for (let j=0;j<7;j++) {
        const v=t+.09+j*.136+rand(.067);
        const [a,b]=path(v);
        const q=rand(.17)-.085;
        const h=.82+rand(.317);
        const p=[a+q,h,b-.039];
        const tone=shade(0x514a43,.37+rand(.7));
        pole([a-q,-.095,b-.06],p,.012+rand(.027),tone,.019+rand(.013),5);
        if(rand(1)>.6) pole([a,.716,b-.039],[a+q+s*.115,h-.113,b-.035],.017,pine,.004,4);
      }
    }
    const x=s*1.28;
    // 门扇向院内打开，嫩枝捆在两道斜撑上。
    const leaf = (t,y) => [x+s*t*.523,y-t*.073,3.6-t*1.15];
    for(const y of [.276,1.083]) {
      pole(leaf(0,y),leaf(1.09,y),.045,bark,.04);
      pole(leaf(.085,y+.042),leaf(.84,y+.041),.025,snow,.017);
    }
    pole(leaf(.047,.276),leaf(1.01,1.062),.036,pine,.028);
    for(let i=1;i<=8;i++) {
      const t=i/8,h=1.275+rand(.247);
      pole(leaf(t,.127),leaf(t,h),.038,shade(bark,.43+rand(.68)),.026);
    }
    for (const y of [1.096,1.777]) {
      for (let i=0;i<3;i++) pole([x,y+i*.024,3.6],[x,y+.021+i*.024,3.6],.13,shade(0x9e8361,.65+rand(.4)));
    }
    face([[x-.032,1.81,3.732],[x+.014,1.799,3.732],[x-.108,1.552,3.743]],bark);
  }
}

function lantern(draw, lamps) {
  const x=-1.065,z=1.162;
  draw.pole([x,2.73,z],[x,2.426,z],.016,ink);
  const ring = (i,y,r) => [x+r*cos(PI*i/10),y,z+r*sin(PI*i/10)];
  const hoops=[[1.916,.121,0xbc3520],[1.968,.18,0xe6491c],[2.057,.216,0xff7d33],
    [2.195,.223,0xffa441],[2.299,.196,0xfb6529],[2.385,.123,0xb43222]];
  for (let i=0;i<20;i++) {
    for(let j=0;j<hoops.length-1;j++) {
      const [y,r,c]=hoops[j], [h,w,b]=hoops[j+1];
      const a = ring(i,y,r), d = ring(i,h,w);
      lamps.face([a,ring(i+1,y,r),ring(i+1,h,w),d],[c,c,b,b]);
      if(i%2===0) draw.pole(a,d,.0045,0x932b19,.004,4);
    }
  }
  for(const y of [1.908,2.401]) {
    draw.pole([x,y-.036,z],[x,y+.036,z],.125,0x462825,.128,12);
    draw.pole([x,y-.01,z],[x,y+.009,z],.13,0xe29747,.13,12);
  }
  draw.pole([x,1.89,z],[x,1.823,z],.021,0x702420);
  draw.pole([x,1.823,z],[x-.017,1.635,z+.026],.021,0xb13720,.046);
}

function atmosphere(scene) {
  const size=96, data = new Uint8Array(size*size*4);
  for(let i=0;i<size*size;i++) {
    const d=Math.hypot(i%size-size/2,Math.floor(i/size)-size/2)/(size/2);
    data.set([255,255,255,255*pow(Math.max(0,1-d),2.6)],i*4);
  }
  const texture = new THREE.DataTexture(data,size,size);
  texture.magFilter=THREE.LinearFilter;
  texture.needsUpdate=true;
  const halos=[];
  for (const [x,y,z,w,h] of [[-1.065,2.149,1.33,2.41,2.41],[-2.12,1.54,.22,3.86,2.52],[2.12,1.54,.22,3.86,2.52],[0,1.67,.24,2.65,2.27]]) {
    const material = new THREE.SpriteMaterial({map:texture,color:0xff8526,opacity:.35,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:false});
    const halo = new THREE.Sprite(material);
    halo.position.set(x,y,z);
    halo.scale.set(w,h,1);
    scene.add(halo);
    halos.push(halo);
  }
  // 一条连续的淡墨炊烟，烟粒随上升而扩散。
  const g = new THREE.BufferGeometry();
  const pos=[], colors=[], uv=[], index=[];
  const count=33;
  for (let i=0;i<count;i++) {
    const j=i*4;
    pos.push(...Array(12).fill(0));
    colors.push(...Array(16).fill(1));
    uv.push(0,0, 1,0, 1,1, 0,1);
    index.push(j,j+1,j+2,j,j+2,j+3);
  }
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('color',new THREE.Float32BufferAttribute(colors,4).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(index);
  const smoke = new THREE.Mesh(g,new THREE.MeshBasicMaterial({map:texture,vertexColors:true,transparent:true,depthWrite:false,color:0x748185,side:THREE.DoubleSide}));
  smoke.frustumCulled=false;
  smoke.material.forceSinglePass=true;
  scene.add(smoke);
  return (t,light) => {
    for(const [i,halo] of halos.entries()) halo.material.opacity=(i?.29:.54)*light;
    const {position,color}=g.attributes;
    for(let i=0;i<count;i++) {
      const a=(t*.115+i/count)%1, v=t*1.29-12*a;
      const x=2.48-3.01*a*a+.353*sin(v)*a;
      const z=-2.87+.49*a*cos(v*.74);
      const y=5.061+4.52*a, w=.287+1.69*a;
      const alpha=.27*pow(1-a,1.73)*Math.min(1,13*a+.3);
      for(let j=0;j<4;j++) {
        const r=(j===0||j===3)?-w:w;
        position.setXYZ(4*i+j,x+r*cos(i),y+(j<2?-w:w),z+r*sin(i));
        color.setW(4*i+j,alpha);
      }
    }
    color.needsUpdate=position.needsUpdate=true;
  };
}

export function buildCottage(scene) {
  let seed=307;
  const rand=n => (seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296*n;
  const draw=brushwork(), lamps=brushwork();
  house(draw, lamps, rand);
  roof(draw, rand);
  fence(draw, rand);
  lantern(draw, lamps);
  draw.finish(scene,'山居与柴门');
  const light=lamps.finish(scene,'纸窗灯火');
  const update=atmosphere(scene);
  const tick=seconds=>{
    const warmth=1+.038*sin(2.6*seconds)+.024*sin(4.8*seconds)+.016*cos(9.73*seconds);
    light.material.color.setScalar(warmth);
    update(seconds,warmth);
  };
  tick(0);
  return tick;
}
