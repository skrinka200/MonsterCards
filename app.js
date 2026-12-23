'use strict';
const KEY = 'wildlings-save-v1';
const MAX_LEVEL = 50;
const $ = s => document.querySelector(s);
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const byId = id => SPECIES.find(s => s.id === id);
const packById = id => PACKS.find(p => p.id === id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* ---------- save ---------- */
function freshSave() {
  return {name:'Trainer', avatar:'nature0', coins:300, packs:{basic:2}, cards:[], seen:[], team:[],
    nextId:1, lastGift:'', theme:'light', stats:{opened:0, wins:0, losses:0}};
}
function cleanSave(raw) {
  const d = freshSave();
  const s = Object.assign(d, raw);
  s.stats = Object.assign({opened:0, wins:0, losses:0}, s.stats);
  s.cards = (Array.isArray(s.cards) ? s.cards : []).filter(c => byId(c.sp) && FINISHES[c.finish]);
  s.coins = Math.max(0, Number(s.coins) || 0);
  s.team = (Array.isArray(s.team) ? s.team : []).filter(id => s.cards.some(c => c.id === id)).slice(0, 3);
  return s;
}
let S;
try { S = cleanSave(JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) { S = freshSave(); }
const tradeClient = window.supabase?.createClient(window.SUPABASE_URL, window.SUPABASE_PUBLISHABLE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true }
});
let tradeLoading = false;
let tradeCode = '';
let pendingListingCard = null;
let pendingTransfer = null;
async function ensureTradeAccount() {
  if (!tradeClient) throw new Error('Supabase client is not configured');
  let {data:{session}} = await tradeClient.auth.getSession();
  if (!session) {
    const result = await tradeClient.auth.signInAnonymously();
    if (result.error) throw result.error;
  }
  const {data, error} = await tradeClient.rpc('trade_initialize', {p_name:S.name, p_coins:S.coins});
  if (error) throw error;
  S.coins = Number(data) || 0; save();
}
function tradeError(error) {
  const msg = error?.message || String(error);
  if (/anonymous|sign.?ups.*disabled/i.test(msg)) return 'Supabase: zapni Anonymous sign-ins v Authentication → Providers.';
  if (/function|schema cache|relation|does not exist/i.test(msg)) return 'V Supabase ještě spusť soubor supabase-setup.sql v SQL Editoru.';
  return `Trade error: ${msg}`;
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); }
  catch (e) { toast('Could not save the game in this browser'); }
  $('#coins').textContent = S.coins;
}

/* ---------- card maths ---------- */
function stats(c) {
  const sp = byId(c.sp), R = RARITIES[sp.rarity], m = (1 + 0.05 * (c.lvl - 1)) * FINISHES[c.finish].mult;
  const tilt = ((sp.seed * 7) % 5 - 2) * 0.06; // some species are tankier, some hit harder
  return {hp: Math.round(R.hp * (1 + tilt) * m), def: Math.round(R.def * (1 + tilt) * m), pow: Math.round(R.pow * (1 - tilt) * m)};
}
const power = c => { const s = stats(c); return s.hp + s.def * 2 + s.pow * 3; };
const sellPrice = c => Math.round(RARITIES[byId(c.sp).rarity].sell * FINISHES[c.finish].sell);
const xpNeed = lvl => lvl * 20;

function pickRarity(odds) {
  let r = Math.random() * odds.reduce((a, b) => a + b, 0);
  for (let i = 0; i < odds.length; i++) { r -= odds[i]; if (r < 0) return i; }
  return odds.length - 1;
}
function rollFinish(p) {
  const r = Math.random() * 100;
  if (r < p.shiny) return 'shiny';
  if (r < p.shiny + p.damaged) return 'damaged';
  if (r < p.shiny + p.damaged + 15) return 'matte';
  return 'normal';
}
function randomSpecies(rarity) {
  const list = SPECIES.filter(s => s.rarity === rarity);
  return list[rnd(0, list.length - 1)];
}

