import qrcode from './qr-code.js';

let previous='', graphic='';
export function joinGraphic(link){
  if(previous===link)return graphic;
  const qr=qrcode(0,'M');
  qr.addData(link,'Byte');
  qr.make();
  const n=qr.getModuleCount(),size=n+8;
  let blocks='';
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    if(qr.isDark(y,x))blocks+='M'+(x+4)+' '+(y+4)+'h1v1h-1z';
  }
  graphic=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges" role="img" aria-label="Scan to open the player link" style="display:block;width:100%;height:auto"><rect width="100%" height="100%" fill="white"/><path fill="black" d="${blocks}"/></svg>`;
  previous=link;
  return graphic;
}

export function joinCard(link,room,tv){
  const card=document.createElement('section');
  card.style.cssText='text-align:center;display:grid;justify-items:center;gap:.65rem;padding:1rem;background:#1a1a27;border:1px solid #38374b;border-radius:18px;margin:1rem auto';
  const heading=document.createElement('h2'),code=document.createElement('strong'),a=document.createElement('a'),hint=document.createElement('div');
  heading.textContent='Scan to join';
  heading.style.cssText='margin:0;font-size:clamp(1.75rem,4vh,3.5rem)';
  a.href=link;a.target='_blank';a.rel='noopener';
  a.style.width=tv?'min(53vh,78vw)':'min(240px,60vw)';
  a.innerHTML=joinGraphic(link);
  code.textContent=room;
  code.style.cssText='color:var(--accent);letter-spacing:.12em;font:800 '+(tv?'clamp(1.7rem,6vh,5rem)':'1.8rem')+' var(--heading)';
  const home=new URL(link);
  hint.textContent=home.host+home.pathname+'  ·  Enter the room code';
  card.append(heading,a,code,hint);
  return card;
}
