'use strict';
/* ---------- friend duels ---------- */
// Both phones get the same two teams and the same seed, so they replay exactly the same fight.
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function simulate(hostTeam, guestTeam, seed) {
  const random = seeded(seed);
  const teams = [hostTeam, guestTeam].map(team => team.map(c => ({c, sp: byId(c.sp), max: stats(c).hp, hp: stats(c).hp})));
  const at = [0, 0], events = [];
  let turn = random() < 0.5 ? 0 : 1;
  while (at[0] < teams[0].length && at[1] < teams[1].length) {
    const other = 1 - turn, att = teams[turn][at[turn]], tgt = teams[other][at[other]];
    const strong = ELEMENTS[att.sp.el].strong.includes(tgt.sp.el);
    const weak = !strong && ELEMENTS[tgt.sp.el].strong.includes(att.sp.el);
    const raw = stats(att.c).pow * (strong ? 1.5 : weak ? 0.75 : 1) * (0.85 + random() * 0.3);
    const dmg = Math.max(4, Math.round(raw * 60 / (60 + stats(tgt.c).def)));
    tgt.hp = Math.max(0, tgt.hp - dmg);
    events.push({side: other, index: at[other], hp: tgt.hp, dmg, attacker: att.sp, strong, weak});
    if (tgt.hp === 0) at[other]++;
    turn = other;
  }
  return {teams, events, winner: at[0] < teams[0].length ? 0 : 1};
}

async function ensureSession() {
  if (!tradeClient) throw new Error('Supabase client is not configured');
  const {data:{session}} = await tradeClient.auth.getSession();
  if (!session) {
    const {error} = await tradeClient.auth.signInAnonymously();
    if (error) throw error;
  }
}
async function duelCall(name, args) {
  await ensureSession();
  const {data, error} = await tradeClient.rpc(name, args);
  if (error) throw error;
  return data;
}
function duelError(error) {
  const msg = error?.message || String(error);
  if (/anonymous|sign.?ups.*disabled/i.test(msg)) return 'Supabase: zapni Anonymous sign-ins v Authentication → Providers.';
  if (/function|schema cache|relation|does not exist/i.test(msg)) return 'V Supabase ještě spusť soubor supabase-duels.sql v SQL Editoru.';
  return msg;
}
const duelTeam = () => S.team.map(id => S.cards.find(c => c.id === id)).filter(Boolean)
  .map(c => ({sp: c.sp, lvl: c.lvl, finish: c.finish, stars: starsOf(c)}));
const validTeam = team => Array.isArray(team) && team.length > 0 && team.length <= 3 &&
  team.every(c => byId(c.sp) && FINISHES[c.finish] && c.lvl >= 1 && c.lvl <= MAX_LEVEL);

function duelPanel() {
  const ready = S.team.length > 0;
  return `<div class="panel duel"><b>⚔️ Battle a friend</b>
    <p class="muted">${ready ? 'Create a room and send the code, or type the code you got.' : 'Choose your team first.'}</p>
    ${S.duelCode ? `<button class="btn wide" data-act="duelresume">Open your room ${esc(S.duelCode)}</button>`
      : `<button class="btn wide" data-act="duelcreate" ${ready ? '' : 'disabled'}>Create room</button>`}
    <div class="joinrow"><input type="text" id="duelCode" maxlength="5" placeholder="CODE" autocomplete="off" autocapitalize="characters" aria-label="Room code">
      <button class="btn alt" data-act="dueljoin" ${ready ? '' : 'disabled'}>Join</button></div></div>`;
}