/* ---------- rendering helpers ---------- */
function cardHTML(c) {
  const sp = byId(c.sp), E = ELEMENTS[sp.el], R = RARITIES[sp.rarity], s = stats(c);
  return `<div class="cardbox"><div class="card ${c.finish}" style="--c1:${E.c1};--c2:${E.c2};--r:${R.color}">
    <div class="top"><span>${sp.name}</span><span>Lv ${c.lvl}</span></div>
    <img class="art" src="${creatureArt(sp)}" alt="${sp.name}">
    <div class="meta"><span>${E.icon} ${E.name}</span><span style="color:${R.color}">★ ${R.name}</span></div>
    <div class="stats"><div>❤️ HP ${s.hp}</div><div>🛡️ DEF ${s.def}</div></div>
    <div class="abil"><b><span>${sp.ability}</span><span>${s.pow}</span></b><small>${E.name} ability · ${FINISHES[c.finish].name}</small></div>
  </div></div>`;
}
function slotHTML(c, extra = '') {
  const sp = byId(c.sp);
  return `<button class="slot ${c.finish} ${extra}" data-card="${c.id}" draggable="true" style="--r:${RARITIES[sp.rarity].color}"
    title="${sp.name} · Lv ${c.lvl} · ${FINISHES[c.finish].name}">
    <img src="${creatureArt(sp)}" alt="${sp.name}"><span class="el">${ELEMENTS[sp.el].icon}</span><span class="tag">${c.lvl}</span><span class="rar"></span></button>`;
}
function emptySlots(used) {
  const view = $('#view');
  const cols = Math.max(4, Math.floor((Math.min(view.clientWidth - 28, 860) - 20) / 64));
  const total = Math.max(cols * 6, Math.ceil(used / cols) * cols);
  return '<div class="slot"></div>'.repeat(total - used);
}
let toastTimer;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
}
let battleRun = 0;
function openModal(html, fullScreen = false) {
  $('#modal').innerHTML = `<div class="box">${html}</div>`;
  $('#modal').classList.toggle('trade-fullscreen', fullScreen);
  $('#modal').classList.remove('hidden');
}
function closeModal() {
  battleRun++;
  pendingListingCard = null;
  pendingTransfer = null;
  $('#modal').classList.add('hidden');
  $('#modal').classList.remove('trade-fullscreen');
  $('#modal').innerHTML = '';
  render();
}

/* ---------- screens ---------- */
let tab = 'inventory', filter = 'all', sort = 'manual', sellMode = false;
const picked = new Set();

