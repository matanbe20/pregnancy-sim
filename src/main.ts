import '@fontsource/rubik/400.css';
import '@fontsource/rubik/500.css';
import '@fontsource/rubik/700.css';
import './ui/styles.css';
import { Engine, type View, type Look, type ScanPreset, crlCm } from './gl/Engine';
import { weekInfo, sizeAt, heartRate, TESTS, biometry } from './data/weeks';
import { fruitSvg } from './data/fruits';
import { ICONS } from './ui/icons';
import { Heartbeat } from './audio/heartbeat';
import {
  type Profile, type Status, loadProfile, saveProfile, statusFor, parseISO, toISO, today, addDays,
  lmpFromEdd, fmtDate, fmtDateLong, TRIMESTER_NAMES, MONTH_NAMES,
} from './core/pregnancy';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const qs = new URLSearchParams(location.search);

// --- state -------------------------------------------------------------------------
let profile: Profile | null = loadProfile();
let status: Status | null = profile ? statusFor(profile) : null;
let viewWeek = 20;
let view: View = (qs.get('view') as View) || 'womb';
const heart = new Heartbeat();

const engine = new Engine($('gl') as HTMLCanvasElement);
engine.look = (qs.get('look') as Look) || 'natural';
(window as unknown as { __app: unknown }).__app = { engine, setWeek: (w: number) => setWeek(w), setView: (v: View) => setView(v) };

// --- static bits -----------------------------------------------------------------------
document.querySelector('.brand-moon')!.innerHTML = ICONS.moon;
document.querySelector('.ob-art')!.innerHTML = ICONS.moon;
document.querySelectorAll<HTMLElement>('[data-icon]').forEach(el => (el.innerHTML = ICONS[el.dataset.icon as keyof typeof ICONS]));
$('btn-snap').innerHTML = ICONS.camera;
$('btn-reset').innerHTML = ICONS.reset;
$('btn-sound').innerHTML = ICONS.sound;
document.querySelector('#hr .beat')!.innerHTML = ICONS.heart;
const cycleSel = $<HTMLSelectElement>('in-cycle');
for (let c = 21; c <= 40; c++) cycleSel.add(new Option(`${c} ימים${c === 28 ? ' (ממוצע)' : ''}`, String(c), c === 28, c === 28));

// --- formatting --------------------------------------------------------------------------
function fmtLen(cm: number) {
  if (cm <= 0) return '—';
  if (cm < 0.1) return `${(cm * 10).toFixed(2).replace(/0$/, '')} מ״מ`;
  if (cm < 1) return `${Math.round(cm * 10)} מ״מ`;
  return `${cm < 10 ? cm.toFixed(1) : Math.round(cm)} ס״מ`;
}
function fmtWt(g: number, w: number) {
  if (w < 4) return '—';
  if (g < 1) return 'פחות מגרם';
  if (g < 1000) return `${Math.round(g)} גרם`;
  return `${(g / 1000).toFixed(g < 2000 ? 2 : 1)} ק״ג`;
}

