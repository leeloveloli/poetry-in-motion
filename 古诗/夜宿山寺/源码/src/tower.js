import * as THREE from 'three';
import {random,mix,sin,cos,PI,pow,abs,max} from './ink.js';

const rnd=random(613);
const r=(a,b)=>mix(a,b,rnd());
const ink=0x121920, wall=0x27313b, post=0x3d2f2b, tile=0x1b242d, lip=0x3b4b57, stone=0x4c565e;
const rgb=c=>new THREE.Color(c);
const shade=(c,k)=>rgb(c).multiplyScalar(k);

// 人物：用顶点色手工画出明暗。暖光来自窗里的灯，冷光来自月色。
function sculpt(material){
  const positions=[],colors=[],indices=[];
  const warm=new THREE.Vector3(-.72,.2,-.66).normalize();
  const moon=new THREE.Vector3(.42,.74,.52).normalize();
  const lamp=new THREE.Color(1,.76,.44),lunar=new THREE.Color(.6,.71,.92);
  const tone=(base,nx,ny,nz)=>{
    const n=new THREE.Vector3(nx,ny,nz).normalize();
    const w=max(0,n.dot(warm)),m=max(0,n.dot(moon));
    const c=rgb(base),k=.28+.14*max(0,n.y);
    return new THREE.Color(c.r*(k+lamp.r*w*.8+lunar.r*m*.5),c.g*(k+lamp.g*w*.8+lunar.g*m*.5),c.b*(k+lamp.b*w*.8+lunar.b*m*.5));
  };
  function face(points,tones){
    const start=positions.length/3;
    for(const [i,p] of points.entries()){
      positions.push(p[0],p[1],p[2]);
      (Array.isArray(tones)?tones[i]:tones).toArray(colors,colors.length);
      if(i>1)indices.push(start,start+i-1,start+i);
    }
  }
  const flat=(points,base,nx,ny,nz)=>face(points,tone(base,nx,ny,nz));
  // 回转体：y0 到 y1，半径 r0 到 r1；sx、sz 把圆压成椭圆，fold 是衣褶的起伏。
  // capTop、capBottom 给 true 时封口并按明暗着色，给一个颜色时封口并平涂这个颜色。
  function lathe(cx,cz,y0,y1,r0,r1,base,{n=14,rings=4,sx=1,sz=1,fold=0,folds=5,phase=0,capTop=false,capBottom=false,tilt=0}={}){
    const grid=[];
    for(let j=0;j<=rings;j++){
      const t=j/rings,row=[];
      for(let i=0;i<=n;i++){
        const a=i/n*PI*2,rr=mix(r0,r1,t)*(1+fold*sin(folds*a+phase)*(.3+.7*t));
        row.push([cx+rr*cos(a)*sx,y0+(y1-y0)*t,cz+rr*sin(a)*sz]);
      }
      grid.push(row);
    }
    for(let j=0;j<rings;j++)for(let i=0;i<n;i++){
      const a=i/n*PI*2,b=(i+1)/n*PI*2;
      const na=[cos(a)/sx,tilt,sin(a)/sz],nb=[cos(b)/sx,tilt,sin(b)/sz];
      face([grid[j][i],grid[j][i+1],grid[j+1][i+1],grid[j+1][i]],[tone(base,...na),tone(base,...nb),tone(base,...nb),tone(base,...na)]);
    }
    const lid=(row,color,up)=>face(row.slice(0,n),color===true?tone(base,0,up,0):rgb(color));
    if(capTop)lid(grid[rings],capTop,1);
    if(capBottom)lid(grid[0],capBottom,-1);
  }
  function ball(cx,cy,cz,rx,ry,rz,base,n=10,rings=7){
    const grid=[];
    for(let j=0;j<=rings;j++){
      const v=j/rings*PI,row=[];
      for(let i=0;i<=n;i++){
        const a=i/n*PI*2;
        row.push([cx+rx*sin(v)*cos(a),cy+ry*cos(v),cz+rz*sin(v)*sin(a)]);
      }
      grid.push(row);
    }
    for(let j=0;j<rings;j++)for(let i=0;i<n;i++){
      const q=[grid[j][i],grid[j][i+1],grid[j+1][i+1],grid[j+1][i]];
      face(q,q.map(p=>tone(base,(p[0]-cx)/(rx*rx),(p[1]-cy)/(ry*ry),(p[2]-cz)/(rz*rz))));
    }
  }
  function box(cx,cy,cz,w,h,d,base){
    const x0=cx-w/2,x1=cx+w/2,y0=cy-h/2,y1=cy+h/2,z0=cz-d/2,z1=cz+d/2;
    flat([[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]],base,0,0,1);
    flat([[x0,y0,z0],[x1,y0,z0],[x1,y1,z0],[x0,y1,z0]],base,0,0,-1);
    flat([[x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0]],base,-1,0,0);
    flat([[x1,y0,z0],[x1,y0,z1],[x1,y1,z1],[x1,y1,z0]],base,1,0,0);
    flat([[x0,y1,z0],[x1,y1,z0],[x1,y1,z1],[x0,y1,z1]],base,0,1,0);
    flat([[x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1]],base,0,-1,0);
  }
  // 贴在衣服或脸上的薄片，skew 让两端高低不同，用来画眉和髭。
  function patch(cx,cy,cz,w,h,base,skew=0){
    flat([[cx-w/2,cy-h/2+skew,cz],[cx+w/2,cy-h/2-skew,cz],[cx+w/2,cy+h/2-skew,cz],[cx-w/2,cy+h/2+skew,cz]],base,0,0,1);
  }
  function mesh(){
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    g.setIndex(indices);
    return new THREE.Mesh(g,material);
  }
  return {flat,lathe,ball,box,patch,mesh};
}

