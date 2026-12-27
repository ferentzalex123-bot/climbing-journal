/* Everything that can be worked out without a screen: dates, Strong and Weak, focus, and the saved form of the journal. */
export const WALL = ['Slab', 'Vertical', 'Overhang'], HOLDS = ['Crimp', 'Sloper', 'Pinch', 'Jug', 'Pocket'], MOVES = ['Dynamic', 'Balance', 'Heel/toe', 'Power'];
export const TAGS = [...WALL, ...HOLDS, ...MOVES];
export const ZONES = ['Fingers', 'Pull', 'Push', 'Arms', 'Core', 'Legs'], EDGES = [6, 8, 10, 12, 14, 15, 18, 20, 22, 25, 30, 35, 45];
/* id: name, zone, measured in seconds, load is added to body weight, has an edge in mm */
export const EXERCISES = {
  'hangboard': ['Hangboard', 0, 1, 1, 1], 'pull-ups': ['Pull-ups', 1, 0, 1], 'lock-off': ['Lock-off', 1, 1, 1], 'row': ['Row', 1, 0, 0],
  'push-ups': ['Push-ups', 2, 0, 1], 'overhead-press': ['Overhead press', 2, 0, 0], 'bench-press': ['Bench press', 2, 0, 0],
  'biceps-curl': ['Biceps curl', 3, 0, 0], 'triceps-extension': ['Triceps extension', 3, 0, 0],
  'plank': ['Plank', 4, 1, 1], 'hanging-leg-raises': ['Hanging leg raises', 4, 0, 1], 'squat': ['Squat', 5, 0, 0], 'deadlift': ['Deadlift', 5, 0, 0]
};
/* label, unit, lowest and highest value that makes sense */
export const BODY = { height: ['Height', 'cm', 100, 230], weight: ['Weight', 'kg', 25, 200], span: ['Wingspan', 'cm', 100, 250] };
export const RECENT = 56, IDLE = 21;

/* Dates are kept as the phone's own calendar day, YYYY-MM-DD. */
const two = n => String(n).padStart(2, '0');
export const localDate = (d = new Date()) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
export const daysBetween = (from, to) => Math.max(0, Math.round((Date.parse(to) - Date.parse(from)) / 864e5));
export const attempts = c => c.log.reduce((n, l) => n + l.n, 0);
export const bodyOk = (k, v) => v === '' || /^\d+(\.\d)?$/.test(v) && +v >= BODY[k][2] && +v <= BODY[k][3];

export const median = a => { const b = [...a].sort((x, y) => x - y), m = b.length >> 1; return b.length ? b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2 : null; };
/* a grade has to be a real one, so between two grades take the lower */
const middleGrade = a => a.length ? Math.floor(median(a)) : null;
const has = (c, tag) => c.wall === tag || c.tags.includes(tag);
const newest = a => a.length ? Math.min(...a.map(x => x.day)) : null;

const points = (c, usual) => c.sent ? c.n === 1 ? c.g : c.n <= 3 ? c.g - .5 : c.g - 1 : Math.min(c.g, usual ?? c.g) - 1;
export const score = (climbs, usual) => climbs.map(c => points(c, usual)).sort((a, b) => b - a).slice(0, 5).reduce((n, p) => n + p, 0) / 5;

