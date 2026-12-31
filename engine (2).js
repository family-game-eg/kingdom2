'use strict';
/* مملكة الخيانة — choice engine. Story lives in data/*.json; this file knows no story. */
const SAVE_KEY = 'mk_run_v1', MEM_KEY = 'mk_mem_v1';
let MAN = null, EVENTS = [], SCENES = {}, ORDER = {}, CUR = null, STATE = null;
let LANG = 'ar', EVENT_COUNT = 0, USED_EVENTS = {}, PENDING_INPUT = null, BUSY = false;

const $ = (s) => document.querySelector(s);
const el = (t, c, h) => { const n = document.createElement(t); if (c) n.className = c; if (h !== undefined) n.innerHTML = h; return n; };
const esc = (s) => String(s == null ? '' : s).replace(/[&<>]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[m]));
function tx(o) { if (o == null) return ''; if (typeof o === 'string') return o; return o[LANG] || o.ar || o.en || ''; }
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];

async function getJSON(url) {
  const r = await fetch(url, { cache: 'no-store' });
  if (!r.ok) throw new Error(url + ' ' + r.status);
  return r.json();
}

async function boot() {
  try {
    MAN = await getJSON('data/manifest.json');
    EVENTS = (await getJSON('data/' + MAN.files.events)).events;
    try { setCombat(await getJSON('data/' + (MAN.files.combat || 'combat.json'))); } catch (e) { setCombat(null); }
    for (const ch of MAN.chapters) {
      if (!ch.built) continue;
      const d = await getJSON('data/' + ch.file);
      SCENES[ch.id] = d;
      d.scenes.forEach((s, i) => { ORDER[s.id] = { ch: ch.id, i, scene: s, list: d.scenes }; });
    }
  } catch (e) {
    $('#boot').innerHTML = '<p class="err">' + esc(e.message) + '</p>';
    return;
  }
  $('#boot').classList.add('gone');
  const saved = localStorage.getItem(SAVE_KEY);
  if (saved) { try { STATE = JSON.parse(saved); } catch (e) { STATE = null; } }
  if (STATE && STATE.hero_name) { render(STATE.scene); } else { startScreen(); }
}

function baseState() {
  const s = JSON.parse(JSON.stringify(MAN.start));
  s.chapter = s.chapter; s.scene = s.scene; s.vars = {}; s.lang = LANG; s.seen = {};
  s.ledger = []; s.memory = s.memory || []; s.flags = s.flags || {}; s.set = s.set || {}; s.revealTraitor = null;
  return s;
}

function startScreen() {
  const st = baseState();
  const box = $('#boot');
  box.classList.remove('gone');
  box.innerHTML = '';
  const wrap = el('div', 'start');
  wrap.appendChild(el('div', 'eyebrow', esc(tx(MAN.studio))));
  wrap.appendChild(el('h1', 'title', esc(tx(MAN.title))));
  const f = el('div', 'field');
  const lab = el('label', '', esc(tx(MAN.start.inputs[0].label)));
  const inp = el('input');
  inp.maxLength = MAN.start.inputs[0].max_length; inp.id = 'heroName';
  inp.setAttribute('autocomplete', 'off'); inp.placeholder = LANG === 'ar' ? 'اكتب اسمك' : 'Type your name';
  f.appendChild(lab); f.appendChild(inp);
  wrap.appendChild(f);
  const go = el('button', 'primary', esc(LANG === 'ar' ? 'ابدأ' : 'Begin'));
  go.onclick = () => {
    const v = (inp.value || '').trim();
    if (!v) { inp.classList.add('shake'); setTimeout(() => inp.classList.remove('shake'), 400); return; }
    st.hero_name = v.slice(0, MAN.start.inputs[0].max_length);
    STATE = st; save(); $('#boot').classList.add('gone'); render(STATE.scene);
  };
  wrap.appendChild(go);
  const row = el('div', 'langrow');
  const lb = el('button', 'ghost', LANG === 'ar' ? 'English' : 'عربي');
  lb.onclick = () => { LANG = LANG === 'ar' ? 'en' : 'ar'; setDir(); startScreen(); };
  row.appendChild(lb); wrap.appendChild(row);
  box.appendChild(wrap);
  setTimeout(() => inp.focus(), 250);
}

function setDir() {
  document.documentElement.lang = LANG;
  document.documentElement.dir = LANG === 'ar' ? 'rtl' : 'ltr';
}

function save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(STATE)); } catch (e) {} }
function memSave() {
  try {
    const old = JSON.parse(localStorage.getItem(MEM_KEY) || '{}');
    old.memory = Array.from(new Set([].concat(old.memory || [], STATE.memory || [])));
    old.hero_name = STATE.hero_name; old.lang = LANG;
    localStorage.setItem(MEM_KEY, JSON.stringify(old));
  } catch (e) {}
}

