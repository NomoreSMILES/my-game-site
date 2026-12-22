import {premiere,preload,poster,enableMusic,soundButton,lengthMs} from './premiere.js?v=stride1';
import {installGeo,geoEditor,validateGeo,geoChallenge,advanceGeo,createGeo} from './atlas.js?v=curtain1';
import {joinCard} from './join-card.js';
import {createFinal,advance} from '../finale.js?v=stride1';
import {deck,deckControls} from '../expedition.js?v=timer10';
import {mountArtist} from './artist.js?v=studio1';
let stopArtist=null;
import {mountScene} from '../closet.js?v=stride1';
import {tiers,badge} from '../relics.js?v=noodles11';
import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
import { getAuth, onAuthStateChanged, signInAnonymously, signInWithEmailAndPassword, signOut } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import { getDatabase, ref, onValue, get, set, update, runTransaction } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js';
import { firebaseConfig } from './firebase-config.js';
import { starterBank } from "./questions.js?v=arcade4";
import { FRIENDILLION_QUESTIONS, getFriendillionRound } from "../friendillion-questions.js?v=4";
const app = document.querySelector('#app'), status = document.querySelector('#status');
const params = new URLSearchParams(location.search), mode = params.get('mode') || 'home';
const room = (params.get('room') || '').toUpperCase();
const validRoom = /^[A-Z0-9]{8}$/.test(room);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
}[c]));
const money = v => '$' + Number(v || 0).toLocaleString();
const url = (m, r = room) => {
  const u = new URL('./', location.href);
  u.searchParams.set('mode', m);
  if (r)
    u.searchParams.set('room', r);
  return u.href;
};
const gameUrl = v => {
  const u = new URL(v, location.href);
  if (!['https:', 'http:'].includes(u.protocol) || u.origin !== location.origin)
    throw Error('Game/media must use the same website origin.');
  return u;
};

function button(text, fn, disabled = false) {
  const b = document.createElement('button');
  b.textContent = text;
  b.disabled = disabled;
  b.onclick = async () => {
    b.disabled = true;
    try {
      await fn();
    }
    catch (e) {
      alert(e.message || e);
    }
    finally {
      if (b.isConnected)
        b.disabled = disabled;
    }
  };
  return b;
}

function el(id) {
  return document.getElementById(id);
}

function readBank() {
  try {
    const saved = validateBank(JSON.parse(localStorage.getItem("party-bank")));
    // Upgrade only the original sample tile. Leave custom questions intact.
    const category = saved[0].categories[4];
    const sample = category.clues[0];
    if (category.name === "MoreSmiles Arcade"
      && sample.prompt === "Tap Rush — test the live leaderboard!"
      && sample.answer === "Highest score wins"
      && sample.arcade?.url === "demo.html"
      && sample.arcade.seconds === 30 && !sample.media) {
      category.clues[0] = structuredClone(starterBank[0].categories[4].clues[0]);
    }
    const pebble = category.clues[1];
    if (category.name === "MoreSmiles Arcade"
      && pebble.value === 400
      && pebble.prompt === "Replace this clue: MoreSmiles Arcade 2"
      && pebble.answer === "Replace this answer"
      && !pebble.arcade && !pebble.media) {
      category.clues[1] = structuredClone(starterBank[0].categories[4].clues[1]);
    }
    // Upgrade untouched arcade placeholders without replacing edited questions.
    if (category.name === "MoreSmiles Arcade") {
      for (let i = 2; i < 5; i++) {
        const clue = category.clues[i];
        if (clue?.value === 200 * (i + 1)
          && clue.prompt === "Replace this clue: MoreSmiles Arcade " + (i + 1)
          && clue.answer === "Replace this answer" && !clue.arcade && !clue.media) {
          category.clues[i] = structuredClone(starterBank[0].categories[4].clues[i]);
        }
      }
    }
    return saved;
  }
  catch {
    return structuredClone(starterBank);
  }
}

function validateBank(b) {
  if (!Array.isArray(b) || b.length !== 2)
    throw Error('Two rounds required.');
  b.forEach((r, ri) => {
    if (r.categories?.length !== 5)
      throw Error('Round '+(ri+1)+' needs five categories. Found '+(r.categories?.length??0)+'.');
    r.categories.forEach(c => {
      if (typeof c.name !== 'string' || !c.name.trim() || c.clues?.length !== 5)
        throw Error('Each category needs a name and five clues.');
      c.clues.forEach((q, i) => {
        if (q.value !== (ri * 5 + i + 1) * 200 || typeof q.prompt !== 'string' || typeof q.answer !== 'string')
          throw Error('Check '+c.name+' in Round '+(ri+1)+', clue '+(i+1)+'. Expected $'+((ri*5+i+1)*200)+' and text for prompt and answer.');
        if(q.artist!==undefined && (typeof q.artist!=='boolean'||(q.artist&&(q.arcade||q.media||!q.answer.trim()))))
          throw Error('Check '+c.name+' drawing clue '+(i+1)+'. Use artist: true, a private answer and no media or arcade.');
        if(q.geography!==undefined)validateGeo(q);
        if (q.arcade) {

    gameUrl(q.arcade.url);

    if (!Number.isInteger(q.arcade.seconds) ||
        q.arcade.seconds < 10 ||
        q.arcade.seconds > 180)
        throw Error('Arcade duration: 10–180 seconds.');

    const limit = q.arcade.maxPlayersPerTeam ?? 0;

    if (!Number.isInteger(limit) ||
        limit < 0 ||
        limit > 20)
        throw Error('Player limit must be 0–20.');

    q.arcade.maxPlayersPerTeam = limit;
}
        if (q.media) {
          gameUrl(q.media.url);
          if (!['image', 'audio', 'video'].includes(q.media.type))
            throw Error('Unknown media type.');
        }
      });
    });
  });
  return b;
}
let bank = installGeo(readBank()), db, auth, user, rr, offset = 0, connected = false, state = null;
const now = () => Date.now() + offset;
const teams = () => Object.entries(state?.teams || {});
// Support the legacy {uid, score} record without counting its fields as players.
function teamPlayers(record, teamId) {
  if (!record || typeof record !== "object") return [];
  const validScore = score => Number.isInteger(score) && score >= 0 && score <= 1000000;
  const players = new Map();
  if (typeof record.uid === "string" && validScore(record.score)) {
    players.set(record.uid, { uid: record.uid, score: record.score, teamId });
  }
  for (const [uid, player] of Object.entries(record)) {
    if (!player || typeof player !== "object" || player.uid !== uid || !validScore(player.score)) continue;
    const previous = players.get(uid);
    players.set(uid, { uid, score: Math.max(previous?.score ?? 0, player.score), teamId });
  }
  return [...players.values()];
}

