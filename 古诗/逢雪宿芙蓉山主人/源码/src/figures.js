import * as THREE from 'three';

const { sin, cos, PI } = Math;
const ink = 0x151e22, ash = 0x364047, frost = 0xe9ece5, red = 0xb63823;

// 同一个关节上的布褶、毛发和轮廓共用一张网格。
function drawing() {
  const points = [], colors = [], indices = [];
  function vertex(p, color, light = 1) {
    points.push(...p);
    new THREE.Color(color).multiplyScalar(light).toArray(colors, colors.length);
    return points.length / 3 - 1;
  }
  function join(a, b, n) {
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      indices.push(a+i, b+i, a+j, a+j, b+i, b+j);
    }
  }
  // 逐层收放截面。沿脊背塑形时，把截面转到竖直方向。
  function loft(rows, n = 14, pleat = 0, alongSpine = false) {
    for (const [j, [x,y,z,w,d,color]] of rows.entries()) {
      const start = points.length / 3;
      for (let i = 0; i < n; i++) {
        const a = 2*PI*i/n;
        const fold = pleat*(sin(a*9 + y*2) + .6*sin(a*15 - y*4));
        const u = w*cos(a)*(1 + fold), v = d*sin(a)*(1 + fold);
        const shade = .87 - .22*cos(a) + (alongSpine ? .21 : .07)*sin(a) + 3.2*fold;
        vertex([x+u, y+(alongSpine ? v : 0), z+(alongSpine ? 0 : v)], color, shade);
      }
      if (j) join(start-n, start, n);
      if (!j || j === rows.length-1) {
        for (let i = 1; i < n-1; i++) indices.push(start, start+i, start+i+1);
      }
    }
  }
  function stroke(path, color, n = 5) {
    const axis = new THREE.Vector3(1,0,0);
    for (const [i,[x,y,z,r,tone]] of path.entries()) {
      const origin = new THREE.Vector3(x,y,z);
      const f = new THREE.Vector3().fromArray(path[Math.min(i+1,path.length-1)])
        .sub(new THREE.Vector3().fromArray(path[Math.max(i-1,0)])).normalize();
      if (Math.abs(axis.dot(f)) > .98) axis.set(0,1,0);
      const b = new THREE.Vector3().crossVectors(f,axis).normalize();
      axis.crossVectors(b,f).normalize();
      const start = points.length / 3;
      for (let k = 0; k < n; k++) {
        const a = 2*PI*k/n;
        const delta = axis.clone().multiplyScalar(cos(a)).addScaledVector(b,sin(a));
        vertex(origin.clone().addScaledVector(delta,r).toArray(), tone ?? color, .85+.27*delta.y-.17*delta.x);
      }
      if (i) join(start-n, start, n);
    }
  }
  function tip(a,b,c,tone) {
    indices.push(vertex(a,tone), vertex(b,tone,.8), vertex(c,tone,.55));
  }
  function finish(parent, name) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    geometry.setIndex(indices);
    const mesh = new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({
      side: THREE.DoubleSide, vertexColors: true
    }));
    mesh.name = name;
    parent.add(mesh);
    return mesh;
  }
  return { loft, stroke, tip, finish };
}

