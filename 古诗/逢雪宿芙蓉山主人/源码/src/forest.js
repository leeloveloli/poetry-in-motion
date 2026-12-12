import * as T from 'three';
import {noise,sin,cos,PI,exp,pow,mix,random,smooth,max,min,abs,floor,surface,map,shared,common} from './ink.js';
import {terrain,shore,farbank,shade,path} from './valley.js';

const rnd=random(9752);
const r=(a,b)=>mix(a,b,rnd());
function line(c,x,y,X,Y,w,t,tone){
  const a=Math.atan2(Y-y,X-x);
  const s=.5*sin(a),u=.5*cos(a);
  c.fillStyle=tone;c.beginPath();
  c.moveTo(x-s*w,y+u*w);
  c.lineTo(X-s*t,Y+u*t);c.lineTo(X+s*t,Y-u*t);
  c.lineTo(x+s*w,y-u*w);c.closePath();c.fill();
}
function spot(c,x,y,w,h,color,a=0){
  c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,a,0,2*PI);c.fill();
}
const dark='#16252c';
function needlet(c,x,y,radius,dense){
  const count=dense?44:17;
  const tilt=r(-.26,.26);
  for(let i=0;i<count;i++){
    const a=r(-3.66,.64)+tilt,w=radius*r(.29,1.22);
    const u=x+w*cos(a),v=y+w*(sin(a)*.85+tilt*cos(a));
    const col=rnd()>.26?dark:'#36484b';
    line(c,x,y,u,v,r(.074,.22)*radius,.16,col);
    if(dense) line(c,u,v,u+w*cos(a+.27)*.24,v+.16*w,.79,.1,col);
  }
}
function tuft(c,x,y,width,depth,dense=false){
  const anchors=[];
  const tilt=r(-.25,.18);
  const count=dense?22:11;
  for(let i=0;i<count;i++){
    const offset=r(-.94,.94);
    const X=x+offset*width, Y=y+width*tilt*offset-depth*(1-offset**2)*r(.24,1.21);
    const s=depth*r(.4,.96);
    line(c,x,y+depth*.24,X,Y,s*.19,.32,dark);
    needlet(c,X,Y,s,dense);
    anchors.push([X,Y,s]);
  }
  for(const [u,v,s] of anchors){
    if(rnd()<.19)continue;
    const cap=v-s*r(.31,.79);
    spot(c,u,cap,s*.83,s*.35,'#97aab1',tilt);
    spot(c,u,cap-s*.13,s*.74,s*.33,'#e3ebeb',tilt);
    for(let j=0;j<(dense?10:4);j++){
      const dx=r(-.8,.8);
      spot(c,u+s*dx,cap+s*(abs(dx)*.23+r(-.48,.05)+tilt*dx),r(.065,.4)*s,r(.035,.17)*s,
        rnd()<.86?'#f8faf6':'#c9d6d9',tilt);
    }
  }
}

function treeTexture(bare){
  const c=surface(768,1024);
  const bend=r(-.081,.081);
  const xAt=y=>384+y*bend+sin(y*.016)*9+sin(y*.048)*2;
  for(let i=0;i<54;i++){
    const y=i*18;
    const w=28*(1-i/55)**.82;
    const x=xAt(y),X=xAt(y+18);
    line(c,x,1024-y,X,1004-y,w,w*.97,dark);
    line(c,x-w*.23,1024-y,X-w*.23,1004-y,w*.18,w*.12,'#657377');
  }
  function limb(x,y,a,L,w,depth){
    for(let i=0;i<5;i++){
      a+=r(-.45,.44);
      const X=x+cos(a)*L*.21,Y=y+sin(a)*L*.21;
      line(c,x,y,X,Y,w,w*.82,dark);
      if(w>3.1)line(c,x,y-w*.4,X,Y-w*.48,w*.34,w*.14,'#d1dbdc');
      if(depth>0&&i%2==0)limb(X,Y,a+(i===4?-.3:r(-1.15,1.15)),L*r(.38,.73),w*.59,depth-1);
      x=X;y=Y;w*=.79;
    }
  }
  let dir=rnd()>.5?1:-1;
  if(bare){
    for(let i=0;i<17;i++){
      const b=230+i*42;
      limb(xAt(b),1024-b,-PI/2+dir*r(.45,1.49),r(93,213)*(1-b/1650),r(5,12),3);dir*=-1;
    }
  } else {
    for(let i=0;i<32;i++){
      const b=185+i*24+r(-22,18);
      const w=(1-b/1130)*r(122,355);
      const x=xAt(b),y=1024-b,h=r(-45,60);
      let u=x,v=y;
      for(let j=1;j<=5;j++){
        const k=j/5, X=x+dir*w*k,Y=y+k*h+sin(k*PI)*r(18,41);
        line(c,u,v,X,Y,12-2*j,10.4-2*j,dark);
        if(j>1&&rnd()<.74)tuft(c,X,Y,r(.42,.94)*w*.46+18,r(18,44));
        u=X;v=Y;
      }
      tuft(c,u,v,w*.28+17,r(18,38));
      dir*=-1;
    }
    tuft(c,xAt(947),93,54,37);
  }
  return map(c);
}