function clampAll() {
  const b = MAN.counter_bounds, lb = MAN.loyalty_bounds;
  for (const k in STATE.counters) STATE.counters[k] = Math.max(b.min, Math.min(b.max, STATE.counters[k]));
  for (const k in STATE.loyalty) STATE.loyalty[k] = Math.max(lb.min, Math.min(lb.max, STATE.loyalty[k]));
}

function deepSet(dst, src) {
  for (const k in src) {
    const v = src[k];
    if (v && typeof v === 'object' && !Array.isArray(v)) { dst[k] = dst[k] || {}; deepSet(dst[k], v); }
    else dst[k] = v;
  }
}

/* choice "set" writes state that is neither a counter nor a flag: fight conditions,
   raid level, a child's temperament. It always overwrites. */
function applySet(obj) {
  if (!obj) return;
  STATE.set = STATE.set || {};
  deepSet(STATE.set, obj);
  save();
}

/* the traitor is a pure function of state: the man with the lowest loyalty wins,
   a flag can break a tie, and with nothing to go on it falls to the man closest to him */
const TRAITOR_DEFAULT = { candidates: ['sigvald', 'harald', 'ketil', 'uffe'], prefer_flags: ['traitor_seed', 'uffe_slighted', 'harald_jailed_innocent'] };

function pickTraitor(rev) {
  rev = rev || TRAITOR_DEFAULT;
  const cands = rev.candidates || TRAITOR_DEFAULT.candidates;
  const prefers = rev.prefer_flags || TRAITOR_DEFAULT.prefer_flags;
  const flagFor = { uffe_slighted: 'uffe', harald_jailed_innocent: 'harald' };
  const low = Math.min.apply(null, cands.map((c) => STATE.loyalty[c] === undefined ? 5 : STATE.loyalty[c]));
  let tied = cands.filter((c) => (STATE.loyalty[c] === undefined ? 5 : STATE.loyalty[c]) === low);
  for (const f of prefers) {
    const who = flagFor[f];
    if (who && STATE.flags[f] && tied.indexOf(who) >= 0) return who;
  }
  if (tied.length === 1) return tied[0];
  const closest = cands.slice().sort((x, y) => (STATE.loyalty[y] || 0) - (STATE.loyalty[x] || 0))[0];
  return tied.indexOf(closest) >= 0 ? closest : tied[0];
}

function applyEffects(fx) {
  if (!fx) return [];
  const notes = [];
  if (fx.counters) for (const k in fx.counters) {
    const before = STATE.counters[k] || 0;
    STATE.counters[k] = (STATE.counters[k] || 0) + fx.counters[k];
    if (k === 'silver' && before + fx.counters[k] < 0) { STATE.flags.in_debt = true; notes.push(LANG === 'ar' ? 'ما معاك فضة، والآن عليك دين.' : 'You had no silver, and now you owe.'); }
  }
  if (fx.reputation) for (const k in fx.reputation) STATE.reputation[k] = (STATE.reputation[k] || 0) + fx.reputation[k];
  if (fx.loyalty) for (const k in fx.loyalty) STATE.loyalty[k] = (STATE.loyalty[k] || 0) + fx.loyalty[k];
  if (fx.faces) for (const k in fx.faces) STATE.faces[k] = fx.faces[k];
  if (fx.flags) for (const k in fx.flags) STATE.flags[k] = fx.flags[k];
  if (fx.memory) for (const m of fx.memory) if (STATE.memory.indexOf(m) < 0) STATE.memory.push(m);
  clampAll();
  return notes;
}

function condPass(c) {
  if (!c) return true;
  const ok = (k) => !!STATE.flags[k];
  if (c.flags_required) for (const k of c.flags_required) if (!ok(k)) return false;
  if (c.flags_forbidden) for (const k of c.flags_forbidden) if (ok(k)) return false;
  if (c.counters_min) for (const k in c.counters_min) if ((STATE.counters[k] || 0) < c.counters_min[k]) return false;
  if (c.counters_max) for (const k in c.counters_max) if ((STATE.counters[k] || 0) > c.counters_max[k]) return false;
  if (c.faces) for (const k in c.faces) if (STATE.faces[k] !== c.faces[k]) return false;
  if (c.loyalty_below) for (const k in c.loyalty_below) if ((STATE.loyalty[k] || 0) >= c.loyalty_below[k]) return false;
  if (c.loyalty_above) for (const k in c.loyalty_above) if ((STATE.loyalty[k] || 0) <= c.loyalty_above[k]) return false;
  if (c.memory_has) for (const m of c.memory_has) if (STATE.memory.indexOf(m) < 0) return false;
  if (c.memory_lacks) for (const m of c.memory_lacks) if (STATE.memory.indexOf(m) >= 0) return false;
  if (c.traitor_would_be) { if (pickTraitor(null) !== c.traitor_would_be) return false; }
  if (c.flags_any) { let any = false; for (const k of c.flags_any) if (ok(k)) any = true; if (!any) return false; }
  return true;
}

