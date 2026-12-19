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
    // Sample both sides of the legs to fill the small areas exposed by a stride.
    const backdrop=new Uint32Array(pixels.length);
    function mix(a,b,k){
      return (255<<24) | [0,8,16].reduce((rgb,bits)=>{
        const p=(a>>>bits)&255,q=(b>>>bits)&255;
        return rgb|(Math.round(p+(q-p)*k)<<bits);
      },0);
    }
    // Outlines follow the trousers and shoes in the source, including dark edges.
    const legs=[
      [[650,710,740],[665,709,740],[673,709,740],[675,707,740],[689,707,738],[693,702,738],[701,699,736],[709,697,732],[717,693,728],[723,690,726],[729,690,726],[731,690,731],[735,687,735],[745,687,738],[753,687,738]],
      [[650,738,763],[665,738,765],[681,738,769],[687,738,771],[689,740,775],[697,742,776],[705,745,776],[713,745,778],[723,747,783],[729,747,783],[731,748,793],[737,748,799],[741,748,800],[753,748,800]]
    ];
    const span=(rows,y)=>{
      for(let i=1;i<rows.length;i++){
        const a=rows[i-1],b=rows[i];
        if(y>b[0])continue;
        return [1,2].map(j=>Math.round(a[j]+(b[j]-a[j])*(y-a[0])/(b[0]-a[0])));
      }
    };
    const parts=legs.map(rows=>Array.from({length:104},(_,i)=>span(rows,650+i)));
    const layer=(w,h)=>{
      const c=document.createElement('canvas');c.width=w;c.height=h;return c.getContext('2d');
    };
    const bg=layer(1672,941),actor=layer(W,H);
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
        world[y*1672+x]=mix(world[y*1672+x],sample,u);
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
      const trouser=y>=650&&y<=753&&parts.some(rows=>x>=rows[y-650][0]&&x<=rows[y-650][1]);
      if(solid||flame||trouser)cut[idx]=color;
    }
    function drawWorld(){
      const shift=Math.round(distance);
      const camera=Math.round(tracking??follow(shift));
      const dx=shift-camera;
      ctx.drawImage(bg.canvas,0,98,1672,843,-camera,98,1672,843);
      for(let i=0,edge=1672-camera;edge<1672;i++,edge+=720){
        if(edge+720<=0)continue;
        ctx.save();
        ctx.translate(edge+(i%2?0:720),98);
        ctx.scale(i%2?1:-1,1);
        ctx.drawImage(bg.canvas,952,98,720,843,0,0,720,843);
        ctx.restore();
      }
      const light=ctx.createRadialGradient(823+dx,491,3,823+dx,491,157);
      light.addColorStop(0,'#ffb422f0');light.addColorStop(.23,'#f8590ad4');
      light.addColorStop(.55,'#fa481350');light.addColorStop(1,'#ff521000');
      ctx.fillStyle=light;ctx.fillRect(665+dx,333,316,316);
      actor.putImageData(out,0,0);
      ctx.drawImage(actor.canvas,X+dx,Y);
    }
    function leg(index,phase,bob,strength){
      const lift=Math.max(0,Math.sin(phase))*strength;
      const stride=Math.cos(phase)*strength*12;
      // Hip stays attached, knee leads the lifted foot, shoe remains rigid.
      const knee=690-bob*.55-lift*6, ankle=726-lift*12, hip=650-bob;
      const bend=stride*.45+lift*8;
      for(let y=Math.round(hip);y<=Math.round(ankle)+27;y++){
        let sy,shift;
        if(y<knee){
          const t=(y-hip)/(knee-hip); sy=650+t*40;shift=t*bend;
        }else if(y<ankle){
          const t=(y-knee)/(ankle-knee);sy=690+t*36;shift=bend+t*(stride-bend);
        }else{sy=726+y-ankle;shift=stride}
        sy=Math.max(650,Math.min(753,Math.round(sy)));
        const [left,right]=parts[index][sy-650];
        const dx=Math.round(shift+strength*5*Math.min(1,(sy-650)/75));
        for(let x=left;x<=right;x++){
          if(x+dx<X||x+dx>=X+W|| (sy<667 && x<727))continue;
          target[at(x+dx,y)]=cut[at(x,sy)];
        }
      }
    }
    let start=performance.now(),walkEnd=0,duration=0,previous=score(),last=-100;
    const clamp=t=>Math.max(0,Math.min(1,t));
    const follow=d=>d-290*(1-Math.exp(-d/400));
    let tracking=null,distance=previous*4,from=distance;
    function paint(t){
      if(!canvas.isConnected)return;
      requestAnimationFrame(paint);
      if(t-last<32)return;
      last=t;
      const next=score();
      if(next!==previous && next>previous){
        from=distance;
        duration=Math.max(600,Math.min(3000,Math.abs(next*4-distance)*7.5));
        walkEnd=t+duration;
      }
      if(next<previous){walkEnd=0;from=next*4}
      previous=next;
      let walking=t<walkEnd && !reduced.matches;
      const elapsed=duration-(walkEnd-t);
      let strength=walking?Math.min(1,elapsed/130,(walkEnd-t)/150):0;
      distance=from+(next*4-from)*(walking?clamp(elapsed/duration):1);
      const trip=journeys.get(canvas);
      tracking=null;
      if(trip&&!reduced.matches){
        const p=trip.run;
        distance=trip.steps*4;
        // Pull ahead of the tracking camera, then let it catch up gently.
        strength=Math.min(1,p*12,(1-p)*12);
        const origin=distance-trip.points*4*p;
        const a=follow(origin),b=follow(origin+trip.points*4);
        tracking=a+(b-a)*p*p;
        walking=strength>0;
        walkEnd=0;
      }
      const phase=Math.PI-distance*Math.PI/31;
      const breath=reduced.matches?0:(1-Math.cos((t-start)*Math.PI/1600))*1.65;
      const bob=Math.round(strength*4*Math.abs(Math.sin(phase)));
      const rise=Math.round(breath*(1-strength))+bob;
      target.set(distance>0?cut:pixels);
      if(walking && distance>0){
        for(let y=651;y<=753;y++){
          for(const part of parts){
            const [a,b]=part[y-650];
            for(let x=a;x<=b;x++)if(x>=727||y>=667)target[at(x,y)]=backdrop[at(x,y)];
          }
        }
        leg(0,phase,bob,strength);leg(1,phase+Math.PI,bob,strength);
      }
      // Head and hoodie move together. Feather displacement into the torch glow.
      if(rise||walking)for(let y=413;y<=670;y++){
        const up=clamp((y-413)/64)*clamp((671-y)/36);
        for(let x=684;x<=864;x++){
          const edge=clamp((x-684)/8)*clamp((865-x)/13);
          const sway=walking?Math.round(Math.sin(phase)*strength*2*edge*up):0;
          const dy=Math.round(edge*(up*rise+clamp((y-635)/36)*bob));
          if(!dy&&!sway)continue;
          if(y>=650-bob && (x>=727 || y>=667-bob))continue;
          target[at(x,y)]=(distance>0?cut:pixels)[at(x-sway,y+dy)];
        }
      }
      if(distance>0)drawWorld();
      else {if(from>0)ctx.drawImage(source,0,0);ctx.putImageData(out,X,Y);}
    }
    requestAnimationFrame(paint);
  };
  source.onerror=()=>{canvas.replaceWith(document.createTextNode('The closet image could not load. Check party/closet.png.'))};
  source.src='closet.png';
}
