// One drawing per clue. Only strokes travel through the ink listener.
export function mountArtist({app,mode,uid,room,state,word,now,button,finishClue,
  db,ref,set,onValue,runTransaction}){
  const c=state.clue, host=mode==='host', mine=mode==='join'&&uid===c.artistUid;
  const path='rooms/'+room+'/clue', art='art/'+room+'/'+c.artId;
  const at=p=>ref(db,p);
  const clean=[];
  app.classList.remove('showcase','final-phone');
  app.innerHTML='<section class="panel"><strong>CHRISTMAS TERRIBLE ARTIST</strong><h2></h2><p role="status"></p><div class="row"></div><canvas width="1000" height="650" aria-label="Shared drawing" style="display:block;width:100%;max-width:min(100%,94vh);background:white;margin:12px auto;border-radius:12px"></canvas><div class="row"></div><p role="alert"></p></section>';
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
    status.textContent=c.revealed?'Answer revealed':!c.endAt?
      (mine?'You are the artist. Wait for Start.':c.artistUid?'Artist ready':'One player should claim the brush.'):
      live()?Math.ceil((c.endAt-now())/1000)+' seconds left':'Time! Allow one five-second steal.';
  }
  tick();const timer=setInterval(tick,150);
  const colors=['#171429','#cd2442','#06774a','#2353be','#ffffff'];
  let lines=[],color=0,pointer=null,dirty=false,ready=false;
  function paint(){
    ctx.clearRect(0,0,1000,650);
    for(const line of lines){
      if(!Array.isArray(line)||line.length<3||!Number.isInteger(line[0])||!colors[line[0]]||!line.every(Number.isFinite))continue;
      ctx.strokeStyle=colors[line[0]];ctx.lineWidth=line[0]===4?38:9;
      ctx.lineJoin=ctx.lineCap='round';ctx.beginPath();
      ctx.moveTo(line[1],line[2]);ctx.lineTo(line[1]+0.01,line[2]);
      for(let i=3;i+1<line.length;i+=2)ctx.lineTo(line[i],line[i+1]);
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
    const pen=(name,fn)=>tools.append(button(name,()=>{if(live()&&ready)fn()}));
    ['Black','Red','Green','Blue','Eraser'].forEach((name,i)=>pen(name,()=>{color=i}));
    pen('Undo',()=>{pointer=null;lines.pop();dirty=true;paint()});
    pen('Clear',()=>{pointer=null;lines=[];dirty=true;paint()});
    function point(e){
      if(pointer!==e.pointerId||!live())return;
      const r=canvas.getBoundingClientRect(),l=lines.at(-1);
      const x=Math.round(1000*(e.clientX-r.left)/r.width),y=Math.round(650*(e.clientY-r.top)/r.height);
      if(l.length>1&&Math.hypot(x-l.at(-2),y-l.at(-1))<3)return;
      l.push(x,y);dirty=true;paint();
    }
    canvas.onpointerdown=e=>{
      if(!ready||!live()||pointer!==null)return;
      pointer=e.pointerId;canvas.setPointerCapture(pointer);lines.push([color]);point(e);
    };
    canvas.onpointermove=point;
    function flush(){
      if(!dirty||!live())return;
      const json=JSON.stringify(lines);
      dirty=false;
      if(json.length>64000)return error(Error('Drawing full. Undo or clear before continuing.'));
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
