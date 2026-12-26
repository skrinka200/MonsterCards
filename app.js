'use strict';
const KEY = 'wildlings-save-v1';
const MAX_LEVEL = 50;
const MAX_STARS = 3, MERGE_COUNT = 3, STAR_BONUS = 0.2;
const starsOf = c => Math.min(MAX_STARS, Math.max(0, Math.floor(Number(c.stars) || 0)));
const starText = c => '★'.repeat(starsOf(c));
const $ = s => document.querySelector(s);
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const SPECIES_BY_ID = new Map(SPECIES.map(s => [s.id, s]));
const byId = id => SPECIES_BY_ID.get(id);
const packById = id => PACKS.find(p => p.id === id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* ---------- shop stock ---------- */
// The stock changes every 5 minutes. It is computed from the time, so reloading does not reroll it.
const STOCK_MS = 5 * 60 * 1000;
const stockSlot = () => Math.floor(Date.now() / STOCK_MS);
function stockRoll(text) {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function stockLeft(p) {
  const slot = stockSlot();
  if (S.stock?.slot !== slot) S.stock = {slot, bought:{}};
  if (stockRoll(`${slot}:${p.id}`) * 100 >= p.stock) return 0;
  const size = 1 + Math.floor(stockRoll(`${slot}:${p.id}:n`) * p.max);
  return Math.max(0, size - (S.stock.bought[p.id] || 0));
}
const restockText = () => {
  const s = Math.ceil((STOCK_MS - Date.now() % STOCK_MS) / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/* ---------- sounds ---------- */
// Made in the browser with Web Audio, so there are no sound files to upload.
let audio;
function sfx(name) {
  if (!S.sound) return;
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume();
    const now = audio.currentTime;
    const tone = (freq, at, length, type = 'triangle', volume = 0.12, to = freq) => {
      const o = audio.createOscillator(), g = audio.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, now + at);
      o.frequency.exponentialRampToValueAtTime(to, now + at + length);
      g.gain.setValueAtTime(volume, now + at);
      g.gain.exponentialRampToValueAtTime(0.001, now + at + length);
      o.connect(g).connect(audio.destination);
      o.start(now + at); o.stop(now + at + length);
    };
    const noise = (at, length, volume, cut) => {
      const buffer = audio.createBuffer(1, Math.ceil(audio.sampleRate * length), audio.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
      const src = audio.createBufferSource(), filter = audio.createBiquadFilter(), g = audio.createGain();
      src.buffer = buffer; filter.type = 'lowpass'; filter.frequency.value = cut; g.gain.value = volume;
      src.connect(filter).connect(g).connect(audio.destination);
      src.start(now + at);
    };
    const notes = (list, step, length, type, volume) => list.forEach((f, i) => tone(f, i * step, length, type, volume));
    ({
      tear: () => { noise(0, 0.35, 0.3, 5000); tone(180, 0, 0.3, 'sawtooth', 0.05, 700); },
      flip: () => noise(0, 0.12, 0.2, 2500),
      rare: () => notes([523, 659, 784], 0.08, 0.3),
      legend: () => { notes([523, 659, 784, 1047, 1319], 0.1, 0.5); notes([262, 330, 392], 0.1, 0.8, 'sine', 0.1); },
      merge: () => { tone(200, 0, 0.6, 'sawtooth', 0.06, 900); notes([784, 1047, 1568].map(f => f), 0.09, 0.35); },
      attack: () => { noise(0, 0.15, 0.35, 1800); tone(160, 0, 0.15, 'square', 0.1, 60); },
      block: () => { tone(900, 0, 0.12, 'square', 0.06, 500); noise(0, 0.08, 0.2, 6000); },
      ability: () => { tone(300, 0, 0.35, 'sawtooth', 0.09, 1200); noise(0.2, 0.25, 0.3, 3000); },
      coin: () => notes([988, 1319], 0.07, 0.2, 'square', 0.05),
      win: () => notes([523, 659, 784, 1047], 0.13, 0.35),
      lose: () => notes([392, 330, 262, 196], 0.17, 0.35, 'sine', 0.14)
    })[name]?.();
  } catch (e) { /* sound is only a bonus */ }
}

/* ---------- save ---------- */
function freshSave() {
  return {name:'Trainer', avatar:'nature0', coins:300, packs:{basic:2}, cards:[], seen:[], team:[],
    nextId:1, lastGift:'', sound:true, theme:'light', tradeKnownCoins:null, duelCode:'', stats:{opened:0, wins:0, losses:0, pvpWins:0, pvpLosses:0}};
}
function cleanSave(raw) {
  const d = freshSave();
  const s = Object.assign(d, raw);
  s.stats = Object.assign({opened:0, wins:0, losses:0, pvpWins:0, pvpLosses:0}, s.stats);
  s.cards = (Array.isArray(s.cards) ? s.cards : []).filter(c => byId(c.sp) && FINISHES[c.finish]);
  s.coins = Math.max(0, Number(s.coins) || 0);
  s.tradeKnownCoins = s.tradeKnownCoins == null || !Number.isFinite(Number(s.tradeKnownCoins)) ? null : Math.max(0, Number(s.tradeKnownCoins));
  s.team = (Array.isArray(s.team) ? s.team : []).filter(id => s.cards.some(c => c.id === id)).slice(0, 3);
  return s;
}
let S;
try { S = cleanSave(JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) { S = freshSave(); }
const tradeClient = window.supabase?.createClient(window.SUPABASE_URL, window.SUPABASE_PUBLISHABLE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true }
});
let tradeLoading = false;
let pendingListingCard = null;
async function ensureTradeAccount() {
  if (!tradeClient) throw new Error('Supabase client is not configured');
  let {data:{session}} = await tradeClient.auth.getSession();
  // A user deleted in Supabase stays logged in inside the browser: drop that session and start a new one.
  if (session) {
    const {error} = await tradeClient.auth.getUser();
    if (error && (error.code === 'user_not_found' || /sub claim in JWT does not exist/i.test(error.message))) {
      await tradeClient.auth.signOut({scope: 'local'});
      S.tradeKnownCoins = null; session = null;
    }
  }
  if (!session) {
    const result = await tradeClient.auth.signInAnonymously();
    if (result.error) throw result.error;
  }
  const {error:initError} = await tradeClient.rpc('trade_initialize', {p_name:S.name, p_coins:S.coins});
  if (initError) throw initError;
  const {data, error} = await tradeClient.rpc('trade_reconcile', {p_local:S.coins, p_known:S.tradeKnownCoins});
  if (error) throw error;
  S.coins = Math.max(0, Number(data) || 0);
  S.tradeKnownCoins = S.coins;
  save();
}
function tradeError(error) {
  const msg = error?.message || String(error);
  if (/anonymous|sign.?ups.*disabled/i.test(msg)) return 'Supabase: zapni Anonymous sign-ins v Authentication → Providers.';
  if (/function|schema cache|relation|does not exist/i.test(msg)) return 'V Supabase ještě spusť soubor supabase-setup.sql v SQL Editoru.';
  return `Trade error: ${msg}`;
}
async function syncTradeWallet() {
  try { await ensureTradeAccount(); if (tab === 'account') render(); }
  catch(error) { toast(tradeError(error)); }
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); }
  catch (e) { toast('Could not save the game in this browser'); }
  $('#coins').textContent = S.coins;
}

/* ---------- card maths ---------- */
function stats(c) {
  const sp = byId(c.sp), R = RARITIES[sp.rarity], m = (1 + 0.05 * (c.lvl - 1)) * FINISHES[c.finish].mult * (1 + STAR_BONUS * starsOf(c));
  const tilt = ((sp.seed * 7) % 5 - 2) * 0.06; // some species are tankier, some hit harder
  return {hp: Math.round(R.hp * (1 + tilt) * m), def: Math.round(R.def * (1 + tilt) * m), pow: Math.round(R.pow * (1 - tilt) * m)};
}
const power = c => { const s = stats(c); return s.hp + s.def * 2 + s.pow * 3; };
const sellPrice = c => Math.round(Number(c.worth) > 0 ? Number(c.worth) : RARITIES[byId(c.sp).rarity].sell * FINISHES[c.finish].sell);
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
function randomSpecies(rarity, els) {
  const list = SPECIES.filter(s => s.rarity === rarity && (!els || els.includes(s.el)));
  return list[rnd(0, list.length - 1)];
}

