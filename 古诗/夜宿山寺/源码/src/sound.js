// 声音全部现场合成：山顶的风声和摘星时的清响，不加载任何音频文件。
const rate=44100;
let seed=20241215;
function noise(){seed=(seed*16807)%2147483647;return seed/2147483647*2-1;}

function air(){
  const out=new Float32Array(rate*6);
  let low=0,slow=0;
  for(let i=0;i<out.length;i++){
    const t=i/rate;
    slow+=(noise()*0.02-slow)*0.0008;
    low+=(noise()-low)*0.045;
    // 持续的高空气流：没有周期性的浪涌，只有细碎的高频颤动
    const flutter=1+.06*Math.sin(2*Math.PI*t*3.7)+.04*Math.sin(2*Math.PI*t*7.3);
    out[i]=(low*1.4+slow*3)*flutter;
  }
  // 首尾相接处做淡入淡出，循环播放时听不出接缝
  const fade=rate/2;
  for(let i=0;i<fade;i++){
    const k=i/fade;
    out[i]*=k;
    out[out.length-1-i]*=k;
  }
  return out;
}

function chime(frequency){
  const duration=2.6,out=new Float32Array(Math.floor(rate*duration));
  const partials=[[1,1],[2.01,.42],[2.99,.22],[4.2,.11],[5.43,.06]];
  for(let i=0;i<out.length;i++){
    const t=i/rate;
    let v=0;
    for(const [ratio,level] of partials){
      v+=level*Math.sin(2*Math.PI*frequency*ratio*t)*Math.exp(-t*(1.5+ratio*1.2));
    }
    out[i]=v*(1-Math.exp(-t*900))*.5;
  }
  return out;
}

export function createSound(){
  let context,master,wind,windGain,enabled=false,mixTime=0;
  const live=new Set();

  function play(data,volume,loop=false){
    const buffer=context.createBuffer(1,data.length,rate);
    buffer.copyToChannel(data,0);
    const source=context.createBufferSource();
    source.buffer=buffer;
    source.loop=loop;
    const gain=context.createGain();
    gain.gain.value=volume;
    source.connect(gain).connect(master);
    if(!loop){
      live.add(source);
      source.onended=()=>live.delete(source);
    }
    source.start();
    return gain.gain;
  }

  function sync(){
    const audible=enabled&&!document.hidden;
    const now=context.currentTime;
    if(audible)context.resume();
    master.gain.setTargetAtTime(audible?1:0,now,audible?.25:.03);
    if(!audible){
      for(const source of live)source.stop(now+.1);
      live.clear();
    }
  }

  function setEnabled(value){
    enabled=value;
    if(enabled&&!context){
      const Audio=window.AudioContext||window.webkitAudioContext;
      if(!Audio)return;
      context=new Audio();
      master=context.createGain();
      master.gain.value=0;
      master.connect(context.destination);
      windGain=play(air(),.1,true);
      document.addEventListener('visibilitychange',sync);
    }
    if(context)sync();
  }

  // 越往高处风越大；hush 是"不敢高声语"时把风声压低。
  function update(seconds,height,hush){
    if(!enabled||!context||document.hidden)return;
    const now=context.currentTime;
    if(now>=mixTime){
      const level=(.05+.11*height)*(.7+.3*Math.sin(seconds*.53)+.18*Math.sin(seconds*1.31));
      windGain.setTargetAtTime(level*(1-.62*hush),now,.3);
      mixTime=now+.1;
    }
  }

  // 摘下一颗星：五声音阶里往上走的一声音。
  const scale=[783.99,880,987.77,1174.66,1318.51,1567.98,1760,1975.53,2349.32];
  function chimeAt(index){
    if(enabled&&context&&!document.hidden)play(chime(scale[index%scale.length]),.32);
  }

  return {setEnabled,update,chimeAt};
}
