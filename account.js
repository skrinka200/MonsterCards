'use strict';
/* Accounts: e-mail + password through Supabase, with the game save stored in the cloud. */
const BACKUP_KEY = KEY + '-backup';
let changes = 0, syncTimer, syncQueue = Promise.resolve(), syncState = '', accountBusy = false;
const form = {email: '', password: ''};

function accountError(error) {
  const msg = error?.message || String(error);
  if (/invalid login credentials/i.test(msg)) return 'Wrong e-mail or password';
  if (/already (been )?registered|already exists/i.test(msg)) return 'This e-mail already has an account. Use Log in.';
  if (/email not confirmed/i.test(msg)) return 'V Supabase vypni "Confirm email" (Authentication → Providers → Email).';
  if (/game_save|schema cache|does not exist/i.test(msg)) return 'V Supabase ještě spusť soubor supabase-accounts.sql v SQL Editoru.';
  if (/failed to fetch|network/i.test(msg)) return 'No connection, try again';
  return msg;
}
function setSyncState(text) {
  syncState = text;
  const el = $('#syncState'); if (el) el.textContent = text;
}
async function sessionUser() {
  if (!tradeClient) throw new Error('Supabase client is not configured');
  const {data:{session}} = await tradeClient.auth.getSession();
  return session?.user || null;
}
async function readCloud(userId) {
  const {data, error} = await tradeClient.from('game_saves').select('data,rev').eq('user_id', userId).maybeSingle();
  if (error) throw error;
  return data;
}
// Replaces the local game with the cloud one. Unsent local changes are kept in a backup key.
function adoptCloud(row, userId, email) {
  if (S.dirty) localStorage.setItem(BACKUP_KEY, JSON.stringify(S));
  S = cleanSave(row.data);
  Object.assign(S, {accountId: userId, accountEmail: email, cloudRev: Number(row.rev), dirty: false});
  persist(); closeModal();
}
// One sync at a time. Resolves to true when the local game was replaced by a newer one.
function sync() {
  const run = syncQueue.then(doSync);
  syncQueue = run.catch(() => {});
  return run;
}
async function doSync() {
  const id = S.accountId;
  if (!id) return false;
  const user = await sessionUser();
  if (user?.id !== id) { setSyncState('Please log in again'); return false; }
  const row = await readCloud(id);
  if (S.accountId !== id) return false;
  if (row && Number(row.rev) > S.cloudRev) {
    adoptCloud(row, id, S.accountEmail);
    setSyncState('Saved'); toast('Progress loaded from your account');
    return true;
  }
  if (!row) { S.cloudRev = 0; S.dirty = true; }
  if (S.dirty) {
    setSyncState('Saving…');
    const sent = changes;
    const {data:rev, error} = await tradeClient.rpc('game_save', {p_data: S, p_rev: S.cloudRev});
    if (error) throw error;
    if (S.accountId !== id) return false;
    if (rev == null) { scheduleSync(); return false; } // another device was faster; the next run loads it
    S.cloudRev = Number(rev); S.dirty = changes !== sent; persist();
    if (S.dirty) scheduleSync();
  }
  setSyncState('Saved');
  return false;
}
const syncFailed = () => setSyncState('Not saved online yet, will retry');
function scheduleSync() {
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => sync().catch(syncFailed), 1500);
}