/* a scene can be branch-only: if its requirement is not met the story steps
   over it to skip_to instead of showing it at all */
function resolveId(id) {
  for (let guard = 0; guard < 20 && id; guard++) {
    const rec = ORDER[id];
    if (!rec) return id;
    const sc = rec.scene;
    if (!sc.requires || condPass(sc.requires)) return id;
    id = sc.skip_to || null;
  }
  return id;
}

/* ---------------------------------------------------------------- art */
function hueOf(id) { let h = 0; for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 360; return h; }

function setArt(sc) {
  const stage = $('#stage'), img = $('#art');
  const id = (sc.image && sc.image.id) || sc.id;
  const h = hueOf(id);
  stage.style.background =
    'radial-gradient(120% 85% at 50% 18%, hsl(' + h + ' 26% 17%) 0%, hsl(' + h + ' 30% 9%) 52%, hsl(' + (h + 8) + ' 34% 5%) 100%)';
  stage.style.setProperty('--hue', h);
  img.classList.remove('on');
  img.onerror = () => { img.classList.remove('on'); };
  img.onload = () => { img.classList.add('on'); };
  img.src = 'img/' + id + '.jpg';
}

/* ------------------------------------------------------------- render */
function render(id) {
  id = resolveId(id);
  const rec = ORDER[id];
  if (!rec) { chapterEnd({}); return; }
  CUR = id; BUSY = false;
  STATE.scene = id; STATE.chapter = rec.ch;
  STATE.checkpoint = STATE.checkpoint || id;
  save();
  const sc = rec.scene;
  PENDING_INPUT = sc.input || null;
  setArt(sc);
  $('#hud').classList.toggle('on', !!STATE.hero_name);
  drawHud();
  const body = $('#body');
  body.classList.remove('on');
  setTimeout(() => {
    body.innerHTML = '';
    const t = el('div', 'sceneTitle', esc(tx(sc.title || {})) || '');
    if (!tx(sc.title || {})) t.style.display = 'none';
    body.appendChild(t);
    body.appendChild(el('p', 'prose', esc(tx(sc.text))));
    if (sc.variants) {
      for (const key in sc.variants) {
        const val = variantValue(key);
        const line = val !== null && val !== undefined ? sc.variants[key][val] : null;
        if (line) body.appendChild(el('p', 'prose variant', esc(tx(line))));
      }
    }
    if (sc.reveal) {
      if (!STATE.revealTraitor) { STATE.revealTraitor = pickTraitor(sc.reveal); save(); }
      const nm = sc.reveal.text_by_name && sc.reveal.text_by_name[STATE.revealTraitor];
      if (nm) body.appendChild(el('p', 'prose reveal', esc(tx(nm))));
    }
    if (sc.resolve) {
      STATE.resolveDone = STATE.resolveDone || {};
      if (STATE.resolveDone[sc.id] === undefined) {
        const lives = condPass(sc.resolve.lives_if);
        STATE.resolveDone[sc.id] = lives;
        const br = lives ? sc.resolve.on_lives : sc.resolve.on_dies;
        if (br) { applyEffects(br.effects); }
        save();
      }
      const lives = STATE.resolveDone[sc.id];
      const br = lives ? sc.resolve.on_lives : sc.resolve.on_dies;
      if (br && br.text) body.appendChild(el('p', 'prose outcome ' + (lives ? 'good' : 'bad'), esc(tx(br.text))));
    }
    if (sc.type === 'ending' && sc.after) body.appendChild(el('p', 'prose outcome', esc(tx(sc.after))));
    if (sc.type === 'rumour' && sc.rumour) {
      STATE.rumourTrue = condPass(sc.rumour.is_true_if);
      if (sc.rumour.tell) body.appendChild(el('p', 'prose tell', esc(tx(sc.rumour.tell))));
    }
    if (sc.input) {
      const f = el('div', 'field inline');
      const lab = el('label', '', esc(tx(sc.input.label)));
      const inp = el('input'); inp.id = 'sceneInput'; inp.maxLength = sc.input.max_length || 20;
      inp.value = STATE.vars[sc.input.var] || '';
      inp.oninput = () => { STATE.vars[sc.input.var] = inp.value; save(); };
      f.appendChild(lab); f.appendChild(inp); body.appendChild(f);
      setTimeout(() => inp.focus(), 260);
    }
    body.classList.add('on');
    if (sc.type === 'fight') { LAST_SCENE = sc; startFight(sc); return; }
    /* the text gets read before the buttons land: a short guard scaled to how
       much there is to read, never a delay long enough to feel like a wait */
    const words = (tx(sc.text) || '').split(/\s+/).filter(Boolean).length;
    const guard = Math.min(1500, 350 + words * 11);
    $('#choices').innerHTML = '';
    setTimeout(() => { if (CUR === id) drawChoices(sc); }, guard);
  }, 120);
}

