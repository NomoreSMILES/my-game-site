// One drawing per clue. Only strokes travel through the ink listener.
export function mountArtist({app,mode,uid,room,state,word,now,button,finishClue,
  db,ref,set,onValue,runTransaction}){
  const c=state.clue, host=mode==='host', mine=mode==='join'&&uid===c.artistUid;
  const path='rooms/'+room+'/clue', art='art/'+room+'/'+c.artId;
  const at=p=>ref(db,p);
  const clean=[];
  app.classList.remove('showcase','final-phone');
  app.innerHTML='<section class="panel studio"><div class="studio-top"><strong>Christmas Terrible Artist</strong><p role="status"></p></div><h2></h2><div class="row"></div><canvas width="1000" height="650" aria-label="Shared drawing" class="paper"></canvas><div class="row studio-kit"></div><p role="alert"></p></section>';
  const [actions,tools]=app.querySelectorAll('.row');
  const title=app.querySelector('h2'), status=app.querySelector('[role=status]');
  const error=e=>app.querySelector('[role=alert]')?.replaceChildren(e.message);
  const canvas=app.querySelector('canvas'), ctx=canvas.getContext('2d');
  const live=()=>!!c.endAt&&!c.revealed&&now()<c.endAt;
  const listen=(name,fn)=>clean.push(onValue(at(art+'/'+name),s=>fn(s.val()),error));
  title.textContent=c.revealed?c.answer:host?'Private prompt — '+(word||'Load your original bank'):c.prompt;
  if(mine&&c.endAt&&!c.revealed)listen('word',w=>{if(w)title.textContent='Draw '+w});
  // These operations check the current clue again if the host has two tabs.
  const lobby=fn=>runTransaction(at(path),x=>{
    if(x?.artId!==c.artId||x.endAt||x.revealed)return;
    return fn(x);
  });
  if(!c.endAt&&!c.revealed){
    if(mode==='join'&&!c.artistUid)actions.append(button('I am the artist',async()=>{
      const result=await runTransaction(at(path+'/artistUid'),old=>old===null?uid:undefined,{applyLocally:false});
      if(!result.committed)throw Error('Another phone has the brush.');
    }));
    if(host&&c.artistUid){
      actions.append(button('Release phone',()=>lobby(x=>({...x,artistUid:null}))),
        button('Start 45 seconds',async()=>{
          if(!word)throw Error('Load your original question bank.');
          await set(at(art+'/word'),word);
          await lobby(x=>x.artistUid===c.artistUid?{...x,endAt:now()+45000}:undefined);
        },!word));
    }
    if(host)actions.append(button('Back to board',()=>runTransaction(at('rooms/'+room),s=>{
      if(s?.screen!=='clue'||s.clue?.artId!==c.artId||s.clue.endAt)return;
      s.screen='board';delete s.clue;return s;
    })));
  }
  if(host&&c.endAt){
    if(!c.revealed)for(const seconds of [10,30]){
      actions.append(button('+'+seconds+' seconds',()=>runTransaction(at(path),x=>{
        if(x?.artId!==c.artId||!x.endAt||x.revealed)return;
        return {...x,endAt:Math.max(now(),x.endAt)+seconds*1000};
      },{applyLocally:false})));
    }
    if(!c.revealed)actions.append(button('Reveal and stop',()=>runTransaction(at(path),x=>{
      if(x?.artId!==c.artId||x.revealed)return;
      return {...x,revealed:true,answer:word};
    }),!word));
    for(const [id,t] of Object.entries(state.teams))
      tools.append(button(t.name+' +$'+c.value,()=>finishClue(id,c.value)));
    tools.append(button('No points',()=>finishClue(null,0)));
  }
  function tick(){
    status.dataset.urgent=String(live()&&c.endAt-now()<=10000);
    status.textContent=c.revealed?'Answer revealed':!c.endAt?
      (mine?'You are the artist. Wait for Start.':c.artistUid?'Artist ready':'One player should claim the brush.'):
      live()?Math.ceil((c.endAt-now())/1000)+' seconds left':'Time! Allow one five-second steal.';
  }
  tick();const timer=setInterval(tick,150);

  // Original IDs 0�4 remain readable. One integer packs tool, width and swatch.
  const palette=[
    ['Black','#171429'],['Red','#cd2442'],['Green','#06774a'],['Blue','#2353be'],
    ['Eraser','#ffffff'],['Gray','#84859a'],['Brown','#874626'],['Tan','#e5ad77'],
    ['Peach','#ffc6ab'],['Pink','#ff69aa'],['Orange','#ff781f'],['Gold','#ffce18'],
    ['Lime','#a0df37'],['Mint','#23ce9e'],['Sky','#42c7ff'],['Purple','#8437d5'],['Lavender','#c79aff']
  ];
  const widths=[9,4,19,36], modes=['Pen','Line','Box','Oval'];
  let lines=[],color=0,size=0,tool=0,erase=false,pointer=null,dirty=false,ready=false;
  function paint(){
    ctx.clearRect(0,0,1000,650);
    for(const line of lines){
      if(!Array.isArray(line)||line.length<3||line.length%2!==1||!line.every(Number.isFinite))continue;
      const [id,x,y,x2,y2]=line;
      if(!Number.isInteger(id)||id<0||id>=palette.length*widths.length*modes.length)continue;
      const swatch=id%palette.length, style=Math.floor(id/palette.length), shape=Math.floor(style/widths.length);
      ctx.strokeStyle=palette[swatch][1];
      ctx.lineWidth=swatch===4?[38,14,56,88][style%4]:widths[style%4];
      ctx.lineJoin=ctx.lineCap='round';ctx.beginPath();
      if(shape===2&&line.length===5)ctx.rect(x,y,x2-x,y2-y);
      else if(shape===3&&line.length===5)ctx.ellipse((x+x2)/2,(y+y2)/2,Math.abs(x2-x)/2,Math.abs(y2-y)/2,0,0,2*Math.PI);
      else{
        ctx.moveTo(x,y);ctx.lineTo(x+0.01,y);
        for(let i=3;i+1<line.length;i+=2)ctx.lineTo(line[i],line[i+1]);
      }
      ctx.stroke();
    }
  }
  // Viewers replay snapshots. Never redraw over the artist's unsent points.
  listen('ink',value=>{
    if(mine&&ready&&live())return;
    try{
      const parsed=JSON.parse(value||'[]');
      lines=Array.isArray(parsed)?parsed:[];paint();ready=true;
    }catch{error(Error('Invalid drawing data.'))}
  });
  if(mine&&c.endAt&&!c.revealed){
    canvas.style.touchAction='none';

    const undo=[],redo=[],controls=[];
    function control(name,action,kind,selected,icon){
      const b=button(name,()=>{
        if(!live()||!ready||pointer!==null)return;
        action();refresh();
      });
      b.className=kind;b.title=name;b.setAttribute('aria-label',name);
      if(icon)b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icon+'"/></svg>'+name;
      if(selected)controls.push([b,selected]);
      tools.append(b);
      return b;
    }
    function refresh(){
      for(const [b,selected] of controls)b.setAttribute('aria-pressed',String(selected()));
      canvas.style.cursor=erase?'cell':'crosshair';
    }
    const icons=['M4 16L16 4Q18 2 20 4T20 8L8 20L3 21Z M14 6L18 10','M4 20L20 4','M3 5H21V19H3Z','M2 12a10 8 0 1 0 20 0a10 8 0 1 0 -20 0'];
    modes.forEach((name,i)=>control(name,()=>{erase=false;tool=i},'instrument',()=>!erase&&tool===i,icons[i]));
    control('Eraser',()=>{erase=true},'instrument',()=>erase,'M9 20L3 14L14 3L21 10L11 20H9L21 20 M8 9L15 16');
    [0,5,6,7,8,1,9,10,11,12,2,13,14,3,15,16].forEach(i=>{
      const [name,hex]=palette[i];
      const b=control(name,()=>{color=i;if(erase)tool=0;erase=false},'swatch',()=>!erase&&color===i);
      b.style.setProperty('--paint',hex);
    });
    [1,0,2,3].forEach(i=>{
      const name=['Medium','Fine','Bold','Jumbo'][i];
      const b=control(name,()=>{size=i},'nib',()=>size===i);
      b.style.setProperty('--dot',[8,4,14,21][i]+'px');
    });
    // Keep snapshots only for a clear. Regular undo stores one stroke.
    function change(event,forward){
      if(event.cleared)lines=forward?[]:event.cleared;
      else if(forward)lines.push(event.stroke);
      else lines.pop();
      dirty=true;paint();flush();
    }
    control('Undo',()=>{
      const event=undo.pop()||(lines.length?{stroke:lines.at(-1)}:null);
      if(event){redo.push(event);change(event,false)}
    },'history',null,'M9 4L3 10L9 16 M4 10H14Q21 10 21 18');
    control('Redo',()=>{
      const event=redo.pop();
      if(event){undo.push(event);change(event,true)}
    },'history',null,'M15 4L21 10L15 16 M20 10H10Q3 10 3 18');
    control('Clear',()=>{
      if(!lines.length)return;
      const event={cleared:lines};
      undo.push(event);redo.length=0;change(event,true);
    },'history',null,'M3 6H21 M9 6V3H15V6 M6 6L7 21H17L18 6 M10 10V17 M14 10V17');
    refresh();
    function point(e){
      if(pointer!==e.pointerId||!live())return;
      const r=canvas.getBoundingClientRect(),l=lines.at(-1);
      const x=Math.max(0,Math.min(1000,Math.round(1000*(e.clientX-r.left)/r.width)));
      const y=Math.max(0,Math.min(650,Math.round(650*(e.clientY-r.top)/r.height)));
      if(l.length>1&&Math.hypot(x-l.at(-2),y-l.at(-1))<3)return;
      if(!erase&&tool!==0&&l.length>=3)l.length=3;
      l.push(x,y);dirty=true;paint();
    }
    canvas.onpointerdown=e=>{
      if(!ready||!live()||pointer!==null)return;
      pointer=e.pointerId;canvas.setPointerCapture(pointer);
      const stroke=[(erase?4:color)+palette.length*(size+widths.length*(erase?0:tool))];
      lines.push(stroke);undo.push({stroke});redo.length=0;point(e);
    };
    canvas.onpointermove=point;
    function flush(){
      if(!dirty||!live())return;
      const json=JSON.stringify(lines);
      dirty=false;
      if(json.length>64000)return error(Error('Drawing full. Undo or clear before continuing.'));
      app.querySelector('[role=alert]').textContent='';
      set(at(art+'/ink'),json).catch(error);
    }
    canvas.onpointercancel=canvas.onlostpointercapture=canvas.onpointerup=e=>{
      if(pointer===e.pointerId){pointer=null;flush()}
    };
    const sync=setInterval(flush,125);clean.push(()=>clearInterval(sync));
  }
  const dispose=()=>{clearInterval(timer);clean.forEach(stop=>stop())};
  dispose.extend=endAt=>{c.endAt=endAt;tick()};
  return dispose;
}