function readForm() {
  const email = form.email.trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(email)) throw new Error('Enter a valid e-mail');
  if (form.password.length < 6) throw new Error('The password needs at least 6 characters');
  return {email, password: form.password};
}
async function withAccount(task) {
  if (accountBusy) return;
  accountBusy = true;
  try { await task(); }
  catch (error) { toast(accountError(error)); }
  finally { accountBusy = false; if (tab === 'account') render(); }
}
// Links this device's game to the account and uploads it.
async function startAccount(user, email, base) {
  if (user.id !== S.accountId) base.tradeKnownCoins = base === S ? S.tradeKnownCoins : null;
  S = base;
  Object.assign(S, {accountId: user.id, accountEmail: email, cloudRev: 0, dirty: true});
  persist();
  await sync();
}
const register = () => withAccount(async () => {
  const {email, password} = readForm();
  let user = await sessionUser();
  const probe = await tradeClient.from('game_saves').select('rev').limit(1);
  if (probe.error && /schema cache|does not exist|could not find/i.test(probe.error.message)) throw probe.error;
  if (user) {
    // Upgrading the anonymous trade account keeps its wallet and listings.
    if (!user.email) {
      const linked = await tradeClient.auth.updateUser({email});
      if (linked.error) throw linked.error;
      user = linked.data.user;
      if (user.email !== email) throw new Error('email not confirmed');
    } else if (user.email !== email) throw new Error(`Finish the account ${user.email} first, or log in`);
    const secured = await tradeClient.auth.updateUser({password});
    if (secured.error) throw secured.error;
    await tradeClient.auth.refreshSession();
  } else {
    const result = await tradeClient.auth.signUp({email, password});
    if (result.error) throw result.error;
    if (!result.data.session) throw new Error('email not confirmed');
    user = result.data.user;
    S.tradeKnownCoins = null;
  }
  // A save that belongs to a different account must not be copied into the new one.
  await startAccount(user, email, S.accountId && S.accountId !== user.id ? freshSave() : S);
  form.password = '';
  toast('Account created');
});
const login = () => withAccount(async () => {
  const {email, password} = readForm();
  const guestProgress = !S.accountId && (S.cards.length || S.stats.opened);
  if (guestProgress && !confirm('Logging in replaces the game on this device with the one from your account. Trade listings made without an account stay behind. Continue?')) return;
  const {data, error} = await tradeClient.auth.signInWithPassword({email, password});
  if (error) throw error;
  let row;
  try { row = await readCloud(data.user.id); }
  catch (e) { await tradeClient.auth.signOut({scope: 'local'}); throw e; }
  const same = S.accountId === data.user.id;
  if (guestProgress) localStorage.setItem(BACKUP_KEY, JSON.stringify(S));
  if (same) { S.accountEmail = email; persist(); await sync(); }
  else if (row) adoptCloud(row, data.user.id, email);
  else await startAccount(data.user, email, freshSave());
  form.password = '';
  setSyncState('Saved'); toast('Logged in');
});
const logout = () => withAccount(async () => {
  if ((await sessionUser())?.id === S.accountId) {
    if (await sync()) return;
    if (S.dirty) throw new Error('Your last changes are not saved online yet. Try again.');
  } else if (S.dirty && !confirm('The latest changes could not be saved online and will be lost. Log out?')) return;
  await tradeClient.auth.signOut({scope: 'local'});
  const theme = S.theme;
  S = freshSave(); S.theme = theme; persist(); setSyncState('');
  toast('Logged out');
});

function accountPanel() {
  if (S.accountId) return `<div class="panel account"><b>Logged in</b><span class="muted">${esc(S.accountEmail || '')}</span>
    <span class="muted" id="syncState">${esc(syncState || (S.dirty ? 'Not saved online yet' : 'Saved'))}</span>
    ${syncState === 'Please log in again' ? accountForm(false) : ''}
    <button class="btn alt" data-act="logout">Log out</button></div>`;
  return `<div class="panel account"><b>Your account</b>
    <span class="muted">Save your game online and play it on any device.</span>${accountForm(true)}</div>`;
}
const accountForm = canRegister => `
  <input type="email" id="accEmail" placeholder="E-mail" autocomplete="username" value="${esc(form.email)}">
  <input type="password" id="accPassword" placeholder="Password (min. 6 characters)" autocomplete="current-password" value="${esc(form.password)}">
  <button class="btn" data-act="login">Log in</button>
  ${canRegister ? '<button class="btn alt" data-act="register">Create account</button>' : ''}`;

Object.assign(actions, {login, register, logout});
document.addEventListener('input', e => {
  if (e.target.id === 'accEmail') form.email = e.target.value;
  if (e.target.id === 'accPassword') form.password = e.target.value;
});
const resync = () => { if (S.accountId) sync().catch(syncFailed); };
document.addEventListener('visibilitychange', resync);
window.addEventListener('online', resync);
setInterval(() => { if (S.dirty) resync(); }, 30000);
resync();