const screens = {
  inventory() {
    const packs = filter === 'all' || filter === 'packs' ? PACKS.filter(p => S.packs[p.id] > 0) : [];
    let cards = filter === 'packs' ? [] : S.cards.slice();
    if (ELEMENTS[filter]) cards = cards.filter(c => byId(c.sp).el === filter);
    const order = {
      manual: (a, b) => S.cards.indexOf(a) - S.cards.indexOf(b),
      new: (a, b) => b.id - a.id,
      rarity: (a, b) => byId(b.sp).rarity - byId(a.sp).rarity || power(b) - power(a),
      level: (a, b) => b.lvl - a.lvl,
      power: (a, b) => power(b) - power(a)
    };
    cards.sort(order[sort]);
    const chip = (k, label) => `<button class="${filter === k ? 'on' : ''}" data-filter="${k}" aria-label="${k}">${label}</button>`;
    return `<h2>Inventory</h2>
      <div class="chips">${chip('all', 'All')}${chip('packs', '📦 Packs')}${chip('cards', '🃏 Cards')}
        ${Object.entries(ELEMENTS).map(([k, e]) => chip(k, e.icon)).join('')}</div>
      <div class="row" style="margin-bottom:10px">
        <label>Sort <select id="sort">${['manual','new','rarity','level','power'].map(k => `<option ${k === sort ? 'selected' : ''}>${k}</option>`).join('')}</select></label>
        <button class="btn alt" data-act="sellmode">${sellMode ? 'Cancel' : 'Sell several'}</button>
        ${sellMode ? `<button class="btn" data-act="sellpicked" ${picked.size ? '' : 'disabled'}>Sell ${picked.size} for 🪙${S.cards.filter(c => picked.has(c.id)).reduce((a, c) => a + sellPrice(c), 0)}</button>` : ''}
      </div>
      <div class="grid">
        ${packs.map(p => `<button class="slot pack" data-pack="${p.id}" title="${p.name}"><img src="${packArt(p)}" alt="${p.name}"><span class="tag">${S.packs[p.id]}</span></button>`).join('')}
        ${cards.map(c => slotHTML(c, picked.has(c.id) ? 'picked' : '')).join('')}
        ${emptySlots(packs.length + cards.length)}
      </div>
      <p class="muted" style="margin-top:8px">Drag cards to move them (use Manual sort to keep your order). Tap a card to see it. Cards: ${S.cards.length}</p>`;
  },
  shop() {
    const ready = S.lastGift !== new Date().toDateString();
    return `<h2>Shop</h2>
      <div class="panel row"><div style="margin-right:auto"><b>🎁 Daily gift</b><div class="muted">150 coins and a Meadow Pack</div></div>
        <button class="btn" data-act="gift" ${ready ? '' : 'disabled'}>${ready ? 'Claim' : 'Come back tomorrow'}</button></div>
      <div class="shop">${PACKS.map(p => `<div class="panel">
        <img src="${packArt(p)}" alt="">
        <b>${p.name}</b><div class="muted">${p.cards} cards · Lv ${p.lvl[0]}–${p.lvl[1]}</div>
        <div class="odds">${p.odds.map((o, i) => o ? `<div style="color:${RARITIES[i].color}"><span>${RARITIES[i].name}</span><b>${o}%</b></div>` : '').join('')}
          <div><span>✨ Shiny</span><b>${p.shiny}%</b></div></div>
        <button class="btn" data-buy="${p.id}" ${S.coins >= p.price ? '' : 'disabled'} style="margin-top:auto">Buy 🪙${p.price}</button>
      </div>`).join('')}</div>
      <p class="muted" style="margin-top:10px">All coins are earned in the game. Sell cards or win battles to get more.</p>`;
  },
  market() {
    return `<h2>Trades</h2><p class="muted" style="margin-bottom:10px">Coins for trades: 🪙${S.coins}. Trades transfer cards and coins between players.</p>
      <div class="row" style="margin-bottom:10px"><button class="btn" data-act="marketrefresh">Refresh listings</button>
        <button class="btn alt" data-act="marketlist">List a card</button></div>
      <div id="marketListings" class="shop"><p class="muted">${tradeLoading ? 'Loading trades…' : 'Press Refresh listings to load the marketplace.'}</p></div>`;
  },
  battle() {
    const team = S.team.map(id => S.cards.find(c => c.id === id));
    return `<h2>Battle</h2>
      <p class="muted" style="margin-bottom:10px">Pick up to 3 cards. Winners earn coins, and your cards earn XP and level up.</p>
      <div class="team">${[0,1,2].map(i => team[i]
        ? `<button data-act="pickteam">${cardHTML(team[i])}</button>`
        : '<button class="empty-card" data-act="pickteam" aria-label="Choose card">+</button>').join('')}</div>
      <div class="row center" style="margin-bottom:14px">
        <button class="btn alt" data-act="pickteam">Choose team</button>
        <button class="btn alt" data-act="best">Best team</button></div>
      ${ARENAS.map((a, i) => `<div class="panel row"><div style="margin-right:auto"><b>${a.name}</b>
        <div class="muted">Enemies Lv ${a.lvl[0]}–${a.lvl[1]} · Win 🪙${a.coins} · ${a.xp} XP</div></div>
        <button class="btn" data-fight="${i}" ${team.length ? '' : 'disabled'}>Fight</button></div>`).join('')}
      <div class="panel muted"><b>Element strengths (1.5× damage)</b><br>
        ${Object.values(ELEMENTS).map(e => `${e.icon} ${e.name} → ${e.strong.map(k => ELEMENTS[k].icon).join(' ')}`).join('<br>')}</div>`;
  },
  account() {
    const best = S.cards.slice().sort((a, b) => power(b) - power(a))[0];
    return `<h2>Account</h2>
      <div class="panel row"><img class="avatar" src="${creatureArt(byId(S.avatar) || SPECIES[0])}" alt="Avatar">
        <div><input type="text" id="name" maxlength="16" value="${esc(S.name)}" aria-label="Player name">
        <div class="muted">Tap a discovered creature below to use it as your avatar.</div></div></div>
      <div class="statgrid">
        <div><b>${S.stats.opened}</b>Packs opened</div><div><b>${S.cards.length}</b>Cards owned</div>
        <div><b>${S.stats.wins}</b>Battles won</div><div><b>${S.stats.losses}</b>Battles lost</div>
        <div><b>${S.seen.length}/${SPECIES.length}</b>Discovered</div><div><b>${best ? byId(best.sp).name : '—'}</b>Strongest card</div></div>
      <h3>Trade wallet</h3><div class="panel"><b>🪙 ${S.coins} trade coins</b>
        <div id="tradeAccountInfo" class="muted" style="margin:6px 0">${tradeCode ? `Your account code: <b>${esc(tradeCode)}</b> <button class="btn alt" data-act="copytradecode">Copy</button>` : 'Load your trade account to view your account code and send coins.'}</div>
        <div class="row"><button class="btn alt" data-act="tradeaccount">Load trade account</button><button class="btn" data-act="transfercoins">Send coins</button></div></div>
      <h3>Collection</h3>
      <div class="grid">${SPECIES.map(sp => {
        const got = S.seen.includes(sp.id);
        return `<button class="slot ${got ? '' : 'locked'}" data-avatar="${sp.id}" title="${got ? sp.name : '???'}" style="--r:${RARITIES[sp.rarity].color}">
          <img src="${creatureArt(sp)}" alt="${got ? sp.name : 'Unknown'}"><span class="rar"></span></button>`;
      }).join('')}</div>`;
  }
};