function individualEntries(roomState = state) {
  const challengeId = roomState?.challenge?.id;
  const data = roomState?.entries?.[challengeId] || {};
  return Object.entries(data).flatMap(([teamId, record]) =>
    teamPlayers(record, teamId));
}

function rankedTeams(roomState = state) {
    const results = {};

    for (const player of individualEntries(roomState)) {

        if (!roomState?.teams?.[player.teamId])
            continue;

        if (!results[player.teamId]) {
            results[player.teamId] = {
                score: 0,
                playerCount: 0
            };
        }

        const team = results[player.teamId];

        team.score = Math.max(
            team.score,
            player.score || 0
        );

        team.playerCount++;
    }

    return Object.entries(results).sort(
        (a, b) => b[1].score - a[1].score
    );
}

const entries = () => rankedTeams(state);
const teamName = id => state?.teams?.[id]?.name || id;

function scores() {
  return `<div class="scores">${teams().map(([id, t]) => `<div class="score">${esc(t.name)}<strong>${money(t.score)}</strong></div>`).join('')}</div>`;
}

function leaderboard() {

    const challenge = state.challenge;
    const players = entries();

    if (challenge?.phase === "lobby" &&
        waitsForReady(challenge)) {

        return teams().map(([id, team]) => {

            const count =
                players.find(([teamId]) =>
                    teamId === id
                )?.[1]?.playerCount || 0;

            return `
                <div class="rank">
                    <span>${esc(team.name)}</span>
                    <strong>
                        ${count > 0
                            ? `${count} ready`
                            : "Waiting..."}
                    </strong>
                </div>
            `;

        }).join("");
    }

    return players.map(([id, team]) => `
        <div class="rank">
            <span>
                ${esc(teamName(id))}
                <small>
                    · ${team.playerCount}
                    ${team.playerCount === 1
                        ? "player"
                        : "players"}
                </small>
            </span>

            <strong>
                ${arcadeScore(challenge, team.score)}
            </strong>
        </div>
    `).join("") ||
    '<p class="muted">Waiting for players...</p>';
}

function board() {
  const r = state.round || 0, cats = state.board?.[r] || [];
  let html = `<div class="board ${r === 1 ? 'green' : ''}">`;
  for (let i = 0; i < 5; i++)
    html += `<div class="tile category">${esc(cats[i])}</div>`;
  for (let row = 0; row < 5; row++)
    for (let col = 0; col < 5; col++) {
      const k = `${r}-${col}-${row}`, used = !!state.used?.[k];
      html += `<${mode === 'host' ? 'button' : 'div'} class="tile ${used ? 'used' : ''}" ${mode === 'host' ? `data-key="${k}" ${used ? 'disabled' : ''}` : ''}>${used ? '' : money((r * 5 + row + 1) * 200)}</${mode === 'host' ? 'button' : 'div'}>`;
    }
  return html + '</div>';
}

function addTimeControls(row,item,arcade=false){
  for(const seconds of [10,30]){
    row.append(button('+'+seconds+' seconds',()=>runTransaction(rr,s=>{
      const q=arcade?s?.challenge:s?.clue;
      if(!q||s.screen!==(arcade?'arcade':'clue'))return;
      if(arcade){
        if(q.id!==item.id||q.phase!=='running'||q.key==='final')return;
      }else if(q.key!==item.key||q.revealed||q.artId)return;
      q.endAt=Math.max(now(),q.endAt||0)+seconds*1000;
      return s;
    },{applyLocally:false})));
  }
}
function renderClue(c) {
  let media = '';
  if (c.media) {
    try {
      const asset=gameUrl(c.media.url);
      if(/^\/party\/2026%20in%20review\/(400\.mp4|600\.png|1000\.png)$/i.test(asset.pathname)){
        asset.pathname=asset.pathname.replace(/400\.mp4$/i,'400.MP4');
        asset.searchParams.set('v','web2');
      }
      const u=esc(asset.href);
      if (c.media.type === 'image')
        media = `<img class="clue-media" src="${u}" alt="Clue image">`;
      if (c.media.type === 'audio')
        media = `<audio controls src="${u}"></audio>`;
      if (c.media.type === 'video')
        media = `<video controls playsinline preload="auto" style="max-width:100%;max-height:60vh" src="${u}"></video>`;
    }
    catch {
      media = '<p>Media unavailable.</p>';
    }
  }
  return `<div id="question-time" style="text-align:center;font-size:clamp(22px,4vh,48px);color:#ffcf62;font-weight:700"></div><div class="clue">${esc(c.revealed ? c.answer : c.prompt)}</div>${media}`;
}

function challengeView() {
  const c = state.challenge;
  return `<h2>${esc(c.title)} • ${money(c.value)}</h2><p>Room: <strong>${esc(room)}</strong> · <a href="${esc(url('join'))}">Join challenge</a></p><div class="clock" id="clock">--:--</div>${c.key === "final" ? '<div class="panel"><h2 id="friendillion-prompt">Waiting for host</h2><p id="friendillion-round">Pass one phone per team to a new player after each question.</p></div>' : ''}<div id="rankings">${leaderboard()}</div>${c.phase === 'complete' ? `<h2>${c.winner ? esc(teamName(c.winner)) + ' wins!' : 'Challenge closed — no award'}</h2>` : ''}`;
}