function travelerBody(parent) {
  const { loft, stroke, tip, finish } = drawing();
  let seed = 617;
  const rand = () => (seed = seed*16807 % 2147483647) / 2147483647;
  loft([
    [0,.305,.073,.257,.252,ink], [0,.342,.068,.258,.253,0x24282b],
    [0,.49,.052,.232,.238,0x30383d], [0,.79,.018,.196,.175,0x283136],
    [0,.956,-.027,.158,.134,ink], [0,1.27,-.084,.212,.149,ash],
    [0,1.39,-.117,.137,.118,ink]
  ],48,.058);
  // 一只手拢在袍中，另一只从蓑衣下伸出。
  for (const s of [-1,1]) {
    stroke([[s*.16,1.29,-.07,.094],[s*.233,1.055,-.017,.088],
      [s*.223,.84,-.042,.109,ink],[s*.18,.76,-.094,.018,ink]],ash,10);
  }
  loft([
    [0,1.28,-.13,.067,.078,ink],[0,1.429,-.145,.096,.093,ink],
    [0,1.451,-.178,.071,.096,0x695044],[0,1.528,-.168,.092,.112,0x956e51],
    [0,1.56,-.164,.1,.119,ink],[0,1.655,-.145,.09,.095,0x232226]
  ]);
  loft([[0,1.426,-.105,.077,.061,ink],[0,1.485,-.118,.101,.076,0x211f20],
    [0,1.568,-.124,.099,.087,ink]],18,.032);
  stroke([[0,1.527,-.269,.012],[0,1.505,-.293,.014],[0,1.493,-.27,.015]],0x946549);
  stroke([[0,1.485,-.27,.019],[0,1.477,-.272,.011],[0,1.459,-.265,.008]],0x382e29);
  for (const s of [-1,1]) {
    stroke([[s*.016,1.527,-.281,.003],[s*.039,1.525,-.272,.004],
      [s*.063,1.532,-.253,.002]],ink);
    stroke([[s*.108,1.588,-.127,.005],[s*.073,1.478,-.23,.005],
      [s*.011,1.412,-.237,.003]],ink);
  }
  // 蓑草分上下两层，尖端参差，颜色随草束由浓转枯。
  const straw = [0x24292a,0x383735,0x48443e,0x2f3231,0x59504a,0x313336];
  for (const upper of [false,true]) {
    const layers = upper ? [
      [0,1.101,-.009,.33,.26,0x292927],[0,1.286,-.062,.291,.223,0x494440],
      [0,1.385,-.084,.207,.172,0x5d564e],[0,1.429,-.111,.128,.127,0x3b3b37]
    ] : [
      [0,.79,.022,.308,.238,ink],[0,1.038,-.004,.289,.225,0x3e3b36],
      [0,1.23,-.05,.234,.186,0x383733]
    ];
    loft(layers,48,.035);
    for (let i = 0; i < 208; i++) {
      const angle = 2*PI*(i+rand())/208;
      const u = cos(angle), v = sin(angle), offset = rand()*.018;
      const [x,y,z,w,d] = layers[0];
      const start = layers[1];
      const end = y - (.037+.09*rand())*(1+.39*v);
      const color = straw[Math.floor(straw.length*rand())];
      stroke([[x+u*start[3],start[1]+rand()*.046,start[2]+v*start[4],.014],
        [x+u*(w+offset),y+.013,z+v*(d+offset),.004+.011*rand()],
        [x+u*(w+offset+.024)+.018*(rand()-.6),end,z+v*(d+offset+.018),.0006]],color,3);
      if (upper && rand() < .6) {
        const f = rand()*.83;
        const px = (.212+f*.086)*u, py = 1.389-.1*f, pz = -.084+f*.021+(.178+.053*f)*v;
        stroke([[px,py,pz,.002],[px+.008*u,py-.008,pz+.009*v,.005+rand()*.011],
          [px+.033*u,py-.036,pz+.026*v,.001]],rand()>.32 ? frost : 0xa9afac,4);
      }
    }
  }
  loft([
    [0,1.345,-.128,.155,.157,0x5a201e],[0,1.398,-.109,.176,.167,red],
    [0,1.419,-.113,.15,.169,0xd04a28],[0,1.456,-.143,.126,.129,0x92291c]
  ],30,.048);
  // 斗笠前低后高，篾条仅从断续的雪边露出。
  const hat = (a,r,offset=0) => [r*cos(a),1.758-.49*r+.164*r*sin(a)+offset,-.15+r*sin(a)];
  const edge = .316;
  for (let i=0; i<72; i++) {
    const a=2*PI*i/72, b=2*PI*(i+1)/72;
    const color = [0x706052,0x928270,0x6d5c4d,0x5f5448][i%4];
    tip(hat(a,0),hat(a,edge),hat(b,edge),color);
    tip(hat(a,0,-.012),hat(b,edge,-.014),hat(a,edge,-.014),0x322c26);
    stroke([[...hat(a,edge,-.006),.011],[...hat(b,edge,-.006),.011]],ink);
    stroke([[...hat(a,.025),.001],[...hat(a,.302),.0025]],0x443b34,3);
    for (const r of [.13,.24,.284]) {
      stroke([[...hat(a,r,.002),.003],[...hat(b,r,.002),.003]],0x514639,3);
    }
    const snow = .198+.046*sin(3*a)+rand()*.078;
    tip(hat(a,snow,.004),hat(a,edge,.009),hat(b,edge,.009),0xe1e5df);
    tip(hat(a,snow,.004),hat(b,edge,.009),hat(b,snow,.004),0xe1e5df);
    if (rand()<.85) {
      stroke([[...hat(a,edge-.008,.01),.005+rand()*.011],[...hat(b,edge-.008,.01),.008]],frost);
    }
  }
  loft([[0,1.739,-.15,.052,.052,ink],[0,1.756,-.15,.044,.044,0x79766d],
    [0,1.77,-.15,.032,.032,frost],[0,1.776,-.15,.01,.01,frost]],16);
  return finish(parent,'蓑衣与斗笠');
}