let duelBusy = false;
async function duelCreate() {
  if (duelBusy || !duelTeam().length) return;
  duelBusy = true;
  try {
    S.duelCode = await duelCall('duel_create', {p_name: S.name, p_team: duelTeam()});
    save(); render(); duelWait();
  } catch (error) { toast(duelError(error)); }
  finally { duelBusy = false; }
}
function duelWait() {
  const code = S.duelCode, run = ++battleRun;
  openModal(`<h2>Waiting for your friend…</h2><div>Send them this code:</div><div class="roomcode">${esc(code)}</div>
    <p class="muted">The room stays open for one hour. You can leave this screen and come back.</p>
    <div class="row center"><button class="btn" data-act="duelcopy">Copy code</button>
      <button class="btn alt" data-act="close">Back</button><button class="btn danger" data-act="duelcancel">Cancel room</button></div>`);
  let warned = false;
  const forget = message => { if (S.duelCode === code) { S.duelCode = ''; save(); } closeModal(); if (message) toast(message); };
  async function poll() {
    if (run !== battleRun || S.duelCode !== code) return;
    try {
      const duel = await duelCall('duel_get', {p_code: code});
      if (run !== battleRun) return;
      if (!duel) return forget('The room has expired');
      if (duel.guest_team) { S.duelCode = ''; return duelPlay(duel, 0); }
    } catch (error) { if (!warned) toast(duelError(error)); warned = true; }
    setTimeout(poll, 2000);
  }
  poll();
}
async function duelCancel() {
  const code = S.duelCode;
  S.duelCode = ''; save(); closeModal();
  try { await duelCall('duel_cancel', {p_code: code}); } catch (error) { toast(duelError(error)); }
}
async function duelJoin() {
  const code = ($('#duelCode')?.value || '').trim().toUpperCase();
  if (code.length !== 5) return toast('Type the 5-letter code');
  if (duelBusy || !duelTeam().length) return;
  duelBusy = true;
  try { duelPlay(await duelCall('duel_join', {p_code: code, p_name: S.name, p_team: duelTeam()}), 1); }
  catch (error) { toast(duelError(error)); }
  finally { duelBusy = false; }
}
// mySide: 0 = I created the room, 1 = I joined it
function duelPlay(duel, mySide) {
  if (!validTeam(duel.host_team) || !validTeam(duel.guest_team)) {
    save(); closeModal(); return toast('Both players need the newest version of the game');
  }
  const fight = simulate(duel.host_team, duel.guest_team, duel.seed);
  const won = fight.winner === mySide;
  // the result counts right away, leaving the screen does not undo a loss
  S.stats[won ? 'pvpWins' : 'pvpLosses']++;
  save();
  const run = ++battleRun;
  const rival = mySide ? duel.host_name : duel.guest_name;
  openModal(`<h2>You vs ${esc(rival)}</h2><div class="arena"><div id="me"></div><b>VS</b><div id="foe"></div></div>
    <div class="log" id="log">Get ready!</div><div class="row center" id="bbtn"><button class="btn alt" data-act="close">Leave</button></div>`);
  const box = side => side === mySide ? 'me' : 'foe';
  const down = [0, 0];
  const draw = (side, index, hp) => {
    const f = fight.teams[side][index];
    $('#' + box(side)).innerHTML = `${cardHTML(f.c)}<div class="hpbar"><i style="width:${100 * hp / f.max}%"></i></div>
      <small>HP ${hp}/${f.max} · ${fight.teams[side].length - down[side]} left</small>`;
  };
  [0, 1].forEach(side => draw(side, 0, fight.teams[side][0].max));
  let n = 0;
  function step() {
    if (run !== battleRun) return;
    const e = fight.events[n++];
    if (!e) {
      $('#log').innerHTML = `<h2>${won ? '🏆 You won!' : '💀 You lost'}</h2>Friend duels: ${S.stats.pvpWins} won · ${S.stats.pvpLosses} lost`;
      $('#bbtn').innerHTML = '<button class="btn" data-act="close">Close</button>';
      return;
    }
    draw(e.side, e.index, e.hp);
    const el = $('#' + box(e.side));
    el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit');
    $('#log').innerHTML = `<b>${e.attacker.name}</b> uses ${e.attacker.ability}: −${e.dmg}${e.strong ? ' · Super effective!' : e.weak ? ' · Not very effective' : ''}`;
    if (e.hp === 0) {
      down[e.side]++;
      const next = e.index + 1;
      if (fight.teams[e.side][next]) setTimeout(() => { if (run === battleRun) draw(e.side, next, fight.teams[e.side][next].max); }, 500);
    }
    setTimeout(step, 900);
  }
  setTimeout(step, 1000);
}

Object.assign(actions, {
  duelcreate: duelCreate, duelresume: duelWait, duelcancel: duelCancel, dueljoin: duelJoin,
  duelcopy() {
    navigator.clipboard?.writeText(S.duelCode).then(() => toast('Code copied'), () => toast('Write the code down: ' + S.duelCode));
  }
});
render();