let tvId='', tvScores=new Map(), latest=new Map();
function displayFinal(c){
 const rows=entries();
 if(tvId!==c.id || !el('tvScene')){
   tvId=c.id;tvScores.clear();latest.clear();
   app.classList.add('showcase');
   app.innerHTML='<div class="banner"><h1>Final Jeopardy</h1><div class="clock" id="clock"></div></div><div id="friendillion-round"></div><h2 id="friendillion-prompt"></h2><div class="theatre"><canvas id="tvScene" width="1672" height="941"></canvas><div id="standings"></div></div><h2 id="outcome"></h2>';
   mountScene(el('tvScene'),()=>entries()[0]?.[1]?.score||0);
 }
 const order=c.phase==='lobby'?teams().map(([id])=>[id,rows.find(([k])=>k===id)?.[1]]):rows;
 el('standings').innerHTML=order.map(([id,t])=>{
    const value=t?.score||0;
    if(tvScores.has(id)&&value>tvScores.get(id))latest.set(id,badge(value-tvScores.get(id)));
    tvScores.set(id,value);
    return '<section class="standing"><div><span>'+esc(teamName(id))+'</span><strong>'+(c.phase==='lobby'?(t?'Ready':'Waiting'):value+' steps')+'</strong></div>'+(latest.get(id)||'')+'</section>';
 }).join('');
 el('outcome').textContent=c.phase==='complete'?(c.winner?teamName(c.winner)+' wins '+money(c.value)+'!':'No award'):c.phase==='lobby'?'Join room '+room+' · One phone per team':'';
 tick();
}
function renderDisplay() {
  if(state?.screen==='arcade'&&state.challenge?.key==='final')return displayFinal(state.challenge);
  app.classList.remove('showcase');
  if (!state) {
    app.innerHTML = '<p>Waiting for room…</p>';
    return;
  }
  if(state.screen==='board' && state.showJoin===true){
    app.replaceChildren(joinCard(url('join'),room,true));
    return;
  }
  let inner = state.screen === 'clue' && state.clue ? renderClue(state.clue) : state.screen === 'arcade' && state.challenge ? challengeView() : board();
  app.innerHTML = `<h1>More Smiles Jeopardy</h1><p>Round ${(state.round || 0) + 1} · Room ${esc(room)}</p>${inner}${scores()}`;
  if(state.screen==='board'&&!state.used?.final)soundButton(app);
  tick();
}

function renderHost() {
  if (!state)
    return;
  const c = state.challenge, q = state.clue;
  app.innerHTML = `<h1>Host controller</h1><p>Room <strong>${esc(room)}</strong> · <a target="_blank" rel="noopener" href="${esc(url('display'))}">Open TV display</a> · <a target="_blank" rel="noopener" href="${esc(url('join'))}">Player link</a></p><div id="nav" class="row"></div>${scores()}<div id="controls" class="panel"></div><div id="extra"></div>`;
  const nav = el('nav'), controls = el('controls'), extra = el('extra');
  nav.append(button('Round 1', () => update(rr, { round: 0 }), state.screen !== 'board'), button('Round 2', () => update(rr, { round: 1 }), state.screen !== 'board'));
  nav.append(button('Final Jeopardy', openFinal, state.screen !== 'board' ||
    state.round !== 1 ||
    !!state.used?.final));
  if (state.screen === 'board') {
    const visible=state.showJoin===true;
    nav.prepend(button(visible?'Hide QR on both screens':'Show QR on both screens',()=>runTransaction(rr,s=>{
      if(!s||s.screen!=='board')return;
      s.showJoin=!visible;
      return s;
    })));
    if(visible)controls.before(joinCard(url('join'),room,false));
    controls.innerHTML = board();
    controls.querySelectorAll('[data-key]').forEach(b => b.onclick = async () => {
      try {
        await choose(b.dataset.key);
      }
      catch (e) {
        alert(e.message);
      }
    });
  }
  if (state.screen === 'clue' && q) {
    const [r, col, row] = q.key.split('-').map(Number), local = bank[r]?.categories[col]?.clues[row];
    controls.innerHTML = `<h2>${money(q.value)} clue</h2><p>${esc(q.prompt)}</p><p>Private answer: <strong>${esc(local?.answer || 'Load the original question bank')}</strong></p><div class="row" id="clue-buttons"></div>`;
    if(!q.revealed){
      const timer=document.createElement('strong');
      timer.id='question-time';
      el('clue-buttons').append(timer);
      addTimeControls(el('clue-buttons'),q);
    }
    el('clue-buttons').append(button('Reveal on TV', () => update(ref(db, `rooms/${room}/clue`), { revealed: true, answer: local.answer }), !local || q.revealed), button('No correct answer / finish', () => finishClue(null, 0)));
    for (const [id, t] of teams()) {
      const d = document.createElement('div');
      d.className = 'row';
      d.append(document.createTextNode(t.name + ' '), button('+' + money(q.value), () => finishClue(id, q.value)), button('−' + money(q.value), () => adjust(id, -q.value)));
      extra.append(d);
    }
  }
  if (state.screen === 'arcade' && c) {
    controls.innerHTML = challengeView();
    if(c.key==='final'){
      const key=document.createElement('details');
      key.innerHTML='<summary>Host scoring guide</summary><div class="tiers">'+tiers.map(([n])=>badge(n)).join('')+'</div>';
      extra.append(key);
    }
    const row = document.createElement('div');
    row.className = 'row';
    controls.append(row);
    if (c.phase === 'lobby') {
      row.append(button('Start (3 second countdown)', startChallenge, entries().length === 0), button('Cancel', () => closeChallenge(null, true)));
    }
    if (c.phase === 'running') {
      addTimeControls(row,c,true);
      const sorted = entries(), unique = sorted.length > 0 && (sorted.length === 1 || sorted[0][1].score > sorted[1][1].score);
      row.append(button('Close & award top score', () => closeChallenge('AUTO'), now() < c.endAt || !unique));
      if (!unique) {
        const p = document.createElement('p');
        p.textContent = 'Tie or no score: choose a winner manually after the timer, or close with no award.';
        controls.append(p);
      }
      for (const [id] of sorted)
        row.append(button('Award ' + teamName(id), () => closeChallenge(id), now() < c.endAt));
      row.append(button('Close without award', () => closeChallenge(null), now() < c.endAt));
    }
    if (c.phase === 'complete')
      row.append(button('Back to board', () => update(rr, { screen: 'board' })));
    tick();
  }
  const details = document.createElement('details');
  details.innerHTML = '<summary>Manual score correction</summary>';
  for (const [id, t] of teams()) {
    const d = document.createElement('div');
    d.className = 'row';
    d.append(document.createTextNode(t.name + ' '), button('+100', () => adjust(id, 100)), button('−100', () => adjust(id, -100)));
    details.append(d);
  }
  extra.append(details);
}

