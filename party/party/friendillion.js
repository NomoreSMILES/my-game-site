import { FRIENDILLION_QUESTIONS as questions, answerDepth, getFriendillionRound } from './friendillion-questions.js?v=1';

const $ = id => document.getElementById(id);
const canvas = $('world'), ctx = canvas.getContext('2d');
ctx.imageSmoothingEnabled = false;
const W = canvas.width, H = canvas.height;
const embedded = window.parent !== window;
const partyOrigin = new URLSearchParams(location.search).get('partyOrigin');
const inParty = embedded && partyOrigin === location.origin;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const answer = $('answer'), submit = $('submit');
let phase = 'lobby', active = false, start = 0, end = 0, offset = 0;
let challengeId = '', team = '', depth = 0, visualDepth = 0, round = -2, submitted = {};
let lastToast = 0, soundOn = false, audio = null, lastTime = performance.now();
const clockNow = () => Date.now() + offset;
const send = message => { if (inParty) parent.postMessage(message, partyOrigin); };
function announceReady() { send({type:'party-ready'}); }
function storageKey() { return `friendillion-v1:${challengeId}:${team}`; }
function persist() {
  if (!challengeId || !team) return;
  try { sessionStorage.setItem(storageKey(), JSON.stringify({depth, submitted})); } catch {}
}
function restore(serverScore) {
  let previous = null;
  try { previous = JSON.parse(sessionStorage.getItem(storageKey())); } catch {}
  submitted = previous?.submitted && typeof previous.submitted === 'object' ? previous.submitted : {};
  const localScore = Number.isInteger(previous?.depth) ? previous.depth : 0;
  depth = Math.max(localScore, Number.isInteger(serverScore) ? serverScore : 0);
  visualDepth = depth;
}
function report() { if (active) send({type:'party-score',score:depth}); }

window.addEventListener('message', event => {
  if (!inParty || event.source !== parent || event.origin !== partyOrigin || event.data?.type !== 'party-state') return;
  const data = event.data;
  if (!data.challengeId) return;
  const changed = data.challengeId !== challengeId || data.team !== team;
  challengeId = data.challengeId; team = data.team || '';
  if (changed) { restore(data.score); round = -2; }
  if (Number.isFinite(data.serverNow)) offset = data.serverNow - Date.now();
  phase = data.phase || 'lobby'; start = data.startAt || 0; end = data.endAt || 0;
  active = data.active === true;
  if (active && depth > (data.score || 0)) report();
  updateUI();
});

if (!inParty) {
  $('practice').hidden = false;
  $('phase').textContent = 'Practice mode';
  $('practice').addEventListener('click', () => {
    phase='running';active=true;offset=0;start=Date.now()+3000;end=start+questions.length*15000;
    challengeId='practice-'+Date.now();team='practice';depth=visualDepth=0;submitted={};round=-2;
    $('practice').hidden=true;updateUI();
  });
} else announceReady();

function playChime(value) {
  if (!soundOn || !audio) return;
  const t = audio.currentTime;
  const notes = value === 45 ? [440,554,659,880] : value ? [330,440,554] : [185,139];
  notes.forEach((note,i) => {
    const osc=audio.createOscillator(), gain=audio.createGain();
    osc.type='triangle';osc.frequency.value=note;
    gain.gain.setValueAtTime(0.0001,t+i*.075);
    gain.gain.exponentialRampToValueAtTime(.08,t+i*.075+.015);
    gain.gain.exponentialRampToValueAtTime(.0001,t+i*.075+.18);
    osc.connect(gain);gain.connect(audio.destination);osc.start(t+i*.075);osc.stop(t+i*.075+.19);
  });
}
$('sound').addEventListener('click', async () => {
  soundOn=!soundOn;
  if (soundOn) {
    try { audio ||= new (window.AudioContext || window.webkitAudioContext)(); await audio.resume(); playChime(12); }
    catch { soundOn=false; }
  }
  $('sound').textContent=soundOn?'Sound on':'Sound off';$('sound').setAttribute('aria-pressed',String(soundOn));
});