/* a variant key is either a plain state key (son_temperament) or flags.<name>,
   which resolves to the true/false branch of that flag */
function variantValue(key) {
  if (key.indexOf('flags.') === 0) return STATE.flags[key.slice(6)] ? 'true' : 'false';
  const parts = key.split('.');
  let v = STATE.set || {};
  for (let i = 0; i < parts.length; i++) { if (v === null || v === undefined) return null; v = v[parts[i]]; }
  return v === undefined ? null : v;
}

function endingUnlocked(id) {
  const e = (MAN.endings || []).find((x) => x.id === id);
  if (!e) return false;
  const r = e.requires || {};
  if (r.counters) for (const k in r.counters) {
    const b2 = r.counters[k];
    if (b2.min !== undefined && (STATE.counters[k] || 0) < b2.min) return false;
    if (b2.max !== undefined && (STATE.counters[k] || 0) > b2.max) return false;
  }
  if (r.flags_required) for (const f of r.flags_required) if (!STATE.flags[f]) return false;
  if (r.flags_forbidden) for (const f of r.flags_forbidden) if (STATE.flags[f]) return false;
  if (r.flags_any) { let any = false; for (const f of r.flags_any) if (STATE.flags[f]) any = true; if (!any) return false; }
  if (r.raid_level) { const v = STATE.set && STATE.set.raid_level; if (!v || r.raid_level.indexOf(v) < 0) return false; }
  if (r.loyalty_any_below !== undefined) { let any = false; for (const k in STATE.loyalty) if ((STATE.loyalty[k] || 0) < r.loyalty_any_below) any = true; if (!any) return false; }
  if (r.son_temperament_in) { const v = STATE.set && STATE.set.son_temperament; if (!v || r.son_temperament_in.indexOf(v) < 0) return false; }
  if (r.son_temperament_not) { const v = STATE.set && STATE.set.son_temperament; if (v && r.son_temperament_not.indexOf(v) >= 0) return false; }
  const tempOf = (who) => (STATE.set || {})[who + '_temperament'];
  if (r.temperament_in) for (const who in r.temperament_in) { const v = tempOf(who); if (!v || r.temperament_in[who].indexOf(v) < 0) return false; }
  if (r.temperament_not) for (const who in r.temperament_not) { const v = tempOf(who); if (v && r.temperament_not[who].indexOf(v) >= 0) return false; }
  return true;
}

function drawChoices(sc) {
  const box = $('#choices');
  box.innerHTML = '';
  if (sc.type === 'ending') {
    const e = (MAN.endings || []).find((x) => x.id === (sc.ending && sc.ending.id));
    STATE.finished = sc.ending && sc.ending.id;
    save();
    const isEpilogue = sc.ending && sc.ending.id === 'heir_epilogue';
    const tagText = (isEpilogue && MAN.epilogue_title ? tx(MAN.epilogue_title) : '')
      || tx(sc.title || {}) || (e && e.title ? tx(e.title) : '')
      || (LANG === 'ar' ? 'النهاية' : 'The End');
    box.appendChild(el('div', 'endingTag', esc(tagText)));
    const heirBuilt = sc.then && sc.then.heir_chapter_available && MAN.chapters.some((c) => c.id === 'ch10' && c.built);
    if (heirBuilt) {
      const hb = el('button', 'primary wide', esc(LANG === 'ar' ? 'كمّل بابنه' : 'Carry on as his son'));
      hb.onclick = () => { if (BUSY) return; BUSY = true; render('ch10_s01'); };
      box.appendChild(hb);
    }
    const rb = el('button', 'ghost wide', esc(LANG === 'ar' ? 'من البداية' : 'Start over'));
    rb.onclick = () => { localStorage.removeItem(SAVE_KEY); startScreen(); };
    box.appendChild(rb);
    return;
  }
  if (sc.type === 'narration') {
    const b = el('button', 'primary wide', esc(LANG === 'ar' ? 'واصل' : 'Continue'));
    b.onclick = () => {
      if (BUSY) return;
      if (sc.input && (sc.input.required !== false) && !(STATE.vars[sc.input.var] || '').trim()) {
        const inp = $('#sceneInput');
        if (inp) { inp.classList.add('shake'); setTimeout(() => inp.classList.remove('shake'), 400); inp.focus(); }
        return;
      }
      BUSY = true; go(sc.next);
    };
    box.appendChild(b);
    return;
  }
  let cs = (sc.choices || []).filter((c) => condPass(c.condition));
  if (sc.gate === 'endings') {
    const open = cs.filter((c) => endingUnlocked(c.requires_ending));
    cs = open.length ? open : cs.filter((c) => c.requires_ending === 'betrayal');
    STATE.endingsOffered = cs.map((c) => c.requires_ending);
    save();
  }
  cs.forEach((c, i) => {
    const b = el('button', 'choice');
    b.appendChild(el('span', 'num', String(i + 1)));
    b.appendChild(el('span', 'ct', esc(tx(c.text))));
    if (c.risk) b.classList.add('risky');
    b.onclick = () => takeChoice(sc, c);
    box.appendChild(b);
  });
}