async function choose(key) {
  const [r, c, i] = key.split('-').map(Number), q = bank[r].categories[c].clues[i];
  await runTransaction(rr, s => {
    if (!s || s.screen !== 'board' || s.round !== r || s.used?.[key])
      return;
    delete s.showJoin;
    if(q.geography){
      s.challenge=geoChallenge(q,key);
      s.screen='arcade';
    }else if (q.arcade) {
      s.challenge = {
        id: crypto.randomUUID(),
        key,
        title: q.prompt,
        value: q.value,
        url: gameUrl(q.arcade.url).href,
        seconds: q.arcade.seconds,
        phase: 'lobby',
        maxPlayersPerTeam:
    q.arcade.maxPlayersPerTeam ?? 0,
      };
      s.screen = 'arcade';
    }
    else {
      s.clue = {
        key,
        value: q.value,
        prompt: q.prompt,
        revealed: false,
        ...(q.artist ? { artId: crypto.randomUUID() } : {}),
        ...(q.media ? { media: q.media } : {})
      };
      s.screen = 'clue';
    }
    return s;
  });
}

let filmId='',stopFilm;
function syncOpening(c){
  if(!c?.introAt||c.phase!=='lobby'||c.key!=='final'||now()-c.introAt>=lengthMs){
    stopFilm?.();stopFilm=null;filmId='';return;
  }
  if(filmId===c.id)return;
  stopFilm?.();filmId=c.id;
  stopFilm=premiere({at:c.introAt,now,music:mode==='display',
    skip:mode==='host'?()=>runTransaction(rr,s=>{
      if(s?.challenge?.id!==c.id||s.challenge.phase!=='lobby')return;
      delete s.challenge.introAt;
      return s;
    }):null});
}
async function openFinal() {
  const introAt=now()+500;
  const count=deck().length;
  const challengeId = crypto.randomUUID();
  await runTransaction(rr, s => {
    if (!s ||
      s.screen !== 'board' ||
      s.round !== 1 ||
      s.used?.final) {
      return;
    }
    delete s.showJoin;
    s.challenge = {
      id: challengeId,
      introAt, key: 'final', hostJudged:true, index:0,
      title: 'FINAL JEOPARDY · FRIENDILLION',
      value: 5000,
      url: gameUrl('friendillion.html').href,
      count,seconds: count*15,
      maxPlayersPerTeam: 1,
      phase: 'lobby'
    };
    s.screen = 'arcade';
    return s;
  });
}

async function adjust(id, n) {
  await runTransaction(ref(db, `rooms/${room}/teams/${id}/score`), s => (s || 0) + n);
}

async function finishClue(id, n) {
  const key = state.clue.key;
  await runTransaction(rr, s => {
    if (s?.screen !== 'clue' || s.clue?.key !== key || s.used?.[key])
      return;
    if (id)
      s.teams[id].score += n;
    s.used = { ...s.used, [key]: true };
    s.screen = 'board';
    return s;
  });
}

function countTeamPlayers(challengeId, id) {
  return teamPlayers(state?.entries?.[challengeId]?.[id], id).length;
}

function maxPlayersPerTeam(challenge) {

    if (challenge?.key === "final")
        return 1;

    return challenge?.maxPlayersPerTeam ?? 0;
}
function canStart(roomState) {

    const challenge = roomState?.challenge;

    if (challenge?.phase !== "lobby")
        return false;

    const players = rankedTeams(roomState);

    if (waitsForReady(challenge)) {

        return Object.keys(
            roomState.teams || {}
        ).every(id =>
            players.some(([teamId]) =>
                teamId === id
            )
        );
    }

    return players.length > 0;
}

async function startChallenge() {
  const id = state.challenge.id;
  const allowMissing = !canStart(state);
  if (allowMissing && !confirm("Some teams are still waiting. Start with only the ready teams?"))
    return;
  await runTransaction(rr, current => {
    if (current?.challenge?.id !== id || current.challenge.phase !== "lobby")
      return;
    if (!allowMissing && !canStart(current))
      return;
    const startAt = Math.round(now() + 3000);
    current.challenge = {
      ...current.challenge,
      phase: "running",
      startAt,
      endAt: startAt + current.challenge.seconds * 1000
    };
    return current;
  });
}

async function closeChallenge(winner, cancel = false) {
  const id = state.challenge.id;
  await runTransaction(rr, s => {
    const c = s?.challenge;
    if (!c || c.id !== id || c.phase === 'complete')
      return;
    if (cancel) {
      if (c.phase !== 'lobby')
        return;
      s.screen = 'board';
      s.challenge = null;
      return s;
    }
    if (c.phase !== 'running' || now() < c.endAt)
      return;
    let selected = winner;
    if (selected === 'AUTO') {
      const ranked = rankedTeams(s);
      if (!ranked.length || (ranked.length > 1 && ranked[0][1].score === ranked[1][1].score))
        return;
      selected = ranked[0][0];
    }
    if (selected &&
    !rankedTeams(s).some(
        ([teamId]) => teamId === selected
    ))
    return;
    if (selected)
      s.teams[selected].score += c.value;
    s.used = { ...s.used, [c.key]: true };
    s.challenge = {
      ...c,
      phase: 'complete',
      winner: selected || ''
    };
    return s;
  });
}
let frame = null;
let frameOrigin = "";
let currentChallenge = "";
let selectedTeam = "";
let pendingTeam = "";
let ready = false;
let lastActive = null;
let lastFinalState = "";
let best = 0;
let sent = 0;
let writing = false;
let scoreError = "";
let loadTimeout;