/* ---------- rendering helpers ---------- */
function cardHTML(c) {
  const sp = byId(c.sp), E = ELEMENTS[sp.el], R = RARITIES[sp.rarity], s = stats(c);
  return `<div class="cardbox"><div class="card ${c.finish}" style="--c1:${E.c1};--c2:${E.c2};--r:${R.color}">
    <div class="top"><span>${sp.name}${starsOf(c) ? ` <i class="stars">${starText(c)}</i>` : ''}</span><span>Lv ${c.lvl}</span></div>
    <img class="art" src="${creatureArt(sp)}" alt="${sp.name}">
    <div class="meta"><span>${E.icon} ${E.name}</span><span style="color:${R.color}">★ ${R.name}</span></div>
    <div class="stats"><div>❤️ HP ${s.hp}</div><div>🛡️ DEF ${s.def}</div></div>
    <div class="abil"><b><span>${sp.ability}</span><span>${s.pow}</span></b><small>${E.name} ability · ${FINISHES[c.finish].name}</small></div>
  </div></div>`;
}
function tileHTML(c, extra = '') {
  const sp = byId(c.sp), E = ELEMENTS[sp.el], R = RARITIES[sp.rarity], s = stats(c);
  const finish = c.finish === 'normal' ? '' : `<span class="finish">${c.finish === 'shiny' ? '✨ ' : ''}${FINISHES[c.finish].name}</span>`;
  return `<button class="tile ${c.finish} ${extra}" data-card="${c.id}" draggable="true" style="--r:${R.color};--bg-el:${E.bg}">
    <span class="pic"><img loading="lazy" decoding="async" src="${creatureArt(sp)}" alt="">
      <span class="el" title="${E.name}">${E.icon}</span><span class="lvl">Lv ${c.lvl}</span>${finish}
      ${S.team.includes(c.id) ? '<span class="inteam">Team</span>' : ''}${c.locked ? '<span class="lockmark">🔒</span>' : ''}</span>
    <span class="info"><b>${sp.name}</b><span class="rarity">${R.name}${starsOf(c) ? ` <i class="stars">${starText(c)}</i>` : ''}</span>
      <span class="nums"><span title="HP">❤️${s.hp}</span><span title="Defense">🛡️${s.def}</span><span title="Attack">⚔️${s.pow}</span></span></span>
  </button>`;
}
const PAGE_SIZE = 24, COLLECTION_SIZE = 40;
const pages = {inv: 0, team: 0, trade: 0, col: 0, merge: 0, bundle: 0};
// Returns the items of the current page and the page buttons for them.
function paginate(key, list, size = PAGE_SIZE) {
  const count = Math.max(1, Math.ceil(list.length / size));
  const at = pages[key] = Math.min(Math.max(0, pages[key]), count - 1);
  const btn = (to, label, name) => `<button data-page="${key}" data-to="${to}" aria-label="${name}" ${to < 0 || to >= count || to === at ? 'disabled' : ''}>${label}</button>`;
  return {items: list.slice(at * size, (at + 1) * size), pager: count < 2 ? '' :
    `<div class="pager">${btn(0, '«', 'First page')}${btn(at - 1, '‹', 'Previous page')}<span>${at + 1} / ${count}</span>${btn(at + 1, '›', 'Next page')}${btn(count - 1, '»', 'Last page')}</div>`};
}
const SORTS = {manual:'My order', new:'Newest', rarity:'Rarity', element:'Element', level:'Level', power:'Power', merged:'★ Merged only'};
// Own drop-down instead of <select>, which opens the Android system menu.
let sortOpen = false;
// Rarity and element sorting also split the cards into titled groups.
function tileGroups(cards, all) {
  const tiles = list => `<div class="tiles">${list.map(c => tileHTML(c, picked.has(c.id) ? 'picked' : '')).join('')}</div>`;
  if (sort !== 'rarity' && sort !== 'element') return tiles(cards);
  const key = c => sort === 'rarity' ? byId(c.sp).rarity : byId(c.sp).el;
  return [...new Set(cards.map(key))].map(k => {
    const list = cards.filter(c => key(c) === k);
    const label = sort === 'rarity' ? `<i style="background:${RARITIES[k].color}"></i>${RARITIES[k].name}` : `${ELEMENTS[k].icon} ${ELEMENTS[k].name}`;
    return `<h4 class="group">${label}<span>${all.filter(c => key(c) === k).length}</span></h4>${tiles(list)}`;
  }).join('');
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
    const packs = PACKS.filter(p => S.packs[p.id] > 0);
    const count = el => S.cards.filter(c => byId(c.sp).el === el).length;
    const damaged = S.cards.filter(c => c.finish === 'damaged').length;
    if (filter !== 'all' && !(filter === 'damaged' ? damaged : count(filter))) filter = 'all';
    const cards = S.cards.filter(c => filter === 'all' || (filter === 'damaged' ? c.finish === 'damaged' : byId(c.sp).el === filter))
      .filter(c => sort !== 'merged' || starsOf(c));
    const order = {
      manual: () => 0,
      new: (a, b) => b.id - a.id,
      rarity: (a, b) => byId(b.sp).rarity - byId(a.sp).rarity || power(b) - power(a),
      element: (a, b) => Object.keys(ELEMENTS).indexOf(byId(a.sp).el) - Object.keys(ELEMENTS).indexOf(byId(b.sp).el) || power(b) - power(a),
      level: (a, b) => b.lvl - a.lvl,
      power: (a, b) => power(b) - power(a),
      merged: (a, b) => starsOf(b) - starsOf(a) || power(b) - power(a)
    };
    cards.sort(order[sort]);
    const view = paginate('inv', cards);
    const chip = (k, label, n) => `<button class="${filter === k ? 'on' : ''}" data-filter="${k}">${label} <small>${n}</small></button>`;
    const total = S.cards.filter(c => picked.has(c.id)).reduce((a, c) => a + sellPrice(c), 0);
    return `${packs.length ? `<section class="inv-packs"><h2>Packs</h2><div class="packlist">${packs.map(p => `<button class="packrow" data-pack="${p.id}">
        <img src="${packArt(p)}" alt=""><span><b>${p.name}</b><span class="muted">${p.cards} cards · you have ${S.packs[p.id]}</span></span><span class="go">Open</span></button>`).join('')}</div></section>` : ''}
      <div class="inv-head"><h2>Cards <span class="muted">${S.cards.length}</span></h2>
        ${S.cards.length ? `<div class="sortmenu"><button class="sortbtn" data-act="sortmenu" aria-expanded="${sortOpen}">Sort: <b>${SORTS[sort]}</b> ▾</button>
          ${sortOpen ? `<div class="sortlist">${Object.entries(SORTS).map(([k, n]) => `<button class="${k === sort ? 'on' : ''}" data-sort="${k}">${n}</button>`).join('')}</div>` : ''}</div>
        <button class="btn alt" data-act="mergelist">Merge${mergeGroups().length ? ` <span class="count">${mergeGroups().length}</span>` : ''}</button>
        <button class="btn alt" data-act="sellmode">${sellMode ? 'Cancel' : 'Sell'}</button>` : ''}</div>
      ${S.cards.length ? `<div class="chips filters">${chip('all', 'All', S.cards.length)}
        ${damaged ? chip('damaged', '🩹 Damaged', damaged) : ''}
        ${Object.entries(ELEMENTS).filter(([k]) => count(k)).map(([k, e]) => chip(k, `${e.icon} ${e.name}`, count(k))).join('')}</div>
        ${sort === 'merged' && !cards.length ? '<p class="muted">No merged cards here yet. Merge 3 copies of a card to get a ★.</p>' : ''}
        ${tileGroups(view.items, cards)}
        ${view.pager}
        <p class="muted" style="margin-top:12px">${sellMode ? 'Tap the cards you want to sell.' : sort === 'manual' ? 'Tap a card to see it. Drag cards to change their order.' : 'Tap a card to see it.'}</p>`
      : `<div class="panel empty"><p>You have no cards yet.</p>${packs.length ? '<p class="muted">Open a pack above to get your first ones.</p>' : '<button class="btn" data-tab="shop">Go to shop</button>'}</div>`}
      ${sellMode ? `<div class="sellbar"><b>${picked.size} selected</b><button class="btn" data-act="sellpicked" ${picked.size ? '' : 'disabled'}>Sell for 🪙${total}</button></div>` : ''}`;
  },
  shop() {
    const ready = S.lastGift !== new Date().toDateString();
    return `<h2>Shop</h2>
      <div class="hero"><span class="hero-ico">🎁</span><div><b>Daily gift</b><small>150 coins and a Meadow Pack</small></div>
        <button class="btn" data-act="gift" ${ready ? '' : 'disabled'}>${ready ? 'Claim' : 'Tomorrow'}</button></div>
      <p class="muted restock">New stock in <b id="restock">${restockText()}</b></p>
      ${[['Classic packs', false], ['Element packs', true]].map(([title, themed]) => `<h3>${title}</h3>
      <div class="shop">${PACKS.filter(p => !p.drop && !!p.els === themed).sort((x, y) => x.price - y.price).map(p => `<div class="panel product">
        <div class="product-art" style="--p:${p.c[0]}"><img src="${packArt(p)}" alt=""></div>
        <b class="product-name">${p.name}</b><div class="muted">${p.cards} cards · Lv ${p.lvl[0]}–${p.lvl[1]}</div>
        ${p.els ? `<div class="muted">${p.els.map(k => `${ELEMENTS[k].icon} ${ELEMENTS[k].name}`).join(' · ')}</div>` : ''}
        <div class="oddsbar">${p.odds.map((o, i) => o ? `<i style="flex:${o};background:${RARITIES[i].color}"></i>` : '').join('')}</div>
        <div class="odds">${p.odds.map((o, i) => o ? `<div><span><i style="background:${RARITIES[i].color}"></i>${RARITIES[i].name}</span><b>${o}%</b></div>` : '').join('')}
          <div><span>✨ Shiny</span><b>${p.shiny}%</b></div></div>
        <div class="stock ${stockLeft(p) ? '' : 'out'}">${stockLeft(p) ? `In stock: ${stockLeft(p)}` : 'Out of stock'} <small>· chance ${p.stock}%</small></div>
        <button class="btn" data-buy="${p.id}" ${stockLeft(p) && S.coins >= p.price ? '' : 'disabled'}>${stockLeft(p) ? `Buy · 🪙${p.price}` : 'Sold out'}</button>
      </div>`).join('')}</div>`).join('')}
      <p class="muted note">All coins are earned in the game. Sell cards or win battles to get more.</p>`;
  },
  market() {
    return `<h2>Card market</h2>
      <div class="hero"><span class="hero-ico">🪙</span><div><b>${S.coins} coins</b><small>Your trade wallet</small></div></div>
      <div class="actions"><button class="btn" data-act="marketlist">List a card</button>
        <button class="btn" data-act="marketpack">Sell a pack</button>
        <button class="btn" data-act="marketbundle">Sell card set</button>
        <button class="btn alt" data-act="marketrefresh">Refresh</button></div>
      <div id="marketListings" class="listings"><p class="muted">${tradeLoading ? 'Loading trades…' : 'Press Refresh to load the marketplace.'}</p></div>`;
  },
  battle() {
    const team = S.team.map(id => S.cards.find(c => c.id === id));
    return `<h2>Battle</h2>
      <div class="panel squad"><div class="squad-head"><b>Your team <span class="muted">${team.length}/3</span></b>
        <button class="link" data-act="best">Best team</button></div>
        <div class="team">${[0,1,2].map(i => team[i]
          ? `<button data-act="pickteam">${cardHTML(team[i])}</button>`
          : '<button class="empty-card" data-act="pickteam" aria-label="Choose card">+</button>').join('')}</div>
        <button class="btn alt wide" data-act="pickteam">Choose team</button>
        <p class="muted">Winners earn coins, and your cards earn XP and level up.</p></div>
      ${typeof duelPanel === 'function' ? duelPanel() : ''}
      <h3>Battle routes <span class="muted">${ARENAS.length}</span></h3>
      <div class="arena-list">${ARENAS.map((a, i) => {
        const gap = a.name.indexOf(' ');
        return `<div class="route ${a.boss ? 'boss' : ''}"><span class="route-ico">${a.name.slice(0, gap)}</span>
          <div class="route-info"><b>${a.name.slice(gap + 1)}${a.boss ? ' <em>Boss</em>' : ''}</b>
          <small>${a.boss ? 'Boss duel' : `${a.size} opponents`} · Lv ${a.lvl[0]}–${a.lvl[1]}</small>
          <small class="reward">🪙${a.coins} · ${a.xp} XP</small>${i === ARENAS.length - 1 ? `<small class="reward">🎁 ${VAULT_CHANCE * 100}% drop: 100-card pack</small>` : ''}</div>
          <button class="btn" data-fight="${i}" ${team.length ? '' : 'disabled'}>Fight</button></div>`;
      }).join('')}</div>
      <h3>Element strengths <span class="muted">1.5× damage</span></h3>
      <div class="panel strengths">${Object.values(ELEMENTS).map(e => `<div><span>${e.icon} ${e.name}</span><b>${e.strong.map(k => ELEMENTS[k].icon).join(' ')}</b></div>`).join('')}</div>`;
  },
  account() {
    const best = S.cards.slice().sort((a, b) => power(b) - power(a))[0];
    const col = paginate('col', SPECIES.slice().sort((a, b) => a.rarity - b.rarity), COLLECTION_SIZE);
    return `<h2>Account</h2>
      <div class="panel profile"><img class="avatar" src="${creatureArt(byId(S.avatar) || SPECIES[0])}" alt="Avatar">
        <div><input type="text" id="name" maxlength="16" value="${esc(S.name)}" aria-label="Player name">
        <div class="muted">Tap a discovered creature in the collection to make it your avatar.</div></div></div>
      <div class="statgrid">
        <div><b>${S.stats.opened}</b>Packs opened</div><div><b>${S.cards.length}</b>Cards owned</div>
        <div><b>${S.stats.pvpWins}–${S.stats.pvpLosses}</b>Friend duels (won–lost)</div><div><b>${S.stats.wins}</b>Battles won</div><div><b>${S.stats.losses}</b>Battles lost</div>
        <div><b>${S.seen.length}/${SPECIES.length}</b>Discovered</div><div><b>${best ? byId(best.sp).name : '—'}</b>Strongest card</div></div>
      <h3>Trade wallet</h3><div class="panel"><b>🪙 ${S.coins} coins available for card trades</b><div class="muted" style="margin-top:5px">Earn coins from battles and use them in the card market.</div></div>
      <h3>Collection <span class="muted">${S.seen.length}/${SPECIES.length}</span></h3>
      <div class="progress"><i style="width:${100 * S.seen.length / SPECIES.length}%"></i></div>
      <div class="grid">${col.items.map(sp => {
        const got = S.seen.includes(sp.id);
        return `<button class="slot ${got ? '' : 'locked'}" data-avatar="${sp.id}" title="${got ? sp.name : '???'}" style="--r:${RARITIES[sp.rarity].color}">
          <img loading="lazy" src="${creatureArt(sp)}" alt="${got ? sp.name : 'Unknown'}"><span class="rar"></span></button>`;
      }).join('')}</div>${col.pager}`;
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
    const sp = randomSpecies(pickRarity(p.odds), p.els);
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
  setTimeout(() => { const o = $('.opening'); if (o) { o.classList.add('tear'); sfx('tear'); } }, 600);
  const run = ++battleRun;
  setTimeout(() => { if (run === battleRun) revealNext(id); }, 1150);
}
function revealNext(packId) {
  const c = pulled[shown++];
  const last = shown === pulled.length;
  const r = byId(c.sp).rarity;
  // Epic and legendary cards stay face down a little longer and light up.
  const delay = r === 4 ? 0.9 : r === 3 ? 0.55 : 0.15;
  const sparks = r >= 3 ? Array.from({length: r === 4 ? 28 : 14}, (_, i) =>
    `<i style="--a:${i * (360 / (r === 4 ? 28 : 14))}deg;--d:${rnd(120, 230)}px;animation-delay:${delay + 0.35 + Math.random() * 0.25}s"></i>`).join('') : '';
  openModal(`<div class="muted">Card ${shown} of ${pulled.length}${c.isNew ? ' · <b>NEW!</b>' : ''}</div>
    <div class="big pull tier${r}" style="--r:${RARITIES[r].color};--delay:${delay}s">
      ${r === 4 ? '<div class="rays"></div>' : ''}
      <div class="pull-inner"><div class="front">${cardHTML(c)}</div><div class="back"><img src="${CARD_BACK}" alt=""></div></div>
      <div class="sparks">${sparks}</div></div>
    <div class="row center">${last
      ? `<button class="btn" data-act="summary" data-id="${packId}">See all cards</button>`
      : `<button class="btn" data-act="next" data-id="${packId}">Next card</button><button class="btn alt" data-act="summary" data-id="${packId}">Reveal all</button>`}</div>`);
  sfx('flip');
  const at = shown;
  if (r >= 2) setTimeout(() => { if (at === shown && $('.pull')) sfx(r === 4 ? 'legend' : 'rare'); }, (delay + 0.3) * 1000);
}
function summary(packId) {
  openModal(`<h2>Your new cards</h2><div class="result">${pulled.map(cardHTML).join('')}</div>
    <div class="row center">${S.packs[packId] > 0 ? `<button class="btn" data-open="${packId}">Open another (${S.packs[packId]})</button>` : ''}
    <button class="btn alt" data-act="close">Done</button></div>`);
}

