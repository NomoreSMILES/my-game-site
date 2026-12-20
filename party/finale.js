import {mountScene} from './closet.js?v=stride1';
import {tiers,badge} from './relics.js?v=noodles11';
import {FRIENDILLION_QUESTIONS as bank} from './friendillion-questions.js?v=5';

import {deck,match} from './expedition.js?v=timer10';
import {drop,revealTime,stopDrop} from './descent.js?v=stride1';
const values=tiers.map(t=>t[0]);
const score=(c,id)=>c.totals?.[id]||0;
const seated=c=>Object.keys(c.seats||{});
const approve=(q,a)=>match(q,a)||null;
const key=c=>'q'+(c.index||0);
const timed=c=>c.phase==='answer';
import {suggest,attachSuggestion} from './suggestions.js';
export {suggest};
const questionIndex=c=>c.order?.[c.index]??c.index??0;
export function shuffledOrder(count){
  const order=Array.from({length:count},(_,i)=>i);
  for(let i=count-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));
    [order[i],order[j]]=[order[j],order[i]];
  }
  return order;
}
// Mutations execute against the latest room snapshot. Stale actions abort.
export function advance(s,expected,action,now,data={}){
  const c=s?.challenge;
  if(s?.screen!=='arcade'||c?.key!=='final'||c.id!==expected.id||c.phase!==expected.phase||c.index!==expected.index)return;
  const ids=seated(c);
  switch(action){
    case 'cancel':
      if(c.phase!=='lobby')return;
      s.screen='board';delete s.challenge;break;
    case 'release':
      if(c.phase!=='lobby'||c.seats?.[data.id]!==data.uid)return;
      delete c.seats[data.id];break;
    case 'shuffle':{
      if(c.phase!=='lobby')return;
      const n=c.count||bank.length,order=data.order;
      if(order===null)delete c.order;
      else{
        if(!Array.isArray(order)||order.length!==n||new Set(order).size!==n||
          order.some(i=>!Number.isInteger(i)||i<0||i>=n))return;
        c.order=order.slice();
      }
      break;
    }
    case 'extend':
      if(!timed(c)||now>=c.endAt||expected.endAt!==c.endAt||![10,30].includes(data.seconds))return;
      c.endAt+=data.seconds*1000;break;
    case 'start':
      if(c.phase!=='lobby'||ids.length!==Object.keys(s.teams).length)return;
      c.index=0;c.totals=Object.fromEntries(ids.map(id=>[id,0]));
      begin(c,now);break;
    case 'close':
      if(!timed(c)||now<c.endAt)return;
      c.phase='review';break;
    case 'reveal':
      if(c.phase!=='review')return;
      if(ids.some(id=>!values.includes(data[id]?.points)||typeof data[id].answer!=='string'||data[id].answer.length>60))return;
      c.results=data;c.revealedAt=Math.round(now);
      for(const id of ids)c.totals[id]+=data[id].points;
      c.phase='reveal';break;
    case 'next':
      if(c.phase!=='reveal'||c.index>=(c.count||bank.length)-1)return;
      c.index++;begin(c,now);break;
    case 'award':
      if(c.phase!=='reveal'||c.index!==(c.count||bank.length)-1||s.used?.final)return;
      if(data.id){
        if(!ids.includes(data.id)||ids.some(id=>score(c,id)>score(c,data.id)))return;
        s.teams[data.id].score+=c.value;
      }
      c.phase='complete';c.winner=data.id||'';s.used={...s.used,final:true};break;
    case 'board':
      if(c.phase!=='complete')return;
      s.screen='board';break;
    default:return;
  }
  return s;
}
function begin(c,now){
 const current=deck()[questionIndex(c)];
 if(!current)throw Error('Restore your Friendillion file before continuing.');
 c.prompt=current.prompt;delete c.revealedAt;
 c.roundKey=key(c);
 c.phase='answer';c.startAt=Math.round(now)+3000;c.endAt=c.startAt+15000;
 delete c.results;
}
export function createFinal({app,mode,user,room,now,esc,button,change,watch,submit,online}){

 // Keep the same scene alive across answer, review and reveal DOM updates.
 const scenes=new Map();
 function clearScenes(){
   for(const {canvas,wrap} of scenes.values()){stopDrop(canvas);wrap.remove()}
   scenes.clear();
 }
 function teamScene(parent,id){
   const c=state.challenge,total=score(c,id),result=c.results?.[id];
   let view=scenes.get(id);
   if(!view){
     const wrap=document.createElement('div'),canvas=document.createElement('canvas');
     wrap.style.cssText='position:relative;overflow:hidden;border-radius:10px;margin:8px 0 12px;background:#100d26';
     canvas.style.cssText='display:block;width:100%;height:auto;margin:0';
     canvas.setAttribute('aria-label',state.teams[id].name+' closet expedition');
     wrap.append(canvas);
     view={canvas,wrap,total,token:''};
     scenes.set(id,view);
     mountScene(canvas,()=>view.total);
   }
   const {wrap,canvas}=view;
   if(wrap.parentElement!==parent)parent.querySelector('.f-team').after(wrap);
   view.total=total;
   const counter=parent.querySelector('.f-team strong');
   view.counter=counter;
   const key=c.id+'/'+c.index+'/'+c.phase;
   if(view.token===key){
     counter.textContent=(view.visible??total)+' steps';
     return;
   }
   view.token=key;
   stopDrop(canvas);
   const count=n=>{
     view.visible=n;
     const label=n+' steps';
     if(view.counter.textContent!==label)view.counter.textContent=label;
   };
   if(c.phase==='reveal'&&result){
     count(total-result.points);
     drop(canvas,result,total,Math.max(0,now()-c.revealedAt),count);
   }else count(total);
 }
 function revealLeft(c){
   return Math.max(0,...Object.values(c.results||{}).map(r=>revealTime(r.points))) -
     Math.max(0,now()-(c.revealedAt||0));
 }

 let state,sub='',stop,answers=null,decisions={},pending=false,layout='',failed='',closing=false;
 const el=id=>app.querySelector('#'+id);
 const text=(id,v)=>{const n=el(id);if(n&&n.textContent!==v)n.textContent=v};
 function reset(){
   clearScenes();
   stop?.();stop=null;sub='';answers=null;failed='';decisions={};layout='';state=null;
   app.classList.remove('expedition-live','tv-live');
 }
 function act(c,action,data){return change(c,action,data)}
 function render(s){
   if(state?.challenge?.id!==s.challenge.id){clearScenes();layout=''}
   state=s;
   const questions=mode==='host'?deck():bank;
   const c=s.challenge,ids=Object.keys(s.teams),qi=questionIndex(c),q=questions[qi]||{prompt:c.prompt,answers:[]};
   if(timed(c)&&c.endAt>now())closing=false;
   const mine=ids.find(id=>c.seats?.[id]===user.uid);
   const watchPath=mode==='host'&&['answer','review'].includes(c.phase)?c.id+'/'+key(c):
     mode==='join'&&mine&&timed(c)?c.id+'/'+key(c)+'/'+mine:'';
   const token=watchPath+'|'+c.phase;
   if(sub!==token){
     stop?.();stop=null;sub=token;answers=null;decisions={};failed='';pending=false;closing=false;
     if(watchPath)stop=watch(watchPath,v=>{
       if(sub!==token)return;
       answers=v??{};render(state);
     },e=>{if(sub===token){failed=e.message;render(state)}});
   }
   const title=c.phase==='lobby'?'One phone per team':c.phase==='complete'?(c.winner?s.teams[c.winner].name+' wins $'+c.value.toLocaleString():'Final complete'):q.prompt;
   const caption=c.phase==='lobby'?'Room '+room+' · '+(c.count||bank.length)+' questions':'Question '+(c.index+1)+' / '+(c.count||bank.length);
   const banner='<div class="f-head"><b>'+esc(caption)+'</b><strong id="ftimer"></strong></div><h2 id="ftitle"></h2>';
   app.classList.add('expedition-live');
   if(mode==='display'){
     const signature=c.id+ids.join();
     if(layout!==signature){
       layout=signature;app.classList.add('tv-live');
       app.innerHTML=banner+'<div class="lanes" style="--columns:'+(ids.length>4?3:2)+'">'+ids.map((id,i)=>
         '<article id="team'+i+'" style="--team:'+['#ff808d','#7ce6b4','#9cc5ff','#f4c46d'][i%4]+'"><div class="f-team"><b>'+esc(s.teams[id].name)+'</b><strong></strong></div><div id="result'+i+'" class="f-result"></div></article>').join('')+'</div>';
     }
     app.querySelector('.f-head b').textContent=caption;
     ids.forEach((id,i)=>{
       teamScene(el('team'+i),id);
       const result=c.results?.[id];
       el('result'+i).innerHTML=result?'<b>'+esc(result.answer||'No answer')+'</b>'+badge(result.points):
         c.phase==='lobby'?(c.seats?.[id]?'Ready':'Waiting for player'):c.phase==='review'?'Host reviewing answers':'';
     });
   }else if(mode==='host'){
     app.innerHTML='<p>Host · Room '+esc(room)+' · <a target="_blank" rel="noopener" href="?mode=display&amp;room='+encodeURIComponent(room)+'">Open TV</a></p>'+banner+'<section id="cards"></section><div class="f-actions" id="actions"></div>';
     if(c.phase==='lobby'||timed(c)){
       const options=document.createElement('div');
       options.className='f-actions';
       options.style.alignItems='center';
       el('cards').before(options);
       if(c.phase==='lobby'){
         const mix=()=>act(c,'shuffle',{order:shuffledOrder(c.count||bank.length)});
         options.append(button(c.order?'Shuffle again':'Shuffle questions',mix));
         if(c.order)options.append(button('Restore original order',()=>act(c,'shuffle',{order:null})));
         options.append(c.order?'Shuffled · each question once':'Original order');
       }else{
         for(const seconds of [10,30]){
           options.append(button('+'+seconds+' seconds',()=>act(c,'extend',{seconds})));
         }
         options.append('This question only · '+Math.round((c.endAt-c.startAt)/1000)+'s total');
       }
     }
     let ready=answers!==null&&!failed;
     for(const id of ids){
       const card=document.createElement('article');el('cards').append(card);
       const answer=answers?.[id];
       card.innerHTML='<div class="f-team"><b>'+esc(s.teams[id].name)+'</b><strong>'+score(c,id)+' steps</strong></div>';
       teamScene(card,id);
       if(c.phase==='lobby'){
         card.append(c.seats?.[id]?'Ready  ':'Waiting for player');
         if(c.seats?.[id])card.append(button('Release phone',()=>act(c,'release',{id,uid:c.seats[id]})));
       }else if(timed(c))card.append(answer?'Answer locked':'Waiting for answer');
       else if(c.phase==='review'&&answers!==null){
         const exact=answer?approve(q,answer):0;
         const hint=answer&&!exact?suggest(q,answer):null;
         const points=decisions[id]??exact;
         ready=ready&&points!==null;
         const label=document.createElement('p');label.textContent=answer?'“'+answer+'”':'No answer · 0 steps';card.append(label);
         if(answer){
           card.append(points===null?'Needs review':decisions[id]!==undefined?'Host decision':'Matched answer');
           if(hint&&points===null)card.append(button('Accept “'+hint.name+'” +'+hint.points,()=>{decisions[id]=hint.points;render(state)}));
           const group=document.createElement('div');group.className='f-choices';
           for(const [n,name] of tiers){
             const b=button(n?name+' +'+n:'Reject',()=>{decisions[id]=n;render(state)});
             b.setAttribute('aria-pressed',String(n===points));group.append(b);
           }
           card.append(group);
         }
       }else if(c.results?.[id]){
         const result=c.results[id];card.insertAdjacentHTML('beforeend','<p>'+esc(result.answer||'No answer')+'</p>'+badge(result.points));
       }
     }
     const add=(label,a,d={},disabled=false)=>el('actions').append(button(label,()=>act(c,a,d),disabled));
     if(c.phase==='review'&&qi>=bank.length){
       const note=document.createElement('p');
       note.textContent=!questions[qi]?'Private file missing. Judge by hand.':['Accept either order. Judge new pairs by sound and originality.','Accept familiar nicknames for places.','Accept other Christmas movies by choosing a tier.','Use +100 for a real person you did not know.','Accept course abbreviations.','Check the hall letter.','Recognizable fragments count.'][qi-bank.length];
       el('actions').before(note);
     }
     if(c.phase==='lobby'){add('Start Friendillion','start',{},seated(c).length!==ids.length);add('Cancel','cancel')}
     if(timed(c))el('actions').append('Review opens when the timer ends. Choose Reveal & walk to add steps.');
     if(c.phase==='review'){
       if(!answers)el('actions').append('Loading answers…');
       const result=Object.fromEntries(ids.map(id=>[id,{answer:answers?.[id]||'',points:decisions[id]??(answers?.[id]?approve(q,answers[id]):0)}]));
       add('Reveal & walk','reveal',result,!ready||!online());
     }
     if(c.phase==='reveal'){
       el('actions').insertAdjacentHTML('beforebegin','<div id="walking" role="status"></div>');
       if(c.index<(c.count||bank.length)-1)add('Next question','next');
       else{
         const top=Math.max(...ids.map(id=>score(c,id)));
         const winners=ids.filter(id=>score(c,id)===top);
         if(winners.length>1)el('actions').append('Tie · Choose a winner or close without an award.');
         for(const id of winners)add('Award $'+c.value.toLocaleString()+' to '+s.teams[id].name,'award',{id});
         add('Close without award','award');
       }
     }
     if(c.phase==='complete')add('Back to board','board');
   }else{
     const signature=[c.id,c.phase,c.index,mine,!!answers,typeof answers].join('/');
     if(layout!==signature||!mine){
       layout=signature;
       app.innerHTML=banner+'<div id="phone"></div>';
       const box=el('phone');
       if(!mine){
         clearScenes();
         if(c.phase==='lobby')for(const id of ids)box.append(button(s.teams[id].name,()=>submit(c,id,null),!!c.seats?.[id]));
         else box.append('Follow the game on the TV.');
       }else{
         box.innerHTML='<div class="f-team"><b>'+esc(s.teams[mine].name)+'</b><strong>'+score(c,mine)+' steps</strong></div>';
         teamScene(box,mine);
         if(c.phase==='lobby')box.append('Ready. Watch the TV for the countdown.');
         else if(timed(c)&&answers!==null&&typeof answers!=='string'){
           box.insertAdjacentHTML('beforeend','<form><input id="guess" maxlength="60" aria-label="Team answer" placeholder="Type one answer" autocomplete="off" required><button id="lock">Lock in</button></form>');
           attachSuggestion(el('guess'),()=>q);
           box.querySelector('form').onsubmit=async e=>{
             e.preventDefault();const v=el('guess').value.trim();
             const live=state.challenge;
             if(!v||pending||!online()||!timed(live)||live.index!==c.index||live.id!==c.id||now()<live.startAt||now()>=live.endAt)return;
             pending=true;tick();
             try{await submit(live,mine,v)}catch(err){alert('Could not lock answer. '+err.message)}
             finally{pending=false;tick()}
           };
         }else if(c.results?.[mine]){
           const result=c.results[mine];box.insertAdjacentHTML('beforeend','<p>'+esc(result.answer||'No answer')+'</p>'+badge(result.points));
           if(c.index<(c.count||bank.length)-1)box.append('Pass the phone to the next teammate.');
         }else box.append(c.phase==='review'?'Waiting for host review':typeof answers==='string'?'Locked in · '+answers:'Connecting…');
       }
     }
   }
   text('ftitle',title);
   if(failed){const warning=document.createElement('p');warning.textContent='Answer sync failed. Reload after checking Firebase rules. '+failed;app.append(warning)}
   tick();
 }
 function tick(){
   if(!state)return;
   const c=state.challenge,t=now();
   const waiting=t<c.startAt;
   if(timed(c))text('ftitle',waiting?'Get ready…':(c.prompt||bank[questionIndex(c)]?.prompt));
   const remaining=Math.ceil(((waiting?c.startAt:c.endAt)-t)/1000);
   text('ftimer',!online()?'Reconnecting…':timed(c)?(waiting?'Starts in ':'')+Math.max(0,remaining)+'s':
      ({review:'Judging',reveal:'Results',lobby:'Friendillion',complete:'Final'})[c.phase]);
   if(mode==='host'&&c.phase==='reveal'){
     const left=revealLeft(c);
     text('walking',left>0?'Showing steps · '+Math.ceil(left/1000)+'s':'Steps saved');
     for(const b of el('actions').querySelectorAll('button')){
       if(left>0){b.disabled=true;b.dataset.walking='1'}
       else if(b.dataset.walking){delete b.dataset.walking;b.disabled=false}
     }
   }
   const lock=el('lock');
   if(lock){lock.disabled=pending||waiting||remaining<=0||!online();el('guess').disabled=lock.disabled;const hint=el('phone').querySelector('[aria-live]');if(hint)hint.hidden=lock.disabled}
   if(mode==='host'&&timed(c)&&t>=c.endAt&&!closing&&online()){
     closing=true;act(c,'close').catch(e=>{text('ftimer',e.message);setTimeout(()=>closing=false,2000)});
   }
 }
 return {render,tick,reset};
}
