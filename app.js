import { WALL, HOLDS, MOVES, ZONES, EDGES, BODY, FORMAT, VERSION, localDate, daysBetween, attempts, bodyOk, analyse, highest, usualFlash, find, G, grades, nextGrade, useFont, EXERCISES, KITS, tailor, suggest, BOARDS, GOALS, boardPlan, boardState, shifted, months, trend, pullUp, pullUps, news, toRecords, fromRecords, blank, readBackup, goodRecords } from './logic.js';
import * as store from './store.js';
import * as cloud from './cloud.js';

const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const PLUS = svg('<path d="M12 5v14M5 12h14"/>'), MINUS = svg('<path d="M5 12h14"/>'), CHECK = svg('<path d="m4 13 5 5L20 6"/>'), NEXT = svg('<path d="m8 4 8 8-8 8"/>'), CLOSE = svg('<path d="M5 5l14 14M19 5 5 19"/>'), SEARCH = svg('<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>'), CAMERA = svg('<path d="M3 8h4l2-3h6l2 3h4v11H3z"/><circle cx="12" cy="13" r="3.5"/>');
const ICON = {
  Today: '<path fill="currentColor" stroke-width="2" d="M2.5 19.5 9.5 5l4.3 8 2.2-3 5.5 9.5z"/>',
  Training: '<path fill="currentColor" stroke="none" d="M8.2 9.6h7.6a7 7 0 0 1 1.5 10.6c-.5.5-1 .8-1.7.8H8.4c-.7 0-1.2-.3-1.7-.8A7 7 0 0 1 8.2 9.6z"/><path stroke-width="2.6" d="M8.6 10.5 7.8 5.8C7.6 4.3 8.4 3.4 9.8 3.4h4.4c1.4 0 2.2.9 2 2.4l-.8 4.7"/>',
  Progress: '<path stroke-width="4.6" d="M4.5 18.5v-3M12 18.5v-8M19.5 18.5v-13"/>',
  Friends: '<g fill="currentColor" stroke="none"><circle cx="9" cy="7.8" r="4.1"/><path d="M1.5 20.5c0-4.3 3.1-7 7.5-7s7.5 2.7 7.5 7z"/><path d="M15.3 11.6a4.1 4.1 0 0 0 0-7.6 6.4 6.4 0 0 1 0 7.6zM18.7 20.5h3.8c0-3.8-2.2-6.3-5.6-6.9 1.2 1.7 1.8 4 1.8 6.9z"/></g>',
  Profile: '<path fill="currentColor" fill-rule="evenodd" stroke="none" d="M12 1.8a10.2 10.2 0 1 0 0 20.4 10.2 10.2 0 0 0 0-20.4zM12 5.7a3.7 3.7 0 1 1 0 7.4 3.7 3.7 0 0 1 0-7.4zM5.8 17.9c1.1-2 3.4-3.2 6.2-3.2s5.1 1.2 6.2 3.2a8.6 8.6 0 0 1-12.4 0z"/>'
};
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const count = (n, w) => n + ' ' + w + (n === 1 ? '' : 's'), tries = n => count(n, 'attempt');
const date = o => { const d = new Date(); d.setDate(d.getDate() - o); return d; }, say = (o, f) => date(o).toLocaleDateString('en-GB', f);
const short = o => say(o, { weekday: 'short', day: 'numeric', month: 'short' });
const ago = o => o === 0 ? 'Today' : o === 1 ? 'Yesterday' : o < 14 ? o + ' days ago' : Math.floor(o / 7) + ' weeks ago';
const since = d => d == null ? 'Never' : d === 0 ? 'Today' : d < 14 ? d + ' d ago' : Math.floor(d / 7) + ' wk ago';
const $ = q => document.querySelector(q), phone = $('.phone'), ui = $('.ui'), scene = $('.scene'), picker = $('#backup-file'), camera = $('#photo-file'); // outside .ui, or a redraw while the phone's own picker is open would lose the choice
const installed = matchMedia('(display-mode:standalone)').matches || navigator.standalone === true;
const boxed = !installed && /; wv\)|FBAN|FBAV|Instagram|iP(hone|ad)(?!.*Safari)|(Cr|Fx|Edg)iOS|GSA\/|OPT\/|DuckDuckGo/.test(navigator.userAgent); // a page opened inside another app, or on an iPhone in another browser than Safari