function render() {
  document.documentElement.dataset.theme = S.theme;
  document.querySelector('meta[name=theme-color]').content = S.theme === 'dark' ? '#19251d' : '#2f9e4f';
  document.querySelectorAll('nav button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  $('#view').innerHTML = `<div class="page">${screens[tab]()}</div>`;
  $('#coins').textContent = S.coins;
}

/* ---------- packs ---------- */
function showPack(id) {
  const p = packById(id);
  openModal(`<h2>${p.name}</h2><img class="big" style="width:180px" src="${packArt(p)}" alt="">
    <div>${p.cards} cards · you have ${S.packs[id]}</div>
    <div class="row center"><button class="btn" data-open="${id}">Open</button><button class="btn alt" data-act="close">Close</button></div>`);
}
let pulled = [], shown = 0;
function openPack(id) {
  const p = packById(id);
  if (!(S.packs[id] > 0)) return;
  S.packs[id]--; S.stats.opened++;
  pulled = Array.from({length: p.cards}, () => {
    const sp = randomSpecies(pickRarity(p.odds));
    const c = {id: S.nextId++, sp: sp.id, lvl: rnd(p.lvl[0], p.lvl[1]), xp: 0, finish: rollFinish(p)};
    c.isNew = !S.seen.includes(sp.id);
    if (c.isNew) S.seen.push(sp.id);
    return c;
  });
  // cards are saved before the animation, so closing the app cannot lose them
  S.cards.push(...pulled.map(({isNew, ...c}) => c));
  save();
  shown = 0;
  openModal(`<div class="opening"><img src="${packArt(p)}" alt="Opening pack"></div>`);
  setTimeout(() => { const o = $('.opening'); if (o) o.classList.add('tear'); }, 600);
  const run = ++battleRun;
  setTimeout(() => { if (run === battleRun) revealNext(id); }, 1150);
}
function revealNext(packId) {
  const c = pulled[shown++];
  const last = shown === pulled.length;
  openModal(`<div class="muted">Card ${shown} of ${pulled.length}${c.isNew ? ' · <b>NEW!</b>' : ''}</div>
    <div class="big reveal">${cardHTML(c)}</div>
    <div class="row center">${last
      ? `<button class="btn" data-act="summary" data-id="${packId}">See all cards</button>`
      : `<button class="btn" data-act="next" data-id="${packId}">Next card</button><button class="btn alt" data-act="summary" data-id="${packId}">Reveal all</button>`}</div>`);
}
function summary(packId) {
  openModal(`<h2>Your new cards</h2><div class="result">${pulled.map(cardHTML).join('')}</div>
    <div class="row center">${S.packs[packId] > 0 ? `<button class="btn" data-open="${packId}">Open another (${S.packs[packId]})</button>` : ''}
    <button class="btn alt" data-act="close">Done</button></div>`);
}

/* ---------- card detail ---------- */
function showCard(id) {
  const c = S.cards.find(x => x.id === id);
  if (!c) return;
  openModal(`<div class="big">${cardHTML(c)}</div>
    <div>${c.lvl >= MAX_LEVEL ? 'Max level' : `XP ${c.xp} / ${xpNeed(c.lvl)}`}</div>
    <div class="row center"><button class="btn danger" data-sell="${c.id}">Sell 🪙${sellPrice(c)}</button>
    <button class="btn alt" data-act="close">Close</button></div>`);
}
function sell(ids) {
  const gone = S.cards.filter(c => ids.includes(c.id));
  S.coins += gone.reduce((a, c) => a + sellPrice(c), 0);
  S.cards = S.cards.filter(c => !ids.includes(c.id));
  S.team = S.team.filter(i => !ids.includes(i));
  save();
}

/* ---------- battle ---------- */
const ARENAS = [
  {name:'🌱 Training Meadow', lvl:[1,3],   odds:[100,0,0,0,0], size:2, coins:40,  xp:30},
  {name:'🌲 Deep Forest',     lvl:[4,9],   odds:[30,60,10,0,0], size:3, coins:90,  xp:60},
  {name:'⛰️ Stone Peak',      lvl:[10,18], odds:[0,15,65,20,0], size:3, coins:180, xp:120},
  {name:'👑 Mythic Temple',   lvl:[22,32], odds:[0,0,10,55,35], size:3, coins:420, xp:260}
];
function teamPicker() {
  const list = S.cards.slice().sort((a, b) => power(b) - power(a));
  openModal(`<h2>Choose team (${S.team.length}/3)</h2>
    ${list.length ? `<div class="grid" style="width:100%">${list.map(c => slotHTML(c, S.team.includes(c.id) ? 'picked' : '')).join('')}</div>`
      : '<p>You have no cards yet. Open a pack first.</p>'}
    <button class="btn" data-act="close">Done</button>`);
  document.querySelectorAll('#modal [data-card]').forEach(el => { el.dataset.team = el.dataset.card; delete el.dataset.card; });
}
function fight(i) {
  const A = ARENAS[i], run = ++battleRun;
  const mine = S.team.map(id => S.cards.find(c => c.id === id)).filter(Boolean);
  if (!mine.length) return;
  const make = c => ({c, sp: byId(c.sp), max: stats(c).hp, hp: stats(c).hp});
  const me = mine.map(make);
  const foe = Array.from({length: A.size}, () => make({sp: randomSpecies(pickRarity(A.odds)).id, lvl: rnd(...A.lvl), finish:'normal'}));
  openModal(`<h2>${A.name}</h2><div class="arena"><div id="me"></div><b>VS</b><div id="foe"></div></div>
    <div class="log" id="log">Get ready!</div><div class="row center" id="bbtn">
    <button class="btn alt" data-act="skip">Skip</button><button class="btn alt" data-act="close">Run away</button></div>`);
  let myTurn = Math.random() < 0.5, fast = false;
  $('#bbtn [data-act=skip]').onclick = () => { fast = true; clearTimeout(timer); step(); };
  const draw = (side, f, left) => {
    $('#' + side).innerHTML = `${cardHTML(f.c)}<div class="hpbar"><i style="width:${100 * f.hp / f.max}%"></i></div>
      <small>HP ${f.hp}/${f.max} · ${left} left</small>`;
  };
  let a = 0, b = 0, timer;
  draw('me', me[0], me.length); draw('foe', foe[0], foe.length);
  function step() {
    if (run !== battleRun) return;
    if (a >= me.length || b >= foe.length) return finish();
    const att = myTurn ? me[a] : foe[b], tgt = myTurn ? foe[b] : me[a];
    const strong = ELEMENTS[att.sp.el].strong.includes(tgt.sp.el);
    const weak = !strong && ELEMENTS[tgt.sp.el].strong.includes(att.sp.el);
    const raw = stats(att.c).pow * (strong ? 1.5 : weak ? 0.75 : 1) * (0.85 + Math.random() * 0.3);
    const dmg = Math.max(4, Math.round(raw * 60 / (60 + stats(tgt.c).def)));
    tgt.hp = Math.max(0, tgt.hp - dmg);
    const side = myTurn ? 'foe' : 'me';
    draw(side, tgt, myTurn ? foe.length - b : me.length - a);
    $('#' + side).classList.remove('hit'); void $('#' + side).offsetWidth; $('#' + side).classList.add('hit');
    $('#log').innerHTML = `<b>${att.sp.name}</b> uses ${att.sp.ability}: −${dmg}${strong ? ' · Super effective!' : weak ? ' · Not very effective' : ''}`;
    if (tgt.hp === 0) {
      if (myTurn) { if (++b < foe.length) draw('foe', foe[b], foe.length - b); }
      else if (++a < me.length) draw('me', me[a], me.length - a);
    }
    myTurn = !myTurn;
    if (fast) step(); else timer = setTimeout(step, 750);
  }
  function finish() {
    const won = b >= foe.length;
    const coins = won ? A.coins : 10, xp = won ? A.xp : Math.round(A.xp / 6);
    S.coins += coins;
    S.stats[won ? 'wins' : 'losses']++;
    const ups = [];
    mine.forEach(c => {
      if (!S.cards.includes(c) || c.lvl >= MAX_LEVEL) return;
      c.xp += xp;
      const from = c.lvl;
      while (c.lvl < MAX_LEVEL && c.xp >= xpNeed(c.lvl)) { c.xp -= xpNeed(c.lvl); c.lvl++; }
      if (c.lvl > from) ups.push(`${byId(c.sp).name} → Lv ${c.lvl}`);
    });
    save();
    $('#log').innerHTML = `<h2>${won ? '🏆 Victory!' : '💀 Defeat'}</h2>+🪙${coins} · +${xp} XP${ups.length ? '<br>⬆️ ' + ups.join(', ') : ''}`;
    $('#bbtn').innerHTML = `<button class="btn" data-fight="${i}">Fight again</button><button class="btn alt" data-act="close">Close</button>`;
  }
  timer = setTimeout(step, 800);
}

/* ---------- settings ---------- */
function settings() {
  openModal(`<h2>Settings</h2>
    <div class="row center">
      <button class="btn ${S.theme === 'light' ? '' : 'alt'}" data-theme-set="light">☀️ Light mode</button>
      <button class="btn ${S.theme === 'dark' ? '' : 'alt'}" data-theme-set="dark">🌙 Dark mode</button></div>
    <h3>Backup</h3><textarea id="backup" placeholder="Save code"></textarea>
    <div class="row center"><button class="btn alt" data-act="export">Create save code</button>
      <button class="btn alt" data-act="import">Load save code</button></div>
    <button class="btn danger" data-act="reset">Reset game</button>
    <button class="btn" data-act="close">Close</button>`);
}

async function refreshMarket() {
  if (tab !== 'market') return;
  tradeLoading = true; render();
  try {
    await ensureTradeAccount();
    const {data, error} = await tradeClient.from('trade_listings').select('id,seller_id,seller_name,card,price,created_at').eq('status','listed').order('created_at',{ascending:false}).limit(80);
    if (error) throw error;
    const {data:{user}} = await tradeClient.auth.getUser();
    const host = $('#marketListings'); if (!host) return;
    host.innerHTML = data.length ? data.map(item => `<div class="panel" style="display:flex;align-items:center;gap:12px;margin:0">
      <div style="width:110px;flex:none">${cardHTML(item.card)}</div><div style="text-align:left;min-width:0"><b>${esc(byId(item.card.sp)?.name || 'Card')} · Lv ${Number(item.card.lvl)||1}</b>
      <div class="muted">By ${esc(item.seller_name)} · 🪙${item.price}</div>
      ${item.seller_id === user.id ? `<button class="btn alt" data-tradecancel="${item.id}">Cancel listing</button>` : `<button class="btn" data-tradebuy="${item.id}">Buy</button>`}</div></div>`).join('') : '<p class="muted">No cards listed yet.</p>';
  } catch (error) { const host = $('#marketListings'); if (host) host.innerHTML = `<p class="muted">${esc(tradeError(error))}</p>`; }
  finally { tradeLoading = false; }
}
async function loadTradeAccount() {
  try {
    await ensureTradeAccount();
    const [{data:code,error:codeError},{data:balance,error:balanceError}] = await Promise.all([
      tradeClient.rpc('trade_my_code'), tradeClient.rpc('trade_balance')
    ]);
    if (codeError) throw codeError; if (balanceError) throw balanceError;
    tradeCode = String(code || ''); S.coins = Number(balance)||0; save();
    const host = $('#tradeAccountInfo'); if (host) host.innerHTML = `Your account code: <b>${esc(tradeCode)}</b> <button class="btn alt" data-act="copytradecode">Copy</button>`;
    render(); toast('Trade wallet loaded');
  } catch(error) { toast(tradeError(error)); }
}
function showTransferForm() {
  if (!tradeCode) return loadTradeAccount().then(() => { if (tradeCode) showTransferForm(); });
  openModal(`<div class="trade-head"><button class="trade-back" data-act="close" aria-label="Back">←</button><div><h2>Send coins</h2><p class="muted">Transfer to another player's wallet</p></div></div>
    <div class="trade-balance"><span>Available balance</span><b>🪙 ${S.coins.toLocaleString()}</b></div>
    <label class="trade-field">Recipient's account code<input id="transferRecipient" type="text" maxlength="12" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Enter 12-character code" required></label>
    <label class="trade-field">Amount<input id="transferAmount" type="number" min="1" max="1000000" step="1" inputmode="numeric" placeholder="0" required></label>
    <div class="trade-quick"><span>Quick amount</span><div class="row"><button class="chip-btn" data-transfer-amount="25">25</button><button class="chip-btn" data-transfer-amount="100">100</button><button class="chip-btn" data-transfer-amount="250">250</button><button class="chip-btn" data-transfer-amount="${S.coins}" ${S.coins ? '' : 'disabled'}>Max</button></div></div>
    <p class="trade-hint">Check the code with the recipient before sending. Transfers cannot be reversed.</p>
    <button class="btn trade-primary" data-act="reviewtransfer">Review transfer</button>`, true);
  $('#transferRecipient')?.focus();
}
function reviewTradeCoins() {
  const code = $('#transferRecipient')?.value.trim().toUpperCase() || '';
  const amount = Number($('#transferAmount')?.value);
  if (!/^[0-9A-F]{12}$/.test(code)) return toast('Enter a 12-character account code');
  if (!Number.isInteger(amount) || amount < 1 || amount > 1000000) return toast('Enter a whole number from 1 to 1000000');
  if (amount > S.coins) return toast('You do not have enough coins');
  pendingTransfer = {code, amount};
  openModal(`<div class="trade-head"><button class="trade-back" data-act="backtransfer" aria-label="Back">←</button><div><h2>Confirm transfer</h2><p class="muted">Review the details before sending</p></div></div>
    <div class="transfer-review"><div><span>To account</span><b>${esc(code)}</b></div><div><span>Amount</span><b>🪙 ${amount.toLocaleString()}</b></div><div><span>Balance after</span><b>🪙 ${(S.coins-amount).toLocaleString()}</b></div></div>
    <p class="trade-hint">This transfer is final. Make sure the account code is correct.</p>
    <button class="btn trade-primary" data-act="confirmtransfer">Confirm and send 🪙${amount.toLocaleString()}</button>`, true);
}
function backToTransferForm() {
  const prior = pendingTransfer;
  pendingTransfer = null;
  showTransferForm();
  if (prior) { $('#transferRecipient').value = prior.code; $('#transferAmount').value = prior.amount; }
}
async function sendTradeCoins() {
  if (!pendingTransfer) return;
  const {code, amount} = pendingTransfer;
  try {
    await ensureTradeAccount();
    const {data,error} = await tradeClient.rpc('trade_transfer', {p_recipient:code,p_amount:amount});
    if (error) throw error;
    S.coins = Number(data)||0; pendingTransfer = null; save(); closeModal(); render(); toast(`Sent 🪙${amount}`);
  } catch(error) { toast(tradeError(error)); }
}
async function copyTradeCode() {
  try { await navigator.clipboard.writeText(tradeCode); toast('Account code copied'); }
  catch { toast(`Your account code is ${tradeCode}`); }
}
function setListingPrice(value) { const field = $('#listingPrice'); if (field) { field.value = value; field.focus(); } }
function setTransferAmount(value) { const field = $('#transferAmount'); if (field) { field.value = value; field.focus(); } }
async function listTradeCard() {
  if (!S.cards.length) return toast('You have no cards to trade');
  try { await ensureTradeAccount(); }
  catch (error) { return toast(tradeError(error)); }
  openModal(`<h2>Choose a card to list</h2><p class="muted">The card is removed from your local collection until it is bought or you cancel the listing.</p>
    <div class="grid" style="width:100%">${S.cards.map(c => slotHTML(c)).join('')}</div><button class="btn alt" data-act="close">Cancel</button>`);
  document.querySelectorAll('#modal [data-card]').forEach(el => { el.dataset.marketcard = el.dataset.card; delete el.dataset.card; });
}
async function submitTradeListing(id) {
  const c = S.cards.find(x => x.id === Number(id)); if (!c) return;
  pendingListingCard = c;
  const suggested = Math.max(10, sellPrice(c) * 3);
  openModal(`<div class="trade-head"><button class="trade-back" data-act="close" aria-label="Back">←</button><div><h2>Set your price</h2><p class="muted">Choose what you want for this card</p></div></div>
    <div class="price-preview">${cardHTML(c)}<div><b>${esc(byId(c.sp).name)}</b><span>Lv ${c.lvl} · ${RARITIES[byId(c.sp).rarity].name}</span></div></div>
    <label class="trade-field">Price in coins<input id="listingPrice" type="number" min="1" max="1000000" step="1" inputmode="numeric" value="${suggested}" required></label>
    <div class="trade-quick"><span>Quick prices</span><div class="row"><button class="chip-btn" data-price="${suggested}">Suggested · ${suggested}</button><button class="chip-btn" data-price="100">100</button><button class="chip-btn" data-price="500">500</button><button class="chip-btn" data-price="1000">1,000</button></div></div>
    <p class="trade-hint">Your card stays in the marketplace until someone buys it or you cancel the listing.</p>
    <button class="btn trade-primary" data-act="publishlisting">List card</button>`, true);
  $('#listingPrice')?.focus(); $('#listingPrice')?.select();
}
async function publishTradeListing() {
  const c = pendingListingCard;
  if (!c || !S.cards.some(x => x.id === c.id)) return;
  const price = Number($('#listingPrice')?.value);
  if (!Number.isInteger(price) || price < 1 || price > 1000000) return toast('Enter a whole number from 1 to 1000000');
  try {
    await ensureTradeAccount();
    const {error} = await tradeClient.rpc('trade_list', {p_card:c, p_price:price, p_name:S.name});
    if (error) throw error;
    S.cards = S.cards.filter(x => x.id !== c.id); S.team = S.team.filter(x => x !== c.id); pendingListingCard = null; save(); closeModal(); await refreshMarket();
    toast('Card listed');
  } catch(error) { toast(tradeError(error)); }
}
async function buyTradeListing(id) {
  try {
    await ensureTradeAccount();
    const {data, error} = await tradeClient.rpc('trade_buy', {p_listing:Number(id)});
    if (error) throw error;
    const card = data.card;
    if (!byId(card.sp) || !FINISHES[card.finish]) throw new Error('Trade returned an invalid card');
    card.id = S.nextId++; S.cards.push(card);
    const {data:balance, error:balanceError} = await tradeClient.rpc('trade_balance');
    if (balanceError) throw balanceError;
    S.coins = Number(balance)||0; save(); render(); await refreshMarket(); toast('Card bought');
  } catch(error) { toast(tradeError(error)); }
}
async function cancelTradeListing(id) {
  try {
    const {data:item, error:readError} = await tradeClient.from('trade_listings').select('card').eq('id',id).eq('status','listed').single();
    if (readError) throw readError;
    const {data, error} = await tradeClient.rpc('trade_cancel', {p_listing:Number(id)});
    if (error) throw error;
    if (!data) throw new Error('Listing is no longer available');
    const card = item.card; card.id = S.nextId++; S.cards.push(card); save(); render(); await refreshMarket(); toast('Listing cancelled; card returned');
  } catch(error) { toast(tradeError(error)); }
}

/* ---------- events ---------- */
const actions = {
  close: closeModal,
  next: el => revealNext(el.dataset.id),
  summary: el => summary(el.dataset.id),
  skip: () => {},
  gift() {
    const today = new Date().toDateString();
    if (S.lastGift === today) return;
    S.lastGift = today; S.coins += 150; S.packs.basic = (S.packs.basic || 0) + 1;
    save(); render(); toast('Gift claimed: 150 coins and a Meadow Pack');
  },
  marketrefresh: refreshMarket,
  marketlist: listTradeCard,
  tradeaccount: loadTradeAccount,
  transfercoins: showTransferForm,
  sendtransfer: sendTradeCoins,
  reviewtransfer: reviewTradeCoins,
  confirmtransfer: sendTradeCoins,
  backtransfer: backToTransferForm,
  publishlisting: publishTradeListing,
  copytradecode: copyTradeCode,
  sellmode() { sellMode = !sellMode; picked.clear(); render(); },
  sellpicked() {
    if (!confirm(`Sell ${picked.size} cards?`)) return;
    sell([...picked]); picked.clear(); sellMode = false; render();
  },
  pickteam: teamPicker,
  best() {
    S.team = S.cards.slice().sort((a, b) => power(b) - power(a)).slice(0, 3).map(c => c.id);
    save(); render();
    if (!S.team.length) toast('Open a pack first');
  },
  export() {
    const box = $('#backup');
    box.value = btoa(unescape(encodeURIComponent(JSON.stringify(S))));
    box.select();
  },
  import() {
    try {
      const data = JSON.parse(decodeURIComponent(escape(atob($('#backup').value.trim()))));
      if (!Array.isArray(data.cards)) throw new Error('bad');
      S = cleanSave(data); save(); closeModal(); toast('Save loaded');
    } catch (e) { toast('That save code is not valid'); }
  },
  reset() {
    if (!confirm('Delete all cards and coins and start again?')) return;
    const theme = S.theme;
    S = freshSave(); S.theme = theme; save(); closeModal();
  }
};
let draggingCard = null, suppressCardClick = false;
document.addEventListener('dragstart', e => {
  const card = e.target.closest('#view .grid [data-card]');
  if (!card || tab !== 'inventory' || sellMode) { e.preventDefault(); return; }
  draggingCard = Number(card.dataset.card);
  card.classList.add('dragging');
  e.dataTransfer.effectAllowed = 'move';
  e.dataTransfer.setData('text/plain', String(draggingCard));
});
document.addEventListener('dragend', e => {
  const card = e.target.closest('#view .grid [data-card]');
  if (card) card.classList.remove('dragging');
  draggingCard = null;
});
document.addEventListener('dragover', e => {
  if (draggingCard !== null && e.target.closest('#view .grid [data-card]')) e.preventDefault();
});
document.addEventListener('drop', e => {
  const target = e.target.closest('#view .grid [data-card]');
  if (!target || draggingCard === null) return;
  e.preventDefault();
  const from = S.cards.findIndex(c => c.id === draggingCard);
  const to = S.cards.findIndex(c => c.id === Number(target.dataset.card));
  if (from < 0 || to < 0 || from === to) return;
  const [moved] = S.cards.splice(from, 1);
  S.cards.splice(from < to ? to - 1 : to, 0, moved);
  sort = 'manual';
  save(); render();
  suppressCardClick = true;
  setTimeout(() => { suppressCardClick = false; }, 0);
});
document.addEventListener('click', e => {
  const el = e.target.closest('button');
  if (!el) return;
  const d = el.dataset;
  if (d.card && suppressCardClick) { e.preventDefault(); return; }
  if (d.tab) { tab = d.tab; sellMode = false; picked.clear(); render(); $('#view').scrollTop = 0; if (tab === 'market') refreshMarket(); else if (tab === 'account') loadTradeAccount(); }
  else if (el.id === 'settingsBtn') settings();
  else if (d.price) setListingPrice(d.price);
  else if (d.transferAmount) setTransferAmount(d.transferAmount);
  else if (d.filter) { filter = d.filter; render(); }
  else if (d.pack) showPack(d.pack);
  else if (d.open) openPack(d.open);
  else if (d.marketcard) submitTradeListing(d.marketcard);
  else if (d.tradebuy) buyTradeListing(d.tradebuy);
  else if (d.tradecancel) cancelTradeListing(d.tradecancel);
  else if (d.buy) {
    const p = packById(d.buy);
    if (S.coins < p.price) return;
    S.coins -= p.price; S.packs[p.id] = (S.packs[p.id] || 0) + 1;
    save(); render(); toast(`${p.name} added to your inventory`);
  }
  else if (d.card) {
    const id = Number(d.card);
    if (sellMode) { picked.has(id) ? picked.delete(id) : picked.add(id); render(); }
    else showCard(id);
  }
  else if (d.team) {
    const id = Number(d.team), at = S.team.indexOf(id);
    if (at >= 0) S.team.splice(at, 1);
    else if (S.team.length < 3) S.team.push(id);
    else return toast('The team is full. Tap a selected card to remove it.');
    save(); teamPicker();
  }
  else if (d.sell) { if (confirm('Sell this card?')) { sell([Number(d.sell)]); closeModal(); } }
  else if (d.fight) fight(Number(d.fight));
  else if (d.avatar) {
    if (!S.seen.includes(d.avatar)) return toast('Not discovered yet');
    S.avatar = d.avatar; save(); render();
  }
  else if (d.themeSet) { S.theme = d.themeSet; save(); render(); settings(); }
  else if (d.act) actions[d.act](el);
});
document.addEventListener('change', e => {
  if (e.target.id === 'sort') { sort = e.target.value; render(); }
  if (e.target.id === 'name') { S.name = e.target.value.trim() || 'Trainer'; save(); }
});
window.addEventListener('resize', () => { if (tab === 'inventory' && $('#modal')?.classList.contains('hidden')) render(); });

render();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('service-worker.js').catch(() => {});