function initJoin() {
  app.innerHTML = `
  <h1>Arcade challenge</h1>
  <div id="join-info" class="panel"></div>
  <div id="slots" class="row"></div>
  <p id="my-status" role="status"></p>
  <div id="game-frame"></div>
  <div id="join-ranks"></div>
 `;
}

function waitsForReady(challenge) {
  return challenge?.key === "final" || isUnityGame(challenge);
}

function isUnityGame(challenge) {

    const unityGames = [

        "/spacegame.html",

        "/PebblePlatformer.html",

        "/MopOrDrop.html",

        "/FishyBuisness.html",

        "/DeliveryDillemmas.html",

        "/MeteorMinerGame.html"

    ];

    const path = gameUrl(
        challenge.url
    ).pathname;

    return unityGames.includes(path);
}

function arcadeScore(challenge, score) {

    const path = gameUrl(
        challenge.url
    ).pathname;

    const number = Number(score);

    switch (path) {

        case "/PebblePlatformer.html":

            return (number / 10).toFixed(1) + " m";

        case "/MopOrDrop.html":

            return number.toLocaleString() +
                (number === 1 ? " mess" : " messes");

        case "/FishyBuisness.html":

            return number.toLocaleString() +
                (number === 1 ? " order" : " orders");

        case "/DeliveryDillemmas.html":

            return number.toLocaleString() +
                (number === 1 ? " delivery" : " deliveries");

        case "/MeteorMinerGame.html":

            return number.toLocaleString() +
                " ore points";

        case "/party/friendillion.html":
        case "/party/friendilion.html":

            return number.toLocaleString() +
                " steps";

        default:

            return number.toLocaleString();
    }
}

function clearGame() {
  clearTimeout(loadTimeout);
  frame = null;
  pendingTeam = "";
  selectedTeam = "";
  best = sent = 0;
  ready = false;
  lastActive = null;
  lastFinalState = "";
  scoreError = "";
  el("game-frame").replaceChildren();
  document.body.classList.remove("space-round");
}

function renderJoin() {
  if (!state)
    return;
  if (!el("join-info"))
    initJoin();
  const challenge = state.screen === "arcade" ? state.challenge : null;
  if ((challenge?.id || "") !== currentChallenge) {
    clearGame();
    currentChallenge = challenge?.id || "";
  }
  app.classList.toggle("final-phone", challenge?.key==="final" && !!frame);
  const slots = el("slots");
  const statusLine = el("my-status");
  slots.replaceChildren();
  if (!challenge) {
    el("join-info").textContent = "Waiting for the host to select an arcade challenge.";
    el("join-ranks").replaceChildren();
    statusLine.textContent = "";
    return;
  }
  el("join-info").innerHTML = `
  <h2>${esc(challenge.title)}</h2>
  <div class="clock" id="clock">--:--</div>
 `;
  const claimed = individualEntries().find(
    player => player.uid === user.uid
);
  const lobby = challenge.phase === "lobby";
  if (claimed && !selectedTeam) {
    selectedTeam = claimed.teamId;
best = sent = claimed.score;
    pendingTeam = "";
    if (!frame && challenge.phase !== "complete")
      loadFrame(challenge);
  }
  if (pendingTeam && !lobby && !claimed)
    clearGame();
  if (selectedTeam || pendingTeam) {
    const label = ready ? (lobby ? "Ready · Waiting for host" : "Best") : "Loading game…";
    statusLine.textContent = [
      teamName(selectedTeam || pendingTeam),
      label,
      arcadeScore(challenge, best),
      scoreError
    ].filter(Boolean).join(" · ");
    if (scoreError && !ready && challenge.phase !== "complete") {
      slots.append(button("Retry loading", () => {
        const team = pendingTeam;
        clearGame();
        if (team) {
          pendingTeam = team;
          loadFrame(challenge);
        }
        renderJoin();
      }));
    }
  }
  else if (lobby) {
    statusLine.textContent = scoreError || "Choose your team to play.";
    for (const [id, team] of teams()) {
       const playerCount = countTeamPlayers(challenge.id, id);

const limit = maxPlayersPerTeam(challenge);

const taken =
    limit > 0 && playerCount >= limit;
      slots.append(button(
    `${team.name} (${playerCount}${
        limit > 0 ? "/" + limit : ""
    })`,
    () => {
        if (!waitsForReady(challenge))
          return claim(id, challenge.id);
        // Only enter the host's list when Unity has actually loaded.
        pendingTeam = id;
        scoreError = "";
        loadFrame(challenge);
        renderJoin();
      }, taken));
    }
  }
  else {
    statusLine.textContent = "Joining is closed for this round.";
  }
  el("join-ranks").innerHTML = leaderboard();
  tick();
}

async function claim(id, challengeId) {

    const challenge = state?.challenge;

    if (
        challenge?.id !== challengeId ||
        challenge.phase !== "lobby"
    ) {
        throw Error("Joining is closed.");
    }

    const existing = individualEntries().find(
        player => player.uid === user.uid
    );

    if (existing) {
        throw Error("You have already joined a team.");
    }

    const record = state.entries?.[challengeId]?.[id];
    if (typeof record?.uid === "string") {
        throw Error("This challenge uses an older score format. Ask the host to open a fresh challenge.");
    }

    const limit = maxPlayersPerTeam(challenge);

    if (
        limit > 0 &&
        countTeamPlayers(challengeId, id) >= limit
    ) {
        throw Error("This team is full.");
    }

    const slot = ref(
        db,
        `rooms/${room}/entries/${challengeId}/${id}/${user.uid}`
    );

    const result = await runTransaction(
        slot,
        old => {

            if (old !== null)
                return;

            return {
                uid: user.uid,
                score: 0
            };
        },
        { applyLocally: false }
    );

    if (!result.committed)
        throw Error("Unable to join this team.");
}

