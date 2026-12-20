import {mountScene,journeys} from '../closet.js?v=stride1';

export const lengthMs=12900;
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=x=>clamp(x)**2*(3-2*clamp(x));
const ramp=(t,a,b)=>smooth((t-a)/(b-a));
const art=new Image();
export function preload(){if(!art.src)art.src='closet.png';}
let audio;
export async function enableMusic(){
  audio??=new AudioContext();
  await audio.resume();
}
export function soundButton(parent){
  if(audio?.state==='running')return;
  const b=document.createElement('button');
  b.textContent='Enable finale sound';
  b.style.cssText='display:block;margin:6px auto;font-size:14px;padding:6px 14px;';
  b.onclick=async()=>{try{await enableMusic();b.remove()}catch{b.textContent='Audio unavailable'}};
  parent.append(b);
}
// Original synth score, scheduled from the shared room clock. No audio downloads.
function score(elapsed){
  if(audio?.state!=='running')return ()=>{};
  const a=audio,base=a.currentTime-elapsed,bus=a.createGain();
  bus.gain.value=.34;bus.connect(a.destination);
  const echo=a.createDelay(),feedback=a.createGain();
  echo.delayTime.value=.275;feedback.gain.value=.24;
  echo.connect(feedback);feedback.connect(echo);feedback.connect(bus);
  function tone(at,f,d,v,type='sine',end=f,rise=.02){
    const start=base+at;
    if(start<a.currentTime-.05)return;
    const osc=a.createOscillator(),g=a.createGain();
    osc.type=type;osc.frequency.setValueAtTime(f,start);
    osc.frequency.exponentialRampToValueAtTime(end,start+d);
    g.gain.setValueAtTime(.0001,start);g.gain.exponentialRampToValueAtTime(v,start+rise);
    g.gain.exponentialRampToValueAtTime(.0001,start+d);
    osc.connect(g);g.connect(bus);g.connect(echo);osc.start(start);osc.stop(start+d);
  }
  for(const at of [.1,1.6,2.01,3.5,5.25,6,6.75,7.5,7.88,8.25,8.63,9.18]){
    tone(at,147,.88,.6,'sine',34);
    tone(at,730,.09,.09,'triangle',60,.005);
  }
  for(const [at,notes] of [[.1,[73,110,146]],[2.15,[58,87,116]],[3.5,[73,110,174]],[5,[87,130,220]],[6.5,[98,147,233]],[8,[110,165,277]],[9.18,[73,110,147,220,293,349,440]]]){
    notes.forEach((f,j)=>tone(at+j*.026,f,at>9?4.2:2.8,.17,'triangle',f*1.006,.22));
  }
  [293.66,440,587.33,698.46,659.25,440,523.25,659.25,587.33,880,1174.66,1396.91,1318.51,880,1046.5,1318.51].forEach((f,i)=>tone(5+i*.235,f,1,.14,'sine'));
  for(let i=0;i<7;i++)tone(9.18+i*.105,[293.66,440,587.33,698.46,880,1174.66,1760][i],2.85,.19);
  for(const at of [3.35,8.98]){
    const src=a.createBufferSource(),f=a.createBiquadFilter(),g=a.createGain();
    src.buffer=a.createBuffer(1,a.sampleRate*2,a.sampleRate);
    const v=src.buffer.getChannelData(0);
    for(let i=0;i<v.length;i++)v[i]=Math.random()*2-1;
    const s=base+at-1.2;if(s<a.currentTime)continue;
    f.type='bandpass';f.frequency.setValueAtTime(140,s);f.frequency.exponentialRampToValueAtTime(4400,s+1.25);
    g.gain.setValueAtTime(.001,s);g.gain.exponentialRampToValueAtTime(.28,s+1.25);g.gain.exponentialRampToValueAtTime(.001,s+2);
    src.connect(f);f.connect(g);g.connect(bus);src.start(s);
  }
  return ()=>{bus.gain.setTargetAtTime(0,a.currentTime,.04);setTimeout(()=>{feedback.disconnect();bus.disconnect()},230)};
}

