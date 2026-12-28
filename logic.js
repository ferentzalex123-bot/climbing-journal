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

/* Grades are kept as V numbers, a plus as half of one: V5+ is 5.5. The V scale has a plus only from V5 up, Font has its own: 6A is 3, 6A+ is 3.5.
   A grade that the scale in use does not have shows as the one below it: V6+ is 7A in Font, 6A+ is V3. */
const FONT = new Map([[0, '4'], [.5, '4+'], [1, '5'], [2, '5+'], [3, '6A'], [3.5, '6A+'], [4, '6B'], [4.5, '6B+'], [5, '6C'], [5.5, '6C+'], [6, '7A'], [7, '7A+'], [8, '7B'], [8.5, '7B+'], [9, '7C'], [10, '7C+'], [11, '8A'], [12, '8A+'], [13, '8B'], [14, '8B+'], [15, '8C'], [16, '8C+'], [17, '9A']]);
const VS = Array.from({ length: 35 }, (_, i) => i / 2).filter(g => g >= 5 || g % 1 === 0);
let font = 0;
/* all grades of the scale in use, easiest first, and the next one up or down */
export const grades = () => font ? [...FONT.keys()] : VS;
const shown = g => grades().includes(g) ? g : Math.floor(g);
export const useFont = on => { font = on; }, G = g => font ? FONT.get(shown(g)) : 'V' + Math.floor(g) + (shown(g) % 1 ? '+' : '');
export const nextGrade = (g, up) => (up > 0 ? grades().find(x => x > g) : grades().findLast(x => x < shown(g))) ?? g;

/* Dates are kept as the phone's own calendar day, YYYY-MM-DD. */
const two = n => String(n).padStart(2, '0');
export const localDate = (d = new Date()) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
export const daysBetween = (from, to) => Math.max(0, Math.round((Date.parse(to) - Date.parse(from)) / 864e5));
export const attempts = c => c.log.reduce((n, l) => n + l.n, 0);
export const bodyOk = (k, v) => v === '' || /^\d+(\.\d)?$/.test(v) && +v >= BODY[k][2] && +v <= BODY[k][3];

export const median = a => { const b = [...a].sort((x, y) => x - y), m = b.length >> 1; return b.length ? b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2 : null; };
/* a grade has to be a real one, so between two grades take the lower */
const middleGrade = a => [...a].sort((x, y) => x - y)[(a.length - 1) >> 1] ?? null;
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
/* every word has to be somewhere: in the name, wall, holds, movement or note, or be the whole grade */
const flat = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const find = (climbs, q) => { const words = flat(q).split(/\s+/).filter(Boolean); return climbs.filter(c => { const text = flat([c.name, c.wall, ...c.tags, c.note].filter(Boolean).join(' ')), g = G(c.g).toLowerCase(); return words.every(w => w === g || text.includes(w)); }).sort((a, b) => a.day - b.day || b.at - a.at); };
export function usualFlash(climbs) {
  for (let g = 17; g >= 0; g -= .5) { const a = climbs.filter(c => c.day < RECENT && c.g === g); if (a.length >= 3 && a.filter(c => c.sent && c.n === 1).length * 2 >= a.length) return g; }
  return null;
}

/* Standard training plans. An item is: exercise, sets, reps or seconds, weight for the first time.
   Doses follow coaching practice (Entralpi and strengthclimbing.com for hangs, Hörst for push work twice a week). Research backs strength
   training next to climbing (PMC9806751), not one exact set of numbers; which style or zone points to which plan is our own rule. */