function loadFrame(challenge) {
  const url = gameUrl(challenge.url);
  url.searchParams.set("partyOrigin", location.origin);
  const unityGame = isUnityGame(challenge);
  if (unityGame)
   url.searchParams.set("v", "arcade3");
  document.body.classList.toggle("space-round", unityGame);
  frameOrigin = url.origin;
  frame = document.createElement("iframe");
  app.classList.toggle("final-phone", challenge.key==="final");
  if(challenge.key==="final")url.searchParams.set("v","4");
  frame.title = "Arcade game";
  frame.src = url.href;
  frame.addEventListener("load", () => sendState(true));
  el("game-frame").replaceChildren(frame);
  loadTimeout = setTimeout(() => {
    if (ready || currentChallenge !== challenge.id)
      return;
    scoreError = "Still waiting for the game to connect.";
    renderJoin();
  }, 60000);
}

function active() {
  const challenge = state?.challenge;
  return !!(connected && state?.screen === "arcade" && challenge?.id === currentChallenge
    && challenge.phase === "running" && now() >= challenge.startAt && now() < challenge.endAt);
}

function sendState(force = false) {
  if (!frame)
    return;
  const playing = !!selectedTeam && active();
  const challenge = state?.challenge;
  const finalState = challenge?.key === "final"
    ? [challenge.id, challenge.phase, challenge.startAt, challenge.endAt, selectedTeam].join("|")
    : "";
  if (force || playing !== lastActive || finalState !== lastFinalState) {
    lastActive = playing;
    lastFinalState = finalState;
    const message = { type: "party-state", active: playing };
    if (challenge?.key === "final") {
      Object.assign(message, {
        challengeId: challenge.id,
        team: selectedTeam || pendingTeam,
        phase: challenge.phase,
        startAt: challenge.startAt || 0,
        endAt: challenge.endAt || 0,
        serverNow: now(),
        score: best
      });
    }
    frame.contentWindow?.postMessage(message, frameOrigin);
  }
}
window.addEventListener("message", async (event) => {
  if (!frame || event.source !== frame.contentWindow || event.origin !== frameOrigin)
    return;
  const message = event.data;
  if (message?.type === "party-error") {
    scoreError = "The arcade game failed to load.";
    renderJoin();
    return;
  }
  if (message?.type === "party-ready") {
    clearTimeout(loadTimeout);
    if (!ready && pendingTeam) {
      const id = currentChallenge;
      ready = true;
      try {
        await claim(pendingTeam, id);
      }
      catch (error) {
        if (currentChallenge !== id)
          return;
        clearGame();
        scoreError = error.message;
        renderJoin();
        return;
      }
      if (currentChallenge !== id)
        return;
    }
    ready = true;
    scoreError = "";
    sendState(true);
    renderJoin();
    return;
  }
  if (message?.type !== "party-score" || !active() || !selectedTeam)
    return;
  const score = message.score;
  if (!Number.isInteger(score) || score <= best || score > 1000000)
    return;
  best = score;
  el("my-status").textContent = teamName(selectedTeam) + " · Best " + arcadeScore(state.challenge, best);
  // Submit Unity scores immediately, especially during the last timer tick.
  if (waitsForReady(state.challenge) || state.challenge.endAt - now() < 500)
    flush();
});

async function flush() {
  if (writing || !active() || !selectedTeam || best <= sent)
    return;
  writing = true;
  const value = best;
  const id = currentChallenge;
  const team = selectedTeam;
  try {
    const result = await runTransaction(
    ref(
        db,
        `rooms/${room}/entries/${id}/${team}/${user.uid}/score`
    ),
    previous => {

        if (previous === null)
            return;

        return Math.max(previous, value);
    },
    { applyLocally: false }
);

if (!result.committed) {
    throw Error("Score transaction was not committed.");
}
    if (id === currentChallenge) {
      sent = value;
      scoreError = "";
    }
  }
  catch (error) {
    if (id === currentChallenge) {
      scoreError = "Score sync failed";
      renderJoin();
    }
    console.error(error);
  }
  finally {
    writing = false;
    if (id === currentChallenge && best > value && waitsForReady(state.challenge))
      flush();
  }
}
let hostExpired = false;

function tick() {
  if(liveGeo){liveGeo.tick();return;}
  if (liveFinal) {liveFinal.tick();return;}
  if(state?.screen==='clue'){
    const q=state.clue,label=el('question-time');
    if(label){
      const left=Math.max(0,Math.ceil(((q.endAt||0)-now())/1000));
      label.textContent=q.revealed?'':q.endAt?(left?left+'s':"Time's up"):(mode==='host'?'Start a timer':'');
    }
    return;
  }
  const c = state?.challenge, clock = el('clock');
  if (clock && c) {
    const t = c.phase === 'lobby' ? 'READY' : c.phase === 'complete' ? 'FINAL' : now() < c.startAt ? 'Starts in ' + Math.ceil((c.startAt - now()) / 1000) : (() => {
      const s = Math.max(0, Math.ceil((c.endAt - now()) / 1000));
      return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
    })();
    clock.textContent = t;
  }
  const finalPrompt = el('friendillion-prompt');
  if (finalPrompt && c?.key === 'final') {
    const round = getFriendillionRound(c.startAt, c.endAt, now(), FRIENDILLION_QUESTIONS.length);
    finalPrompt.textContent = c.phase === 'complete' || round === FRIENDILLION_QUESTIONS.length
      ? 'Expedition complete'
      : round < 0 ? 'Prepare to enter the closet'
      : FRIENDILLION_QUESTIONS[round].prompt;
    el('friendillion-round').textContent = round >= 0 && round < FRIENDILLION_QUESTIONS.length
      ? 'Question ' + (round + 1) + ' of ' + FRIENDILLION_QUESTIONS.length + ' · Pass the phone each round'
      : 'One phone per team · Highest depth wins';
  }
  if(finalPrompt && clock && c?.phase==='running' && now()>=c.startAt && now()<c.endAt){
    const n=FRIENDILLION_QUESTIONS.length;
    const r=getFriendillionRound(c.startAt,c.endAt,now(),n);
    clock.textContent=Math.ceil((c.startAt+(r+1)*(c.endAt-c.startAt)/n-now())/1000)+'s';
  }
  if (mode === 'join')
    sendState();
  if (mode === 'host' && state?.screen === 'arcade' && c?.phase === 'running') {
    const expired = now() >= c.endAt;
    if (expired && !hostExpired) {
      hostExpired = true;
      renderHost();
    }
    else if (!expired)
      hostExpired = false;
  }
  else
    hostExpired = false;
}