function showFeedback(record) {
  if (!record) return;
  const value=record.feet;
  const label=value===45?'VAULT FIND!':value===25?'HIDDEN PATH!':value===12?'FAMILIAR FOOTSTEPS':'UNMAPPED ANSWER';
  $('feedback').textContent=value ? `${label} +${value} ft. Pass the phone for the next question.` : 'That answer is not in the vault. Pass the phone; the next question is coming.';
  $('toast').textContent=value?`${label}\n+${value} ft`:label;
  $('toast').classList.add('show');lastToast=performance.now();
}

function updateUI() {
  const now=clockNow();
  const next=phase==='complete'?questions.length:getFriendillionRound(start,end,now,questions.length);
  const valid=next>=0&&next<questions.length;
  const ended=next===questions.length;
  if (round!==next) {
    round=next;answer.value='';answer.blur();
    $('toast').classList.remove('show');
    if (valid) {
      $('step').textContent=`QUESTION ${next+1} / ${questions.length}`;
      $('prompt').textContent=questions[next].prompt;
      $('instruction').textContent='New question, new teammate. Enter one answer before the timer runs out.';
      $('feedback').textContent='Choose thoughtfully — less familiar accepted answers go farther.';
      if (submitted[next]) showFeedback(submitted[next]);
    } else if (ended) {
      $('step').textContent='EXPEDITION COMPLETE';$('prompt').textContent=`Your team reached ${depth} ft!`;
      $('instruction').textContent=inParty?'Look at the TV for final team standings.':'Try another expedition to find hidden answers.';
      $('feedback').textContent='The closet has closed.';
      if (!inParty) $('practice').hidden=false;
    } else {
      $('step').textContent='EXPEDITION LOBBY';$('prompt').textContent='Ready to explore?';
      $('instruction').textContent='One phone per team. Pass it to a different teammate after each question. Unusual accepted answers travel farther.';
      $('feedback').textContent='Your team earns the depth of each accepted answer.';
    }
  }
  const canSubmit=valid&&active&&!submitted[next];
  answer.disabled=!canSubmit;submit.disabled=!canSubmit;
  if (valid) {
    const duration=(end-start)/questions.length;
    const remaining=Math.max(0,start+(next+1)*duration-now);
    $('clock').textContent=String(Math.ceil(remaining/1000)).padStart(2,'0')+' s';
    $('progress').style.width=`${Math.max(0,Math.min(100,100*remaining/duration))}%`;
    $('phase').textContent=!active?'Connection paused':submitted[next]?'Answer locked':'Your turn';
  } else if (ended) {
    $('clock').textContent='END';$('progress').style.width='0%';$('phase').textContent='Final depth';
  } else {
    $('clock').textContent=start&&now<start?String(Math.ceil((start-now)/1000)):'WAIT';
    $('progress').style.width='100%';$('phase').textContent=start&&now<start?'Get ready':inParty?'Waiting for host':'Practice mode';
  }
  $('depth').innerHTML=`${depth} <span>ft</span>`;
  $('zone').textContent=depth<34?'THE BEDROOM':depth<100?'CLOSET ENTRANCE':depth<185?'THE FORGOTTEN RACK':depth<275?'VIOLET TUNNELS':'THE HIDDEN VAULT';
  $('scene-caption').textContent=depth<34?'The bedroom hides a doorway where there should be a wall.':depth<100?'The closet is much bigger on the inside.':depth<185?'Forgotten objects line the violet stone.':depth<275?'The torch is your only guide now.':'You found the impossible depths of the closet.';
}

$('answer-form').addEventListener('submit', event => {
  event.preventDefault();
  const index=getFriendillionRound(start,end,clockNow(),questions.length);
  if (!active||phase!=='running'||index<0||index>=questions.length||index!==round||submitted[index]) return;
  const typed=answer.value.trim();
  if (!typed) { $('feedback').textContent='Enter an answer first.';answer.focus();return; }
  const feet=answerDepth(questions[index],typed);
  submitted[index]={feet};depth+=feet;persist();report();
  answer.blur();showFeedback(submitted[index]);playChime(feet);updateUI();
});

