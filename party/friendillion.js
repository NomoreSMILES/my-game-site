import {drop,stopDrop} from './descent.js?v=stride1';
import {deck,match,deckControls} from './expedition.js?v=timer10';
import {attachSuggestion} from './suggestions.js';
import {mountScene} from './closet.js?v=stride1';
import {badge,tiers} from './relics.js?v=noodles11';
import { FRIENDILLION_QUESTIONS as standard, getFriendillionRound } from './friendillion-questions.js?v=4';

const $ = id => document.getElementById(id);
const canvas = $('world'), ctx = canvas.getContext('2d');
ctx.imageSmoothingEnabled = false;
const W = canvas.width, H = canvas.height;
const embedded = window.parent !== window;
const partyOrigin = new URLSearchParams(location.search).get('partyOrigin');
const inParty = embedded && partyOrigin === location.origin;
let questions=inParty?standard:deck();
let previewSteps=0,previewCount=0;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const answer = $('answer'), submit = $('submit');
let phase = 'lobby', active = false, start = 0, end = 0, offset = 0;
let challengeId = '', team = '', depth = 0, visualDepth = 0, round = -2, submitted = {};
const clearHint=attachSuggestion(answer,()=>questions[round]);
let lastToast = 0, soundOn = false, audio = null, lastTime = performance.now();
const clockNow = () => Date.now() + offset;
const send = message => { if (inParty) parent.postMessage(message, partyOrigin); };
function announceReady() { send({type:'party-ready'}); }
function storageKey() { return `friendillion-v2:${challengeId}:${team}`; }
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
  const preview=$('previews');
  preview.hidden=false;
  $('practice').textContent='Start practice · '+questions.length+' questions';
  for(const [points,name,hue] of tiers){
    const b=document.createElement('button');
    b.type='button';b.textContent=name+' +'+points;
    b.style.cssText='margin:4px;background:#171329;color:'+hue+';border:1px solid '+hue;
    b.onclick=()=>{
      canvas.scrollIntoView({block:'center'});
      drop(canvas,{points,answer:['No answer','Spaghetti','Ravioli','Fusilli','Orecchiette','Rotini'][tiers.findIndex(a=>a[0]===points)]},previewSteps+=points,0,n=>{previewCount=n});
      playChime(points);
    };
    preview.append(b);
  }
  const controls=document.createElement('div');
  preview.append(controls);
  deckControls(controls,()=>{
    questions=deck();
    $('practice').textContent='Start practice · '+questions.length+' questions';
  });
  $('phase').textContent = 'Practice mode';
  $('practice').addEventListener('click', () => {
    stopDrop(canvas);preview.hidden=true;previewSteps=0;phase='running';active=true;offset=0;start=Date.now()+3000;end=start+questions.length*15000;
    challengeId='practice-'+Date.now();team='practice';depth=visualDepth=0;submitted={};round=-2;
    $('practice').hidden=true;updateUI();
  });
} else announceReady();

function playChime(value) {
  if (!soundOn || !audio) return;
  const t = audio.currentTime;
  const notes = value >= 75 ? [440,554,659,880] : value ? [330,440,554] : [185,139];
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
  $('feedback').textContent=value?'Pass the phone to the next teammate.':'No match in the answer bank. Pass the phone.';
  $('toast').innerHTML=badge(value);
  $('toast').classList.add('show');
}

function updateUI() {
  const now=clockNow();
  const next=phase==='complete'?questions.length:getFriendillionRound(start,end,now,questions.length);
  const valid=next>=0&&next<questions.length;
  const ended=next===questions.length;
  if (round!==next) {
    clearHint();round=next;answer.value='';answer.blur();
    $('toast').classList.remove('show');
    if (valid) {
      $('step').textContent=`QUESTION ${next+1} / ${questions.length}`;
      $('prompt').textContent=questions[next].prompt;
      $('instruction').textContent='New question, new teammate. Enter one answer before the timer runs out.';
      $('feedback').textContent='Choose thoughtfully — less familiar accepted answers go farther.';
      if (submitted[next]) showFeedback(submitted[next]);
    } else if (ended) {
      $('step').textContent='EXPEDITION COMPLETE';$('prompt').textContent=`Your team reached ${depth} steps!`;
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
  if(!canSubmit)clearHint();answer.disabled=!canSubmit;submit.disabled=!canSubmit;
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
  const visibleSteps=phase==='lobby'&&previewSteps?previewCount:depth;
  $('depth').innerHTML=`${visibleSteps} <span>steps</span>`;
  $('zone').textContent=visibleSteps<34?'THE BEDROOM':visibleSteps<100?'CLOSET ENTRANCE':visibleSteps<185?'THE FORGOTTEN RACK':visibleSteps<275?'VIOLET TUNNELS':'THE HIDDEN VAULT';
  $('scene-caption').textContent=visibleSteps<34?'The bedroom hides a doorway where there should be a wall.':visibleSteps<100?'The closet is much bigger on the inside.':visibleSteps<185?'Forgotten objects line the violet stone.':visibleSteps<275?'The torch is your only guide now.':'You found the impossible depths of the closet.';
}

$('answer-form').addEventListener('submit', event => {
  event.preventDefault();
  const index=getFriendillionRound(start,end,clockNow(),questions.length);
  if (!active||phase!=='running'||index<0||index>=questions.length||index!==round||submitted[index]) return;
  const typed=answer.value.trim();
  if (!typed) { $('feedback').textContent='Enter an answer first.';answer.focus();return; }
  const feet=match(questions[index],typed);
  drop(canvas,{points:feet,answer:typed},depth+feet);
  submitted[index]={feet};depth+=feet;persist();report();
  answer.blur();showFeedback(submitted[index]);playChime(feet);updateUI();
});


$('tiers').innerHTML=tiers.map(([n])=>badge(n)).join('');
mountScene(canvas,()=>previewSteps||depth);
setInterval(updateUI,100);updateUI();