// --- week rendering -----------------------------------------------------------------------
let lastFruit = '';
function renderWeek() {
  const w = viewWeek;
  const info = weekInfo(w);
  const wk = Math.floor(w);
  const day = Math.min(6, Math.round((w - wk) * 7));
  const gaDays = wk * 7 + day;
  $('wk-num').textContent = String(wk);
  $('wk-days').textContent = day ? `+${day}` : '';
  const tri = wk < 14 ? 1 : wk < 28 ? 2 : 3;
  $('wk-tri').textContent = TRIMESTER_NAMES[tri];
  $('wk-month').textContent = MONTH_NAMES[Math.min(9, Math.max(1, Math.ceil((gaDays + 1) / 30.4)))];
  $('wk-prog').style.width = `${Math.min(100, (gaDays / 280) * 100)}%`;

  const isNow = status && Math.abs(status.gaDays - gaDays) < 1;
  if (status) {
    const left = status.daysLeft;
    $('wk-due').innerHTML = left > 0
      ? `עוד <b>${left}</b> ימים · תאריך משוער <b>${fmtDateLong(status.edd)}</b>`
      : left === 0 ? `<b>היום התאריך המשוער!</b>` : `<b>${-left}</b> ימים אחרי התאריך המשוער`;
  } else {
    $('wk-due').innerHTML = 'מצב סיור · <b>הזיני תאריך וסת</b> כדי לראות את השבוע שלך';
  }
  $('tl-label').textContent = status ? (isNow ? 'זה השבוע שלך עכשיו' : `מציגה את שבוע ${wk}`) : 'גררי כדי לדפדף בין השבועות';
  const tb = $('btn-today');
  tb.hidden = !status || !!isNow;
  tb.innerHTML = `${ICONS.today}<span>חזרה לשבוע שלי</span>`;

  if (info.fruit !== lastFruit) {
    $('fruit').innerHTML = fruitSvg(info.fruit);
    lastFruit = info.fruit;
  }
  $('fruit-name').textContent = info.fruitName;
  const sz = sizeAt(w);
  $('st-len').textContent = w < 3 ? '—' : fmtLen(sz.lengthCm);
  $('st-len-note').textContent = w < 4 ? '' : sz.crownHeel ? 'ראש עד עקב' : 'ראש עד עכוז';
  $('st-wt').textContent = fmtWt(sz.weightG, w);
  $('st-hr').textContent = w >= 5.7 ? `~${Math.round(heartRate(w))}` : '—';

  $('wk-title').textContent = info.title;
  $('txt-baby').textContent = info.baby;
  $('txt-mom').textContent = info.mom;
  $('txt-tip').textContent = info.tip;
  $('tags').innerHTML = (info.tags ?? []).map(t => `<span>${t}</span>`).join('');

  const tests = TESTS.filter(t => wk >= t.from - 2 && wk <= t.to);
  $('tests').innerHTML = tests.length
    ? tests.map(t => {
      const soon = wk < t.from;
      return `<li class="${soon ? 'soon' : ''}"><div><b>${t.name}</b><small>${t.note}</small></div><span class="when">${soon ? 'בקרוב · ' : ''}שבוע ${t.from}–${t.to}</span></li>`;
    }).join('')
    : '<li><div>אין בדיקה שגרתית בשבועות האלה. המשיכי במעקב הרגיל.</div></li>';

  engine.week = Math.max(0.5, w);
  heart.bpm = heartRate(Math.max(w, 6));
}

function renderProfile() {
  const btn = $('btn-profile');
  if (status) btn.innerHTML = `${ICONS.calendar}<span>שבוע <b>${status.week}+${status.day}</b></span>`;
  else btn.innerHTML = `${ICONS.calendar}<span>הזנת תאריך</span>`;
  const dl = $('dates');
  const card = $('dates-card');
  if (profile && status) {
    const lmp = parseISO(profile.lmp)!;
    const shift = profile.cycle - 28;
    dl.innerHTML = `
      <dt>וסת אחרונה</dt><dd>${fmtDate(lmp)}</dd>
      <dt>הפריה משוערת</dt><dd>${fmtDate(addDays(lmp, 14 + shift))}</dd>
      <dt>סוף שליש ראשון</dt><dd>${fmtDate(addDays(lmp, 13 * 7 + 6 + shift))}</dd>
      <dt>סוף שליש שני</dt><dd>${fmtDate(addDays(lmp, 27 * 7 + 6 + shift))}</dd>
      <dt>תאריך לידה משוער</dt><dd><b>${fmtDate(status.edd)}</b></dd>`;
    $('btn-edit').innerHTML = `${ICONS.edit}<span>עדכון תאריכים</span>`;
    card.hidden = false;
  } else {
    dl.innerHTML = '';
    $('btn-edit').innerHTML = `${ICONS.calendar}<span>הזנת תאריך וסת אחרונה</span>`;
  }
}

function setWeek(w: number, fromSlider = false) {
  const before = viewWeek;
  viewWeek = Math.min(42.85, Math.max(0.5, w));
  // embryo ↔ fetus: the side-on and face-on home views differ
  if ((before < 10.5) !== (viewWeek < 10.5)) {
    engine.week = viewWeek;
    engine.resetCamera();
  }
  if (!fromSlider) $<HTMLInputElement>('slider').value = String(Math.max(1, viewWeek));
  renderWeek();
}

