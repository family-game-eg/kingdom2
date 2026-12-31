'use strict';
/* Fight renderer. Moments come from MAN.combat_pool; the words for each moment live here. */
let FIGHT = null;

const COMBAT = {
  shore_wave: {
    text: { ar: 'الموج يضرب رجليك، والحجر تحتك زلق. الرجل أمامك واقف ثابت.', en: 'The swell hits your legs and the stone under you is slick. The man in front of you is standing firm.' },
    opts: [
      { t: { ar: 'اندفع في الموج', en: 'Drive through the water' }, risk: 0.45, good: { ar: 'تصل قبل أن يرفع درعه.', en: 'You reach him before the shield comes up.' }, bad: { ar: 'الموج يأخذ ساقك ويسقطك على الحجر.', en: 'The water takes your leg and drops you on the stone.' } },
      { t: { ar: 'اثبت واقفاً وانتظر الموجة', en: 'Plant your feet and let the wave pass' }, risk: 0.2, good: { ar: 'الموجة تمر بك، وهو يبتلّ قبلك.', en: 'The wave passes you and takes him first.' }, bad: { ar: 'تقف كالحجر، وهو يلتف حولك بسرعة.', en: 'You stand like a rock, and he goes round you fast.' } },
      { t: { ar: 'اخرج من الماء إلى الحجر الجاف', en: 'Get out of the water onto dry stone' }, risk: 0.1, good: { ar: 'تخرج، ويتبعك بلا درع.', en: 'You get out, and he follows without his shield.' }, bad: { ar: 'تعطي الأرض، ويقف هو فوق الحجر.', en: 'You give up the ground, and he takes the high stone.' } }
    ]
  },
  separated_dark: {
    text: { ar: 'الظلمة تقطع بينك وبين رجالك. تسمع نفَساً واحداً قريباً، ولا تعرف لمن.', en: 'The dark has cut you off from your men. You hear one breath nearby and do not know whose.' },
    opts: [
      { t: { ar: 'اضرب في الظلمة', en: 'Strike into the dark' }, risk: 0.6, good: { ar: 'تجد كتفه في الظلمة.', en: 'You find his shoulder in the dark.' }, bad: { ar: 'تضرب الهواء، وهو يسمع مكانك.', en: 'You hit air, and now he knows where you are.' } },
      { t: { ar: 'اسكت واسمع', en: 'Go still and listen' }, risk: 0.25, good: { ar: 'تسمع قدمه على الحصى قبل أن يصل.', en: 'You hear his foot on the gravel before he arrives.' }, bad: { ar: 'السكوت يطول، وهو يصل أولاً.', en: 'The silence runs long, and he arrives first.' } },
      { t: { ar: 'نادِ رجالك', en: 'Call your men' }, risk: 0.3, good: { ar: 'سيغفالد يرد ويضيء لك الطريق.', en: 'Sigvald answers and lights the way for you.' }, bad: { ar: 'صوتك يدلّه عليك.', en: 'Your voice shows him where you are.' } }
    ]
  },
  old_shield: {
    text: { ar: 'درعه قديم، والحديد مثنيّ من ضربة قديمة. يقف خلفه كأنه جدار.', en: 'His shield is old, the iron bent from an old blow. He stands behind it like a wall.' },
    opts: [
      { t: { ar: 'اضرب الحافة المثنية', en: 'Strike the bent rim' }, risk: 0.25, good: { ar: 'الحديد ينكسر، والدرع يسقط.', en: 'The iron splits and the shield drops.' }, bad: { ar: 'السيف يعلق في الحديد.', en: 'Your blade sticks in the iron.' } },
      { t: { ar: 'لف حوله', en: 'Walk round him' }, risk: 0.35, good: { ar: 'تصبح خلفه وهو مثقل.', en: 'You are behind him and he is slow.' }, bad: { ar: 'يلف معك، والدرع يبقى بينكما.', en: 'He turns with you, and the shield stays between you.' } },
      { t: { ar: 'ادفعه بكتفك', en: 'Drive your shoulder into it' }, risk: 0.5, good: { ar: 'يسقط للخلف على الحجر.', en: 'He goes down on the stone.' }, bad: { ar: 'الدرع أثبت منك.', en: 'The shield is steadier than you.' } }
    ]
  },
  archer_behind: {
    text: { ar: 'سهم يمر بين كتفيك. في الظلام أحدهم يرمي، ولا تعرف من أين.', en: 'An arrow passes between your shoulders. Somebody is shooting from the dark and you cannot see where.' },
    opts: [
      { t: { ar: 'انزل واختبئ', en: 'Get down and take cover' }, risk: 0.15, good: { ar: 'السهم الثاني يضرب الحجر.', en: 'The second arrow hits stone.' }, bad: { ar: 'تنزل، والرجل أمامك يقترب.', en: 'You go down and the man in front closes.' } },
      { t: { ar: 'حدّد الرامي واضرب', en: 'Find the archer and go for him' }, risk: 0.55, good: { ar: 'تقطعه قبل السهم الثالث.', en: 'You reach him before the third arrow.' }, bad: { ar: 'تترك ظهرك مكشوفاً.', en: 'You leave your back open.' } },
      { t: { ar: 'تقدّم نحو الرجل أمامك', en: 'Push at the man in front' }, risk: 0.4, good: { ar: 'تقترب منه، والسهم لا يجد مسافة.', en: 'You close on him, and the archer has no line.' }, bad: { ar: 'السهم يجد كتفك.', en: 'The arrow finds your shoulder.' } }
    ]
  },
  mud: {
    text: { ar: 'الأرض طين إلى الكاحل. كل خطوة تكلّف.', en: 'The ground is mud to the ankle. Every step costs.' },
    opts: [
      { t: { ar: 'اخرج إلى الحجر', en: 'Get onto the stone' }, risk: 0.2, good: { ar: 'تقف ثابتاً وهو يبقى في الطين.', en: 'You stand firm and he stays in the mud.' }, bad: { ar: 'تنزلق وأنت تخرج.', en: 'You slip on the way out.' } },
      { t: { ar: 'اقترب في الطين', en: 'Close through the mud' }, risk: 0.45, good: { ar: 'تصل وهو غارق حتى نصف ساقه.', en: 'You reach him with his legs half sunk.' }, bad: { ar: 'تغرق أنت أولاً.', en: 'You sink first.' } },
      { t: { ar: 'ارمِ رمحك من مكانك', en: 'Throw your spear from where you stand' }, risk: 0.35, good: { ar: 'يصيبه في فخذه.', en: 'It takes him in the thigh.' }, bad: { ar: 'الرمح يغيب، وتقف بلا سلاح.', en: 'The spear is gone and you are standing without a weapon.' } }
    ]
  },
  fallen_man: {
    text: { ar: 'رجل من رجالك على الأرض، والدم يخرج من فمه. عينه عليك.', en: 'One of your men is on the ground with blood coming from his mouth. His eye is on you.' },
    opts: [
      { t: { ar: 'ارفعه واخرجه', en: 'Lift him out' }, risk: 0.35, good: { ar: 'يخرج حياً، والرجال يرون ذلك.', en: 'He comes out alive, and the men see it.' }, bad: { ar: 'تترك ظهرك وأنت تحمله.', en: 'You turn your back to carry him.' } },
      { t: { ar: 'خذه بيد واحدة وحارب بالأخرى', en: 'Hold him with one hand and fight with the other' }, risk: 0.6, good: { ar: 'تخرج به وتضرب من جاء.', en: 'You get him out and cut down the one who came.' }, bad: { ar: 'لا يمكنك الاثنان.', en: 'You cannot do both.' } },
      { t: { ar: 'اتركه واذهب للقتال', en: 'Leave him and go to the fight' }, risk: 0.1, good: { ar: 'تصل إلى العدو قبل أن يجهز.', en: 'You reach the enemy before he sets.' }, bad: { ar: 'رجالك يرونك تتركه.', en: 'Your men watch you leave him.' } }
    ]
  },
  fire_smoke: {
    text: { ar: 'بيت يحترق بجانبك، والدخان يأخذ الهواء. عيونك تدمع.', en: 'A house burns beside you and the smoke takes the air. Your eyes run.' },
    opts: [
      { t: { ar: 'اقترب من النار لتحدّد مكانه', en: 'Use the fire to see him' }, risk: 0.3, good: { ar: 'الضوء يكشفه، والرماد في عينه.', en: 'The light shows him, ash in his eyes.' }, bad: { ar: 'الريح تحوّل الدخان عليك.', en: 'The wind turns the smoke on you.' } },
      { t: { ar: 'ابتعد عن الدخان', en: 'Get clear of the smoke' }, risk: 0.2, good: { ar: 'تتنفس، وتسمعه هو يسعل.', en: 'You breathe, and hear him coughing.' }, bad: { ar: 'تبتعد، ويأخذ هو الأرض.', en: 'You step back and he takes the ground.' } },
      { t: { ar: 'اسحب المحترق من البيت أولاً', en: 'Pull the burning man from the house first' }, risk: 0.5, good: { ar: 'تخرجه، والقرية ترى.', en: 'You get him out, and the village sees.' }, bad: { ar: 'النار تأخذك معه.', en: 'The fire takes you with him.' } }
    ]
  },
  big_axe: {
    text: { ar: 'رجل بفأس طويلة. الفأس بطيئة، لكن إن وصلت مرة واحدة انتهى الأمر.', en: 'A man with a long axe. The axe is slow, but if it lands once it is over.' },
    opts: [
      { t: { ar: 'اقترب داخل مدى الفأس', en: 'Get inside the axe' }, risk: 0.4, good: { ar: 'تصبح قريباً جداً، والفأس لا تعمل.', en: 'You are too close for the axe to work.' }, bad: { ar: 'الفأس تجد صدرك.', en: 'The axe finds your chest.' } },
      { t: { ar: 'ابقَ بعيداً وارمِ', en: 'Stay out of range and throw' }, risk: 0.25, good: { ar: 'يجرح ذراعه التي تحمل الفأس.', en: 'You cut the arm that holds it.' }, bad: { ar: 'يبقى الفأس في يده.', en: 'The axe stays in his hands.' } },
      { t: { ar: 'ادفعه ليختل توازنه', en: 'Shove him off balance' }, risk: 0.45, good: { ar: 'يسقط على وجهه.', en: 'He goes down on his face.' }, bad: { ar: 'هو أثقل منك بكثير.', en: 'He is much heavier than you.' } }
    ]
  },
  left_arm_wounded: {
    text: { ar: 'ذراعك اليسرى لا تعمل. الدرع صار ثقيلاً.', en: 'Your left arm has stopped working. The shield has become heavy.' },
    opts: [
      { t: { ar: 'اترك الدرع واقتل بيد واحدة', en: 'Drop the shield and fight one-handed' }, risk: 0.5, good: { ar: 'تصبح أسرع، وتصل.', en: 'You are faster, and you reach him.' }, bad: { ar: 'بلا درع، ضربته تجدك.', en: 'Without the shield, his blow finds you.' } },
      { t: { ar: 'احتمِ بالدرع وتنفّس', en: 'Stay behind the shield and breathe' }, risk: 0.2, good: { ar: 'ذراعك تعود قليلاً.', en: 'Your arm comes back a little.' }, bad: { ar: 'الدرع يثقل، وهو يضرب بلا توقف.', en: 'The shield drags and he keeps hitting.' } },
      { t: { ar: 'انادِ سيغفالد', en: 'Call Sigvald' }, risk: 0.3, good: { ar: 'يصل ويأخذ الضربة عنك.', en: 'He arrives and takes the blow for you.' }, bad: { ar: 'لا أحد يسمع.', en: 'Nobody hears.' } }
    ]
  },
  fleeing_enemy: {
    text: { ar: 'الرجل يتراجع نحو الماء. ظهره لك، ويداه ما زالتا على السلاح.', en: 'The man falls back toward the water. His back is to you, his hands still on the weapon.' },
    opts: [
      { t: { ar: 'اقتله وهو يتراجع', en: 'Kill him as he retreats' }, risk: 0.3, good: { ar: 'ينتهي الأمر هنا.', en: 'It ends here.' }, bad: { ar: 'يلتف ويضرب في آخر لحظة.', en: 'He turns and cuts on the last step.' } },
      { t: { ar: 'دعه يهرب', en: 'Let him run' }, risk: 0.1, good: { ar: 'الرجال يرونك تختار.', en: 'The men see you choose.' }, bad: { ar: 'يعود الليلة بمزيد.', en: 'He comes back tonight with more.' } },
      { t: { ar: 'اطلب منه أن يرمي سلاحه', en: 'Order him to drop the weapon' }, risk: 0.35, good: { ar: 'يرمي السلاح ويجثو.', en: 'He drops it and kneels.' }, bad: { ar: 'يقاتل وهو محصور كالجرذ.', en: 'Cornered, he fights like a rat.' } }
    ]
  },
  few_men_left: {
    text: { ar: 'ثلاثة من رجالك واقفون. الباقي على الأرض. العدو ما زال كثيراً.', en: 'Three of your men are standing. The rest are on the ground. The enemy is still many.' },
    opts: [
      { t: { ar: 'اجمعهم واقتحم بهم', en: 'Gather them and break through' }, risk: 0.55, good: { ar: 'تقطع الصف الأول.', en: 'You cut through the first line.' }, bad: { ar: 'ثلاثة لا يكفون.', en: 'Three is not enough.' } },
      { t: { ar: 'تراجع إلى الماء', en: 'Fall back to the water' }, risk: 0.25, good: { ar: 'الملح يحمي ظهرك.', en: 'The salt water covers your back.' }, bad: { ar: 'التراجع يفتح الطريق لهم.', en: 'The retreat opens the road for them.' } },
      { t: { ar: 'اقتل قائدهم أولاً', en: 'Kill their leader first' }, risk: 0.5, good: { ar: 'الباقي يتوقف.', en: 'The rest stop.' }, bad: { ar: 'يحمونه، وأنت وحدك.', en: 'They close round him, and you are alone.' } }
    ]
  },
  enemy_surrenders: {
    text: { ar: 'الرجل يرمي سيفه ويجثو على الحجر، ويداه مرفوعتان.', en: 'The man throws his sword down and kneels on the stone, hands up.' },
    opts: [
      { t: { ar: 'اقتله', en: 'Kill him' }, risk: 0.15, good: { ar: 'لا يقف أحد بعده.', en: 'Nobody stands after him.' }, bad: { ar: 'الرجال يرون، والقرية كلها ترى.', en: 'The men see it, and so does the whole village.' } },
      { t: { ar: 'خذه أسيراً', en: 'Take him prisoner' }, risk: 0.25, good: { ar: 'له قيمة، وله لسان.', en: 'He is worth something, and he can talk.' }, bad: { ar: 'أسير يحتاج حرساً، وحرسك قليل.', en: 'A prisoner needs guarding, and you have few men.' } },
      { t: { ar: 'اتركه يمشي', en: 'Let him walk' }, risk: 0.3, good: { ar: 'يذهب ويحكي عنك.', en: 'He goes, and he tells people about you.' }, bad: { ar: 'يحكي عن ضعفك.', en: 'He tells people you are soft.' } }
    ]
  }
};