const CNAMES = { warriors: ['رجال', 'Men'], silver: ['فضة', 'Silver'], people: ['الناس', 'People'], gods: ['الآلهة', 'Gods'] };
const RNAMES = { fear: ['الخوف', 'Fear'], respect: ['الاحترام', 'Respect'] };
const LNAMES = { sigvald: ['سيغفالد', 'Sigvald'], harald: ['هارالد', 'Harald'], ketil: ['كيتل', 'Ketil'], uffe: ['أوفه', 'Uffe'], wife: ['امرأته', 'His wife'], son: ['ابنه', 'His son'], daughter: ['ابنته', 'His daughter'] };

function nm(map, k) { const v = map[k]; if (!v) return k; return LANG === 'ar' ? v[0] : v[1]; }

/* what the choice actually changed, in words the player can read */
function describeEffects(fx) {
  const out = [];
  if (!fx) return out;
  if (fx.counters) for (const k in fx.counters) { const d = fx.counters[k]; if (d) out.push({ t: nm(CNAMES, k) + ' ' + (d > 0 ? '+' : '−') + Math.abs(d), good: d > 0 }); }
  if (fx.loyalty) for (const k in fx.loyalty) { const d = fx.loyalty[k]; if (d) out.push({ t: nm(LNAMES, k) + ' ' + (d > 0 ? '+' : '−') + Math.abs(d), good: d > 0 }); }
  if (fx.reputation) for (const k in fx.reputation) { const d = fx.reputation[k]; if (d) out.push({ t: nm(RNAMES, k) + ' ' + (d > 0 ? '+' : '−') + Math.abs(d), good: d > 0 }); }
  if (fx.memory) for (const m of fx.memory) out.push({ t: (LANG === 'ar' ? 'سُجّل في الذاكرة: ' : 'Recorded: ') + String(m).replace(/_/g, ' '), good: null });
  return out;
}

/* the choice gets its own beat: what you did, what it changed, then you move on */
function consequenceBeat(choiceText, fx, notes, next) {
  const body = $('#body');
  body.innerHTML = '';
  body.appendChild(el('div', 'sceneTitle', esc(LANG === 'ar' ? 'ما فعلته' : 'What you did')));
  body.appendChild(el('p', 'prose chose', esc(tx(choiceText))));
  const deltas = describeEffects(fx);
  if (deltas.length) {
    const ul = el('ul', 'deltas');
    deltas.forEach((d) => {
      const li = el('li', d.good === null ? '' : (d.good ? 'up' : 'down'));
      li.textContent = d.t;
      ul.appendChild(li);
    });
    body.appendChild(ul);
  }
  if (notes && notes.length) body.appendChild(el('p', 'prose dim', esc(notes.join(' '))));
  body.classList.add('on');
  drawHud();
  const box = $('#choices'); box.innerHTML = '';
  const b = el('button', 'primary wide', esc(LANG === 'ar' ? 'واصل' : 'Continue'));
  b.onclick = () => { if (BUSY) return; BUSY = true; next(); };
  const words = (tx(choiceText) || '').split(/\s+/).filter(Boolean).length + deltas.length * 3;
  setTimeout(() => { box.appendChild(b); }, Math.min(1200, 320 + words * 9));
  BUSY = false;
}