// --- views --------------------------------------------------------------------------------
const HINTS: Record<View, string> = {
  womb: 'גררי לסיבוב · צביטה או גלגלת לזום',
  belly: 'גררי כדי להסתובב סביב',
  scan: 'גררי ימינה ושמאלה לסיבוב המתמר, למעלה ולמטה לסריקה',
};
const hinted = new Set<View>();
function setView(v: View) {
  view = v;
  document.body.dataset.view = v;
  engine.setView(v);
  document.querySelectorAll<HTMLButtonElement>('.tabs button').forEach(b => b.setAttribute('aria-selected', String(b.dataset.view === v)));
  if (v === 'belly' && heart.on) toggleSound();
  if (!hinted.has(v)) {
    hinted.add(v);
    const h = $('hint');
    h.textContent = HINTS[v];
    h.classList.add('show');
    setTimeout(() => h.classList.remove('show'), 4200);
  }
  updateScanStatic();
}
document.querySelectorAll<HTMLButtonElement>('.tabs button').forEach(b => b.addEventListener('click', () => setView(b.dataset.view as View)));

function setLook(l: Look) {
  engine.look = l;
  document.querySelectorAll<HTMLButtonElement>('[data-look]').forEach(b => b.classList.toggle('on', b.dataset.look === l));
}
document.querySelectorAll<HTMLButtonElement>('[data-look]').forEach(b => b.addEventListener('click', () => setLook(b.dataset.look as Look)));

function setPreset(p: ScanPreset) {
  engine.scanPreset = p;
  engine.scanRot = 0;
  engine.scanOff = 0;
  document.querySelectorAll<HTMLButtonElement>('[data-preset]').forEach(b => b.classList.toggle('on', b.dataset.preset === p));
}
document.querySelectorAll<HTMLButtonElement>('[data-preset]').forEach(b => b.addEventListener('click', () => setPreset(b.dataset.preset as ScanPreset)));

$<HTMLInputElement>('xray').addEventListener('input', e => (engine.xray = +(e.target as HTMLInputElement).value));
$<HTMLInputElement>('slider').addEventListener('input', e => setWeek(+(e.target as HTMLInputElement).value, true));
$('btn-today').addEventListener('click', () => status && setWeek(status.weekFloat));
$('btn-reset').addEventListener('click', () => {
  if (view === 'scan') setPreset(engine.scanPreset);
  else engine.resetCamera();
});

function toggleSound() {
  if (heart.on) heart.stop();
  else heart.start();
  $('btn-sound').classList.toggle('on', heart.on);
  $('btn-sound').innerHTML = heart.on ? ICONS.sound : ICONS.sound;
}
$('btn-sound').addEventListener('click', toggleSound);

// scan view: dragging moves the probe
{
  const canvas = $('gl');
  let drag: { x: number; y: number } | null = null;
  canvas.addEventListener('pointerdown', e => {
    if (view !== 'scan') return;
    drag = { x: e.clientX, y: e.clientY };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', e => {
    if (!drag) return;
    engine.scanRot += (e.clientX - drag.x) * 0.006;
    engine.scanOff = Math.max(-0.7, Math.min(0.7, engine.scanOff + (e.clientY - drag.y) * 0.0025));
    drag = { x: e.clientX, y: e.clientY };
  });
  const end = () => (drag = null);
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
}

// --- bottom sheet ------------------------------------------------------------------------
{
  const grab = $('grab');
  let startY = 0, moved = false;
  grab.addEventListener('pointerdown', e => {
    startY = e.clientY;
    moved = false;
    grab.setPointerCapture(e.pointerId);
  });
  grab.addEventListener('pointermove', e => {
    if (!grab.hasPointerCapture(e.pointerId)) return;
    const dy = e.clientY - startY;
    if (Math.abs(dy) > 30 && !moved) {
      moved = true;
      document.body.classList.toggle('expanded', dy < 0);
      layoutSoon();
    }
  });
  grab.addEventListener('pointerup', () => {
    if (!moved) {
      document.body.classList.toggle('expanded');
      layoutSoon();
    }
  });
}