/* ---------- card detail ---------- */
/* ---------- 3D card ---------- */
// The back of every card: an original pattern with a paw in the middle.
const CARD_BACK = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 250 350">
  <defs>
    <radialGradient id="g" cx="50%" cy="50%" r="70%"><stop offset="0" stop-color="#3fae5f"/><stop offset="1" stop-color="#0f3a26"/></radialGradient>
    <pattern id="p" width="28" height="28" patternUnits="userSpaceOnUse">
      <path d="M14 2 26 14 14 26 2 14Z" fill="none" stroke="#fff" stroke-opacity=".13" stroke-width="1.5"/>
      <circle cx="14" cy="14" r="2" fill="#ffe27a" fill-opacity=".35"/></pattern>
  </defs>
  <rect width="250" height="350" fill="url(#g)"/><rect width="250" height="350" fill="url(#p)"/>
  <rect x="9" y="9" width="232" height="332" rx="12" fill="none" stroke="#f2c14e" stroke-width="5"/>
  <rect x="19" y="19" width="212" height="312" rx="8" fill="none" stroke="#f2c14e" stroke-width="1.5"/>
  <circle cx="125" cy="165" r="68" fill="#14482f" stroke="#f2c14e" stroke-width="5"/>
  <circle cx="125" cy="165" r="57" fill="none" stroke="#f2c14e" stroke-width="1.5" stroke-dasharray="3 6"/>
  <g fill="#ffe27a"><ellipse cx="125" cy="188" rx="27" ry="21"/><ellipse cx="90" cy="163" rx="10" ry="14" transform="rotate(-25 90 163)"/>
    <ellipse cx="110" cy="138" rx="11" ry="16" transform="rotate(-8 110 138)"/><ellipse cx="140" cy="138" rx="11" ry="16" transform="rotate(8 140 138)"/>
    <ellipse cx="160" cy="163" rx="10" ry="14" transform="rotate(25 160 163)"/></g>
  <text x="125" y="282" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="900" font-size="28" letter-spacing="3" fill="#ffe27a">WILDLINGS</text>