/* s: the journal, plus what is on screen. Climbs and sets also carry `day`, counted back from today, and `n` or `zone`; redate() fills them in. */
let s, timer, clock = 0, shot, backupFile, incoming, installPrompt, photoUrl = new Map(), adding = 0, busy = 0, crew = {}; // adding: pictures still being made smaller, saving waits for them; busy: waiting for the server
const uid = () => crypto.randomUUID(), tick = () => clock = Math.max(Date.now(), clock + 1);
const stamp = on => on === s.now ? tick() : Date.parse(on + 'T12:00') + s.climbs.length + s.sets.length; // something from another day belongs to that day for friends too, in the order it was added
const apple = !installed && (/iPhone|iPad/.test(navigator.userAgent) || /Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const top = () => s.over[s.over.length - 1];
function fill(j, now) {
  for (const c of j.climbs) { c.n = attempts(c); c.day = daysBetween(c.log.at(-1).date, now); }
  for (const x of j.sets) { x.day = daysBetween(x.date, now); x.zone = j.ex[x.ex][1]; }
}
function redate() {
  const now = localDate(), shift = s.now ? daysBetween(s.now, now) : 0;
  s.now = now;
  if (s.todayDate !== now && s.today.length) s.today = [];
  fill(s, now);
  if (shift) for (const f of s.over) if (f.day) f.day += shift;
}

/* small pieces */
const act = (k, l, on, label = l) => `<button data-do="${k}:${l}" aria-pressed="${on}">${label}${on ? CHECK : ''}</button>`;
const step = (k, d, name, off) => `<button class="step" data-do="${k}:${d}" aria-label="${name}"${off ? ' disabled' : ''}>${d > 0 ? PLUS : MINUS}</button>`;
const lab = (t, hint = '') => `<div class="lab"><h2>${t}</h2><span class="sub">${hint}</span></div>`;
const row = (a, b, l, sub) => `<button class="row" data-do="${a}"><b>${b}</b><span><span class="line">${l}</span><span class="sub">${sub}</span></span>${NEXT}</button>`;
const bar = (back, t) => `<div class="bar over"><button data-do="pop">${back}</button><h1>${t}</h1></div>`;
const head = (t, sub, right = '') => `<div class="head over"><div><h1>${t}</h1><p class="sub">${sub}</p></div>${right}</div>`;
const big = (a, l) => `<button class="log" data-do="${a}"><span>${l}</span><i>${PLUS}</i></button>`, more = (a, l) => `<button class="log quiet" data-do="${a}"><span>${l}</span><i>${NEXT}</i></button>`;
const list = (name, items, none, kind = '') => items.length ? `<div class="items list${kind}" tabindex="0" role="region" aria-label="${name}">${items.join('')}</div>` : `<p class="empty">${none}</p>`;
const panel = (t, right, body, kind = '') => `<div class="panel ${kind}"><header><h2>${t}</h2><span class="sub">${right}</span></header>${body}</div>`;
const bars = (a, label) => { const m = Math.max(...a.map(x => x[1]), 1); return `<div class="months" style="grid-template-columns:repeat(${a.length},1fr)" role="img" aria-label="${label}">${a.map(([l, v, show], i) => `<div class="${i === a.length - 1 ? 'now' : ''}${v === m ? ' top' : ''}"><b>${show}</b><u style="--v:${v / m};min-height:4px"></u>${l}</div>`).join('')}</div>`; };
/* spiderweb: one axis per style, distance from the middle is how often; weak ones are the coloured labels. With `who`, f is that friend's count */
const web = (axes, label, who) => {
  const m = Math.max(...axes.flatMap(a => [a.n, a.f || 0]), 1), k = axes.length, xy = (i, r) => [Math.sin(i / k * 2 * Math.PI) * r, -Math.cos(i / k * 2 * Math.PI) * r], poly = f => axes.map((a, i) => xy(i, f(a)).map(v => v.toFixed(3)).join()).join(' ');
  return `<div class="web" role="img" aria-label="${label}: ${axes.map(a => a.name + ' ' + (who ? `${who} ${a.f}, you ${a.n}` : a.n)).join('; ')}"><svg viewBox="-1 -1 2 2">${[1, 2 / 3, 1 / 3].map(r => `<polygon points="${poly(() => r)}"/>`).join('')}${axes.map((a, i) => `<path d="M0 0L${xy(i, 1).join(' ')}"/>`).join('')}${who ? `<polygon class="theirs" points="${poly(a => a.f / m)}"/>` : ''}<polygon class="mine" points="${poly(a => a.n / m)}"/></svg>${axes.map((a, i) => { const [x, y] = xy(i, 1); return `<span class="${a.weak ? 'weak' : ''}" style="--x:${x.toFixed(3)};--y:${y.toFixed(3)}">${a.name}${a.sub ? `<small>${a.sub}</small>` : ''}</span>`; }).join('')}</div>`;
};
const facing = id => id && photoUrl.has(id) ? ` style="background-image:url(${photoUrl.get(id)})"` : '';

/* climbs; one worked over several days shows on each of them, with that day's attempts */
const kind = c => [c.wall, ...c.tags].join(', '), called = c => c.name ? esc(c.name) : kind(c);
const visits = day => s.climbs.flatMap(c => c.log.filter(l => daysBetween(l.date, s.now) === day).map(l => ({ c, l, sent: c.sent && l === c.log.at(-1) })));
const climbRow = ({ c, l, sent, fade }) => row(`edit:${c.id}@${l.date}`, fade == null ? G(c.g) : `<span class="heat" style="--f:${fade}">${G(c.g)}</span>`, called(c), (c.name ? kind(c) + ', ' : '') + (!sent ? 'Project, ' + tries(l.n) : c.n === 1 ? 'Flash' : tries(c.n)));

/* training */
const load = (e, kg, ex = s.ex) => ex[e][3] ? (kg ? (kg > 0 ? '+' : '−') + Math.abs(kg) + ' kg' : 'Body weight') : kg + ' kg';
const amount = (x, ex = s.ex) => x.reps + (ex[x.ex][2] ? ' s' : x.reps === 1 ? ' rep' : ' reps');
const best = a => a.reduce((m, x) => x.kg > m.kg || x.kg === m.kg && x.reps > m.reps ? x : m);
const workout = day => [...new Set(s.sets.filter(x => x.day === day).map(x => x.ex))].map(e => [e, s.sets.filter(x => x.day === day && x.ex === e)]);
const detail = x => [amount(x), load(x.ex, x.kg).replace('Body', 'body'), x.mm && x.mm + ' mm'].filter(Boolean).join(', ');
const exRow = ([e, a]) => row('ex:' + e, a.length + '×', esc(s.ex[e][0]), detail(best(a)));
/* today: what the started workout asks for, then anything added on top */
const session = () => [...new Set([...s.today.map(t => t.ex), ...s.sets.filter(x => !x.day).map(x => x.ex)])].map(e => {
  const t = s.today.find(t => t.ex === e), a = s.sets.filter(x => !x.day && x.ex === e);
  return t ? row('ex:' + e, a.length + '/' + t.sets, esc(s.ex[e][0]), (a.length >= t.sets ? 'Done, ' : '') + detail(a.length ? best(a) : t)) : exRow([e, a]);
});
const autoName = a => { const z = [...new Set(a.map(x => ZONES[s.ex[x.ex][1]]))].slice(0, 3).join(', ').replace(/, ([^,]*)$/, ' and $1').toLowerCase(); return z ? z[0].toUpperCase() + z.slice(1) : 'Workout'; };
/* the workouts started that day, or the zones when the exercises were added one by one */
const dayName = day => { const a = s.sets.filter(x => x.day === day); return [...new Set(a.map(x => x.w).filter(Boolean))].join(', ') || autoName(a); };
/* one day's climbs: hardest first, the newest first inside a grade. The hardest send is full orange and each grade below it fades one step; a climb not sent yet has no colour */
const hardest = a => { const g = [...new Set(a.filter(v => v.sent).map(v => v.c.g))].sort((x, y) => y - x); return [...a].sort((x, y) => y.c.g - x.c.g).map(v => ({ ...v, fade: v.sent ? +(g.indexOf(v.c.g) / Math.max(g.length - 1, 4)).toFixed(2) : null })); };
/* group events; the ones this person is going to also show in their journal */
const until = on => Math.round((Date.parse(on) - Date.parse(s.now)) / 864e5), going = e => e.going.includes(cloud.me?.id), dates = on => cloud.events.filter(e => going(e) && (!on || e.day === on));
const soon = d => d === 0 ? 'Today' : d === 1 ? 'Tomorrow' : say(-d, { weekday: 'short' });
const eventRow = e => { const d = until(e.day), yes = going(e); return `<div class="event"><button class="row" data-do="event:${e.id}"><b>${say(-d, { day: 'numeric' })}<small>${say(-d, { month: 'short' })}</small></b><span><span class="line">${esc(e.title)}</span><span class="sub">${soon(d)}, ${e.going.length ? e.going.length + ' going' : 'nobody yet'}</span></span></button><button class="tick" data-do="going:${e.id}" aria-pressed="${yes}" aria-label="I’m going to ${esc(e.title)}">${yes ? CHECK : ''}</button></div>`; };
/* the journal: one month that fills its panel. Days with something in them open that day */
const calendar = days => {
  const [y, m] = s.now.split('-'), back = s.month || 0, first = new Date(y, m - 1 - back, 1), key = localDate(first).slice(0, 7), has = new Set(days);
  const turn = (n, name, off) => `<button class="step${n > 0 ? ' prev' : ''}" data-do="month:${n}" aria-label="${name}"${off ? ' disabled' : ''}>${NEXT}</button>`;
  const cell = i => {
    const on = `${key}-${String(i).padStart(2, '0')}`, now = on === s.now ? ' now' : '', at = i === 1 ? ` style="grid-column-start:${(first.getDay() + 6) % 7 + 1}"` : '';
    if (!has.has(on)) return on > s.now ? `<span${at}>${i}</span>` : `<button class="none${now}"${at} data-do="day:${on}" aria-label="${say(-until(on), { day: 'numeric', month: 'long' })}, nothing logged">${i}</button>`;
    const d = -until(on), c = visits(d).length, w = workout(d).length, e = dates(on);
    return `<button class="${c ? 'wall' : ''}${w ? ' gym' : ''}${e.length ? ' date' : ''}${now}"${at} data-do="day:${on}" aria-label="${say(d, { day: 'numeric', month: 'long' })}, ${[c && count(c, 'climb'), w && esc(dayName(d)), ...e.map(x => esc(x.title))].filter(Boolean).join(', ')}">${i}</button>`;
  };
  return `<section class="panel month" aria-label="Journal"><header><div><h2 aria-live="polite">${first.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</h2><p class="sub"><span><i class="wall"></i>Climbing</span><span><i class="gym"></i>Training</span>${dates().length ? '<span><i class="date"></i>Event</span>' : ''}</p></div><div class="minis">${turn(1, 'Month before', back >= 24 && (!days.length || key <= days.at(-1).slice(0, 7)))}${turn(-1, 'Month after', back <= 0 && (!days.length || key >= days[0].slice(0, 7)))}</div></header>
<div class="cal">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(x => `<small>${x}</small>`).join('')}${Array.from({ length: new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate() }, (_, i) => cell(i + 1)).join('')}</div></section>`;
};
/* standard plans: untouched ones are worked out from the journal each time, a changed one is kept as a copy with `base` */
const kitLast = id => { const a = s.sets.filter(x => x.w === KITS[id].name).map(x => x.day); return a.length ? Math.min(...a) : null; };
const kitWhen = id => { const d = kitLast(id); return s.today.some(t => t.w === KITS[id].name) ? 'Started today' : d == null ? 'Not done yet' : d === 0 ? 'Done today' : d === 1 ? 'Done yesterday, rest today' : `Last done ${ago(d)}, ready again`; };
const kitName = id => `<span class="kit ${id}">${KITS[id].name}</span>`;
const kitNow = () => Object.keys(KITS).filter(id => s.today.some(t => t.w === KITS[id].name));
/* the plan someone follows: the last one done in the past three weeks */
const kitMine = () => Object.keys(KITS).filter(id => kitLast(id) < 22 && kitLast(id) != null).sort((a, b) => kitLast(a) - kitLast(b))[0];
/* climbing plans: a started one waits in Projects until its climbs are done, then shows in Sent today for the rest of that day. It keeps the grades it began with, or a new best would move them halfway through */
const started = () => s.boards.flatMap((b, i) => { const x = boardState(b, !i, s.climbs); return x && (!x.done || x.done === s.now) ? [{ ...b, ...x }] : []; }), running = id => started().find(b => b.id === id);
const boardRow = b => row('board:' + b.id, b.did + '/' + b.n, `<span class="kit ${b.id.split('-')[1]}">${boardPlan(b.id, s.climbs).name}</span>`, (b.done ? 'Done, ' : '') + span(b.g));
const both = (plans, climbs) => [plans && count(plans, 'plan'), (climbs || !plans) && count(climbs, 'climb')].filter(Boolean).join(', ');
const span = g => `${G(g)} to ${G(Math.min(17, g + 1))}`;
const workouts = () => new Set(s.sets.map(x => x.date)).size;

/* profile */
const face = id => `<span class="face"${facing(id)}>${photoUrl.has(id) ? '' : CAMERA}</span>`;
const clean = v => v.trim().replace(',', '.');
const wrong = f => Object.entries(BODY).filter(([k]) => !bodyOk(k, clean(f[k]))).map(([, [l, u, lo, hi]]) => `${l} goes from ${lo} to ${hi} ${u}.`).join(' ');
const PRIVATE = () => cloud.me ? 'Your group sees your name and picture, never your height, weight or wingspan.' : 'Everything here is optional and stays on this phone.';

/* friends: their journals, worked out once for each change that comes in */
const friends = () => {
  const key = cloud.version + s.now;
  if (crew.key !== key) crew = { key, list: cloud.friends.map(f => {
    const j = fromRecords(goodRecords([...f.records.values()])); fill(j, s.now);
    const all = [...j.climbs, ...j.sets], last = all.length ? Math.min(...all.map(x => x.day)) : null;
    return { ...f, j, last, at: Math.max(...all.map(x => x.at)), hi: highest(j.climbs), n: j.climbs.filter(c => c.day === last).length };
  }).sort((a, b) => b.at - a.at || 0) };
  return crew.list;
};
const pal = id => friends().find(f => f.id === id);
const live = f => Math.abs(Date.now() - f.at) < 72e5;
const shown = f => f.last == null ? f.climbs || f.training ? 'Nothing logged yet' : 'Shares only their name' : (live(f) ? 'At the gym now' : ago(f.last)) + (f.n ? ', ' + count(f.n, 'climb') : ', training');
const grade = g => g == null ? '–' : G(g), plus = kg => kg == null ? '–' : kg > 0 ? '+' + kg : kg < 0 ? '−' + -kg : '0';
const crewRow = f => `<button class="mate" data-do="friend:${f.id}" aria-label="${esc(f.name)}, ${f.hi == null ? '' : `highest ${G(f.hi)}, `}${shown(f).toLowerCase()}"><span class="face"${f.face ? ` style="background-image:url(${f.face})"` : ''}>${f.face ? '' : esc([...f.name][0])}</span><span><b>${esc(f.name)}</b><span class="sub${live(f) ? ' on' : ''}">${shown(f)}</span></span><b>${grade(f.hi)}</b></button>`;
const when = at => { const m = Math.max(0, Math.floor((Date.now() - at) / 6e4)); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 720 ? Math.floor(m / 60) + ' h ago' : ago(daysBetween(localDate(new Date(at)), s.now)).toLowerCase(); };
const newsRow = (f, x) => {
  if (x.climb) { const c = x.climb; return row('friend:' + f.id, G(c.g), esc(f.name) + (x.first ? ` sent a first ${G(c.g)}` : c.n === 1 ? ' flashed it' : ` sent it in ${tries(c.n)}`), kind(c) + ', ' + when(x.at)); }
  const y = x.set, e = f.j.ex[y.ex]; return row('friend:' + f.id, y.kg ? e[3] ? plus(y.kg) : y.kg : y.reps, `${esc(f.name)} beat their best in ${esc(e[0].toLowerCase())}`, `${amount(y, f.j.ex)}, ${load(y.ex, y.kg, f.j.ex).replace('Body', 'body')}, ${when(x.at)}`);
};
const duo = (name, theirs, mine, show, height, label) => { const m = Math.max(...[...theirs, ...mine].map(x => height(x.g)), 1); return `<div class="months duo" role="img" aria-label="${label}: ${theirs.map((x, i) => `${x.name} ${name} ${show(x.g)}, you ${show(mine[i].g)}`).join('; ')}">${theirs.map((x, i) => `<div class="${i === 7 ? 'now' : ''}"><b>${show(x.g)}</b><i><u style="--v:${height(x.g) / m}"></u><u class="you" style="--v:${height(mine[i].g) / m}"></u></i>${x.name}</div>`).join('')}</div>`; };
const pullTrend = m => { const a = m.filter(x => x.g != null), d = a.length && a.at(-1).g - a[0].g; return !a.length ? 'No pull-ups in 8 months' : a.length === 1 ? 'First pull-ups in ' + a[0].full : d ? `${d > 0 ? 'Up' : 'Down'} ${Math.abs(d)} kg since ${a[0].full}` : 'Steady since ' + a[0].full; };

/* backup reminder: two weeks of new entries that no file has */
const backupAge = () => s.backup == null ? null : daysBetween(localDate(new Date(s.backup)), s.now);

const VIEW = {
  Today() {
    const sent = s.climbs.filter(c => !c.day && c.sent), pro = s.climbs.filter(c => !c.sent && !c.off).sort((x, y) => y.g - x.g), plans = started(), todo = plans.filter(b => !b.done), done = plans.filter(b => b.done);
    return `${head('Today', short(0))}
${big('new', 'Add climb')}
${more('boards', 'Climbing plans')}
${pro.length + todo.length ? panel('Projects', both(todo.length, pro.length), list('Projects', [...todo.map(boardRow), ...pro.map(c => row('project:' + c.id, G(c.g), called(c), (c.name ? kind(c) + ', ' : '') + tries(c.n)))]), 'sent projects') : ''}
${panel('Sent today', both(done.length, sent.length), list('Sent today', [...done.map(boardRow), ...hardest(visits(0).filter(v => v.sent)).map(climbRow)], 'Climbs you send show up here. The ones you save as a project wait above. Forgot a day? Tap it on the calendar in Profile.'), 'sent')}`;
  },
  Training() {
    const now = session(), on = kitNow(), mine = kitMine(), saved = s.plans.filter(p => p.last !== s.now && !p.base).map(p => row('plan:' + p.id, svg(ICON.Training), esc(p.name), count(p.items.length, 'exercise') + ', ' + (p.last == null ? 'not done yet' : since(daysBetween(p.last, s.now)).toLowerCase())));
    return `${head('Training', short(0))}
${big('plan:new', 'New workout')}
${more('kits', 'Training plans')}
<div class="panel sent"><header><div><h2>Today’s workout</h2>${on.length ? `<p class="sub">${on.map(kitName).join(', ')}</p>` : ''}</div><button class="add" data-do="pick">Add exercise</button></header>${list('Today’s workout', [...now, ...(mine && !on.includes(mine) && kitLast(mine) ? [row('kit:' + mine, svg(ICON.Training), kitName(mine), kitWhen(mine))] : []), ...(saved.length ? [now.length ? '<h2>Saved workouts</h2>' : '<p class="sub">Tap a saved workout to start it.</p>', ...saved] : [])], 'Choose a training plan or make a workout above, or add a single exercise. Each set is saved as you go.')}</div>`;
  },
  Progress() {
    const t = `<div class="toggle">${['Climbing', 'Training'].map((l, i) => `<button data-do="prog:${i}" aria-pressed="${s.prog === i}">${l}</button>`).join('')}</div>`, a = analyse(s.climbs, s.sets);
    if (!s.prog) {
      if (!s.climbs.length) return `${head('Progress', 'No climbs yet', t)}<div class="gap"></div>${panel('Not enough data', '', '<p class="empty">Your highest grade shows up after your first send. Strong and weak need 5 climbs each in 3 styles.</p>')}`;
      const m = months(s.climbs, s.now), hi = highest(s.climbs), flash = usualFlash(s.climbs), v = g => g == null ? '–' : G(g);
      const side = (title, tags) => `<div><h2>${title}</h2>${tags.slice(0, 2).map(x => `<p><span>${x.name}</span><span class="sub">${x.state === 'idle' ? since(x.last) : x.grade == null ? 'No sends' : `<b>${G(x.grade)}</b>`}</span></p>`).join('') || `<p class="sub">${a.enough ? 'None stands out' : 'Not enough data yet'}</p>`}</div>`;
      return `${head('Progress', count(s.climbs.length, 'climb'), t)}<div class="marks over"><div><div class="num">${v(hi)}</div><p class="sub">Highest sent</p></div><div><div class="k">${v(flash)}</div><p class="sub">Usual flash</p></div></div>
${panel('Climbs by style', 'Last 8 weeks', web(a.tags.map(x => ({ name: x.name, n: x.count, weak: x.state === 'weak' || x.state === 'idle' })), 'Climbs by style, last 8 weeks'), 'radar')}
<div class="panel chart slim"><h2>${trend(m)}</h2>${bars(m.map(x => [x.name, x.g == null ? 0 : x.g + 1, v(x.g)]), 'Highest grade sent each month: ' + m.map(x => x.name + ' ' + (x.g == null ? 'none' : G(x.g))).join(', '))}</div>
<div class="panel across brief">${side('Strong', a.strong)}${side('Weak', [...a.weak.slice(0, a.idle.length ? 1 : 2), ...a.idle])}</div>`;
    }
    const used = Object.keys(s.ex).filter(id => s.sets.some(x => x.ex === id)), e = used.includes(s.pex) ? s.pex : used[0];
    if (e == null) return `${head('Progress', 'No sets yet', t)}<div class="gap"></div>${panel('Not enough data', '', '<p class="empty">Log a set in Training to see how your best set changes.</p>')}`;
    const h = [...new Set(s.sets.filter(x => x.ex === e).map(x => x.day))].sort((x, y) => y - x).slice(-8).map(d => [d, best(s.sets.filter(x => x.ex === e && x.day === d))]), b = best(h.map(x => x[1])), sec = s.ex[e][2], bare = h.every(x => !x[1].kg), val = x => bare ? x.reps : x.kg, unit = !bare ? 'kg' : sec ? 's' : 'reps', diff = Math.round((val(h.at(-1)[1]) - val(h[0][1])) * 10) / 10,
      mark = bare ? String(b.reps) : (s.ex[e][3] && b.kg > 0 ? '+' : '') + b.kg;
    return `${head('Progress', count(workouts(), 'workout'), t)}<div class="marks up over"><div><p class="sub">${esc(s.ex[e][0])}, best set in ${bare && sec ? 'seconds' : unit}</p><div class="num${mark.length > 3 ? ' long' : ''}">${mark}</div></div>${bare ? '' : `<div><div class="k">${b.reps}</div><p class="sub">${sec ? 'Seconds' : 'Reps'}</p></div>`}</div>
${panel('Sets by zone', 'Last 8 weeks', web(a.zones.map(z => ({ name: z.name, n: z.count, weak: z.idle, sub: since(z.last) })), 'Sets by zone, last 8 weeks'), 'radar')}
<div class="choice strip">${used.map(i => act('pex', i, i === e, esc(s.ex[i][0]))).join('')}</div>
<div class="panel chart slim"><h2>${h.length < 2 ? 'One workout so far' : diff ? `${diff > 0 ? 'Up' : 'Down'} ${Math.abs(diff)} ${unit} in ${h.length} workouts` : `Same best set for ${h.length} workouts`}</h2>${bars(h.map(([d, x]) => [say(d, { day: 'numeric', month: 'numeric' }), Math.max(0, val(x)), val(x)]), 'Best set in each workout: ' + h.map(([d, x]) => short(d) + ' ' + amount(x) + ', ' + load(e, x.kg)).join(', '))}</div>`;
  },
  Friends() {
    const me = cloud.me;
    if (!me?.group) return `${head('Friends', 'Not in a group', me ? '<button class="mini" data-do="sharing">Account</button>' : '')}<div class="push"></div><div class="panel"><h2>${cloud.moved ? 'Your account is on another phone now' : 'See how your friends climb'}</h2><p style="margin:4px 0 12px">${cloud.moved ? 'The journal on this phone stays here, but it is no longer saved online.' : 'You join with a code from someone in the group. No email, no password. Your journal works without a group too.'}</p>
<button class="go p full" style="margin:0" data-do="group:join">I have a code</button><div class="links" style="margin-bottom:-8px"><button class="link" data-do="group:start">Start the group</button>${me ? '' : '<button class="link" data-do="bring">Bring my account here</button>'}</div></div>`;
    const all = friends(), next = cloud.events.filter(e => e.day >= s.now), feed = all.flatMap(f => news(f.j).slice(0, 30).map(x => [f, x])).sort((a, b) => b[1].at - a[1].at).slice(0, 30);
    return `${head('Friends', cloud.fresh() ? 'Updated just now' : cloud.at ? (cloud.offline ? 'No signal, updated ' : 'Updated ') + when(cloud.at) : cloud.offline ? 'No signal' : 'Updating', '<div class="minis"><button class="mini" data-do="sharing">Sharing</button><button class="mini" data-do="invite">Invite</button></div>')}
${panel('Your group', count(all.length + 1, 'member'), list('Your group', all.map(crewRow), 'Only you so far. Tap Invite and send the code to your friends.', ' crew'), 'sent')}
<div class="panel projects events"><header><h2>Events</h2><button class="add" data-do="newevent">Add event</button></header>${list('Events', next.map(eventRow), 'Plan a gym day or a trip together.')}</div>
${panel('Latest', feed.length ? 'Newest first' : '', list('Latest from friends', feed.map(x => newsRow(...x)), 'Climbs your friends send show up here.'), 'sent latest')}`;
  },
  Profile() {
    const days = [...new Set([...s.climbs.flatMap(c => c.log.map(l => l.date)), ...s.sets.map(x => x.date), ...dates().map(e => e.day)])].sort().reverse(), p = s.prof, age = backupAge();
    return `${head('Profile', cloud.me ? cloud.waiting ? count(cloud.waiting, 'change') + ' waiting for signal' : 'Saved online' : age == null ? 'No backup yet' : 'Last backup ' + ago(age).toLowerCase(), '<div class="minis"><button class="mini" data-do="backup">Backup</button><button class="mini" data-do="profile">Edit</button></div>')}
<div class="panel me"><div class="who">${face(p.photo)}<div><h2>${esc(p.name) || 'Add your name'}</h2><p class="sub">${count(s.climbs.length, 'climb')}, ${count(workouts(), 'workout')}</p></div><button class="step find" data-do="find" aria-label="Find a climb">${SEARCH}</button></div>
<dl>${Object.entries(BODY).map(([k, [l, u]]) => `<div><dt class="sub">${l}</dt><dd>${p[k] ? esc(p[k]) + ` <small>${u}</small>` : '–'}</dd></div>`).join('')}</dl></div>
${calendar(days)}`;
  }
};

const weight = f => { const e = s.ex[f.ex]; return `<div class="hero over">${step('kg', -2.5, 'Less weight', !e[3] && f.kg <= 0)}<div class="num kg" aria-live="polite">${e[3] && f.kg > 0 ? '+' : f.kg < 0 ? '−' : ''}${Math.abs(f.kg)}</div>${step('kg', 2.5, 'More weight')}<p class="wide">${e[3] ? (f.kg < 0 ? 'kg of assistance' : f.kg ? 'kg added' : 'Body weight') : 'kg'}</p></div>`; };
const dial = (k, t, hint, n, low, high) => `<div class="tries"><div><h2>${t}</h2><div class="sub">${hint}</div></div>${step(k, -1, 'Less, ' + t, low)}<div class="n" aria-live="polite">${n}</div>${step(k, 1, 'More, ' + t, high)}</div>`;
const dials = (f, hint) => dial('reps', s.ex[f.ex][2] ? 'Seconds' : 'Reps', hint, f.reps, f.reps < 2) + (f.mm ? dial('mm', 'Edge', 'Millimetres', f.mm, f.mm === EDGES[0], f.mm === EDGES.at(-1)) : '');
const lastTime = (ex, day) => { const p = s.sets.filter(x => x.ex === ex && x.day > day), l = p.length && best(p.filter(x => x.day === Math.min(...p.map(y => y.day)))); return l ? 'Last time ' + l.reps + ' at ' + load(ex, l.kg).toLowerCase() : 'First time'; };

const OVER = {
  boards(f) {
    const level = boardPlan(f.where + '-power', s.climbs);
    return `${bar('Back', 'Climbing plans')}<div class="page kits" style="padding-bottom:16px"><div class="panel"><div class="pickrow three">${Object.entries(BOARDS).map(([w, b]) => act('where', w, f.where === w, b.name)).join('')}</div>
<div class="items">${Object.entries(GOALS).map(([g, x]) => { const id = f.where + '-' + g, now = running(id); return `<button class="row bare" data-do="board:${id}"><span><h2><span class="kit ${g}">${x.name}</span></h2><span class="sub">${x.goal}</span></span><small class="sub${now ? ' on' : ''}">${now ? now.done ? 'Done' : now.did + ' of ' + now.n : span(boardPlan(id, s.climbs, s.boards.find(b => b.id === id)).g)}</small>${NEXT}</button>`; }).join('')}</div></div>
<div class="panel"><h2>Good to know</h2><p class="sub">${level.best == null ? 'You have no sends yet, so the grades are a guess. Change them to fit you.' : level.recent == null ? 'Nothing sent in the last 8 weeks, so the grades start two lower than your best.' : 'Grades follow your hardest send of the last 8 weeks. You can change them in each plan.'}</p><p class="sub" style="margin-top:8px">One or two of these a week is plenty. This is general guidance, not medical advice.</p></div></div>`;
  },
  board(f) {
    const p = boardPlan(f.id, s.climbs), i = s.boards.findIndex(b => b.id === f.id), mine = s.boards[i], now = running(f.id), weak = analyse(s.climbs, s.sets).weak.find(t => !Object.hasOwn({ Slab: 1, Vertical: 1, Overhang: 1 }, t.name)), changed = f.g !== f.g0 || f.n !== f.n0, last = mine && (boardState(mine, !i, s.climbs)?.done || mine.last);
    return `${bar('Back', p.name)}<div class="push"></div><div class="sheet"><h2>${p.goal}</h2><p style="margin-top:4px">${p.how}</p><p style="margin-top:8px">Warm up first for 15 to 20 minutes, ending with easy climbs. ${p.tip}${weak ? ` Include some ${weak.name.toLowerCase()} climbs, your weak style.` : ''}</p>${p.care ? `<p class="care">${p.care}</p>` : ''}
<div style="margin-top:12px">${dial('n', 'Climbs', now ? boardState({ ...mine, g: f.g }, !i, s.climbs).did + ' done' : last ? 'Last done ' + ago(daysBetween(last, s.now)).toLowerCase() : '&nbsp;', f.n, f.n < 2, f.n > 29)}${dial('g', 'Grade', span(f.g), G(f.g), f.g < 1, f.g > 16)}</div>
<div class="two" style="margin-top:16px">${now ? `<button class="go" data-do="stopboard">${now.done ? 'Remove' : 'Stop plan'}</button>` : '<button class="go" data-do="pop">Cancel</button>'}${now && !changed && (!i || now.done) ? '<button class="go p" data-do="new">Add climb</button>' : `<button class="go p" data-do="startboard">${!now ? 'Start today' : changed ? 'Save' : 'Continue'}</button>`}</div></div>`;
  },
  kits() {
    const best = suggest(s.climbs, s.sets)?.id;
    return `${bar('Back', 'Training plans')}<div class="page kits" style="padding-bottom:16px"><div class="panel"><div class="items">${Object.keys(KITS).map(id => `<button class="row bare" data-do="kit:${id}"><span><h2>${kitName(id)}</h2><span class="sub">${KITS[id].goal}</span></span>${id === best ? '<small class="sub">Suggested</small>' : ''}${NEXT}</button>`).join('')}</div></div>
<div class="panel"><h2>Good to know</h2><p class="sub">Do a plan twice a week. Weights come from your own journal and you can change everything. When every set feels easy, add 2.5 kg and the plan remembers it.</p><p class="sub" style="margin-top:8px">Keep climbing: strength helps, but it does not replace time on the wall. This is general guidance, not medical advice.</p></div></div>`;
  },
  plan(f) {
    const k = KITS[f.base], best = k && suggest(s.climbs, s.sets), weak = k && analyse(s.climbs, s.sets).weak.find(t => k.styles.includes(t.name) && t.grade != null);
    if (k) return `${bar('Cancel', k.name)}<div class="push"></div><div class="sheet"><h2>${k.goal}</h2><p style="margin-top:4px">${k.rest}</p>${k.care ? `<p class="care">${k.care}</p>` : ''}${best?.id === f.base && !weak ? `<p style="margin-top:8px">Suggested for you: ${best.why[0].toLowerCase() + best.why.slice(1)}.</p>` : ''}${weak ? `<p style="margin-top:8px">On the wall: add 3 or 4 ${weak.name.toLowerCase()} climbs around ${G(weak.grade)}, your weak style.</p>` : ''}
${lab('Exercises', 'Tap one to change it')}<div class="items planned">${f.items.map((x, i) => row('item:' + i, x.sets + '×', esc(s.ex[x.ex][0]), detail(x))).join('')}</div>
<div class="links"><button class="link" data-do="pick">Add exercise</button>${f.id ? '<button class="link" data-do="resetkit">Back to standard</button>' : ''}</div>
<div class="two"><button class="go" data-do="keepplan:0"${f.items.length && f.dirty ? '' : ' disabled'}>Save</button><button class="go p" data-do="keepplan:1"${f.items.length ? '' : ' disabled'}>${f.dirty ? 'Save and start' : 'Start today'}</button></div></div>`;
    return `${bar('Cancel', f.id ? 'Workout' : 'New workout')}<div class="push"></div><div class="sheet">
${lab('Name')}<input type="text" id="name" aria-label="Workout name" placeholder="${autoName(f.items)}" value="${esc(f.name)}" maxlength="30">
${lab('Exercises', f.items.length ? 'Tap one to change it' : '')}${f.items.length ? `<div class="items planned">${f.items.map((x, i) => row('item:' + i, x.sets + '×', esc(s.ex[x.ex][0]), detail(x))).join('')}</div>` : '<p>Add the exercises you want, then set the sets, reps and weight for each.</p>'}
<div class="links"><button class="link" data-do="pick">Add exercise</button>${f.id ? '<button class="link" data-do="askplan">Delete workout</button>' : ''}</div>
<div class="two"><button class="go" data-do="keepplan:0"${f.items.length ? '' : ' disabled'}>Save</button><button class="go p" data-do="keepplan:1"${f.items.length ? '' : ' disabled'}>${f.id && !f.dirty ? 'Start' : 'Save and start'}</button></div></div>`;
  },
  target(f) {
    return `${bar('Cancel', esc(s.ex[f.ex][0]))}${weight(f)}
<div class="sheet">${dial('sets', 'Sets', '&nbsp;', f.sets, f.sets < 2)}${dials(f, lastTime(f.ex, -1))}
<div class="two" style="margin-top:16px">${f.i == null ? '<button class="go" data-do="pop">Cancel</button>' : '<button class="go" data-do="cut">Remove</button>'}<button class="go p" data-do="apply">${f.i == null ? 'Add to workout' : 'Save'}</button></div></div>`;
  },
  climb(f) {
    const p = f.mode === 'project', more = f.mode ? `${f.sent ? '' : `<button class="link" data-do="archive"${adding ? ' disabled' : ''}>${f.off ? 'Back to projects' : 'Archive'}</button>`}<button class="link" data-do="askclimb">Delete climb</button>` : '';
    return `${bar('Cancel', p ? 'Project' : f.mode ? 'Edit climb' : f.on ? 'Climb on ' + say(-until(f.on), { day: 'numeric', month: 'short' }) : 'New climb')}
<div class="hero over">${p ? '<i></i>' : step('g', -1, 'Lower grade', !f.g)}<div class="num" aria-live="polite">${G(f.g).replace('+', '<small>+</small>')}</div>${p ? '<i></i>' : step('g', 1, 'Higher grade', f.g === 17)}
<div class="ticks" aria-hidden="true">${grades().map((g, i, all) => `<i class="${g <= f.g ? 'on' : ''}"${p ? '' : ` data-do="grade:${g}"`} style="--h:${((10 + 18 * i / (all.length - 1)) * (G(g).endsWith('+') ? .55 : 1)).toFixed(1)}px"></i>`).join('')}</div></div>
<div class="sheet tight"><div class="named"><input type="text" id="name" aria-label="Climb name" placeholder="Name this climb" autocomplete="off" maxlength="40" value="${esc(f.name || '')}">${f.note == null ? '<button class="link" data-do="note" aria-label="Add photo or note">Photo or note</button>' : ''}</div>
${f.note == null ? '' : `<div class="noted"><textarea id="note" aria-label="Note" placeholder="Beta, what to try next" maxlength="2000">${esc(f.note)}</textarea><button data-do="photo" aria-label="${f.photo ? 'Change' : 'Add'} photo"${facing(f.photo)}>${photoUrl.has(f.photo) ? '' : CAMERA}</button></div>`}<div class="tries"><div><h2>${p ? 'Attempts today' : f.n0 || f.on && !f.mode ? 'Attempts that day' : 'Attempts'}</h2><div class="sub">${p ? f.n0 + ' before' : f.n0 ? f.n0 + ' on other days' : f.n === 1 ? 'Flash if sent now' : '&nbsp;'}</div></div>${step('n', -1, 'Fewer attempts', f.n < 2)}<div class="n" aria-live="polite">${f.n}</div>${step('n', 1, 'More attempts')}</div>
<div class="pickrow"><div><h2>Wall</h2><div class="sub">${f.wall ? '' : 'Pick one'}</div></div>${WALL.map(w => act('wall', w, f.wall === w)).join('')}</div>
${lab('Holds')}<div class="pickrow">${HOLDS.map(t => act('tag', t, f.tags.includes(t))).join('')}</div>
${lab('Movement')}<div class="pickrow">${MOVES.map(t => act('tag', t, f.tags.includes(t))).join('')}</div>
${more && `<div class="links">${more}</div>`}
${f.early ? `<button class="go p full" style="margin-top:8px" data-do="save:${f.sent}"${adding ? ' disabled' : ''}>Save</button>` : `<div class="two"><button class="go" data-do="save:0"${f.wall && !adding ? '' : ' disabled'}>${f.off ? 'Save' : 'Project'}</button><button class="go p" data-do="save:1"${f.wall && !adding ? '' : ' disabled'}>Sent</button></div>`}</div>`;
  },
  pick(f) {
    const zones = analyse(s.climbs, s.sets).zones;
    return `${bar('Cancel', 'Add exercise')}<div class="push"></div><div class="sheet">
${f.name == null ? ZONES.map((z, i) => lab(z, zones[i].last == null ? 'Never' : ago(zones[i].last)) + `<div class="choice">${Object.entries(s.ex).map(([id, e]) => e[1] === i ? `<button data-do="ex:${id}">${esc(e[0])}</button>` : '').join('')}</div>`).join('') + '<button class="link" data-do="custom">New exercise</button>'
        : `${lab('Name')}<input type="text" id="name" aria-label="Exercise name" placeholder="Campus board" value="${esc(f.name)}" maxlength="30">
${lab('Zone')}<div class="pickrow three">${ZONES.map((z, i) => act('zone', i, f.zone === i, z)).join('')}</div>
${lab('Measured in')}<div class="pickrow">${['Reps', 'Seconds'].map((z, i) => act('unit', i, f.unit === i, z)).join('')}</div>
<div class="two"><button class="go" data-do="uncustom">Back to list</button><button class="go p" data-do="addex"${f.name.trim() && f.zone != null ? '' : ' disabled'}>Add</button></div>`}</div>`;
  },
  ex(f) {
    const e = s.ex[f.ex], a = s.sets.filter(x => x.ex === f.ex && x.day === f.day), t = !f.day && s.today.find(x => x.ex === f.ex);
    return `${bar(f.day ? 'Back' : 'Done', esc(e[0]))}${weight(f)}
<div class="sheet">${dials(f, lastTime(f.ex, f.day))}
${lab(f.day ? 'Sets on ' + short(f.day) : 'Sets today', t ? a.length + ' of ' + t.sets : a.length || '')}${a.length ? `<div class="items sets" role="region" tabindex="0" aria-label="Sets">${a.map((x, i) => `<div><span class="sub">${i + 1}</span><span>${amount(x)}${x.mm ? ', ' + x.mm + ' mm' : ''}</span><span>${load(x.ex, x.kg)}</span><button data-do="unset:${x.id}" aria-label="Remove set ${i + 1}">${CLOSE}</button></div>`).join('')}</div>` : t ? '<button class="link" style="margin:0" data-do="drop">Remove from today</button>' : '<p class="empty" style="padding:0">Set the weight and reps, then add your first set.</p>'}
${Object.hasOwn(EXERCISES, f.ex) ? '' : '<button class="link" style="margin:0" data-do="own">Rename exercise</button>'}
<div class="two"><button class="go" data-do="pop">Done</button><button class="go p" data-do="addset">Add set</button></div></div>`;
  },
  own(f) {
    const used = inUse(f.id);
    return `${bar('Cancel', 'Your exercise')}<div class="push"></div><div class="sheet">
${lab('Name')}<input type="text" id="name" aria-label="Exercise name" value="${esc(f.name)}" maxlength="30">
${lab('Zone')}<div class="pickrow three">${ZONES.map((z, i) => act('zone', i, f.zone === i, z)).join('')}</div>
${used ? '<p style="margin-top:12px">It is in your journal or in a workout, so it cannot be deleted.</p>' : '<button class="link" data-do="delown">Delete exercise</button>'}<button class="go p full" data-do="saveown"${ready(f) ? '' : ' disabled'}>Save</button></div>`;
  },
  find(f) {
    return `${bar('Back', 'Find a climb')}<div class="page" style="padding-bottom:12px"><div class="panel sent"><input type="text" id="q" aria-label="Find a climb" placeholder="Name, grade, wall, hold or note" autocomplete="off" maxlength="60" value="${esc(f.q)}"><div id="found">${found(f.q)}</div></div></div>`;
  },
  profile(f) {
    return `${bar('Cancel', 'Edit profile')}<div class="push"></div><div class="sheet">
<button class="who pic" data-do="photo">${face(f.photo)}<span>${f.photo ? 'Change picture' : 'Add a picture'}</span></button>
${lab('Name')}<input type="text" id="name" autocomplete="given-name" aria-label="Name" maxlength="20" value="${esc(f.name)}">
<div class="body">${Object.entries(BODY).map(([k, [l, u]]) => `<label><span><b>${l}</b> ${u}</span><input type="text" id="${k}" inputmode="decimal" autocomplete="off" maxlength="5" value="${esc(f[k])}"></label>`).join('')}</div>
${lab('Grades')}<div class="pickrow">${['V scale', 'Font'].map((l, i) => act('scale', i, f.font === i, l)).join('')}</div>
<p id="wrong" role="status" style="margin-top:8px">${wrong(f) || PRIVATE()}</p><button class="go p full" data-do="saveprofile"${wrong(f) || adding ? ' disabled' : ''}>Save</button></div>`;
  },
  day(f) {
    const c = visits(f.day), w = workout(f.day), e = dates(localDate(date(f.day)));
    return `${bar('Back', short(f.day))}<div class="page" style="padding-bottom:12px"><div class="gap" style="height:21cqh"></div>
${e.length ? `<div class="panel"><h2>${e.length > 1 ? 'Events' : 'Event'}</h2><div class="items">${e.map(eventRow).join('')}</div></div>` : ''}${c.length ? panel('Climbs', count(c.length, 'climb'), list('Climbs', hardest(c).map(climbRow)), 'sent') : ''}${w.length ? panel(esc(dayName(f.day)), count(w.length, 'exercise'), list('Training', w.map(exRow)), 'sent') : ''}
${f.day < 0 ? '' : `<div class="panel">${c.length || w.length ? '' : '<h2>Nothing logged</h2><p class="sub" style="margin:4px 0 12px">Add what you climbed or trained that day.</p>'}<div class="two" style="margin:0"><button class="go" data-do="pick">Add exercise</button><button class="go p" data-do="new:${localDate(date(f.day))}">Add climb</button></div></div>`}</div>`;
  },
  backup() {
    const age = backupAge();
    return `${bar('Back', 'Backup')}<div class="hero over" style="grid-template-columns:1fr"><div class="num">${cloud.me ? cloud.waiting : age ?? '–'}</div><p class="wide">${cloud.me ? `change${cloud.waiting === 1 ? '' : 's'} waiting for signal` : age == null ? 'No backup yet' : (age === 1 ? 'day' : 'days') + ' since your last backup'}</p></div>
<div class="sheet">${cloud.me ? '<h2>Your journal is saved online</h2><p style="margin-top:4px">It also stays on this phone, so you can log without signal. Climb photos are only on this phone: Export makes a file with everything, photos too.</p>' : '<h2>Your journal lives only on this phone</h2><p style="margin-top:4px">Export makes one file with everything, pictures too. Keep it in Drive or iCloud, so a lost phone does not take your journal with it.</p>'}${apple ? '<p style="margin-top:8px">In Safari it is not safe for long: Safari can delete a page’s data when you do not open it for 7 days. Export, install the app, then import there.</p>' : ''}
<div class="items across"><div><span>${count(s.climbs.length, 'climb')}</span><span class="sub">In your journal</span></div><div><span>${count(workouts(), 'workout')}</span><span class="sub">In your journal</span></div></div>
${installed ? '' : '<button class="link" data-do="install">Put the app on your home screen</button>'}
<div class="two"${installed ? ' style="margin-top:16px"' : ''}><button class="go" data-do="choosefile">Import</button><button class="go p" data-do="export">Export</button></div></div>`;
  },
  group(f) {
    return `${bar('Cancel', f.join ? 'Join a group' : 'Start a group')}<div class="push"></div><div class="sheet">
${s.prof.name ? '' : `${lab('Your name')}<input type="text" id="name" autocomplete="given-name" aria-label="Your name" placeholder="What your friends call you" maxlength="20" value="${esc(f.name)}">`}
${f.join ? `${lab('Code from a friend')}<input type="text" id="invite" autocapitalize="characters" autocomplete="off" spellcheck="false" aria-label="Code from a friend" placeholder="KT7 4QM" maxlength="9" value="${esc(f.invite)}">` : ''}
${f.join ? '' : '<p style="margin:4px 0 8px">This app has room for one group. If it already exists, ask someone in it for the code.</p>'}<p>Your group sees your name, picture, climbs and training. Notes and measurements are saved online too: your group never sees them, but the person who runs the app could. Climb photos stay on this phone.</p><button class="go p full" data-do="enter"${ready(f) ? '' : ' disabled'}>${busy ? 'One moment' : f.join ? 'Join group' : 'Start group'}</button></div>`;
  },
  bring(f) {
    return `${bar('Cancel', 'Your account')}<div class="push"></div><div class="sheet">
${lab('Recovery code')}<input type="text" id="code" autocapitalize="characters" autocomplete="off" spellcheck="false" aria-label="Recovery code" placeholder="ACDE FGHJ KMNP QRTU" maxlength="24" value="${esc(f.code)}">
<p>It is in Friends, Sharing on your old phone. Your journal and your group move here, and the old phone is signed out. Climb photos do not move.</p><button class="go p full" data-do="recover"${ready(f) ? '' : ' disabled'}>${busy ? 'One moment' : 'Bring my account here'}</button></div>`;
  },
  recovery() {
    return `${bar('Done', 'Recovery code')}<div class="hero over" style="grid-template-columns:1fr"><div class="num code long">${cloud.spaced(cloud.restore, 4).replace(/^(.{9}) /, '$1<br>')}</div></div>
<div class="sheet"><h2>Keep this code somewhere safe</h2><p style="margin-top:4px">If you lose this phone, the code brings your journal and group to the next one. There is no other way back in. Whoever has it can open your account, so keep it to yourself.</p>${cloud.next ? '<p style="margin-top:8px" role="status">A new code is on its way. It shows here when you have signal.</p>' : ''}<button class="link" data-do="askrestore">Make a new recovery code</button>
<div class="two"><button class="go" data-do="copy">Copy code</button><button class="go p" data-do="pop">I saved it</button></div></div>`;
  },
  invite() {
    const until = cloud.me.until, old = until < Date.now();
    return `${bar('Back', 'Invite friends')}<div class="hero over" style="grid-template-columns:1fr"><div class="num code"${old ? ' style="opacity:.5"' : ''}>${cloud.spaced(cloud.me.code, 3)}</div><p class="wide">${old ? 'This code no longer works' : 'Your group code'}</p></div>
<div class="sheet"><h2>Send this to a friend</h2><ol class="steps"><li>They open the link and put the app on their home screen.</li><li>They open Friends and tap I have a code.</li><li>They type your group code.</li></ol>
<p style="margin-top:16px">${old ? 'A code works for 7 days. Make a new one to invite someone.' : `The code works until ${new Date(until).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}. Anyone who has it can join.`}</p>${old ? '' : '<button class="link" data-do="newcode">Make a new code</button>'}<button class="go p full" style="margin-top:${old ? 16 : 0}px" data-do="${old ? 'newcode' : 'sendinvite'}"${busy ? ' disabled' : ''}>${old ? 'Make a new code' : 'Share invite'}</button></div>`;
  },
  sharing() {
    const me = cloud.me, all = friends();
    return `${bar('Back', me.group ? 'Sharing' : 'Account')}<div class="push"></div><div class="sheet">
${lab('Friends see')}<div class="pickrow">${[['climbs', 'Climbs'], ['training', 'Training']].map(([k, l]) => act('share', k, me[k], l)).join('')}</div><p style="margin-top:8px">${me.climbs || me.training ? 'Your group never sees notes, climb photos or body measurements.' : 'Your friends see only your name and picture.'}</p>
${me.group ? `${lab('Your group', count(all.length + 1, 'member'))}${all.length ? `<div class="items sets people" role="region" tabindex="0" aria-label="Your group">${all.map(f => `<div><span>${esc(f.name)}</span>${me.owner ? `<button data-do="askkick:${f.id}" aria-label="Remove ${esc(f.name)} from the group">${CLOSE}</button>` : ''}</div>`).join('')}</div>` : ''}<button class="link" style="margin-top:0" data-do="askleave">Leave group</button>` : ''}
${lab('Account')}<div class="two" style="margin:0"><button class="go" data-do="askaccount">Delete account</button><button class="go" data-do="recovery">Recovery code</button></div></div>`;
  },
  friend(f) {
    const p = pal(f.id), name = esc(p.name), tr = s.half, seen = tr ? p.training : p.climbs;
    const a = analyse(s.climbs, s.sets)[tr ? 'zones' : 'tags'], b = analyse(p.j.climbs, p.j.sets)[tr ? 'zones' : 'tags'], theirs = tr ? pullUps(p.j.sets, s.now) : months(p.j.climbs, s.now), mine = tr ? pullUps(s.sets, s.now) : months(s.climbs, s.now), show = tr ? plus : grade;
    const [theirTop, myTop] = [p.j, s].map(j => show(tr ? pullUp(j.sets) : highest(j.climbs)));
    return `<div class="bar over"><button data-do="pop">Back</button></div><div class="page" style="padding-bottom:12px"><div class="head over" style="padding-top:0"><div><h1>${name}</h1><p class="sub">${shown(p)}</p></div>
<div class="toggle">${['Climbing', 'Training'].map((l, i) => `<button data-do="half:${i}" aria-pressed="${tr === i}">${l}</button>`).join('')}</div></div>
${seen ? `<div class="marks up vs over"><div><p class="sub">${tr ? 'Pull-ups, best set in kg' : 'Highest sent'}</p><div class="num${theirTop.length > 3 ? ' long' : ''}">${theirTop}</div></div><div><p class="sub">You</p><div class="k">${myTop}</div></div></div>
${panel(tr ? 'Sets by zone' : 'Climbs by style', `<span class="key"><i></i><span class="cut">${name}</span><i class="you"></i>You</span>`, web(a.map((x, i) => ({ name: x.name, n: x.count, f: b[i].count })), (tr ? 'Sets by zone' : 'Climbs by style') + ', last 8 weeks', name), 'radar')}
<div class="panel chart slim"><h2>${tr ? pullTrend(theirs) : trend(theirs)}</h2>${duo(name, theirs, mine, show, tr ? v => Math.max(0, v ?? 0) : v => v == null ? 0 : v + 1, tr ? 'Best pull-up set each month' : 'Highest grade sent each month')}</div>` : `<div class="push"></div><div class="panel"><h2>${name} keeps this private</h2><p class="empty" style="padding:4px 0 0">You see only what your friends choose to share.</p></div>`}</div>`;
  },
  event(f) {
    const e = cloud.events.find(x => x.id === f.id), d = until(e.day), yes = going(e), mine = e.by === cloud.me.id, names = [...(yes ? ['You'] : []), ...e.going.map(id => pal(id)?.name).filter(Boolean)];
    return `${bar('Back', 'Event')}<div class="push"></div><div class="sheet"><h2 class="title">${esc(e.title)}</h2><p style="margin-top:4px">${say(-d, { weekday: 'long', day: 'numeric', month: 'long' })}${d === 0 ? ', today' : d === 1 ? ', tomorrow' : d > 1 ? `, in ${d} days` : ''}${mine ? '' : `. Added by ${esc(pal(e.by)?.name || 'someone who left')}`}</p>
${e.note ? `<p class="said">${esc(e.note)}</p>` : ''}${lab('Going', names.length || '')}<p>${esc(names.join(', ')) || 'Nobody yet.'}</p>
${mine || cloud.me.owner ? `<div class="links">${mine && d >= 0 ? `<button class="link" data-do="newevent:${e.id}">Edit event</button>` : ''}<button class="link" data-do="askevent">Delete event</button></div>` : ''}<button class="go full${yes ? ' p' : ''} yes" data-do="going:${e.id}" aria-pressed="${yes}"${busy ? ' disabled' : ''}>${yes ? CHECK : ''}I’m going</button></div>`;
  },
  newevent(f) {
    return `${bar('Cancel', f.id ? 'Edit event' : 'New event')}<div class="push"></div><div class="sheet">
${lab('Title')}<input type="text" id="name" aria-label="Title" placeholder="Gym day, trip, competition" autocomplete="off" maxlength="60" value="${esc(f.name)}">
${lab('Date')}<input type="date" id="date" aria-label="Date" min="${s.now}" max="${+s.now.slice(0, 4) + 2}-12-31" value="${esc(f.date)}">
${lab('Description', 'Optional')}<textarea id="note" class="tall" aria-label="Description" placeholder="Where, what time, what to bring" maxlength="1000">${esc(f.note)}</textarea>
<p style="margin-top:8px">Everyone in your group sees it and can say they are going.</p><button class="go p full" data-do="saveevent"${ready(f) ? '' : ' disabled'}>${busy ? 'One moment' : f.id ? 'Save' : 'Add event'}</button></div>`;
  },
  install(f) {
    const share = svg('<path d="M12 15V3M8 6.5 12 3l4 3.5M8 10H6v11h12V10h-2"/>'), dots = svg('<path d="M12 5h.01M12 12h.01M12 19h.01" stroke-width="3.5"/>'), add = svg('<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8.5v7M8.5 12h7"/>');
    const list = a => `<ol class="steps">${a.map(([x, icon = '']) => `<li><span>${x}</span>${icon}</li>`).join('')}</ol>`, copy = '<button class="go" data-do="copylink">Copy link</button>', prompt = f.os && installPrompt;
    const [title, text, body] = f.done ? ['Installed', 'Close this page and open Climbing from your home screen. The icon can take a few seconds to show up.', '']
      : f.os ? boxed ? ['Open this page in Chrome', 'It cannot be installed from inside another app.', list([['Tap Copy link.'], ['Open Chrome and paste the link.'], ['Tap Install there.']]) + '<button class="go p full" data-do="copylink">Copy link</button>']
        : ['Install the app', 'It opens full screen from its own icon and works offline.', f.how && !prompt ? list([['Open the browser menu.', dots], ['Tap Install app or Add to Home screen.', add], ['Open Climbing from its new icon.']]) : '<button class="go p full" data-do="getapp">Install</button>']
      : boxed || f.help ? ['Open this page in Safari', boxed ? 'On an iPhone the app installs only from Safari.' : 'Add to Home Screen is missing in private tabs and in pages opened inside another app.', (boxed ? '<p style="margin-top:12px">Tap Open in Safari. If nothing happens, copy the link and paste it in Safari.</p>' : list([['Tap Open in Safari. If nothing happens, copy the link and paste it in Safari.'], ['Still missing? Scroll to the end of the Share list, tap Edit Actions and add it.']])) + `<div class="two" style="margin-top:16px">${copy}<button class="go p" data-do="safari">Open in Safari</button></div>`]
      : ['Add it to your home screen', 'iPhones install web apps from Safari’s own Share menu.', `<p style="margin:12px 0">${s.climbs.length + s.sets.length ? 'The installed app starts empty. Export your journal first, in Profile, Backup, then import it there.' : 'Do it before you log anything: the installed app starts empty, and Safari can delete a page’s data when you do not open it for 7 days.'}</p>` + list([['Tap <b>Share</b> in Safari’s bar. If you don’t see it, tap the three dots first.', share], ['Scroll down and tap <b>Add to Home Screen</b>.', add], ['Tap <b>Add</b>, then open Climbing from its new icon.']]) + '<button class="link full" style="margin-top:8px" data-do="nohome">I can’t find Add to Home Screen</button>'];
    return `<div class="page" style="padding-bottom:12px">${head('Climbing journal', 'Log climbs between attempts, even offline.')}<div class="push"></div>
<div class="panel" aria-live="polite"><h2>${title}</h2><p class="sub" style="font-size:15px;margin:4px 0 ${f.done ? 0 : 12}px">${text}</p>${f.done ? '' : `<div class="pickrow">${['iPhone', 'Android'].map((l, i) => act('os', i, f.os === i, l)).join('')}</div>`}
${body}<button class="link full" style="margin-top:${f.os || f.help || boxed ? 8 : 0}px" data-do="pop">${f.done ? 'Continue in the browser' : 'Continue without installing'}</button></div></div>`;
  }
};

const inUse = id => [...s.sets, ...s.today, ...s.plans.flatMap(p => p.items)].some(x => x.ex === id);
const found = q => { const a = find(s.climbs, q); return `<p class="sub" role="status">${count(a.length, 'climb')}${a.length > 60 ? ', the newest 60 are below' : ''}</p>${list('Climbs found', a.slice(0, 60).map(c => row(`edit:${c.id}@${c.log.at(-1).date}`, G(c.g), called(c), say(c.day, { day: 'numeric', month: 'short', year: 'numeric' }) + ', ' + (!c.sent ? c.off ? 'archived' : 'project' : c.n === 1 ? 'flash' : tries(c.n)))), s.climbs.length ? 'No climb has all of these words. Try fewer.' : 'Your climbs show up here once you log them.')}`; };

/* what has to be typed before the sheet can go on */
const ready = f => !busy && (f.t === 'own' ? f.name.trim() : f.t === 'newevent' ? f.name.trim() && /^\d{4}-\d\d-\d\d$/.test(f.date) && f.date >= s.now : f.t === 'bring' ? cloud.plain(f.code).length === 16 : (s.prof.name || f.name.trim()) && (!f.join || cloud.plain(f.invite).length === 6));

/* The photo stays outside .ui, so a redraw never reloads it and the climb can animate. */
const height = g => .66 - .24 * (Math.min(17, g) / 17) ** .7;
function draw(up) {
  useFont(s.font);
  while (top()?.t === 'day' && top().day < 0 && !dates(localDate(date(top().day))).length) s.over.pop();
  const gone = { friend: f => !cloud.me?.group || !pal(f.id), invite: () => !cloud.me?.group, sharing: () => !cloud.me, recovery: () => !cloud.me, event: f => !cloud.events.some(e => e.id === f.id), newevent: () => !cloud.me?.group };
  while (gone[top()?.t]?.(top())) s.over.pop(); // a friend who left, or an account that moved
  const key = ui.contains(document.activeElement) && document.activeElement.dataset.do, y = [...ui.querySelectorAll('.list,.sheet')].map(e => e.scrollTop), f = top(), zoom = f && !['day', 'install', 'friend', 'kits', 'boards', 'find'].includes(f.t);
  phone.classList.toggle('climb', !!zoom);
  if (zoom) scene.style.setProperty('--y', height(f.t === 'climb' ? f.g : f.t === 'ex' ? 2 + 2 * s.sets.filter(x => x.ex === f.ex && x.day === f.day).length : f.t === 'target' ? 2 + 2 * f.sets : f.t === 'plan' ? 2 + 2 * f.items.length : 6));
  ui.innerHTML = `<div class="ui"${s.ask ? ' inert' : ''}>${f ? OVER[f.t](f) : `<div class="page">${VIEW[s.view]()}</div><nav class="tabs">${Object.keys(ICON).map(k => `<button data-do="tab:${k}"${k === s.view ? ' aria-current="page"' : ''}>${svg(ICON[k])}${k}</button>`).join('')}</nav>`}
${s.toast ? `<div class="toast" role="status"${f ? ` style="${f.t === 'find' ? 'bottom:12px' : 'bottom:auto;top:56px'}"` : ''}><span>${esc(s.toast.text)}</span>${s.toast.back ? '<button data-do="undo">Undo</button>' : ''}</div>` : ''}</div>
${s.ask ? `<div class="ask" role="alertdialog" aria-modal="true" aria-labelledby="ask"><div><h2 id="ask">${s.ask.title}</h2><p class="sub">${s.ask.text}</p><div class="two"><button class="go" data-do="no">${s.ask.no}</button><button class="go p" data-do="yes">${s.ask.yes}</button></div></div></div>` : ''}`;
  if (!up) ui.querySelectorAll('.list,.sheet').forEach((e, i) => { e.scrollTop = y[i] || 0; });
  if (s.ask) ui.querySelector('[data-do=no]').focus();
  else if (key) [...ui.querySelectorAll('[data-do]')].find(b => b.dataset.do === key)?.focus({ preventScroll: true });
}
const typing = () => ui.querySelector('input:focus,textarea:focus');
const keep = () => JSON.stringify({ ...s, toast: null, ask: null });
const toast = (text, back) => { s.toast = { text, back }; clearTimeout(timer); timer = setTimeout(() => { s.toast = null; if (!typing()) draw(); }, 6000); };
const sig = f => [f.g, f.n, f.wall, f.tags, f.note, f.photo, f.name || ''].join('|');
const open = o => { if (o.t === 'climb') o.was = sig(o); s.over.push(o); return 1; };
const near = (ex, day) => { const a = s.sets.filter(x => x.ex === ex && x.day >= day), d = Math.min(...a.map(x => x.day)), l = a.filter(x => x.day === d).pop(); return l || { kg: 0, reps: s.ex[ex][2] ? 10 : 5, mm: s.ex[ex][4] ? 20 : 0 }; };

/* Writes whatever the last action changed. An Undo on screen goes away once something newer is saved, or it would take that back too. */
function commit(before) {
  redate();
  const records = toRecords(s), now = JSON.stringify(records);
  if (now === shot) return;
  shot = now;
  if (before && s.toast === before) s.toast = null;
  store.save(records).then(() => { cloud.sync(); return navigator.storage?.persist?.(); }).catch(() => { shot = null; toast('Not saved. Free some space on this phone, then try again.'); if (!typing()) draw(); });
}

/* pictures are made smaller before they are kept; this also drops the place they were taken */
async function shrink(file, max) {
  const img = await createImageBitmap(file), k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas');
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(Error('No picture')), 'image/jpeg', .82));
}
const asText = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(r.error); r.readAsDataURL(blob); });
const asBlob = url => { const [, type, data] = url.match(/^data:([^;]+);base64,(.*)$/), b = atob(data); return new Blob([Uint8Array.from(b, c => c.charCodeAt(0))], { type }); };
let blobs = new Map();
const addPhoto = (id, blob) => { blobs.set(id, blob); photoUrl.set(id, URL.createObjectURL(blob)); };
const usedPhotos = () => new Set([s.prof.photo, ...s.climbs.map(c => c.photo)].filter(Boolean));