function startFight(sc) {
  const f = sc.fight || {};
  STATE.fightCheckpoint = JSON.stringify(STATE);
  save();
  const max = (f.pre && (f.pre.health || f.pre.standing)) || 3;
  const n = f.moments || 3;
  const keys = [];
  for (let i = 0; i < n; i++) {
    const band = i >= Math.floor(n / 2) ? ['all', 'mid_late'] : ['all'];
    const pool = (MAN.combat_pool || []).filter((k) => band.indexOf(k.band) >= 0 && COMBAT[k.key]);
    keys.push(pick(pool).key);
  }
  FIGHT = { sc, health: max, max, keys, i: 0, log: [], over: false };
  drawFightBar();
  renderMoment();
}

function drawFightBar() {
  const bar = $('#fightbar');
  if (!FIGHT) { bar.classList.remove('on'); return; }
  bar.classList.add('on');
  bar.innerHTML = '';
  const lab = el('div', 'fl', esc(LANG === 'ar' ? 'جرحك' : 'Your wounds'));
  const pips = el('div', 'pips');
  for (let i = 0; i < FIGHT.max; i++) pips.appendChild(el('i', i < FIGHT.health ? 'pip on' : 'pip'));
  bar.appendChild(lab); bar.appendChild(pips);
}

function renderMoment() {
  BUSY = false;
  const m = COMBAT[FIGHT.keys[FIGHT.i]];
  const body = $('#body');
  body.innerHTML = '';
  body.appendChild(el('div', 'sceneTitle', esc(LANG === 'ar' ? 'القتال' : 'The fight')));
  body.appendChild(el('p', 'prose', esc(tx(m.text))));
  body.classList.add('on');
  drawFightBar();
  const box = $('#choices'); box.innerHTML = '';
  m.opts.forEach((o, i) => {
    const b = el('button', 'choice');
    b.appendChild(el('span', 'num', String(i + 1)));
    b.appendChild(el('span', 'ct', esc(tx(o.t))));
    if (o.risk >= 0.45) b.classList.add('risky');
    b.onclick = () => resolveMoment(o);
    box.appendChild(b);
  });
}