// Hand-lettered 5 x 7 title with stepped bevels and a stained-glass highlight.
const glyph={
 F:[31,16,16,30,16,16,16],R:[30,17,17,30,20,18,17],I:[31,4,4,4,4,4,31],
 E:[31,16,16,30,16,16,31],N:[17,25,25,21,19,19,17],D:[30,17,17,17,17,17,30],
 L:[16,16,16,16,16,16,31],O:[14,17,17,17,17,17,14],A:[14,17,17,31,17,17,17],
 J:[7,2,2,2,2,18,12],P:[30,17,17,30,16,16,16],Y:[17,17,10,4,4,4,4],
 T:[31,4,4,4,4,4,4],H:[17,17,17,31,17,17,17],C:[15,16,16,16,16,16,15],
 S:[15,16,16,14,1,1,30]
};
function title(g,word,x,y,scale,stagger=1,gap=1,cold=false){
  g.save();g.translate(x,y);g.scale(scale,scale);
  const w=(5+gap)*word.length-gap;
  const palette=cold?['#fff','#ffe9b6','#ffd086','#ffac59']:['#fffdf2','#ffe8c3','#ffc0ad','#ff8ca2'];
  for(let i=0;i<word.length;i++){
    const rows=glyph[word[i]],p=clamp(stagger*1.65-.65*i/(word.length-1));
    if(!rows||!p)continue;
    g.save();g.globalAlpha*=p;g.translate(i*(5+gap)-w/2,-3.5-(1-p)**3*9);
    for(const [dy,pad,color] of [[.56,.26,'#13092c'],[.4,.09,'#8b2358'],[.18,.03,'#ed476f'],[0,0,null]]){
      rows.forEach((row,j)=>{
        g.fillStyle=color||palette[Math.floor(j/2)];
        for(let k=0;k<5;k++)if(row&(16>>k))g.fillRect(k-pad,j+dy-pad,1.025+2*pad,1.025+2*pad);
      });
    }
    g.restore();
  }
  g.restore();
}
function glow(g,x,y,r,color){
  const grad=g.createRadialGradient(x,y,0,x,y,r);
  grad.addColorStop(0,color);grad.addColorStop(1,'transparent');
  g.fillStyle=grad;g.fillRect(x-r,y-r,2*r,2*r);
}
const frac=x=>x-Math.floor(x);
const rand=i=>frac(Math.sin(i*127.13+41)*43758.5);
function embers(g,t,w,h,speed){
  for(let i=0;i<125;i++){
    const s=1+rand(i+3)*4;
    const x=frac(rand(i)-t*.02-speed*s*.18)*w;
    const y=frac(rand(i+209)-t*s*.019)*h;
    g.fillStyle=i%4?'#ffbe79':'#ffeac2';
    g.globalAlpha=.25+.6*Math.abs(Math.sin(i+t*2));
    g.fillRect(x,y,s+speed*s*4,s);
  }
  g.globalAlpha=1;
}
// Hinged door assembled from perspective-correct slats, with a violet rim and brass hardware.
function door(g,p){
  const a=p*1.92;
  const project=(u,v)=>{
    const k=1/(1-.34*u*Math.sin(a));
    return [(-146+292*u*Math.cos(a))*k,v*k];
  };
  const panel=(x,y,w,h,color)=>{
    g.fillStyle=color;g.beginPath();
    for(const [u,v] of [[x,y],[x+w,y],[x+w,y+h],[x,y+h]])g.lineTo(...project(u,v));
    g.closePath();g.fill();
  };
  panel(0,-289,1,578,'#1a1033');panel(.014,-283,.97,564,'#5b3769');
  panel(.032,-277,.93,554,'#302144');
  for(const y of [-247,18]){
    panel(.105,y,.79,225,'#98648a');panel(.114,y+4,.78,225,'#170f31');
    panel(.14,y+12,.725,201,'#412956');
    for(let j=0;j<5;j++)panel(.17+j*.145,y+14,.008,197,'#281835');
  }
  panel(.974,-284,.02,565,'#ffbc99');
  const [x,y]=project(.85,0);
  for(const [r,c] of [[18,'#170a23'],[14,'#bf6f47'],[10,'#ffcc72'],[4,'#fffbe8']]){
    g.fillStyle=c;g.beginPath();g.arc(x+(18-r)*.36,y-(18-r)*.41,r,0,7);g.fill();
  }
}
function portal(g,w,h,t){
  const opening=ramp(t,3.38,5.14),z=Math.min(1,w/415)*(1+opening*5.4);
  g.save();g.translate(w/2,h/2+20);g.scale(z,z);
  const gap=3+opening*12;
  g.fillStyle='#0b071c';g.beginPath();g.rect(-3000,-2000,6000,4000);g.rect(-146,-289,292,578);g.fill('evenodd');
  glow(g,0,0,535,'#852fb775');
  g.strokeStyle='#623e78';g.lineWidth=18;g.strokeRect(-159,-302,318,604);
  g.strokeStyle='#ffb08f';g.lineWidth=gap;g.strokeRect(-146,-289,292,578);
  door(g,opening);
  glow(g,146,0,140+opening*100,'#ff963e99');
  g.restore();
}
export function poster(canvas){
  canvas.width=960;canvas.height=540;canvas.style.cssText='width:100%;border-radius:16px;height:auto';
  const g=canvas.getContext('2d');g.scale(.6,.6);g.fillStyle='#ffc884';g.fillRect(0,0,1600,900);
  portal(g,1600,900,2.5);embers(g,0,1600,900,0);
}