let liveFinal=null;
let liveGeo=null;
function makeFinal(geo=false){
  const factory=geo?createGeo:createFinal,transition=geo?advanceGeo:advance;
  return factory({bank,
    app, mode, user, room, now, esc, button, online:()=>connected,
    change:async(expected,action,data)=>{
      const result=await runTransaction(rr,s=>transition(s,expected,action,now(),data),{applyLocally:false});
      if(!result.committed && action!=='close')throw Error('The round changed. Check the latest host screen.');
    },
    watch:(path,receive,fail)=>{
      const location=ref(db,'finalAnswers/'+room+'/'+path);
      if(mode==='host'&&state.challenge.phase==='review'){
        let cancelled=false;
        get(location).then(s=>{if(!cancelled)receive(s.val())}).catch(e=>{if(!cancelled)fail(e)});
        return ()=>{cancelled=true};
      }
      return onValue(location,s=>receive(s.val()),fail);
    },
    submit:async(c,id,value)=>{
      if(value===null){
        const slot=ref(db,'rooms/'+room+'/challenge/seats/'+id);
        const result=await runTransaction(slot,old=>old===null?user.uid:undefined,{applyLocally:false});
        if(!result.committed)throw Error('That team already has a phone.');
      }else{
        await set(ref(db,'finalAnswers/'+room+'/'+c.id+'/q'+c.index+'/'+id),value);
      }
    }
  });
}
function watchRoom() {
  rr = ref(db, `rooms/${room}`);
  onValue(rr, s => {
    const before=state;
    state = s.val();
    // A deadline update must not restart TV playback or interrupt a drawing stroke.
    if(before?.screen==='clue'&&state?.screen==='clue'&&before.clue.key===state.clue.key
       &&before.clue.endAt!==state.clue.endAt&&before.clue.revealed===state.clue.revealed){
      if(state.clue.artId&&before.clue.artId===state.clue.artId&&before.clue.endAt&&stopArtist?.extend){
        stopArtist.extend(state.clue.endAt);return;
      }
      if(!state.clue.artId&&mode==='display'){tick();return;}
    }
    if(state?.screen==='board')preload();
    syncOpening(state?.screen==='arcade'?state.challenge:null);
    if(stopArtist){stopArtist();stopArtist=null;app.replaceChildren()}
    if(state?.screen==='arcade'&&state.challenge?.kind==='geo'){
      if(liveFinal){liveFinal.reset();liveFinal=null;}
      if(!liveGeo){
        if(mode==='join'&&frame)clearGame();
        liveGeo=makeFinal(true);
      }
      liveGeo.render(state);
      return;
    }
    if(liveGeo){liveGeo.reset();liveGeo=null;app.innerHTML='';currentChallenge='';}
    if(state?.screen==='arcade'&&state.challenge?.key==='final'&&state.challenge.hostJudged){
      if(!liveFinal){
        if(mode==='join' && frame)clearGame();
        liveFinal=makeFinal();
      }
      liveFinal.render(state);
      return;
    }
    if(liveFinal){liveFinal.reset();liveFinal=null;app.innerHTML='';currentChallenge='';}
    if(state?.screen==='clue' && state.clue?.artId){
      if(mode==='join' && frame)clearGame();
      const [r,col,i]=state.clue.key.split('-').map(Number);
      const local=mode==='host'?bank[r]?.categories[col]?.clues[i]:null;
      const word=local?.artist?local.answer:null;
      stopArtist=mountArtist({app,mode,uid:user.uid,room,state,word,now,
        button,finishClue,db,ref,set,onValue,runTransaction});
      return;
    }
    if (!state) {
      app.innerHTML = '<p>Room not found.</p>';
      return;
    }
    if (mode === 'host')
      renderHost();
    if (mode === 'display')
      renderDisplay();
    if (mode === 'join')
      renderJoin();
  }, e => {
    app.textContent = 'Cannot read room. Check code and Firebase rules. ' + e.message;
  });
}