/* climbs: {g, n, sent, wall, tags, day}; sets: {day, zone}; day counts back from today */
export function analyse(climbs, sets) {
  const recent = climbs.filter(c => c.day < RECENT), usual = middleGrade(recent.filter(c => c.sent).map(c => c.g));
  const started = Math.max(-1, ...climbs.map(c => c.day), ...sets.map(x => x.day)) >= IDLE;
  const tags = TAGS.map(name => {
    const a = recent.filter(c => has(c, name)), last = newest(climbs.filter(c => has(c, name)));
    return { name, count: a.length, last, grade: middleGrade(a.filter(c => c.sent).map(c => c.g)), score: a.length < 5 ? null : score(a, usual), idle: started && climbs.length > 0 && (last == null || last >= IDLE) };
  });
  const scored = tags.filter(t => t.score != null), enough = scored.length >= 3, mid = median(scored.map(t => t.score));
  /* 1e-9: 3.7 - 3.2 is a hair under 0.5 in floating point */
  for (const t of tags) { const d = enough && t.score != null ? t.score - mid : 0; t.state = d <= -.5 + 1e-9 ? 'weak' : t.idle ? 'idle' : d >= .5 - 1e-9 ? 'strong' : ''; }
  /* never tried goes after what was dropped: it may just not exist at this gym */
  const oldest = (a, b) => (b.last ?? -1) - (a.last ?? -1);
  const zones = ZONES.map((name, i) => { const last = newest(sets.filter(x => x.zone === i)); return { name, zone: i, count: sets.filter(x => x.zone === i && x.day < RECENT).length, last, idle: started && sets.length > 0 && (last == null || last >= IDLE) }; });
  const weak = tags.filter(t => t.state === 'weak').sort((a, b) => a.score - b.score);
  return {
    tags, zones, usual, enough, strong: tags.filter(t => t.state === 'strong').sort((a, b) => b.score - a.score), weak,
    idle: tags.filter(t => t.state === 'idle').sort(oldest),
    next: [...weak, ...[...tags.filter(t => t.state === 'idle'), ...zones.filter(z => z.idle)].sort(oldest)],
    /* one climb can count for several styles, so this is the least it can take */
    missing: Math.max(0, 5 - [...tags].sort((a, b) => b.count - a.count)[2].count)
  };
}

export const highest = climbs => climbs.reduce((m, c) => c.sent && (m == null || c.g > m) ? c.g : m, null);
export function usualFlash(climbs) {
  for (let g = 17; g >= 0; g--) { const a = climbs.filter(c => c.day < RECENT && c.g === g); if (a.length >= 3 && a.filter(c => c.sent && c.n === 1).length * 2 >= a.length) return g; }
  return null;
}

/* one suggestion; what was worked today or on the journal day before it is skipped, unless that leaves nothing */
export function focus(climbs, sets, a = analyse(climbs, sets)) {
  const before = Math.min(...[...climbs, ...sets].map(x => x.day).filter(d => d > 0)), days = [0, before];
  const done = t => days.some(d => t.zone == null ? climbs.filter(c => c.day === d && has(c, t.name)).length >= 3 : sets.some(x => x.day === d && x.zone === t.zone));
  const t = a.next.find(x => !done(x)) || a.next[0];
  if (!t) return null;
  if (t.zone != null) return { ...t, kind: 'zone' };
  const low = t.grade ?? Math.max(0, (a.usual ?? 1) - 1);
  return { ...t, kind: t.state, low, high: Math.min(17, low + 1), usual: a.usual };
}

/* the last 8 months with one value each: the highest grade sent, or the most weight in pull-ups; null when there is nothing */
function monthly(today, value) {
  const [y, m] = today.split('-').map(Number);
  return Array.from({ length: 8 }, (_, i) => { const d = new Date(y, m - 8 + i, 1), key = localDate(d).slice(0, 7); return { key, name: d.toLocaleDateString('en-GB', { month: 'short' }), full: d.toLocaleDateString('en-GB', { month: 'long' }), g: value(key) }; });
}
export const months = (climbs, today) => monthly(today, key => highest(climbs.filter(c => c.sent && c.log.at(-1).date.startsWith(key))));
export const pullUp = sets => { const a = sets.filter(x => x.ex === 'pull-ups').map(x => x.kg); return a.length ? Math.max(...a) : null; };
export const pullUps = (sets, today) => monthly(today, key => pullUp(sets.filter(x => x.date.startsWith(key))));
export function trend(list) {
  const a = list.filter(m => m.g != null), first = a[0], last = a.at(-1);
  if (!a.length) return 'No sends in 8 months';
  if (a.length === 1) return `First sends in ${first.full}`;
  const top = a.reduce((m, x) => x.g > m.g ? x : m), d = last.g - first.g;
  return top.g > last.g ? `Best was V${top.g} in ${top.full}` : d ? `Up ${d === 1 ? 'one grade' : d + ' grades'} since ${first.full}` : `Steady since ${first.full}`;
}