export const KITS = {
  fingers: { name: 'Finger strength', goal: 'Hold small edges for longer.', rest: 'Twice a week, 48 hours apart. Warm up well, rest 3 minutes between hangs and let go with 3 seconds left in you. A minus weight means help, from a band or your feet on a chair.',
    care: 'Not for you yet if you have climbed for less than a year, are still growing or have a sore finger. Stop at any sharp pain.', styles: ['Crimp', 'Pocket', 'Pinch', 'Sloper'], zone: 0, items: [['hangboard', 6, 7], ['push-ups', 3, 10], ['plank', 3, 30]] },
  pull: { name: 'Pull power', goal: 'Pull harder on steep walls and big moves.', rest: 'Twice a week, with a day between. Rest 3 minutes between sets and stop 2 or 3 reps before you fail. Too hard? Set a minus weight for help.',
    styles: ['Overhang', 'Power', 'Dynamic', 'Jug'], zone: 1, items: [['pull-ups', 4, 5], ['lock-off', 3, 8], ['row', 3, 8, 10], ['hanging-leg-raises', 3, 8]] },
  core: { name: 'Body tension', goal: 'Keep your feet on and your hips close to the wall.', rest: 'Twice a week, with a day between. Rest 2 minutes between sets. Learn the lifts light before you add weight.',
    styles: ['Heel/toe', 'Balance'], zone: 4, items: [['hanging-leg-raises', 3, 8], ['plank', 3, 40], ['deadlift', 3, 5, 20], ['squat', 3, 8, 20]] },
  push: { name: 'Muscle maintenance', goal: 'Train the muscles that climbing leaves out.', rest: 'Twice a week, on a rest day or after climbing. Rest 2 minutes between sets and keep it moderate.',
    styles: [], zone: 2, items: [['overhead-press', 3, 8, 10], ['push-ups', 3, 12], ['row', 3, 10, 10], ['triceps-extension', 3, 10, 5]] }
};
const step5 = kg => Math.floor(kg / 2.5) * 2.5;
/* the plan's exercises with weights from what this person did last; body weight in kg, or 0 when it is not filled in */
export const tailor = (id, sets, body) => KITS[id].items.map(([ex, n, reps, kg = 0]) => {
  const past = sets.filter(x => x.ex === ex && x.day < RECENT), day = Math.min(...past.map(x => x.day)), l = past.filter(x => x.day === day).sort((a, b) => b.kg - a.kg || b.reps - a.reps)[0], x = { ex, sets: n, reps, kg, mm: EXERCISES[ex][4] ? 20 : 0 };
  /* a first hang is never at full body weight: about half of it is taken off. Later ones never ask for longer than the last one held */
  if (ex === 'hangboard') return l ? { ...x, sets: l.kg < 0 ? n : 5, reps: Math.min(10, l.reps), kg: l.kg, mm: l.mm || 20 } : { ...x, kg: step5(-(body * .45 || 30)) };
  if (!l) return x;
  /* a set done as a plan asked was not a best effort, so it is repeated as it is and nothing drifts down */
  const met = l.reps >= (Object.values(KITS).find(k => k.name === l.w)?.items.find(i => i[0] === ex)?.[2] ?? Infinity), own = ex === 'pull-ups' ? body : 0;
  if (own || !EXERCISES[ex][3]) return { ...x, kg: met ? l.kg : step5((own + l.kg) * (1 + Math.min(l.reps, 12) / 30) / (1 + (reps + 2) / 30) - own) }; // Epley, two reps kept in reserve
  if (ex === 'pull-ups' || l.kg > 0) return { ...x, kg: l.kg, reps: met ? reps : Math.min(reps, l.reps) };
  return { ...x, kg: l.kg, reps: Math.min(reps * 2, Math.max(met ? reps : Math.ceil(reps / 2), l.reps)) };
});
/* one plan that fits now, and why; never one done yesterday, and no hangs for someone new to them */
export function suggest(climbs, sets, a = analyse(climbs, sets)) {
  const hung = sets.filter(x => x.ex === 'hangboard'), free = id => !sets.some(x => x.w === KITS[id].name && x.day < 2) && (id !== 'fingers' || !hung.some(x => x.day < 2) && (hung.some(x => x.day < RECENT) || a.usual >= 4));
  const by = f => Object.keys(KITS).find(id => f(KITS[id]) && free(id));
  for (const t of a.weak) { const id = by(k => k.styles.includes(t.name)); if (id) return { id, why: t.name + ' is a weak style for you' }; }
  for (const z of a.zones.filter(z => z.idle).sort((x, y) => (y.last ?? 1e4) - (x.last ?? 1e4))) { const id = by(k => k.zone === z.zone); if (id) return { id, why: z.last == null ? z.name + ' is missing from your training' : `Last ${z.name.toLowerCase()} training was ${Math.floor(z.last / 7)} weeks ago` }; }
  const id = ['push', 'core', 'pull'].find(free); return id ? { id, why: 'A good start next to your climbing' } : null;
}

