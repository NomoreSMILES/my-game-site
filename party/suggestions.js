import {normalizeAnswer} from './friendillion-questions.js?v=5';
export function suggest(q,input){
  const a=normalizeAnswer(input);
  if(!q || a.length<3)return null;
  const names=new Map();
  for(const [points,...list] of q.answers)for(const name of list){
    if(name.length<=60)names.set(normalizeAnswer(name),{name,points});
  }
  if(names.has(a))return null;
  const prefixes=[...names].filter(([b])=>b.startsWith(a));
  if(prefixes.length)return prefixes.length===1?prefixes[0][1]:null;
  let tied=false;
  let best=null;
  for(const [b,{name,points}] of names){
    if(Math.abs(a.length-b.length)>2)continue;
    const d=Array.from({length:a.length+1},(_,i)=>Array.from({length:b.length+1},(_,j)=>i?j?0:i:j));
    for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++){
      d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+Number(a[i-1]!==b[j-1]));
      if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])d[i][j]=Math.min(d[i][j],d[i-2][j-2]+1);
    }
    const cost=d[a.length][b.length];
    if(cost>(b.length>=7?2:1))continue;
    if(!best||cost<best.cost){best={name,points,cost};tied=false}
    else if(cost===best.cost)tied=true;
  }
  return tied?null:best;
}

export function attachSuggestion(input,question){
  const region=document.createElement('div');
  region.setAttribute('aria-live','polite');
  input.form.after(region);
  function refresh(){
    region.replaceChildren();
    if(input.disabled)return;
    const hint=suggest(question(),input.value);
    if(!hint)return;
    const choice=document.createElement('button');
    choice.type='button';
    choice.style.cssText='margin-top:8px;min-height:44px;padding:8px 12px;color:#ffce7b;background:#211939;border:1px solid #9074b7;border-radius:8px;overflow-wrap:anywhere;max-width:100%';
    choice.textContent='Do you mean “'+hint.name+'”?';
    choice.onclick=()=>{
      if(input.disabled||suggest(question(),input.value)?.name!==hint.name)return;
      input.value=hint.name;
      region.replaceChildren();
      input.focus();
    };
    region.append(choice);
  }
  input.addEventListener('input',refresh);
  return ()=>region.replaceChildren();
}
