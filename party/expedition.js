import {FRIENDILLION_QUESTIONS as practice,answerDepth} from './friendillion-questions.js?v=5';
const key='friendillion-private-v1';
export function parseExtras(raw){
  const rows=JSON.parse(raw);
  if(!Array.isArray(rows)||rows.length!==7||!rows.every(q=>typeof q?.prompt==='string'&&q.prompt.trim()&&q.prompt.length<180&&Array.isArray(q.answers)&&q.answers.every(a=>Array.isArray(a)&&[10,25,50,75,100].includes(a[0])&&a.length>1&&a.slice(1).every(x=>typeof x==='string'&&x.trim()&&x.length<=160))))
    throw Error('Choose the seven-question Friendillion Christmas file.');
  return rows;
}
export function deck(){
  try{return practice.concat(parseExtras(localStorage.getItem(key)))}catch{return practice}
}
export function deckControls(box,onChange=()=>{}){
  const label=document.createElement('p'),load=document.createElement('button'),pick=document.createElement('input'),reset=document.createElement('button');
  load.textContent='Import Friendillion';reset.textContent='Use practice questions only';
  load.type=reset.type='button';pick.type='file';pick.accept='.json,application/json';
  function refresh(){
    const n=deck().length;
    label.textContent='Friendillion · '+n+' questions · '+(n===8?'Practice set':'Practice + 7 private prompts saved in this browser');
    reset.hidden=n===8;onChange();
  }
  pick.onchange=async()=>{
    try{
      if(!pick.files[0])return;
      const rows=parseExtras((await pick.files[0].text()).replace(/^\uFEFF/,''));
      localStorage.setItem(key,JSON.stringify(rows));refresh();
    }catch(e){alert(e.message)}finally{pick.value=''}
  };
  load.onclick=()=>pick.click();
  reset.onclick=()=>{if(confirm('Remove private prompts from this browser? Keep the JSON file to restore them.')){localStorage.removeItem(key);refresh()}};
  box.append(label,load,reset);refresh();
}
export function match(q,input){
  if(!q)return 0;
  if(practice.includes(q))return answerDepth(q,input);
  const norm=v=>{
    let s=String(v).toLowerCase().replace(/[’']/g,'').replace(/[^a-z0-9]+/g,' ').trim().replace(/^the /,'').replace(/^bambo+$/,'bamboo');
    return q.rhyme?s.split(/\s+/).filter(w=>w!=='and').sort().join(' '):s;
  };
  const a=norm(input);
  if(!a)return 0;
  return q.answers.find(group=>group.slice(1).some(x=>norm(x)===a||(x.length>60&&norm(x.slice(0,60))===a)))?.[0]||0;
}