/* Climbing plans: three walls, three goals. Most numbers come from coaching guides (Climb Intel for the Kilter, Mantle for spray walls, Unlevel Edge
   for MoonBoard power), not from trials. Our own: one grade lower on the MoonBoard, two after a long break, MoonBoard endurance, and volume on the MoonBoard and spray wall. */
export const BOARDS = {
  moon: { name: 'MoonBoard', shift: -1, tip: 'Grades here feel hard, so this starts one grade lower. If 40° is too steep, use 25° where your gym has it. Nothing this easy on it? Take its easiest climbs or choose another wall.' },
  spray: { name: 'Spray wall', shift: 0, tip: 'A spray wall has no set grades, so make up climbs that feel like this one.' },
  kilter: { name: 'Kilter Board', shift: 0, tip: 'Use 25° or 30° for that, then your usual angle.' }
};
/* from: easiest grade, counted from your best; each wall has its number of climbs and how to do them */
export const GOALS = {
  endurance: { name: 'Endurance', goal: 'Keep going when your arms get tired.', from: -4, moon: [4, 'Climb all of them back to back: that is one round. Do 3 rounds and rest 4 minutes between them. If you fall in the first round, go easier.'],
    spray: [3, 'Make circuits of 20 to 30 moves that you can just finish when fresh. Do 3 laps of each. Rest as long as a lap takes, or up to twice that.'], kilter: [4, 'Climb all of them back to back: that is one round. Do 4 rounds and rest 4 minutes between them. If you fall in the first round, go easier.'] },
  power: { name: 'Power', goal: 'Do harder moves than you can today.', from: 0, care: 'Not in your first year of climbing, or with sore fingers or shoulders. Leave 48 hours between hard days and stop at any sharp pain.',
    moon: [4, 'Give each one up to 5 good tries and rest 3 to 5 minutes between tries.'], spray: [3, 'Make climbs of 4 to 8 hard moves. Give each one up to 5 good tries and rest 3 to 5 minutes between tries.'], kilter: [4, 'Give each one up to 4 good tries and rest 3 to 5 minutes between tries.'] },
  volume: { name: 'Volume', goal: 'Climb a lot, and climb it well.', from: -3, moon: [8, 'All different, with 2 minutes of rest between them. Stop when your feet get sloppy.'],
    spray: [8, 'All different, with 2 minutes of rest between them. Stop when your feet get sloppy.'], kilter: [10, 'All different, with 1 minute of rest between them. Stop when your feet get sloppy.'] }
};
export const isBoard = id => { const [w, g, more] = String(id).split('-'); return !more && Object.hasOwn(BOARDS, w) && Object.hasOwn(GOALS, g); };
/* one session for this person; `mine` is what they changed: grades up or down, number of climbs */
export function boardPlan(id, climbs, mine) {
  const [w, g] = id.split('-'), wall = BOARDS[w], goal = GOALS[g], top = a => { const h = highest(a); return h && Math.floor(h); }, recent = top(climbs.filter(c => c.day < RECENT)), best = recent ?? top(climbs), [n, how] = goal[w]; // whole grades: that is how these boards list them
  const base = (best ?? 2) + goal.from + wall.shift - (recent == null && best != null ? 2 : 0), at = best == null && mine ? mine.g : base + (mine?.up || 0); // with no sends, what they set themselves is the best guess
  return { id, name: wall.name + ' ' + goal.name.toLowerCase(), goal: goal.goal, tip: wall.tip, care: goal.care, how, best, recent, base, g: Math.min(17, Math.max(0, at)), n: mine?.n || n };
}
/* what to remember of a grade changed from g0 to g: how far it is from this person's level */
export const shifted = (plan, g, g0, up) => plan.best == null ? 0 : g === g0 ? up : g - plan.base;

/* how far a started climbing plan is, over as many days as it takes: climbs worked on, and the day it was finished. Only the newest plan counts climbs,
   because the app cannot tell which wall they were on; an older one keeps the number it had (k). null: stopped, or from before k was kept */