/* what a friend's journal has to tell, newest first: climbs sent, and sets better than any on the days before */
export function news(j) {
  const out = []; let top = -1;
  for (const c of [...j.climbs].filter(c => c.sent).sort((a, b) => a.at - b.at)) { out.push({ at: c.at, climb: c, first: top >= 0 && c.g > top }); top = Math.max(top, c.g); }
  const better = (x, y) => !y || x.kg > y.kg || x.kg === y.kg && x.reps > y.reps, best = {};
  for (const x of j.sets) {
    const b = best[x.ex] ??= {};
    if (b.date !== x.date) Object.assign(b, { date: x.date, before: b.top, item: null });
    if (b.before && better(x, b.before) && better(x, b.item?.set)) { if (b.item) Object.assign(b.item, { at: x.at, set: x }); else out.push(b.item = { at: x.at, set: x }); }
    if (better(x, b.top)) b.top = x;
  }
  return out.sort((a, b) => b.at - a.at);
}

/* The saved form: one record per climb, set, workout and own exercise, plus three single ones. `day` is worked out again on every load. */
export const blank = () => ({ prof: { name: '', height: '', weight: '', span: '', photo: null }, climbs: [], sets: [], plans: [], ex: { ...EXERCISES }, today: [], todayDate: null, last: 2, hidden: null, backup: null });
const pickKeys = (o, keys) => Object.fromEntries(keys.filter(k => o[k] !== undefined).map(k => [k, o[k]]));
const KEYS = { climb: ['id', 'at', 'g', 'sent', 'wall', 'tags', 'note', 'photo', 'log', 'name'], set: ['id', 'at', 'date', 'ex', 'kg', 'reps', 'mm', 'w'], // w: name of the workout it was done in; new keys go last, or every old record would look changed
  plan: ['id', 'at', 'name', 'last', 'items'] };
export const toRecords = s => [
  ...s.climbs.map(c => ({ type: 'climb', ...pickKeys(c, KEYS.climb) })), ...s.sets.map(x => ({ type: 'set', ...pickKeys(x, KEYS.set) })), ...s.plans.map(p => ({ type: 'plan', ...pickKeys(p, KEYS.plan) })),
  ...Object.entries(s.ex).filter(([id]) => !Object.hasOwn(EXERCISES, id)).map(([id, [name, zone, sec]]) => ({ type: 'exercise', id, name, zone, sec })),
  { type: 'profile', id: 'profile', ...s.prof }, { type: 'session', id: 'session', date: s.todayDate, items: s.today }, { type: 'settings', id: 'settings', last: s.last, hidden: s.hidden, backup: s.backup }
];
export function fromRecords(records) {
  const s = blank(), of = t => records.filter(r => r.type === t && !r.deleted), one = t => of(t)[0];
  s.climbs = of('climb').map(r => pickKeys(r, KEYS.climb)).sort((a, b) => b.at - a.at);
  s.sets = of('set').map(r => pickKeys(r, KEYS.set)).sort((a, b) => a.at - b.at);
  s.plans = of('plan').map(r => pickKeys(r, KEYS.plan)).sort((a, b) => b.at - a.at);
  for (const e of of('exercise')) s.ex[e.id] = [e.name, e.zone, e.sec, 0];
  if (one('profile')) s.prof = pickKeys(one('profile'), Object.keys(s.prof));
  if (one('session')) { s.today = one('session').items; s.todayDate = one('session').date; }
  if (one('settings')) Object.assign(s, pickKeys(one('settings'), ['last', 'hidden', 'backup']));
  return s;
}