function takeChoice(sc, c) {
  if (BUSY) return;
  if (PENDING_INPUT && sc.input && !(STATE.vars[sc.input.var] || '').trim()) {
    const inp = $('#sceneInput');
    if (inp) { inp.classList.add('shake'); setTimeout(() => inp.classList.remove('shake'), 400); inp.focus(); }
    return;
  }
  BUSY = true;
  if (sc.type === 'rumour' && c.kind) { resolveRumour(sc, c); return; }
  const notes = applyEffects(c.effects);
  applySet(c.set);
  STATE.ledger = STATE.ledger || [];
  STATE.ledger.push({ s: sc.id, c: c.id, t: tx(c.text) });
  if (sc.type === 'petitioner' && sc.face && c.effects && c.effects.faces && c.effects.faces[sc.face]) {
    STATE.faces[sc.face] = c.effects.faces[sc.face];
  }
  drawHud();
  if (c.next === null || c.next === undefined) { chapterEnd(sc.end_of_chapter || {}); return; }
  const to = c.next;
  consequenceBeat(c.text, c.effects, notes, () => go(to));
}

function resolveRumour(sc, c) {
  const isTrue = !!STATE.rumourTrue;
  const fx = isTrue ? c.effects_if_true : c.effects_if_false;
  const after = isTrue ? c.after_true : c.after_false;
  const notes = applyEffects(fx);
  applySet(c.set);
  STATE.ledger = STATE.ledger || [];
  STATE.ledger.push({ s: sc.id, c: c.id, t: tx(c.text) });
  STATE.rumourDone = STATE.rumourDone || {};
  STATE.rumourDone[sc.id] = isTrue;
  save(); drawHud();
  const body = $('#body');
  body.innerHTML = '';
  if (tx(sc.title || {})) body.appendChild(el('div', 'sceneTitle', esc(tx(sc.title))));
  body.appendChild(el('p', 'prose', esc(tx(sc.text))));
  if (sc.rumour && sc.rumour.tell) body.appendChild(el('p', 'prose tell', esc(tx(sc.rumour.tell))));
  if (after) body.appendChild(el('p', 'prose outcome', esc(tx(after))));
  body.classList.add('on');
  if (notes.length) flash(notes.join(' '));
  const box = $('#choices'); box.innerHTML = '';
  const b = el('button', 'primary wide', esc(LANG === 'ar' ? 'واصل' : 'Continue'));
  b.onclick = () => { if (BUSY) return; BUSY = true; go(c.next); };
  box.appendChild(b);
  BUSY = false;
}

function go(next) {
  if (!next) { chapterEnd({}); return; }
  const to = $('#fade');
  to.classList.add('on');
  setTimeout(() => {
    render(next);
    to.classList.remove('on');
    maybeEvent(next);
  }, 260);
}

function flash(msg) {
  const f = $('#flash');
  f.textContent = msg; f.classList.add('on');
  setTimeout(() => f.classList.remove('on'), 2600);
}

function drawHud() {
  const h = $('#hud');
  h.innerHTML = '';
  const icons = { warriors: 'ᛉ', silver: 'ᛗ', people: 'ᚨ', gods: 'ᛟ' };
  const labels = { warriors: LANG === 'ar' ? 'رجال' : 'Men', silver: LANG === 'ar' ? 'فضة' : 'Silver', people: LANG === 'ar' ? 'الناس' : 'People', gods: LANG === 'ar' ? 'الآلهة' : 'Gods' };
  for (const k of ['warriors', 'silver', 'people', 'gods']) {
    const c = el('div', 'cnt');
    c.appendChild(el('i', '', icons[k]));
    c.appendChild(el('b', '', String(STATE.counters[k])));
    c.appendChild(el('s', '', labels[k]));
    h.appendChild(c);
  }
  const m = el('button', 'mem', LANG === 'ar' ? 'الذاكرة' : 'Memory');
  m.onclick = showMemory;
  h.appendChild(m);
}

function showMemory() {
  const box = $('#sheet'); const inner = $('#sheetBody');
  inner.innerHTML = '';
  inner.appendChild(el('h3', '', esc(LANG === 'ar' ? 'ما تحمله' : 'What you carry')));
  const list = el('ul', 'memlist');
  if (!STATE.memory.length) list.appendChild(el('li', 'dim', esc(LANG === 'ar' ? 'لا شيء بعد.' : 'Nothing yet.')));
  STATE.memory.forEach((m) => list.appendChild(el('li', '', esc(m))));
  inner.appendChild(list);
  inner.appendChild(el('h3', '', esc(LANG === 'ar' ? 'الوجوه' : 'Faces')));
  const f = el('ul', 'memlist');
  for (const k in STATE.faces) f.appendChild(el('li', '', esc(k + ' — ' + STATE.faces[k])));
  inner.appendChild(f);
  box.classList.add('on');
}

/* ------------------------------------------------------------- events */
/* Sparse by design: the story choices carry the chapter, an event is a rare
   interruption that leaves something behind (a flag, a memory, a face). */
const EV = { max: 1, gap: 4, chance: 0.16, minIdx: 2 };