function hostSetup() {
  app.innerHTML = '<h1>Host sign-in</h1><div id="login" class="panel"></div><div id="setup"></div>';
  if (user && !user.isAnonymous) {
    el('login').textContent = 'Signed in as ' + user.email + ' ';
    el('login').append(button('Sign out', () => signOut(auth).then(() => location.reload())));
    if (validRoom) {
      watchRoom();
      return;
    }
    el('setup').innerHTML = '<h2>Create a room</h2><label>Team names (comma separated)<input id="names" value="Team Santa, Team Grinch, Team Snowman"></label><div id="create"></div><p><a href="?mode=premiere" target="_blank" rel="noopener">Preview Final Jeopardy opening</a> &middot; Click Enable finale sound on the TV board before playing.</p><p>After creating a room, select <strong>Show QR on both screens</strong> above the board.</p><h2>Question editor</h2><p>Edit JSON or copy it to save a backup. Only the host browser stores the answers.</p><textarea id="bank"></textarea><div id="bank-actions" class="row"></div>';
    el('bank').value = JSON.stringify(bank, null, 2);
    const refreshGeo=geoEditor(el('bank'),button,validateBank);
    const extras=document.createElement('section');
    extras.className='panel';
    deckControls(extras);
    el('setup').append(extras);
    const picker=document.createElement('input');
    picker.type='file';
    picker.accept='.json,application/json';
    picker.onchange=async()=>{
      const file=picker.files[0];
      if(!file)return;
      try{
        const incoming=validateBank(JSON.parse((await file.text()).replace(/^\uFEFF/,'')));
        if(!confirm('Load '+file.name+' into the editor? This replaces the displayed text. Save bank to keep it in this browser.'))return;
        el('bank').value=JSON.stringify(installGeo(incoming),null,2);refreshGeo();
        el('bank').focus();
      }catch(e){alert('Question file was not loaded. '+e.message)}
      finally{picker.value=''}
    };
    el('bank-actions').append(button('Import questions',()=>picker.click()),button('Download backup',()=>{
      const a=document.createElement('a');
      a.href=URL.createObjectURL(new Blob([el('bank').value],{type:'application/json'}));
      a.download='Party-backup-'+Date.now()+'.json';
      a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),2000);
    }));
    el('bank-actions').append(button('Save bank', () => {
      bank = validateBank(JSON.parse(el('bank').value));
      localStorage.setItem('party-bank', JSON.stringify(bank));
      alert('Saved.');
    }), button('Reset sample bank', () => {
      if (confirm('Replace editor contents?'))
        el('bank').value = JSON.stringify(installGeo(structuredClone(starterBank)), null, 2);
      refreshGeo();
    }));
    el('create').append(button('Create room', async () => {
      bank = validateBank(JSON.parse(el('bank').value));
      localStorage.setItem('party-bank', JSON.stringify(bank));
      const names = el('names').value.split(',').map(x => x.trim()).filter(Boolean);
      if (names.length < 2 || names.length > 8 || names.some(x => x.length > 40) || new Set(names).size !== names.length)
        throw Error('Use 2–8 unique team names, max 40 characters each.');
      const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
      const code = Array.from(crypto.getRandomValues(new Uint8Array(8)), n => chars[n % chars.length]).join('');
      const teams = Object.fromEntries(names.map((name, i) => ['t' + i, { name, score: 0 }]));
      await set(ref(db, `rooms/${code}`), {
        teams,
        round: 0,
        screen: 'board',
        board: bank.map(r => r.categories.map(c => c.name))
      });
      location.href = url('host', code);
    }));
  }
  else {
    el('login').innerHTML = '<label>Email <input id="email" type="email" autocomplete="username"></label><label>Password <input id="pw" type="password" autocomplete="current-password"></label>';
    el('login').append(button('Sign in', async () => {
      await signInWithEmailAndPassword(auth, el('email').value, el('pw').value);
      location.reload();
    }));
  }
}
document.body.dataset.page = mode;
if(mode==='premiere'){
  status.textContent='Private preview';
  app.innerHTML='<h1>Final Jeopardy</h1><p>Preview only. This will not open a room or change scores.</p>';
  preload();
  app.append(button('Play opening',async()=>{
    try{await enableMusic()}catch{}
    let stop;
    stop=premiere({at:now()+250,now,music:true,skip:()=>stop()});
  }));
}
else if (mode === 'home') {
  status.textContent = 'Party menu';
  app.innerHTML = `<section class="hero">
    <div>
      <p class="eyebrow">More Smiles Party</p>
      <h1>Join the <br><em>party.</em></h1>
      <label for="code">Room code</label>
      <input id="code" maxlength="8" placeholder="8 characters" autocapitalize="characters" autocomplete="off" spellcheck="false">
      <div id="menu" class="row"></div>
    </div>
    <div class="feature">
      <canvas id="door-art" aria-label="A mysterious closet door"></canvas>
      <a class="button" href="${esc(url('host',''))}">Host a game / Edit questions</a>
    </div>
  </section>`;
  poster(el('door-art'));
  el('code').addEventListener('keydown',e=>{if(e.key==='Enter')el('menu').firstElementChild.click()});
  for (const [m, t] of [['join', 'Join as player'], ['display', 'Open TV display'], ['host', 'Resume hosting']])
    el('menu').append(button(t, () => {
      const code = el('code').value.trim().toUpperCase();
      if (!/^[A-Z0-9]{8}$/.test(code))
        throw Error('Enter an 8-character room code.');
      location.href = url(m, code);
    }));
}
else if (firebaseConfig.apiKey === 'PASTE_API_KEY') {
  status.textContent = 'Setup required';
  app.textContent = 'Add your Firebase config in js/firebase-config.js first.';
}
else {
  try {
    const fb = initializeApp(firebaseConfig);
    db = getDatabase(fb);
    auth = getAuth(fb);
    onValue(ref(db, '.info/serverTimeOffset'), s => offset = s.val() || 0);
    onValue(ref(db, '.info/connected'), s => {
      connected = !!s.val();
      status.textContent = connected ? 'Connected' : 'Reconnecting…';
    });
    let booted = false;
    onAuthStateChanged(auth, async (u) => {
      if (booted)
        return;
      if (!u && mode !== 'host') {
        try {
          await signInAnonymously(auth);
        }
        catch (e) {
          app.textContent = e.message;
        }
        return;
      }
      booted = true;
      user = u;
      if (mode === 'host')
        hostSetup();
      else if (validRoom && ['join', 'display'].includes(mode))
        watchRoom();
      else
        app.innerHTML = '<p>Invalid room. Return to the menu.</p>';
    });
    setInterval(tick, 150);
    if (mode === 'join')
      setInterval(flush, 250);
  }
  catch (e) {
    app.textContent = e.message;
  }
}