export function forest(scene){
  const pineMaps=Array.from({length:7},(_,i)=>treeTexture(i>=5));
  const clusters=Array.from({length:4},()=>{
    const c=surface(768,372);
    for(let j=0;j<14;j++){
      const x=r(112,640);
      const y=220+pow((x-384)/260,2)*75+r(-48,41);
      line(c,390,334,x,y,7,1.5,dark);
      tuft(c,x,y,r(57,99),r(31,62),true);
    }
    return map(c);
  });
  const groups=new Map();
  function dab(tex,x,y,z,w,h,rotation,slant=0,gray=0){
    if(!groups.has(tex))groups.set(tex,[]);
    groups.get(tex).push({x,y,z,w,h,rotation,slant,gray});
  }
  function tree(x,z,h,bare=false,tint=0,rot=0){
    const y=terrain(x,z);
    const tex=pineMaps[bare?5+floor(rnd()*2):floor(rnd()*5)];
    const w=h*r(.58,.91)*(rnd()>.5?-1:1);
    dab(tex,x,y+h*.47,z,w,h,rot,r(-.065,.065),tint);
    if(h>4&&z>-10){
      dab(pineMaps[bare?5:floor(rnd()*5)],x,y+h*.45,z,w*.81,h*.964,rot+1.46,r(-.045,.045),tint);
      shade(x,z,h*.34,h*.17,.72);
    }
  }
  for(let i=0;i<820;i++){
    const x=r(-42,42),z=r(-34,30);
    if(x>farbank(z)-.2&&x<shore(z)+.4)continue;
    if(z> -8&&z<27&&x> -14&&x<14) continue;
    let h=r(1.24,5.8);
    const d=Math.hypot(x,z-15);
    if(x<1.7&&x>-14&&z<-5)h*=.54;
    tree(x,z,h,rnd()<.23,.11+smooth(16,43,d)*.53,r(-.8,.8));
  }
  for(let i=0;i<54;i++){
    const z=r(-18,31);
    tree(farbank(z)-r(.03,2.5),z,r(1.46,4.9),rnd()<.38,r(.19,.49),r(.63,1.3));
  }
  for(let i=0;i<61;i++){
    const x=r(-4.5,15),z=r(-10,-6.6);
    if(x<shore(z))continue;
    tree(x,z,r(2,6.2),rnd()<.29,r(.23,.39));
  }
  for(const [x,z,h,bare] of [[-2.38,1,4.3,1],[.04,-2.8,5.1,0],[1.3,-4.7,4.42,0],
       [11.6,-4.6,10.2,0],[12.3,-1.6,9.2,1],[12.2,3.4,8.3,0],[10.8,5.9,5.7,1],[8.9,10.8,6.6,0],
       [7.7,12.6,7.1,1],[-2.26,6.8,3.95,1],[-8.1,18.6,5.4,0],[5.1,21.8,8.6,0],
       [3.44,24.9,7.9,0],[-4.6,25.9,8,1],[-2.9,27.3,8,0]]){
    if(x>shore(z))tree(x,z,h,bare,.038);
  }
  const pos=[],col=[],ids=[];
  const sleeve=(a,b,r0,r1,tone,capped=true)=>{
    const start=pos.length/3;
    const A=new T.Vector3(...a),B=new T.Vector3(...b),v=B.clone().sub(A).normalize();
    let n=v.clone().cross(new T.Vector3(.001,.001,1)).normalize();
    if(n.y<0)n.negate();
    const m=v.clone().cross(n),N=r0>.07?12:5;
    for(let i=0;i<N;i++){
      let k=i*2*PI/N;
      let j=n.clone().multiplyScalar(cos(k)).addScaledVector(m,sin(k));
      const thick=r(.84,1.2);
      const c=new T.Color(tone).multiplyScalar(r(.47,1.74));
      if(capped&&j.y>.63&&r0>.023&&abs(v.y)<.74){c.set(j.y>.83?0xf4f6f3:0xa0b1b5);j.y*=1.25;}
      const u=A.clone().addScaledVector(j,r0*thick);
      const w=B.clone().addScaledVector(j,r1*thick);
      pos.push(...u.toArray(),...w.toArray());
      col.push(...c.toArray(),...c.toArray());
      const l=start+i*2,o=start+((i+1)%N)*2;
      ids.push(l,l+1,o,o,o+1,l+1);
      if(i>=2)ids.push(start,l-2,l,start+1,l+1,l-1);
    }
  };
  function oldPine(x,z,s,dir){
    const y=terrain(x,z)-.27;
    shade(x,z,2.8*s,1.68*s,.92);
    const point=(u,v,w)=>[x+u*s*dir,y+v*s,z+w*s];
    let nodes=[[0,0,0,.41],[-.27,1.02,.14,.289],[-.08,2.47,.09,.25],[.37,3.28,0,.224],
      [.26,4.29,-.14,.185],[.83,5.19,-.31,.16],[1.28,5.69,-.2,.135],[1.16,6.45,-.36,.105],[1.73,7.06,-.26,.074],[2.14,7.92,-.5,.024]];
    function bough(list,hair){
      for(let j=1;j<list.length;j++){
        let [u,v,w,d]=list[j-1],[U,V,W,D]=list[j];
        const steps=hair?5:3;
        let old=point(u,v,w);
        for(let k=1;k<=steps;k++){
          const f=k/steps,thick=mix(d,D,f);
          const next=point(mix(u,U,f)+r(-.16,.16)*thick,mix(v,V,f),mix(w,W,f)+r(-.16,.16)*thick);
          sleeve(old,next,mix(d,D,f-1/steps)*s*1.08,thick*s,0x202b2d);
          if(hair)for(let i=0;i<5;i++){
            let offset=r(-.68,.71);
            sleeve([old[0]+offset*s*d,old[1],old[2]+s*d*.84],[next[0]+offset*s*D,next[1],next[2]+s*D*.9],
              .035*d*s,.008*d*s,0x3e4947,false);
          }
          old=next;
        }
      }
    }
    bough(nodes,true);
    for(const [index,du,dv,dw,size] of [[2,-1.8,.65,.51,1.1],[3,-2.13,1.14,-.58,1.4],[4,2.91,.44,-.14,1.29],[4,.5,1,1.71,1.41],
      [5,-1.56,.59,-.17,1.57],[6,2.19,.63,.45,1.19],[7,-1.69,.25,-.41,1.16],[7,.37,.62,1.48,1.26],[8,1.65,.32,.12,.93],[9,-.14,.15,0,1.42]]){
      const [a,b,c,w]=nodes[index];
      let fork=[a+du*.36,b+dv*.32-.18,c+dw*.34,w*.48];
      const end=[a+du,b+dv,c+dw,.026];
      bough([nodes[index],fork,[a+du*.76,b+dv*.56-.22,c+dw*.68,w*.25],end]);
      for(let j=0;j<6;j++){
        let f=.28+.72*rnd(),k=r(.75,1.67)*size;
        const P=[mix(a,a+du,f)+r(-.5,.5),mix(b,b+dv,f)+r(.08,.58),c+dw*f+r(-.6,.6),.013];
        bough([fork,[(fork[0]+P[0])/2,P[1]-.36,(fork[2]+P[2])/2,.03],P]);
        dab(clusters[floor(rnd()*4)],...point(P[0],P[1]+.09,P[2]),s*k*1.4,s*k*.69,r(-.8,.8),r(-.27,.21));
      }
    }
  }
  oldPine(5.34,15.25,1.16,-1);
  oldPine(10.96,1.28,1.21,-1);
  oldPine(-1.68,.16,.57,-1);
  oldPine(-3.27,25.9,1.06,1);

  // 近景几枝红梅，用不同方向的细枝和疏落的小笔点出花萼。
  const petal=surface(128,128);
  for(let j=0;j<5;j++){
    const a=j*PI*.4;
    spot(petal,64+28*cos(a),64+28*sin(a),r(21,30),r(20,30),j%2?'#9d2f21':'#bc402d',a);
  }
  spot(petal,64,64,13,12,'#762e24');
  for(let j=0;j<8;j++)spot(petal,r(43,81),r(44,80),3,3,'#f7be74');
  const bloom=map(petal);
  function plum(start,theta,phi,len,w,depth){
    let p=start;
    for(let i=0;i<5;i++){
      theta+=r(-.36,.33);phi+=r(-.16,.15);
      let q=[p[0]+cos(theta)*len*.22,p[1]+sin(theta)*len*.22,p[2]+phi*len*.24];
      sleeve(p,q,w,w*.8,depth>1?0x272829:0x4a312d);
      if(depth>0&&i>0&&(i%2===0||rnd()<.25)){
        plum(q,theta+(i===4?1:-1)*r(.44,1.17),phi+r(-.49,.48),len*r(.37,.76),w*.62,depth-1);
      }
      if(depth<=1&&rnd()<.47){
        const k=r(.041,.11);
        dab(bloom,...q,k,k,r(-.72,.5),r(-1,1));
      }
      p=q;w*=.81;
    }
  }
  const root=[-4.04,.24,18.31];
  plum(root,1.26,-.22,1.65,.124,4);
  plum(root,.84,-.14,1.87,.096,3);
  plum(root,1.57,.03,2.06,.12,4);
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.setIndex(ids);
  const bark=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  bark.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,shared);
    shader.vertexShader='varying vec3 bark;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nbark=position;');
    shader.fragmentShader='varying vec3 bark;\n'+common+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 stripe=vec2(bark.x+.42*bark.z,bark.y);
      float swirls=fb(stripe*vec2(14.,4.));
      float grain=fb(stripe*vec2(72.,14.)+vec2(swirls*3.,0.));
      float rough=n(stripe*107.);
      diffuseColor.rgb+=smoothstep(.52,.79,grain+.25*(rough-.5))*.065;
      diffuseColor.rgb*=1.+(.8*(swirls-.5)+.62*(rough-.5))*(1.-smoothstep(.04,.8,diffuseColor.g));
    `);
  };
  scene.add(new T.Mesh(g,bark));
  for(const [tex,stamps] of groups){
    const vertices=[],uv=[],index=[],colors=[];
    stamps.forEach(({x,y,z,w,h,rotation,slant,gray},i)=>{
      for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
        const dx=(u-.5)*w,dy=(v-.5)*h;
        const X=cos(slant)*dx-sin(slant)*dy;
        vertices.push(x+X*cos(rotation),y+sin(slant)*dx+cos(slant)*dy,z+X*sin(rotation));
        uv.push(u,v);colors.push(gray,gray,gray);
      }
      const a=i*4;index.push(a,a+1,a+2,a,a+2,a+3);
    });
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    g.setIndex(index);
    const mat=new T.MeshBasicMaterial({map:tex,side:T.DoubleSide,alphaTest:.27,alphaToCoverage:true,vertexColors:true});
    mat.onBeforeCompile=program=>{
      program.fragmentShader=program.fragmentShader.replace('#include <color_fragment>','diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.76,.82,.85),vColor.r);');
    };
    scene.add(new T.Mesh(g,mat));
  }
}