// 诗人：幞头、圆领袍、革带、大袖，站在最高一层的前廊里，栏杆在他身前。
function buildPerson(){
  const material=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide});
  const robe=0xa9b6c2,trim=0x1d242c,inner=0xd9ddd6,skin=0xdcb690,hair=0x15191e,boot=0x10141a,jade=0x8fb3a0,sash=0x7a322c;
  const person=new THREE.Group();

  // 身体：靴、下摆、前襟、革带与带銙、绦带、上身、圆领
  const b=sculpt(material);
  b.box(-.13,.08,.06,.15,.16,.3,boot);
  b.box(.13,.08,.06,.15,.16,.3,boot);
  const skirt=(t,a,lift)=>{
    const rr=mix(.5,.27,t)*(1+.07*sin(7*a)*(.3+.7*t))+lift;
    return [rr*cos(a),.14+.88*t,rr*sin(a)*.8];
  };
  b.lathe(0,0,.14,1.02,.5,.27,robe,{n:18,rings:5,sz:.8,fold:.07,folds:7,tilt:-.25});
  for(let j=0;j<5;j++){
    const t0=j/5,t1=(j+1)/5;
    b.flat([skirt(t0,PI/2-.26,.012),skirt(t0,PI/2+.26,.012),skirt(t1,PI/2+.26,.012),skirt(t1,PI/2-.26,.012)],shade(robe,1.12),0,-.2,1);
  }
  b.lathe(0,0,1,1.1,.285,.285,trim,{n:18,rings:1,sz:.8});
  for(const a of [PI/2-.55,PI/2,PI/2+.55])b.box(.29*cos(a),1.05,.29*sin(a)*.8+.012,.075,.075,.03,jade);
  for(const s of [-1,1]){
    const a=PI/2+s*.1;
    b.flat([skirt(.98,a-.045,.02),skirt(.98,a+.045,.02),skirt(.45,a+.04,.02),skirt(.45,a-.04,.02)],sash,0,-.2,1);
  }
  b.lathe(0,0,1.08,1.5,.275,.33,robe,{n:18,rings:3,sz:.72,sx:1.08,tilt:.2});
  b.ball(-.34,1.44,0,.13,.11,.15,robe);
  b.ball(.34,1.44,0,.13,.11,.15,robe);
  b.lathe(0,0,1.46,1.62,.09,.08,skin,{n:10,rings:1});
  b.lathe(0,0,1.47,1.55,.135,.095,inner,{n:14,rings:1,sz:.85,tilt:.5});
  // 垂着的左臂，大袖垂到膝边，手里托着一只酒盏
  b.lathe(-.43,.03,.72,1.46,.26,.13,robe,{n:12,rings:4,sz:.72,fold:.06,folds:5,tilt:-.3,capBottom:shade(robe,.3)});
  b.ball(-.43,.68,.08,.06,.08,.05,skin,8,6);
  b.lathe(-.43,.17,.6,.67,.025,.055,jade,{n:8,rings:1,capBottom:true});
  person.add(b.mesh());

  // 头：脸、耳、鼻、眼、眉、髭、须，头上是幞头，脑后垂下两只脚
  const h=sculpt(material);
  h.ball(0,.2,0,.19,.22,.2,skin,12,9);
  for(const s of [-1,1])h.ball(s*.19,.19,-.01,.03,.06,.04,skin,6,4);
  h.ball(0,.165,.19,.032,.055,.045,skin,6,5);
  for(const s of [-1,1]){
    h.patch(s*.075,.235,.187,.062,.024,hair);
    h.patch(s*.078,.282,.176,.08,.02,hair,s*.012);
    h.patch(s*.045,.1,.19,.075,.018,hair,s*.02);
  }
  h.ball(0,.02,.14,.05,.075,.045,hair,6,5);
  h.lathe(0,0,.3,.36,.197,.197,hair,{n:14,rings:1,sz:1.03});
  h.lathe(0,-.02,.36,.5,.19,.13,hair,{n:14,rings:3,sz:1.06,capTop:true});
  h.ball(0,.52,-.07,.1,.09,.09,hair,8,6);
  h.ball(0,.33,-.21,.05,.04,.04,hair,6,4);
  for(const s of [-1,1])h.flat([[s*.02,.31,-.225],[s*.06,.31,-.225],[s*.085,0,-.25],[s*.045,0,-.25]],hair,0,0,-1);
  const head=new THREE.Group();
  head.position.set(0,1.58,0);
  head.add(h.mesh());
  person.add(head);

  // 右臂：可以伸向星空，也可以收回来掩住嘴。袖口宽，抬起时袖摆垂下来。
  const a=sculpt(material);
  a.lathe(0,0,0,.66,.13,.25,robe,{n:12,rings:4,sz:.8,fold:.05,folds:5,capTop:shade(robe,.3)});
  a.lathe(0,0,.62,.69,.25,.255,trim,{n:12,rings:1,sz:.8});
  a.ball(0,.77,0,.055,.085,.045,skin,8,6);
  for(let i=0;i<4;i++)a.ball((i-1.5)*.027,.87,0,.013,.045,.013,skin,5,4);
  a.ball(-.058,.78,.02,.015,.04,.015,skin,5,4);
  const arm=new THREE.Group();
  arm.add(a.mesh());
  const raisedHand=new THREE.Object3D();
  raisedHand.position.set(0,.8,0);
  arm.add(raisedHand);
  const d=sculpt(material);
  d.lathe(0,0,-.6,0,.08,.21,robe,{n:10,rings:3,sz:.4,fold:.08,folds:4,capBottom:true});
  const drape=d.mesh();
  person.add(arm,drape);

  const up=new THREE.Vector3(0,1,0),dir=new THREE.Vector3();
  const shoulder=new THREE.Vector3(.36,1.42,0),armLength=.78;
  const reachTarget=new THREE.Vector3(.46,2.2,.42),mouthTarget=new THREE.Vector3(.02,1.76,.3);
  // cover 为 0 时伸手摘星，为 1 时收手掩嘴；头随动作抬起或低下。
  function pose(cover){
    dir.lerpVectors(reachTarget,mouthTarget,cover).sub(shoulder);
    const len=dir.length();
    arm.position.copy(shoulder);
    arm.quaternion.setFromUnitVectors(up,dir.clone().normalize());
    arm.scale.set(1,len/armLength,1);
    drape.position.copy(shoulder).addScaledVector(dir,.62/len);
    drape.scale.set(1,mix(.45,1,1-abs(dir.y)/len),1);
    head.rotation.x=mix(-.32,0,cover);
  }
  pose(0);
  return {person,material,raisedHand,pose};
}