/* Backup files and friends' records come from outside, so every value is checked and only known ones are kept. */
const need = ok => { if (!ok) throw Error('This backup is damaged. Nothing was changed.'); };
const isId = v => typeof v === 'string' && /^[\w-]{1,64}$/.test(v), num = (v, lo, hi) => typeof v === 'number' && v >= lo && v <= hi, int = (v, lo, hi) => Number.isInteger(v) && num(v, lo, hi);
const isDate = v => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) && !isNaN(Date.parse(v)) && new Date(v).toISOString().startsWith(v), text2 = (v, max) => typeof v === 'string' && v.length <= max, at = v => num(v, 0, 1e14);
function checker(records, photo) {
  const known = new Set([...Object.keys(EXERCISES), ...records.filter(r => r.type === 'exercise').map(r => r.id)]);
  const named = v => v == null || text2(v, 60);
  const amounts = x => known.has(x.ex) && num(x.kg, -500, 1000) && int(x.reps, 1, 10000) && (!x.mm || EDGES.includes(x.mm));
  const items = a => { need(Array.isArray(a) && a.length <= 100 && a.every(x => x && amounts(x) && int(x.sets, 1, 100) && named(x.w))); return a.map(x => pickKeys({ ...x, mm: x.mm || 0 }, ['ex', 'sets', 'reps', 'kg', 'mm', 'w'])); };
  const CHECK = {
    climb(r) { need(at(r.at) && int(r.g, 0, 17) && WALL.includes(r.wall) && Array.isArray(r.tags) && r.tags.every(t => HOLDS.includes(t) || MOVES.includes(t)) && named(r.name) && (r.note == null || text2(r.note, 5000)) && photo(r.photo) && Array.isArray(r.log) && r.log.length && r.log.every((l, i) => l && isDate(l.date) && int(l.n, 1, 10000) && (!i || l.date > r.log[i - 1].date)));
      return { ...pickKeys(r, KEYS.climb), sent: r.sent ? 1 : 0, tags: [...new Set(r.tags)], note: r.note || null, photo: r.photo || null, log: r.log.map(l => ({ date: l.date, n: l.n })) }; },
    set(r) { need(at(r.at) && isDate(r.date) && amounts(r) && named(r.w)); return { ...pickKeys(r, KEYS.set), mm: r.mm || 0 }; },
    plan(r) { need(at(r.at) && text2(r.name, 60) && (r.last == null || isDate(r.last))); return { ...pickKeys(r, KEYS.plan), last: r.last ?? null, items: items(r.items) }; },
    exercise(r) { need(!Object.hasOwn(EXERCISES, r.id) && text2(r.name, 60) && r.name.trim() && int(r.zone, 0, 5)); return { id: r.id, name: r.name, zone: r.zone, sec: r.sec ? 1 : 0 }; },
    profile(r) { need(r.id === 'profile' && text2(r.name, 60) && photo(r.photo) && Object.keys(BODY).every(k => text2(r[k], 5) && bodyOk(k, r[k]))); return { ...pickKeys(r, ['id', 'name', ...Object.keys(BODY)]), photo: r.photo || null }; },
    session(r) { need(r.id === 'session' && (r.date == null || isDate(r.date))); return { id: r.id, date: r.date ?? null, items: items(r.items) }; },
    settings(r) { need(r.id === 'settings' && int(r.last, 0, 17) && (r.hidden == null || isDate(r.hidden)) && (r.backup == null || at(r.backup))); return { id: r.id, last: r.last, hidden: r.hidden ?? null, backup: r.backup ?? null }; }
  };
  return r => { need(r && isId(r.id) && Object.hasOwn(CHECK, r.type)); return { type: r.type, ...CHECK[r.type](r) }; };
}
/* the ones that make sense, without the rest; an own exercise has to be good before its sets count */
export function goodRecords(records) {
  const check = checker([], v => v == null || isId(v)), pass = f => records.flatMap(r => { try { return [f(r)]; } catch { return []; } });
  return records.some(r => r?.type === 'exercise') ? pass(checker(pass(check).filter(r => r.type === 'exercise'), v => v == null || isId(v))) : pass(check);
}

export const FORMAT = 'climbing-journal', VERSION = 1;
export function readBackup(text) {
  let file; try { file = JSON.parse(text); } catch { throw Error('This is not a journal backup.'); }
  if (file?.format !== FORMAT || !Array.isArray(file.records)) throw Error('This is not a journal backup.');
  if (file.version !== VERSION) throw Error('This backup comes from a newer version of the app.');
  const photos = {}, given = file.photos ?? {};
  need(typeof given === 'object' && !Array.isArray(given));
  for (const [id, url] of Object.entries(given)) { need(isId(id) && typeof url === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(url)); photos[id] = url; }
  const photo = v => v == null || isId(v) && Object.hasOwn(photos, v);
  need(file.records.every(r => r && typeof r === 'object' && isId(r.id)) && new Set(file.records.map(r => r.id)).size === file.records.length);
  return { photos, records: file.records.map(checker(file.records, photo)) };
}
