/* The online half: one account per phone, the journal copied up, and what friends share copied down.
   Kept in its own database, so Undo and Import never touch it. The phone's own journal always comes first; this may fail at any time. */
import * as store from './store.js';

/* The key only names the project and is meant to be public; server/schema.sql decides who sees what. */
const HOST = 'https://rlsvbijynhxywwbnpfac.supabase.co', KEY = 'sb_publishable_OcX8M0Oq-GeBT-qpHOUedQ_Ws0I-ckn';
const TEXT = {
  bad_code: 'That code does not work. Check it, or ask for a new one.', wait: 'Too many tries. Wait an hour, then try again.', full: 'There is no room left here.',
  taken: 'The group already exists. Ask a friend for the code.', no_account: 'This phone is not signed in any more.', not_owner: 'Only the person who runs the group can do that.',
  no_group: 'You are not in this group any more.', not_author: 'Only the person who added this event can change it.', no_event: 'This event was removed.', bad_day: 'Choose a day from today on.'
};

/* me: {name, group, owner, code, until, climbs, training}; friends: [{id, name, face, climbs, training, records: Map}]; events: [{id, title, note, day, by, going: [person ids]}], soonest first */
export let me = null, friends = [], events = [], restore = null, next = null, waiting = 0, at = null, offline = false, moved = false, version = 0;
let db, session, sentPerson, hooks, renewing, running, again;

const all = req => new Promise((ok, no) => { req.onsuccess = () => ok(req.result); req.onerror = () => no(req.error); });
const done = tx => new Promise((ok, no) => { tx.oncomplete = () => ok(); tx.onabort = tx.onerror = () => no(tx.error || Error('Not saved')); });
async function open() {
  if (db) return db;
  const req = indexedDB.open('climbing-journal-online', 1);
  req.onupgradeneeded = () => { req.result.createObjectStore('kv'); req.result.createObjectStore('pushed'); };
  db = await all(req);
  db.onclose = () => { db = null; };
  db.onversionchange = () => { db.close(); db = null; };
  return db;
}
async function put(values, clearPushed) {
  const tx = (await open()).transaction(['kv', 'pushed'], 'readwrite', { durability: 'strict' }), end = done(tx);
  for (const [k, v] of Object.entries(values)) v == null ? tx.objectStore('kv').delete(k) : tx.objectStore('kv').put(v, k);
  if (clearPushed) tx.objectStore('pushed').clear();
  return end;
}

/* person(): {key, name, face()} to show the group; changed(): something here is new */
export async function start(h) {
  hooks = h;
  const kv = (await open()).transaction('kv').objectStore('kv');
  [session, me, restore, next, sentPerson, moved, at] = await Promise.all(['session', 'me', 'restore', 'next', 'person', 'moved', 'at'].map(k => all(kv.get(k)))); // one transaction, so nothing else may be awaited in between
  friends = await all((await open()).transaction('kv').objectStore('kv').get('friends')) || [];
  events = await stored('events') || [];
  me ||= null; version++;
}

const stored = async k => all((await open()).transaction('kv').objectStore('kv').get(k));
/* The app can be open twice, installed and in the browser, on one account: whatever the other window saved last counts. */
async function newer() { const x = await stored('session'); if (!x || x.access === session?.access) return false; session = x; return true; }
export async function refresh() {
  await newer(); const m = await stored('me') || null; restore = await stored('restore'); next = await stored('next');
  if (JSON.stringify(m) !== JSON.stringify(me)) { me = m; moved = await stored('moved'); friends = await stored('friends') || []; events = await stored('events') || []; version++; hooks.changed(); }
}

async function call(path, body, token) {
  let r;
  try { r = await fetch(HOST + path, { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token }) }, body: JSON.stringify(body), signal: AbortSignal.timeout(20000) }); }
  catch { throw Error('No connection. Try again when you have signal.'); }
  const data = await r.json().catch(() => null);
  if (!r.ok || data == null) throw Object.assign(Error(r.status === 429 ? TEXT.wait : 'The server did not answer. Try again in a minute.'), { status: r.status, detail: data });
  return data;
}