function resolveMoment(o) {
  if (BUSY) return;
  BUSY = true;
  const good = Math.random() > o.risk;
  const out = good ? o.good : o.bad;
  if (!good) FIGHT.health--;
  FIGHT.log.push({ k: FIGHT.keys[FIGHT.i], good, t: tx(out) });
  STATE.ledger.push({ s: 'fight:' + FIGHT.keys[FIGHT.i], c: good ? 'good' : 'bad', t: tx(out) });
  save();
  const box = $('#choices'); box.innerHTML = '';
  const body = $('#body');
  body.appendChild(el('p', 'prose outcome ' + (good ? 'good' : 'bad'), esc(tx(out))));
  drawFightBar();
  BUSY = false;
  if (FIGHT.health <= 0) {
    setTimeout(() => {
      FIGHT.over = true;
      drawFightBar();
      deathScreen(FIGHT.sc.fight || {}, tx((FIGHT.sc.fight && FIGHT.sc.fight.death && FIGHT.sc.fight.death.text) || {}));
    }, 900);
    return;
  }
  const b = el('button', 'primary wide', esc(LANG === 'ar' ? 'واصل' : 'Continue'));
  b.onclick = () => {
    if (BUSY) return; BUSY = true;
    FIGHT.i++;
    if (FIGHT.i >= FIGHT.keys.length) { endFight(); return; }
    renderMoment();
  };
  box.appendChild(b);
}

function endFight() {
  const f = FIGHT.sc.fight || {};
  const winText = tx(f.win && f.win.text) || (LANG === 'ar' ? 'انتهى القتال، وأنت واقف.' : 'The fight is over, and you are standing.');
  const box = $('#choices'); box.innerHTML = '';
  const body = $('#body');
  body.appendChild(el('p', 'prose outcome good', esc(winText)));
  FIGHT = null;
  drawFightBar();
  const next = (f.win && f.win.next) || FIGHT_SCENE_NEXT();
  const b = el('button', 'primary wide', esc(LANG === 'ar' ? 'واصل' : 'Continue'));
  b.onclick = () => go(next);
  box.appendChild(b);
}

let LAST_SCENE = null;
function FIGHT_SCENE_NEXT() { return (LAST_SCENE && (LAST_SCENE.onWin || LAST_SCENE.next)) || null; }