// --- layout: tell the engine which part of the canvas is actually visible --------------------
function layout() {
  engine.resize();
  // the engine works in canvas coordinates; on desktop the canvas starts after the side panel
  const c = $('gl').getBoundingClientRect();
  const r = $('stage').getBoundingClientRect();
  const top = r.top + 96;
  const bottom = r.bottom - 36;
  engine.viewRect = { x: r.left - c.left, y: top - c.top, w: r.width, h: Math.max(80, bottom - top) };
  updateScanStatic();
}
function layoutSoon() {
  layout();
  setTimeout(layout, 380);
}
addEventListener('resize', layout);

// --- HUD ----------------------------------------------------------------------------------
const NICE = [0.001, 0.002, 0.005, 0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50];
function fmtScale(cm: number) {
  if (cm < 0.1) return `${Math.round(cm * 10000)} מיקרון`;
  if (cm < 1) return `${+(cm * 10).toFixed(1)} מ״מ`;
  return `${cm} ס״מ`;
}
let hudTick = 0;
engine.onFrame = () => {
  // the mother's model may still be on its way when the belly view first opens
  document.body.classList.toggle('gl-loading', engine.waitingForModel);
  const info = engine.info;
  const hr = $('hr');
  const showHr = view !== 'belly' && info.stage === 3 && viewWeek >= 5.7;
  hr.style.visibility = showHr ? 'visible' : 'hidden';
  (hr.querySelector('.beat') as HTMLElement).style.transform = `scale(${1 + 0.3 * info.pulse})`;
  if (++hudTick % 10 === 0) {
    hr.querySelector('b')!.textContent = String(Math.round(info.bpm));
    if (view === 'womb') {
      // scale bar at the distance of the fetus
      const cam = engine.camera;
      const dist = cam.position.distanceTo(engine.controls.target);
      const pxPerUnit = $('gl').clientHeight / (2 * Math.tan((cam.fov * Math.PI) / 360) * dist);
      const pxPerCm = pxPerUnit / info.cmPerUnit;
      let best = NICE[0];
      for (const n of NICE) if (n * pxPerCm <= 110) best = n;
      const sc = $('scale');
      (sc.querySelector('i') as HTMLElement).style.width = `${Math.max(16, best * pxPerCm)}px`;
      sc.querySelector('span')!.textContent = fmtScale(best);
    }
    if (view === 'scan') updateScanText();
  }
};

// --- scan overlay -------------------------------------------------------------------------------
function updateScanStatic() {
  const ov = $('scan-overlay');
  if (view !== 'scan') return;
  const f = engine.info.fan;
  const st = $('stage').getBoundingClientRect();
  // the fan's outline and a depth ruler along its right edge, in stage coordinates
  const c = $('gl').getBoundingClientRect();
  const ax = f.x + c.left - st.left, ay = f.y + c.top - st.top;
  const pt = (a: number, r: number) => `${ax + Math.sin(a) * r},${ay + Math.cos(a) * r}`;
  let ticks = '';
  const depthCm = engine.info.scanDepthCm;
  const step = depthCm > 12 ? 2 : depthCm > 5 ? 1 : depthCm > 2 ? 0.5 : 0.2;
  for (let d = step; d < depthCm; d += step) {
    const r = (d / depthCm) * f.r;
    const [x, y] = pt(-f.half - 0.04, r).split(',').map(Number);
    const big = Math.abs(d / (step * 5) - Math.round(d / (step * 5))) < 1e-6;
    ticks += `<line x1="${x}" y1="${y}" x2="${x - (big ? 8 : 4)}" y2="${y}" stroke="#bbb" stroke-width="1"/>`;
    if (big) ticks += `<text x="${x - 10}" y="${y + 3}" fill="#bbb" font-size="9" text-anchor="end">${+d.toFixed(1)}</text>`;
  }
  ov.innerHTML = `<svg>${ticks}<circle cx="${ax}" cy="${ay - 6}" r="2.5" fill="#6cf"/></svg>
    <div class="tl" id="scan-tl"></div><div class="meas" id="scan-meas"></div>
    ${engine.info.stage < 3 ? '<div class="msg">עדיין מוקדם מדי לראות את ההריון באולטרסאונד. רואים רק את רירית הרחם המעובה.</div>' : ''}`;
  updateScanText();
}
function updateScanText() {
  const tl = document.getElementById('scan-tl');
  const ms = document.getElementById('scan-meas');
  if (!tl || !ms) return;
  const w = viewWeek;
  const wk = Math.floor(w), d = Math.min(6, Math.round((w - wk) * 7));
  const edd = status ? fmtDate(status.edd) : '—';
  tl.innerHTML = `<b>TISHA YERACHIM</b> · OB 2D<br>GA <b>${wk}w${d}d</b><br>EDD ${edd}<br>D ${engine.info.scanDepthCm.toFixed(1)} cm · FR 24 Hz`;
  let m = '';
  if (engine.info.stage === 3) {
    if (w < 13.5) m += `CRL ${(crlCm(w) * 10).toFixed(1)} mm<br>`;
    else {
      const b = biometry(w);
      m += `BPD ${b.bpd.toFixed(0)} mm<br>HC ${b.hc.toFixed(0)} mm<br>AC ${b.ac.toFixed(0)} mm<br>FL ${b.fl.toFixed(0)} mm<br>`;
    }
    if (w >= 5.7) m += `FHR ${Math.round(engine.info.bpm)} bpm`;
  }
  ms.innerHTML = m;
}

