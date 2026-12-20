import {dress} from './keepsakes.js?v=stride1';
export const journeys=new WeakMap();
// Original illustration at native resolution. Animate only the character patch.
export function mountScene(canvas, score) {
  const source = new Image();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const ctx = canvas.getContext('2d');
  canvas.width = 1672;
  canvas.height = 941;
  source.onload = () => {
    ctx.drawImage(source,0,0);
    const X=676, Y=391, W=197, H=372;
    const still=ctx.getImageData(X,Y,W,H);
    const out=ctx.createImageData(W,H);
    const pixels=new Uint32Array(still.data.buffer);
    const target=new Uint32Array(out.data.buffer);
    const at=(x,y)=> (y-Y)*W+x-X;
    // Feather the character cutout into the cave background.

    function mix(a,b,k){
      return (255<<24) | [0,8,16].reduce((rgb,bits)=>{
        const p=(a>>>bits)&255,q=(b>>>bits)&255;
        return rgb|(Math.round(p+(q-p)*k)<<bits);
      },0);
    }
    const span=(rows,y)=>{
      for(let i=1;i<rows.length;i++){
        const a=rows[i-1],b=rows[i];
        if(y>b[0])continue;
        return [1,2].map(j=>Math.round(a[j]+(b[j]-a[j])*(y-a[0])/(b[0]-a[0])));
      }
    };
    const layer=(w,h)=>{
      const c=document.createElement('canvas');c.width=w;c.height=h;return c.getContext('2d');
    };
    const bg=layer(1672,941);
    bg.drawImage(source,0,0);
    // Sample unused cave walls to replace the original pose behind the walker.
    const clean=bg.getImageData(0,0,1672,941),world=new Uint32Array(clean.data.buffer);
    for(let y=285;y<=754;y++){
      const right=y<339?891:y<610?865:y<665?847:802;
      for(let x=684;x<right;x++){
        const u=Math.min(1,(x-684)/6,(right-x)/5,(y-285)/10);
        const sample=y>=748?world[y*1672+1080+x%32]:
          y>=656?world[(y-82)*1672+1070+x-684]:
          y>=490?world[y*1672+1050+x-684]:
          world[(490+Math.floor((y-285)*.39))*1672+1240+x-684];
        const shade=y>=640&&y<678?mix(world[y*1672+1050+x-684],world[(y-82)*1672+1070+x-684],(y-640)/38):sample;
        world[y*1672+x]=mix(world[y*1672+x],shade,u);
      }
    }
    bg.putImageData(clean,0,0);
    const silhouette=[
      [[483,739,747],[486,717,756],[490,712,774],[496,707,775],[502,696,786],[509,692,781],[514,699,788],[522,693,778],[530,692,777],[544,696,775],[551,708,778],[558,712,770],[565,704,766],[573,701,756],[583,695,770],[597,690,769],[612,690,764],[620,691,756],[648,690,755],[652,694,753],[664,696,726],[667,702,723]],
      [[575,755,757],[581,751,773],[584,751,791],[589,751,808],[600,750,806],[608,749,801],[613,748,788],[620,748,763]],
      [[569,802,816],[573,796,825],[591,795,822],[596,799,817]],
      [[510,807,838],[519,805,840],[533,803,835],[541,811,828],[569,804,819],[594,801,813],[613,798,809]]
    ];
    const cut=new Uint32Array(pixels.length);
    for(let y=Y;y<Y+H;y++)for(let x=X;x<X+W;x++){
      const idx=at(x,y),color=pixels[idx];
      const red=color&255,green=color>>>8&255,blue=color>>>16&255;
      const solid=silhouette.some(rows=>{
        if(y<rows[0][0]||y>rows[rows.length-1][0])return false;
        const [a,b]=span(rows,y);
        return x>=a&&x<=b;
      });
      const flame=y<516&&x>788&&x<861&&red>208&&green>60&&blue<green;
      if(solid||flame)cut[idx]=color;
    }
    // Keep the original head, torch and jacket. The near sleeve is redrawn
    // over the jacket so it can swing past the hip in either direction.
    const torso=layer(W,H);
    target.set(cut);
    const color=(x,y)=>pixels[at(x,y)];
    for(let y=580;y<=753;y++){
      for(let x=X;x<X+W;x++){
        if(y>=651){target[at(x,y)]=0;continue;}
        if(y<585||x>=730)continue;
        const left=716-Math.min(9,Math.round((y-585)/4));
        if(x<left)target[at(x,y)]=0;
        else if(y>=591)target[at(x,y)]=x<left+4?0xff1f0912:color(735+(x%10),y);
      }
    }
    torso.putImageData(out,0,0);
    const ink='#12091f';
    function line(c,w,...pts){
      ctx.beginPath();ctx.strokeStyle=c;ctx.lineWidth=w;
      ctx.moveTo(pts[0],pts[1]);
      for(let i=2;i<pts.length;i+=2)ctx.lineTo(pts[i],pts[i+1]);
      ctx.stroke();
    }
    function poly(c,...pts){
      ctx.fillStyle=c;ctx.beginPath();ctx.moveTo(pts[0],pts[1]);
      for(let i=2;i<pts.length;i+=2)ctx.lineTo(pts[i],pts[i+1]);
      ctx.closePath();ctx.fill();
    }
    const clamp=t=>Math.max(0,Math.min(1,t));
    const smooth=t=>t*t*(3-2*t);
    // Contact is tied to distance traveled. A support foot stays in the
    // same place on the carpet while the camera and hips continue forward.
    function gait(phase,run,near,strength){
      const p=(phase+(near ? .5 : 0))%1;
      const contact=run ? .38:.5;
      const stride=run?176:112;
      const span=contact*stride;
      const air=clamp((p-contact)/(1-contact));
      const lift=Math.sin(air*Math.PI);
      const x=p<contact?span/2-p*stride:
        span*(smooth(air)-.5)-Math.sin(2*air*Math.PI)*(run?13:8);
      return {
        x:(near?-26:25)*(1-strength)+x*strength,
        up:lift*(run?39:20)*strength,
        toe:lift*((run ? .78:.35)-air*.7)*strength,
        sweep:x*strength
      };
    }
    function leg(foot,near,hipY,run,strength){
      const hipX=near?725:745;
      const ax=735+foot.x,ay=738-foot.up;
      const vx=ax-hipX,vy=ay-hipY,len=Math.hypot(vx,vy);
      const bend=Math.sqrt(Math.max(0,49*49-len*len*.25))*strength;
      const kx=hipX+vx*.5+bend*vy/len,ky=hipY+vy*.5-bend*vx/len;
      const denim=near?'#172a5d':'#0e193c';
      line(ink,34,hipX,hipY,kx,ky,ax,ay-3);
      line(denim,25,hipX,hipY,kx,ky,ax,ay-3);
      line(near?'#223970':'#1b2752',6,hipX+7,hipY+6,kx+7,ky);
      line('#090d29',4,ax-8,ay-7,kx-9,ky+5);
      line('#080d26',4,ax-11,ay-10,ax+11,ay-10);
      ctx.save();ctx.translate(Math.round(ax),Math.round(ay));ctx.rotate(foot.toe);
      poly(ink,-17,-13,13,-13,18,-6,27,-6,33,0,33,16,-18,16);
      poly(near?'#ffebce':'#cab0ba',-13,-9,10,-9,15,-2,24,-2,28,2,28,10,-13,10);
      poly(near?'#b999aa':'#947c99',-13,-9,-2,-9,-2,6,-13,6);
      line(near?'#fff8db':'#eed5bd',3,10,-5,15,0,23,0);
      line('#8c7993',3,-12,9,27,9);
      ctx.restore();
    }
    function sleeve(sweep,rise,run,weight){
      const sh=599-rise;
      const shoulder=715+(run?8:2)*weight;
      const angle=-.29-sweep*(run ? .024:.021);
      const elbowX=shoulder+Math.sin(angle)*31,elbowY=sh+Math.cos(angle)*31;
      const fore=angle+.43+weight*(run?1.05:.27);
      const x=elbowX+Math.sin(fore)*28,y=elbowY+Math.cos(fore)*28;
      line(ink,35,shoulder,sh,elbowX,elbowY,x,y);
      line('#a00732',27,shoulder,sh,elbowX,elbowY,x,y);
      line('#e20838',22,shoulder-2,sh-1,elbowX-2,elbowY-1,x-2,y-2);
      line('#ff3550',4,shoulder-10,sh-1,elbowX-11,elbowY-3);
      ctx.save();ctx.translate(x,y);ctx.rotate(-fore);
      poly(ink,-16,-13,15,-13,15,9,11,14,-12,14,-16,9);
      poly('#dc7342',-11,-7,11,-7,11,6,7,10,-9,10,-11,6);
      poly('#ffa359',-8,-7,10,-7,10,3,3,3,3,7,-8,7);
      line('#772036',3,-12,-10,12,-10);line('#de0a37',4,-12,-13,12,-13);
      ctx.restore();
    }
    function drawWorld(t,phase,weight,run){
      const shift=Math.round(distance),camera=Math.round(tracking??follow(shift)),dx=shift-camera;
      ctx.drawImage(bg.canvas,0,98,1672,843,-camera,98,1672,843);
      for(let i=Math.max(0,Math.floor((camera-1672)/720)),edge=1672-camera+i*720;edge<1672;i++,edge+=720){
        if(edge+720<=0)continue;
        ctx.save();ctx.translate(edge+(i%2?0:720),98);ctx.scale(i%2?1:-1,1);
        ctx.drawImage(bg.canvas,952,98,720,843,0,0,720,843);ctx.restore();
      }
      dress(ctx,camera);
      const front=gait(phase,run,true,weight),far=gait(phase,run,false,weight);
      const breath=reduced.matches?0:(1-Math.cos((t-start)*Math.PI/1600))*1.65;
      const bounce=(1-Math.cos(4*Math.PI*phase))*.5;
      const rise=Math.round(breath*(1-weight)+weight*(run?bounce*15-2:bounce*6-1));
      const lean=weight*(run ? .15:.035);
      ctx.save();ctx.translate(dx,0);ctx.lineCap='round';ctx.lineJoin='round';
      ctx.fillStyle='#1c0d2f87';ctx.beginPath();ctx.ellipse(739,753,66-bounce*weight*9,7,0,0,Math.PI*2);ctx.fill();
      const light=ctx.createRadialGradient(823+lean*155,491-rise,3,823+lean*155,491-rise,151+breath*3);
      light.addColorStop(0,'#ffb422f0');light.addColorStop(.23,'#f8590ad4');
      light.addColorStop(.55,'#fa481350');light.addColorStop(1,'#ff521000');
      ctx.fillStyle=light;ctx.fillRect(655,303,390,360);
      leg(far,false,648-rise,run,weight);leg(front,true,648-rise,run,weight);
      ctx.save();ctx.translate(735,648-rise);ctx.rotate(lean);
      ctx.drawImage(torso.canvas,X-735,Y-648);ctx.restore();
      sleeve(front.sweep,rise,run,weight);
      if(run){
        for(let i=0;i<7;i++){
          const u=(phase*2+i/7)%1;
          ctx.globalAlpha=weight*(1-u)*.7;ctx.fillStyle=i%2?'#ffaa6c':'#ffda93';
          ctx.fillRect(685-u*98,745-u*(10+(i%3)*14),4+i%3,4);
        }
        ctx.globalAlpha=1;
      }
      ctx.restore();
    }
    let start=performance.now(),walkEnd=0,duration=0,previous=score(),last=-100;
    const follow=d=>d-290*(1-Math.exp(-d/400));
    let tracking=null,distance=previous*4,from=distance,award=0;
    function paint(t){
      if(!canvas.isConnected)return;
      requestAnimationFrame(paint);
      const moving=t<walkEnd||journeys.has(canvas);
      if(t-last<(moving?23:65))return;
      last=t;
      const next=score(),trip=journeys.get(canvas);
      if(next>previous&&!trip){
        from=distance;award=next-previous;
        duration=Math.max(650,Math.min(3000,Math.abs(next*4-distance)*(award>=50?5.3:8.5)));
        walkEnd=t+duration;
      }
      if(next<previous){walkEnd=0;from=next*4}
      previous=next;
      let p=t<walkEnd&&!reduced.matches?smooth(clamp(1-(walkEnd-t)/duration)):1;
      let origin=from;
      distance=from+(next*4-from)*p;
      tracking=null;
      if(trip&&!reduced.matches){
        p=trip.run;
        distance=trip.steps*4;
        award=trip.points;
        origin=distance-award*4*p;
        const a=follow(origin),b=follow(origin+award*4);
        // Keep long runs centered on portrait screens and let the camera settle.
        tracking=a+(b-a)*(p-.24*Math.sin(Math.PI*p));
        walkEnd=0;
      }
      const run=award>=50&&!trip?.opening;
      const weight=award>0?smooth(clamp(Math.min(p,1-p)*10)):0;
      const phase=Math.max(0,distance-origin)/(run?176:112)%1;
      drawWorld(t,phase,weight,run);
    }
    requestAnimationFrame(paint);
  };
  source.onerror=()=>{canvas.replaceWith(document.createTextNode('The closet image could not load. Check party/closet.png.'))};
  source.src='closet.png';
}