async function makeBackup() {
  const photos = {};
  for (const id of usedPhotos()) if (blobs.has(id)) photos[id] = await asText(blobs.get(id));
  const records = toRecords(s).map(r => 'photo' in r && !photos[r.photo] ? { ...r, photo: null } : r);
  const text = JSON.stringify({ format: FORMAT, version: VERSION, made: new Date().toISOString(), records, photos });
  // phones share a .txt more often than a .json; the content is the same
  const files = [['json', 'application/json'], ['txt', 'text/plain']].map(([x, type]) => new File([text], `climbing-journal-${s.now}.${x}`, { type }));
  return { file: files[0], share: files.find(f => navigator.canShare?.({ files: [f] })) };
}
async function sendBackup() {
  const { file, share } = await backupFile;
  if (share) try { await navigator.share({ files: [share] }); return true; } catch (e) { if (e.name === 'AbortError') return false; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  return true;
}

/* what the group sees of this person; the picture goes up small */
const person = () => ({ key: s.prof.name + '|' + s.prof.photo, name: s.prof.name, face: async () => { const b = blobs.get(s.prof.photo); return b ? asText(await shrink(b, 192)) : null; } });
/* something that needs the server: one at a time, and what went wrong is said on screen */
function online(work, then) {
  if (busy) return;
  busy = 1; let up;
  work().then(v => { up = then(v); }).catch(e => toast(e.message)).finally(() => { busy = 0; commit(); draw(up); sync(); });
}
/* news from the server redraws only the screens that show it */
const changed = () => { if (!typing() && (top() ? ['friend', 'sharing', 'invite', 'recovery', 'backup', 'event', 'day'].includes(top().t) : ['Friends', 'Profile'].includes(s.view))) { draw(); sync(); } };

const ACT = {
  month(v) { s.month = (s.month || 0) + +v; }, // below 0 are the months to come, for events
  tab(v) { s.view = v; s.month = 0; if (v === 'Friends') cloud.sync(); return 1; },
  group(v) { return open({ t: 'group', join: v === 'join', name: '', invite: '' }); }, bring() { return open({ t: 'bring', code: '' }); },
  enter() {
    const f = top(), name = s.prof.name || f.name.trim();
    online(() => cloud.join(f.join ? f.invite : '', name), () => { s.prof.name = name; s.view = 'Friends'; s.over = f.join ? [{ t: 'recovery' }] : [{ t: 'invite' }, { t: 'recovery' }]; toast(f.join ? 'You joined the group' : 'Group started'); cloud.sync(); return 1; });
  },
  /* the account's journal comes in; what only this phone has is kept, unless it was deleted on the other one */
  recover() {
    const f = top();
    online(() => cloud.recover(f.code), d => {
      const theirs = goodRecords(d.records), known = new Set([...theirs.map(r => r.id), ...d.gone]), all = [...theirs, ...toRecords(s).filter(r => !known.has(r.id))], next = fromRecords(all), pic = next.prof.photo, add = new Map();
      if (d.face && pic && !blobs.has(pic)) { add.set(pic, asBlob(d.face)); addPhoto(pic, add.get(pic)); }
      Object.assign(s, next, { over: [], view: 'Friends' }); redate();
      const records = toRecords(s); shot = JSON.stringify(records);
      store.save(records, add).then(() => cloud.sync(), () => { shot = null; toast('Not saved. Free some space on this phone, then try again.'); draw(); });
      toast('Your journal is here'); return 1;
    });
  },
  friend(v) { return open({ t: 'friend', id: v }); }, half(v) { s.half = +v; return 1; }, invite() { return open({ t: 'invite' }); }, sharing() { return open({ t: 'sharing' }); }, recovery() { return open({ t: 'recovery' }); },
  copy() { navigator.clipboard.writeText(cloud.spaced(cloud.restore, 4)).then(() => toast('Code copied'), () => toast('Not copied. Write it down instead.')).then(() => draw()); },
  askrestore() { s.ask = { title: 'Make a new recovery code?', text: 'The one you saved before stops working.', no: 'Keep it', yes: 'Make a new one', then: 'newrestore' }; },
  newrestore() { online(cloud.newRestore, () => toast('This is your new code. Save it now.')); },
  sendinvite() {
    const url = location.origin + location.pathname, text = `Join my climbing group. Open the link, put the app on your home screen, then go to Friends, I have a code: ${cloud.spaced(cloud.me.code, 3)}`;
    (navigator.share ? navigator.share({ text, url }) : navigator.clipboard.writeText(text + ' ' + url).then(() => toast('Invite copied'))).catch(e => { if (e.name !== 'AbortError') toast('Not shared. Send the link and the code yourself.'); }).then(() => draw());
  },
  event(v) { return open({ t: 'event', id: v }); },
  newevent(v) { const e = cloud.events.find(x => x.id === v); return open({ t: 'newevent', id: v || null, make: v || uid(), name: e?.title || '', date: e?.day || '', note: e?.note || '' }); },
  saveevent() { const f = top(); online(() => cloud.saveEvent({ ...f, id: f.make }), () => { s.over = s.over.filter(x => x !== f); toast(f.id ? 'Event changed' : 'Event added. It is on your calendar in Profile.'); return 1; }); },
  going(v) { const yes = !going(cloud.events.find(e => e.id === v)); online(() => cloud.goEvent(v, yes), () => toast(yes ? 'You’re going. It is on your calendar in Profile.' : 'You’re not going any more')); },
  askevent() { s.who = top().id; s.ask = { title: 'Delete this event?', text: 'It disappears for everyone in your group.', no: 'Keep it', yes: 'Delete', then: 'delevent' }; },
  delevent() { online(() => cloud.dropEvent(s.who), () => { toast('Event deleted'); return 1; }); },
  newcode() { online(cloud.newCode, () => toast('The old code no longer works')); },
  share(v) { const m = cloud.me, x = { climbs: m.climbs, training: m.training, [v]: !m[v] }; online(() => cloud.share(x.climbs, x.training), () => { }); },
  askkick(v) { s.who = v; s.ask = { title: `Remove ${esc(pal(v).name)}?`, text: 'You stop seeing each other’s climbs. They can come back with a new code.', no: 'Keep them', yes: 'Remove', then: 'kick' }; },
  kick() { const { name } = pal(s.who); online(() => cloud.remove(s.who), () => toast(name + ' removed')); },
  askleave() { s.ask = { title: 'Leave this group?', text: 'You stop seeing each other’s climbs. Your own journal stays as it is.', no: 'Stay', yes: 'Leave', then: 'leavegroup' }; },
  leavegroup() { online(cloud.leave, () => { s.over = []; toast('You left the group'); return 1; }); },
  askaccount() { s.ask = { title: 'Delete your account?', text: 'This removes your online copy and takes you out of the group, for good. The journal on this phone stays.', no: 'Keep it', yes: 'Delete', then: 'delaccount' }; },
  delaccount() { online(cloud.deleteAccount, () => { s.over = []; toast('Account deleted. Your journal stays on this phone.'); return 1; }); },
  profile() { return open({ t: 'profile', ...s.prof, font: s.font ? 1 : 0 }); }, scale(v) { const f = top(); f.font = +v; f.dirty = 1; },
  saveprofile() { const f = top(), b = JSON.parse(keep()); b.over.pop(); s.prof = { name: f.name.trim(), ...Object.fromEntries(Object.keys(BODY).map(k => [k, clean(f[k])])), photo: f.photo }; if (f.font) s.font = 1; else delete s.font; s.over.pop(); toast('Profile saved', JSON.stringify(b)); return 1; },
  leave() { s.over.pop(); return 1; },
  pop() {
    const f = top(); if (f.t === 'climb' && sig(f) !== f.was) { const b = keep(); s.over.pop(); toast(f.mode === 'edit' ? 'Changes not saved' : 'Climb not saved', b); return 1; }
    if (!f.dirty) return ACT.leave(); s.ask = { title: 'Leave without saving?', text: 'Your changes are lost.', no: 'Keep editing', yes: 'Leave', then: 'leave' };
  },
  plan(v) { const p = s.plans.find(x => x.id === v) || { id: null, name: '', last: null, items: [] }; return open({ t: 'plan', ...p, items: p.items.map(x => ({ ...x })) }); },
  boards() { return open({ t: 'boards', where: s.boards[0]?.id.split('-')[0] || 'moon' }); }, where(v) { top().where = v; },
  board(v) { const mine = s.boards.find(b => b.id === v), p = running(v) ? mine : boardPlan(v, s.climbs, mine); return open({ t: 'board', id: v, g: p.g, g0: p.g, n: p.n, n0: p.n, up: mine?.up || 0 }); },
  startboard() {
    const b = keep(), f = top(), was = running(f.id), first = s.boards[0], one = { id: f.id, up: shifted(boardPlan(f.id, s.climbs), f.g, f.g0, f.up), n: f.n, g: f.g };
    let next = was && first.id === f.id ? { ...one, last: first.last, at: first.at, ...(first.k && { k: first.k }) } : { ...one, last: s.now, at: tick(), ...(was?.did && { k: was.did }) };
    /* fewer climbs can finish it right now, even when they were done on other days */
    const x = boardState(next, true, s.climbs); if (x.done && x.done !== s.now) next = { ...one, last: s.now, at: tick(), k: x.did };
    s.boards = [next, ...s.boards.map((y, i) => { const z = !i && boardState(y, true, s.climbs); return z ? { ...y, last: z.done || y.last, k: z.did } : y; }).filter(y => y.id !== f.id)]; s.over = []; s.view = 'Today'; toast(boardPlan(f.id, s.climbs).name + (!was ? ' started' : f.g !== f.g0 || f.n !== f.n0 ? ' changed' : ' continued'), b); return 1;
  },
  stopboard() { const b = keep(), mine = s.boards.find(x => x.id === top().id); mine.last = null; delete mine.k; s.over = []; toast('Plan removed. Your climbs stay in the journal.', b); return 1; },
  kits() { return open({ t: 'kits' }); },
  kit(v) { const p = s.plans.find(x => x.base === v) || { id: null, base: v, name: KITS[v].name, last: null, items: tailor(v, s.sets, +s.prof.weight || 0) }; return open({ t: 'plan', ...p, items: p.items.map(x => ({ ...x })) }); },
  resetkit() { const b = keep(), f = s.over.pop(); s.plans = s.plans.filter(x => x.id !== f.id); toast('Back to the standard plan', b); return ACT.kit(f.base); },
  item(v) { return open({ t: 'target', ...top().items[v], i: +v }); },
  sets(v) { const f = top(); f.sets = Math.min(100, Math.max(1, f.sets + +v)); },
  apply() { const { t, i, ...x } = s.over.pop(), p = top(); i == null ? p.items.push(x) : p.items[i] = x; p.dirty = 1; return 1; },
  cut() { const { i } = s.over.pop(), p = top(); p.items.splice(i, 1); p.dirty = 1; return 1; },
  keepplan(v) {
    const b = keep(), f = top(), p = { id: f.id || uid(), at: f.at || tick(), name: f.name.trim() || autoName(f.items), last: +v ? s.now : f.last, items: f.items, ...(f.base && { base: f.base }) };
    /* an unchanged standard plan is only started, not saved, so it keeps following the journal */
    if (!f.base || f.id || f.dirty) s.plans = f.id ? s.plans.map(x => x.id === p.id ? p : x) : [p, ...s.plans];
    s.over = []; s.view = 'Training';
    if (+v) { s.today = [...p.items.map(x => ({ ...x, w: p.name })), ...s.today.filter(x => !p.items.some(y => y.ex === x.ex))]; s.todayDate = s.now; }
    toast(p.name + (+v ? ' started' : ' saved'), b); return 1;
  },
  askplan() { s.ask = { title: 'Delete this workout?', text: 'The sets you already logged stay in your journal.', no: 'Keep it', yes: 'Delete', then: 'delplan' }; },
  delplan() { const f = s.over.pop(); s.plans = s.plans.filter(x => x.id !== f.id); toast('Workout deleted'); return 1; },
  drop() { const b = keep(), f = s.over.pop(); s.today = s.today.filter(x => x.ex !== f.ex); toast('Removed from today', b); return 1; },
  new(v) { return open({ t: 'climb', ...(v && v !== s.now && { on: v }), g: s.last, n: 1, n0: 0, wall: null, tags: [], note: null, photo: null, log: [], name: '' }); },
  project(v) { const c = s.climbs.find(x => x.id === v); return open({ ...c, t: 'climb', mode: 'project', on: s.now, n0: c.n, n: 1, tags: [...c.tags] }); },
  edit(v) { const [id, on] = v.split('@'), c = s.climbs.find(x => x.id === id), n = c.log.find(l => l.date === on).n; return open({ ...c, t: 'climb', mode: 'edit', on, n, n0: c.n - n, early: on !== c.log.at(-1).date, tags: [...c.tags] }); },
  g(v) { const f = top(); f.g = f.t === 'climb' ? nextGrade(f.g, +v) : Math.min(17, Math.max(0, f.g + +v)); }, grade(v) { top().g = +v; }, n(v) { const f = top(); f.n = Math.max(1, f.n + +v); },
  wall(v) { top().wall = v; }, tag(v) { const t = top().tags, i = t.indexOf(v); i < 0 ? t.push(v) : t.splice(i, 1); }, note() { top().note = ''; },
  save(v) {
    const f = top(), b = JSON.parse(keep()), sent = +v, on = f.on || s.now; b.over.pop();
    /* a second go at a project on the same day adds to that day */
    const same = f.log.find(l => l.date === on), log = same ? f.log.map(l => l === same ? { ...l, n: f.mode === 'edit' ? f.n : l.n + f.n } : l) : [...f.log, { date: on, n: f.n }];
    const c = { id: f.id || uid(), at: f.mode === 'edit' ? f.at : stamp(on), g: f.g, sent, wall: f.wall, tags: f.tags, note: f.note?.trim() || null, photo: f.photo, log, name: f.name?.trim() || null, ...(f.off && !sent && { off: 1 }) }, n = attempts(c);
    if (f.mode === 'edit') s.climbs = s.climbs.map(x => x.id === c.id ? c : x); else { s.climbs = [c, ...s.climbs.filter(x => x.id !== c.id)]; if (!f.mode && !f.on) s.last = f.g; if (sent) navigator.vibrate?.(30); }
    s.over.pop(); toast(f.mode === 'edit' ? `${G(c.g)} updated` : !sent ? `${G(c.g)} saved to projects` : n === 1 ? `${G(c.g)} flashed` : `${G(c.g)} sent in ${n} attempts`, JSON.stringify(b)); return 1;
  },
  /* what was typed in the sheet is kept. A project's sheet starts at 1 attempt, so 1 is not counted as a try today */
  archive() {
    const f = top(), l = f.log.at(-1); f.off = f.off ? 0 : 1; if (f.mode === 'project' && f.n === 1) Object.assign(f, { mode: 'edit', on: l.date, n: l.n });
    ACT.save(0); s.toast.text = f.off ? 'Archived. It stays in your journal and progress.' : 'Back in your projects'; return 1;
  },
  askclimb() { const f = top(); s.ask = { title: `Delete this ${G(f.g)}?`, text: f.log.length > 1 ? `It disappears from all ${f.log.length} days you tried it, and from your progress.` : 'It disappears from your journal and your progress.', no: 'Keep it', yes: 'Delete', then: 'delclimb' }; },
  delclimb() { const f = s.over.pop(); s.climbs = s.climbs.filter(x => x.id !== f.id); toast(`${G(f.g)} deleted`); return 1; },
  find() { return open({ t: 'find', q: '' }); },
  own() { const id = top().ex, [name, zone] = s.ex[id]; return open({ t: 'own', id, name, zone }); },
  saveown() {
    const f = top(), name = f.name.trim(); if (Object.keys(s.ex).some(k => k !== f.id && s.ex[k][0].toLowerCase() === name.toLowerCase())) { toast('You already have an exercise with this name'); return; }
    const b = JSON.parse(keep()); b.over.pop(); s.ex[f.id] = [name, f.zone, s.ex[f.id][2], 0]; s.over.pop(); toast(name + ' saved', JSON.stringify(b)); return 1;
  },
  delown() { const f = top(), b = JSON.parse(keep()); b.over.splice(-2); s.over.splice(-2); delete s.ex[f.id]; toast(f.name + ' deleted', JSON.stringify(b)); return 1; },
  pick() { return open({ t: 'pick', plan: top()?.t === 'plan', name: null, zone: null, unit: 0 }); }, custom() { top().name = ''; return 1; }, uncustom() { top().name = null; return 1; },
  zone(v) { top().zone = +v; }, unit(v) { top().unit = +v; },
  /* a name that is already on the list opens that exercise, so its history stays in one place */
  addex() { const f = top(), name = f.name.trim(), same = Object.keys(s.ex).find(k => s.ex[k][0].toLowerCase() === name.toLowerCase()), id = same || uid(); if (!same) { const b = keep(); s.ex[id] = [name, f.zone, f.unit, 0]; toast(name + ' added to your exercises', b); } return ACT.ex(id); },
  ex(v) {
    const f = top(); if (f?.t === 'pick') s.over.pop(); const day = top()?.t === 'day' ? top().day : 0;
    if (f?.plan) { const i = top().items.findIndex(x => x.ex === v); if (i >= 0) return ACT.item(i); const l = near(v, 0); return open({ t: 'target', i: null, ex: v, sets: 3, reps: l.reps, kg: l.kg, mm: l.mm }); }
    const l = !day && !s.sets.some(x => !x.day && x.ex === v) && s.today.find(x => x.ex === v) || near(v, day); return open({ t: 'ex', ex: v, day, kg: l.kg, reps: l.reps, mm: l.mm });
  },
  kg(v) { const f = top(); f.kg += +v; if (!s.ex[f.ex][3]) f.kg = Math.max(0, f.kg); }, reps(v) { const f = top(); f.reps = Math.max(1, f.reps + +v); }, mm(v) { const f = top(); f.mm = EDGES[EDGES.indexOf(f.mm) + +v] || f.mm; },
  addset() { const f = top(), w = !f.day && s.today.find(x => x.ex === f.ex)?.w || s.sets.find(x => x.day === f.day && x.ex === f.ex)?.w; s.sets.push({ id: uid(), at: stamp(localDate(date(f.day))), date: localDate(date(f.day)), ex: f.ex, kg: f.kg, reps: f.reps, mm: f.mm, ...(w && { w }) }); },
  unset(v) { const b = keep(); s.sets = s.sets.filter(x => x.id !== v); toast('Set removed', b); },
  prog(v) { s.prog = +v; return 1; }, pex(v) { s.pex = v; },
  day(v) { const day = -until(v), e = dates(v); return e.length === 1 && day < 0 ? ACT.event(e[0].id) : open({ t: 'day', day }); },
  backup() { backupFile = makeBackup(); backupFile.catch(() => { }); return open({ t: 'backup' }); }, // made ahead: Share has to open right after the tap
  export() { sendBackup().then(ok => { if (!ok) return; s.backup = Date.now(); toast('Backup made'); commit(); draw(); }).catch(() => { toast('The backup could not be made. Try again.'); draw(); }); },
  photo() { camera.value = ''; camera.click(); }, choosefile() { picker.value = ''; picker.click(); },
  import() {
    const b = keep(), { records, photos } = incoming, add = new Map(Object.entries(photos).map(([id, url]) => [id, asBlob(url)]));
    for (const [id, blob] of add) addPhoto(id, blob);
    Object.assign(s, fromRecords(records), { over: [], backup: Date.now() }); incoming = null; redate();
    const all = toRecords(s); shot = JSON.stringify(all);
    store.save(all, add).then(() => cloud.sync(), () => boot('Not imported. Free some space on this phone, then try again.'));
    toast('Backup imported', b); return 1;
  },
  install() { return open({ t: 'install', os: +!/iPhone|iPad|Macintosh/.test(navigator.userAgent) }); }, os(v) { const f = top(); f.os = +v; f.how = f.help = 0; }, nohome() { top().help = 1; },
  safari() { location.href = 'x-safari-' + location.origin + location.pathname; }, // Apple does not document this address, so Copy link stays next to it
  getapp() {
    const f = top(), p = installPrompt; if (!p) { f.how = 1; return; }
    installPrompt = null; p.prompt(); p.userChoice.then(c => { if (c.outcome === 'accepted') f.done = 1; draw(); });
  },
  copylink() { navigator.clipboard.writeText(location.origin + location.pathname).then(() => toast('Link copied'), () => toast('Not copied. Ask for the link again and open it in your browser.')).then(() => draw()); },
  no() { s.ask = null; }, yes() { const t = s.ask.then; s.ask = null; return ACT[t](); },
  undo() { clearTimeout(timer); s = JSON.parse(s.toast.back); return 1; }
};

/* The phone's own back, by swipe or by button: closes a question, then a screen, then returns to Today, then leaves the app.
   Each level is one history entry, added on a tap, because Chrome skips entries added without one. */
let at = history.state?.n || 0, moving;
/* history.go lands a moment later: until then taps wait, or that landing would look like a back press */
const land = () => { clearTimeout(moving); moving = 0; sync(); }, jump = n => { moving = setTimeout(land, 500); history.go(n); };
const stepBack = () => { if (s.ask) ACT.no(); else if (s.over.length) ACT.pop(); else s.view = 'Today'; draw(1); };
const level = () => (s.view !== 'Today') + s.over.length + (s.ask ? 1 : 0);
const sync = () => { if (moving) return; const want = level(); while (at < want) history.pushState({ n: ++at }, ''); if (at > want) { const by = want - at; at = want; jump(by); } };

/* taps that only change what is on screen: the journal is not gone through again for them, unless the last save failed */
const LOOK = new Set('tab month where boards board kits kit plan item new project edit find own day friend half event newevent invite sharing recovery profile group bring pick custom uncustom g grade n wall tag note zone unit scale sets kg reps mm prog pex install os nohome pop no'.split(' '));
function listen() {
  addEventListener('popstate', e => { if (moving) return land(); const n = e.state?.n || 0; if (n > at) return jump(at - n); for (; at > n; at--) stepBack(); if (level() < at) sync(); });
  ui.addEventListener('click', e => {
    const b = e.target.closest('[data-do]'); if (!b) return;
    const [k, v] = b.dataset.do.split(':'), before = s.toast;
    const midnight = s.now !== localDate(); if (midnight) redate();
    const up = ACT[k](v); if (midnight || shot === null || !LOOK.has(k)) commit(before); draw(up);
    if (k === 'addset') { const l = ui.querySelector('.sets'); l.scrollTop = l.scrollHeight; }
    if (k === 'pex') ui.querySelector('.strip [aria-pressed=true]').scrollIntoView({ inline: 'center', block: 'nearest' });
    if (['note', 'custom', 'group', 'bring'].includes(k) || k === 'newevent' && !v) ui.querySelector(k === 'note' ? '#note' : '.sheet input[type=text]')?.focus();
    sync();
  });
  ui.addEventListener('input', e => {
    const f = top(), k = e.target.id;
    f[k] = e.target.value;
    if (f.t === 'plan') f.dirty = 1;
    if (f.t === 'newevent') f.dirty = 1;
    if (f.t === 'find') ui.querySelector('#found').innerHTML = found(f.q);
    if (['group', 'bring', 'newevent', 'own'].includes(f.t)) ui.querySelector('.go.p').disabled = !ready(f);
    if (f.t === 'pick') ui.querySelector('[data-do=addex]').disabled = !(f.name.trim() && f.zone != null);
    if (f.t === 'profile') { f.dirty = 1; const w = wrong(f); ui.querySelector('#wrong').textContent = w || PRIVATE(); ui.querySelector('.go').disabled = !!w || adding > 0; }
  });
  camera.addEventListener('change', async () => {
    const f = top(), file = camera.files[0]; if (!file || !['climb', 'profile'].includes(f?.t)) return;
    adding++; draw();
    try { const blob = await shrink(file, f.t === 'profile' ? 480 : 1280), id = uid(); await store.save(toRecords(s), new Map([[id, blob]])); addPhoto(id, blob); f.photo = id; if (f.t === 'profile') f.dirty = 1; }
    catch { toast('This picture could not be added. Try another one.'); }
    adding--; draw();
  });
  picker.addEventListener('change', async () => {
    const file = picker.files[0]; if (!file) return;
    try {
      incoming = readBackup(await file.text()); const r = incoming.records, n = t => r.filter(x => x.type === t);
      s.ask = { title: 'Replace your whole journal?', text: `This backup has ${count(n('climb').length, 'climb')} and ${count(new Set(n('set').map(x => x.date)).size, 'workout')}. It takes the place of everything on this phone${cloud.me ? ' and online, and your friends see the change' : ''}.`, no: 'Keep mine', yes: 'Replace', then: 'import' };
    } catch (x) { toast(x.message); }
    draw(); sync();
  });
  addEventListener('keydown', e => { if (e.key === 'Escape' && (s.ask || s.over.length)) { draw(ACT[s.ask ? 'no' : 'pop']()); sync(); } });
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); installPrompt = e; if (top()?.t === 'install') draw(); });
  addEventListener('appinstalled', () => { const f = top(); if (f?.t === 'install') { f.done = 1; draw(); } });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { if (s.now !== localDate()) { redate(); if (!typing()) draw(); } if (!busy) cloud.refresh().catch(() => { }).then(cloud.sync); } });
  addEventListener('online', () => cloud.sync());
  // shortcut: asks every 8 seconds while Friends is open, fine for one group; a live channel when there are many
  setInterval(() => { if (document.visibilityState === 'visible' && s.view === 'Friends' && !busy) cloud.sync(); }, 8000);
}

async function boot(message) {
  const { records, photos } = await store.load();
  for (const url of photoUrl.values()) URL.revokeObjectURL(url);
  photoUrl = new Map(); blobs = new Map();
  s = { ...fromRecords(records), view: 'Today', over: [], prog: 0, half: 0, pex: null, ask: null, toast: null };
  for (const [id, blob] of photos) addPhoto(id, blob);
  redate(); shot = JSON.stringify(toRecords(s));
  const used = usedPhotos(); store.dropPhotos([...photos.keys()].filter(id => !used.has(id))).catch(() => { }); // left over from climbs that were not saved
  if (message) toast(message);
  else if (!records.length && !installed && matchMedia('(pointer:coarse)').matches) ACT.install();
  draw(1);
}
cloud.start({ person, changed }).catch(() => { }).then(() => boot()).then(() => { listen(); cloud.sync(); }).catch(() => { ui.innerHTML = `<div class="page">${head('Climbing journal', '')}<div class="push"></div><div class="panel" style="margin-bottom:12px"><h2>Your journal cannot be opened</h2><p>This browser does not let the app keep data. Private windows do this. Open the app in a normal window, or from its icon.</p></div></div>`; });
navigator.serviceWorker?.register('sw.js').catch(() => { });