// --- snapshot ------------------------------------------------------------------------------
$('btn-snap').addEventListener('click', () => {
  engine.renderNow();
  const src = $('gl') as HTMLCanvasElement;
  const px = src.width / src.clientWidth;
  const vr = engine.viewRect;
  const pad = 30;
  const sx = Math.max(0, (vr.x) * px), sy = Math.max(0, (vr.y - 60) * px);
  const sw = Math.min(src.width - sx, vr.w * px), sh = Math.min(src.height - sy, (vr.h + 90) * px);
  const out = document.createElement('canvas');
  const scale = Math.max(1, 900 / sw);
  out.width = Math.round(sw * scale);
  const strip = 90;
  out.height = Math.round(sh * scale) + strip;
  const g = out.getContext('2d')!;
  g.fillStyle = '#fffaf7';
  g.fillRect(0, 0, out.width, out.height);
  g.drawImage(src, sx, sy, sw, sh, 0, 0, out.width, out.height - strip);
  g.fillStyle = '#5b2a4a';
  g.textAlign = 'center';
  g.direction = 'rtl';
  const wk = Math.floor(viewWeek), d = Math.min(6, Math.round((viewWeek - wk) * 7));
  g.font = '700 30px Rubik, sans-serif';
  g.fillText(`שבוע ${wk}${d ? '+' + d : ''} · בגודל של ${weekInfo(viewWeek).fruitName}`, out.width / 2, out.height - strip + 40);
  g.font = '400 18px Rubik, sans-serif';
  g.fillStyle = '#8d6c7c';
  g.fillText(`תשעה ירחים · ${fmtDate(today())}`, out.width / 2, out.height - strip + 70);
  void pad;
  const a = document.createElement('a');
  a.href = out.toDataURL('image/jpeg', 0.92);
  a.download = `week-${wk}.jpg`;
  a.click();
  toast('התמונה נשמרה');
});

let toastTimer = 0;
function toast(msg: string) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => t.classList.remove('show'), 2600);
}

// --- onboarding ----------------------------------------------------------------------------
let obMode: 'lmp' | 'edd' = 'lmp';
function openOnboard() {
  const m = $('onboard');
  m.hidden = false;
  // the modal covers the scene; don't spend the GPU drawing behind it
  engine.paused = true;
  const lmpIn = $<HTMLInputElement>('in-lmp');
  const eddIn = $<HTMLInputElement>('in-edd');
  const t = today();
  lmpIn.max = toISO(t);
  lmpIn.min = toISO(addDays(t, -301));
  eddIn.min = toISO(addDays(t, -21));
  eddIn.max = toISO(addDays(t, 300));
  if (profile) {
    lmpIn.value = profile.lmp;
    cycleSel.value = String(profile.cycle);
    eddIn.value = status ? toISO(status.edd) : '';
  }
  $('ob-err').textContent = '';
}
function setObMode(mode: 'lmp' | 'edd') {
  obMode = mode;
  document.querySelectorAll<HTMLButtonElement>('.ob-switch button').forEach(b => b.classList.toggle('on', b.dataset.mode === mode));
  $('f-lmp').hidden = mode !== 'lmp';
  $('f-edd').hidden = mode !== 'edd';
  $('f-cycle').hidden = mode !== 'lmp';
}
document.querySelectorAll<HTMLButtonElement>('.ob-switch button').forEach(b => b.addEventListener('click', () => setObMode(b.dataset.mode as 'lmp' | 'edd')));