export function boardState(b, newest, climbs) {
  if (!b.last || !newest && b.k == null) return null;
  const k = b.k || 0, days = newest ? climbs.filter(c => c.g >= b.g && c.at >= b.at).flatMap(c => c.log.find(l => l.date >= b.last)?.date ?? []).sort() : [], did = k + days.length;
  return { did, done: did < b.n ? null : k < b.n ? days[b.n - k - 1] : b.last };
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
  const top = a.reduce((m, x) => x.g > m.g ? x : m), at = x => font ? grades().indexOf(shown(x.g)) : shown(x.g), d = at(last) - at(first);
  return at(top) > at(last) ? `Best was ${G(top.g)} in ${top.full}` : d ? `Up ${d === .5 ? 'half a grade' : d === 1 ? 'one grade' : d + ' grades'} since ${first.full}` : `Steady since ${first.full}`;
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
export const blank = () => ({ prof: { name: '', height: '', weight: '', span: '', photo: null }, climbs: [], sets: [], plans: [], ex: { ...EXERCISES }, today: [], todayDate: null, boards: [], last: 2, hidden: null, backup: null }); // hidden: no longer used, kept so older journals and backups still match
/* two plans were renamed on 28 December 2026; sets logged under the old name still count for them */
const RENAMED = { 'Stronger fingers': 'Finger strength', 'Balanced shoulders': 'Muscle maintenance' }, renamed = x => Object.hasOwn(RENAMED, x.w ?? '') ? { ...x, w: RENAMED[x.w] } : x;
const pickKeys = (o, keys) => Object.fromEntries(keys.filter(k => o[k] !== undefined).map(k => [k, o[k]]));
const BOARD = ['id', 'up', 'n', 'g', 'last', 'at', 'k']; // a climbing plan someone started: grades up or down, climbs, easiest grade, day, moment, climbs done before that moment; the newest is first
const KEYS = { climb: ['id', 'at', 'g', 'sent', 'wall', 'tags', 'note', 'photo', 'log', 'name', 'off'], set: ['id', 'at', 'date', 'ex', 'kg', 'reps', 'mm', 'w'], // off: a project put away; w: name of the workout it was done in; new keys go last, or every old record would look changed
  plan: ['id', 'at', 'name', 'last', 'items', 'base'] }; // base: the standard plan this one is a changed copy of
export const toRecords = s => [
  ...s.climbs.map(c => ({ type: 'climb', ...pickKeys(c, KEYS.climb) })), ...s.sets.map(x => ({ type: 'set', ...pickKeys(x, KEYS.set) })), ...s.plans.map(p => ({ type: 'plan', ...pickKeys(p, KEYS.plan) })),
  ...Object.entries(s.ex).filter(([id]) => !Object.hasOwn(EXERCISES, id)).map(([id, [name, zone, sec]]) => ({ type: 'exercise', id, name, zone, sec })),
  { type: 'profile', id: 'profile', ...s.prof }, { type: 'session', id: 'session', date: s.todayDate, items: s.today, ...(s.boards.length && { boards: s.boards }) }, { type: 'settings', id: 'settings', last: s.last, hidden: s.hidden, backup: s.backup, ...(s.font && { font: 1 }) }
];
export function fromRecords(records) {
  const s = blank(), of = t => records.filter(r => r.type === t && !r.deleted), one = t => of(t)[0];
  s.climbs = of('climb').map(r => pickKeys(r, KEYS.climb)).sort((a, b) => b.at - a.at);
  s.sets = of('set').map(r => renamed(pickKeys(r, KEYS.set))).sort((a, b) => a.at - b.at);
  s.plans = of('plan').map(r => pickKeys(r.base ? { ...r, name: KITS[r.base]?.name ?? r.name } : r, KEYS.plan)).sort((a, b) => b.at - a.at);
  for (const e of of('exercise')) s.ex[e.id] = [e.name, e.zone, e.sec, 0];
  if (one('profile')) s.prof = pickKeys(one('profile'), Object.keys(s.prof));
  if (one('session')) { s.today = one('session').items.map(renamed); s.todayDate = one('session').date; s.boards = (one('session').boards ?? []).map(b => pickKeys(b, BOARD)); }
  if (one('settings')) Object.assign(s, pickKeys(one('settings'), ['last', 'hidden', 'backup', 'font']));
  return s;
}

/* Backup files and friends' records come from outside, so every value is checked and only known ones are kept. */
const need = ok => { if (!ok) throw Error('This backup is damaged. Nothing was changed.'); };
const isId = v => typeof v === 'string' && /^[\w-]{1,64}$/.test(v), num = (v, lo, hi) => typeof v === 'number' && v >= lo && v <= hi, int = (v, lo, hi) => Number.isInteger(v) && num(v, lo, hi), grade = v => num(v, 0, 17) && Number.isInteger(v * 2);
const isDate = v => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) && !isNaN(Date.parse(v)) && new Date(v).toISOString().startsWith(v), text2 = (v, max) => typeof v === 'string' && v.length <= max, at = v => num(v, 0, 1e14);
function checker(records, photo) {
  const known = new Set([...Object.keys(EXERCISES), ...records.filter(r => r.type === 'exercise').map(r => r.id)]);
  const named = v => v == null || text2(v, 60);
  const amounts = x => known.has(x.ex) && num(x.kg, -500, 1000) && int(x.reps, 1, 10000) && (!x.mm || EDGES.includes(x.mm));
  const items = a => { need(Array.isArray(a) && a.length <= 100 && a.every(x => x && amounts(x) && int(x.sets, 1, 100) && named(x.w))); return a.map(x => pickKeys({ ...x, mm: x.mm || 0 }, ['ex', 'sets', 'reps', 'kg', 'mm', 'w'])); };
  const CHECK = {
    climb(r) { need((r.off === undefined || r.off === 1) && at(r.at) && grade(r.g) && WALL.includes(r.wall) && Array.isArray(r.tags) && r.tags.every(t => HOLDS.includes(t) || MOVES.includes(t)) && named(r.name) && (r.note == null || text2(r.note, 5000)) && photo(r.photo) && Array.isArray(r.log) && r.log.length && r.log.every((l, i) => l && isDate(l.date) && int(l.n, 1, 10000) && (!i || l.date > r.log[i - 1].date)));
      return { ...pickKeys(r, KEYS.climb), sent: r.sent ? 1 : 0, tags: [...new Set(r.tags)], note: r.note || null, photo: r.photo || null, log: r.log.map(l => ({ date: l.date, n: l.n })) }; },
    set(r) { need(at(r.at) && isDate(r.date) && amounts(r) && named(r.w)); return { ...pickKeys(r, KEYS.set), mm: r.mm || 0 }; },
    plan(r) { need(at(r.at) && text2(r.name, 60) && (r.last == null || isDate(r.last)) && (r.base === undefined || typeof r.base === 'string' && Object.hasOwn(KITS, r.base))); return { ...pickKeys(r, KEYS.plan), last: r.last ?? null, items: items(r.items) }; },
    exercise(r) { need(!Object.hasOwn(EXERCISES, r.id) && text2(r.name, 60) && r.name.trim() && int(r.zone, 0, 5)); return { id: r.id, name: r.name, zone: r.zone, sec: r.sec ? 1 : 0 }; },
    profile(r) { need(r.id === 'profile' && text2(r.name, 60) && photo(r.photo) && Object.keys(BODY).every(k => text2(r[k], 5) && bodyOk(k, r[k]))); return { ...pickKeys(r, ['id', 'name', ...Object.keys(BODY)]), photo: r.photo || null }; },
    session(r) { need(r.id === 'session' && (r.date == null || isDate(r.date))); const b = r.boards;
      need(b === undefined || Array.isArray(b) && b.length <= 9 && b.every(x => x && isBoard(x.id) && int(x.up, -100, 100) && int(x.n, 1, 30) && int(x.g, 0, 17) && at(x.at) && (x.last == null || isDate(x.last)) && (x.k === undefined || int(x.k, 0, 10000))) && new Set(b.map(x => x.id)).size === b.length);
      return { id: r.id, date: r.date ?? null, items: items(r.items), ...(b && { boards: b.map(x => ({ ...pickKeys(x, BOARD), last: x.last ?? null })) }) }; },
    settings(r) { need(r.id === 'settings' && grade(r.last) && (r.hidden == null || isDate(r.hidden)) && (r.backup == null || at(r.backup)) && (r.font === undefined || r.font === 1)); return { id: r.id, last: r.last, hidden: r.hidden ?? null, backup: r.backup ?? null, ...(r.font && { font: 1 }) }; }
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
