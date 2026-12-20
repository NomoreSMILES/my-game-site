import {FRIENDILLION_QUESTIONS as practice,answerDepth} from './friendillion-questions.js?v=5';
const key='friendillion-private-v1';
const movies={
  "prompt": "Name a Christmas movie.",
  "answers": [
    [
      10,
      "Elf",
      "Home Alone",
      "The Grinch",
      "How the Grinch Stole Christmas",
      "Dr. Seuss' How the Grinch Stole Christmas",
      "The Polar Express",
      "Polar Express",
      "The Santa Clause",
      "Santa Claus",
      "A Christmas Story"
    ],
    [
      25,
      "Home Alone 2",
      "Home Alone 2 Lost in New York",
      "Home Alone Two",
      "Christmas Vacation",
      "National Lampoon's Christmas Vacation",
      "A Christmas Carol",
      "Christmas Carol",
      "The Nightmare Before Christmas",
      "Frosty the Snowman",
      "Rudolph the Red-Nosed Reindeer",
      "Rudolph",
      "A Charlie Brown Christmas",
      "Charlie Brown Christmas",
      "The Santa Clause 2"
    ],
    [
      50,
      "Klaus",
      "The Christmas Chronicles",
      "The Christmas Chronicles 2",
      "Jingle All the Way",
      "Arthur Christmas",
      "The Muppet Christmas Carol",
      "Muppet Christmas Carol",
      "The Santa Clause 3",
      "The Santa Clause 3 The Escape Clause",
      "It's a Wonderful Life",
      "White Christmas",
      "Miracle on 34th Street",
      "Die Hard",
      "The Holiday",
      "Christmas with the Kranks"
    ],
    [
      75,
      "The Year Without a Santa Claus",
      "The Best Christmas Pageant Ever",
      "The Family Man",
      "Scrooged",
      "Noelle",
      "The Man Who Invented Christmas",
      "A Boy Called Christmas",
      "The Star",
      "The Nativity Story",
      "Spirited",
      "8-Bit Christmas",
      "Eight Bit Christmas",
      "The Princess Switch",
      "The Ultimate Christmas Present"
    ],
    [
      100,
      "The Muppet Family Christmas",
      "A Muppet Family Christmas",
      "The Christmas Orange",
      "Christmas Oranges",
      "The Small One",
      "Olive the Other Reindeer",
      "The Snowman",
      "Emmet Otter's Jug-Band Christmas",
      "Emmet Otters Jug Band Christmas",
      "The Life and Adventures of Santa Claus",
      "The Great Rupert",
      "The Christmas Toy",
      "The Tangerine Bear"
    ]
  ]
};
export function parseExtras(raw){
  const rows=JSON.parse(raw);
  if(!Array.isArray(rows)||rows.length!==7||!rows.every(q=>typeof q?.prompt==='string'&&q.prompt.trim()&&q.prompt.length<180&&Array.isArray(q.answers)&&q.answers.every(a=>Array.isArray(a)&&[10,25,50,75,100].includes(a[0])&&a.length>1&&a.slice(1).every(x=>typeof x==='string'&&x.trim()&&x.length<=160))))
    throw Error('Choose the seven-question Friendillion Christmas file.');
  // Upgrade the retired empty slot in previous Christmas imports.
  if(!rows[2].answers.length && /^name an? item .+ has broken[.?!]?$/i.test(rows[2].prompt.trim()))
    rows[2]=structuredClone(movies);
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
    if(q.prompt===movies.prompt)s=s.replace(/^a /,'').replace(/^dr seuss /,'').replace(/(\d+)(st|nd|rd|th)\b/g,'$1');
    return q.rhyme?s.split(/\s+/).filter(w=>w!=='and').sort().join(' '):s;
  };
  const a=norm(input);
  if(!a)return 0;
  return q.answers.find(group=>group.slice(1).some(x=>norm(x)===a||(x.length>60&&norm(x.slice(0,60))===a)))?.[0]||0;
}
