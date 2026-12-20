// Use the existing private single-entry path. "tile" always identifies the actual board square.
const previous=[
 ['Paris, France',48.8566,2.3522,'1502602898657-3e91760cbb34'],
 ['San Francisco, USA',37.7749,-122.4194,'1501594907352-04cda38ebc29'],
 ['New York City, USA',40.7128,-74.006,'1485871981521-5b1fd3805eee'],
 ['Sydney, Australia',-33.8688,151.2093,'1506973035872-a4ec16b8e8d9'],
 ['Tokyo, Japan',35.6762,139.6503,'1540959733332-eab4deabeeaf']
];
const destinations=[
 previous[1],previous[3],previous[4],
 ['Amsterdam, Netherlands',52.3676,4.9041,'1534351590666-13e3e96b5017'],
 ['Porto, Portugal',41.1579,-8.6291,'1555881400-74d7acaacd8b']
];
function pack(round,list=destinations){
 return {name:'Where in the World?',clues:list.map(([answer,latitude,longitude,id],i)=>({
   value:200*(round*5+i+1),prompt:'Drop a pin as close as possible to the city center.',answer,
   geography:{latitude,longitude,seconds:45,image:'https://images.unsplash.com/photo-'+id+'?auto=format&fit=crop&w=1440&q=82'}
 }))};
}
const valid=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&Math.abs(p[0])<=85.05&&Math.abs(p[1])<=180;
export function validateGeo(q){
 const g=q.geography;
 if(!g||q.arcade||q.media||q.artist||!q.answer.trim()||!valid([g.latitude,g.longitude])||
    typeof g.image!=='string'||!g.image.trim()||!['https:','http:'].includes(new URL(g.image,location.href).protocol)||
    !Number.isInteger(g.seconds)||g.seconds<10||g.seconds>180)
   throw Error('Check geography for $'+q.value+'. Use a location answer, HTTPS image, numeric latitude and longitude, and 10–180 seconds.');
}
export function installGeo(b){
 const world=b.flatMap(r=>r.categories).some(c=>/^where in the world\??$/i.test(c.name)||c.clues.some(q=>q.geography));
 b.forEach((r,ri)=>r.categories.forEach((c,i)=>{
   // Only migrate an intact first edition pack. Preserve custom prompts, timers and photos.
   if(c.name==='Where in the World?'&&c.clues.every((q,j)=>{
     const old=pack(ri,previous).clues[j],g=q.geography;
     return g&&q.prompt===old.prompt&&q.answer===old.answer&&q.value===old.value&&
       Object.keys(q).length===4&&Object.keys(g).length===4&&
       Object.entries(old.geography).every(([k,v])=>g[k]===v);
   })){r.categories[i]=pack(ri);return;}
   const plain=c.clues.every(q=>Object.keys(q).every(k=>['value','prompt','answer'].includes(k)));
   if(!plain)return;
   if(!world&&!ri&&i===3&&c.name==='Random Trivia'&&c.clues.every((q,j)=>j?
     q.prompt==='Replace this clue: Random Trivia '+(j+1)&&q.answer==='Replace this answer':
     q.prompt==='What is the largest planet in our solar system?'&&q.answer==='Jupiter'))r.categories[i]=pack(ri);
   if(/^where in the world\??$/i.test(c.name)&&c.clues.every(q=>/^(?:replace this clue:|\[TODO\]|$)/i.test(q.prompt.trim())&&/^(?:replace this answer$|\[TODO\]|$)/i.test(q.answer.trim())))r.categories[i]=pack(ri);
 }));
 return b;
}
export function geoEditor(editor,button,validate){
 const panel=document.createElement('div');
 panel.className='row';
 const status=document.createElement('span'), select=document.createElement('select');
 select.setAttribute('aria-label','Board column');
 function update(){
   try{
     const b=validate(JSON.parse(editor.value));
     select.replaceChildren();
     let ready=0;
     b.forEach((r,i)=>r.categories.forEach((c,j)=>{
       const opt=new Option('Round '+(i+1)+' · '+c.name,i+'-'+j);
       select.add(opt);
       if(/where in the world/i.test(c.name))opt.selected=true;
       ready+=c.clues.filter(q=>q.geography).length;
     }));
     status.textContent=ready?ready+' map clues ready':'No map clues yet';
   }catch{status.textContent='Check question JSON';}
 }
 const add=button('Insert Where in the World?',()=>{
   const b=validate(JSON.parse(editor.value)),[i,j]=select.value.split('-').map(Number);
   if(!confirm('Replace all five clues in '+b[i].categories[j].name+' in the editor? Save bank to keep this change.'))return;
   b[i].categories[j]=pack(i);
   editor.value=JSON.stringify(b,null,2);update();
 });
 panel.append(status,select,add);editor.before(panel);
 editor.addEventListener('input',update);update();return update;
}
export function geoChallenge(q,tile){
 return {kind:'geo',id:crypto.randomUUID(),tile,key:'final',hostJudged:true,index:0,roundKey:'q0',
  phase:'lobby',photo:q.geography.image,seconds:q.geography.seconds,value:q.value,prompt:q.prompt};
}
function decode(value){
 try{const p=JSON.parse(value);return valid(p)?p:null;}catch{return null;}
}
export function miles([a,b],[x,y]){
 const r=Math.PI/180;
 const h=Math.sin((a-x)*r/2)**2+Math.cos(a*r)*Math.cos(x*r)*Math.sin((b-y)*r/2)**2;
 return Math.round(7917.6*Math.asin(Math.sqrt(Math.min(1,h)))*100)/100;
}
export function advanceGeo(s,expected,action,time,data){
 const c=s?.challenge;
 if(s?.screen!=='arcade'||c?.kind!=='geo'||c.id!==expected.id||c.phase!==expected.phase)return;
 const ids=Object.keys(s.teams);
 if(action==='exit'){
   s.screen='board';delete s.challenge;
 }else if(action==='release'&&c.phase==='lobby'&&ids.includes(data)&&c.seats?.[data]===expected.seats?.[data]){
   delete c.seats[data];
 }else if(action==='start'&&c.phase==='lobby'&&ids.every(k=>c.seats?.[k])&&new Set(Object.values(c.seats)).size===ids.length){
   c.phase='answer';c.startAt=time;c.endAt=time+c.seconds*1000;
 }else if(action==='extend'&&c.phase==='answer'){
   c.endAt=Math.max(time,c.endAt)+10000;
 }else if(action==='reveal'&&c.phase==='answer'&&!s.used?.[c.tile]){
   const {q,answers}=data,g=q.geography;
   if(!g||g.image!==c.photo||q.value!==c.value||time<c.endAt&&!ids.every(k=>answers[k]))return;
   c.target=[g.latitude,g.longitude];c.place=q.answer;
   c.results=ids.map(id=>{
     const pin=decode(answers[id]);
     return pin?{id,pin,distance:miles(pin,c.target)}:{id};
   }).sort((a,b)=>(a.distance??Infinity)-(b.distance??Infinity));
   for(const row of c.results)if(row.pin&&row.distance===c.results[0].distance){
     row.won=true;s.teams[row.id].score+=c.value;
   }
   c.phase='results';s.used={...s.used,[c.tile]:true};
 }else return;
 return s;
}