// Original, deterministic pixel scenery. The world is drawn from small tiles,
// so the room transitions naturally into a longer purple cavern as depth grows.
function rect(x,y,w,h,color){ctx.fillStyle=color;ctx.fillRect(Math.floor(x),Math.floor(y),Math.ceil(w),Math.ceil(h));}
function poly(points,color){ctx.fillStyle=color;ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fill();}
function hash(n){let a=Math.imul(n|0,1597334677);a=Math.imul(a^(a>>>16),2246822519);return ((a^(a>>>13))>>>0)/4294967296;}
function ground(x){return 184+Math.round(Math.sin(Math.max(0,x-280)*0.011)*6+Math.sin(Math.max(0,x-280)*0.028)*4);}
function ceiling(x){return 22+Math.round(Math.sin(x*.016)*8+Math.sin(x*.041)*5);}
function shelf(x,y,w){rect(x,y,w,4,'#6d435d');rect(x,y+4,w,3,'#3e2846');rect(x+3,y+7,3,5,'#67405a');rect(x+w-6,y+7,3,5,'#67405a');}
function bottle(x,y){rect(x+4,y,4,3,'#e0d8d0');rect(x+4,y+3,4,7,'#81b8ae');rect(x+2,y+10,8,3,'#7aa5a1');rect(x,y+13,12,16,'#477a80');rect(x+2,y+15,2,12,'#9bc8b9');rect(x+2,y+19,8,6,'#d8d4b8');rect(x,y+28,12,2,'#263f54');}
function pasta(x,y){rect(x,y+4,24,4,'#9aa5ad');rect(x+2,y+2,20,4,'#d6d5c1');for(let i=0;i<12;i++)rect(x+4+hash(i*51)*15,y+hash(i*79)*4,5,2,i%3?'#e9b964':'#c47b41');rect(x+7,y+1,9,1,'#b66043');}
function box(x,y,w,h){rect(x,y,w,h,'#754c50');rect(x+1,y+1,w-2,h-2,'#a16e62');rect(x+1,y+1,w-2,3,'#c99b79');rect(x+w*.46,y,4,h,'#c09a73');rect(x+2,y+h-3,w-4,2,'#583548');}
function shirt(x,y,c){poly([[x+4,y],[x+12,y],[x+18,y+6],[x+14,y+11],[x+12,y+8],[x+12,y+27],[x+4,y+27],[x+4,y+8],[x+2,y+11],[x-2,y+6]],c);rect(x+4,y+25,8,2,'#35213f');rect(x+7,y,3,2,'#4e3b4e');}
function bedroom(){
  rect(0,0,306,H,'#352b45');rect(0,19,306,151,'#936b80');rect(0,20,306,3,'#c395a2');
  for(let x=4;x<300;x+=12)rect(x,26,1,143,'#9d7189');
  for(let i=0;i<200;i++){const x=hash(i*13)*300,y=28+hash(i*29)*137;rect(x,y,2,1,i%2?'#a67a8a':'#8a627b');}
  rect(0,0,306,17,'#20192e');rect(0,12,306,5,'#3b293f');rect(0,167,306,6,'#382438');rect(0,173,306,11,'#785047');
  rect(0,184,306,H-184,'#493346');for(let x=0;x<306;x+=24){rect(x,184,1,H-184,'#2e2134');rect(x+6,191,13,1,'#684956');rect(x+3,210,8,1,'#674656');}
  // Moonlit window and curtains.
  rect(27,34,74,75,'#372838');rect(31,38,66,66,'#121e37');rect(34,41,60,60,'#263b55');rect(36,42,56,37,'#344a67');
  rect(77,48,10,10,'#c3c8cb');rect(75,51,4,7,'#b9bbc9');for(let i=0;i<15;i++)rect(36+hash(i*17)*56,44+hash(i*44)*45,1,1,'#b4a6c6');
  rect(63,38,3,66,'#735568');rect(31,70,66,3,'#735568');rect(26,104,76,5,'#b18882');
  poly([[21,33],[39,33],[36,53],[42,94],[36,113],[18,113],[24,81]],'#735068');poly([[88,33],[104,33],[100,79],[108,112],[91,112],[88,93],[92,60]],'#735068');rect(22,35,4,73,'#9d7186');rect(97,35,3,72,'#9d7186');
  // Bed against the wall, folded quilt and pillow.
  rect(12,124,12,60,'#493144');rect(14,125,8,37,'#a06e61');rect(20,145,99,35,'#80596d');rect(21,144,98,11,'#b4a2ac');rect(27,139,28,8,'#e0c5c1');rect(25,144,29,2,'#a38fa6');
  rect(54,145,65,25,'#59467d');rect(54,145,65,4,'#8973a4');for(let x=59;x<117;x+=9){rect(x,151,1,18,'#715c9a');rect(x+3,157,4,2,'#826696');}rect(20,173,103,6,'#57394d');rect(24,178,5,8,'#472c40');rect(114,178,5,8,'#472c40');
  // Framed art, small bedside table, pasta and bottle inside jokes.
  rect(125,36,45,43,'#33213c');rect(128,39,39,36,'#a27d79');rect(131,42,33,30,'#372f55');poly([[132,70],[143,50],[154,68],[162,56],[164,70]],'#80618d');rect(151,47,5,5,'#efbd86');
  rect(128,136,41,8,'#ac775b');rect(131,144,34,34,'#674352');rect(134,148,28,8,'#8b5b59');rect(145,151,7,2,'#e1b678');rect(134,158,28,15,'#7b4e53');rect(131,177,4,9,'#513345');rect(161,177,4,9,'#513345');bottle(145,105);pasta(123,128);
  // Books and hanging clothes before the closet opens onto stone.
  rect(179,31,54,153,'#33233b');rect(183,35,46,145,'#47324a');shelf(184,79,44);shelf(184,126,44);shelf(184,173,44);
  for(let i=0;i<7;i++){const colors=['#b7807f','#886d8d','#8f9c9a','#c6a17a','#745e92'];const x=186+i*5;rect(x,59+(i%3)*3,4,20-(i%3)*3,colors[i%5]);rect(x,62+(i%3)*3,4,1,'#dbb4a0');}
  box(188,102,22,22);box(205,151,20,21);rect(188,139,14,32,'#8580a0');rect(189,139,12,2,'#c5b6ba');
  // Tall, real doorway: timber frame, open coat rack blending into the cave.
  rect(238,17,68,167,'#2e2038');rect(244,23,62,160,'#171627');rect(250,28,56,153,'#29203f');
  rect(237,17,7,167,'#bd8992');rect(238,18,4,165,'#e0bcae');rect(244,17,62,7,'#a97389');rect(248,25,58,3,'#805267');
  // A closed paneled bedroom door and a pale open door to the violet cave.
  rect(191,41,43,142,'#654c69');rect(194,44,37,139,'#e5bac0');rect(198,50,29,64,'#a782a8');rect(201,53,23,58,'#d5aaba');
  for(let i=0;i<4;i++)rect(202+i*5,57,1,51,'#b78fae');rect(198,132,29,44,'#aa86a4');rect(201,135,23,38,'#d9aeb8');rect(224,118,4,4,'#634e72');
  poly([[244,31],[273,42],[273,183],[244,190]],'#4a3156');poly([[247,35],[269,45],[269,180],[247,186]],'#e7c4c0');poly([[250,46],[266,54],[266,108],[250,110]],'#b18ba9');poly([[252,50],[264,56],[264,105],[252,107]],'#d6b2ba');poly([[250,129],[266,127],[266,174],[250,179]],'#b58ca7');poly([[252,132],[264,131],[264,172],[252,176]],'#d6b2ba');rect(264,116,4,4,'#73516b');
  rect(301,0,5,27,'#493049');rect(301,0,2,27,'#6d4864');
  // The cave ceiling has begun swallowing the bedroom itself.
  for(let i=0;i<39;i++) {const x=i*8,c=12+hash(i*43)*12;rect(x,0,8,c,'#41234f');rect(x,c-3,8,3,'#754282');if(i%7===3)poly([[x,c-2],[x+8,c-2],[x+4,c+15]],'#8a4c92');}
  // Rug on the wooden floor.
  poly([[64,187],[175,187],[194,212],[42,212]],'#7a405d');poly([[71,191],[171,191],[181,208],[54,208]],'#a16476');rect(70,197,105,2,'#cb897c');rect(65,204,113,2,'#67395a');
}
function cave(camera){
  rect(camera,0,W,H,'#24143b');
  const startX=Math.max(296,Math.floor(camera/8)*8),stopX=camera+W+12;
  for(let x=startX;x<stopX;x+=8){
    const k=Math.floor(x/8),g=ground(x),c=ceiling(x),v=hash(k*71);
    rect(x,0,8,c+4,'#40204f');rect(x,c,8,11+v*13,'#643574');rect(x,c+2,8,3,'#93509e');
    rect(x,g-6,8,H-g+6,'#392747');rect(x,g-6,8,4,'#87546f');rect(x,g-2,8,3,'#5e3c62');rect(x,g+4,8,H-g-4,'#2a1c39');
    if(v>.34){rect(x+1,c+27+hash(k*51)*85,6,7,'#38204f');rect(x+1,c+27+hash(k*51)*85,3,1,'#70417d');}
    if(hash(k*71+8)>.7){rect(x+2,g+8+hash(k*22)*20,5,2,'#6b405f');rect(x+3,g-7,3,2,'#b17885');}
    if(k%7===2){poly([[x,c+3],[x+10,c+4],[x+7,c+23],[x+3,c+13]],'#9250a1');rect(x+2,c+4,2,8,'#cc79ce');}
    if(k%11===5){poly([[x,g-6],[x+4,g-21],[x+9,g-13],[x+12,g-6]],'#a75ac4');rect(x+4,g-18,1,10,'#e3a2ea');}
  }
  // Layered rock pillars, racks, and belongings embedded in the impossible cave.
  const section=Math.max(0,Math.floor((camera-100)/128));
  for(let j=section;j<section+5;j++){
    const x=325+j*128,g=ground(x),h=hash(j*43),y=58+hash(j*66)*22;
    poly([[x-19,48],[x+5,40],[x+18,59],[x+11,129],[x+22,g-7],[x-15,g-7],[x-8,101]],'#30213f');
    rect(x-5,y,26,2,'#54305d');rect(x+19,y,3,72,'#4f3155');
    if(j===0){rect(x-14,63,112,3,'#ae868b');for(let i=0;i<6;i++){const sx=x-9+i*18;rect(sx+5,66,2,5,'#ba9fad');shirt(sx,72,['#a07b95','#ceaca7','#ae465c','#7b896c','#5b6d9c','#a65985'][i]);}box(x+12,g-25,23,19);pasta(x+50,g-10);bottle(x+81,g-36);}
    else if(j%3===0){shelf(x-4,y+14,40);bottle(x+5,y-16);box(x+23,y-2,11,15);shelf(x-4,y+49,40);pasta(x+3,y+40);}
    else if(j%3===1){rect(x-7,y,43,3,'#856078');shirt(x,y+5,'#6d5c83');shirt(x+17,y+5,'#9a677b');box(x+12,g-26,21,20);}
    else{box(x-2,g-26,25,19);box(x+20,g-18,16,12);poly([[x+6,y+7],[x+16,y-8],[x+24,y+8],[x+17,y+29],[x+9,y+22]],'#714789');rect(x+15,y-3,2,15,'#ba83d4');}
    if(h>.55){rect(x+40,g-28,3,13,'#8d6d8a');rect(x+37,g-16,11,3,'#5b3b64');}
  }
}
function explorer(x,y,time,moving){
  const gait=moving?Math.floor(time*9)%2:0;
  rect(x-13,y+1,30,3,'#170d23');
  // Hood, face, scarf, coat, boots and independently flickering torch.
  rect(x-8,y-34,14,12,'#302337');rect(x-5,y-37,11,4,'#382730');rect(x-9,y-33,15,7,'#402936');rect(x-7,y-32,12,9,'#342537');rect(x-10,y-35,4,4,'#382730');
  rect(x+2,y-30,7,7,'#dfaa86');rect(x+6,y-29,2,2,'#4b273c');rect(x-4,y-23,15,4,'#b93652');
  rect(x-8,y-19,17,11,'#b83c53');rect(x-7,y-18,4,11,'#e6616c');rect(x-8,y-8,7,7+gait*2,'#34446c');rect(x+2,y-8,7,9-gait*2,'#3a5381');
  rect(x-9-gait*2,y-1,8,3,'#29223b');rect(x+2+gait*2,y-1,8,3,'#29223b');rect(x-9-gait*2,y+1,8,1,'#d4b6ac');rect(x+2+gait*2,y+1,8,1,'#d4b6ac');
  rect(x-13,y-19,5,12,'#a06a55');rect(x-14,y-17,2,7,'#d69c67');rect(x+7,y-18,11,4,'#d44b61');rect(x+17,y-19,4,5,'#d6a183');
  rect(x+19,y-37,3,20,'#b38258');rect(x+18,y-37,5,5,'#d7a66b');
  const flicker=Math.floor(hash(Math.floor(time*12))*3);poly([[x+17,y-37],[x+16,y-43],[x+20,y-48-flicker],[x+25,y-43],[x+24,y-37]],'#e36d48');poly([[x+19,y-37],[x+18,y-43],[x+22,y-45-flicker],[x+23,y-39]],'#ffbd64');rect(x+20,y-41,2,5,'#ffec9c');
  for(let i=0;i<5;i++){const a=(time*14+i*7)%29;rect(x+18+hash(i*11+Math.floor(time))*9,y-42-a,1,1,i%2?'#ffbd73':'#b07580');}
}
function draw(timestamp){
  const dt=Math.min(.07,(timestamp-lastTime)/1000);lastTime=timestamp;
  visualDepth=reducedMotion?depth:visualDepth+(depth-visualDepth)*Math.min(1,dt*2.9);
  if(Math.abs(depth-visualDepth)<.03)visualDepth=depth;
  const x=270+visualDepth*5, y=x<300?184:ground(x), camera=Math.max(0,Math.round(x-142)), time=timestamp/1000;
  ctx.save();ctx.translate(-camera,0);cave(camera);if(camera<306)bedroom();
  // The warm torch reveals the nearby painted pixels; the rest remains purple.
  const darkness=ctx.createRadialGradient(x+20,y-41,12,x+20,y-41,210);
  darkness.addColorStop(0,'rgba(12,6,24,0)');darkness.addColorStop(.27,'rgba(12,6,24,.07)');darkness.addColorStop(.68,'rgba(12,6,24,.39)');darkness.addColorStop(1,'rgba(12,6,24,.72)');
  ctx.fillStyle=darkness;ctx.fillRect(camera,0,W,H);
  const glow=ctx.createRadialGradient(x+20,y-42,3,x+20,y-42,75+Math.sin(time*7)*4);
  glow.addColorStop(0,'rgba(255,164,82,.25)');glow.addColorStop(.42,'rgba(233,112,66,.13)');glow.addColorStop(1,'rgba(255,150,60,0)');ctx.fillStyle=glow;ctx.fillRect(camera,0,W,H);
  ctx.save();ctx.translate(Math.round(x),Math.round(y));ctx.scale(1.45,1.45);explorer(0,0,time,Math.abs(depth-visualDepth)>.2);ctx.restore();ctx.restore();
  if(lastToast&&timestamp-lastToast>2800)$('toast').classList.remove('show');
  requestAnimationFrame(draw);
}
setInterval(updateUI,100);updateUI();requestAnimationFrame(draw);