const adopt = (t, heal) => { session = { access: t.access_token, refresh: t.refresh_token, until: Date.now() + t.expires_in * 1000, heal }; return put({ session }); };
/* One at a time, because a refresh token works once. If the server no longer knows this phone, it gets a new session
   and `heal` brings the account back with the saved recovery code, even if the signal drops in between. */
const token = () => renewing ??= (async () => {
  if (!session || session.until - Date.now() < 60000) await newer();
  if (!session) await adopt(await call('/auth/v1/signup', { data: {} }), !!me);
  else if (session.until - Date.now() < 60000) {
    try { await adopt(await call('/auth/v1/token?grant_type=refresh_token', { refresh_token: session.refresh }), session.heal); }
    catch (e) { if (![400, 401, 403, 404].includes(e.status)) throw e; await adopt(await call('/auth/v1/signup', { data: {} }), !!me); }
  }
  if (session.heal) {
    for (const code of [next, restore].filter(Boolean)) { // a new code may have reached the server without its answer reaching the phone
      const d = await call('/rest/v1/rpc/restore_account', { p_code: code }, session.access);
      if (!d.error) break; if (d.error !== 'bad_code') throw Error(TEXT[d.error]);
    }
    session.heal = false; await put({ session });
  }
  return session.access;
})().finally(() => { renewing = null; });

async function rpc(name, args = {}, second) {
  let d;
  try { d = await call('/rest/v1/rpc/' + name, args, await token()); }
  catch (e) { if (e.status !== 401 || second) throw e; session.until = 0; return rpc(name, args, true); }
  if (d.error === 'no_account' && !second && await newer()) return rpc(name, args, true);
  if (d.error === 'no_account' && me) { await forget(true); hooks.changed(); }
  if (d.error) throw Object.assign(Error(TEXT[d.error] || 'That did not work. Try again.'), { code: d.error });
  if (d.me && JSON.stringify(d.me) !== JSON.stringify(me)) { me = d.me; version++; await put({ me }); }
  return d;
}
/* the journal stays on the phone; only the link to the account goes */
async function forget(gone) {
  me = null; friends = []; events = []; restore = next = null; sentPerson = null; waiting = 0; at = null; moved = !!gone; version++;
  await put({ me, friends: null, events: null, restore, next, person: null, at, moved: gone || null }, true);
}

export const plain = code => code.toUpperCase().replace(/[^A-Z0-9]/g, '');
export const spaced = (code, n) => code.match(RegExp(`.{1,${n}}`, 'g')).join(' ');
const ALPHABET = 'ACDEFGHJKMNPQRTUVWXY34679';
/* 225 is the most bytes 25 letters divide evenly; anything above is drawn again */
const secret = n => { let t = ''; while (t.length < n) for (const b of crypto.getRandomValues(new Uint8Array(32))) if (b < 225 && t.length < n) t += ALPHABET[b % 25]; return t; };

/* an empty code starts the group. The recovery code is saved before the server hears it, so a lost reply can simply be tried again */
export async function join(code, name) {
  await refresh();
  if (!restore) { restore = secret(16); await put({ restore }); }
  await (code ? rpc('join_group', { p_code: code, p_name: name, p_restore: restore }) : rpc('start_group', { p_name: name, p_restore: restore }));
  moved = false; await put({ moved: null });
}
/* the account and its journal, for a phone that is not signed in */
export async function recover(code) {
  const d = await rpc('restore_account', { p_code: code });
  restore = plain(code); next = null; moved = false; friends = []; events = []; sentPerson = null;
  await put({ restore, next, moved: null, friends: null, events: null, person: null }, true);
  return d;
}
/* Kept as `next` until the server confirms it. If the answer is lost, sync() asks again with the same code; when both ask at once, the first answer counts. */
async function swap() { const code = next; await rpc('new_restore', { p_restore: code }); if (next !== code) return; restore = code; next = null; version++; await put({ restore, next }); }
export async function newRestore() { if (!next) { next = secret(16); await put({ next }); } await swap(); }
const act = (name, args) => rpc(name, args).then(() => { sync(); });
export const share = (climbs, training) => act('set_shares', { p_climbs: climbs, p_training: training });
export const newCode = () => act('new_code');
export const remove = id => act('remove_friend', { p_who: id });
export const leave = () => act('leave_group');
export async function deleteAccount() { await rpc('delete_account'); await forget(); session = null; await put({ session }); }