function lastingFx(fx) {
  if (!fx) return false;
  return !!(fx.flags || fx.memory || fx.faces);
}

function maybeEvent(nextId) {
  const rec = ORDER[nextId];
  if (!rec) return;
  const cfg = Object.assign({}, EV, (MAN.events_rules || {}));
  STATE.evCh = STATE.evCh || {};
  STATE.usedEvents = STATE.usedEvents || {};
  const st = STATE.evCh[rec.ch] || { n: 0, last: -99 };
  if (st.n >= cfg.max) return;
  if (rec.i < cfg.minIdx) return;
  if (rec.i - st.last < cfg.gap) return;
  const chNum = parseInt(String(rec.ch).replace(/\D/g, ''), 10) || 1;
  const cands = EVENTS.filter((e) => !STATE.usedEvents[e.id] && (e.chapters || []).indexOf(chNum) >= 0
    && condPass(e.condition) && (e.choices || []).some((c) => lastingFx(c.effects)));
  if (!cands.length) return;
  if (Math.random() > cfg.chance) return;
  const ev = pick(cands);
  STATE.usedEvents[ev.id] = 1;
  st.n++; st.last = rec.i; STATE.evCh[rec.ch] = st;
  EVENT_COUNT++;
  save();
  showEvent(ev, nextId);
}

function showEvent(ev, after) {
  const box = $('#event'), inner = $('#eventBody');
  inner.innerHTML = '';
  inner.appendChild(el('div', 'eyebrow', esc(LANG === 'ar' ? 'في الطريق' : 'On the road')));
  inner.appendChild(el('p', 'prose', esc(tx(ev.text))));
  const ch = el('div', 'choices');
  (ev.choices || []).filter((c) => condPass(c.condition)).forEach((c) => {
    const b = el('button', 'choice');
    b.appendChild(el('span', 'ct', esc(tx(c.text))));
    b.onclick = () => {
      if (BUSY) return; BUSY = true;
      const notes2 = applyEffects(c.effects);
      applySet(c.set);
      STATE.ledger.push({ s: 'event:' + ev.id, c: c.id, t: tx(c.text) });
      box.classList.remove('on');
      consequenceBeat(c.text, c.effects, notes2, () => render(after));
    };
    ch.appendChild(b);
  });
  inner.appendChild(ch);
  box.classList.add('on');
}

/* -------------------------------------------------------- chapter end */
function chapterEnd(eoc) {
  const ch = SCENES[STATE.chapter] || {};
  const box = $('#end'), inner = $('#endBody');
  inner.innerHTML = '';
  inner.appendChild(el('div', 'eyebrow', esc(LANG === 'ar' ? 'نهاية الفصل' : 'End of chapter')));
  inner.appendChild(el('h2', 'title2', esc(tx(ch.title || {}))));
  if (ch.summary) inner.appendChild(el('p', 'prose', esc(tx(ch.summary))));
  const nextCh = (eoc && eoc.next_chapter) || null;
  const built = nextCh && MAN.chapters.some((c) => c.id === nextCh && c.built);
  inner.appendChild(el('p', 'prose dim', esc(built
    ? (LANG === 'ar' ? 'يتبع.' : 'To be continued.')
    : (LANG === 'ar' ? 'الفصل التالي في الطريق. ما فعلته محفوظ.' : 'The next chapter is coming. What you did is saved.'))));
  if (built) {
    const nb = el('button', 'primary wide', esc(LANG === 'ar' ? 'الفصل التالي' : 'Next chapter'));
    nb.onclick = () => { box.classList.remove('on'); BUSY = false; render(eoc.next_scene || (nextCh + '_s01')); };
    inner.appendChild(nb);
  }
  const b = el('button', 'ghost wide', esc(LANG === 'ar' ? 'القائمة' : 'Menu'));
  b.onclick = () => { box.classList.remove('on'); startScreen(); };
  inner.appendChild(b);
  box.classList.add('on');
  memSave();
}