// 危楼：十一层木构高楼，每层出檐，最高一层是诗人住的那一间。
// 全部用顶点色和手工明暗画出来，不用贴图。
export function buildTower(){
  const positions=[],colors=[],indices=[];
  function face(points,tones){
    const start=positions.length/3;
    for(const [i,p] of points.entries()){
      positions.push(p[0],p[1],p[2]);
      const c=Array.isArray(tones)?tones[i]:tones;
      rgb(c).toArray(colors,colors.length);
      if(i>1)indices.push(start,start+i-1,start+i);
    }
  }
  function block(x,y,z,w,h,d,c){
    const l=x-w/2,rr=x+w/2,b=y-h/2,t=y+h/2,f=z+d/2,k=z-d/2;
    face([[l,b,f],[rr,b,f],[rr,t,f],[l,t,f]],c);
    face([[l,b,k],[rr,b,k],[rr,t,k],[l,t,k]],shade(c,.8));
    for(const u of [l,rr])face([[u,b,k],[u,b,f],[u,t,f],[u,t,k]],shade(c,u===l?.84:.68));
    face([[l,t,k],[rr,t,k],[rr,t,f],[l,t,f]],shade(c,1.2));
    face([[l,b,k],[rr,b,k],[rr,b,f],[l,b,f]],shade(c,.55));
  }
  function pole(start,end,radius,c,tip=radius,n=6,endgrain=c){
    const a=new THREE.Vector3(start[0],start[1],start[2]),b=new THREE.Vector3(end[0],end[1],end[2]);
    const dir=b.clone().sub(a).normalize();
    const u=new THREE.Vector3(0,0,1);
    if(abs(dir.z)>.9)u.set(1,0,0);
    u.cross(dir).normalize();
    const v=dir.clone().cross(u);
    const left=[],right=[];
    for(let i=0;i<n;i++){
      const angle=i*2*PI/n;
      const offset=u.clone().multiplyScalar(cos(angle)).addScaledVector(v,sin(angle));
      left.push(a.clone().addScaledVector(offset,radius).toArray());
      right.push(b.clone().addScaledVector(offset,tip).toArray());
    }
    for(let i=0;i<n;i++){
      const j=(i+1)%n;
      const normal=u.clone().multiplyScalar(cos((i+.5)*2*PI/n)).addScaledVector(v,sin((i+.5)*2*PI/n));
      const light=.9+normal.y*.25-normal.x*.16+normal.z*.12;
      face([left[i],left[j],right[j],right[i]],shade(c,light));
    }
    face(left,shade(c,.7));
    face(right,endgrain);
  }
  function finish(name){
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    g.setIndex(indices);
    const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({side:THREE.DoubleSide,vertexColors:true}));
    m.name=name;
    return m;
  }

  // 一层檐：四面坡，檐角向上翘起。
  function roof(y,half,rise,lift){
    const n=20;
    const P=(u,v,dy=0)=>{
      const s=max(abs(u),abs(v));
      const corner=pow(abs(u*v),2);
      return [u*half,y+dy+rise*pow(1-s,1.4)+lift*corner*s*s*s+.03*sin(11*u+3*v)*sin(9*v),v*half];
    };
    for(let i=0;i<n;i++)for(let j=0;j<n;j++){
      const a=i*2/n-1,b=(i+1)*2/n-1,e=j*2/n-1,f=(j+1)*2/n-1;
      const s=max(abs(a),abs(e));
      face([P(a,e),P(b,e),P(b,f),P(a,f)],shade(tile,.78+.34*(1-s)+.2*rnd()));
    }
    for(const s of [-1,1])for(let i=0;i<n;i++){
      const a=i*2/n-1,b=(i+1)*2/n-1;
      face([P(a,s),P(b,s),P(b,s,-.36),P(a,s,-.36)],shade(lip,.85+.3*rnd()));
      face([P(s,a),P(s,b),P(s,b,-.36),P(s,a,-.36)],shade(lip,.72+.3*rnd()));
    }
    face([[-half,y-.36,-half],[half,y-.36,-half],[half,y-.36,half],[-half,y-.36,half]],shade(ink,.8));
    for(const [u,v] of [[1,1],[1,-1],[-1,1],[-1,-1]]){
      pole(P(u*.97,v*.97,-.06),P(u*.05,v*.05,.12),.17,shade(lip,.9),.1,5);
    }
  }

  const tiers=11, step=6.4;
  const group=new THREE.Group();
  const lampMat=new THREE.MeshBasicMaterial({color:0xffc56e,side:THREE.DoubleSide});
  const lampMeshes=[];
  for(let i=0;i<tiers;i++){
    const y=i*step, w=9.4-i*.42, h=5.3, top=i===tiers-1;
    // 台基只在最底下一层
    if(i===0)block(0,-.7,0,w+5,.9+1.4,w+5,stone);
    block(0,y+h/2,0,w,h,w,shade(wall,.92+.14*rnd()));
    for(const [sx,sz] of [[1,1],[1,-1],[-1,1],[-1,-1]]){
      pole([sx*w/2,y,sz*w/2],[sx*w/2,y+h,sz*w/2],.22,post,.22,6);
    }
    // 平座：每层楼板向外挑出，托住栏杆；最高一层的走廊宽得能站人
    const out=top?1.5:.75, span=top?w+2.8:w+1.5;
    block(0,y-.1,0,w+out*2+.2,.2,w+out*2+.2,shade(tile,.9));
    for(const s of [-1,1]){
      const o=s*(w/2+out);
      block(0,y+.55,o,span,.12,.12,shade(post,1.15));
      block(o,y+.55,0,.12,.12,span,shade(post,1.05));
      for(let k=-4;k<=4;k++){
        block(k*span/8,y+.28,s*(w/2+out),.1,.56,.1,post);
        block(s*(w/2+out),y+.28,k*span/8,.1,.56,.1,post);
      }
    }
    // 额枋
    block(0,y+h-.28,0,w+.36,.34,w+.36,shade(post,.95));
    // 窗：最上面一层是诗人住的那间，亮着灯
    const wy0=y+1.5, wy1=y+3.95, ww=w*.2;
    for(const s of [-1,1]){
      const o=s*(w/2+.03);
      if(top){
        const panel=(w,h)=>new THREE.Mesh(new THREE.PlaneGeometry(w,h),lampMat);
        const pane=panel(ww*2,wy1-wy0);
        pane.position.set(0,(wy0+wy1)/2,o);pane.rotation.y=s>0?0:PI;
        group.add(pane);lampMeshes.push(pane);
        const pane2=panel(ww*2,wy1-wy0);
        pane2.position.set(o,(wy0+wy1)/2,0);pane2.rotation.y=s*PI/2;
        group.add(pane2);lampMeshes.push(pane2);
        // 诗人住的这一间朝着星空开窗；两扇木窗一直敞着。
        if(s===1){
          for(const side of [-1,1]){
            const pivot=new THREE.Group();
            pivot.position.set(side*ww,(wy0+wy1)/2,o+.04);
            pivot.rotation.y=side*PI*.5;
            const leaf=new THREE.Mesh(new THREE.PlaneGeometry(ww,wy1-wy0),new THREE.MeshBasicMaterial({color:post,side:THREE.DoubleSide}));
            leaf.position.x=-side*ww/2;
            pivot.add(leaf);group.add(pivot);
          }
        }
      }else{
        face([[-ww,wy0,o],[ww,wy0,o],[ww,wy1,o],[-ww,wy1,o]],shade(ink,.72+.3*rnd()));
        face([[o,wy0,-ww],[o,wy0,ww],[o,wy1,ww],[o,wy1,-ww]],shade(ink,.66+.3*rnd()));
      }
    }
    if(top){
      // 最高一层有屋檐，诗人住在檐下的房间里，凭栏伸手。
      roof(y+h,w/2+1.75,1.7,.95);
      // 塔刹立在屋顶正中，离走廊还有一段距离。
      pole([0,y+h+1.6,0],[0,y+h+4.5,0],.2,shade(lip,.8),.09,6);
      for(let k=0;k<3;k++){
        const yy=y+h+2+k*.7, rad=.8-k*.16;
        pole([0,yy,0],[0,yy+.38,0],rad,shade(lip,.95),rad*.82,8,shade(tile,1.2));
      }
      pole([0,y+h+4.2,0],[0,y+h+4.9,0],.26,shade(lip,1.1),.05,8,shade(lip,1.3));
    }else roof(y+h,w/2+1.75,1.7,.95);
  }
  // 诗人站在前廊正中，脚下是走廊的楼板，栏杆在他身前。
  const py=(tiers-1)*step, pz=(9.4-(tiers-1)*.42)/2+.95;
  const man=buildPerson();
  man.person.position.set(0,py,pz);
  group.add(man.person);
  const body2=finish('tower');
  group.add(body2);
  return {group,lampMat,lampMeshes,topY:tiers*step,person:man.person,raisedHand:man.raisedHand,pose:man.pose};
}