function burst(g,w,h,t){
  const p=clamp((t-9.15)/1.6);
  if(!p||p===1)return;
  g.save();g.translate(w/2,h*.26);
  for(let i=0;i<165;i++){
    const angle=rand(i)*Math.PI*2,d=(1-(1-p)**3)*(80+rand(i+901)*w*.6);
    g.fillStyle=i%3?'#ffc75c':'#ffdffd';g.globalAlpha=(1-p)*.95;
    const s=2+rand(i+330)*7;
    g.fillRect(d*Math.cos(angle),d*Math.sin(angle)*.65+210*p*p,s,s);
  }
  g.restore();
}
function paint(g,w,h,t,scene,reduced){
  const rect=(color,alpha=1)=>{
    g.globalAlpha=clamp(alpha);g.fillStyle=color;g.fillRect(0,0,w,h);g.globalAlpha=1;
  };
  rect('#090617');
  const run=ramp(t,4.9,9.12);
  if(t>=1.45){
    const crop=832*(.52+.48*ramp(t,3.5,6)+.0-.23*Math.sin(run*Math.PI));
    const ch=Math.min(crop,1672*h/w),cw=ch*w/h;
    const cx=Math.max(cw/2,Math.min(1672-cw/2,760+run*224));
    const cy=510;
    glow(g,w/2,h*.47,w*.63,'#602c83');
    if(scene)g.drawImage(scene,cx-cw/2,cy-ch/2,cw,ch,0,0,w,h);
    if(t<4.95&&!reduced)portal(g,w,h,t);
    rect('#0c061c',1-ramp(t,1.45,2.28));
    if(!reduced){
      if(t<4.95)rect('#ffdbad',.54*ramp(t,4.26,4.58)*(1-ramp(t,4.58,4.94)));
      embers(g,t,w,h,run);
      // Crystals sweep past the lens as the camera tracks horizontally.
      for(let i=0;i<12;i++){
        const x=w*(1.35+i*.21-run*4.02),size=(70+rand(i)*195);
        if(x < -size||x>w+size)continue;
        g.save();g.translate(x,h);g.rotate(rand(i+1)*.66-.33);
        for(const [left,right,col] of [[-.27,.26,'#190d31'],[-.27,-.03,'#412253'],[-.27,-.21,'#9c4594']]){
          g.beginPath();g.moveTo(left*size,0);g.lineTo(0,-size);g.lineTo(right*size,0);
          g.fillStyle=col;g.fill();
        }
        g.restore();
      }
    }
  }
  if(t<2.12){
    const a=ramp(t,0,.32)*(1-ramp(t,1.28,1.96));
    g.globalAlpha=a;glow(g,w/2,h/2,w*.56,'#473073');
    const s=Math.min(w/104,h/17)*(reduced?1:.96+.05*t);
    title(g,'FINAL JEOPARDY',w/2,h*.5,s,reduced?1:ramp(t,0,.55),1,true);
    g.fillStyle='#ffbe75';
    for(const dir of [-1,1])g.fillRect(w/2-w*.32*a,h*.5+dir*s*6,w*.64*a,2);
    g.globalAlpha=1;
  }
  const matte=g.createLinearGradient(0,0,0,h);
  matte.addColorStop(0,'#08041afc');matte.addColorStop(.34,'#120920b8');matte.addColorStop(.58,'#11062200');matte.addColorStop(.9,'#0d061830');matte.addColorStop(1,'#05021aea');
  g.globalAlpha=ramp(t,8.35,9.16);g.fillStyle=matte;g.fillRect(0,0,w,h);g.globalAlpha=1;
  if(t>=8.95){
    const k=reduced?1:ramp(t,8.95,9.43);
    const s=Math.min(w/79,19)*(1+(.5*(1-k)));
    glow(g,w/2,h*.244,w*.43,'#fa806538');
    if(!reduced)burst(g,w,h,t);
    title(g,'FRIENDILLION',w/2,h*.242,s,k);
    g.globalAlpha=ramp(t,9.57,10.15);
    title(g,'THE CLOSET',w/2,h*.242+s*6.8,s*.35,1,4,true);
    g.globalAlpha=1;
    const teamText='ONE PHONE PER TEAM';
    g.font='bold '+Math.min(28,w/24)+'px monospace';g.textAlign='center';
    g.globalAlpha=ramp(t,10.8,11.47);g.fillStyle='#fff2d2';g.shadowColor='black';g.shadowBlur=8;
    g.fillText(teamText,w/2,h*.923);g.shadowBlur=0;g.globalAlpha=1;
  }
  rect('#070413',ramp(t,12.18,12.87));
}

