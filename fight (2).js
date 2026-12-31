'use strict';
/* Fight renderer for the combat.json model.
   A fight draws distinct moments from the pool (band filtered, shuffled, always_include
   forced in), each moment shows a situation and a tell, each option carries risk 0-3,
   and condition_effects from the fight's earlier choices shift that risk. */
let FIGHT = null;
let COMBAT = null;

function setCombat(c) { COMBAT = c; }

function shuffleArr(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

function bandOk(mb, fb) {
  if (!mb || mb === 'all') return true;
  if (fb === 'boss') return mb === 'boss' || mb === 'mid_late';
  if (fb === 'high') return mb === 'mid_late';
  return false;
}

function startFight(sc) {
  const f = sc.fight || {};
  STATE.fightCheckpoint = JSON.stringify(STATE);
  save();
  if (f.pre && f.pre.length) { renderPre(sc); return; }
  beginFight(sc);
}

function renderPre(sc) {
  BUSY = false;
  const body = $('#body');
  body.innerHTML = '';
  if (tx(sc.title || {})) body.appendChild(el('div', 'sceneTitle', esc(tx(sc.title))));
  body.appendChild(el('p', 'prose', esc(tx(sc.text))));
  body.classList.add('on');
  drawFightBar();
  const box = $('#choices'); box.innerHTML = '';
  (sc.fight.pre || []).forEach((c, i) => {
    const b = el('button', 'choice');
    b.appendChild(el('span', 'num', String(i + 1)));
    b.appendChild(el('span', 'ct', esc(tx(c.text))));
    b.onclick = () => {
      if (BUSY) return; BUSY = true;
      const preNotes = applyEffects(c.effects);
      applySet(c.set);
      STATE.ledger.push({ s: sc.id + ':pre', c: c.id, t: tx(c.text) });
      save();
      consequenceBeat(c.text, c.effects, preNotes, () => { if (c.next) go(c.next); else beginFight(sc); });
    };
    box.appendChild(b);
  });
}

function beginFight(sc) {
  const f = sc.fight || {};
  const cfg = f.moments || { count: 3 };
  const condName = cfg.conditions_from && STATE.set && STATE.set.fight_conditions ? STATE.set.fight_conditions[cfg.conditions_from] : null;
  const eff = (COMBAT && COMBAT.condition_effects && COMBAT.condition_effects[condName]) || {};
  const always = (cfg.always_include || []).slice();
  const chosen = [];
  always.forEach((k) => { const m = (COMBAT.moments || []).find((x) => x.key === k); if (m && chosen.indexOf(m) < 0) chosen.push(m); });
  let rest = (COMBAT.moments || []).filter((m) => bandOk(m.band, f.band) && always.indexOf(m.key) < 0);
  if (cfg.shuffle !== false) shuffleArr(rest);
  while (chosen.length < (cfg.count || 3) && rest.length) chosen.push(rest.shift());
  FIGHT = { sc, moments: chosen, i: 0, wounds: 0, max: 3, condName, eff, log: [], over: false };
  renderMoment();
}

function drawFightBar() {
  const bar = $('#fightbar');
  if (!FIGHT) { bar.classList.remove('on'); return; }
  bar.classList.add('on');
  bar.innerHTML = '';
  bar.appendChild(el('div', 'fl', esc(LANG === 'ar' ? 'جرحك' : 'Your wounds')));
  const pips = el('div', 'pips');
  for (let i = 0; i < FIGHT.max; i++) pips.appendChild(el('i', i < FIGHT.wounds ? 'pip on' : 'pip'));
  bar.appendChild(pips);
  if (FIGHT.condName) bar.appendChild(el('div', 'fl dim', esc(LANG === 'ar' ? 'الظرف: ' + FIGHT.condName : 'Conditions: ' + FIGHT.condName)));
}

function riskOf(o) {
  const d = FIGHT.eff[FIGHT.moments[FIGHT.i].key] || 0;
  return Math.max(0, Math.min(3, (o.risk || 0) + d));
}

function renderMoment() {
  BUSY = false;
  const idx0 = FIGHT.i;
  const m = FIGHT.moments[FIGHT.i];
  const body = $('#body');
  body.innerHTML = '';
  body.appendChild(el('div', 'sceneTitle', esc(LANG === 'ar' ? 'القتال ' + (FIGHT.i + 1) + '/' + FIGHT.moments.length : 'Fight ' + (FIGHT.i + 1) + '/' + FIGHT.moments.length)));
  body.appendChild(el('p', 'prose', esc(tx(m.text))));
  if (m.tell) body.appendChild(el('p', 'prose tell', esc(tx(m.tell))));
  body.classList.add('on');
  drawFightBar();
  const box = $('#choices'); box.innerHTML = '';
  const words = (tx(m.text) + ' ' + tx(m.tell || {})).split(/\s+/).filter(Boolean).length;
  setTimeout(() => { if (FIGHT && FIGHT.i === idx0) paintOptions(box, m); }, Math.min(1200, 300 + words * 9));
}

function paintOptions(box, m) {
  m.options.forEach((o, i) => {
    const r = riskOf(o);
    const b = el('button', 'choice' + (r >= 2 ? ' risky' : ''));
    b.appendChild(el('span', 'num', String(i + 1)));
    const ct = el('span', 'ct');
    ct.appendChild(el('span', 'kind', esc(LANG === 'ar' ? (o.kind === 'attack' ? 'هجوم' : o.kind === 'hold' ? 'ثبات' : 'حيلة') : o.kind)));
    ct.appendChild(document.createTextNode(esc(tx(o.text))));
    b.appendChild(ct);
    const dots = el('span', 'risk');
    for (let k = 0; k < 3; k++) dots.appendChild(el('i', k < r ? 'rd on' : 'rd'));
    b.appendChild(dots);
    b.onclick = () => resolveMoment(o);
    box.appendChild(b);
  });
}

function resolveMoment(o) {
  if (BUSY) return; BUSY = true;
  const r = riskOf(o);
  const harm = r > 0 && Math.random() < (r / 4);
  if (harm) { FIGHT.wounds++; applyEffects(o.effects); }
  FIGHT.log.push({ k: FIGHT.moments[FIGHT.i].key, kind: o.kind, risk: r, harm, t: tx(o.outcome) });
  STATE.ledger.push({ s: 'fight:' + FIGHT.moments[FIGHT.i].key, c: o.kind, t: tx(o.outcome) });
  save();
  const body = $('#body');
  body.appendChild(el('p', 'prose outcome ' + (harm ? 'bad' : 'good'), esc(tx(o.outcome))));
  drawFightBar();
  BUSY = false;
  const box = $('#choices'); box.innerHTML = '';
  if (FIGHT.wounds >= FIGHT.max) {
    const b = el('button', 'primary wide', esc(LANG === 'ar' ? 'واصل' : 'Continue'));
    b.onclick = () => { if (BUSY) return; BUSY = true; endFight('death'); };
    box.appendChild(b);
    return;
  }
  const b = el('button', 'primary wide', esc(LANG === 'ar' ? 'واصل' : 'Continue'));
  b.onclick = () => {
    if (BUSY) return; BUSY = true;
    FIGHT.i++;
    if (FIGHT.i >= FIGHT.moments.length) { endFight(FIGHT.wounds >= 2 ? 'lose' : 'win'); return; }
    renderMoment();
  };
  box.appendChild(b);
}

function endFight(kind) {
  const f = FIGHT.sc.fight || {};
  const br = f[kind] || {};
  const body = $('#body');
  const box = $('#choices'); box.innerHTML = '';
  FIGHT.over = true;
  if (kind === 'death') {
    drawFightBar();
    deathScreen(f, tx((f.death && f.death.text) || {}));
    return;
  }
  applyEffects(br.effects);
  STATE.ledger.push({ s: 'fight:' + kind, c: kind, t: tx(br.text) });
  save();
  body.appendChild(el('p', 'prose outcome ' + (kind === 'win' ? 'good' : 'bad'), esc(tx(br.text))));
  const nextId = br.next;
  const b = el('button', 'primary wide', esc(LANG === 'ar' ? 'واصل' : 'Continue'));
  b.onclick = () => {
    if (BUSY) return; BUSY = true;
    if (nextId === 'DEATH') { deathScreen(f, tx((f.death && f.death.text) || {})); return; }
    go(nextId || (LAST_SCENE && LAST_SCENE.next));
  };
  box.appendChild(b);
  BUSY = false;
}

let LAST_SCENE = null;