function travelerRig(traveler) {
  const body = travelerBody(traveler);
  const scarves = [0,1].map(i=>{
    const cloth = drawing();
    const rows = [];
    const length = i ? .41 : .64;
    for (let k=0; k<=18; k++) {
      const f = k/18;
      const y = -.173*f-.046*sin(PI*f*1.38), z=.19*sin(f*2.6)+f*.14+.06*(1-Math.exp(-14*f));
      rows.push([-f*length,y,z,.029+.012*sin(f*PI),.009,i ? 0x9f251b : red]);
    }
    // 横向铺开窄带，局部坐标的竖轴即飘带长边。
    cloth.loft(rows.map(([x,y,z,w,d,color])=>[y,-x,z,w,d,color]),8,.02);
    for(let j=0;j<8;j++) {
      const y=rows[18][1]+(j-4)*.007;
      cloth.stroke([[y,length,rows[18][2],.004],[y-.014,length+.024+.016*sin(j*5),rows[18][2],.001]],red,3);
    }
    const mesh=cloth.finish(body,'巾尾');
    mesh.position.set(-.075,1.421-.026*i,.011);
    return mesh;
  });
  const legs = [-1,1].map(sign=>{
    const leg = drawing();
    leg.loft([[0,-.792,0,.045,.053,ink],[0,-.685,.009,.042,.051,ash],
      [0,-.435,-.027,.069,.066,0x21272c],[0,-.26,0,.079,.07,ink]],12,.03);
    leg.loft([[0,-.85,-.056,.058,.118,ink],[0,-.81,-.062,.063,.124,0x211f20],
      [0,-.765,-.043,.054,.09,0x393533],[0,-.734,0,.05,.047,ink]]);
    const mesh=leg.finish(traveler,'布履');
    mesh.position.set(sign*.098,.85,0);
    return mesh;
  });
  const cane = drawing();
  cane.stroke([[.438,0,.025,.012],[.403,.536,-.041,.018],[.392,.748,-.076,.017],
    [.365,1.051,-.117,.021],[.382,1.258,-.141,.019],[.397,1.313,-.15,.026],
    [.374,1.358,-.161,.017],[.349,1.359,-.154,.008]],0x362d28,8);
  cane.stroke([[.376,1.246,-.135,.011],[.412,1.271,-.14,.004]],0x302522);
  cane.stroke([[.239,.972,-.023,.076],[.298,.971,-.09,.091],[.338,1.005,-.11,.067,ink]],ash,10);
  cane.stroke([[.333,1.008,-.115,.037],[.381,1.009,-.111,.042],[.408,1.018,-.105,.013]],0x71513d,8);
  const staff = cane.finish(traveler,'行杖');
  return (time,distance,stride)=>{
    const step = distance*2*PI/1.22 + 1.07;
    legs.forEach((leg,i)=>{
      const phase=step+i*PI;
      leg.rotation.x=.226*sin(phase)*stride;
      const toe = leg.rotation.x > 0 ? .062 : -.174;
      leg.position.y=.85*cos(leg.rotation.x)+toe*sin(leg.rotation.x)+.061*Math.max(0,cos(phase))*stride;
    });
    body.position.y=.015*cos(2*step);
    body.rotation.y=.057*sin(step);
    body.position.x=.025*cos(step);
    staff.position.z=-.175*sin(step)*stride;
    staff.position.y=.073*Math.max(0,cos(step))*stride;
    scarves.forEach((scarf,i)=>{
      scarf.rotation.set(-.04+.12*cos(time*2.2-i), .07*sin(time*2.6+i),PI/2+.115*sin(time*2.49+i)+i*.24);
    });
  };
}