export function premiere({at,now,skip,finish,music=false}){
  const layer=document.createElement('section');
  layer.setAttribute('aria-label','Final Jeopardy opening');
  layer.style.cssText='position:fixed;inset:0;z-index:2147483600;background:#090617;overflow:hidden;display:grid;place-items:center';
  const canvas=document.createElement('canvas'),scene=document.createElement('canvas');
  canvas.style.cssText='width:100%;height:100%;position:absolute;inset:0;max-height:none;max-width:none';
  scene.hidden=true;scene.style.display='none';
  layer.append(canvas,scene);
  if(skip){
    const b=document.createElement('button');b.textContent='Skip intro';
    b.style.cssText='position:absolute;bottom:12px;right:12px;background:#120c28cc;color:white;border:1px solid #ffffff55;padding:8px 14px;font-size:14px';
    b.onclick=async()=>{b.disabled=true;try{await skip()}catch{b.disabled=false}};
    layer.append(b);
  }
  const app=document.getElementById('app');
  if(app)app.inert=true;
  document.body.append(layer);
  const g=canvas.getContext('2d'),reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const trip={steps:0,points:140,run:0,opening:true};
  if(!reduced){journeys.set(scene,trip);mountScene(scene,()=>0);}
  let frame,stopMusic,done=false,last=-100;
  function cancel(){
    if(done)return;
    done=true;cancelAnimationFrame(frame);stopMusic?.();journeys.delete(scene);layer.remove();
    if(app)app.inert=false;
  }
  function draw(time){
    if(done)return;
    const elapsed=now()-at;
    if(elapsed>=lengthMs){cancel();finish?.();return;}
    frame=requestAnimationFrame(draw);
    if(time-last<30)return;
    last=time;
    const t=Math.max(0,elapsed/1000);
    if(music&&!stopMusic&&audio?.state==='running')stopMusic=score(elapsed/1000);
    const ratio=layer.clientWidth/Math.max(1,layer.clientHeight);
    const w=Math.round(Math.max(320,Math.min(1600,900*ratio)));
    if(w!==canvas.width||canvas.height!==900){canvas.width=w;canvas.height=900;}
    const u=clamp((t-4.9)/4.22);
    const p=u<.1?u*u/.18:u>.9?1-(1-u)**2/.18:(u-.05)/.9;
    trip.run=p;trip.steps=trip.points*p;
    paint(g,w,900,t,reduced?(art.naturalWidth?art:null):scene,reduced);
  }
  preload();frame=requestAnimationFrame(draw);
  return cancel;
}