$('ob-form').addEventListener('submit', e => {
  e.preventDefault();
  const err = $('ob-err');
  const cycle = +cycleSel.value || 28;
  let lmp: Date | null;
  if (obMode === 'lmp') {
    lmp = parseISO($<HTMLInputElement>('in-lmp').value);
    if (!lmp) return void (err.textContent = 'בחרי תאריך');
  } else {
    const edd = parseISO($<HTMLInputElement>('in-edd').value);
    if (!edd) return void (err.textContent = 'בחרי תאריך');
    lmp = lmpFromEdd(edd, 28);
  }
  const p: Profile = { lmp: toISO(lmp), cycle: obMode === 'lmp' ? cycle : 28 };
  const s = statusFor(p);
  if (!s || s.gaDays < 0) return void (err.textContent = 'התאריך הזה עוד לא הגיע');
  if (s.gaDays > 44 * 7) return void (err.textContent = 'התאריך רחוק מדי. בדקי שוב את השנה.');
  profile = p;
  status = s;
  saveProfile(p);
  $('onboard').hidden = true;
  engine.paused = false;
  renderProfile();
  setWeek(s.weekFloat);
  toast(s.week >= 1 ? `את בשבוע ${s.week}+${s.day} 💗` : 'ההריון רק מתחיל 💗');
});
$('ob-explore').addEventListener('click', () => {
  $('onboard').hidden = true;
  engine.paused = false;
  if (!profile) setWeek(20);
});
$('btn-profile').addEventListener('click', openOnboard);
$('btn-edit').addEventListener('click', openOnboard);

// --- start ----------------------------------------------------------------------------------
setObMode('lmp');
setLook(engine.look);
setPreset('profile');
renderProfile();
if (qs.has('week')) setWeek(+qs.get('week')!);
else if (status) setWeek(status.weekFloat);
else setWeek(20);
if (!profile && !qs.has('week')) openOnboard();
setView(view);
engine.resetCamera();
if (qs.get('ui') === '0') document.body.classList.add('no-ui');
layout();

// ?manual: no animation loop; frames are drawn on request with __app.render(t). Software-GL test browsers
// otherwise spend all their time rendering and stop responding.
if (qs.has('manual')) {
  Object.assign((window as unknown as { __app: object }).__app, {
    render: (t = 10, cam?: number[]) => {
      if (cam) {
        engine.camera.position.set(cam[0], cam[1], cam[2]);
        if (cam.length > 3) engine.controls.target.set(cam[3], cam[4], cam[5]);
      }
      engine.renderNow(t);
      return engine.renderNow(t) ? 'ok' : 'compiling';
    },
    bench: (n?: number) => engine.bench(n),
    stats: () => ({ budget: Math.round(engine.governor.budget), gpuMs: +engine.governor.gpuMs.toFixed(2), px: engine.renderer.getPixelRatio() }),
  });
  setTimeout(() => engine.renderNow(10), 50);
} else {
  const loop = () => {
    engine.frame();
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

engine.onReady = () => document.body.classList.remove('gl-loading');
engine.onLost = lost => {
  document.body.classList.toggle('gl-lost', lost);
  if (!lost) toast('הגרפיקה חזרה, ברזולוציה נמוכה יותר');
};

// ?stats: show the render budget and measured GPU time
if (qs.has('stats')) {
  const el = document.createElement('div');
  el.id = 'stats';
  document.body.append(el);
  setInterval(() => {
    const g = engine.governor;
    el.textContent = `${Math.round(g.budget / 1000)}k px · GPU ${g.gpuMs.toFixed(1)} ms · ${g.intervalMs.toFixed(0)} ms/frame`;
  }, 500);
}