</svg>`);
const card3dHTML = c => `<div class="big card3d ${c.finish}"><div class="card3d-inner" style="transform:rotateX(6deg) rotateY(-18deg)">
  <div class="face front">${cardHTML(c)}</div>
  <div class="edge" style="transform:translateZ(-1.5px)"></div><div class="edge"></div><div class="edge" style="transform:translateZ(1.5px)"></div>
  <div class="face back"><img src="${CARD_BACK}" alt="Card back" draggable="false"></div></div></div>`;
let turn = null;
const setTurn = (inner, x, y) => { inner.dataset.x = x; inner.dataset.y = y; inner.style.transform = `rotateX(${x}deg) rotateY(${y}deg)`; };
document.addEventListener('pointerdown', e => {
  const box = e.target.closest('.card3d'); if (!box) return;
  const inner = box.firstElementChild;
  turn = {inner, px: e.clientX, py: e.clientY, x: Number(inner.dataset.x ?? 6), y: Number(inner.dataset.y ?? -18), moved: false};
  inner.classList.add('dragging');
  box.setPointerCapture(e.pointerId);
});
document.addEventListener('pointermove', e => {
  if (!turn) return;
  const dx = e.clientX - turn.px, dy = e.clientY - turn.py;
  if (Math.abs(dx) + Math.abs(dy) > 8) turn.moved = true;
  if (turn.moved) setTurn(turn.inner, Math.max(-35, Math.min(35, turn.x - dy * 0.3)), turn.y + dx * 0.7);
});
function endTurn(e) {
  if (!turn) return;
  turn.inner.classList.remove('dragging');
  if (!turn.moved && e.type === 'pointerup') setTurn(turn.inner, 6, Math.round(turn.y / 180) * 180 + 180 - 18);
  turn = null;
}
document.addEventListener('pointerup', endTurn);
document.addEventListener('pointercancel', endTurn);

function showCard(id) {
  const c = S.cards.find(x => x.id === id);
  if (!c) return;
  openModal(`${card3dHTML(c)}
    <small class="muted">Drag to turn the card · tap to flip it</small>
    <div>${c.lvl >= MAX_LEVEL ? 'Max level' : `XP ${c.xp} / ${xpNeed(c.lvl)}`}</div>
    ${mergeButton(c)}
    <button class="btn alt" data-lock="${c.id}">${c.locked ? '🔓 Unlock card' : '🔒 Lock card'}</button>
    <div class="row center"><button class="btn danger" data-sell="${c.id}" ${c.locked ? 'disabled' : ''}>Sell 🪙${sellPrice(c)}</button>
    <button class="btn alt" data-act="close">Close</button></div>`);
}
function sell(ids) {
  ids = ids.filter(id => !S.cards.find(c => c.id === id)?.locked);
  const gone = S.cards.filter(c => ids.includes(c.id));
  S.coins += gone.reduce((a, c) => a + sellPrice(c), 0);
  S.cards = S.cards.filter(c => !ids.includes(c.id));
  S.team = S.team.filter(i => !ids.includes(i));
  save();
}

/* ---------- merging duplicates ---------- */
const FINISH_RANK = ['damaged', 'normal', 'matte', 'shiny'];
const mergeKey = c => `${c.sp}|${starsOf(c)}`;
// Groups of copies that can be merged right now: same creature with the same number of stars.
function mergeGroups() {
  const groups = new Map();
  S.cards.forEach(c => {
    if (c.locked || starsOf(c) >= MAX_STARS) return;
    const key = mergeKey(c);
    groups.has(key) ? groups.get(key).push(c) : groups.set(key, [c]);
  });
  return [...groups.values()].filter(list => list.length >= MERGE_COUNT)
    .sort((a, b) => byId(b[0].sp).rarity - byId(a[0].sp).rarity || starsOf(b[0]) - starsOf(a[0]) || byId(a[0].sp).name.localeCompare(byId(b[0].sp).name));
}
// The strongest copy stays (or the one the player opened) and the two weakest ones are used up.
function mergePlan(list, keepId) {
  const sorted = list.slice().sort((a, b) => b.lvl - a.lvl || b.xp - a.xp || FINISH_RANK.indexOf(b.finish) - FINISH_RANK.indexOf(a.finish));
  const keep = sorted.find(c => c.id === keepId) || sorted[0];
  const used = sorted.filter(c => c !== keep).slice(1 - MERGE_COUNT);
  const all = [keep, ...used], best = all.reduce((a, c) => c.lvl > a.lvl || (c.lvl === a.lvl && c.xp > a.xp) ? c : a);
  const result = {...keep, stars: starsOf(keep) + 1, lvl: best.lvl, xp: best.xp,
    finish: all.map(c => c.finish).sort((a, b) => FINISH_RANK.indexOf(b) - FINISH_RANK.indexOf(a))[0],
    worth: all.reduce((sum, c) => sum + sellPrice(c), 0)};
  return {keep, used, result};
}
function applyMerge({keep, used, result}) {
  const gone = new Set(used.map(c => c.id));
  Object.assign(keep, result);
  S.cards = S.cards.filter(c => !gone.has(c.id));
  S.team = [...new Set(S.team.map(id => gone.has(id) ? keep.id : id))];
  gone.forEach(id => picked.delete(id));
}
function mergeButton(c) {
  if (starsOf(c) >= MAX_STARS) return '<div class="muted">Maximum stars reached</div>';
  if (c.locked) return '<div class="muted">Locked cards cannot be merged</div>';
  const have = S.cards.filter(x => !x.locked && mergeKey(x) === mergeKey(c)).length;
  return have >= MERGE_COUNT ? `<button class="btn" data-mergecard="${c.id}">Merge ${MERGE_COUNT} → ${'★'.repeat(starsOf(c) + 1)}</button>`
    : `<div class="muted">Merge: you have ${have} of ${MERGE_COUNT} copies${starsOf(c) ? ` with ${starText(c)}` : ''}</div>`;
}
function mergePreview(id) {
  const c = S.cards.find(x => x.id === id); if (!c) return;
  const list = S.cards.filter(x => !x.locked && mergeKey(x) === mergeKey(c));
  if (c.locked || list.length < MERGE_COUNT || starsOf(c) >= MAX_STARS) return;
  const {used, result} = mergePlan(list, id), before = stats(c), after = stats(result);
  openModal(`<h2>Merge ${byId(c.sp).name}</h2><div class="big">${cardHTML(result)}</div>
    <div>HP ${before.hp} → <b>${after.hp}</b> · DEF ${before.def} → <b>${after.def}</b> · ATK ${before.pow} → <b>${after.pow}</b></div>
    <div class="muted">Used up: ${used.map(u => `Lv ${u.lvl} ${FINISHES[u.finish].name}`).join(' and ')}</div>
    <div class="row center"><button class="btn" data-mergedo="${id}">Merge</button><button class="btn alt" data-act="close">Cancel</button></div>`);
}
// The three copies fly together and the upgraded card appears.
let merging = false;
function mergeAnimation(sources, result, done) {
  merging = true;
  const run = ++battleRun;
  openModal(`<h2>Merging…</h2><div class="merge-stage">
    ${sources.map((c, i) => `<div class="merge-src s${i}">${cardHTML(c)}</div>`).join('')}
    <div class="merge-flash"></div><div class="merge-out">${cardHTML(result)}</div></div>`);
  sfx('merge');
  setTimeout(() => { merging = false; if (run === battleRun) done(); }, 2100);
}
function mergeNow(id) {
  if (merging) return;
  const c = S.cards.find(x => x.id === id); if (!c) return;
  const list = S.cards.filter(x => !x.locked && mergeKey(x) === mergeKey(c));
  if (c.locked || list.length < MERGE_COUNT || starsOf(c) >= MAX_STARS) return;
  const plan = mergePlan(list, id), sources = [plan.keep, ...plan.used].map(x => ({...x}));
  applyMerge(plan); save();
  mergeAnimation(sources, plan.keep, () => { showCard(id); toast(`${byId(c.sp).name} is now ${starText(c)}`); });
}
function mergeList() {
  const groups = mergeGroups(), view = paginate('merge', groups, 10);
  openModal(`<h2>Merge duplicates</h2>
    <p class="muted">${MERGE_COUNT} copies of the same creature with the same stars become one card with one more star (+${STAR_BONUS * 100}% stats). The best level and finish are kept.</p>
    ${groups.length ? `<button class="btn" data-act="mergeall">Merge all</button><div class="mergelist">${view.items.map(list => {
      const c = list[0], sp = byId(c.sp);
      return `<div class="mergerow"><img src="${creatureArt(sp)}" alt=""><div><b>${sp.name}</b>
        <small>${RARITIES[sp.rarity].name} · ${list.length} copies</small><small class="stars">${starText(c) || 'no stars'} → ${'★'.repeat(starsOf(c) + 1)}</small></div>
        <button class="btn" data-mergerow="${mergeKey(c)}">Merge</button></div>`;
    }).join('')}</div>${view.pager}` : `<p>Nothing to merge yet. You need ${MERGE_COUNT} copies of the same creature.</p>`}
    <button class="btn alt" data-act="close">Close</button>`);
}
function mergeRow(key) {
  const list = S.cards.filter(c => !c.locked && mergeKey(c) === key);
  if (list.length < MERGE_COUNT) return;
  if (merging) return;
  const plan = mergePlan(list), sources = [plan.keep, ...plan.used].map(x => ({...x}));
  applyMerge(plan); save(); render();
  mergeAnimation(sources, plan.keep, () => { mergeList(); toast(`${byId(plan.keep.sp).name} is now ${starText(plan.keep)}`); });
}
function mergeAll() {
  let count = 0;
  // new stars can complete another group, so look again until nothing is left
  for (let groups = mergeGroups(); groups.length; groups = mergeGroups()) {
    groups.forEach(list => {
      const rest = list.slice();
      while (rest.length >= MERGE_COUNT) {
        const plan = mergePlan(rest);
        applyMerge(plan); count++;
        [plan.keep, ...plan.used].forEach(c => rest.splice(rest.indexOf(c), 1));
      }
    });
  }
  save(); mergeList(); render();
  if (count) sfx('merge');
  toast(`Done: ${count} merges`);
}

/* ---------- battle ---------- */
// Chance to get the 100-card pack for a win on the last route: 0.001 = 0.1 %.
const VAULT_CHANCE = 0.001;
const ARENAS = [
  {name:'🌱 Training Meadow', lvl:[1,3],   odds:[100,0,0,0,0], size:2, coins:40,  xp:30},
  {name:'🌲 Deep Forest',     lvl:[4,9],   odds:[30,60,10,0,0], size:3, coins:90,  xp:60},
  {name:'🔥 Ember Caverns',   lvl:[8,15],  odds:[25,40,25,8,2], size:3, coins:150, xp:100},
  {name:'⛰️ Stone Peak',      lvl:[10,18], odds:[0,15,65,20,0], size:3, coins:180, xp:120},
  {name:'❄️ Frozen Reach',    lvl:[14,22], odds:[10,30,35,20,5], size:3, coins:220, xp:145},
  {name:'🌊 Sunken Kingdom',  lvl:[18,27], odds:[5,20,35,30,10], size:4, coins:300, xp:185},
  {name:'⚡ Storm Spire',     lvl:[22,30], odds:[0,15,35,35,15], size:3, coins:360, xp:220},
  {name:'👑 Mythic Temple',   lvl:[22,32], odds:[0,0,10,55,35], size:3, coins:420, xp:260},
  {name:'🌑 Shadow Rift',     lvl:[28,36], odds:[0,5,20,40,35], size:4, coins:460, xp:270},
  {name:'🌈 Crystal Colosseum',lvl:[34,42],odds:[0,0,15,40,45], size:4, coins:600, xp:330},
  {name:'🌌 Celestial Summit',lvl:[40,48], odds:[0,0,5,35,60], size:4, coins:780, xp:400},
  {name:'🐉 Ancient Dragon',  lvl:[45,50], odds:[0,0,0,15,85], size:1, coins:1250, xp:600, boss:true},
  {name:'🌋 Worldbreaker',    lvl:[48,50], odds:[0,0,0,5,95], size:1, coins:1800, xp:800, boss:true}
];
function arenaEnemyLevels(arena, team) {
  if (!arena.boss) return arena.lvl;
  const top = Math.min(MAX_LEVEL, Math.max(arena.lvl[1], ...team.map(c => Number(c.lvl) || 1)));
  return [Math.max(1, top - (arena.lvl[1] - arena.lvl[0])), top];
}
function teamPicker() {
  const list = S.cards.slice().sort((a, b) => power(b) - power(a));
  const view = paginate('team', list);
  openModal(`<h2>Choose team (${S.team.length}/3)</h2>
    ${list.length ? `<div class="tiles">${view.items.map(c => tileHTML(c, S.team.includes(c.id) ? 'picked' : '')).join('')}</div>${view.pager}`
      : '<p>You have no cards yet. Open a pack first.</p>'}
    <button class="btn" data-act="close">Done</button>`);
  document.querySelectorAll('#modal [data-card]').forEach(el => { el.dataset.team = el.dataset.card; delete el.dataset.card; });
}
// Turn based: you pick Attack, Defend or Ability. The enemy's next move is shown before you choose.
const ENERGY_MAX = 4, ABILITY_COST = 2;
let battleMove = null;
function foeChoice(f) {
  const r = Math.random();
  if (f.energy >= ABILITY_COST && r < 0.65) return 'ability';
  return r > 0.8 ? 'defend' : 'attack';
}
function fight(i) {
  const A = ARENAS[i], run = ++battleRun;
  const mine = S.team.map(id => S.cards.find(c => c.id === id)).filter(Boolean);
  if (!mine.length) return;
  const enemyLevels = arenaEnemyLevels(A, mine);
  const make = c => ({c, sp: byId(c.sp), max: stats(c).hp, hp: stats(c).hp, energy: 1});
  const me = mine.map(make);
  const foe = Array.from({length: A.size}, (_, index) => {
    const boss = A.boss && index === A.size - 1;
    const sp = randomSpecies(boss ? RARITIES.length - 1 : pickRarity(A.odds));
    return make({sp:sp.id, lvl:boss ? enemyLevels[1] : rnd(...enemyLevels), finish:boss ? 'shiny' : 'normal'});
  });
  openModal(`<h2>${A.name}</h2><div class="arena"><div id="me"></div><b>VS</b><div id="foe"></div></div>
    <div class="intent" id="intent"></div><div class="log" id="log">Choose your move.</div>
    <div class="moves" id="moves"></div><div class="row center" id="bbtn"><button class="btn alt" data-act="close">Run away</button></div>`);
  let a = 0, b = 0, busy = false, next = foeChoice(foe[0]);
  const draw = (side, f, left) => {
    $('#' + side).innerHTML = `${cardHTML(f.c)}<div class="hpbar"><i style="width:${100 * f.hp / f.max}%"></i></div>
      <small>HP ${f.hp}/${f.max} · ${left} left</small>
      <div class="energy" title="Energy">${'⚡'.repeat(f.energy)}<span>${'⚡'.repeat(ENERGY_MAX - f.energy)}</span></div>`;
  };
  const drawAll = () => { if (a < me.length) draw('me', me[a], me.length - a); if (b < foe.length) draw('foe', foe[b], foe.length - b); };
  function drawMoves() {
    const f = me[a], g = foe[b];
    const button = (move, icon, name, hint, off) => `<button class="move ${move}" data-move="${move}" ${busy || off ? 'disabled' : ''}><b>${icon} ${name}</b><small>${hint}</small></button>`;
    $('#moves').innerHTML = button('attack', '⚔️', 'Attack', '+1 ⚡') + button('defend', '🛡️', 'Defend', 'blocks 70% · +1 ⚡')
      + button('ability', '✨', esc(f.sp.ability), `strong hit · costs ${ABILITY_COST} ⚡`, f.energy < ABILITY_COST);
    $('#intent').innerHTML = `Enemy <b>${g.sp.name}</b> will: ${next === 'attack' ? '⚔️ Attack' : next === 'defend' ? '🛡️ Defend' : `✨ ${esc(g.sp.ability)}`}`;
  }
  // One card acts. Returns the line for the log.
  function act(att, tgt, move, guarded, side) {
    if (move === 'defend') { sfx('block'); att.energy = Math.min(ENERGY_MAX, att.energy + 1); return `<b>${att.sp.name}</b> defends`; }
    const special = move === 'ability';
    att.energy = special ? att.energy - ABILITY_COST : Math.min(ENERGY_MAX, att.energy + 1);
    const strong = ELEMENTS[att.sp.el].strong.includes(tgt.sp.el);
    const weak = !strong && ELEMENTS[tgt.sp.el].strong.includes(att.sp.el);
    const raw = stats(att.c).pow * (special ? 1.8 : 1) * (strong ? 1.5 : weak ? 0.75 : 1) * (0.85 + Math.random() * 0.3);
    const dmg = Math.max(2, Math.round(raw * 60 / (60 + stats(tgt.c).def) * (guarded ? 0.3 : 1)));
    tgt.hp = Math.max(0, tgt.hp - dmg);
    sfx(guarded ? 'block' : special ? 'ability' : 'attack');
    $('#' + side).classList.remove('hit'); void $('#' + side).offsetWidth; $('#' + side).classList.add('hit');
    return `<b>${att.sp.name}</b> ${special ? `uses ${att.sp.ability}` : 'attacks'}: −${dmg}${guarded ? ' · Blocked' : ''}${strong ? ' · Super effective!' : weak ? ' · Not very effective' : ''}`;
  }
  const wait = ms => new Promise(done => setTimeout(done, ms));
  battleMove = async move => {
    if (run !== battleRun || busy || a >= me.length || b >= foe.length) return;
    const f = me[a], g = foe[b], answer = next;
    if (move === 'ability' && f.energy < ABILITY_COST) return;
    busy = true; drawMoves();
    $('#log').innerHTML = act(f, g, move, answer === 'defend', 'foe'); drawAll();
    await wait(800); if (run !== battleRun) return;
    if (g.hp === 0) {
      $('#log').innerHTML = `<b>${g.sp.name}</b> is knocked out!`; b++;
    } else {
      $('#log').innerHTML = act(g, f, answer, move === 'defend', 'me'); drawAll();
      if (f.hp === 0) { await wait(800); if (run !== battleRun) return; $('#log').innerHTML = `<b>${f.sp.name}</b> is knocked out!`; a++; }
    }
    if (a >= me.length || b >= foe.length) return finish();
    next = foeChoice(foe[b]); busy = false; drawAll(); drawMoves();
  };
  function finish() {
    const won = b >= foe.length;
    const coins = won ? A.coins : 10, xp = won ? A.xp : Math.round(A.xp / 6);
    S.coins += coins;
    S.stats[won ? 'wins' : 'losses']++;
    const dropped = won && i === ARENAS.length - 1 && Math.random() < VAULT_CHANCE;
    if (dropped) S.packs.vault = (S.packs.vault || 0) + 1;
    const ups = [];
    mine.forEach(c => {
      if (!S.cards.includes(c) || c.lvl >= MAX_LEVEL) return;
      c.xp += xp;
      const from = c.lvl;
      while (c.lvl < MAX_LEVEL && c.xp >= xpNeed(c.lvl)) { c.xp -= xpNeed(c.lvl); c.lvl++; }
      if (c.lvl > from) ups.push(`${byId(c.sp).name} → Lv ${c.lvl}`);
    });
    save();
    sfx(dropped ? 'legend' : won ? 'win' : 'lose');
    $('#moves').innerHTML = ''; $('#intent').innerHTML = '';
    $('#log').innerHTML = `<h2>${won ? '🏆 Victory!' : '💀 Defeat'}</h2>+🪙${coins} · +${xp} XP${ups.length ? '<br>⬆️ ' + ups.join(', ') : ''}${dropped ? '<div class="vault-drop">🎉 You got the Worldbreaker Vault with 100 cards! Open it in your inventory.</div>' : ''}`;
    $('#bbtn').innerHTML = `<button class="btn" data-fight="${i}">Fight again</button><button class="btn alt" data-act="close">Close</button>`;
  }
  drawAll(); drawMoves();
}

/* ---------- settings ---------- */
function settings() {
  openModal(`<h2>Settings</h2>
    <div class="row center">
      <button class="btn ${S.theme === 'light' ? '' : 'alt'}" data-theme-set="light">☀️ Light mode</button>
      <button class="btn ${S.theme === 'dark' ? '' : 'alt'}" data-theme-set="dark">🌙 Dark mode</button></div>
    <div class="row center"><button class="btn ${S.sound ? '' : 'alt'}" data-act="sound">${S.sound ? '🔊 Sounds on' : '🔇 Sounds off'}</button></div>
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
    let {data, error} = await tradeClient.from('trade_listings').select('id,seller_id,seller_name,card,price,created_at').eq('status','listed').order('created_at',{ascending:false}).limit(80);
    if (error) throw error;
    const {data:{user}} = await tradeClient.auth.getUser();
    const host = $('#marketListings'); if (!host) return;
    data = data.filter(item => validListing(item.card));
    peekable = {};
    host.innerHTML = data.length ? data.map(item => {
      const set = listedBundle(item.card);
      if (set) {
        const mine = item.seller_id === user.id;
        // The listing shows only the best card; the rest open with "Show all".
        const best = set.slice().sort((x, y) => byId(y.sp).rarity - byId(x.sp).rarity || power(y) - power(x));
        peekable[item.id] = best;
        return `<div class="listing">${cardHTML(best[0])}<div class="listing-info">
          <b>Card set</b><span class="muted">${set.length} cards</span>
          <span class="muted seller">${mine ? 'Your listing' : `By ${esc(item.seller_name)}`}</span><strong>🪙 ${Number(item.price)}</strong>
          <button class="btn alt" data-showset="${item.id}">Show all ${set.length}</button>
          ${mine ? `<button class="btn alt" data-tradecancel="${item.id}">Cancel listing</button>` : `<button class="btn" data-tradebuy="${item.id}">Buy all ${set.length}</button>`}</div></div>`;
      }
      const p = listedPack(item.card), sp = byId(item.card.sp), mine = item.seller_id === user.id;
      return `<div class="listing">${p ? `<img class="listing-pack" src="${packArt(p)}" alt="">` : cardHTML(item.card)}<div class="listing-info">
        <b>${esc(p ? p.name : sp.name)}</b><span class="muted">${p ? `Pack · ${p.cards} cards` : `Lv ${Number(item.card.lvl) || 1} · ${RARITIES[sp.rarity].name}`}</span>
        <span class="muted seller">${mine ? 'Your listing' : `By ${esc(item.seller_name)}`}</span><strong>🪙 ${Number(item.price)}</strong>
        ${mine ? `<button class="btn alt" data-tradecancel="${item.id}">Cancel listing</button>` : `<button class="btn" data-tradebuy="${item.id}">Buy</button>`}</div></div>`;
    }).join('') : '<p class="muted">Nothing listed yet.</p>';
  } catch (error) { const host = $('#marketListings'); if (host) host.innerHTML = `<p class="muted">${esc(tradeError(error))}</p>`; }
  finally { tradeLoading = false; }
}
// A listed pack is stored in the card column, so the database needs no change.
const packListing = id => ({sp:'pack', finish:'pack', lvl:1, pack:id});
const listedPack = item => item?.sp === 'pack' ? packById(item.pack) : undefined;
const validCard = c => !!(byId(c?.sp) && FINISHES[c.finish]);
// A card set: several cards sold together for one price.
const BUNDLE_MAX = 10;
const listedBundle = item => item?.sp === 'bundle' && Array.isArray(item.cards) && item.cards.length >= 2 && item.cards.length <= BUNDLE_MAX && item.cards.every(validCard) ? item.cards : undefined;
const validListing = item => !!(listedPack(item) || listedBundle(item) || validCard(item));
function receiveListing(item) {
  const p = listedPack(item);
  if (p) S.packs[p.id] = (S.packs[p.id] || 0) + 1;
  else for (const card of listedBundle(item) || [item]) {
    card.id = S.nextId++; S.cards.push(card);
    if (!S.seen.includes(card.sp)) S.seen.push(card.sp);
  }
}
const bundle = new Set();
let peekable = {};
const staticTile = (c, attrs) => tileHTML({...c, id: -1}).replace('data-card="-1" draggable="true"', attrs);
async function listTradeBundle() {
  if (S.cards.length < 2) return toast('You need at least 2 cards');
  try { await ensureTradeAccount(); }
  catch (error) { return toast(tradeError(error)); }
  bundle.clear(); pages.bundle = 0;
  bundlePicker();
}
function bundlePicker() {
  const view = paginate('bundle', S.cards.filter(c => !c.locked).sort((a, b) => b.id - a.id));
  openModal(`<h2>Choose cards for the set</h2><p class="muted">Pick 2 to ${BUNDLE_MAX} cards. They are sold together for one price.</p>
    <div class="tiles">${view.items.map(c => tileHTML(c, bundle.has(c.id) ? 'picked' : '').replace('data-card=', 'data-bundlecard=').replace(' draggable="true"', '')).join('')}</div>${view.pager}
    <div class="row center"><button class="btn" data-act="bundlenext" ${bundle.size >= 2 ? '' : 'disabled'}>Set price · ${bundle.size} cards</button><button class="btn alt" data-act="close">Cancel</button></div>`);
}
function toggleBundle(id) {
  if (bundle.has(id)) bundle.delete(id);
  else if (bundle.size < BUNDLE_MAX) bundle.add(id);
  else return toast(`A set can have at most ${BUNDLE_MAX} cards`);
  const top = $('#modal').scrollTop;
  bundlePicker(); $('#modal').scrollTop = top;
}
function submitBundleListing() {
  const cards = S.cards.filter(c => bundle.has(c.id));
  if (cards.length < 2) return;
  pendingListingCard = {sp:'bundle', finish:'bundle', lvl:1, cards};
  const suggested = Math.max(10, cards.reduce((sum, c) => sum + sellPrice(c), 0) * 3);
  openModal(`<div class="trade-head"><button class="trade-back" data-act="close" aria-label="Back">←</button><div><h2>Set your price</h2><p class="muted">One price for all ${cards.length} cards</p></div></div>
    <div class="tiles">${cards.map(c => staticTile(c, '')).join('')}</div>
    <label class="trade-field">Price in coins<input id="listingPrice" type="number" min="1" max="1000000" step="1" inputmode="numeric" value="${suggested}" required></label>
    <div class="trade-quick"><span>Quick prices</span><div class="row"><button class="chip-btn" data-price="${suggested}">Suggested · ${suggested}</button><button class="chip-btn" data-price="500">500</button><button class="chip-btn" data-price="1000">1,000</button><button class="chip-btn" data-price="5000">5,000</button></div></div>
    <p class="trade-hint">Your cards stay in the marketplace until someone buys the set or you cancel the listing.</p>
    <button class="btn trade-primary" data-act="publishlisting">List ${cards.length} cards</button>`, true);
}
async function listTradePack() {
  if (!PACKS.some(p => S.packs[p.id] > 0)) return toast('You have no packs to sell');
  try { await ensureTradeAccount(); }
  catch (error) { return toast(tradeError(error)); }
  openModal(`<h2>Choose a pack to sell</h2><p class="muted">The pack leaves your inventory until it is bought or you cancel the listing.</p>
    <div class="packlist">${PACKS.filter(p => S.packs[p.id] > 0).map(p => `<button class="packrow" data-marketpackid="${p.id}">
      <img src="${packArt(p)}" alt=""><span><b>${p.name}</b><span class="muted">you have ${S.packs[p.id]}</span></span><span class="go">Sell</span></button>`).join('')}</div>
    <button class="btn alt" data-act="close">Cancel</button>`);
}
function submitPackListing(id) {
  const p = packById(id); if (!p || !(S.packs[id] > 0)) return;
  pendingListingCard = packListing(id);
  openModal(`<div class="trade-head"><button class="trade-back" data-act="close" aria-label="Back">←</button><div><h2>Set your price</h2><p class="muted">Choose what you want for this pack</p></div></div>
    <div class="price-preview"><img class="pack-preview" src="${packArt(p)}" alt=""><div><b>${p.name}</b><span>${p.cards} cards · shop price 🪙${p.price}</span></div></div>
    <label class="trade-field">Price in coins<input id="listingPrice" type="number" min="1" max="1000000" step="1" inputmode="numeric" value="${p.price}" required></label>
    <div class="trade-quick"><span>Quick prices</span><div class="row">${[1, 1.5, 2, 3].map(m => `<button class="chip-btn" data-price="${Math.round(p.price * m)}">${Math.round(p.price * m)}</button>`).join('')}</div></div>
    <p class="trade-hint">Your pack stays in the marketplace until someone buys it or you cancel the listing.</p>
    <button class="btn trade-primary" data-act="publishlisting">List pack</button>`, true);
  $('#listingPrice')?.focus(); $('#listingPrice')?.select();
}
function showSet(id) {
  const set = peekable[id]; if (!set) return;
  openModal(`<h2>Card set · ${set.length} cards</h2><p class="muted">Tap a card to see it.</p>
    <div class="tiles">${set.map((c, i) => staticTile(c, `data-peek="${id}:${i}"`)).join('')}</div>
    <button class="btn alt" data-act="hidemodal">Close</button>`);
}
// Closing these windows must not redraw the screen, or the loaded listings would disappear.
function hideModal() { $('#modal').classList.add('hidden'); $('#modal').innerHTML = ''; }
function setListingPrice(value) { const field = $('#listingPrice'); if (field) { field.value = value; field.focus(); } }
async function listTradeCard() {
  if (!S.cards.length) return toast('You have no cards to trade');
  try { await ensureTradeAccount(); }
  catch (error) { return toast(tradeError(error)); }
  pages.trade = 0;
  tradePicker();
}
function tradePicker() {
  const view = paginate('trade', S.cards.filter(c => !c.locked).sort((a, b) => b.id - a.id));
  openModal(`<h2>Choose a card to list</h2><p class="muted">The card is removed from your local collection until it is bought or you cancel the listing.</p>
    <div class="tiles">${view.items.map(c => tileHTML(c)).join('')}</div>${view.pager}<button class="btn alt" data-act="close">Cancel</button>`);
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
let publishing = false;
async function publishTradeListing() {
  if (publishing) return;
  const c = pendingListingCard;
  const pack = listedPack(c), set = listedBundle(c);
  const owned = card => S.cards.some(x => x.id === card.id && !x.locked);
  if (!c || !(pack ? S.packs[pack.id] > 0 : (set || [c]).every(owned))) return;
  const price = Number($('#listingPrice')?.value);
  if (!Number.isInteger(price) || price < 1 || price > 1000000) return toast('Enter a whole number from 1 to 1000000');
  publishing = true;
  try {
    await ensureTradeAccount();
    const {error} = await tradeClient.rpc('trade_list', {p_card:c, p_price:price, p_name:S.name});
    if (error) throw error;
    if (pack) S.packs[pack.id]--;
    else {
      const sold = new Set((set || [c]).map(x => x.id));
      S.cards = S.cards.filter(x => !sold.has(x.id)); S.team = S.team.filter(x => !sold.has(x));
    }
    pendingListingCard = null; save(); closeModal(); await refreshMarket();
    toast(pack ? 'Pack listed' : set ? 'Card set listed' : 'Card listed');
  } catch(error) { toast(tradeError(error)); }
  finally { publishing = false; }
}
async function buyTradeListing(id) {
  try {
    await ensureTradeAccount();
    const {data, error} = await tradeClient.rpc('trade_buy', {p_listing:Number(id)});
    if (error) throw error;
    if (!validListing(data.card)) throw new Error('Trade returned an invalid item');
    receiveListing(data.card); save();
    const {data:balance, error:balanceError} = await tradeClient.rpc('trade_balance');
    if (balanceError) throw balanceError;
    S.coins = Number(balance)||0; S.tradeKnownCoins = S.coins; save(); render(); await refreshMarket(); toast('Bought');
  } catch(error) { toast(tradeError(error)); }
}
async function cancelTradeListing(id) {
  try {
    const {data:item, error:readError} = await tradeClient.from('trade_listings').select('card').eq('id',id).eq('status','listed').single();
    if (readError) throw readError;
    const {data, error} = await tradeClient.rpc('trade_cancel', {p_listing:Number(id)});
    if (error) throw error;
    if (!data) throw new Error('Listing is no longer available');
    receiveListing(item.card); save(); render(); await refreshMarket(); toast('Listing cancelled; returned to you');
  } catch(error) { toast(tradeError(error)); }
}

/* ---------- events ---------- */
const actions = {
  close: closeModal,
  next: el => revealNext(el.dataset.id),
  summary: el => summary(el.dataset.id),
  gift() {
    const today = new Date().toDateString();
    if (S.lastGift === today) return;
    S.lastGift = today; S.coins += 150; S.packs.basic = (S.packs.basic || 0) + 1;
    save(); render(); toast('Gift claimed: 150 coins and a Meadow Pack');
  },
  sortmenu() { sortOpen = !sortOpen; render(); },
  sound() { S.sound = !S.sound; save(); settings(); sfx('coin'); },
  marketrefresh: refreshMarket,
  marketlist: listTradeCard,
  marketpack: listTradePack,
  marketbundle: listTradeBundle,
  bundlenext: submitBundleListing,
  hidemodal: hideModal,
  publishlisting: publishTradeListing,
  sellmode() { sellMode = !sellMode; picked.clear(); render(); },
  sellpicked() {
    const before = S.coins, count = picked.size;
    sell([...picked]); picked.clear(); sellMode = false; render();
    toast(`Sold ${count} for 🪙${S.coins - before}`);
  },
  mergelist() { pages.merge = 0; mergeList(); },
  mergeall: mergeAll,
  pickteam() { pages.team = 0; teamPicker(); },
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
      S = cleanSave(data); S.tradeKnownCoins = null; save(); closeModal(); toast('Save loaded');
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
  const card = e.target.closest('#view .tiles [data-card]');
  if (!card || tab !== 'inventory' || sellMode) { e.preventDefault(); return; }
  draggingCard = Number(card.dataset.card);
  card.classList.add('dragging');
  e.dataTransfer.effectAllowed = 'move';
  e.dataTransfer.setData('text/plain', String(draggingCard));
});
document.addEventListener('dragend', e => {
  const card = e.target.closest('#view .tiles [data-card]');
  if (card) card.classList.remove('dragging');
  draggingCard = null;
});
document.addEventListener('dragover', e => {
  if (draggingCard !== null && e.target.closest('#view .tiles [data-card]')) e.preventDefault();
});
document.addEventListener('drop', e => {
  const target = e.target.closest('#view .tiles [data-card]');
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
  if (d.tab) { tab = d.tab; sellMode = false; picked.clear(); render(); $('#view').scrollTop = 0; if (tab === 'market') refreshMarket(); else if (tab === 'account') syncTradeWallet(); }
  else if (el.id === 'settingsBtn') settings();
  else if (d.price) setListingPrice(d.price);
  else if (d.page) {
    const key = d.page;
    pages[key] = Number(d.to);
    if (key === 'team') { teamPicker(); $('#modal').scrollTop = 0; }
    else if (key === 'merge') { mergeList(); $('#modal').scrollTop = 0; }
    else if (key === 'trade') { tradePicker(); $('#modal').scrollTop = 0; }
    else if (key === 'bundle') { bundlePicker(); $('#modal').scrollTop = 0; }
    else {
      render();
      const list = $(key === 'col' ? '#view .grid' : '#view .filters');
      list?.scrollIntoView({block: 'start'});
    }
  }
  else if (d.sort) { sort = d.sort; sortOpen = false; pages.inv = 0; render(); }
  else if (d.filter) { filter = d.filter; pages.inv = 0; render(); }
  else if (d.pack) showPack(d.pack);
  else if (d.open) openPack(d.open);
  else if (d.marketcard) submitTradeListing(d.marketcard);
  else if (d.marketpackid) submitPackListing(d.marketpackid);
  else if (d.showset) showSet(d.showset);
  else if (d.bundlecard) toggleBundle(Number(d.bundlecard));
  else if (d.peek) {
    const [listing, i] = d.peek.split(':');
    const card = peekable[listing]?.[i];
    if (card) openModal(`<div class="big">${cardHTML(card)}</div><button class="btn alt" data-showset="${listing}">Back</button>`);
  }
  else if (d.tradebuy) buyTradeListing(d.tradebuy);
  else if (d.tradecancel) cancelTradeListing(d.tradecancel);
  else if (d.buy) {
    const p = packById(d.buy);
    const slot = S.stock?.slot;
    if (!stockLeft(p) || slot !== S.stock.slot) { render(); return toast('The stock has changed'); }
    if (S.coins < p.price) return;
    S.stock.bought[p.id] = (S.stock.bought[p.id] || 0) + 1;
    S.coins -= p.price; S.packs[p.id] = (S.packs[p.id] || 0) + 1;
    sfx('coin'); save(); render(); toast(`${p.name} added to your inventory`);
  }
  else if (d.mergecard) mergePreview(Number(d.mergecard));
  else if (d.mergedo) mergeNow(Number(d.mergedo));
  else if (d.mergerow) mergeRow(d.mergerow);
  else if (d.card) {
    const id = Number(d.card);
    if (sellMode && S.cards.find(c => c.id === id)?.locked) return toast('This card is locked');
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
  else if (d.lock) {
    const card = S.cards.find(c => c.id === Number(d.lock));
    if (card) { card.locked = !card.locked; picked.delete(card.id); save(); render(); showCard(card.id); }
  }
  else if (d.sell) {
    const card = S.cards.find(c => c.id === Number(d.sell));
    if (card && !card.locked) { const price = sellPrice(card); sell([card.id]); closeModal(); toast(`Sold for 🪙${price}`); }
  }
  else if (d.fight) fight(Number(d.fight));
  else if (d.move) battleMove?.(d.move);
  else if (d.avatar) {
    if (!S.seen.includes(d.avatar)) return toast('Not discovered yet');
    S.avatar = d.avatar; save(); render();
  }
  else if (d.themeSet) { S.theme = d.themeSet; save(); render(); settings(); }
  else if (d.act) actions[d.act](el);
});
// A tap anywhere else closes the sort menu.
document.addEventListener('click', e => {
  if (sortOpen && !e.target.closest('.sortmenu') && document.contains(e.target)) { sortOpen = false; render(); }
});
document.addEventListener('change', e => {
  if (e.target.id === 'name') { S.name = e.target.value.trim() || 'Trainer'; save(); }
});

render();
setInterval(() => {
  if (tab !== 'shop') return;
  if (S.stock?.slot !== stockSlot()) return render();
  const el = $('#restock'); if (el) el.textContent = restockText();
}, 1000);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('service-worker.js').catch(() => {});