/* -------------------------------------------------------------- death */
function deathScreen(fight, why) {
  const box = $('#death'), inner = $('#deathBody');
  if (fight && fight.death && fight.death.mode === 'heir_continues') { heirScreen(fight, why); return; }
  inner.innerHTML = '';
  inner.appendChild(el('div', 'eyebrow', esc(LANG === 'ar' ? 'الموت' : 'Death')));
  inner.appendChild(el('h2', 'title2', esc(LANG === 'ar' ? 'مات الملك' : 'The king is dead')));
  inner.appendChild(el('p', 'prose', esc(why || tx(fight.death && fight.death.text) || (LANG === 'ar' ? 'انتهى الأمر هنا.' : 'It ended here.'))));
  const recap = el('div', 'recap');
  recap.appendChild(el('h4', '', esc(LANG === 'ar' ? 'كيف وصل إلى هنا' : 'How it came to this')));
  (STATE.ledger || []).slice(-5).forEach((l) => recap.appendChild(el('div', 'line', esc(l.t))));
  inner.appendChild(recap);
  const keep = (fight.death && fight.death.keep) || [];
  if (keep.length) {
    const k = el('div', 'recap');
    k.appendChild(el('h4', '', esc(LANG === 'ar' ? 'ما تعلّمته' : 'What you learned')));
    keep.forEach((m) => k.appendChild(el('div', 'line', esc(String(m).replace(/_/g, ' ')))));
    inner.appendChild(k);
  }
  const b = el('button', 'primary wide', esc(LANG === 'ar' ? 'أعد المحاولة' : 'Try again'));
  b.onclick = () => retryFight(fight);
  inner.appendChild(b);
  const b2 = el('button', 'ghost wide', esc(LANG === 'ar' ? 'من البداية' : 'Start over'));
  b2.onclick = () => { localStorage.removeItem(SAVE_KEY); box.classList.remove('on'); startScreen(); };
  inner.appendChild(b2);
  box.classList.add('on');
  memSave();
}

/* dying once there is an heir does not end the run: the story passes to his son */
function heirScreen(fight, why) {
  const box = $('#death'), inner = $('#deathBody');
  inner.innerHTML = '';
  inner.appendChild(el('div', 'eyebrow', esc(LANG === 'ar' ? 'موت الملك' : 'The king dies')));
  inner.appendChild(el('h2', 'title2', esc(LANG === 'ar' ? 'الحكم بيمشي لابنه' : 'The rule passes to his son')));
  inner.appendChild(el('p', 'prose', esc(why || tx((fight.death && fight.death.text) || {}))));
  STATE.heir = true;
  STATE.deathMode = 'heir_continues';
  save();
  const recap = el('div', 'recap');
  recap.appendChild(el('h4', '', esc(LANG === 'ar' ? 'كيف وصل إلى هنا' : 'How it came to this')));
  (STATE.ledger || []).slice(-4).forEach((l) => recap.appendChild(el('div', 'line', esc(l.t))));
  inner.appendChild(recap);
  const heirBuilt = MAN.chapters.some((c) => c.id === 'ch10' && c.built);
  const b = el('button', 'primary wide', esc(LANG === 'ar' ? 'كمّل بابنه' : 'Carry on as his son'));
  b.onclick = () => {
    box.classList.remove('on');
    BUSY = false;
    if (heirBuilt) render('ch10_s01'); else chapterEnd({});
  };
  inner.appendChild(b);
  box.classList.add('on');
  memSave();
}

function retryFight(fight) {
  const keep = (fight.death && fight.death.keep) || [];
  const snap = STATE.fightCheckpoint ? JSON.parse(STATE.fightCheckpoint) : null;
  if (snap) {
    STATE = snap;
    keep.forEach((m) => { if (STATE.memory.indexOf(m) < 0) STATE.memory.push(m); });
    STATE.flags = STATE.flags || {};
    keep.forEach((m) => { STATE.flags['know_' + m] = true; });
  } else {
    const mem = STATE.memory.slice();
    STATE = baseState(); STATE.hero_name = (snap && snap.hero_name) || STATE.hero_name;
    STATE.memory = mem; keep.forEach((m) => { if (mem.indexOf(m) < 0) STATE.memory.push(m); });
  }
  $('#death').classList.remove('on');
  save();
  render(STATE.scene);
}

/* --------------------------------------------------------------- misc */
function toggleLang() {
  LANG = LANG === 'ar' ? 'en' : 'ar';
  setDir();
  if (STATE) { STATE.lang = LANG; save(); render(STATE.scene); }
  else startScreen();
}

window.__mk = {
  state: () => STATE,
  go: (id) => render(id),
  choose: (i) => { const b = $('#choices').querySelectorAll('button.choice')[i]; if (b) b.click(); },
  continue: () => { const b = $('#choices button.primary'); if (b) b.click(); },
  lang: () => LANG,
  toggleLang,
  scenes: () => Object.keys(ORDER),
  fight: () => (typeof FIGHT !== 'undefined' ? FIGHT : null),
  events: () => EVENT_COUNT,
  pickTraitor: () => pickTraitor(null),
  endingsOpen: () => (MAN.endings || []).map((e) => ({ id: e.id, open: endingUnlocked(e.id) })),
  set: () => STATE.set,
  patch: (o) => { Object.assign(STATE, o); save(); return STATE; },
  jump: (id) => { render(id); return id; },
};
window.addEventListener('DOMContentLoaded', () => { setDir(); boot(); });