let loading;
function leaflet(){
 if(!loading)loading=new Promise((resolve,reject)=>{
   const base='https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/'; 
   const css=document.createElement('link'),js=document.createElement('script');
   css.rel='stylesheet';css.href=base+'leaflet.css';
   js.src=base+'leaflet.js';js.integrity='sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=';js.crossOrigin='anonymous';
   js.onload=()=>resolve(window.L);js.onerror=()=>{loading=null;reject(Error('Map unavailable. Reload or enter coordinates.'));};
   document.head.append(css,js);
 });
 return loading;
}
const colors=['#ff697f','#50efd2','#8ba7ff','#fc97ff','#ff995c','#b4ec76','#5ddcff','#dbbdff'];
export function createGeo({app,mode,user,now,esc,button,bank,change,watch,submit,online}){
 const host=mode==='host',phone=mode==='join';
 let c,teams,ids,mine,key,off,map,answers,ready,pin,lock,reveal,sending;
 const el=id=>document.getElementById('geo-'+id);
 function reset(){
   off?.();off=null;map?.remove();map=null;key='';answers={};ready=false;pin=lock=reveal=null;sending=false;
 }
 function tick(){
   if(c?.phase!=='answer'||!el('clock'))return;
   const left=Math.max(0,Math.ceil((c.endAt-now())/1000));
   el('clock').textContent=left?left+'s':'Time’s up';
   el('clock').classList.toggle('urgent',left<=10);
   if(host){
     el('status').textContent=ready?ids.map(k=>teams[k].name+(answers[k]?' ✓':' …')).join('    •    '):'Checking pins…';
     reveal.disabled=!ready||left>0&&!ids.every(k=>answers[k]);
   }
   if(lock){
     lock.disabled=!ready||sending||!online()||!left||!!answers[mine]||!pin;
     lock.textContent=sending?'Sending…':answers[mine]?'Pin locked ✓':!online()?'Reconnecting…':!left?'Time’s up':pin?'Lock in pin':'Tap the map';
   }
 }
 async function draw(board,result){
   const L=await leaflet();
   if(!board.isConnected)return;
   map=L.map(board,{worldCopyJump:true,zoomSnap:0.25,zoomDelta:1}).setView([20,0],1);
   L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,
     attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>'})
    .on('tileerror',()=>{if(board.isConnected)el('warning').textContent='Some map tiles failed. Try zooming in or reloading.'}).addTo(map);
   const dot=(p,color,label)=>L.marker(p,{icon:L.divIcon({className:'geo-marker',iconSize:[30,30],
     html:'<b style="background:'+color+'">'+label+'</b>'})}).addTo(map);
   if(result){
     const bounds=[c.target];
     c.results.forEach(row=>{
       if(!row.pin)return;
       const i=ids.indexOf(row.id),p=[...row.pin];
       p[1]+=360*Math.round((c.target[1]-p[1])/360);
       bounds.push(p);
       L.polyline([p,c.target],{color:colors[i],weight:4,className:'geo-route'}).addTo(map);
       dot(p,colors[i],i+1).bindTooltip(esc(teams[row.id].name));
     });
     dot(c.target,'#ffdb53','★').setZIndexOffset(1000);
     map.fitBounds(bounds,{padding:[28,28],maxZoom:13});
   }else{
     let marker;
     const place=ll=>{
       if(answers[mine]||sending||now()>=c.endAt)return;
       const {lat,lng}=ll.wrap();
       pin=[Math.min(85.05,Math.max(-85.05,+lat.toFixed(5))),+lng.toFixed(5)];
       if(marker)marker.remove();
       marker=dot(pin,colors[ids.indexOf(mine)],ids.indexOf(mine)+1);
       el('coords').textContent=pin.join(', ');tick();
     };
     map.on('click',e=>place(e.latlng));
     el('tools').append(button('Pin at center',()=>place(map.getCenter())));
     if(answers[mine]&&decode(answers[mine]))dot(decode(answers[mine]),colors[ids.indexOf(mine)],ids.indexOf(mine)+1);
   }
 }

 function render(s){
   c=s.challenge;teams=s.teams;ids=Object.keys(teams);
   mine=ids.find(k=>c.seats?.[k]===user.uid);
   const next=c.id+c.phase+JSON.stringify(c.seats);
   if(next===key){tick();return;}
   reset();key=next;
   const expected=c;
   const act=(name,data)=>change(expected,name,data);
   const result=c.phase==='results',lobby=c.phase==='lobby',play=phone&&mine&&!lobby&&!result;
   const [r,j,i]=c.tile.split('-');
   const q=host?bank[r]?.categories[j]?.clues[i]:null;
   app.innerHTML='<section class="geo '+mode+'"><div class="geo-head"><strong>Where in the World? · $'+c.value+'</strong><b id="geo-clock">'+
   (result?'★ '+esc(c.place):lobby?c.seconds+'s':'')+'</b></div><div id="geo-status" aria-live="polite"></div>'+
   '<div id="geo-actions" class="row"></div><div id="geo-warning" role="alert"></div>'+
   '<div id="geo-body"></div><div id="geo-tools" class="row"></div></section>';
   const actions=el('actions'),body=el('body'),status=el('status'),tools=el('tools');
   const warn=e=>{if(body.isConnected)el('warning').textContent=e.message;};
   const showMap=()=>{
     const board=document.createElement('div');board.className='geo-map';board.setAttribute('aria-label','World map');
     body.append(board);draw(board,result).catch(warn);
   };
   const photo=()=>{
     const img=new Image();img.alt='Mystery city';img.className='geo-photo';img.referrerPolicy='no-referrer';
     img.onerror=()=>warn(Error('Photo unavailable. Reload or ask the host to cancel this clue.'));
     img.src=c.photo;body.append(img);
   };
   if(result){
     status.innerHTML=c.results.map(row=>{
       const n=ids.indexOf(row.id);
       return '<span style="color:'+colors[n]+'">'+(n+1)+' · '+esc(teams[row.id].name)+'  '+(row.pin?row.distance.toLocaleString('en-US',{maximumFractionDigits:2})+' mi':'No pin')+(row.won?'  +$'+c.value:'')+'</span>';
     }).join(' ');
     showMap();
     if(host)actions.append(button('Back to board',()=>act('exit')));
     return;
   }
   if(host)tools.append(button('Cancel clue',()=>{if(confirm('Return this clue to the board without scoring?'))return act('exit');}));
   if(lobby){
     const seats=c.seats||{},full=ids.every(k=>seats[k])&&new Set(Object.values(seats)).size===ids.length;
     status.textContent=phone&&mine?'You’re playing for '+teams[mine].name+'. Watch the TV.':'Choose one phone per team. Everyone else can help identify the city.';
     body.className='geo-seats';
     for(const id of ids){
       const label=teams[id].name+(seats[id]?' ✓':'');
       if(phone&&!mine&&!seats[id])body.append(button('Play for '+label,()=>submit(expected,id,null)));
       else if(host&&seats[id])body.append(button(label+' · Release',()=>act('release',id)));
       else{const item=document.createElement('strong');item.textContent=label+(seats[id]?'':' · Waiting');body.append(item);}
     }
     if(host){
       const start=button('Start guessing',()=>act('start'));start.disabled=true;actions.append(start);
       if(q?.geography?.image!==c.photo){warn(Error('Open the original question bank to start.'));return;}
       photo();body.lastChild.onload=()=>{start.disabled=!full;};
       if(body.lastChild.complete&&body.lastChild.naturalWidth)start.disabled=!full;
     }
     leaflet().catch(warn);
     return;
   }
   if(!host)status.textContent=(play?teams[mine].name+' · ':'')+c.prompt;
   if(host){
     actions.append(button('+10 seconds',()=>act('extend')));
     reveal=button('Reveal & award',()=>act('reveal',{q,answers}));
     actions.append(reveal);
   }
   photo();
   if(play){
     showMap();
     lock=button('Tap the map',async()=>{
       if(!pin||answers[mine]||sending)return;
       sending=true;tick();
       try{await submit(expected,mine,JSON.stringify(pin));}finally{sending=false;tick();}
     });
     actions.append(lock);
     tools.innerHTML='<span id="geo-coords"></span>';
     const manual=button('Enter coordinates',()=>{
       const input=prompt('Latitude, longitude (for example 40.7, -74)');
       if(input===null)return;
       const p=input.split(',').map(x=>x.trim()?Number(x):NaN);
       if(!valid(p))throw Error('Enter two numbers within the map.');
       if(map){map.setView(p,5);map.fire('click',{latlng:window.L.latLng(p)});}
       else{pin=p;el('coords').textContent=p.join(', ');tick();}
     });
     tools.append(manual);
   }
   if(host||play){
     off=watch(c.id+'/q0'+(host?'':'/'+mine),value=>{
       if(!body.isConnected)return;
       answers=host?(value||{}):{[mine]:value};ready=true;
       if(play&&value)tools.hidden=true;
       tick();
     },warn);
   }
   tick();
 }
 return {render,reset,tick};
}