function dogRig(dog) {
  const coat = 0x20292c, warm = 0x51453f;
  const body = drawing();
  body.loft([
    [0,.338,-.332,.034,.046,ink],[0,.357,-.27,.095,.121,coat],
    [0,.354,-.16,.098,.128,0x273032],[0,.369,-.046,.081,.104,0x242b2d],
    [0,.348,.081,.101,.13,ink],[0,.353,.179,.111,.153,coat],
    [0,.389,.24,.102,.135,ash],[0,.39,.285,.071,.087,ink]
  ],20,0,true);
  body.loft([
    [0,.32,.204,.095,.085,coat],[0,.44,.216,.104,.107,coat],
    [0,.524,.248,.089,.089,0x343a39],[0,.565,.276,.08,.077,ink]
  ],16,.03);
  body.loft([
    [0,.254,.232,.009,.007,ash],[0,.341,.268,.062,.033,0xc3bcaa],
    [0,.439,.306,.064,.026,frost],[0,.525,.32,.048,.013,0xa29888]
  ],18,.04);
  for (const s of [-1,1]) {
    const x = .072*s, dz=.022*s;
    body.stroke([[x,.39,.173,.053],[x,.246,.136,.043],
      [x,.09,.18+dz,.022],[x,.044,.194+dz,.021,warm]],coat,10);
    body.stroke([[x,.376,-.211,.066],[x,.265,-.16,.057],
      [x,.145,-.268+dz,.029],[x,.037,-.249+dz,.021,warm]],coat,10);
    for (const z of [-.24+dz,.2+dz]) {
      body.loft([[x,.003,z+.009,.031,.043,ink],[x,.025,z+.012,.033,.042,0x8e867a],
        [x,.053,z,.02,.025,warm]],10);
    }
    for (let i=0;i<14;i++){
      const z=.236+.04*sin(i*1.86);
      body.tip([s*.064,.47-i*.008,z],[s*.092,.471-i*.008,z],
        [s*(.101+.023*cos(i*3.8)),.415-i*.008,z-.037],coat);
    }
  }
  body.finish(dog,'玄犬白胸');
  const head = new THREE.Group();
  head.position.set(0,.477,.254);
  dog.add(head);
  const face = drawing();
  face.loft([
    [0,.083,-.066,.046,.061,ink],[0,.093,-.019,.093,.086,coat],
    [0,.088,.049,.104,.091,0x303839],[0,.074,.103,.078,.069,ink],
    [0,.058,.134,.052,.038,warm],[0,.052,.195,.04,.027,0x62544a],
    [0,.052,.209,.027,.023,ink]
  ],20,0,true);
  face.loft([[0,.043,.201,.016,.014,ink],[0,.061,.207,.033,.02,0x111819],
    [0,.079,.201,.03,.017,0x202425],[0,.086,.197,.018,.01,0x434444]],12);
  for (const s of [-1,1]) {
    face.loft([[.061*s,.121,.014,.055,.04,ink],[.081*s,.171,.016,.038,.027,coat],
      [.098*s,.23,.013,.014,.012,0x313130],[.1*s,.253,0,.003,.003,ink]],10);
    face.tip([s*.052,.146,.056],[s*.103,.156,.044],[s*.096,.228,.028],0x78534a);
    face.stroke([[.031*s,.093,.124,.004],[.049*s,.093,.118,.012,0x97663e],
      [.071*s,.108,.105,.004]],ink,8);
    face.stroke([[.047*s,.094,.126,.004],[.05*s,.097,.127,.004]],frost);
    face.stroke([[.039*s,.116,.119,.002],[.052*s,.121,.112,.007],
      [.067*s,.124,.092,.002]],0x8a6a4b);
  }
  face.finish(head,'侧耳');
  const jaw = drawing();
  jaw.loft([[0,0,-.026,.05,.031,ink],[0,-.012,.027,.046,.023,0x80766c],
    [0,-.012,.087,.031,.013,0xa39784],[0,-.009,.097,.018,.007,coat]],12,0,true);
  jaw.stroke([[0,0,.015,.018],[0,.002,.075,.012]],0x8f4844);
  const mouth = jaw.finish(head,'犬吠');
  mouth.position.set(0,.027,.099);
  const curl = drawing();
  curl.stroke([[0,0,0,.036],[.024,.062,-.087,.039],[.057,.112,-.11,.044],[.093,.144,-.103,.045],
    [.124,.17,-.082,.041],[.152,.184,-.046,.037],[.168,.184,-.005,.036],
    [.178,.167,.033,.033],[.174,.141,.055,.029],[.165,.115,.064,.025,0x716d60],
    [.145,.094,.042,.008,0xc5c2b1]],coat,10);
  const tail=curl.finish(dog,'卷尾');
  tail.position.set(0,.403,-.257);
  let attention=0, prevTime=0;
  return (time,barking)=>{
    const dt = Math.max(0,time-prevTime);
    attention += ((barking ? 1 : 0)-attention)*(1-Math.exp(-12*dt));
    prevTime=time;
    const call = attention*Math.pow(.5+.5*sin(time*14),3);
    mouth.rotation.x=.51*call;
    head.rotation.x=-.07-.184*attention-.16*call+.025*cos(time*3);
    head.rotation.y=.179*sin(.9*time)*(1-attention);
    head.rotation.z=.045*sin(time*1.67);
    tail.rotation.z=.148*sin(3*time)+attention*(.31+.55*sin(14*time));
  };
}

export function makeFigures(scene) {
  const traveler = new THREE.Group(), dog = new THREE.Group();
  traveler.name='风雪夜归人';
  dog.name='柴门犬';
  scene.add(traveler,dog);
  const walk = travelerRig(traveler), listen = dogRig(dog);
  function update(seconds,walkDistance,barking,stride=1) {
    walk(seconds,walkDistance,stride);
    listen(seconds,barking);
  }
  update(0,0,false);
  return { traveler, dog, update };
}