async function plan(name, args) {
  const d = await rpc(name, args); if (JSON.stringify(d.events) === JSON.stringify(events)) return;
  events = d.events; version++; await put({ events });
}
export const saveEvent = e => plan('save_event', { p_id: e.id, p_title: e.name.trim(), p_note: e.note.trim(), p_day: e.date });
export const goEvent = (id, yes) => plan('go_event', { p_id: id, p_yes: yes });
export const dropEvent = id => plan('drop_event', { p_id: id });

/* up: every record whose last change the server has not confirmed yet */
async function push() {
  const [records, tx] = [await store.raw(), (await open()).transaction('pushed')], [ids, times] = await Promise.all([all(tx.objectStore('pushed').getAllKeys()), all(tx.objectStore('pushed').getAll())]);
  const sent = new Map(ids.map((id, i) => [id, times[i]])), todo = records.filter(r => sent.get(r.id) !== r.updated);
  waiting = todo.length;
  while (todo.length) {
    const part = todo.splice(0, 500);
    await rpc('push', { p_items: part.map(({ updated, ...r }) => r) });
    const save = (await open()).transaction('pushed', 'readwrite'), end = done(save);
    for (const r of part) save.objectStore('pushed').put(r.updated, r.id);
    await end;
    waiting = todo.length;
  }
  const p = await hooks.person();
  if (p.name && p.key !== sentPerson) { await rpc('save_person', { p_name: p.name, p_face: await p.face() }); sentPerson = p.key; await put({ person: p.key }); }
}
/* down: only what changed since last time; what a friend stopped sharing is removed here too */
async function pull() {
  const d = await rpc('crew', { p_known: Object.fromEntries(friends.map(f => [f.id, { c: f.c, f: f.f }])) }), before = friends;
  const next = d.friends.map(({ records: news, face, ...n }) => {
    const old = before.find(f => f.id === n.id), records = new Map([...old?.records || []].filter(([, r]) => r.type === 'climb' ? n.climbs : n.training));
    for (const { c, ...r } of news) r.deleted ? records.delete(r.id) : records.set(r.id, r);
    return { ...n, face: n.f && n.f === old?.f ? old.face : face, records, c: Math.max(old?.c || 0, ...news.map(r => r.c)) };
  });
  at = Date.now();
  const tell = list => JSON.stringify(list.map(({ records, face, ...f }) => [f, records.size]));
  if (!me) return;
  if (tell(next) === tell(before)) return put({ at });
  friends = next; version++;
  await put({ friends, at });
}
export const fresh = () => !offline && Date.now() - at < 60000;
const state = () => [version, offline, waiting, fresh()].join();
/* never throws: without signal the journal goes on, and the next call tries again */
export function sync() {
  if (!me) return Promise.resolve();
  if (running) { again = true; return running; }
  const was = state();
  return running = (async () => { do { again = false; if (next) await swap(); await push(); if (me) await pull(); if (me) await plan('group_events').catch(e => console.warn('Events', e.message)); } while (again && me); offline = false; })()
    .catch(e => { offline = true; if (e.status) console.warn('Sync', e.status, e.detail); })
    .finally(() => { running = null; if (state() !== was) hooks.changed(); });
}
