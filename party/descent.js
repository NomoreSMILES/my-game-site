import {journeys} from './closet.js?v=stride1';
import {tiers,art} from './relics.js?v=noodles11';
const clamp=x=>Math.max(0,Math.min(1,x));
const ease=x=>(x=clamp(x),x*x*(3-2*x));
const durations=[1550,2000,2550,3300,4050,4950];
const effects=new WeakMap();
export function revealTime(points){return durations[tiers.findIndex(t=>t[0]===points)]||0}
export function stopDrop(scene){effects.get(scene)?.remove();effects.delete(scene);journeys.delete(scene)}
export function drop(scene,{points,answer},total,elapsed=0,onCount=()=>{}){
  stopDrop(scene);
  const k=tiers.findIndex(r=>r[0]===points),ms=durations[k];
  if(!ms||elapsed>=ms){onCount(total);return}
  const [,name,hue,palette]=tiers[k],colors=palette.split(' ');
  const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const layer=document.createElement('canvas'),g=layer.getContext('2d');
  layer.width=1280;layer.height=720;
  layer.style.cssText='position:absolute;inset:0;width:100%;height:100%;margin:0;pointer-events:none;z-index:2;image-rendering:auto';
  layer.setAttribute('aria-hidden','true');
  scene.parentElement.append(layer);effects.set(scene,layer);
  const start=performance.now()-Math.max(0,elapsed);
  const hash=i=>{const v=Math.sin(i*87.51+4)*23867;return v-Math.floor(v)};
  function glow(x,y,r,color){
    const light=g.createRadialGradient(x,y,0,x,y,r);
    light.addColorStop(0,color);light.addColorStop(1,'transparent');
    g.fillStyle=light;g.fillRect(x-r,y-r,r*2,r*2);
  }
  function poly(c,...v){
    g.fillStyle=c;g.beginPath();g.moveTo(v[0],v[1]);
    for(let j=2;j<v.length;j+=2)g.lineTo(v[j],v[j+1]);
    g.closePath();g.fill();
  }
  function label(txt,y,size,color,max=921){
    g.textAlign='center';g.font='900 '+size+'px "Barlow Condensed",system-ui,sans-serif';
    g.fillStyle='#090419';g.fillText(txt,761,y+5,max);
    g.fillStyle=color;g.fillText(txt,761,y,max);
  }
  const words=(answer||'No answer').split(/\s+/);
  const lines=[''];
  for(let w of words){
    while(w.length>31){if(lines.at(-1))lines.push('');lines[lines.length-1]=w.slice(0,31);lines.push('');w=w.slice(31)}
    if(lines.at(-1).length+w.length>31)lines.push('');
    lines[lines.length-1]=(lines.at(-1)+' '+w).trim();
  }
  let last=-100;
  function frame(t){
    if(!layer.isConnected)return;
    const u=clamp((t-start)/ms);
    if(u>=1){onCount(total);stopDrop(scene);return}
    requestAnimationFrame(frame);
    if(t-last<25)return;last=t;
    const run=still?1:ease((u-.055)/.56),land=still?1:ease((u-.49)/.13);
    const fade=still?1:ease(u/.08)*(1-ease((u-.88)/.12));
    const steps=total-points+points*run;
    journeys.set(scene,{steps,points,run});
    onCount(Math.round(steps));layer.style.opacity=fade;
    g.clearRect(0,0,1280,720);
    const tint=g.createLinearGradient(0,0,0,390);
    tint.addColorStop(0,'#0b0524ff');tint.addColorStop(.76,'#10082aee');tint.addColorStop(1,'#10082a00');
    g.fillStyle=tint;g.fillRect(0,0,1280,390);
    if(k>0&&!still){
      const speed=4*run*(1-run);
      for(let i=0;i<20+k*14;i++){
        const s=hash(i+90),x=(hash(i)*1560+12480-points*run*(7+s*26)-u*110)%1560-140;
        const y=329+hash(i+50)*290;
        if(x>490&&x<1020&&y<573)continue;
        g.fillStyle=i%3?hue:'#fff4cc';g.globalAlpha=(.22+.65*s)*speed;
        g.fillRect(x,y,3+s*speed*92,2+s*4);
      }
      g.globalAlpha=1;
    }
    const burst=still?0:clamp((u-.5)/.34);
    g.save();g.translate(151,164);
    if(k>=3&&burst>0){
      g.globalAlpha=Math.sin(Math.PI*burst)*.55;
      for(let j=0;j<12+k*3;j++){
        g.rotate(Math.PI*2/(12+k*3));
        const radius=(165+hash(j)*350)*Math.sqrt(burst);
        poly(hue,0,0,-12,radius,12,radius);
      }
      g.globalAlpha=1;
    }
    glow(0,0,160+land*155,hue+'98');
    const size=still?1:.25+.75*land+.17*Math.sin(Math.PI*land);
    g.scale(size,size);
    if(!still)g.rotate(k===0?Math.sin(34*u)*.15*(1-u):k===2?Math.sin(run*6.28)*.45:k===3?run*Math.PI*2:0);
    art[k].forEach((row,y)=>[...row].forEach((n,x)=>{
      if(n!=='.'){g.fillStyle='#'+colors[Number(n)-1];g.fillRect((x-8.5)*12,(y-8)*12,12.2,12.2)}
    }));
    g.restore();
    g.fillStyle=hue;g.fillRect(290,299,926*run,4);
    if(land>.45&&points===100){
      const [first,second]=name.toUpperCase().split(', ');
      label(first+',',55,51,hue);
      label(second,111,59,hue);
    }else label(land>.45?name.toUpperCase():k?'INTO THE CLOSET':'DOOR CLOSED',96,74,hue);
    lines.forEach((v,i)=>label(v,lines.length===1?183:171-(lines.length-1)*19+38*i,lines.length===1?54:37,'#fff7ee'));
    label('+'+Math.round(points*run)+' STEPS',276,49,hue);
  }
  requestAnimationFrame(frame);
}
