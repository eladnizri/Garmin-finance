'use strict';

/* =========================================================================
 * app.js — אפליקציית עמוד יחיד: בית · שינה · לב והתאוששות · פעילות.
 * מסתמך על common.js (C, avg, vals, fmt, shortDate,
 * longDate, minToHm, pearson, $).
 * ========================================================================= */

const state = { data: [], range: 30, page: 0 };
const charts = {};
/* Chart.defaults מוגדרים ב-common.js (מקור יחיד) */

/* קו סמן אנכי (crosshair) בגרירה על הגרף — תחושת "scrubbing" של Apple Health */
if (typeof Chart !== 'undefined') {
  Chart.register({
    id: 'crosshair',
    afterDraw(chart) {
      const act = chart.tooltip?.getActiveElements?.() || [];
      if (!act.length) return;
      const x = act[0].element.x, { top, bottom } = chart.chartArea, c = chart.ctx;
      c.save();
      c.beginPath(); c.moveTo(x, top); c.lineTo(x, bottom);
      c.lineWidth = 1; c.setLineDash([3, 3]);
      c.strokeStyle = 'rgba(43,58,51,.22)';
      c.stroke(); c.restore();
    },
  });
}

/* העדפת תנועה מופחתת — מדלגים על אנימציות (טבעת, ספירה עולה) */
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
/* דגל לדיכוי אנימציית כניסה של הגרפים בעת רינדור חוזר (שינוי טווח) */
let chartAnim = true;

/* רטט קליל למשוב מגע (במכשירים שתומכים) */
function haptic(ms = 8) { try { navigator.vibrate?.(ms); } catch {} }

/* =========================================================================
 * סט אייקוני קו אחיד — מחליף אימוג'י לאורך האפליקציה (מראה בוגר ועקבי)
 * ========================================================================= */
const ICONS = {
  moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
  heart: '<path d="M3 12h4l2-5 3 9 2-4h7"/>',
  hrv: '<path d="M2 12h3l2-6 3 12 2.5-8 2 5 2-3h3.5"/>',
  walk: '<path d="M13 4a2 2 0 1 0 0 .01M8.5 21l1.2-6.2 2.3 1.9V21M6 10l3.7-1 2 3.2 3.3.8"/>',
  home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  flame: '<path d="M12 3c1 3-2 4-2 7a2 2 0 0 0 4 0c2 2 3 3.5 3 6a5 5 0 0 1-10 0c0-4 3-6 5-13z"/>',
  scale: '<path d="M12 3v3M5 6h14l-2.5 7a4 4 0 0 1-9 0zM8 21h8"/>',
  lungs: '<path d="M12 4v9M8 8c-3 1-4 4-4 8a2 2 0 0 0 4 0zM16 8c3 1 4 4 4 8a2 2 0 0 1-4 0z"/>',
  dumbbell: '<path d="M6.5 6.5v11M17.5 6.5v11M4 9v6M20 9v6M6.5 12h11"/>',
  run: '<path d="M14 4a2 2 0 1 0 0 .01M6 21l3-5-2-3 1-4 4 2 2 3M9 13l-2 2"/>',
  bolt: '<path d="M13 3 5 13h6l-1 8 8-11h-6z"/>',
  yoga: '<path d="M12 5a2 2 0 1 0 0-.01M12 8v5M6 21l6-8 6 8M6 12l6 1 6-1"/>',
  trophy: '<path d="M7 4h10v4a5 5 0 0 1-10 0zM7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3M9 15h6M8 21h8M12 15v6"/>',
  chart: '<path d="M3 15l5-6 4 4 5-7 4 5"/><path d="M3 20h18"/>',
  alert: '<path d="M12 3 2 20h20zM12 9v5M12 17h.01"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="2.5"/>',
  bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10c1 1 1 2 1 3h6c0-1 0-2 1-3a6 6 0 0 0-4-10z"/>',
  stetho: '<path d="M5 3v5a4 4 0 0 0 8 0V3M9 16v-2M9 16a5 5 0 0 0 10 0v-2M19 12a2 2 0 1 0 0-.01"/>',
  gauge: '<path d="M12 13l4-3M4 18a9 9 0 1 1 16 0z"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 9h18M8 3v4M16 3v4"/>',
  vo2: '<path d="M12 21s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.5-7 10-7 10z"/>',
  drop: '<path d="M12 3s6 6 6 10a6 6 0 0 1-12 0c0-4 6-10 6-10z"/>',
  up: '<path d="M12 5v14M6 11l6-6 6 6"/>',
  down: '<path d="M12 19V5M6 13l6 6 6-6"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  profile: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  chartbars: '<path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/>',
  floors: '<path d="M3 20h4v-4h4v-4h4v-4h4V4"/>',
  bike: '<circle cx="5.5" cy="17.5" r="3.5"/><circle cx="18.5" cy="17.5" r="3.5"/><path d="M15 6a1 1 0 1 0 0-2 1 1 0 0 0 0 2zM12 17.5V14l-3-3 4-3 2 3h3"/>',
};
function icon(name, size = 18, cls = '') {
  return `<svg class="ic ${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;
}

/* =========================================================================
 * פרופיל אישי — מקומי בלבד (localStorage)
 * ========================================================================= */
const PROFILE_KEY = 'health_profile_v1';
let profile = {};
function loadProfile() {
  try { profile = JSON.parse(localStorage.getItem(PROFILE_KEY)) || {}; } catch { profile = {}; }
}
function saveProfileObj(p) { profile = p; try { localStorage.setItem(PROFILE_KEY, JSON.stringify(p)); } catch {} }
function goalSleep() { return profile.sleepGoal ? Number(profile.sleepGoal) : SLEEP_GOAL_HOURS; }
function goalSteps() { return profile.stepsGoal ? Number(profile.stepsGoal) : STEPS_GOAL; }
function goalStrength() { return profile.strengthGoal ? Number(profile.strengthGoal) : 3; }
function bmi() {
  const w = latestWeight()?.kg ?? profile.weightKg;
  if (!profile.heightCm || !w) return null;
  const h = profile.heightCm / 100;
  return w / (h * h);
}
function bmiCat(b) { return b < 18.5 ? 'תת-משקל' : b < 25 ? 'תקין' : b < 30 ? 'עודף' : 'השמנה'; }
/* דופק מקסימלי — עדיפות לערך אמיתי שהמשתמש הזין, אחרת הערכה 220 פחות גיל */
function maxHR() {
  if (profile.maxHrOverride) return Number(profile.maxHrOverride);
  return profile.age ? 220 - Number(profile.age) : null;
}
/* האם דופק המקס' הוא ערך אמיתי או הערכת גיל */
function maxHrIsReal() { return !!profile.maxHrOverride; }

/* =========================================================================
 * מעקב משקל — יומן מקומי בלבד (localStorage), הזנה ידנית שבועית
 * ========================================================================= */
const WEIGHT_KEY = 'weight_log_v1';
let weights = [];
function loadWeights() {
  try { weights = JSON.parse(localStorage.getItem(WEIGHT_KEY)) || []; } catch { weights = []; }
  if (!Array.isArray(weights)) weights = [];
  weights.sort((a, b) => a.date.localeCompare(b.date));
}
function saveWeights() { try { localStorage.setItem(WEIGHT_KEY, JSON.stringify(weights)); } catch {} }
function addWeight(date, kg) {
  const existing = weights.find(w => w.date === date);
  if (existing) existing.kg = kg; else weights.push({ date, kg });
  weights.sort((a, b) => a.date.localeCompare(b.date));
  saveWeights();
  // המשקל בפרופיל מתעדכן לשקילה האחרונה כדי ש-BMI והטופס יישארו מסונכרנים
  const last = latestWeight();
  if (last) saveProfileObj({ ...profile, weightKg: last.kg });
}
function latestWeight() { return weights.length ? weights[weights.length - 1] : null; }
/* השקילה הקרובה ביותר ל-days ימים אחורה (להשוואת מגמה) */
function weightAt(days) {
  if (!weights.length) return null;
  const target = new Date(latestWeight().date);
  target.setDate(target.getDate() - days);
  const targetISO = target.toISOString().slice(0, 10);
  let best = null;
  for (const w of weights) {
    if (w.date === latestWeight().date) continue;
    if (!best || Math.abs(new Date(w.date) - target) < Math.abs(new Date(best.date) - target)) best = w;
    if (w.date <= targetISO) best = w;
  }
  return best;
}

/* =========================================================================
 * מעקב אימוני כוח — זיהוי אוטומטי מהשעון + סימון ידני (localStorage)
 * ========================================================================= */
const STRENGTH_TYPES = new Set(['strength_training', 'hiit']); // נקודת הרחבה
const STRENGTH_KEY = 'strength_checks_v1';
let strengthChecks = {};
function loadStrength() {
  try { strengthChecks = JSON.parse(localStorage.getItem(STRENGTH_KEY)) || {}; } catch { strengthChecks = {}; }
  if (typeof strengthChecks !== 'object' || !strengthChecks) strengthChecks = {};
}
function saveStrength() { try { localStorage.setItem(STRENGTH_KEY, JSON.stringify(strengthChecks)); } catch {} }
/* התאריכים שבהם השעון תיעד אימון כוח */
function autoStrengthDates() {
  const set = new Set();
  for (const r of state.data)
    for (const w of (r.workouts || []))
      if (STRENGTH_TYPES.has(w.type_key)) set.add(r.date);
  return set;
}
function strengthDone(iso, auto) { return auto.has(iso) || strengthChecks[iso] === true; }
/* תחילת השבוע (ראשון) עבור תאריך נתון */
function weekStartISO(d) {
  const date = new Date(d);
  date.setDate(date.getDate() - date.getDay());
  return date.toISOString().slice(0, 10);
}


/* =========================================================================
 * עזרי נתונים
 * ========================================================================= */
function visibleRows() { return state.data; }

/* מדדים מצטברים (צעדים, קלוריות...) חלקיים עד סוף היום — אין לשפוט אותם באמצע היום */
const CUMULATIVE = new Set(['steps', 'calories', 'floors', 'intensity_min']);
const todayISO = () => new Date().toISOString().slice(0, 10);

/* הערך האחרון + היום שממנו נלקח — התאריך נחוץ כדי לתייג יום חריג */
function latestAt(key, within = 3) {
  let end = state.data.length - 1;
  if (CUMULATIVE.has(key) && state.data[end]?.date === todayISO()) end--;  // דילוג על היום החלקי
  for (let i = end; i >= Math.max(0, end - within + 1); i--) {
    const v = state.data[i]?.[key];
    if (v !== null && v !== undefined && v !== '') return { v, date: state.data[i].date };
  }
  return { v: null, date: null };
}
function latest(key, within = 3) { return latestAt(key, within).v; }
const lastRow = () => state.data[state.data.length - 1] || {};
function clamp(x, lo, hi) { return Math.max(lo, Math.min(hi, x)); }

/* =========================================================================
 * מנוע בסיס אישי וחריגות
 * הבסיס = ממוצע וסטיית תקן על 30 הימים האחרונים. הסטטוס נגזר מ-z-score,
 * כלומר "מה נורמלי *עבורך*" ולא מטבלת ייחוס כללית.
 * ========================================================================= */
const METRICS = {
  sleep_hours:  { label: 'שעות שינה', unit: 'שעות', dec: 1, goodUp: true,  color: C.blue,   emoji: '🌙' },
  sleep_score:  { label: 'ציון שינה', unit: '/100', dec: 0, goodUp: true,  color: C.blue,   emoji: '⭐' },
  rhr:          { label: 'דופק מנוחה', unit: 'bpm', dec: 0, goodUp: false, color: C.red,    emoji: '❤️' },
  hrv:          { label: 'HRV',        unit: 'ms',  dec: 0, goodUp: true,  color: C.green,  emoji: '💚' },
  stress_avg:   { label: 'רמת מתח',    unit: '/100', dec: 0, goodUp: false, color: C.orange, emoji: '🔥' },
  steps:        { label: 'צעדים',      unit: '',    dec: 0, goodUp: true,  color: C.violet, emoji: '👣' },
  spo2_avg:     { label: 'חמצן בדם',   unit: '%',   dec: 0, goodUp: true,  color: C.teal,   emoji: '🫁' },
  respiration_avg: { label: 'קצב נשימה', unit: 'נשימות/דק׳', dec: 1, goodUp: false, color: C.teal, emoji: '💨' },
};

/* ממוצע וסטיית תקן (אוכלוסייה) על ערכי מדד — משותף לבסיס האישי ולעקביות */
function stdev(rows, key) {
  const v = vals(rows, key);
  if (!v.length) return null;
  const mean = v.reduce((a, b) => a + b, 0) / v.length;
  const sd = Math.sqrt(v.reduce((a, b) => a + (b - mean) ** 2, 0) / v.length);
  return { mean, sd, n: v.length, min: Math.min(...v), max: Math.max(...v) };
}

function baselineOf(key) {
  let rows = state.data.slice(-30);
  // היום החלקי לא נכנס לבסיס של מדד מצטבר
  if (CUMULATIVE.has(key) && rows[rows.length - 1]?.date === todayISO()) rows = rows.slice(0, -1);
  // יום שתויג כחריג (טיסה, מחלה, אלכוהול) לא אמור להזיז את "הרגיל שלך"
  if (typeof isTagged === 'function') {
    const kept = rows.filter(r => !isTagged(r.date));
    if (kept.length >= 5) rows = kept;
  }
  // אם "הרגיל שלך" באמת השתנה (חזרה מחופשה, תקופת עומס), הבסיס נמדד מאז —
  // אחרת האפליקציה משווה אותך לתקופה שכבר לא רלוונטית ומתריעה לשווא
  if (typeof baselineCutoff === 'function') {
    const cut = baselineCutoff();
    if (cut) {
      const after = rows.filter(r => r.date >= cut);
      if (after.length >= 10) rows = after;
    }
  }
  const b = stdev(rows, key);
  return b && b.n >= 5 ? b : null;
}

/* מצב מדד מול הבסיס האישי: ok | normal | watch | alert */
function statusOf(key, value = null) {
  const def = METRICS[key];
  const at = value === null ? latestAt(key) : { v: value, date: null };
  const v = at.v, date = at.date;
  if (v === null || !def) return null;

  // ל-HRV מעדיפים את הטווח המאוזן שגרמין מחשב עבורך
  if (key === 'hrv') {
    const lo = latest('hrv_base_low', 7), hi = latest('hrv_base_high', 7);
    if (lo !== null && hi !== null) {
      if (v < lo) return { key, value: v, date, level: v < lo * 0.9 ? 'alert' : 'watch', text: 'מתחת לטווח המאוזן שלך', base: { lo, hi } };
      if (v > hi) return { key, value: v, date, level: 'ok', text: 'מעל הטווח המאוזן שלך', base: { lo, hi } };
      return { key, value: v, date, level: 'ok', text: 'בטווח המאוזן שלך', base: { lo, hi } };
    }
  }

  const b = baselineOf(key);
  if (!b || b.sd === 0) return { key, value: v, date, level: 'normal', text: 'אין עדיין בסיס להשוואה' };
  const z = (v - b.mean) / b.sd;
  const good = def.goodUp ? z : -z;   // z בכיוון החיובי עבור המדד
  let level, text;
  if (good >= 1) { level = 'ok'; text = 'טוב מהרגיל שלך'; }
  else if (good > -1) { level = 'normal'; text = 'בטווח הרגיל שלך'; }
  else if (good > -2) { level = 'watch'; text = 'מתחת לרגיל שלך'; }
  else { level = 'alert'; text = 'חריג מהרגיל שלך'; }
  return { key, value: v, date, level, text, z, base: b };
}

const LEVEL_LABEL = { ok: 'טוב', normal: 'רגיל', watch: 'לשים לב', alert: 'חריג' };

/* ערך + יחידה בתוך משפט: בלי רווח לפני "/100" ובלי לחזור על מילה שכבר בתווית */
function valueText(key, v) {
  const d = METRICS[key];
  const n = fmt(v, d.dec);
  if (!d.unit) return n;
  if (d.unit.startsWith('/')) return n + d.unit;
  if (d.label.includes(d.unit)) return n;
  return `${n} ${d.unit}`;
}

/* רק מה שבאמת חורג — ממוין לפי חומרה */
function anomalies() {
  const out = [];
  for (const key of ['sleep_hours', 'sleep_score', 'rhr', 'hrv', 'stress_avg', 'steps', 'spo2_avg']) {
    const s = statusOf(key);
    if (s && (s.level === 'watch' || s.level === 'alert')) out.push(s);
  }
  return out.sort((a, b) => (a.level === 'alert' ? -1 : 1) - (b.level === 'alert' ? -1 : 1));
}


/* =========================================================================
 * מסך הבית — ציון מרכזי
 * ========================================================================= */
function heuristicReadiness() {
  // כשיש מודל אישי, המשקלים נלמדו ממך ולא מנוסחה קבועה
  if (typeof weightedReadiness === 'function') {
    const w = weightedReadiness();
    if (w !== null) return w;
  }
  const recent = state.data.slice(-3);
  const parts = [];
  const s = avg(recent, 'sleep_score'); if (s !== null) parts.push({ w: .4, v: s });
  const st = avg(recent, 'stress_avg'); if (st !== null) parts.push({ w: .3, v: 100 - st });
  const hr = avg(recent, 'hrv'), hb = avg(state.data.slice(-30), 'hrv');
  if (hr !== null && hb) parts.push({ w: .2, v: clamp(50 + ((hr - hb) / hb) * 250, 0, 100) });
  const rr = avg(recent, 'rhr'), rb = avg(state.data.slice(-30), 'rhr');
  if (rr !== null && rb) parts.push({ w: .1, v: clamp(50 + ((rb - rr) / rb) * 400, 0, 100) });
  if (!parts.length) return null;
  const w = parts.reduce((a, p) => a + p.w, 0);
  return Math.round(parts.reduce((a, p) => a + p.w * p.v, 0) / w);
}

const READINESS_LEVEL = {
  READY: 'מוכן', LOW: 'נמוך', MODERATE: 'בינוני', HIGH: 'גבוה', PRIME: 'שיא',
};

/* המשוב המילולי הרשמי של גרמין (Training Readiness feedback) */
const READINESS_FEEDBACK = {
  READY_FOR_ACTION: 'מוכן לפעולה', GOOD_RECOVERY: 'התאוששות טובה',
  FIND_TIME_TO_RELAX: 'מצא זמן להירגע', FOCUS_ON_ENERGY_LEVELS: 'שים לב לרמות האנרגיה',
  EXCELLENT_RECOVERY: 'התאוששות מצוינת', WELL_RECOVERED: 'מאושש היטב',
  READY_FOR_THE_DAY: 'מוכן ליום', TAKE_ON_THE_DAY: 'קדימה, יום מוצלח',
  PRIMED_AND_READY: 'בכושר שיא ומוכן', READY_TO_GO: 'מוכן לצאת לדרך',
};

function verdictOf(score) {
  if (score >= 80) return 'מצוין — הגוף מאושש';
  if (score >= 65) return 'טוב — מוכנות סבירה';
  if (score >= 50) return 'בינוני — שווה לשים לב';
  return 'נמוך — עדיף יום התאוששות';
}

/* דרגת איכות (לצביעת המשפט) — בלי מספר, רק גוון */
function verdictLevel(score) {
  if (score >= 80) return 'good';
  if (score >= 65) return 'ok';
  if (score >= 50) return 'mid';
  return 'low';
}

/* צבע הטבעת לפי הציון */
function ringColor(score) {
  if (score >= 80) return getComputedStyle(document.documentElement).getPropertyValue('--ok').trim() || '#34d399';
  if (score >= 50) return getComputedStyle(document.documentElement).getPropertyValue('--primary-500').trim() || '#6ba3ff';
  return getComputedStyle(document.documentElement).getPropertyValue('--watch').trim() || '#fbbf24';
}
function ringSvg(score) {
  const r = 46, c = 2 * Math.PI * r;
  const col = ringColor(score);
  // מתחילים ריק (offset=c) ומאפשרים ל-CSS להנפיש עד היעד — ה-JS יעדכן ב-rAF
  const target = c * (1 - clamp(score, 0, 100) / 100);
  const start = REDUCED ? target : c;
  return `<svg width="104" height="104" viewBox="0 0 104 104">
    <circle class="ring-track" cx="52" cy="52" r="${r}" fill="none" stroke-width="9"/>
    <circle class="ring-val" cx="52" cy="52" r="${r}" fill="none" stroke="${col}" stroke-width="9" stroke-linecap="round"
      stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${start.toFixed(1)}"
      data-target="${target.toFixed(1)}" style="filter:drop-shadow(0 0 7px ${col}88)"/></svg>`;
}
/* ספירה עולה על מספר (מדלג בהעדפת תנועה מופחתת) */
/* טבעת מדד קטנה. grad=[var1,var2] גרדיאנט; fillPct=null → טבעת מלאה (דופק/HRV);
 * anomalous → הדגשה אדומה מסביב; uid → מזהה ייחודי לגרדיאנט. */
function miniRingSvg(grad, fillPct, anomalous, uid, size = 78) {
  const sw = 6, r = size / 2 - sw / 2 - 1, c = 2 * Math.PI * r, cc = size / 2;
  const c1 = cssVar(grad[0], '#4f8ef7'), c2 = cssVar(grad[1], '#7db4ff');
  const gid = `mg-${uid}`;
  const defs = `<defs><linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs>`;
  const alertCol = cssVar('--alert', '#fb7185');
  const halo = anomalous
    ? `<circle cx="${cc}" cy="${cc}" r="${size / 2 - 1.5}" fill="none" stroke="${alertCol}" stroke-width="2.5"
        style="filter:drop-shadow(0 0 6px ${alertCol}aa)"/>` : '';
  const track = `<circle class="ring-track" cx="${cc}" cy="${cc}" r="${r}" fill="none" stroke-width="${sw}"/>`;
  let arc, tick = '';
  if (fillPct === null) {
    arc = `<circle cx="${cc}" cy="${cc}" r="${r}" fill="none" stroke="url(#${gid})" stroke-width="${sw}"/>`;
  } else {
    const off = c * (1 - clamp(fillPct, 0, 100) / 100);
    const start = REDUCED ? off : c;
    arc = `<circle class="ring-val" cx="${cc}" cy="${cc}" r="${r}" fill="none" stroke="url(#${gid})" stroke-width="${sw}"
      stroke-linecap="round" transform="rotate(-90 ${cc} ${cc})" stroke-dasharray="${c.toFixed(1)}"
      stroke-dashoffset="${start.toFixed(1)}" data-target="${off.toFixed(1)}"/>`;
    tick = `<circle cx="${cc}" cy="${cc - r}" r="1.9" fill="var(--ink)" opacity=".45"/>`;
  }
  return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${defs}${halo}${track}${arc}${tick}</svg>`;
}

/* מדדי הטבעות הקטנות סביב המוכנות */
/* page numbers here must track the pager's DOM order: 0 בית, 1 כוח, 2 אירובי, 3 שינה ולב, 4 תובנות */
const DASH_METRICS = [
  { key: 'sleep_hours', page: 3, label: 'שינה', ico: 'moon', grad: ['--ring-sleep-1', '--ring-sleep-2'], fill: true,
    goal: () => goalSleep(), disp: v => fmt(v, 1), sub: 'ש׳' },
  { key: 'rhr', page: 3, label: 'דופק', ico: 'heart', grad: ['--ring-rhr-1', '--ring-rhr-2'], fill: false, disp: v => fmt(v), sub: 'bpm' },
  { key: 'hrv', page: 3, label: 'HRV', ico: 'hrv', grad: ['--ring-hrv-1', '--ring-hrv-2'], fill: false, disp: v => fmt(v), sub: 'ms' },
];
/* ברכה לפי שעת היום */
function greeting() { const h = new Date().getHours(); return h < 12 ? 'בוקר טוב' : h < 18 ? 'צהריים טובים' : 'ערב טוב'; }

/* פירוט שלבי השינה של הלילה האחרון + סיווג צבע לפי חלקם מסך השינה:
 * ירוק=תקין · צהוב=סביר · אדום=לא תקין. */
function sleepStages() {
  const deep = latest('deep_min', 5), light = latest('light_min', 5), rem = latest('rem_min', 5);
  if (deep == null && light == null && rem == null) return null;
  const total = (deep || 0) + (light || 0) + (rem || 0) || 1;
  const cls = (v, kind) => {
    if (v == null) return 'muted';
    const p = v / total * 100;
    if (kind === 'light') return (p >= 45 && p <= 65) ? 'ok' : (p >= 40 && p <= 72) ? 'watch' : 'alert';
    if (kind === 'deep') return p >= 15 ? 'ok' : p >= 10 ? 'watch' : 'alert';
    return p >= 18 ? 'ok' : p >= 13 ? 'watch' : 'alert'; // REM
  };
  return [
    { name: 'ע׳', v: deep, cls: cls(deep, 'deep') },
    { name: 'ק׳', v: light, cls: cls(light, 'light') },
    { name: 'R', v: rem, cls: cls(rem, 'rem') },
  ];
}

function renderDashboard() {
  const el = $('dashboard');

  const last = lastRow();
  const dateLine = last.date ? `${greeting()} · ${longDate(last.date)}` : greeting();

  const tiles = DASH_METRICS.map((m) => {
    const s = statusOf(m.key);
    const v = s ? s.value : latest(m.key);
    const level = s ? s.level : 'normal';
    const hasData = v !== null;
    const display = hasData ? m.disp(v) : '—';
    const cls = level === 'alert' ? 'alert' : level === 'watch' ? 'watch' : 'ok';

    const fillPct = (m.fill && hasData) ? clamp(v / m.goal() * 100, 0, 100) : null;
    const bar = fillPct !== null
      ? `<div class="stat-bar"><div class="stat-bar-fill" style="width:${fillPct}%"></div></div>`
      : '';

    const chipTxt = cls === 'ok' ? 'תקין' : cls === 'watch' ? 'שים לב' : 'חריג';
    const chipIcon = cls === 'ok' ? '↑' : cls === 'watch' ? '!' : '↓';
    const statusChip = hasData
      ? `<span class="stat-chip s-${cls}">${chipIcon} ${chipTxt}</span>` : '';
    const target = m.key === 'sleep_hours' ? 'data-flip' : `data-goto="${m.page}"`;

    return `<button class="stat-tile${hasData && level !== 'normal' ? ' t-' + cls : ''}" ${target} aria-label="${m.label}">
      <div class="stat-top">
        <span class="stat-ic-wrap">${icon(m.ico, 14)}</span>
        <span class="stat-lbl">${m.label}</span>
      </div>
      <div class="stat-val">${display}<span class="stat-unit">${m.sub}</span></div>
      ${statusChip}
      ${bar}
    </button>`;
  }).join('');

  el.innerHTML = `
    <div class="dash-greet">${dateLine}</div>
    <div class="dash-tiles">${tiles}</div>`;

  animateRings(el);
}

/* מפעיל את אנימציית המילוי של כל הטבעות (rAF → CSS transition) */
function animateRings(el) {
  requestAnimationFrame(() => {
    el.querySelectorAll('.ring-val[data-target]').forEach(c =>
      c.setAttribute('stroke-dashoffset', c.dataset.target));
  });
}

/* =========================================================================
 * חריגות
 * ========================================================================= */
function renderAnomalies() {
  const list = anomalies();
  const el = $('anomalies');
  if (!list.length) {
    el.innerHTML = `<div class="anom ok"><span class="anom-ic">${icon('check', 17)}</span>
      <span>כל המדדים <b>בטווח הרגיל שלך</b> בימים האחרונים.</span></div>`;
    return;
  }
  el.innerHTML = `<div class="anom-list">${list.map(s => {
    const d = METRICS[s.key];
    const base = s.base && s.base.mean !== undefined
      ? ` (הרגיל שלך: ${fmt(s.base.mean, d.dec)})` : '';
    // תיוג היום כחריג מוציא אותו מהבסיס האישי — אירוע חד-פעמי לא יעוות את הממוצע
    const tagged = typeof isTagged === 'function' && s.date && isTagged(s.date);
    const tag = s.date
      ? `<button class="anom-tag${tagged ? ' on' : ''}" data-anom-date="${s.date}"
           aria-label="תיוג היום כחריג">${tagged ? tagLabel(s.date) : '+ סיבה'}</button>`
      : '';
    return `<div class="anom ${s.level}"><span class="anom-ic">${icon(s.level === 'alert' ? 'alert' : 'eye', 17)}</span>
      <span><b>${d.label} ${valueText(s.key, s.value)}</b> — ${s.text}${base}.</span>${tag}</div>`;
  }).join('')}</div>`;
}

/* =========================================================================
 * כותרת-על לעמודי הפירוט
 * ========================================================================= */
const HRV_STATUS = { BALANCED: 'מאוזן', UNBALANCED: 'לא מאוזן', LOW: 'נמוך', POOR: 'ירוד' };
function hrvExtra() {
  const st = latest('hrv_status', 7), wk = latest('hrv_weekly_avg', 7);
  const parts = [];
  if (st && HRV_STATUS[st]) parts.push(`<div class="sh-extra">מצב HRV: ${HRV_STATUS[st]}</div>`);
  if (wk !== null) parts.push(`<div class="sh-extra">ממוצע שבועי ${fmt(wk)} ms</div>`);
  // HRV יורד עם הגיל — ההשוואה הנכונה היא לבסיס האישי, לא לטבלה כללית
  parts.push(`<div class="sh-extra" style="color:var(--muted)">HRV יורד עם הגיל — הבסיס האישי שלך הוא ההשוואה הנכונה</div>`);
  return parts.join('');
}
/* קטגוריית כושר כללית למבוגרים לפי דופק מנוחה (לא ייעוץ רפואי) */
function rhrCategory(v) {
  if (v == null) return null;
  if (v < 60) return 'מעולה';
  if (v < 70) return 'טוב';
  if (v < 80) return 'ממוצע';
  return 'גבוה';
}
function statHero(elId, key, extra = '') {
  const def = METRICS[key];
  const s = statusOf(key);
  const b = s && s.base && s.base.mean !== undefined ? s.base : null;
  const el = $(elId);
  if (!s) {
    el.innerHTML = `<div class="sh-label">${def.label}</div><div class="sh-val">—</div>
      <div class="sh-base">אין עדיין מספיק נתונים</div>`;
    return;
  }
  // סרגל: הטווח הרגיל + הסימון של הערך הנוכחי בתוכו
  let bar = '';
  const lo = s.base?.lo ?? (b ? b.mean - b.sd : null);
  const hi = s.base?.hi ?? (b ? b.mean + b.sd : null);
  if (lo !== null && hi !== null) {
    const min = Math.min(lo, s.value) - (hi - lo) * .6;
    const max = Math.max(hi, s.value) + (hi - lo) * .6;
    const pct = x => clamp(((x - min) / (max - min)) * 100, 0, 100);
    bar = `<div class="sh-bar">
      <i class="band" style="inset-inline-start:${pct(lo)}%;width:${pct(hi) - pct(lo)}%"></i>
      <i class="mark" style="inset-inline-start:calc(${pct(s.value)}% - 2px)"></i></div>
      <div class="sh-base">הטווח הרגיל שלך: ${fmt(lo, def.dec)}–${fmt(hi, def.dec)} ${def.unit}</div>`;
  }
  el.innerHTML = `
    <div class="sh-top">
      <div>
        <div class="sh-label">${def.label} · אחרון</div>
        <div class="sh-val">${fmt(s.value, def.dec)}<small>${def.unit}</small></div>
      </div>
      <div class="sh-right"><span class="d-status s-${s.level}">${LEVEL_LABEL[s.level]}</span>
        <div class="sh-base">${s.text}</div>${extra}</div>
    </div>${bar}`;
}

/* =========================================================================
 * גרפים
 * ========================================================================= */
function TT(labelFn) {
  const cb = { title: i => longDate(i[0].raw.iso) };
  if (labelFn) cb.label = labelFn;
  return {
    rtl: true, textDirection: 'rtl', backgroundColor: '#2f3d35', titleColor: '#ffffff',
    bodyColor: 'rgba(255,255,255,.82)', borderColor: 'transparent', borderWidth: 0, padding: 10,
    cornerRadius: 10, boxPadding: 4, titleFont: { weight: '700' },
    // קווים גזורים (ממוצע נע, יעד, טווח) חוזרים על מה שהנקודות כבר אומרות
    filter: i => !['ממוצע 7 ימים', 'יעד', 'טווח מאוזן'].includes(i.dataset.label)
      && !/^מגמת /.test(i.dataset.label),
    callbacks: cb,
  };
}
function opts(y = {}, labelFn, stacked) {
  return {
    responsive: true, maintainAspectRatio: false,
    animation: chartAnim ? undefined : false,
    interaction: { mode: 'index', intersect: false },
    plugins: { legend: { display: false }, tooltip: TT(labelFn) },
    scales: {
      x: { stacked: !!stacked, grid: { display: false }, ticks: { maxRotation: 0, autoSkip: true, maxTicksLimit: 6 } },
      y: Object.assign({ stacked: !!stacked, grid: { color: C.grid }, border: { display: false } }, y),
    },
  };
}
function make(id, cfg) { charts[id]?.destroy(); charts[id] = new Chart($(id), cfg); }
const points = (rows, key) => rows.map(r => ({ x: shortDate(r.date), y: r[key] ?? null, iso: r.date }));
const constLine = (rows, v, label, color, dash = [6, 5]) => ({
  label, data: rows.map(r => ({ x: shortDate(r.date), y: v, iso: r.date })),
  type: 'line', borderColor: color, borderWidth: 1.5, borderDash: dash, pointRadius: 0, fill: false,
});
function bar(rows, key, color) {
  return { data: points(rows, key), backgroundColor: color, borderRadius: 5, borderSkipped: false, maxBarThickness: 22 };
}
/* מילוי גרדיאנט אנכי מתחת לקו (מהצבע לשקוף) — מראה עשיר יותר ממילוי אחיד */
function gradFill(color) {
  return ctx => {
    const area = ctx.chart.chartArea;
    if (!area) return color + '20';
    const g = ctx.chart.ctx.createLinearGradient(0, area.top, 0, area.bottom);
    g.addColorStop(0, color + '55');
    g.addColorStop(1, color + '00');
    return g;
  };
}
/* נקודת סיום מודגשת — רק הנקודה האחרונה גלויה */
const ptLast = ctx => ctx.dataIndex === ctx.dataset.data.length - 1 ? 3.5 : 0;
function line(rows, key, color, filled = true) {
  return {
    data: points(rows, key), borderColor: color,
    backgroundColor: filled ? gradFill(color) : 'transparent',
    borderWidth: 2.5, pointRadius: ptLast, pointHoverRadius: 5,
    pointBackgroundColor: ctx => ctx.dataIndex === ctx.dataset.data.length - 1 ? cssVar('--ink', '#fff') : color,
    pointBorderColor: color, pointBorderWidth: 1.5,
    tension: .38, fill: filled, spanGaps: true,
  };
}
function maSeries(rows, key, win = 7) {
  const v = rows.map(r => r[key]);
  return v.map((_, i) => {
    const w = [];
    for (let j = Math.max(0, i - win + 1); j <= i; j++) {
      const x = v[j];
      if (x !== null && x !== undefined && !Number.isNaN(x)) w.push(x);
    }
    return w.length >= 3 ? w.reduce((a, b) => a + b, 0) / w.length : null;
  });
}
function maLine(rows, key) {
  const ma = maSeries(rows, key);
  return {
    label: 'ממוצע 7 ימים',
    data: rows.map((r, i) => ({ x: shortDate(r.date), y: ma[i], iso: r.date })),
    type: 'line', borderColor: C.ma, borderWidth: 2, borderDash: [5, 4],
    pointRadius: 0, pointHoverRadius: 0, tension: .4, fill: false, spanGaps: true,
  };
}
function legend(id, items) {
  $(id).innerHTML = items.map(([c, t]) => `<span><i style="background:${c}"></i>${t}</span>`).join('');
}

function renderCharts() {
  const rows = visibleRows();
  const labels = rows.map(r => shortDate(r.date));

  /* --- שינה --- */
  $('u-sleep').textContent = `יעד ${fmt(goalSleep(), Number.isInteger(goalSleep()) ? 0 : 1)} שעות`;
  legend('legend-sleep', [[C.blue, 'שעות שינה'], [C.ma, 'ממוצע נע 7 ימים']]);
  make('chart-sleep', {
    type: 'bar',
    data: { labels, datasets: [bar(rows, 'sleep_hours', C.blue), constLine(rows, goalSleep(), 'יעד', C.muted), maLine(rows, 'sleep_hours')] },
    options: opts({ beginAtZero: true, suggestedMax: 10 }, i => `שינה: ${fmt(i.raw.y, 1)} שעות`),
  });

  const stages = [['deep_min', 'עמוקה', C.blue], ['light_min', 'קלה', C.teal], ['rem_min', 'REM', C.violet]];
  legend('legend-stages', stages.map(s => [s[2], s[1]]));
  make('chart-stages', {
    type: 'bar',
    data: {
      labels, datasets: stages.map((s, i) => ({
        label: s[1], data: points(rows, s[0]), backgroundColor: s[2], stack: 'sleep',
        borderRadius: i === stages.length - 1 ? 5 : 0, borderSkipped: false,
        borderWidth: { top: 2, bottom: 0, left: 0, right: 0 }, borderColor: C.surface, maxBarThickness: 22,
      })),
    },
    options: opts({ beginAtZero: true, ticks: { callback: v => minToHm(v) } }, i => `${i.dataset.label}: ${minToHm(i.raw.y)} שעות`, true),
  });

  /* --- לב --- */
  const rhrCat = rhrCategory(latest('rhr'));
  $('u-rhr').textContent = rhrCat ? `bpm · ${rhrCat} (רמת כושר)` : 'bpm';
  legend('legend-rhr', [[C.red, 'דופק מנוחה'], [C.ma, 'ממוצע נע 7 ימים']]);
  make('chart-rhr', {
    type: 'line', data: { labels, datasets: [line(rows, 'rhr', C.red), maLine(rows, 'rhr')] },
    options: opts({ grace: '20%' }, i => `דופק מנוחה: ${fmt(i.raw.y)} bpm`),
  });

  // רצועת הטווח המאוזן של גרמין מאחורי גרף ה-HRV
  const bLo = latest('hrv_base_low', 7), bHi = latest('hrv_base_high', 7);
  const hasBand = bLo !== null && bHi !== null;
  const hrvSets = [];
  if (hasBand) {
    hrvSets.push(
      { label: 'טווח מאוזן', data: rows.map(r => ({ x: shortDate(r.date), y: bHi, iso: r.date })),
        type: 'line', borderColor: 'rgba(74,222,128,.30)', borderWidth: 1, borderDash: [4, 4],
        backgroundColor: 'rgba(74,222,128,.10)', pointRadius: 0, fill: '+1' },
      { label: 'טווח מאוזן', data: rows.map(r => ({ x: shortDate(r.date), y: bLo, iso: r.date })),
        type: 'line', borderColor: 'rgba(74,222,128,.30)', borderWidth: 1, borderDash: [4, 4],
        pointRadius: 0, fill: false },
    );
    $('u-hrv').textContent = `ms · טווח מאוזן ${bLo}–${bHi}`;
    legend('legend-hrv', [[C.green, 'HRV לילי'], ['rgba(74,222,128,.4)', 'הטווח המאוזן שלך'], [C.ma, 'ממוצע נע']]);
  } else {
    $('u-hrv').textContent = 'ms · ממוצע לילי';
    legend('legend-hrv', [[C.green, 'HRV לילי'], [C.ma, 'ממוצע נע 7 ימים']]);
  }
  // כשמוצגת רצועת הטווח המאוזן, הקו עצמו ללא מילוי — אחרת שני האזורים מתמזגים
  hrvSets.push(line(rows, 'hrv', C.green, !hasBand), maLine(rows, 'hrv'));
  make('chart-hrv', { type: 'line', data: { labels, datasets: hrvSets }, options: opts({ grace: '20%' }, i => `HRV: ${fmt(i.raw.y)} ms`) });

  renderChartTips();
}

/* =========================================================================
 * מסקנה מאוחדת לכל עמוד (מחליפה שלושה כרטיסי תובנה נפרדים)
 * ========================================================================= */
function verdictHtml(title, keys) {
  const lines = keys.map(key => {
    const s = statusOf(key);
    if (!s) return null;
    const d = METRICS[key];
    const color = s.level === 'alert' ? 'var(--alert)' : s.level === 'watch' ? 'var(--watch)' : s.level === 'ok' ? 'var(--ok)' : 'var(--muted)';
    return `<div class="vline"><span class="vdot" style="background:${color}"></span>
      <span><b>${d.label} ${valueText(key, s.value)}</b> — ${s.text}.</span></div>`;
  }).filter(Boolean);
  return lines.length ? `<div class="verdict-card"><h3>${title}</h3>${lines.join('')}</div>` : '';
}
function verdictCard(elId, title, keys) {
  $(elId).innerHTML = verdictHtml(title, keys);
}

/* =========================================================================
 * טיפים לשיפור — מוצגים רק מתחת לגרף שהמדד בו חורג (watch/alert).
 * statusOf כבר מקפל את כיוון "הטוב", כך ש-watch/alert תמיד = הצד הבעייתי.
 * ========================================================================= */
const TIPS = {
  sleep_hours: [
    'נסה להקדים את שעת השינה ב-30 דקות הערב — עקביות חשובה מרצף אחד ארוך.',
    'בלי מסכים בחצי השעה שלפני השינה — האור מעכב הירדמות.',
  ],
  sleep_score: [
    'הימנע מארוחה כבדה או אלכוהול ב-3 השעות שלפני השינה.',
    'חדר קריר וחשוך משפר את השינה העמוקה.',
  ],
  rhr: [
    'שתה יותר מים היום והסתפק באימון קל.',
    'דופק מנוחה מוגבר כמה ימים ברצף? ודא שאינך חולה ותן לגוף לנוח.',
  ],
  hrv: [
    '5 דקות נשימה איטית (4–6 נשימות בדקה) לפני השינה מעלות HRV.',
    'יום קל היום — עומס נוסף רק ירחיק את החזרה לטווח.',
  ],
  stress_avg: [
    'שלב הפסקות נשימה של דקה לאורך היום, לא רק בסופו.',
    'הליכה קצרה בחוץ מורידה מתח נמדד יותר מהפסקת מסך.',
  ],
  steps: [
    'פזר הליכות קצרות של 10 דקות — קל יותר מהשלמה בערב.',
    'רד תחנה מוקדם או חנה רחוק — צעדים סמויים מצטברים מהר.',
  ],
};
const CHART_TIPS = {
  'tip-sleep': 'sleep_hours', 'tip-stages': 'sleep_score', 'tip-rhr': 'rhr',
  'tip-hrv': 'hrv', 'tip-stress': 'stress_avg', 'tip-steps': 'steps',
};
function dayOfYear() {
  const now = new Date();
  return Math.floor((now - new Date(now.getFullYear(), 0, 0)) / 86400000);
}
function renderChartTips() {
  const rot = dayOfYear();
  for (const [slot, key] of Object.entries(CHART_TIPS)) {
    const el = $(slot);
    if (!el) continue;
    const s = statusOf(key);
    if (s && (s.level === 'watch' || s.level === 'alert') && TIPS[key]) {
      const tip = TIPS[key][rot % TIPS[key].length];
      el.innerHTML = `<div class="tip-strip ${s.level}"><span class="ts-ic">${icon('bulb', 16)}</span><span><b>טיפ:</b> ${tip}</span></div>`;
    } else {
      el.innerHTML = '';
    }
  }
}

/* =========================================================================
 * שיאים — שורה קומפקטית
 * ========================================================================= */
function extremeDay(rows, key, dir) {
  let best = null;
  for (const r of rows) {
    const v = r[key];
    if (v == null || Number.isNaN(v)) continue;
    if (!best || (dir === 'max' ? v > best.v : v < best.v)) best = { v, date: r.date };
  }
  return best;
}
function trailingStreak(rows, pred) {
  let n = 0;
  for (let i = rows.length - 1; i >= 0; i--) { if (pred(rows[i]) === true) n++; else break; }
  return n;
}
const recCard = (emoji, value, label) => `<div class="rec"><span>${emoji}</span><b>${value}</b><small>${label}</small></div>`;
function renderRecords(id, items) {
  const list = items.filter(Boolean);
  $(id).innerHTML = list.length ? `<div class="records">${list.join('')}</div>` : '';
}

/* =========================================================================
 * התאמה אישית — שינה
 * ========================================================================= */
const SLEEP_PREFS_KEY = 'sleep_prefs_v1';
const SLEEP_ORDER_KEY = 'sleep_order_v1';
const SLEEP_SECTIONS = [
  { key: 'sleep_hours', label: 'שעות שינה',   desc: 'גרף שעות שינה יומיות' },
  { key: 'stages',      label: 'שלבי שינה',   desc: 'גרף ופירוט שלבי שינה עמוקה / קלה / REM' },
  { key: 'breathing',   label: 'שינה ונשימה', desc: 'ניתוח רמת חמצן ואירועי נשימה' },
  { key: 'hrv',         label: 'לב ו-HRV',    desc: 'דופק מנוחה, שונות דופק ורזרבת לב' },
];
function loadSleepPrefs() {
  try {
    const s = localStorage.getItem(SLEEP_PREFS_KEY);
    const saved = s ? JSON.parse(s) : {};
    const defaults = { sleep_hours: true, stages: true, breathing: true, hrv: true };
    return Object.assign(defaults, saved);
  } catch { return { sleep_hours: true, stages: true, breathing: true, hrv: true }; }
}
function saveSleepPrefs(p) { try { localStorage.setItem(SLEEP_PREFS_KEY, JSON.stringify(p)); } catch {} }
function loadSleepOrder() {
  try {
    const saved = JSON.parse(localStorage.getItem(SLEEP_ORDER_KEY));
    if (Array.isArray(saved) && saved.length) {
      const keys = new Set(SLEEP_SECTIONS.map(s => s.key));
      const ordered = saved.filter(k => keys.has(k));
      const missing = SLEEP_SECTIONS.map(s => s.key).filter(k => !ordered.includes(k));
      return [...ordered, ...missing];
    }
  } catch {}
  return SLEEP_SECTIONS.map(s => s.key);
}
function saveSleepOrder(order) { try { localStorage.setItem(SLEEP_ORDER_KEY, JSON.stringify(order)); } catch {} }

function openSleepCustomize() {
  const prefs = loadSleepPrefs();
  let order = loadSleepOrder();
  const sectionMap = Object.fromEntries(SLEEP_SECTIONS.map(s => [s.key, s]));

  const modal = document.createElement('div');
  modal.className = 'modal';

  const buildRows = () => order.map((key, i) => {
    const s = sectionMap[key];
    if (!s) return '';
    return `<div class="cust-row" data-key="${key}">
      <div class="cust-order">
        <button class="cust-arrow" data-dir="-1" data-key="${key}" ${i === 0 ? 'disabled' : ''} aria-label="הזז למעלה">▲</button>
        <button class="cust-arrow" data-dir="1"  data-key="${key}" ${i === order.length - 1 ? 'disabled' : ''} aria-label="הזז למטה">▼</button>
      </div>
      <div class="plan-grouped-label">${s.label}<small>${s.desc}</small></div>
      <input type="checkbox" name="${key}" ${prefs[key] !== false ? 'checked' : ''}
        style="width:20px;height:20px;accent-color:var(--primary-500);">
    </div>`;
  }).join('');

  modal.innerHTML = `<div class="modal-backdrop"></div>
    <div class="modal-sheet">
      <div class="modal-head"><h2>התאמה אישית — שינה ולב</h2>
        <button class="close-btn" aria-label="סגירה">✕</button></div>
      <p class="cust-hint">סמן להצגה / הסתר. לחץ ▲▼ לשינוי סדר:</p>
      <div class="plan-grouped-list" id="sleep-cust-list">${buildRows()}</div>
      <div class="modal-actions">
        <button type="button" class="btn-primary" id="sleep-prefs-save">שמור</button>
      </div>
    </div>`;
  document.body.appendChild(modal);

  const list = modal.querySelector('#sleep-cust-list');
  const close = () => modal.remove();
  modal.querySelector('.close-btn').onclick = close;
  modal.querySelector('.modal-backdrop').onclick = close;

  list.addEventListener('click', e => {
    const btn = e.target.closest('.cust-arrow');
    if (!btn) return;
    const key = btn.dataset.key, dir = Number(btn.dataset.dir);
    const idx = order.indexOf(key);
    if (idx < 0) return;
    const swap = idx + dir;
    if (swap < 0 || swap >= order.length) return;
    [order[idx], order[swap]] = [order[swap], order[idx]];
    list.querySelectorAll('input[type=checkbox]').forEach(cb => { prefs[cb.name] = cb.checked; });
    list.innerHTML = buildRows();
    list.querySelectorAll('input[type=checkbox]').forEach(cb => { cb.checked = prefs[cb.name] !== false; });
  });

  modal.querySelector('#sleep-prefs-save').onclick = () => {
    const newPrefs = {};
    list.querySelectorAll('input[type=checkbox]').forEach(cb => { newPrefs[cb.name] = cb.checked; });
    saveSleepPrefs(newPrefs);
    saveSleepOrder(order);
    close();
    applySleepPrefs();
  };
}

function applySleepPrefs() {
  const prefs = loadSleepPrefs();
  const order = loadSleepOrder();
  // find the anchor: the fixed elements before the sections (sleep-rec, sleep-consistency header card)
  const page = document.querySelector('[data-title="שינה ולב"]');
  if (!page) return;
  // show/hide each wrapper
  SLEEP_SECTIONS.forEach(s => {
    const el = page.querySelector(`[data-sleep-sec="${s.key}"]`);
    if (el) el.style.display = prefs[s.key] !== false ? '' : 'none';
  });
  // reorder: move wrappers in stored order after the fixed top cards
  const anchor = $('sleep-consistency')?.parentElement; // the fixed section element
  if (!anchor) return;
  // find the last fixed node (sleep-consistency div itself, which is a direct child)
  const consistencyDiv = $('sleep-consistency');
  if (!consistencyDiv) return;
  let ref = consistencyDiv.nextSibling;
  // skip non-wrapper nodes before first section wrapper
  while (ref && !(ref.dataset && ref.dataset.sleepSec !== undefined) && !( ref.nodeType === 1 && ref.hasAttribute('data-sleep-sec'))) {
    if (ref.nodeType === 1 && ref.hasAttribute('data-sleep-sec')) break;
    ref = ref.nextSibling;
  }
  // append wrappers in order after consistencyDiv
  for (const key of order) {
    const el = page.querySelector(`[data-sleep-sec="${key}"]`);
    if (el) page.appendChild(el);
  }
}

/* =========================================================================
 * המלצת שינה — כשממוצע השינה מתחת ליעד, ממליץ להקדים את שעת השינה
 * ========================================================================= */
function renderSleepRec() {
  const el = $('sleep-rec');
  const recent = state.data.slice(-7);
  const avgSleep = avg(recent, 'sleep_hours');
  const goal = goalSleep();
  if (avgSleep === null || avgSleep >= goal - 0.3) { el.innerHTML = ''; return; }
  const gapMin = Math.round((goal - avgSleep) * 60);
  el.innerHTML = `<div class="insight"><span class="i-ic">${icon('moon', 19)}</span>
    <p><b>חוסר שינה:</b> ממוצע ${fmt(avgSleep, 1)} שעות בשבוע האחרון, מתחת ליעד ${fmt(goal, Number.isInteger(goal) ? 0 : 1)}.
    נסה להקדים את שעת השינה בכ-<b>${gapMin} דקות</b> — עקביות חשובה יותר מלילה בודד ארוך.</p></div>`;
}

/* =========================================================================
 * עקביות שינה — סדירות משך השינה (שונות נמוכה = עקבי יותר)
 * ========================================================================= */
function renderSleepConsistency() {
  const el = $('sleep-consistency');
  const b = stdev(state.data.slice(-14), 'sleep_hours');
  if (!b || b.n < 7 || b.mean === 0) { el.innerHTML = ''; return; }
  const cv = b.sd / b.mean;               // מקדם שונות
  const score = Math.round(clamp(100 - cv * 100 * 2.2, 0, 100));
  const label = score >= 85 ? 'מעולה' : score >= 70 ? 'טובה' : score >= 50 ? 'בינונית' : 'משתנה';
  const note = score >= 70
    ? 'שעות השינה שלך יציבות — השעון הביולוגי מודה לך.'
    : 'שעות השינה משתנות מלילה ללילה — עקביות חשובה יותר מרצף ארוך בודד.';
  el.innerHTML = `<article class="card"><div class="card-head"><h2>עקביות שינה</h2>
    <span class="unit">14 ימים אחרונים</span></div>
    <div class="sh-top"><div><div class="sh-val">${score}<small>/100</small></div>
      <div class="sh-base">${note}</div></div>
      <div class="sh-right"><span class="d-status s-${score >= 70 ? 'ok' : score >= 50 ? 'normal' : 'watch'}">${label}</span></div></div></article>`;
}

/* =========================================================================
 * ניתוח שלבי השינה — למה חריגה משפיעה ואיך לשפר (מתחת לגרף השלבים)
 * ========================================================================= */
const STAGE_TEXT = {
  deep: {
    name: 'שינה עמוקה',
    lowImpact: 'שינה עמוקה משקמת את הגוף — מחסור בה פוגע בהתאוששות הפיזית, במערכת החיסון ובתחושת הרעננות בבוקר.',
    lowImprove: 'חדר קריר וחשוך, הימנעות מאלכוהול ומארוחה כבדה בערב, ופעילות גופנית במהלך היום — כולם מגבירים שינה עמוקה.',
  },
  rem: {
    name: 'שנת REM',
    lowImpact: 'שנת REM חיונית לזיכרון, ללמידה ולוויסות רגשי — מחסור בה משפיע על ריכוז ועל מצב הרוח.',
    lowImprove: 'שעת שינה קבועה, שינה מספקת (7–8 שעות) והימנעות מאלכוהול — מאריכים את מחזורי ה-REM לפנות בוקר.',
  },
  light: {
    name: 'שינה קלה',
    highImpact: 'חלק גבוה מדי של שינה קלה מעיד על שינה מקוטעת — פחות שינה עמוקה ו-REM, ולכן פחות שיקום למרות הזמן במיטה.',
    highImprove: 'שגרת ערב רגועה, פחות קפאין אחרי הצהריים וסביבת שינה שקטה — מפחיתים יקיצות ומעמיקים את השינה.',
    lowImpact: 'חלק נמוך מהרגיל של שינה קלה — בדרך כלל לא מדאיג, אך שווה מעקב אם הוא מלווה בעייפות.',
    lowImprove: 'שמור על עקביות בשעות השינה.',
  },
};
function stageEntry(stage, dir, sev) {
  const t = STAGE_TEXT[stage];
  return {
    sev, name: t.name,
    headline: dir === 'low' ? 'מתחת לטווח הבריא' : 'גבוהה מהטווח הבריא',
    impact: dir === 'low' ? t.lowImpact : t.highImpact,
    improve: dir === 'low' ? t.lowImprove : t.highImprove,
  };
}
function renderSleepAnalysis() {
  const el = $('stages-analysis');
  const deep = latest('deep_min', 5), light = latest('light_min', 5), rem = latest('rem_min', 5);
  if (deep == null && light == null && rem == null) { el.innerHTML = ''; return; }
  const total = (deep || 0) + (light || 0) + (rem || 0) || 1;
  const pct = v => v / total * 100;
  const items = [];
  if (deep != null && pct(deep) < 15) items.push(stageEntry('deep', 'low', pct(deep) < 10 ? 'alert' : 'watch'));
  if (rem != null && pct(rem) < 18) items.push(stageEntry('rem', 'low', pct(rem) < 13 ? 'alert' : 'watch'));
  if (light != null) {
    const p = pct(light);
    if (p > 65) items.push(stageEntry('light', 'high', p > 72 ? 'alert' : 'watch'));
    else if (p < 45) items.push(stageEntry('light', 'low', p < 40 ? 'alert' : 'watch'));
  }
  if (!items.length) {
    el.innerHTML = `<div class="anom ok"><span class="anom-ic">${icon('check', 17)}</span>
      <span>חלוקת שלבי השינה שלך <b>מאוזנת</b> — עמוקה, קלה ו-REM בטווח הבריא.</span></div>`;
    return;
  }
  el.innerHTML = `<article class="card"><div class="card-head"><h2>ניתוח שלבי השינה</h2>
    <span class="unit">מהלילה האחרון</span></div>
    ${items.map(it => `<div class="sa-item ${it.sev}">
      <div class="sa-head"><span class="sa-dot"></span><b>${it.name}</b> — ${it.headline}</div>
      <div class="sa-row"><span class="sa-k">למה זה משפיע</span><p>${it.impact}</p></div>
      <div class="sa-row"><span class="sa-k">איך לשפר</span><p>${it.improve}</p></div>
    </div>`).join('')}</article>`;
}

/* =========================================================================
 * כרטיסים ייעודיים לנתונים החדשים (מוסתרים כשאין נתון)
 * ========================================================================= */
function renderBreathing() {
  const spo2 = latest('spo2_avg', 5), resp = latest('respiration_avg', 5), lowO2 = latest('spo2_low', 5);
  const el = $('sleep-breathing');
  if (spo2 === null && resp === null) { el.innerHTML = ''; return; }
  const rows = [];
  if (spo2 !== null) rows.push(`<li><span class="r-ic">${icon('drop', 18)}</span>
    <span><span class="r-name">רוויון חמצן ממוצע</span>${lowO2 !== null ? `<br><span class="r-sub">שפל ${lowO2}%</span>` : ''}</span>
    <span class="r-val">${fmt(spo2)}<small>%</small></span></li>`);
  if (resp !== null) rows.push(`<li><span class="r-ic">${icon('lungs', 18)}</span>
    <span class="r-name">קצב נשימה בשינה</span>
    <span class="r-val">${fmt(resp, 1)}<small>נשימות/דק׳</small></span></li>`);
  el.innerHTML = `<article class="card"><div class="card-head"><h2>נשימה וחמצן בלילה</h2>
    <span class="unit">מהמדידה האחרונה</span></div><ul class="rows">${rows.join('')}</ul></article>`;
}


/* =========================================================================
 * ניתוח ריצות — סיווג לפי אזור מאמץ, השוואה בין ריצות, וגרף שיפור.
 * הסיווג נשען על הדופק הממוצע מול אזורי Karvonen האישיים; אינטרוולים
 * אי-אפשר לגזור מדופק ממוצע (הם ממוצעים כמו טמפו) ולכן מתויגים ידנית.
 * ========================================================================= */
const RUN_TAGS_KEY = 'run_tags_v1';
let runTags = {};
function loadRunTags() {
  try { runTags = JSON.parse(localStorage.getItem(RUN_TAGS_KEY)) || {}; } catch { runTags = {}; }
  if (typeof runTags !== 'object' || !runTags) runTags = {};
}
function saveRunTags() { try { localStorage.setItem(RUN_TAGS_KEY, JSON.stringify(runTags)); } catch {} }
/* מזהה יציב לריצה — אין activityId בנתונים, אז תאריך + סדר ביום */
const runId = (date, i) => `${date}#${i}`;

/* --- ריצות היסטוריות מייצוא הבריאות של האייפון ---
 * הן חיות מחוץ ל-health.json בכוונה: הן מכסות רק ימי ריצה מפוזרים, ואם היו
 * נכנסות כשורות רגילות כל גרפי השינה והלב היו נמתחים על שנים עם ימים ריקים.
 * שני מקורות — data/runs_history.json שנשמר בריפו (זמין בכל מכשיר), ו-
 * localStorage מייבוא שנעשה בטלפון עצמו. */
const RUN_HIST_KEY = 'runs_history_v1';
let runHistLocal = [];

function loadRunHistory() {
  try { runHistLocal = JSON.parse(localStorage.getItem(RUN_HIST_KEY)) || []; } catch { runHistLocal = []; }
  if (!Array.isArray(runHistLocal)) runHistLocal = [];
}
function saveRunHistory() { try { localStorage.setItem(RUN_HIST_KEY, JSON.stringify(runHistLocal)); } catch {} }

function historyRuns() {
  return runHistLocal
    .filter(r => r?.date && r.km && r.minutes)
    .map(r => ({ ...r, type: 'ריצה', type_key: 'running' }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

/* ימים שכבר יש בהם ריצה מהגרמין — הגרמין תמיד מנצח, הוא מפורט יותר */
function garminRunDates() {
  const s = new Set();
  for (const row of state.data)
    for (const w of (row.workouts || [])) if (w.type_key === 'running') s.add(row.date);
  return s;
}

const RUN_TYPES = {
  intervals: { label: 'אינטרוולים', color: C.red },
  tempo:     { label: 'טמפו',       color: C.orange },
  volume:    { label: 'נפח',        color: C.blue },
  easy:      { label: 'קלה',        color: C.green },
};
const RUN_ORDER = ['intervals', 'tempo', 'volume', 'easy'];

/* ספי הסיווג — ניתנים לכוונון בהגדרות, כי מה שנחשב "טמפו" משתנה מרץ לרץ.
 * tempoPct הוא אחוז מרזרבת הדופק (Karvonen), לא מהדופק המקסימלי. */
const RUN_RULES_DEFAULT = { tempoPct: 70, volumeKm: 3, intervalSpread: 0 };
const runRules = () => ({
  tempoPct: profile.runTempoPct || RUN_RULES_DEFAULT.tempoPct,
  volumeKm: profile.runVolumeKm || RUN_RULES_DEFAULT.volumeKm,
  intervalSpread: profile.runIntervalSpread || RUN_RULES_DEFAULT.intervalSpread,
  maxHr: maxHR(),
});

/* עוצמת המאמץ באחוזים מרזרבת הדופק. נופל לאחוז מהדופק המקסימלי
 * כשאין דופק מנוחה — פחות מדויק, אבל עדיף על כלום. */
function runIntensity(bpm, mh = maxHR()) {
  if (!mh || !bpm) return null;
  const rest = Math.round(baselineOf('rhr')?.mean ?? latest('rhr') ?? 0) || null;
  return rest ? (bpm - rest) / (mh - rest) * 100 : bpm / mh * 100;
}
/* אזור מאמץ (1–5) — אותו חישוב שמוצג בכרטיס אזורי הדופק */
function hrZoneOf(bpm) {
  const pct = runIntensity(bpm);
  if (pct === null) return null;
  if (pct < 60) return 1;
  if (pct < 70) return 2;
  if (pct < 80) return 3;
  if (pct < 90) return 4;
  return 5;
}

/* סדר ההכרעה: תיוג ידני ← פער דופק ← עוצמה ← מרחק ← קלה */
function classifyRun(r, rules = runRules()) {
  if (runTags[r.id] === 'intervals') return 'intervals';
  // באינטרוולים הדופק מזנק ונופל, ולכן הפער בין המקסימלי לממוצע גדול
  if (rules.intervalSpread && r.max_hr && r.avg_hr
      && r.max_hr - r.avg_hr >= rules.intervalSpread) return 'intervals';
  const pct = runIntensity(r.avg_hr, rules.maxHr);
  if (pct !== null && pct >= rules.tempoPct) return 'tempo';
  return (r.km || 0) >= rules.volumeKm ? 'volume' : 'easy';
}

/* יעילות אירובית — מטרים לדקה לכל פעימה. עולה = משתפר. */
function runEff(r) {
  if (!r.km || !r.minutes || !r.avg_hr) return null;
  return (r.km * 1000 / r.minutes) / r.avg_hr;
}
/* קצב בשניות לק״מ — מהגרמין אם קיים, אחרת מחושב ממרחק וזמן */
function runPace(r) {
  if (r.pace_s) return r.pace_s;
  if (r.km && r.minutes) return Math.round(r.minutes * 60 / r.km);
  return null;
}
const paceTxt = s => s == null ? '—' : `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;

/* תאריך עם שנה כשצריך. רוב האפליקציה מציגה חודשיים אחורה ולכן d.m מספיק לה,
 * אבל היסטוריית הריצות והאימונים נמתחת על שנים — ושם "4.9" דו־משמעי. */
function shortDateY(iso) {
  const y = iso.slice(0, 4);
  return y === todayISO().slice(0, 4) ? shortDate(iso) : `${shortDate(iso)}.${y.slice(2)}`;
}
const longDateY = iso => `יום ${SHORT_DAY_NAMES[new Date(`${iso}T12:00:00`).getDay()]}, ${shortDateY(iso)}`;

/* כל הריצות בטווח המוצג, הישן→חדש, עם סיווג ומדדים גזורים */
function runsInRange() {
  const rows = visibleRows();
  const out = [];
  for (const row of rows) {
    (row.workouts || []).forEach((w, i) => {
      if (w.type_key !== 'running') return;
      out.push({ ...w, date: row.date, id: runId(row.date, i) });
    });
  }
  // הריצות המיובאות קודמות לחלון של הגרמין, ולכן נכנסות רק כשמציגים את הכל
  const from = state.range === 'all' ? '0000-00-00' : (rows[0]?.date || '9999-99-99');
  const taken = garminRunDates();
  historyRuns().forEach(h => {
    if (h.date < from || taken.has(h.date)) return;
    out.push({ ...h, id: `hist#${h.date}#${Math.round(h.km * 10)}` });
  });
  out.sort((a, b) => a.date.localeCompare(b.date));
  for (const r of out) {
    r.pace = runPace(r); r.eff = runEff(r); r.kind = classifyRun(r);
    r.real = isRealRun(r);
  }
  return out;
}

/* חימומים, ריצות שנקטעו והליכות שנרשמו כריצה מעוותות כל ממוצע וכל מגמה.
 * הן נשארות ברשימת ההיסטוריה, מעומעמות, אבל אינן נכנסות לניתוח. */
const RUN_MIN_KM = 1, RUN_MAX_PACE = 480;   // 8:00 דק׳/ק״מ
const isRealRun = r => (r.km || 0) >= RUN_MIN_KM && r.pace != null && r.pace <= RUN_MAX_PACE;

const RUN_HIST_SHOWN = 15;   // כמה ריצות נפרשות לפני "הצגת נוספות"
let runHistOpen = false;
let runChartKind = 'all';    // מסנן סוג הריצה בגרף ההשתפרות

function goalRunKm() { return profile.runGoalKm ? Number(profile.runGoalKm) : null; }
function goalRunPace() { return profile.runGoalPace ? Number(profile.runGoalPace) : null; }

/* כל הריצות שקיימות, בלי תלות בטווח המוצג — בסיס לתצוגה המקדימה בהגדרות.
 * בלי kind: הוא נקבע שם מול ספים שהמשתמש עוד מקליד. */
function allRuns() {
  const out = [];
  for (const row of state.data)
    (row.workouts || []).forEach((w, i) => {
      if (w.type_key === 'running') out.push({ ...w, date: row.date, id: runId(row.date, i) });
    });
  const taken = garminRunDates();
  for (const h of historyRuns())
    if (!taken.has(h.date)) out.push({ ...h, id: `hist#${h.date}#${Math.round(h.km * 10)}` });
  for (const r of out) { r.pace = runPace(r); r.real = isRealRun(r); }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

/* כמה ריצות יש בכלל, בלי קשר לטווח המוצג */
function totalRunCount() {
  let n = 0;
  for (const row of state.data) for (const w of (row.workouts || [])) if (w.type_key === 'running') n++;
  const taken = garminRunDates();
  for (const h of historyRuns()) if (!taken.has(h.date)) n++;
  return n;
}

/* =========================================================================
 * renderSports — ניתוח אירובי לכל ספורט שאינו ריצה: שחייה, רכיבה, הליכה וכד'.
 * מציג כרטיס נפרד לכל ספורט עם: אחרון, היסטוריה, גרף נפח שבועי.
 * ========================================================================= */

// ספורטים שיש להם ניתוח כרטיס — ריצה מקבל כרטיס נפרד ב-renderRuns
const SPORT_CARDS = [
  { key: 'swimming',  label: 'שחייה',   icon: 'swim',    typeKeys: ['lap_swimming', 'open_water_swimming'], unit: 'מ׳', hasKm: true, meters: true },
  { key: 'cycling',   label: 'רכיבה',   icon: 'bike',    typeKeys: ['cycling', 'road_biking', 'mountain_biking', 'indoor_cycling', 'virtual_ride', 'recumbent_cycling', 'gravel_cycling'], unit: 'ק״מ', hasKm: true  },
  { key: 'walking',   label: 'הליכה',   icon: 'walk',    typeKeys: ['walking', 'hiking'],                  unit: 'ק״מ', hasKm: true  },
  { key: 'pilates',   label: 'פילאטיס', icon: 'yoga',    typeKeys: ['pilates', 'yoga', 'fitness_equipment', 'strength_training', 'indoor_cardio'], unit: 'דק׳', hasKm: false },
];

function workoutsForSport(sport) {
  const out = [];
  for (const row of visibleRows()) {
    (row.workouts || []).forEach((w, i) => {
      if (sport.typeKeys.includes(w.type_key))
        out.push({ ...w, date: row.date, _idx: i });
    });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

function renderSportCard(sport, container) {
  const workouts = workoutsForSport(sport);
  if (!workouts.length) {
    container.innerHTML = '';
    return;
  }

  const last = workouts[workouts.length - 1];
  const prev = workouts.slice(0, -1).reverse().find(w => w.type_key === last.type_key) || workouts[workouts.length - 2];

  const dispKm = (km) => sport.meters ? Math.round(km * 1000) : km;
  const unit = sport.unit || 'ק״מ';

  // השוואה לאימון קודם
  let cmpHtml = '';
  if (prev) {
    const bits = [];
    if (sport.hasKm && last.km && prev.km) {
      const d = dispKm(last.km) - dispKm(prev.km);
      const threshold = sport.meters ? 25 : 0.1;
      if (Math.abs(d) >= threshold) bits.push(`${d > 0 ? '+' : ''}${sport.meters ? Math.round(d) : fmt(d, 1)} ${unit} מאימון קודם`);
    }
    if (!sport.hasKm && last.minutes && prev.minutes) {
      const d = last.minutes - prev.minutes;
      if (Math.abs(d) >= 2) bits.push(`${d > 0 ? '+' : ''}${Math.round(d)} דק׳ מאימון קודם`);
    }
    if (last.avg_hr && prev.avg_hr) {
      const d = last.avg_hr - prev.avg_hr;
      if (Math.abs(d) >= 2) bits.push(`דופק ${d < 0 ? 'נמוך' : 'גבוה'} ב-${Math.abs(d)}`);
    }
    if (bits.length) cmpHtml = `<p class="run-cmp">מול האימון הקודם (${shortDateY(prev.date)}): ${bits.join(' · ')}.</p>`;
  }

  // כרטיס האחרון
  const lastBits = [];
  if (sport.hasKm && last.km)      lastBits.push(`${sport.meters ? Math.round(dispKm(last.km)) : fmt(last.km, 2)} ${unit}`);
  if (last.minutes)                 lastBits.push(`${last.minutes} דק׳`);
  if (last.avg_hr)                  lastBits.push(`דופק ${last.avg_hr}`);
  if (last.pace_s && sport.hasKm && !sport.meters) lastBits.push(`${paceTxt(last.pace_s)} /ק״מ`);

  // גרף נפח שבועי — 8 שבועות אחרונים
  const chartId = `chart-sport-${sport.key}`;
  const weekVolumes = (() => {
    const weeks = [];
    const today = new Date(todayISO());
    for (let i = 7; i >= 0; i--) {
      const ws = new Date(today); ws.setDate(ws.getDate() - ws.getDay() - i * 7);
      const wsISO = ws.toISOString().slice(0, 10);
      const weISO = new Date(ws.getTime() + 6 * 86400000).toISOString().slice(0, 10);
      const rawVal = workouts
        .filter(w => w.date >= wsISO && w.date <= weISO)
        .reduce((s, w) => s + (sport.hasKm ? (w.km || 0) : (w.minutes || 0)), 0);
      const val = sport.meters ? Math.round(rawVal * 1000) : +rawVal.toFixed(1);
      weeks.push({ label: `${ws.getDate()}/${ws.getMonth() + 1}`, val });
    }
    return weeks;
  })();

  // היסטוריה — 12 אחרונים
  const shown = workouts.slice().reverse().slice(0, 12);
  const histHtml = shown.map(w => {
    const bits2 = [];
    if (w.km)      bits2.push(`${sport.meters ? Math.round(dispKm(w.km)) : fmt(w.km, 2)} ${unit}`);
    if (w.minutes) bits2.push(`${w.minutes} דק׳`);
    if (w.avg_hr)  bits2.push(`💓 ${w.avg_hr}`);
    return `<div class="tr-row">
      <span class="tr-d">${shortDateY(w.date)}</span>
      <span class="tr-nm">${w.type || sport.label}</span>
      <span class="tr-v">${bits2.join(' · ')}</span>
    </div>`;
  }).join('');

  const foldKey = `sport-${sport.key}`;
  container.innerHTML = `<article class="card chart-fold">
    <div class="card-head fold-toggle" role="button" tabindex="0" aria-expanded="true">
      <h2 class="ct" data-info="${foldKey}">${sport.label}</h2>
      <span class="unit">${workouts.length} אימונים</span>
      <span class="fold-arrow">‹</span>
    </div>
    <div class="chart-body">
      <div class="run-last">
        <div class="rl-top">
          <span class="rl-date">${longDateY(last.date)}</span>
        </div>
        <div class="rl-bits">${lastBits.join(' · ')}</div>
      </div>
      ${cmpHtml}
      <div class="tr-sec">
        <div class="tr-sec-head"><h3>נפח שבועי — 8 שבועות</h3></div>
        <div class="chart-wrap chart-sm" dir="ltr"><canvas id="${chartId}"></canvas></div>
      </div>
      <div class="tr-sec"><h3>היסטוריה</h3>
        <div class="tr-hist">${histHtml}</div>
      </div>
    </div>
  </article>`;

  // גרף עמודות פשוט
  const ctx = document.getElementById(chartId);
  if (ctx && typeof Chart !== 'undefined') {
    if (ctx._chart) ctx._chart.destroy();
    ctx._chart = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: weekVolumes.map(w => w.label),
        datasets: [{ data: weekVolumes.map(w => w.val), backgroundColor: C.blue + 'bb', borderRadius: 4, borderSkipped: false }],
      },
      options: {
        animation: chartAnim ? undefined : false,
        plugins: { legend: { display: false } },
        scales: {
          x: { grid: { display: false }, ticks: { font: { size: 10 } } },
          y: { beginAtZero: true, ticks: { font: { size: 10 }, callback: v => `${v}${unit}` }, grid: { color: C.grid }, border: { display: false } },
        },
      },
    });
  }
}

function renderSports() {
  const el = $('sports-card');
  if (!el) return;

  // קבל ספורטים שנבחרו על ידי המשתמש
  const selected = getSelectedSports() || [];

  // סנן רק ספורטים שנבחרו ויש להם נתונים
  const active = SPORT_CARDS.filter(s => selected.includes(s.key));

  if (!active.length) {
    el.innerHTML = '';
    return;
  }

  // צור container לכל ספורט
  el.innerHTML = active.map(s => `<div id="sport-card-${s.key}"></div>`).join('');
  for (const sport of active) {
    renderSportCard(sport, $(`sport-card-${sport.key}`));
  }
  restoreFolds();
}

function renderRuns() {
  const el = $('runs-card');
  const runs = runsInRange();
  if (!runs.length) {
    // הכרטיס לא נעלם כשאין ריצות בטווח — אחרת אי אפשר לדעת שהוא בכלל קיים
    const total = totalRunCount();
    el.innerHTML = `<article class="card">
      <div class="card-head"><h2>ריצות</h2></div>
      <p class="tr-empty">ריצות שתתעד בגרמין יופיעו כאן — מסווגות לפי אזור מאמץ, עם השוואה בין ריצות וגרף השתפרות.
           אפשר גם לייבא ריצות עבר מייצוא הבריאות של האייפון, דרך כרטיס הפרופיל.</p>
    </article>`;
    return;
  }

  // הניתוח כולו נשען רק על ריצות אמיתיות; החריגות נשארות ברשימה בלבד
  const real = runs.filter(r => r.real);
  const skipped = runs.length - real.length;
  if (!real.length) {
    el.innerHTML = `<article class="card">
      <div class="card-head"><h2>ריצות</h2></div>
      <p class="tr-empty">${runs.length} רשומות בטווח, אבל כולן קצרות מ-${RUN_MIN_KM} ק״מ
        או איטיות מ-${paceTxt(RUN_MAX_PACE)} דק׳/ק״מ — ולכן אינן נכנסות לניתוח.</p>
    </article>`;
    return;
  }

  const last = real[real.length - 1];
  const prevSame = real.slice(0, -1).reverse().find(r => r.kind === last.kind);
  const t = RUN_TYPES[last.kind];

  // התפלגות לפי סוג — האיזון שהאימון נשען עליו
  const counts = {};
  for (const k of RUN_ORDER) counts[k] = real.filter(r => r.kind === k).length;
  const chips = RUN_ORDER.filter(k => counts[k]).map(k =>
    `<span class="run-chip" style="--rc:${RUN_TYPES[k].color}">${RUN_TYPES[k].label}<b>${counts[k]}</b></span>`).join('');

  // השוואה לריצה הקודמת מאותו סוג — זו ההשוואה שמלמדת משהו
  let cmp = '';
  if (prevSame) {
    const bits = [];
    if (last.pace && prevSame.pace) {
      const d = last.pace - prevSame.pace;
      bits.push(Math.abs(d) < 3 ? 'קצב זהה'
        : `קצב ${d < 0 ? 'מהיר' : 'איטי'} ב-${paceTxt(Math.abs(d))} דק׳/ק״מ`);
    }
    if (last.avg_hr && prevSame.avg_hr) {
      const d = last.avg_hr - prevSame.avg_hr;
      if (Math.abs(d) >= 2) bits.push(`דופק ${d < 0 ? 'נמוך' : 'גבוה'} ב-${Math.abs(d)}`);
    }
    if (bits.length) cmp = `<p class="run-cmp">מול ה${t.label} הקודמת (${shortDateY(prevSame.date)}): ${bits.join(' · ')}.</p>`;
  }

  // יעד נפח שבועי — יעד הקצב עצמו עבר לכרטיס המירוץ, כדי שלא יופיע פעמיים
  const gKm = goalRunKm();
  const weekKm = real.filter(r => r.date >= weekStartISO(new Date(todayISO()))).reduce((a, r) => a + (r.km || 0), 0);
  let goals = '';
  if (gKm) {
    const pct = Math.min(100, weekKm / gKm * 100);
    goals += `<div class="run-goal"><div class="rg-top"><span>נפח השבוע</span>
      <b>${fmt(weekKm, 1)} / ${fmt(gKm, 1)} ק״מ</b></div>
      <div class="rg-bar"><i style="width:${pct}%"></i></div></div>`;
  }

  // הייבוא מהאייפון מביא שנתיים של ריצות — רשימה מלאה תהפוך את הכרטיס לאינסופי
  const ordered = runs.slice().reverse();
  const shown = runHistOpen ? ordered : ordered.slice(0, RUN_HIST_SHOWN);
  const hidden = ordered.length - shown.length;

  const bits = [];
  if (last.km) bits.push(`${fmt(last.km, 2)} ק״מ`);
  if (last.pace) bits.push(`${paceTxt(last.pace)} דק׳/ק״מ`);
  if (last.avg_hr) bits.push(`דופק ${last.avg_hr}`);
  if (last.cadence) bits.push(`${last.cadence} צע׳/דק׳`);
  if (last.elev_gain) bits.push(`${last.elev_gain} מ׳ עלייה`);

  // מסנן הסוג — יעילות של טמפו ושל ריצה קלה אינן בנות־השוואה זו לזו
  const kindsPresent = RUN_ORDER.filter(k => counts[k] >= 2);
  // החלפת טווח יכולה להשאיר בחירה שכבר אין לה ריצות — חוזרים ל"הכל"
  if (runChartKind !== 'all' && !kindsPresent.includes(runChartKind)) runChartKind = 'all';
  const kindFilter = kindsPresent.length > 1
    ? `<div class="run-kinds">${['all', ...kindsPresent].map(k =>
        `<button class="rk-btn${k === runChartKind ? ' active' : ''}" data-kind="${k}"
          ${k === 'all' ? '' : `style="--rc:${RUN_TYPES[k].color}"`}>${k === 'all' ? 'הכל' : RUN_TYPES[k].label}</button>`).join('')}</div>`
    : '';

  el.innerHTML = `<article class="card chart-fold">
    <div class="card-head fold-toggle" role="button" tabindex="0" aria-expanded="true">
      <h2 class="ct" data-info="running">ריצות</h2>
      <span class="unit">${real.length} ריצות בתקופה</span>
      <span class="fold-arrow">‹</span>
    </div>
    <div class="chart-body">
    <div class="run-last" data-run="${last.id}" role="button" tabindex="0">
      <div class="rl-top"><span class="run-badge" style="--rc:${t.color}">${t.label}</span>
        <span class="rl-date">${longDateY(last.date)}</span></div>
      <div class="rl-bits">${bits.join(' · ')}</div>
    </div>
    ${cmp}${goals}

    <div class="run-chips">${chips}</div>

    <div class="tr-sec">
      <div class="tr-sec-head"><h3>גרף השתפרות</h3></div>
      ${kindFilter}
      <div class="legend" id="legend-runs"></div>
      <div class="chart-wrap chart-sm" dir="ltr"><canvas id="chart-runs"></canvas></div>
      <p class="tr-note" id="run-note"></p>
    </div>

    ${recordsSection()}
    ${cadenceSection()}
    ${weeklyVolumeSection(real)}

    <div class="tr-sec"><h3>היסטוריית ריצות</h3>
      <p class="run-hint">לחיצה על ריצה פותחת את הפירוט המלא שלה.</p>
      <div class="tr-hist">${shown.map(r => {
        const rt = RUN_TYPES[r.kind];
        return `<button class="tr-row run-row${r.real ? '' : ' run-skipped'}" data-run="${r.id}"
          ${r.real ? '' : 'title="קצרה או איטית מדי — לא נכנסת לניתוח"'}>
          <span class="tr-d">${shortDateY(r.date)}</span>
          <span class="run-dot" style="background:${rt.color}"></span>
          <span class="tr-nm">${rt.label}</span>
          <span class="tr-v">${r.km ? fmt(r.km, 2) + ' ק״מ' : ''}${r.pace ? ' · ' + paceTxt(r.pace) : ''}</span>
        </button>`;
      }).join('')}</div>
      ${hidden > 0 ? `<button class="btn-ghost tr-wide" id="runs-more">הצגת ${hidden} ריצות נוספות</button>` : ''}
      ${skipped ? `<p class="run-hint">${skipped} רשומות מעומעמות — קצרות מ-${RUN_MIN_KM} ק״מ
        או איטיות מ-${paceTxt(RUN_MAX_PACE)}, ולכן מחוץ לניתוח.</p>` : ''}
    </div>
    </div><!-- chart-body -->
  </article>`;
  restoreFolds();
  renderRunChart(real);
  renderCadence();
  renderRunVolume(real);
}

/* =========================================================================
 * גיליון פירוט ריצה
 * ========================================================================= */
/* משך ריצה. מעל שעה "104:06" נקרא כאילו הוא דקות:שניות, ולכן שעות נפרדות. */
function durTxt(sec) {
  const s = Math.round(sec), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), ss = s % 60;
  const pad = n => String(n).padStart(2, '0');
  return h ? `${h}:${pad(m)}:${pad(ss)}` : `${m}:${pad(ss)}`;
}
const rowOn = iso => state.data.find(r => r.date === iso) || null;
const dayAfter = iso => { const d = new Date(`${iso}T12:00:00`); d.setDate(d.getDate() + 1); return d.toISOString().slice(0, 10); };
const ZONE_NAMES = { 1: 'התאוששות', 2: 'שריפת שומן', 3: 'אירובי', 4: 'אנאירובי', 5: 'מקסימלי' };

/* שורה של מדד מול ערך ייחוס, עם צביעה לפי כיוון השיפור */
function rsDelta(label, value, ref, opts = {}) {
  if (value == null || ref == null) return '';
  const d = value - ref;
  const txt = opts.fmt ? opts.fmt(Math.abs(d)) : fmt(Math.abs(d), opts.dec ?? 0);
  const same = Math.abs(d) < (opts.eps ?? 0.0001);
  // neutral למדדים שאין בהם "טוב" ו"רע" — ריצה קצרה יותר אינה ריצה גרועה יותר
  const cls = same || opts.neutral ? '' : (opts.lowerIsBetter ? d < 0 : d > 0) ? 'up' : 'down';
  return `<div class="rs-row"><span>${label}</span>
    <b class="${cls}">${same ? 'זהה' : `${d > 0 ? '+' : '−'}${txt}`}</b></div>`;
}

/* זמן ההתאוששות שגרמין קבעה. הסקריפט שינה שם שדה בדרך, ולכן שתי הצורות
 * קיימות בנתונים — הישנה בדקות, החדשה בשעות. */
function recoveryRow(d) {
  const min = d?.recovery_time_min ?? (d?.recovery_hours != null ? d.recovery_hours * 60 : null);
  if (min == null) return '';
  return `<div class="rs-row"><span>זמן התאוששות שנקבע</span>
    <b>${min < 60 ? 'פחות משעה' : minToHm(min)}</b></div>`;
}

function runSheetHtml(r) {
  const t = RUN_TYPES[r.kind];
  const all = allRuns().filter(x => x.real);
  for (const x of all) { x.eff = runEff(x); x.kind = classifyRun(x); }
  const same = all.filter(x => x.kind === r.kind && x.pace != null);

  // מדדים משניים — רק מה שבאמת קיים על הריצה הזו
  const chips = [];
  if (r.max_hr) chips.push(['דופק מקס׳', r.max_hr]);
  if (r.cadence) chips.push(['צע׳/דק׳', r.cadence]);
  if (r.elev_gain) chips.push(['מ׳ עלייה', r.elev_gain]);
  if (r.calories) chips.push(['קלוריות', r.calories]);

  // יעילות אירובית מול הממוצע האישי
  let effSec = '';
  if (r.eff != null) {
    const others = all.filter(x => x.eff != null && x.id !== r.id).map(x => x.eff);
    const mean = others.length ? others.reduce((a, v) => a + v, 0) / others.length : null;
    const pct = mean ? (r.eff - mean) / mean * 100 : null;
    effSec = `<div class="rs-sec"><h3>יעילות אירובית</h3>
      <div class="rs-row"><span>בריצה הזו</span><b>${fmt(r.eff, 2)}</b></div>
      ${mean ? `<div class="rs-row"><span>ממוצע כל הריצות</span><b>${fmt(mean, 2)}</b></div>
        <p class="rs-line">${Math.abs(pct) < 2
          ? 'בדיוק על הרמה הרגילה שלך.'
          : `<b>${fmt(Math.abs(pct), 1)}%</b> ${pct > 0 ? 'מעל' : 'מתחת ל'}ממוצע —
             ${pct > 0 ? 'יותר' : 'פחות'} קצב לאותו דופק.`}</p>` : ''}
    </div>`;
  }

  // דירוג והשוואה לאותו סוג
  let cmpSec = '';
  if (r.pace != null) {
    const faster = all.filter(x => x.pace != null && x.pace < r.pace).length;
    const meanPace = same.length ? same.reduce((a, x) => a + x.pace, 0) / same.length : null;
    const meanKm = same.length ? same.reduce((a, x) => a + x.km, 0) / same.length : null;
    cmpSec = `<div class="rs-sec"><h3>מול הריצות האחרות</h3>
      <div class="rs-row"><span>דירוג מהירות</span>
        <b>${faster + 1} מתוך ${all.filter(x => x.pace != null).length}</b></div>
      ${rsDelta(`קצב מול ממוצע ה${t.label}`, r.pace, meanPace, { lowerIsBetter: true, fmt: paceTxt })}
      ${rsDelta(`מרחק מול ממוצע ה${t.label}`, r.km, meanKm, { dec: 2, eps: .05, neutral: true })}
      ${same.length < 2 ? '<p class="rs-line">זו הריצה הראשונה מסוגה — ההשוואה תתמלא עם עוד ריצות.</p>' : ''}
    </div>`;
  }

  // מאמץ
  const pct = runIntensity(r.avg_hr);
  const z = hrZoneOf(r.avg_hr);
  const effortRows = [
    pct !== null ? `<div class="rs-row"><span>עוצמה מרזרבת הדופק</span><b>${Math.round(pct)}%</b></div>` : '',
    z ? `<div class="rs-row"><span>אזור מאמץ</span><b>${z} · ${ZONE_NAMES[z]}</b></div>` : '',
    r.aerobic_te ? `<div class="rs-row"><span>אפקט אירובי</span><b>${fmt(r.aerobic_te, 1)}</b></div>` : '',
    r.anaerobic_te ? `<div class="rs-row"><span>אפקט אנאירובי</span><b>${fmt(r.anaerobic_te, 1)}</b></div>` : '',
    r.vo2max ? `<div class="rs-row"><span>VO2max שנמדד</span><b>${fmt(r.vo2max, 1)}</b></div>` : '',
  ].filter(Boolean).join('');
  const effortSec = effortRows ? `<div class="rs-sec"><h3>מאמץ</h3>${effortRows}</div>` : '';

  // הקשר בריאותי — הנתונים כבר קיימים, וזה מה שגרמין לא מחברת עבורך
  const d0 = rowOn(r.date), d1 = rowOn(dayAfter(r.date));
  const ctxRows = [
    d0?.sleep_hours != null ? `<div class="rs-row"><span>שינה בלילה שלפני</span>
      <b>${minToHm(Math.round(d0.sleep_hours * 60))}${d0.sleep_score != null ? ` · ${d0.sleep_score}` : ''}</b></div>` : '',
    d0?.readiness_score != null ? `<div class="rs-row"><span>מוכנות באותו בוקר</span><b>${d0.readiness_score}</b></div>` : '',
    d0?.hrv != null ? `<div class="rs-row"><span>HRV לפני${d1?.hrv != null ? ' → אחרי' : ''}</span>
      <b>${d0.hrv}${d1?.hrv != null ? ` → ${d1.hrv}` : ''}</b></div>` : '',
    d0?.rhr != null ? `<div class="rs-row"><span>דופק מנוחה לפני${d1?.rhr != null ? ' → אחרי' : ''}</span>
      <b>${d0.rhr}${d1?.rhr != null ? ` → ${d1.rhr}` : ''}</b></div>` : '',
    recoveryRow(d0),
  ].filter(Boolean).join('');
  const ctxSec = `<div class="rs-sec"><h3>הגוף סביב הריצה</h3>${ctxRows || `<p class="rs-empty">
    אין נתוני גרמין ליום הזה. הסנכרון מכסה רק את התקופה שמאז ההתקנה, ולכן לריצות
    שיובאו מהאייפון אין הקשר בריאותי.</p>`}</div>`;

  const tagged = runTags[r.id] === 'intervals';
  const dur = r.pace && r.km ? durTxt(r.km * r.pace) : `${r.minutes}`;

  return `<div class="rs-head">
      <div class="rs-grab"></div>
      <div class="rs-top">
        <span class="run-badge" style="--rc:${t.color}">${t.label}</span>
        <span class="rs-date">${longDateY(r.date)}</span>
        <button class="rs-x" id="rs-close" aria-label="סגירה">✕</button>
      </div>
      <div class="rs-hero"><b>${fmt(r.km, 2)}</b><small>ק״מ</small></div>
      <div class="rs-kpis">
        <div><small>קצב</small><b>${paceTxt(r.pace)}</b></div>
        <div><small>זמן</small><b>${dur}</b></div>
        <div><small>דופק</small><b>${r.avg_hr ?? '—'}</b></div>
      </div>
    </div>
    <div class="rs-scroll">
      ${chips.length ? `<div class="rs-chips">${chips.map(([l, v]) =>
        `<span class="rs-chip">${l}<b>${v}</b></span>`).join('')}</div>` : ''}
      ${effSec}${cmpSec}${effortSec}${ctxSec}
      <button class="btn-primary rs-tag" id="rs-share">📤 שיתוף הריצה</button>
      <button class="btn-ghost rs-tag${tagged ? ' on' : ''}" id="rs-tag">
        ${tagged ? '✓ מסומנת כאינטרוולים — ביטול' : 'סימון כאינטרוולים'}</button>
    </div>`;
}

/* =========================================================================
 * כרטיס ריצה לשיתוף — מצויר לקנבס ברזולוציה גבוהה ונשלח כקובץ תמונה.
 * 1080×1350 (יחס 4:5) הוא הפורמט שרשתות לא חותכות.
 * ========================================================================= */
const SHARE_W = 1080, SHARE_H = 1350;

/* איזה שיא הריצה הזו מחזיקה, אם בכלל — לסרט שעל כרטיס השיתוף */
function recordLabelFor(r) {
  const hit = personalRecords().find(p => p.run.id === r.id);
  if (!hit) return null;
  return hit.label === 'הארוכה ביותר' ? 'הריצה הארוכה שלי'
    : hit.label === 'הקצב המהיר ביותר' ? 'הקצב המהיר שלי'
    : `שיא אישי · ${hit.label}`;
}

/* פינות מעוגלות — roundRect אינו קיים בספארי ישן */
function shareRoundRect(ctx, x, y, w, h, r) {
  if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); return; }
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

async function runShareCanvas(r) {
  const cv = document.createElement('canvas');
  cv.width = SHARE_W; cv.height = SHARE_H;
  const ctx = cv.getContext('2d');
  const t = RUN_TYPES[r.kind];

  // הפונט חייב להיות טעון לפני הציור, אחרת הקנבס נופל לברירת מחדל של המערכת
  try {
    await Promise.all([document.fonts.load('800 96px Rubik'), document.fonts.load('600 34px Rubik')]);
  } catch { /* בלי Rubik נצייר בפונט המערכת — פחות יפה, עדיין תקין */ }
  const font = (weight, size) => `${weight} ${size}px Rubik, system-ui, sans-serif`;

  // רקע: מדרג ירוק עמוק עם זוהר עדין מאחורי המספר הגדול
  const bg = ctx.createLinearGradient(0, 0, SHARE_W * .4, SHARE_H);
  bg.addColorStop(0, '#123a2a'); bg.addColorStop(.55, '#0f3324'); bg.addColorStop(1, '#0a2119');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, SHARE_W, SHARE_H);
  const glow = ctx.createRadialGradient(SHARE_W / 2, 560, 40, SHARE_W / 2, 560, 620);
  glow.addColorStop(0, 'rgba(79,194,148,.20)'); glow.addColorStop(1, 'rgba(79,194,148,0)');
  ctx.fillStyle = glow; ctx.fillRect(0, 0, SHARE_W, SHARE_H);

  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  const R = SHARE_W - 90;          // שוליים ימניים — נקודת המוצא ב-RTL

  // תגית סוג הריצה
  ctx.font = font(800, 34);
  const label = t.label;
  const padX = 30, pillH = 62, pillW = ctx.measureText(label).width + padX * 2;
  ctx.fillStyle = t.color;
  shareRoundRect(ctx, R - pillW, 96, pillW, pillH, pillH / 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, R - padX, 96 + pillH / 2 + 2);

  // תאריך
  ctx.font = font(600, 34);
  ctx.fillStyle = 'rgba(255,255,255,.55)';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(longDateY(r.date), R, 232);

  ctx.textAlign = 'center';
  const cx = SHARE_W / 2;

  // סרט שיא — מה שהופך ריצה לשווה שיתוף, וממלא את החלל מעל המספר
  const pr = recordLabelFor(r);
  if (pr) {
    ctx.font = font(800, 32);
    const prW = ctx.measureText(pr).width + 64, prH = 60, prY = 322;
    ctx.strokeStyle = t.color; ctx.lineWidth = 3;
    ctx.fillStyle = 'rgba(255,255,255,.06)';
    shareRoundRect(ctx, cx - prW / 2, prY, prW, prH, prH / 2);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = t.color;
    ctx.textBaseline = 'middle';
    ctx.fillText(pr, cx, prY + prH / 2 + 2);
    ctx.textBaseline = 'alphabetic';
  }

  // המספר הגדול — מרחק
  ctx.fillStyle = '#ffffff';
  ctx.font = font(800, 300);
  ctx.fillText(fmt(r.km, 2), cx, 636);
  ctx.font = font(600, 56);
  ctx.fillStyle = 'rgba(255,255,255,.6)';
  ctx.fillText('קילומטרים', cx, 714);

  // פס דגש דק בצבע סוג הריצה
  ctx.fillStyle = t.color;
  shareRoundRect(ctx, cx - 60, 748, 120, 8, 4);
  ctx.fill();

  // שלושה מדדים בשורה
  const stats = [
    ['קצב', paceTxt(r.pace), 'דק׳/ק״מ'],
    ['זמן', r.pace && r.km ? durTxt(r.km * r.pace) : `${r.minutes}`, 'סה״כ'],
    ['דופק', r.avg_hr ? String(r.avg_hr) : '—', 'ממוצע'],
  ];
  const boxW = (SHARE_W - 180 - 40) / 3, boxY = 812, boxH = 220;
  stats.forEach(([lab, val, sub], i) => {
    // ב-RTL הפריט הראשון יושב מימין
    const x = SHARE_W - 90 - boxW - i * (boxW + 20);
    ctx.fillStyle = 'rgba(255,255,255,.07)';
    shareRoundRect(ctx, x, boxY, boxW, boxH, 34);
    ctx.fill();
    const mid = x + boxW / 2;
    ctx.fillStyle = 'rgba(255,255,255,.5)';
    ctx.font = font(600, 30);
    ctx.fillText(lab, mid, boxY + 62);
    ctx.fillStyle = '#ffffff';
    ctx.font = font(800, 74);
    ctx.fillText(val, mid, boxY + 148);
    ctx.fillStyle = 'rgba(255,255,255,.4)';
    ctx.font = font(600, 26);
    ctx.fillText(sub, mid, boxY + 190);
  });

  // שורת פרטים משניים — רק מה שקיים
  const extra = [];
  if (r.cadence) extra.push(`${r.cadence} צע׳/דק׳`);
  if (r.elev_gain) extra.push(`${r.elev_gain} מ׳ עלייה`);
  if (r.max_hr) extra.push(`דופק מקס׳ ${r.max_hr}`);
  if (r.calories) extra.push(`${r.calories} קלוריות`);
  if (extra.length) {
    ctx.fillStyle = 'rgba(255,255,255,.55)';
    ctx.font = font(600, 32);
    ctx.fillText(extra.slice(0, 3).join('   ·   '), cx, 1120);
  }

  // קו מפריד ושורת סיום
  ctx.strokeStyle = 'rgba(255,255,255,.12)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(90, 1190); ctx.lineTo(SHARE_W - 90, 1190); ctx.stroke();
  const pct = runIntensity(r.avg_hr);
  ctx.fillStyle = 'rgba(255,255,255,.42)';
  ctx.font = font(600, 30);
  ctx.fillText(pct !== null ? `${Math.round(pct)}% מרזרבת הדופק · אזור ${hrZoneOf(r.avg_hr)}` : 'סיכום ריצה', cx, 1262);

  return cv;
}

async function shareRun(id) {
  const r = runById(id);
  if (!r) return;
  const btn = $('rs-share');
  if (btn) { btn.disabled = true; btn.textContent = 'מכין תמונה…'; }
  try {
    const cv = await runShareCanvas(r);
    const blob = await new Promise(res => cv.toBlob(res, 'image/png'));
    const name = `ריצה-${r.date}.png`;
    const file = new File([blob], name, { type: 'image/png' });
    // שיתוף מקורי כשהמערכת תומכת בקבצים; אחרת הורדה
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file] });
    } else {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = name;
      a.click();
      URL.revokeObjectURL(a.href);
    }
    haptic(10);
  } catch (err) {
    // ביטול מצד המשתמש אינו תקלה
    if (err?.name !== 'AbortError') { console.warn('שיתוף נכשל:', err); toast('לא הצלחתי להכין את התמונה'); }
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = '📤 שיתוף הריצה'; }
  }
}

/* --- מצבי הגיליון: סגור / הצצה / מלא --- */
let rsState = 'closed', rsRunId = null;

function setRsState(s) {
  rsState = s;
  const p = $('rs-panel'), back = $('run-sheet');
  p.classList.toggle('peek', s === 'peek');
  p.classList.toggle('full', s === 'full');
  back.classList.toggle('shown', s !== 'closed');
  if (s === 'closed') {
    rsRunId = null;
    setTimeout(() => { if (rsState === 'closed') back.classList.add('hidden'); }, 320);
  }
}
/* allRuns אינו מסווג (הספים שם נבחרים בזמן הצגה), ולכן הגזירות מושלמות כאן */
function runById(id) {
  const r = runsInRange().find(x => x.id === id) || allRuns().find(x => x.id === id);
  if (!r) return null;
  r.pace = runPace(r); r.eff = runEff(r); r.kind = classifyRun(r);
  return r;
}
function openRunSheet(id) {
  const r = runById(id);
  if (!r) return;
  rsRunId = id;
  $('rs-body').innerHTML = runSheetHtml(r);
  $('rs-body').scrollTop = 0;
  $('run-sheet').classList.remove('hidden');
  // פריים אחד לפני שינוי המצב, אחרת המעבר מ-hidden קופץ בלי אנימציה
  requestAnimationFrame(() => requestAnimationFrame(() => setRsState('peek')));
  haptic(8);
}
const closeRunSheet = () => setRsState('closed');

$('run-sheet').addEventListener('click', e => {
  if (e.target.id === 'run-sheet' || e.target.closest('#rs-close')) { closeRunSheet(); return; }
  if (e.target.closest('.rs-grab')) { setRsState(rsState === 'full' ? 'peek' : 'full'); return; }
  if (e.target.closest('#rs-share') && rsRunId) { shareRun(rsRunId); return; }
  if (e.target.closest('#rs-tag') && rsRunId) {
    if (runTags[rsRunId] === 'intervals') delete runTags[rsRunId]; else runTags[rsRunId] = 'intervals';
    saveRunTags(); haptic(8);
    const id = rsRunId;
    renderRuns(); renderRace();
    const r = runById(id);
    if (r) $('rs-body').innerHTML = runSheetHtml(r);
  }
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && rsState !== 'closed') closeRunSheet(); });

/* גרירה בין המצבים. הראש תמיד גורר; בגוף הגרירה מתחילה רק כשהוא בראשו,
 * אחרת מחווה של גלילה בתוכן הייתה מזיזה את כל הגיליון. */
(function () {
  const panel = $('rs-panel'), body = $('rs-body');
  const PEEK = 38;                       // אחוז ההסתרה במצב הצצה, כמו ב-CSS
  let y0 = 0, base = 0, cur = 0, mode = null;
  const at = () => rsState === 'full' ? 0 : PEEK;

  panel.addEventListener('touchstart', e => {
    if (e.touches.length !== 1 || rsState === 'closed') { mode = null; return; }
    y0 = e.touches[0].clientY; base = cur = at();
    mode = e.target.closest('.rs-head') ? 'drag' : 'maybe';
  }, { passive: true });

  panel.addEventListener('touchmove', e => {
    if (!mode || mode === 'scroll') return;
    const dy = e.touches[0].clientY - y0;
    if (mode === 'maybe') {
      if (Math.abs(dy) < 6) return;
      // בראש התוכן: משיכה למטה גוררת את הגיליון; במצב הצצה כל כיוון גורר
      if (body.scrollTop <= 0 && (dy > 0 || rsState === 'peek')) mode = 'drag';
      else { mode = 'scroll'; return; }
    }
    e.preventDefault();
    panel.style.transition = 'none';
    cur = Math.max(0, Math.min(100, base + dy / panel.offsetHeight * 100));
    panel.style.transform = `translateY(${cur}%)`;
  }, { passive: false });

  const release = () => {
    if (mode !== 'drag') { mode = null; return; }
    mode = null;
    panel.style.transition = ''; panel.style.transform = '';
    if (rsState === 'peek') setRsState(cur < 20 ? 'full' : cur > 58 ? 'closed' : 'peek');
    else setRsState(cur > 45 ? 'closed' : cur > 12 ? 'peek' : 'full');
  };
  panel.addEventListener('touchend', release, { passive: true });
  panel.addEventListener('touchcancel', release, { passive: true });
})();

/* --- נפח שבועי --- */
function weekMonday(iso) {
  const d = new Date(`${iso}T12:00:00`);
  const day = d.getDay() || 7;
  d.setDate(d.getDate() - day + 1);
  return d.toISOString().slice(0, 10);
}
function weekLabel(mon) { return `${+mon.slice(8)}/${+mon.slice(5, 7)}`; }

function weeklyKm(real) {
  if (!real.length) return [];
  const sum = new Map();
  for (const r of real) {
    const w = weekMonday(r.date);
    sum.set(w, (sum.get(w) || 0) + (r.km || 0));
  }
  const keys = [...sum.keys()].sort();
  const out = [];
  let cur = new Date(`${keys[0]}T12:00:00`);
  const last = new Date(`${keys[keys.length - 1]}T12:00:00`);
  while (cur <= last) {
    const k = cur.toISOString().slice(0, 10);
    out.push({ w: k, km: sum.get(k) || 0 });
    cur.setDate(cur.getDate() + 7);
  }
  return out;
}

/* =========================================================================
 * שיאים אישיים — הקצב הטוב ביותר בכל מרחק, על פני כל ההיסטוריה
 * ========================================================================= */
/* טווח סביב כל מרחק: ריצה של 5.2 ק״מ היא עדיין "חמישה", אבל 6.5 כבר לא */
const PR_DISTANCES = [
  { label: '3 ק״מ',     min: 2.7,  max: 3.4 },
  { label: '5 ק״מ',     min: 4.6,  max: 5.6 },
  { label: '10 ק״מ',    min: 9.4,  max: 11 },
  { label: 'חצי מרתון', min: 20,   max: 22.5 },
  { label: 'מרתון',     min: 41,   max: 43.5 },
];
const PR_FRESH_DAYS = 30;   // עד כאן שיא נחשב "טרי" ומקבל סימון

function personalRecords() {
  const runs = allRuns().filter(r => r.real && r.pace != null);
  if (!runs.length) return [];
  const out = [];
  for (const d of PR_DISTANCES) {
    const inRange = runs.filter(r => r.km >= d.min && r.km <= d.max);
    if (!inRange.length) continue;
    const best = inRange.reduce((a, r) => r.pace < a.pace ? r : a);
    out.push({ label: d.label, value: paceTxt(best.pace), unit: 'דק׳/ק״מ', run: best, n: inRange.length });
  }
  // שני שיאים שתמיד רלוונטיים, בלי תלות במרחק תקני
  const longest = runs.reduce((a, r) => r.km > a.km ? r : a);
  out.push({ label: 'הארוכה ביותר', value: fmt(longest.km, 2), unit: 'ק״מ', run: longest, n: runs.length });
  const fastest = runs.reduce((a, r) => r.pace < a.pace ? r : a);
  out.push({ label: 'הקצב המהיר ביותר', value: paceTxt(fastest.pace), unit: 'דק׳/ק״מ', run: fastest, n: runs.length });
  return out;
}

function recordsSection() {
  const prs = personalRecords();
  if (!prs.length) return '';
  const today = new Date(todayISO());
  return `<div class="tr-sec">
    <div class="tr-sec-head"><h3>שיאים אישיים</h3><span class="unit">כל הזמנים</span></div>
    <div class="pr-grid">${prs.map(p => {
      const days = Math.round((today - new Date(p.run.date)) / 864e5);
      const fresh = days <= PR_FRESH_DAYS;
      return `<button class="pr-card${fresh ? ' fresh' : ''}" data-run="${p.run.id}">
        <small>${p.label}</small>
        <b>${p.value}<em>${p.unit}</em></b>
        <span class="pr-when">${shortDateY(p.run.date)}${fresh ? ' · חדש' : ''}</span>
      </button>`;
    }).join('')}</div>
    <p class="tr-note">הקצב הטוב ביותר בכל מרחק. לחיצה פותחת את הריצה.</p>
  </div>`;
}

/* =========================================================================
 * מגמת קצב צעדים — עולה עם השנים ומתואמת עם פחות פציעות
 * ========================================================================= */
const cadenceRuns = () => allRuns()
  .filter(r => r.real && r.cadence)
  .sort((a, b) => a.date.localeCompare(b.date));

function cadenceSection() {
  const runs = cadenceRuns();
  if (!runs.length) return '';   // אין בכלל נתון — אין טעם בכרטיס
  return `<div class="tr-sec">
    <div class="tr-sec-head"><h3>קצב צעדים</h3><span class="unit">${runs.length} ריצות עם נתון</span></div>
    ${runs.length >= 3
      ? `<div class="chart-wrap chart-xs" dir="ltr"><canvas id="chart-cadence"></canvas></div>`
      : ''}
    <p class="tr-note" id="cad-note"></p>
  </div>`;
}

function renderCadence() {
  const runs = cadenceRuns();
  const note = $('cad-note');
  if (!runs.length) return;

  const last = runs[runs.length - 1];
  if (note) {
    if (runs.length < 3) {
      note.innerHTML = `הריצה האחרונה עם נתון: <b>${last.cadence}</b> צע׳/דק׳.
        <small>צריך שלוש ריצות לפחות כדי לשרטט מגמה. הריצות המיובאות מהאייפון
        אינן נושאות קצב צעדים, וגם ריצות גרמין ישנות סונכרנו לפני שהשדה נאסף.</small>`;
      return;
    }
    const edge = Math.min(5, Math.floor(runs.length / 2));
    const mean = a => a.reduce((s, r) => s + r.cadence, 0) / a.length;
    const d = mean(runs.slice(-edge)) - mean(runs.slice(0, edge));
    note.innerHTML = `ממוצע אחרון <b>${Math.round(mean(runs.slice(-edge)))}</b> צע׳/דק׳.
      ${Math.abs(d) < 1.5 ? 'המגמה יציבה.'
        : `${d > 0 ? 'עלייה' : 'ירידה'} של <b>${fmt(Math.abs(d), 1)}</b> צע׳/דק׳ לאורך התקופה.`}
      <small>קצב צעדים גבוה יותר מקצר את הצעד ומפחית עומס על הברך.</small>`;
  }
  if (!$('chart-cadence')) return;

  make('chart-cadence', {
    type: 'line',
    data: {
      labels: runs.map(r => shortDateY(r.date)),
      datasets: [{
        data: runs.map(r => ({ x: shortDateY(r.date), y: r.cadence, iso: r.date })),
        borderColor: C.teal, borderWidth: 2.4, pointRadius: 3, pointBackgroundColor: C.teal,
        tension: .3, fill: false,
      }],
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      animation: chartAnim ? undefined : false,
      plugins: { legend: { display: false }, tooltip: TT(i => `${i.raw.y} צע׳/דק׳`) },
      scales: {
        x: { grid: { display: false }, ticks: { font: { size: 10 }, maxRotation: 0, autoSkip: true, maxTicksLimit: 5 } },
        y: { grid: { color: C.grid }, border: { display: false }, ticks: { font: { size: 10 }, maxTicksLimit: 5 } },
      },
    },
  });
}

function weeklyVolumeSection(real) {
  if (weeklyKm(real).length < 2) return '';
  return `<div class="tr-sec">
    <div class="tr-sec-head"><h3>ק״מ שבועי</h3></div>
    <div class="chart-wrap chart-xs" dir="ltr"><canvas id="chart-run-volume"></canvas></div>
    <p class="tr-note" id="run-vol-note"></p>
  </div>`;
}

function renderRunVolume(real) {
  if (!$('chart-run-volume')) return;
  const weeks = weeklyKm(real).slice(-16);
  const note = $('run-vol-note');
  if (note) {
    const active = weeks.filter(w => w.km > 0);
    const mean = active.length ? active.reduce((a, w) => a + w.km, 0) / active.length : 0;
    const best = weeks.reduce((a, w) => w.km > a.km ? w : a, weeks[0]);
    note.innerHTML = `ממוצע <b>${fmt(mean, 1)}</b> ק״מ בשבוע פעיל · השיא
      ${fmt(best.km, 1)} ק״מ בשבוע ${weekLabel(best.w)}${active.length < weeks.length
        ? ` · ${weeks.length - active.length} שבועות ללא ריצה` : ''}.`;
  }
  make('chart-run-volume', {
    type: 'bar',
    data: {
      labels: weeks.map(w => weekLabel(w.w)),
      datasets: [{
        data: weeks.map(w => +w.km.toFixed(1)),
        backgroundColor: weeks.map(w => w.km ? C.blue : 'rgba(0,0,0,.06)'),
        borderRadius: 4, borderSkipped: false,
      }],
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      animation: chartAnim ? undefined : false,
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { label: c => `${c.parsed.y} ק״מ` } },
      },
      scales: {
        x: { grid: { display: false }, ticks: { font: { size: 10 }, maxRotation: 0, autoSkip: true } },
        y: { beginAtZero: true, ticks: { font: { size: 10 }, callback: v => `${v}` }, grid: { color: C.grid }, border: { display: false } },
      },
    },
  });
}

function renderRunChart(runs) {
  const note = $('run-note');
  const wrap = $('chart-runs')?.closest('.chart-wrap');
  const leg = $('legend-runs');
  const kinds = $('runs-card')?.querySelector('.run-kinds');
  let pts = runs.filter(r => r.eff != null && r.pace != null);
  if (runChartKind !== 'all') pts = pts.filter(r => r.kind === runChartKind);
  if (pts.length < 2) {
    if (kinds) kinds.style.display = '';
    charts['chart-runs']?.destroy(); delete charts['chart-runs'];
    if (wrap) wrap.style.display = 'none';
    if (leg) leg.style.display = 'none';
    if (note) note.textContent = pts.length === 1
      ? 'ריצה אחת עם נתוני קצב ודופק — הגרף יופיע אחרי השנייה.'
      : runChartKind === 'all'
        ? 'צריך קצב ודופק משתי ריצות לפחות כדי לשרטט מגמה.'
        : `אין מספיק ריצות מסוג ${RUN_TYPES[runChartKind].label} כדי לשרטט מגמה.`;
    return;
  }
  if (wrap) wrap.style.display = '';
  if (leg) leg.style.display = '';
  if (kinds) kinds.style.display = '';

  // ממוצע נע — הקו שמראה את המגמה מעל ענן הריצות הבודדות.
  // חלון רחב יותר ככל שיש יותר ריצות, אחרת הקו רועש כמעט כמו הנקודות.
  const win = pts.length >= 40 ? 9 : pts.length >= 24 ? 7 : pts.length >= 12 ? 5 : pts.length >= 6 ? 3 : 1;

  /* השוואה בין קצוות המגמה ולא בין שתי ריצות בודדות — ריצה חריגה אחת
   * בקצה הפכה את הסימן של אחוז השיפור */
  const edge = Math.min(5, Math.floor(pts.length / 2));
  const mean = a => a.reduce((s, r) => s + r.eff, 0) / a.length;
  const effA = mean(pts.slice(0, edge)), effB = mean(pts.slice(-edge));
  const dEff = (effB - effA) / effA * 100;
  const span = `${shortDateY(pts[0].date)}–${shortDateY(pts[pts.length - 1].date)}`;
  if (note) {
    const scope = runChartKind === 'all' ? '' : ` בריצות ${RUN_TYPES[runChartKind].label}`;
    note.innerHTML = (Math.abs(dEff) < 2
      ? `היעילות האירובית${scope} יציבה לאורך ${span}.`
      : `היעילות האירובית${scope} ${dEff > 0 ? 'עלתה' : 'ירדה'} ב-<b>${fmt(Math.abs(dEff), 1)}%</b>
         לאורך ${span} — ${dEff > 0 ? 'יותר' : 'פחות'} קצב לאותו מאמץ.`)
      + `<small>הושווה ממוצע ${edge} הריצות בכל קצה, לא ריצה בודדת${
          win > 1 ? `. הקו העבה הוא ממוצע נע של ${win} ריצות` : ''}.</small>`;
  }
  legend('legend-runs', [[C.violet, 'יעילות אירובית'], [C.teal, 'קצב']]);
  const gPace = raceTargetPace() || goalRunPace();
  const labels = pts.map(r => shortDateY(r.date));
  const roll = key => pts.map((_, i) => {
    const from = Math.max(0, i - win + 1);
    const slice = pts.slice(from, i + 1);
    return slice.reduce((s, r) => s + r[key], 0) / slice.length;
  });
  const effMa = roll('eff'), paceMa = roll('pace');
  const faint = win > 1;   // בלי החלקה אין טעם להנמיך את הנקודות עצמן

  const cloud = (label, key, color, axis) => ({
    label, yAxisID: axis, showLine: !faint,
    data: pts.map((r, i) => ({ x: labels[i], y: key === 'eff' ? +r.eff.toFixed(2) : r.pace, iso: r.date })),
    borderColor: faint ? color + '55' : color, borderWidth: faint ? 0 : 2.2,
    pointRadius: faint ? 2 : 3, pointBackgroundColor: faint ? color + '66' : color,
    pointBorderWidth: 0, tension: .3, fill: false,
  });
  const trend = (label, data, color, axis, dash) => ({
    label, yAxisID: axis, data: data.map((y, i) => ({ x: labels[i], y: +y.toFixed(2), iso: pts[i].date })),
    borderColor: color, borderWidth: 2.6, pointRadius: 0, tension: .35, fill: false,
    borderDash: dash || undefined,
  });

  const ds = [cloud('יעילות אירובית', 'eff', C.violet, 'y'), cloud('קצב', 'pace', C.teal, 'y1')];
  if (faint) ds.push(trend('מגמת יעילות', effMa, C.violet, 'y'),
                     trend('מגמת קצב', paceMa, C.teal, 'y1', [5, 4]));
  if (gPace) ds.push({ label: 'יעד', data: labels.map((x, i) => ({ x, y: gPace, iso: pts[i].date })),
    borderColor: C.ma, borderWidth: 1.5, borderDash: [6, 5], pointRadius: 0, fill: false, yAxisID: 'y1' });

  make('chart-runs', {
    type: 'line',
    data: { labels, datasets: ds },
    options: {
      responsive: true, maintainAspectRatio: false,
      animation: chartAnim ? undefined : false,
      interaction: { mode: 'index', intersect: false },
      plugins: { legend: { display: false },
        tooltip: TT(i => i.dataset.label === 'קצב' || i.dataset.label === 'יעד'
          ? `${i.dataset.label}: ${paceTxt(i.raw.y)} דק׳/ק״מ` : `יעילות: ${fmt(i.raw.y, 2)}`) },
      scales: {
        x: { grid: { display: false }, ticks: { maxRotation: 0, autoSkip: true, maxTicksLimit: 6 } },
        y: { position: 'left', grid: { color: C.grid }, border: { display: false },
             ticks: { color: C.violet, font: { size: 10 }, maxTicksLimit: 5 } },
        // ציר הקצב הפוך — קצב נמוך הוא טוב, וכך שני הקווים עולים כשמשתפרים
        y1: { position: 'right', reverse: true, grid: { display: false }, border: { display: false },
              ticks: { color: C.teal, font: { size: 10 }, maxTicksLimit: 4, callback: v => paceTxt(v) } },
      },
    },
  });
}

$('runs-card').addEventListener('click', e => {
  if (e.target.closest('#runs-more')) {
    runHistOpen = true;
    chartAnim = false; renderRuns(); chartAnim = true;
    return;
  }
  const kb = e.target.closest('.rk-btn');
  if (kb) {
    runChartKind = kb.dataset.kind;
    haptic(6); renderRuns();
    return;
  }
  const row = e.target.closest('[data-run]');
  if (row) openRunSheet(row.dataset.run);
});

/* =========================================================================
 * פרופיל — כרטיס גוף ואזורי דופק
 * ========================================================================= */
function renderBody() {
  const el = $('home-body');
  const b = bmi(), mh = maxHR();
  const has = profile.age || profile.heightCm || profile.weightKg || profile.sleepGoal || profile.stepsGoal;
  if (!has) {
    el.innerHTML = `<button class="prompt-card" id="open-profile"><span class="pc-ic">${icon('profile', 22)}</span>
      <span><span class="pc-t">השלם פרופיל אישי</span><br><span class="pc-v">גיל, גובה ומשקל — לניתוח ויעדים מדויקים יותר</span></span>
      <span class="pc-arrow">‹</span></button>`;
    return;
  }
  const chips = [];
  if (b) chips.push(`<div class="chip"><span class="chip-ic">${icon('scale', 18)}</span><b>${b.toFixed(1)}</b><small>BMI · ${bmiCat(b)}</small></div>`);
  if (mh) chips.push(`<div class="chip"><span class="chip-ic">${icon('heart', 18)}</span><b>${mh}</b><small>דופק מקס׳</small></div>`);
  chips.push(`<div class="chip"><span class="chip-ic">${icon('moon', 18)}</span><b>${fmt(goalSleep(), Number.isInteger(goalSleep()) ? 0 : 1)}</b><small>יעד שינה</small></div>`);
  chips.push(`<div class="chip"><span class="chip-ic">${icon('walk', 18)}</span><b>${fmt(goalSteps())}</b><small>יעד צעדים</small></div>`);
  el.innerHTML = `<article class="card"><div class="body-head"><h2>הפרופיל שלי</h2>
    <button class="link-btn" id="open-profile">עריכה</button></div><div class="chips">${chips.join('')}</div></article>`;
}

function renderHrZones() {
  const el = $('hr-zones'), mh = maxHR();
  if (!mh) { el.innerHTML = ''; return; }
  // דופק מנוחה אישי (ממוצע הבסיס יציב יותר מערך בודד) — לחישוב Karvonen
  const rest = Math.round(baselineOf('rhr')?.mean ?? latest('rhr') ?? 0) || null;
  const zones = [[50, 60, 'התאוששות', C.teal], [60, 70, 'שריפת שומן', C.blue],
                 [70, 80, 'אירובי', C.green], [80, 90, 'אנאירובי', C.orange], [90, 100, 'מקסימלי', C.red]];
  // Karvonen (Heart Rate Reserve): דופק = ((מקס − מנוחה) × אחוז) + מנוחה — מותאם אישית
  // אם אין דופק מנוחה, נופלים לאחוז מהדופק המקסימלי
  const bpm = pct => rest ? Math.round((mh - rest) * pct / 100 + rest) : Math.round(mh * pct / 100);
  const method = rest ? `Karvonen · מנוחה ${rest}` : `אחוז מהמקס׳`;
  const src = maxHrIsReal() ? 'דופק מקס׳' : 'מקס׳ מוערך';
  el.innerHTML = `<article class="card"><div class="card-head"><h2>אזורי דופק לאימון</h2>
    <span class="unit">${src} ${mh} · ${method}</span></div><ul class="rows">${zones.map(z =>
      `<li><span class="zdot" style="background:${z[3]}"></span><span class="r-name">${z[2]}</span>
       <span class="r-val">${bpm(z[0])}–${bpm(z[1])}<small>bpm</small></span></li>`).join('')}</ul></article>`;
}

/* =========================================================================
 * מעקב משקל — כרטיס בעמוד הבית
 * ========================================================================= */
/* כיוון טוב/רע לשינוי משקל — נקבע לפי יעד המשקל של המשתמש, לא לפי הנחה
 * ש״ירידה = טוב״. עלייה לכיוון היעד = טוב (ירוק); התרחקות = רע (אדום).
 * מחזיר 'good' | 'bad' | null (נייטרלי כשאין יעד או שכבר על היעד). */
function weightDir(diff, fromKg) {
  const goal = profile.weightGoal ? Number(profile.weightGoal) : null;
  if (!goal || fromKg == null) return null;
  const need = goal - fromKg;              // לאן צריך לזוז מהנקודה הקודמת
  if (Math.abs(need) < 0.1) return null;   // כבר על היעד — בלי צביעה
  return (diff > 0) === (need > 0) ? 'good' : 'bad';
}
function deltaChip(label, from) {
  if (!from) return '';
  const diff = latestWeight().kg - from.kg;
  if (Math.abs(diff) < 0.05) return `<span class="wd-chip">${label}: ללא שינוי</span>`;
  const arrow = diff > 0 ? '▲' : '▼';
  const dir = weightDir(diff, from.kg);    // 'good' | 'bad' | null
  const cls = dir ? ` ${dir}` : '';
  return `<span class="wd-chip${cls}">${label}: <b>${arrow} ${fmt(Math.abs(diff), 1)} ק״ג</b></span>`;
}
/* =========================================================================
 * אזהרת מחלה / יתר-אימון — כרטיס מותנה: כשכמה סימנים גופניים מצטלבים
 * ========================================================================= */
function renderStrain() {
  const el = $('strain-warning');
  // model.js מרכיב את הכרטיס עם הסף האישי שנלמד מההיסטוריה שלך
  if (typeof strainCard === 'function') { el.innerHTML = strainCard(); return; }

  const signals = [];
  const rhr = statusOf('rhr'); if (rhr && (rhr.level === 'watch' || rhr.level === 'alert')) signals.push('דופק מנוחה מוגבר');
  const hrv = statusOf('hrv'); if (hrv && (hrv.level === 'watch' || hrv.level === 'alert')) signals.push('HRV נמוך');
  const resp = statusOf('respiration_avg'); if (resp && (resp.level === 'watch' || resp.level === 'alert')) signals.push('קצב נשימה מוגבר');
  // צריך לפחות שני סימנים מצטלבים כדי לא להקפיץ אזהרות שווא
  if (signals.length < 2) { el.innerHTML = ''; return; }
  el.innerHTML = `<div class="strain-card">
    <span class="strain-ic">${icon('stetho', 22)}</span>
    <div><div class="strain-title">הגוף תחת עומס</div>
    <div class="strain-body">שילוב של ${signals.join(' · ')} — שקול יום מנוחה, שתייה מרובה ושינה מוקדמת.</div></div></div>`;
}

/* שיפוע ליניארי (kg/יום) על השקילות — לתחזית יעד המשקל */
function weightSlope() {
  if (weights.length < 2) return null;
  const t0 = new Date(weights[0].date).getTime();
  const pts = weights.map(w => [(new Date(w.date).getTime() - t0) / 86400000, w.kg]);
  const n = pts.length;
  const sx = pts.reduce((a, p) => a + p[0], 0), sy = pts.reduce((a, p) => a + p[1], 0);
  const sxx = pts.reduce((a, p) => a + p[0] * p[0], 0), sxy = pts.reduce((a, p) => a + p[0] * p[1], 0);
  const denom = n * sxx - sx * sx;
  return denom === 0 ? null : (n * sxy - sx * sy) / denom;
}

function renderWeight() {
  const el = $('weight-card');
  const last = latestWeight();
  if (!last) {
    el.innerHTML = `<button class="prompt-card" id="open-weight"><span class="pc-ic">${icon('scale', 22)}</span>
      <span><span class="pc-t">התחל מעקב משקל שבועי</span><br><span class="pc-v">שקילה אחת בשבוע מספיקה למגמה אמינה</span></span>
      <span class="pc-arrow">‹</span></button>`;
    return;
  }
  const deltas = [deltaChip('מהשקילה הקודמת', weights.length >= 2 ? weights[weights.length - 2] : null),
                  deltaChip('מלפני חודש', weightAt(30))].filter(Boolean).join('');
  const daysSince = Math.floor((new Date(todayISO()) - new Date(last.date)) / 86400000);
  const nudge = daysSince > 7 ? `<div class="weight-nudge">עברו ${daysSince} ימים מהשקילה האחרונה</div>` : '';
  const chart = weights.length >= 3 ? '<div class="chart-wrap chart-sm" dir="ltr" style="height:120px;margin-top:10px"><canvas id="chart-weight"></canvas></div>' : '';

  // יעד משקל + תחזית לפי המגמה
  const goal = profile.weightGoal ? Number(profile.weightGoal) : null;
  let goalLine = '';
  if (goal) {
    const slope = weightSlope(); // kg/יום
    const remaining = goal - last.kg;
    let eta;
    if (Math.abs(remaining) < 0.3) eta = '<b>הגעת ליעד!</b>';
    else if (slope === null || Math.abs(slope) < 0.002) eta = 'המגמה יציבה — היעד עדיין לא בהישג';
    else if ((remaining < 0) === (slope < 0)) {
      const weeks = Math.round(Math.abs(remaining / slope) / 7);
      eta = `בקצב הנוכחי — היעד בעוד <b>~${weeks} שבועות</b>`;
    } else eta = 'המגמה מתרחקת מהיעד כרגע';
    goalLine = `<div class="weight-goal">${icon('gauge', 15)} יעד ${fmt(goal, 1)} ק״ג · ${eta}</div>`;
  }

  el.innerHTML = `<article class="card">
    <div class="body-head"><h2>משקל</h2><button class="link-btn" id="open-weight">+ שקילה</button></div>
    <div class="weight-top"><div><div class="weight-val">${fmt(last.kg, 1)}<small>ק״ג</small></div>
      <div class="sh-base">עודכן ${shortDate(last.date)}</div></div></div>
    ${deltas ? `<div class="weight-deltas">${deltas}</div>` : ''}
    ${goalLine}${nudge}${chart}</article>`;
  if (weights.length >= 3) {
    const wRows = weights.map(w => ({ date: w.date }));
    const datasets = [{ data: weights.map(w => ({ x: shortDate(w.date), y: w.kg, iso: w.date })),
      borderColor: C.teal, backgroundColor: gradFill(C.teal), borderWidth: 2.5, pointRadius: 3,
      pointBackgroundColor: C.teal, tension: .3, fill: true }];
    if (goal) datasets.push(constLine(wRows, goal, 'יעד', C.muted));
    make('chart-weight', {
      type: 'line',
      data: { labels: weights.map(w => shortDate(w.date)), datasets },
      options: opts({ grace: '15%' }, i => `משקל: ${fmt(i.raw.y, 1)} ק״ג`),
    });
  }
}

/* =========================================================================
 * מעקב אימוני כוח — לוח V שבועי בעמוד הפעילות
 * ========================================================================= */
function renderStrength() {
  const el = $('strength-card');
  if (!el) return;
  const auto = autoStrengthDates();
  const goal = goalStrength();
  const today = new Date(todayISO());
  const weekStart = new Date(weekStartISO(today));

  // 7 ימי השבוע הנוכחי, ראשון→שבת
  const days = [];
  let doneThisWeek = 0;
  for (let i = 0; i < 7; i++) {
    const d = new Date(weekStart);
    d.setDate(weekStart.getDate() + i);
    const iso = d.toISOString().slice(0, 10);
    const isFuture = d > today;
    const isToday = iso === todayISO();
    const isAuto = auto.has(iso);
    const done = strengthDone(iso, auto);
    if (done && !isFuture) doneThisWeek++;
    const cls = [done ? 'done' : '', isAuto ? 'auto' : '', isToday ? 'today' : '', isFuture ? 'future' : ''].filter(Boolean).join(' ');
    days.push(`<button class="wday ${cls}" data-iso="${iso}" ${isFuture || isAuto ? 'disabled' : ''}>
      <i>${done ? '✓' : ''}</i><small>${SHORT_DAY_NAMES[i]}</small></button>`);
  }

  // רצף שבועות ביעד (השבוע נספר רק אם כבר עמד ביעד)
  let streak = 0;
  for (let back = 0; back < 12; back++) {
    const ws = new Date(weekStart);
    ws.setDate(weekStart.getDate() - back * 7);
    let cnt = 0;
    for (let i = 0; i < 7; i++) {
      const d = new Date(ws); d.setDate(ws.getDate() + i);
      if (d > today) continue;
      if (strengthDone(d.toISOString().slice(0, 10), auto)) cnt++;
    }
    if (cnt >= goal) streak++; else break;
  }
  const streakLine = streak >= 2 ? `<div class="strength-streak">${icon('flame', 15)} ${streak} שבועות ברצף ביעד</div>` : '';

  const routine = typeof routineLine === 'function' ? routineLine() : '';
  const sug = typeof goalSuggestionCard === 'function' ? goalSuggestionCard() : '';
  el.innerHTML = `<article class="card">
    <div class="body-head"><h2>אימוני כוח</h2>
      <span class="strength-count"><b>${doneThisWeek}</b>/${goal} השבוע</span></div>
    <div class="week-board">${days.join('')}</div>${streakLine}${routine}${sug}</article>`;
}

/* =========================================================================
 * ניתוח אימון — תוכניות, מצב אימון, ומעקב progressive overload.
 * הכול מקומי (localStorage): התוכניות, יומן האימונים, והאימון הפעיל.
 * המפתח לניתוח הוא *שם* התרגיל ולא המזהה, כדי שההיסטוריה תשרוד עריכת תוכנית.
 * ========================================================================= */
const PROGRAMS_KEY = 'strength_programs_v1';
const SESSIONS_KEY = 'strength_sessions_v1';
const ACTIVE_KEY = 'strength_active_v1';
const STEP_KG = 2.5;        // קפיצת המשקל בכפתורי ±
const OVERLOAD_N = 2;       // אימונים מושלמים ברצף לפני הצעת העלאה
const COVER_DAYS = 7;       // חלון מתגלגל לבדיקת כיסוי קבוצות השרירים

/* קבוצות השרירים — ברזולוציה שמתאימה לאימון פול-באדי */
const MUSCLES = {
  chest: 'חזה', back: 'גב', legs: 'רגליים',
  shoulders: 'כתפיים', arms: 'ידיים', core: 'ליבה',
};
const MUSCLE_KEYS = Object.keys(MUSCLES);

/* ניחוש קבוצת השריר משם התרגיל — רק כברירת מחדל, תמיד ניתן לעריכה.
 * הסדר משמעותי: כלל ספציפי חייב להיבדק לפני כלל כללי שעלול לבלוע אותו. */
const MUSCLE_GUESS = [
  { re: /פלאנק|plank|בטן|crunch|קראנצ|ליבה|core|רוסי|russian|לג ?רייז|leg ?raise/i, p: 'core', s: [] },
  { re: /חזה|bench|פרפר|fly|שכיבות סמיכה|push[\s-]?up|מקבילים|dip/i, p: 'chest', s: ['arms', 'shoulders'] },
  { re: /כתף|כתפיים|shoulder|הרמות צד|lateral|מיליטרי|military|ארנולד|arnold/i, p: 'shoulders', s: ['arms'] },
  { re: /דדליפט|deadlift|מתים/i, p: 'back', s: ['legs', 'core'] },
  { re: /מתח|pull[\s-]?up|chin[\s-]?up|חתיר|row|פולי|lat|משיכ|גב/i, p: 'back', s: ['arms'] },
  { re: /סקוואט|squat|רגל|לאנג|lunge|מכרע|ירך|ישבן|glute|תאומים|שוק|calf|hip ?thrust/i, p: 'legs', s: ['core'] },
  { re: /ביספס|בייספס|bicep|טרייספס|טריצפס|tricep|מרפק|curl|hammer|יד קדמית|יד אחורית|ידיים/i, p: 'arms', s: [] },
];
function guessMuscles(name) {
  for (const g of MUSCLE_GUESS) if (g.re.test(name || '')) return { primary: g.p, secondary: g.s.slice() };
  return { primary: '', secondary: [] };
}
/* תרגילים שנשמרו לפני שהיו קבוצות שרירים — משלימים בניחוש בטעינה */
function fillMuscles(ex) {
  if (!ex.primary && !(ex.secondary || []).length) Object.assign(ex, guessMuscles(ex.name));
  if (!Array.isArray(ex.secondary)) ex.secondary = [];
  return ex;
}

/* תוכניות הבסיס — פול-באדי A/B לסירוגין. reps הוא תחתית הטווח (שם מתחילים
 * ומטפסים), reps2 היא התקרה שאחריה מעלים משקל. kg הוא נקודת פתיחה בלבד. */
const STARTER_PROGRAMS = [
  ['אימון A', [
    ['סקוואט',            'legs',      ['core'],               3, 6, 8,  40],
    ['בנץ׳ פרס',          'chest',     ['arms', 'shoulders'],  3, 6, 8,  40],
    ['מתח',               'back',      ['arms'],               3, 6, 8,   0],
    ['דחיקת כתפיים',      'shoulders', ['arms'],               3, 8, 10, 20],
    ['כפיפת מרפקים',      'arms',      [],                     3, 10, 12, 10],
  ]],
  ['אימון B', [
    ['דדליפט רומני',      'legs',      ['back', 'core'],       3, 8, 10, 40],
    ['מקבילים',           'chest',     ['arms'],               3, 8, 10,  0],
    ['חתירה',             'back',      ['arms'],               3, 8, 10, 30],
    ['הרמות לצדדים',      'shoulders', [],                     3, 10, 12, 6],
    ['פשיטת מרפקים',      'arms',      [],                     3, 10, 12, 10],
  ]],
];
function starterPrograms() {
  return STARTER_PROGRAMS.map(([name, exs]) => ({
    id: uid(), name,
    exercises: exs.map(([exName, primary, secondary, nSets, reps, reps2, kg]) => ({
      id: uid(), name: exName, primary, secondary: secondary.slice(), reps2,
      sets: Array.from({ length: nSets }, () => ({ reps, kg })),
    })),
  }));
}

let programs = [], sessions = [], active = null;

const uid = () => Math.random().toString(36).slice(2, 9);
function jsonGet(key, fallback) {
  try { const v = JSON.parse(localStorage.getItem(key)); return v == null ? fallback : v; } catch { return fallback; }
}
function jsonSet(key, v) { try { localStorage.setItem(key, JSON.stringify(v)); } catch {} }

function loadTraining() {
  programs = jsonGet(PROGRAMS_KEY, []);
  sessions = jsonGet(SESSIONS_KEY, []);
  active = jsonGet(ACTIVE_KEY, null);
  if (!Array.isArray(programs)) programs = [];
  if (!Array.isArray(sessions)) sessions = [];
  for (const p of programs) for (const ex of (p.exercises || [])) fillMuscles(ex);
  for (const s of sessions) for (const e of (s.entries || [])) fillMuscles(e);
  if (active) for (const e of (active.entries || [])) fillMuscles(e);
  sessions.sort((a, b) => a.date.localeCompare(b.date));
}
const savePrograms = () => jsonSet(PROGRAMS_KEY, programs);
const saveSessions = () => jsonSet(SESSIONS_KEY, sessions);
function saveActive() {
  try {
    if (active) localStorage.setItem(ACTIVE_KEY, JSON.stringify(active));
    else localStorage.removeItem(ACTIVE_KEY);
  } catch {}
}

/* 1RM משוער (Epley) — מאחד משקל וחזרות למספר אחד בר-השוואה בין אימונים */
function e1rm(kg, reps) { return kg > 0 && reps > 0 ? kg * (1 + reps / 30) : 0; }

/* סיכום תרגיל בתוך אימון. complete = כל הסטים בוצעו במלוא החזרות המתוכננות */
function entryStats(entry) {
  let best = 0, done = 0, full = 0;
  const sets = entry.sets || [];
  for (const s of sets) {
    if (!s.done) continue;
    done++;
    if (s.reps >= (s.pReps ?? s.reps)) full++;
    best = Math.max(best, e1rm(s.kg, s.reps));
  }
  return { best, done, planned: sets.length, complete: sets.length > 0 && full === sets.length };
}
function sessionStats(s) {
  let sets = 0;
  for (const e of (s.entries || [])) sets += entryStats(e).done;
  return { sets };
}

/* היסטוריית תרגיל ל-progressive overload. תרגיל חלופי (sub) נספר לשריר
 * אבל לא כאן — משקלים של תנועה אחרת היו מזהמים את מגמת התרגיל המתוכנן. */
function exerciseHistory(name) {
  const out = [];
  for (const s of sessions) {
    const e = (s.entries || []).find(x => x.name === name && !x.sub);
    if (!e) continue;
    const st = entryStats(e);
    if (st.done) out.push({ date: s.date, entry: e, ...st });
  }
  return out;
}
function allExerciseNames() {
  const set = new Set();
  for (const p of programs) for (const e of (p.exercises || [])) set.add(e.name);
  for (const s of sessions) for (const e of (s.entries || [])) if (!e.sub) set.add(e.name);
  return [...set];
}

/* כיסוי קבוצות השרירים בחלון מתגלגל. עבודה משנית נספרת ככיסוי (כפי שנקבע),
 * אבל נשמרת בנפרד כדי שאפשר יהיה להראות מה קיבל עבודה ישירה ומה לא. */
function muscleCoverage(days = COVER_DAYS) {
  const from = new Date(todayISO());
  from.setDate(from.getDate() - (days - 1));
  const fromISO = from.toISOString().slice(0, 10);
  const out = {};
  for (const k of MUSCLE_KEYS) out[k] = { primary: 0, secondary: 0, sets: 0 };
  for (const s of sessions) {
    if (s.date < fromISO) continue;
    for (const e of (s.entries || [])) {
      const st = entryStats(e);
      if (!st.done) continue;
      if (out[e.primary]) { out[e.primary].primary++; out[e.primary].sets += st.done; }
      for (const g of (e.secondary || [])) if (out[g] && g !== e.primary) { out[g].secondary++; out[g].sets += st.done; }
    }
  }
  return out;
}
/* מה עשית בתרגיל הזה בפעם הקודמת — מוצג במצב אימון */
function prevEntry(name) {
  const h = exerciseHistory(name);
  return h.length ? h[h.length - 1] : null;
}

/* הצעת העלאה: אותו משקל מרבי בשני האימונים האחרונים, ובשניהם כל הסטים
 * הושלמו במלוא החזרות. אז — ורק אז — הגוף מוכן לקפיצה הבאה. */
function overloadSuggestion(name) {
  const h = exerciseHistory(name);
  if (h.length < OVERLOAD_N) return null;
  const recent = h.slice(-OVERLOAD_N);
  if (!recent.every(x => x.complete)) return null;
  const tops = recent.map(x => Math.max(...x.entry.sets.filter(s => s.done).map(s => s.kg)));
  if (new Set(tops).size !== 1 || !tops[0]) return null;
  return { name, from: tops[0], to: tops[0] + STEP_KG };
}
function allSuggestions() {
  return allExerciseNames().map(overloadSuggestion).filter(Boolean);
}

/* ---------- מצב אימון ---------- */
/* מתי בוצעה התוכנית לאחרונה — לפי מזהה, ובנפילה לפי שם, כדי ששחזור
 * התוכניות (שמייצר מזהים חדשים) לא יאפס את ההיסטוריה שלהן */
function lastDoneOf(p) {
  for (let i = sessions.length - 1; i >= 0; i--)
    if (sessions[i].programId === p.id || sessions[i].programName === p.name) return sessions[i].date;
  return null;
}
/* הבא בתור בסבב = זה שהכי מזמן לא בוצע; תוכנית שטרם בוצעה קודמת לכולן */
function suggestedProgram() {
  if (!programs.length) return null;
  return programs.slice().sort((a, b) => (lastDoneOf(a) || '').localeCompare(lastDoneOf(b) || ''))[0];
}

function openPicker() {
  if (!programs.length) { openProgram(); return; }
  if (active) { openWorkout(); return; }
  // תוכנית אחת = אין מה לבחור, ותפריט בן פריט אחד הוא רק חיכוך
  if (programs.length === 1) { startWorkout(programs[0].id); return; }

  const sug = suggestedProgram();
  $('pick-list').innerHTML = programs.map(p => {
    const done = lastDoneOf(p);
    const exs = p.exercises || [];
    const sets = exs.reduce((a, ex) => a + (ex.sets || []).length, 0);
    return `<button class="pick-row${p.id === sug.id ? ' next' : ''}" data-pick="${p.id}">
      <span class="pick-main">
        <b>${p.name || 'ללא שם'}</b>
        <small>${exs.length} תרגילים · ${sets} סטים · ${done ? `בוצע ${shortDateY(done)}` : 'טרם בוצע'}</small>
        <small class="pick-exs">${exs.map(e => e.name).join(' · ')}</small>
      </span>
      ${p.id === sug.id ? '<em class="pick-tag">הבא בתור</em>' : ''}
    </button>`;
  }).join('');
  $('pick-modal').classList.remove('hidden');
}
const closePicker = () => $('pick-modal').classList.add('hidden');

$('pick-modal').addEventListener('click', e => {
  if (e.target.closest('[data-close]')) { closePicker(); return; }
  const row = e.target.closest('[data-pick]');
  if (row) { closePicker(); startWorkout(row.dataset.pick); }
});

/* סטים לפתיחת תרגיל: המשקל והחזרות שבוצעו בפועל בפעם הקודמת הם נקודת
 * הפתיחה הטבעית. אין היסטוריה — נופלים לתבנית התוכנית. pReps נשאר תמיד
 * מהתוכנית, כי הוא מודד השלמה מול היעד המתוכנן ולא מול הביצוע הקודם. */
function seedSets(ex) {
  const tpl = (ex.sets || []).map(s => ({ pReps: s.reps, reps: s.reps, kg: s.kg, done: false }));
  const prev = prevEntry(ex.name);
  const did = prev ? (prev.entry.sets || []).filter(s => s.done) : [];
  if (!did.length) return tpl;
  return tpl.map((s, i) => {
    const p = did[i] || did[did.length - 1];
    return { ...s, reps: p.reps, kg: p.kg };
  });
}

async function startWorkout(programId) {
  if (!programs.length) { openProgram(); return; }
  if (active) {
    const ok = await askConfirm('יש אימון פתוח', {
      note: `האימון "${active.programName}" עדיין פתוח. להתחיל אימון חדש במקומו? מה שסימנת בו לא יישמר.`,
      ok: 'התחל חדש', cancel: 'חזור לאימון', danger: true,
    });
    if (!ok) { openWorkout(); return; }
  }
  const p = programs.find(x => x.id === programId) || programs[0];
  active = {
    id: uid(), date: todayISO(), started: Date.now(),
    programId: p.id, programName: p.name, note: '', idx: 0,
    entries: (p.exercises || []).map(ex => ({
      exId: ex.id, name: ex.name, primary: ex.primary || '', secondary: (ex.secondary || []).slice(),
      reps2: ex.reps2 || null,
      sub: null, skipped: false,
      sets: seedSets(ex),
    })),
  };
  saveActive();
  openWorkout();
}

/* ---------- ניווט בין התרגילים ---------- */
const entryDone = e => e.sets.length > 0 && e.sets.every(s => s.done);
const entryOpen = e => !e.skipped && !entryDone(e);
/* התרגיל הפתוח הבא, במחזוריות — כך ש"החלף תרגיל" חוזר אחר כך לסדר המקורי */
function nextOpenIdx(from) {
  const n = active.entries.length;
  for (let i = 1; i <= n; i++) {
    const j = (from + i) % n;
    if (entryOpen(active.entries[j])) return j;
  }
  return -1;
}
function goToExercise(i) {
  active.idx = i; tmEdit = null; saveActive();
  snapToCard(i, true);
  renderDots();
}
/* נקרא אחרי סימון סט: אם התרגיל הושלם — מחליק אוטומטית לתרגיל הבא */
function advanceIfDone() {
  const cur = active.entries[active.idx];
  if (!cur || !entryDone(cur)) return false;
  const from = active.idx;
  const next = nextOpenIdx(from);
  if (next < 0) return false;
  // אם בינתיים עברת ידנית לתרגיל אחר — לא חוטפים לך את המסך
  setTimeout(() => { if (active && active.idx === from) goToExercise(next); }, 520);
  return true;
}
/* רק הנקודות — כדי לא לבנות מחדש את הכרטיסים באמצע גלילה */
function renderDots() {
  if (!active) return;
  $('tm-dots').innerHTML = active.entries.map((e, i) => {
    const cls = i === active.idx ? 'cur' : e.skipped ? 'skip' : entryDone(e) ? 'ok' : '';
    return `<button class="tm-dot ${cls}" data-go="${i}" aria-label="${e.name}"></button>`;
  }).join('');
}
/* כל הכרטיסים נמצאים ב-DOM (כדי שההחלקה תהיה גלילה טבעית), ולכן פעולות
 * הכלים חייבות לפעול על הכרטיס שנלחץ — לא על active.idx. */
function skipExercise(ei) {
  const cur = active.entries[ei];
  if (!cur) return;
  cur.skipped = true;
  cur.sets.forEach(s => { s.done = false; });
  const next = nextOpenIdx(ei);
  saveActive();
  renderWorkout();
  if (next < 0) toast('כל התרגילים טופלו'); else goToExercise(next);
}
/* תרגיל חלופי שעובד על אותם שרירים — נספר לקבוצת השריר, לא ל-overload */
async function substituteExercise(ei) {
  const cur = active.entries[ei];
  if (!cur) return;
  const name = await askText('תרגיל חלופי', {
    value: cur.sub || '', placeholder: 'שם התרגיל שאתה מבצע',
    note: `במקום <b>${cur.name}</b>. ייספר לקבוצת השריר, אבל לא למעקב ההתקדמות של התרגיל המקורי.`,
  });
  if (name === null) return;
  const t = name.trim();
  cur.sub = t || null;
  saveActive();
  renderWorkout();
  if (t) toast(`נרשם: ${t} — נספר ל${MUSCLES[cur.primary] || 'קבוצת השריר'}`);
}
function openWorkout() {
  if (!active) return;
  $('train-mode').classList.remove('hidden');
  document.body.classList.add('tm-open');
  renderWorkout();
}
function closeWorkout() {
  $('train-mode').classList.add('hidden');
  document.body.classList.remove('tm-open');
  tmEdit = null;
}
async function discardWorkout() {
  const st = active ? sessionStats(active) : { sets: 0 };
  const ok = await askConfirm('לבטל את האימון?', {
    note: st.sets ? `${st.sets} סטים שסימנת יימחקו ולא יישמרו בהיסטוריה.`
      : 'לא סימנת סטים, אז לא ייאבד מידע.',
    ok: 'בטל אימון', cancel: 'המשך אימון', danger: true,
  });
  if (!ok) return;
  active = null; saveActive(); closeWorkout(); renderTrain();
}
async function finishWorkout() {
  if (!active) return;
  const st = sessionStats(active);
  if (!st.sets) {
    const ok = await askConfirm('לא סומן אף סט', {
      note: 'בלי סטים מסומנים אין מה לשמור. לסגור את האימון?',
      ok: 'סגור בלי לשמור', cancel: 'חזור לאימון', danger: true,
    });
    if (!ok) return;
    active = null; saveActive(); closeWorkout(); renderTrain(); return;
  }
  // שומרים רק את מה שבוצע בפועל — סט שלא סומן לא קרה
  const rec = {
    ...active,
    entries: active.entries
      .map(e => ({ ...e, sets: e.sets.filter(s => s.done) }))
      .filter(e => e.sets.length),
  };
  delete rec.started; delete rec.idx;
  rec.entries.forEach(e => { delete e.skipped; });
  sessions.push(rec);
  sessions.sort((a, b) => a.date.localeCompare(b.date));
  saveSessions();
  // אימון כוח שבוצע מסמן גם את לוח ה-V השבועי
  strengthChecks[active.date] = true; saveStrength();
  active = null; saveActive();
  closeWorkout();
  renderStrength(); renderTrain();
  if (typeof renderLab === 'function') renderLab();
  showSummary(rec);
}

/* =========================================================================
 * דיאלוג אישור / קלט — מחליף confirm ו-prompt, שחסומים בחלק מה-webviews
 * ומחזירים שם false/null בלי להציג כלום.
 * ========================================================================= */
let askResolve = null;

function askClose(val) {
  const r = askResolve;
  askResolve = null;
  $('ask-modal').classList.add('hidden');
  document.body.classList.remove('ask-open');
  if (r) r(val);
}

function askOpen({ title, note = '', field = '', choices = '', actions, focus }) {
  // דיאלוג פתוח כבר — סוגרים אותו כ"ביטול" כדי שלא ייתקע ממתין לנצח
  if (askResolve) askClose(null);
  $('ask-title').textContent = title;
  const noteEl = $('ask-note');
  noteEl.innerHTML = note;
  noteEl.classList.toggle('hidden', !note);
  $('ask-field').innerHTML = field;
  $('ask-choices').innerHTML = choices;
  $('ask-actions').innerHTML = actions;
  $('ask-modal').classList.remove('hidden');
  document.body.classList.add('ask-open');
  if (focus) requestAnimationFrame(() => { const i = $(focus); if (i) { i.focus(); i.select?.(); } });
  return new Promise(res => { askResolve = res; });
}

/* אישור כן/לא. danger מסמן פעולה הרסנית באדום. */
function askConfirm(title, { note = '', ok = 'אישור', cancel = 'ביטול', danger = false } = {}) {
  return askOpen({
    title, note,
    actions: `<button type="button" class="btn-ghost" data-ask="0">${cancel}</button>
      <button type="button" class="btn-primary ${danger ? 'btn-danger' : ''}" data-ask="1">${ok}</button>`,
  }).then(v => v === '1');
}

/* קלט טקסט. מחזיר את הטקסט, או null אם בוטל. */
function askText(title, { value = '', note = '', placeholder = '', ok = 'שמירה' } = {}) {
  return askOpen({
    title, note,
    field: `<label class="field ask-input">
      <input type="text" id="ask-in" value="${String(value).replace(/"/g, '&quot;')}"
        placeholder="${placeholder.replace(/"/g, '&quot;')}" autocomplete="off"></label>`,
    actions: `<button type="button" class="btn-ghost" data-ask="">ביטול</button>
      <button type="button" class="btn-primary" data-ask="ok">${ok}</button>`,
    focus: 'ask-in',
  }).then(v => v === 'ok' ? ($('ask-in')?.value ?? '') : null);
}

/* בחירה מרשימת פעולות. כל אפשרות היא {key, label, sub, danger}. */
function askChoice(title, options, { note = '' } = {}) {
  return askOpen({
    title, note,
    choices: `<div class="ask-list">${options.map(o =>
      `<button type="button" class="ask-row ${o.danger ? 'danger' : ''}" data-ask="${o.key}">
        <span class="ask-row-lb">${o.label}</span>
        ${o.sub ? `<small>${o.sub}</small>` : ''}</button>`).join('')}</div>`,
    actions: `<button type="button" class="btn-ghost tr-wide" data-ask="">ביטול</button>`,
  });
}

$('ask-modal').addEventListener('click', e => {
  if (e.target.closest('[data-close]')) { askClose(null); return; }
  const b = e.target.closest('[data-ask]');
  if (b) askClose(b.dataset.ask || null);
});
$('ask-modal').addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.id === 'ask-in') { e.preventDefault(); askClose('ok'); }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && askResolve) askClose(null);
});

/* מצב עריכה של תא משקל בתוך מצב אימון: {ei, si} או null */
let tmEdit = null;

/* עדכון נקודתי של סט בודד. בנייה מחדש של כל הכרטיסים על כל לחיצת +/−
 * זרקה את הגלילה ואת שדה הקלט הפתוח — כאן נוגעים רק במה שהשתנה. */
function patchSet(ei, si) {
  const entry = active?.entries[ei];
  const s = entry?.sets[si];
  if (!s) return;
  const row = $('tm-body').querySelector(`.tm-set[data-ei="${ei}"][data-si="${si}"]`);
  if (!row) { renderWorkout(); return; }
  const kgEl = row.querySelector('.tm-v');
  if (kgEl) kgEl.textContent = fmt(s.kg, s.kg % 1 ? 1 : 0);
  const repEl = row.querySelectorAll('.tm-field')[1]?.querySelector('b');
  if (repEl) repEl.textContent = s.reps;
  row.classList.toggle('done', !!s.done);
  // הכפתור מציג מספר כשלא בוצע וסימן ✓ כשבוצע
  const okBtn = row.querySelector('.tm-ok');
  if (okBtn) okBtn.innerHTML = s.done ? icon('check', 20) : `<span class="tm-si">${si + 1}</span>`;

  const card = $('tm-body').querySelector(`[data-card="${ei}"]`);
  if (card) {
    card.classList.toggle('complete', entryDone(entry));
    card.classList.toggle('skipped', !!entry.skipped);
    const pos = card.querySelector('.tm-pos b');
    if (pos) pos.textContent = `${entry.sets.filter(x => x.done).length}/${entry.sets.length}`;
  }
  patchProgress();
  renderDots();
}

/* פס ההתקדמות ומונה הסטים בראש מצב האימון */
function patchProgress() {
  if (!active) return;
  const es = active.entries;
  const total = es.reduce((a, e) => a + e.sets.length, 0);
  const done = es.reduce((a, e) => a + e.sets.filter(s => s.done).length, 0);
  $('tm-prog').innerHTML = `<i style="width:${total ? Math.round(done / total * 100) : 0}%"></i>`;
  $('tm-count').textContent = `${done}/${total} סטים`;
}

/* מרנדר את כל התרגילים כפייג'ר אופקי — כך שההחלקה היא גלילה טבעית של
 * הדפדפן, באותה מוסכמת scroll-snap שבה עובד הפייג'ר הראשי של האפליקציה. */
function renderWorkout(animate) {
  if (!active) return;
  const es = active.entries;
  const total = es.reduce((a, e) => a + e.sets.length, 0);
  const doneSets = es.reduce((a, e) => a + e.sets.filter(s => s.done).length, 0);
  const pct = total ? Math.round(doneSets / total * 100) : 0;
  $('tm-title').textContent = active.programName;
  $('tm-prog').innerHTML = `<i style="width:${pct}%"></i>`;
  $('tm-count').textContent = `${doneSets}/${total} סטים`;

  $('tm-dots').innerHTML = es.map((e, i) => {
    const cls = i === active.idx ? 'cur' : e.skipped ? 'skip' : entryDone(e) ? 'ok' : '';
    return `<button class="tm-dot ${cls}" data-go="${i}" aria-label="${e.name}"></button>`;
  }).join('');

  if (!es.length) { $('tm-body').innerHTML = '<p class="tm-none">אין תרגילים בתוכנית.</p>'; return; }

  $('tm-body').innerHTML = es.map((e, ei) => {
    const prev = prevEntry(e.name);
    const prevTxt = prev
      ? `${shortDate(prev.date)} · ${prev.entry.sets.filter(s => s.done)
        .map(s => `${fmt(s.kg, s.kg % 1 ? 1 : 0)}×${s.reps}`).join(' · ')}`
      : 'אימון ראשון בתרגיל הזה';
    const sug = overloadSuggestion(e.name);
    const groups = [e.primary, ...(e.secondary || []).filter(g => g !== e.primary)]
      .filter(g => MUSCLES[g])
      .map((g, i) => `<span class="tm-mg ${i ? 'sec' : ''}">${MUSCLES[g]}</span>`).join('')
      // טווח החזרות של התוכנית — מטפסים בתוכו, ובתקרה מעלים משקל
      + (e.reps2 ? `<span class="tm-mg rng">${e.sets[0]?.reps ?? ''}–${e.reps2} חזרות</span>` : '');
    const done = e.sets.filter(s => s.done).length;

    return `<section class="tm-card ${e.skipped ? 'skipped' : ''} ${entryDone(e) ? 'complete' : ''}" data-card="${ei}">
      <header class="tm-chead">
        <div class="tm-pos">תרגיל ${ei + 1} מתוך ${es.length}<b>${done}/${e.sets.length}</b></div>
        <h3 class="tm-name">${e.sub || e.name}</h3>
        ${e.sub ? `<p class="tm-subnote">${icon('info', 13)} במקום ${e.name} · נספר לקבוצת השריר בלבד</p>` : ''}
        <div class="tm-mgs">${groups}</div>
        <p class="tm-prev">${e.sub ? '' : prevTxt}</p>
        ${sug && !e.sub ? `<p class="tm-sug">${icon('bolt', 14)} מוכן ל-${fmt(sug.to, sug.to % 1 ? 1 : 0)} ק״ג?</p>` : ''}
        ${e.skipped ? '<p class="tm-skipped">התרגיל דולג. סמן סט כדי לחזור אליו.</p>' : ''}
      </header>

      <div class="tm-sets" data-n="${e.sets.length}">
        ${e.sets.map((s, si) => {
          const editing = tmEdit && tmEdit.ei === ei && tmEdit.si === si;
          const kgTxt = fmt(s.kg, s.kg % 1 ? 1 : 0);
          return `<div class="tm-set ${s.done ? 'done' : ''}" data-ei="${ei}" data-si="${si}">
            <div class="tm-shead">
              <button class="tm-ok" data-act="done" aria-label="${s.done ? 'בוטל סימון בוצע' : 'סמן בוצע'}">${s.done ? icon('check', 20) : `<span class="tm-si">${si + 1}</span>`}</button>
              <span class="tm-n">סט ${si + 1}</span>
            </div>
            <div class="tm-fields">
              <div class="tm-field">
                <button class="tm-pm" data-act="kg-" aria-label="הורדת משקל">−</button>
                <span class="tm-fv">
                  ${editing
                    ? `<input class="tm-kgin" type="number" inputmode="decimal" step="0.5" min="0" value="${s.kg}" aria-label="משקל">`
                    : `<button class="tm-v" data-act="kg=">${kgTxt}</button>`}
                  <small>ק״ג</small>
                </span>
                <button class="tm-pm" data-act="kg+" aria-label="העלאת משקל">+</button>
              </div>
              <div class="tm-field">
                <button class="tm-pm" data-act="rep-" aria-label="פחות חזרות">−</button>
                <span class="tm-fv"><b>${s.reps}</b><small>חזרות</small></span>
                <button class="tm-pm" data-act="rep+" aria-label="יותר חזרות">+</button>
              </div>
            </div>
          </div>`;
        }).join('')}
        <button class="tm-addset" data-tool="addset">+ הוסף סט</button>
      </div>

      <div class="tm-tools">
        <button data-tool="skip">${e.skipped ? 'בטל דילוג' : 'דלג על התרגיל'}</button>
        <button data-tool="switch">החלף תרגיל</button>
        <button data-tool="sub">${e.sub ? 'בטל חלופי' : 'מבצע תרגיל אחר'}</button>
      </div>
    </section>`;
  }).join('');

  snapToCard(active.idx, false);
  $('tm-note').value = active.note || '';
  const inp = $('tm-body').querySelector('.tm-kgin');
  if (inp) { inp.focus(); inp.select(); }
}

/* הצמדה לכרטיס — אותה טכניקה כמו snapToPage: מדידת דלתא (אגנוסטי ל-RTL)
 * והשבתה זמנית של ההצמדה בקפיצה מיידית, ש-scroll-snap-stop לא יבלום אותה. */
/* חותמת זמן של הצמדה תכנותית — מאזין הגלילה מתעלם בזמן האנימציה, אחרת
 * מיקום ביניים היה דורס את active.idx וקובע תרגיל שגוי כנוכחי. */
let tmSnapUntil = 0;

function snapToCard(idx, smooth) {
  const body = $('tm-body');
  const card = body.querySelector(`[data-card="${idx}"]`);
  if (!card) return;
  const delta = card.getBoundingClientRect().left - body.getBoundingClientRect().left
    - (body.clientWidth - card.clientWidth) / 2;
  if (Math.abs(delta) < 1) return;
  tmSnapUntil = Date.now() + (smooth ? 800 : 120);
  if (smooth) { body.scrollBy({ left: delta, behavior: 'smooth' }); return; }
  const prevSnap = body.style.scrollSnapType;
  body.style.scrollSnapType = 'none';
  body.scrollBy({ left: delta, behavior: 'instant' });
  body.style.scrollSnapType = prevSnap;
}
/* איזה כרטיס הכי קרוב למרכז — עובד ב-RTL וב-LTR כאחד */
function nearestCard() {
  const body = $('tm-body');
  const mid = body.getBoundingClientRect().left + body.clientWidth / 2;
  let best = 0, bestD = Infinity;
  body.querySelectorAll('[data-card]').forEach(c => {
    const r = c.getBoundingClientRect();
    const d = Math.abs(r.left + r.width / 2 - mid);
    if (d < bestD) { bestD = d; best = +c.dataset.card; }
  });
  return best;
}

/* בחירה ידנית של תרגיל מתוך התוכנית — אחריו הניווט חוזר לסדר המקורי */
function openSwitcher() {
  if (!active) return;
  $('sw-list').innerHTML = active.entries.map((e, i) => {
    const state = e.skipped ? 'דולג' : entryDone(e) ? 'הושלם' : `${e.sets.filter(s => s.done).length}/${e.sets.length} סטים`;
    return `<button class="sw-row ${i === active.idx ? 'cur' : ''}" data-go="${i}">
      <span class="sw-nm">${e.sub || e.name}</span>
      <span class="sw-st">${state}</span></button>`;
  }).join('');
  $('switch-modal').classList.remove('hidden');
}
function closeSwitcher() { $('switch-modal').classList.add('hidden'); }

/* סיכום בסוף האימון — סטים, השוואה לפעם הקודמת, ושיאים אישיים */
function showSummary(rec) {
  const st = sessionStats(rec);
  const prevSame = sessions.filter(s => s.programId === rec.programId && s.id !== rec.id).pop();
  const pv = prevSame ? sessionStats(prevSame).sets : null;
  const prs = [];
  for (const e of rec.entries) {
    const h = exerciseHistory(e.name);
    const cur = h[h.length - 1];
    const before = h.slice(0, -1);
    if (cur && before.length && cur.best > Math.max(...before.map(x => x.best))) prs.push(e.name);
  }
  const delta = pv == null ? '' : (() => {
    const d = st.sets - pv;
    if (!d) return '<p class="ts-line">אותו מספר סטים כמו בפעם הקודמת.</p>';
    return `<p class="ts-line">${d > 0 ? 'עוד' : 'פחות'} <b>${Math.abs(d)} סטים</b> לעומת הפעם הקודמת.</p>`;
  })();
  $('ts-body').innerHTML = `
    <div class="ts-tiles one">
      <div class="ts-tile"><small>סטים</small><b>${st.sets}</b><i>הושלמו</i></div>
    </div>${delta}
    ${prs.length ? `<p class="ts-pr">${icon('trophy', 16)} שיא אישי חדש: <b>${prs.join(' · ')}</b></p>` : ''}`;
  $('train-summary').classList.remove('hidden');
}

/* כיסוי הגוף ב-7 הימים — הנקודה של תוכנית פול-באדי היא לא לפספס קבוצה */
function coverageMarkup() {
  const cov = muscleCoverage();
  const missing = MUSCLE_KEYS.filter(k => !cov[k].primary && !cov[k].secondary);
  const line = !sessions.length ? ''
    : missing.length === 0
      ? `<p class="tr-note">כל קבוצות השרירים קיבלו עבודה ב-${COVER_DAYS} הימים האחרונים.</p>`
      : `<p class="tr-note">לא קיבלו עבודה: <b>${missing.map(k => MUSCLES[k]).join(' · ')}</b>.</p>`;
  return `<div class="tr-sec">
    <h3>${icon('dumbbell', 15)} כיסוי הגוף · ${COVER_DAYS} ימים</h3>
    <div class="cov-grid">${MUSCLE_KEYS.map(k => {
      const c = cov[k];
      const cls = c.primary ? 'full' : c.secondary ? 'part' : 'none';
      const sub = c.primary ? `${c.sets} סטים` : c.secondary ? 'עקיף בלבד' : 'לא נעבד';
      return `<div class="cov ${cls}"><b>${MUSCLES[k]}</b><small>${sub}</small></div>`;
    }).join('')}</div>${line}</div>`;
}

/* ---------- כרטיס הניתוח בעמוד הפעילות ---------- */
function renderTrain() {
  const el = $('train-card');
  if (!programs.length && !sessions.length) {
    el.innerHTML = `<article class="card train-empty">
      <div class="body-head"><h2>ניתוח אימון</h2></div>
      <p class="tr-empty">הזן את תוכנית האימונים פעם אחת, ומכאן והלאה כל אימון יתועד בלחיצות
        — עם מעקב אחר העלאת המשקלים (progressive overload) וגרף השתפרות לכל תרגיל.</p>
      <button class="btn-primary tr-wide" id="tr-new">יצירת תוכנית אימונים</button>
    </article>`;
    return;
  }
  const sug = allSuggestions();
  const last = sessions[sessions.length - 1];
  const names = allExerciseNames();
  if (!names.includes(state.trainEx)) state.trainEx = names[0] || '';

  const lastTxt = last ? (() => {
    const st = sessionStats(last);
    return `<div class="tr-last"><span>${longDate(last.date)} · ${last.programName}</span>
      <b>${st.sets} סטים</b></div>`;
  })() : '<p class="tr-empty">עוד לא תועד אימון. לחץ "התחל אימון" כדי להתחיל.</p>';

  el.innerHTML = `<article class="card">
    <div class="body-head"><h2>ניתוח אימון</h2>
      <button class="world-link tr-manage" id="tr-manage">תוכניות ‹</button></div>
    ${lastTxt}
    <button class="btn-primary tr-wide" id="tr-start">${active ? 'המשך אימון' : 'התחל אימון'}</button>
    ${coverageMarkup()}
    ${sug.length ? `<div class="tr-sugs"><h3>${icon('bolt', 15)} מוכן להעלות משקל</h3>
      <div class="tr-chips">${sug.map(s => `<span class="tr-chip">${s.name}
        <b>${fmt(s.from, s.from % 1 ? 1 : 0)}→${fmt(s.to, s.to % 1 ? 1 : 0)}</b></span>`).join('')}</div></div>` : ''}
    ${sessions.length ? `<div class="tr-sec"><h3>היסטוריה</h3>
      <div class="tr-hist">${sessions.slice(-8).reverse().map(s => {
        const st = sessionStats(s);
        return `<button class="tr-row" data-sid="${s.id}">
          <span class="tr-d">${shortDate(s.date)}</span>
          <span class="tr-nm">${s.programName}</span>
          <span class="tr-v">${st.sets} סטים</span>
          <span class="tr-go">›</span></button>`;
      }).join('')}</div></div>` : ''}
  </article>`;
}


/* ---------- עורך התוכניות ---------- */
let pgDraft = null;   // התוכנית שבעריכה (עותק — נשמר רק ב"שמירה")

function openProgram(id) {
  const src = programs.find(p => p.id === id);
  pgDraft = src
    ? JSON.parse(JSON.stringify(src))
    : { id: uid(), name: '', exercises: [{ id: uid(), name: '', sets: [{ reps: 10, kg: 20 }] }] };
  renderProgram();
  $('program-modal').classList.remove('hidden');
}
function closeProgram() { $('program-modal').classList.add('hidden'); pgDraft = null; }

/* בורר קבוצות השריר של תרגיל — מופרד כדי שאפשר יהיה לרענן רק אותו
 * כשהניחוש מתעדכן תוך כדי הקלדת שם התרגיל, בלי לאבד את הפוקוס בשדה. */
function mgMarkup(ex) {
  return `<label class="pg-mglab">שריר ראשי
      <select data-act="primary">
        <option value="">—</option>
        ${MUSCLE_KEYS.map(k => `<option value="${k}" ${ex.primary === k ? 'selected' : ''}>${MUSCLES[k]}</option>`).join('')}
      </select></label>
    <div class="pg-mgsec"><small>משניים</small><div class="pg-mgchips">
      ${MUSCLE_KEYS.filter(k => k !== ex.primary).map(k =>
        `<button class="pg-mgchip ${(ex.secondary || []).includes(k) ? 'on' : ''}"
          data-act="secondary" data-mg="${k}">${MUSCLES[k]}</button>`).join('')}
    </div></div>`;
}

function renderProgram() {
  if (!pgDraft) return;
  $('pg-title').textContent = programs.some(p => p.id === pgDraft.id) ? 'עריכת תוכנית' : 'תוכנית חדשה';
  $('pg-name').value = pgDraft.name || '';
  $('pg-ex').innerHTML = pgDraft.exercises.map((ex, ei) => `
    <div class="pg-card" data-ei="${ei}">
      <div class="pg-exhead">
        <input class="pg-exname" data-act="exname" value="${(ex.name || '').replace(/"/g, '&quot;')}"
          placeholder="שם התרגיל (למשל סקוואט)" aria-label="שם התרגיל">
        <button class="pg-del" data-act="exdel" aria-label="מחיקת תרגיל">✕</button>
      </div>
      <div class="pg-mg">${mgMarkup(ex)}</div>
      <div class="pg-sets">
        <div class="pg-shead"><span>סט</span><span>חזרות</span><span>ק״ג</span><span></span></div>
        ${ex.sets.map((s, si) => `<div class="pg-set" data-si="${si}">
          <span class="pg-n">${si + 1}</span>
          <input type="number" data-act="reps" min="1" max="100" inputmode="numeric" value="${s.reps}" aria-label="חזרות">
          <input type="number" data-act="kg" min="0" max="500" step="0.5" inputmode="decimal" value="${s.kg}" aria-label="משקל">
          <button class="pg-del" data-act="setdel" aria-label="מחיקת סט">✕</button>
        </div>`).join('')}
      </div>
      <button class="pg-add" data-act="setadd">+ סט</button>
    </div>`).join('');
  const other = programs.filter(p => p.id !== pgDraft.id);
  $('pg-list').innerHTML = other.length
    ? `<div class="pg-others"><small>תוכניות קיימות</small>${other.map(p =>
      `<button class="pg-other" data-pid="${p.id}">${p.name || 'ללא שם'}
        <em>${(p.exercises || []).length} תרגילים</em></button>`).join('')}</div>`
    : '';
}

function saveProgram() {
  if (!pgDraft) return;
  pgDraft.name = ($('pg-name').value || '').trim();
  if (!pgDraft.name) { toast('צריך שם לתוכנית'); return; }
  pgDraft.exercises = pgDraft.exercises
    .map(ex => ({ ...ex, name: (ex.name || '').trim(), sets: ex.sets.filter(s => s.reps > 0) }))
    .filter(ex => ex.name && ex.sets.length);
  if (!pgDraft.exercises.length) { toast('צריך לפחות תרגיל אחד עם סט'); return; }
  const i = programs.findIndex(p => p.id === pgDraft.id);
  if (i >= 0) programs[i] = pgDraft; else programs.push(pgDraft);
  savePrograms();
  closeProgram();
  renderTrain();
  toast('התוכנית נשמרה');
}
async function deleteProgram() {
  if (!pgDraft || !programs.some(p => p.id === pgDraft.id)) { closeProgram(); return; }
  const ok = await askConfirm('למחוק את התוכנית?', {
    note: `"${pgDraft.name || 'ללא שם'}" תימחק. האימונים שכבר תועדו לפיה יישארו בהיסטוריה.`,
    ok: 'מחק תוכנית', cancel: 'ביטול', danger: true,
  });
  if (!ok) return;
  programs = programs.filter(p => p.id !== pgDraft.id);
  savePrograms(); closeProgram(); renderTrain();
}

/* ---------- עריכת אימון שנשמר ---------- */
async function openPastSession(sid) {
  const s = sessions.find(x => x.id === sid);
  if (!s) return;
  const st = sessionStats(s);
  const lines = s.entries.map(e => `${e.name}: ${e.sets.map(x =>
    `${fmt(x.kg, x.kg % 1 ? 1 : 0)}×${x.reps}`).join(', ')}`).join('\n');
  const detail = `<div class="ask-sess">${s.entries.map(e =>
    `<div class="ask-sess-row"><b>${e.sub || e.name}</b><span>${e.sets.map(x =>
      `${fmt(x.kg, x.kg % 1 ? 1 : 0)}×${x.reps}`).join(' · ')}</span></div>`).join('')}
    ${s.note ? `<p class="ask-sess-note">${icon('info', 13)} ${s.note}</p>` : ''}</div>`;

  const c = await askChoice(`${longDate(s.date)} · ${s.programName}`, [
    { key: 'note', label: s.note ? 'עריכת ההערה' : 'הוספת הערה' },
    { key: 'del', label: 'מחיקת האימון', sub: 'יוסר מההיסטוריה ומהמעקב', danger: true },
  ], { note: `<b>${st.sets} סטים</b>${detail}` });

  if (c === 'del') {
    const ok = await askConfirm('למחוק את האימון?', {
      note: `${longDate(s.date)} · ${s.programName} — ${st.sets} סטים. הפעולה אינה הפיכה.`,
      ok: 'מחק', cancel: 'ביטול', danger: true,
    });
    if (!ok) return;
    sessions = sessions.filter(x => x.id !== sid);
    saveSessions(); renderTrain();
    if (typeof renderLab === 'function') renderLab();
    toast('האימון נמחק');
  } else if (c === 'note') {
    const n = await askText('הערה לאימון', { value: s.note || '', placeholder: 'איך הרגשת, מה לשנות בפעם הבאה' });
    if (n === null) return;
    s.note = n.trim(); saveSessions(); toast('ההערה עודכנה');
  }
}

/* ---------- חיווט אירועים ---------- */
$('train-card').addEventListener('click', e => {
  if (e.target.closest('#tr-new') || e.target.closest('#tr-manage')) { openProgram(programs[0]?.id); return; }
  if (e.target.closest('#tr-start')) { openPicker(); return; }
  const row = e.target.closest('.tr-row');
  if (row) openPastSession(row.dataset.sid);
});
$('train-card').addEventListener('change', e => {
});


$('planner-cards').addEventListener('click', e => {
  if (e.target.closest('#plan-setup')) {
    if (typeof openPlanSetup === 'function') openPlanSetup();
  } else if (e.target.closest('.plan-edit-btn')) {
    const card = e.target.closest('article.card');
    const sportKey = card?.dataset.sport;
    if (typeof openPlanSetup === 'function') openPlanSetup(sportKey);
  }
});

/* מצב אימון — כל הלחיצות דרך מאזין אחד על הכרטיס */
$('tm-body').addEventListener('click', e => {
  if (!active) return;
  const tool = e.target.closest('[data-tool]');
  if (tool) {
    const card = tool.closest('[data-card]');
    const ei = card ? +card.dataset.card : active.idx;
    const cur = active.entries[ei];
    if (!cur) return;
    const t = tool.dataset.tool;
    if (t === 'skip') {
      if (cur.skipped) { cur.skipped = false; saveActive(); renderWorkout(); } else skipExercise(ei);
    } else if (t === 'addset') {
      // הסט החדש ממשיך מהאחרון — אותו משקל וחזרות, כדי שלא צריך להזין מחדש
      const last = cur.sets[cur.sets.length - 1];
      cur.sets.push(last
        ? { pReps: last.pReps ?? last.reps, reps: last.reps, kg: last.kg, done: false }
        : { pReps: 10, reps: 10, kg: 20, done: false });
      cur.skipped = false;
      haptic(10);
      saveActive();
      renderWorkout();
    } else if (t === 'switch') openSwitcher();
    else if (t === 'sub') {
      if (cur.sub) { cur.sub = null; saveActive(); renderWorkout(); } else substituteExercise(ei);
    }
    return;
  }
  const btn = e.target.closest('[data-act]');
  if (!btn) return;
  const row = btn.closest('.tm-set');
  if (!row) return;
  const ei = +row.dataset.ei, si = +row.dataset.si;
  const entry = active.entries[ei];
  const s = entry?.sets[si];
  if (!s) return;
  const act = btn.dataset.act;
  if (act === 'kg-') s.kg = Math.max(0, +(s.kg - STEP_KG).toFixed(2));
  else if (act === 'kg+') s.kg = +(s.kg + STEP_KG).toFixed(2);
  else if (act === 'kg=') { tmEdit = { ei, si }; renderWorkout(); return; }
  else if (act === 'rep-') s.reps = Math.max(1, s.reps - 1);
  else if (act === 'rep+') s.reps = s.reps + 1;
  else if (act === 'done') {
    s.done = !s.done;
    if (s.done) entry.skipped = false;   // סימון סט מחזיר תרגיל שדולג
    haptic(s.done ? 12 : 6);
  }
  // שדה משקל פתוח במקום אחר — סוגרים אותו ברנדור מלא, אחרת מעדכנים נקודתית
  if (tmEdit) { tmEdit = null; saveActive(); renderWorkout(); }
  else { saveActive(); patchSet(ei, si); }
  if (act === 'done' && s.done) advanceIfDone();
});
/* נקודות ההתקדמות בכותרת — קפיצה ישירה לתרגיל */
$('tm-dots').addEventListener('click', e => {
  const d = e.target.closest('[data-go]');
  if (d && active) goToExercise(+d.dataset.go);
});
/* החלקה בין תרגילים — הכרטיס שנח במרכז הופך לתרגיל הנוכחי */
{
  let t;
  $('tm-body').addEventListener('scroll', () => {
    if (!active) return;
    clearTimeout(t);
    t = setTimeout(() => {
      if (!active || Date.now() < tmSnapUntil) return;
      const i = nearestCard();
      if (i !== active.idx) { active.idx = i; saveActive(); renderDots(); haptic(6); }
    }, 90);
  }, { passive: true });
}
$('switch-modal').addEventListener('click', e => {
  if (e.target.closest('[data-close]')) { closeSwitcher(); return; }
  const row = e.target.closest('[data-go]');
  if (row && active) { closeSwitcher(); goToExercise(+row.dataset.go); }
});
/* קליטת משקל מדויק מהשדה הפתוח */
$('tm-body').addEventListener('change', e => {
  if (!e.target.classList.contains('tm-kgin') || !active || !tmEdit) return;
  const s = active.entries[tmEdit.ei]?.sets[tmEdit.si];
  const v = parseFloat(e.target.value);
  if (s && !Number.isNaN(v) && v >= 0) s.kg = v;
  tmEdit = null; saveActive(); renderWorkout();
});
/* שמירה תוך כדי הקלדה — אחרת ערך שהוקלד ולא אושר ב-blur היה אובד ברנדור */
$('tm-body').addEventListener('input', e => {
  if (!e.target.classList.contains('tm-kgin') || !active || !tmEdit) return;
  const s = active.entries[tmEdit.ei]?.sets[tmEdit.si];
  const v = parseFloat(e.target.value);
  if (s && !Number.isNaN(v) && v >= 0) { s.kg = v; saveActive(); }
});
$('tm-body').addEventListener('keydown', e => {
  if (e.target.classList.contains('tm-kgin') && e.key === 'Enter') { e.preventDefault(); e.target.blur(); }
});
$('tm-note').addEventListener('input', e => { if (active) { active.note = e.target.value; saveActive(); } });
$('tm-finish').addEventListener('click', finishWorkout);
$('tm-close').addEventListener('click', closeWorkout);
$('tm-discard').addEventListener('click', discardWorkout);
$('train-summary').addEventListener('click', e => {
  if (e.target.closest('[data-close]')) $('train-summary').classList.add('hidden');
});

/* עורך התוכנית */
$('program-modal').addEventListener('click', e => {
  if (e.target.closest('[data-close]')) { closeProgram(); return; }
  if (e.target.closest('#pg-save')) { saveProgram(); return; }
  if (e.target.closest('#pg-delete')) { deleteProgram(); return; }
  if (e.target.closest('#pg-newex')) {
    pgDraft.exercises.push({ id: uid(), name: '', sets: [{ reps: 10, kg: 20 }] });
    renderProgram(); return;
  }
  if (e.target.closest('#pg-newprog')) { openProgram(); return; }
  if (e.target.closest('#pg-starter')) {
    askConfirm('להתקין את תוכניות הבסיס?', {
      note: `כל התוכניות הקיימות (${programs.length}) יוחלפו בשתי תוכניות הבסיס A ו-B. האימונים שכבר תועדו יישארו בהיסטוריה.`,
      ok: 'החלף תוכניות', cancel: 'ביטול', danger: true,
    }).then(ok => {
      if (!ok) return;
      programs = starterPrograms();
      savePrograms(); closeProgram(); renderTrain(); haptic(10);
      toast('אימון A ו-B הותקנו');
    });
    return;
  }
  const other = e.target.closest('.pg-other');
  if (other) { openProgram(other.dataset.pid); return; }
  const act = e.target.closest('[data-act]');
  if (!act || !pgDraft) return;
  const card = act.closest('.pg-card');
  const ei = card ? +card.dataset.ei : -1;
  const ex = pgDraft.exercises[ei];
  if (!ex) return;
  if (act.dataset.act === 'secondary') {
    const g = act.dataset.mg;
    ex.secondary = (ex.secondary || []).includes(g)
      ? ex.secondary.filter(x => x !== g) : [...(ex.secondary || []), g];
    ex.touchedMg = true;
    card.querySelector('.pg-mg').innerHTML = mgMarkup(ex);
  } else if (act.dataset.act === 'exdel') {
    if (pgDraft.exercises.length === 1) { toast('צריך לפחות תרגיל אחד'); return; }
    pgDraft.exercises.splice(ei, 1); renderProgram();
  } else if (act.dataset.act === 'setadd') {
    const lastSet = ex.sets[ex.sets.length - 1] || { reps: 10, kg: 20 };
    ex.sets.push({ ...lastSet }); renderProgram();
  } else if (act.dataset.act === 'setdel') {
    if (ex.sets.length === 1) { toast('צריך לפחות סט אחד'); return; }
    ex.sets.splice(+act.closest('.pg-set').dataset.si, 1); renderProgram();
  }
});
/* שינויי טקסט בעורך נשמרים לטיוטה בלי רינדור מחדש (כדי לא לאבד פוקוס) */
$('program-modal').addEventListener('input', e => {
  const act = e.target.dataset.act;
  if (!act || !pgDraft) return;
  if (act === 'pgname') { pgDraft.name = e.target.value; return; }
  const card = e.target.closest('.pg-card');
  const ex = card && pgDraft.exercises[+card.dataset.ei];
  if (act === 'primary' && ex) {
    ex.primary = e.target.value;
    ex.secondary = (ex.secondary || []).filter(g => g !== ex.primary);
    ex.touchedMg = true;
    card.querySelector('.pg-mg').innerHTML = mgMarkup(ex);
    return;
  }
  if (act === 'exname' && ex) {
    ex.name = e.target.value;
    // ניחוש אוטומטי כל עוד המשתמש לא בחר קבוצה בעצמו
    if (!ex.touchedMg) {
      Object.assign(ex, guessMuscles(ex.name));
      card.querySelector('.pg-mg').innerHTML = mgMarkup(ex);
    }
    return;
  }
  else if (ex) {
    const set = ex.sets[+e.target.closest('.pg-set').dataset.si];
    if (!set) return;
    if (act === 'reps') set.reps = Math.max(1, parseInt(e.target.value, 10) || 0);
    else if (act === 'kg') set.kg = Math.max(0, parseFloat(e.target.value) || 0);
  }
});

/* =========================================================================
 * סיכום שבועי — השבוע מול השבוע הקודם
 * ========================================================================= */
function weekRows(startOffset) {
  // startOffset=0 → השבוע הנוכחי; 1 → השבוע הקודם
  const today = new Date(todayISO());
  const ws = new Date(weekStartISO(today));
  ws.setDate(ws.getDate() - startOffset * 7);
  const we = new Date(ws); we.setDate(ws.getDate() + 6);
  const wsISO = ws.toISOString().slice(0, 10), weISO = we.toISOString().slice(0, 10);
  return state.data.filter(r => r.date >= wsISO && r.date <= weISO);
}
function wsDelta(cur, prev, dec = 0, invert = false) {
  if (cur === null || prev === null) return '';
  const diff = cur - prev;
  if (Math.abs(diff) < (dec ? 0.05 : 0.5)) return `<span class="ws-delta flat">ללא שינוי</span>`;
  const good = invert ? diff < 0 : diff > 0;
  const arrow = diff > 0 ? '▲' : '▼';
  return `<span class="ws-delta ${good ? 'up' : 'down'}">${arrow} ${fmt(Math.abs(diff), dec)}</span>`;
}
function strengthCountInWeek(rows, auto) {
  const set = new Set();
  for (const r of rows) if (strengthDone(r.date, auto)) set.add(r.date);
  return set.size;
}
/* כל האימונים של השבוע — כוח (אוטומטי + ידני) וכל השאר, בלי כפילות */
function weekWorkouts(rows, auto) {
  const strength = strengthCountInWeek(rows, auto);
  const byType = {};
  let other = 0;
  for (const r of rows)
    for (const w of (r.workouts || [])) {
      if (STRENGTH_TYPES.has(w.type_key)) continue;   // כבר נספר בכוח
      other++;
      const label = w.type || (w.type_key === 'running' ? 'ריצה' : CARDIO_LABEL[w.type_key]) || 'אחר';
      byType[label] = (byType[label] || 0) + 1;
    }
  const parts = [];
  if (strength) parts.push(`${strength} כוח`);
  for (const [t, n] of Object.entries(byType).sort((a, b) => b[1] - a[1]).slice(0, 2)) parts.push(`${n} ${t}`);
  return { total: strength + other, strength, parts };
}

/* ק״מ ריצה בשבוע — כולל ריצות מיובאות בימים שאין בהם ריצת גרמין */
function weekRunKm(rows) {
  if (!rows.length) return 0;
  const from = rows[0].date, to = rows[rows.length - 1].date;
  let km = 0;
  const taken = new Set();
  for (const r of rows)
    for (const w of (r.workouts || []))
      if (w.type_key === 'running') { km += w.km || 0; taken.add(r.date); }
  for (const h of historyRuns())
    if (h.date >= from && h.date <= to && !taken.has(h.date)) km += h.km || 0;
  return km;
}
function weekSportKm(rows, typeKeys) {
  let km = 0;
  for (const r of rows)
    for (const w of (r.workouts || []))
      if (typeKeys.includes(w.type_key)) km += w.km || 0;
  return km;
}

/* =========================================================================
 * רצף שבועות פעילים — שבוע נספר אם היה בו אימון כלשהו. סף נמוך במכוון:
 * רצף הוא על להופיע, וכל סף גבוה יותר היה מספר שהמצאתי.
 * ========================================================================= */
function workoutWeeks() {
  const weeks = new Set();
  const add = iso => weeks.add(weekStartISO(new Date(iso)));
  for (const r of state.data) if ((r.workouts || []).length) add(r.date);
  for (const s of sessions) add(s.date);          // אימוני כוח שתועדו ידנית
  const taken = garminRunDates();
  for (const h of historyRuns()) if (!taken.has(h.date)) add(h.date);
  return weeks;
}
function weekStreak() {
  const weeks = workoutWeeks();
  if (!weeks.size) return { current: 0, best: 0 };

  const shift = (iso, n) => {
    const d = new Date(`${iso}T12:00:00`);
    d.setDate(d.getDate() - n * 7);
    return weekStartISO(d);
  };
  const thisWeek = weekStartISO(new Date(todayISO()));

  // השבוע הנוכחי עוד לא נגמר, ולכן שבוע ריק בו אינו שובר רצף — מתחילים ממנו
  // אם כבר התאמנת בו, אחרת מהשבוע שעבר.
  let cur = 0;
  let cursor = weeks.has(thisWeek) ? thisWeek : shift(thisWeek, 1);
  while (weeks.has(cursor)) { cur++; cursor = shift(cursor, 1); }

  // הרצף הארוך ביותר אי פעם — סריקה מהשבוע הישן ביותר קדימה
  const sorted = [...weeks].sort();
  let best = 0, run = 0, prev = null;
  for (const w of sorted) {
    run = (prev && shift(w, 1) === prev) ? run + 1 : 1;
    best = Math.max(best, run);
    prev = w;
  }
  return { current: cur, best };
}

/* יום פעיל = היה בו אימון, או שנעמד בו יעד הצעדים */
function activeDays(rows) {
  const goal = goalSteps();
  return rows.filter(r => (r.workouts || []).length > 0 || (r.steps || 0) >= goal).length;
}

function renderWeekSummary() {
  const el = $('week-summary');
  const cur = weekRows(0), prev = weekRows(1);
  if (!cur.length && !prev.length) { el.innerHTML = ''; return; }
  const auto = autoStrengthDates();

  const sleepC = avg(cur, 'sleep_hours'), sleepP = avg(prev, 'sleep_hours');
  const stepsC = avg(cur, 'steps'), stepsP = avg(prev, 'steps');
  const wC = weekWorkouts(cur, auto), wP = weekWorkouts(prev, auto);
  const kmC = weekRunKm(cur), kmP = weekRunKm(prev);
  const swimC = weekSportKm(cur, ['lap_swimming', 'open_water_swimming']);
  const swimP = weekSportKm(prev, ['lap_swimming', 'open_water_swimming']);
  const bikeC = weekSportKm(cur, ['cycling', 'road_biking', 'mountain_biking', 'indoor_cycling', 'virtual_ride', 'recumbent_cycling', 'gravel_cycling']);
  const bikeP = weekSportKm(prev, ['cycling', 'road_biking', 'mountain_biking', 'indoor_cycling', 'virtual_ride', 'recumbent_cycling', 'gravel_cycling']);
  const planAero = typeof loadPlan === 'function' ? loadPlan().aerobic : {};
  const actC = activeDays(cur), actP = activeDays(prev);
  const rhrC = avg(cur, 'rhr'), rhrP = avg(prev, 'rhr');
  const intC = cur.reduce((a, r) => a + (r.intensity_min || 0), 0);
  const intGoal = 150; // המלצת ה-WHO לדקות פעילות אינטנסיבית בשבוע
  const kmGoal = goalRunKm();

  const chips = [];
  chips.push(`<div class="ws-chip"><small>שינה ממוצעת</small>
    <b>${sleepC !== null ? fmt(sleepC, 1) : '—'}<small> ש׳</small></b>${wsDelta(sleepC, sleepP, 1)}</div>`);
  chips.push(`<div class="ws-chip"><small>צעדים ליום</small>
    <b>${stepsC !== null ? fmt(Math.round(stepsC)) : '—'}</b>${wsDelta(stepsC, stepsP)}</div>`);
  chips.push(`<div class="ws-chip"><small>אימונים השבוע</small><b>${wC.total}</b>
    ${wC.parts.length ? `<span class="ws-sub">${wC.parts.join(' · ')}</span>` : ''}
    ${wsDelta(wC.total, wP.total)}</div>`);
  chips.push(`<div class="ws-chip"><small>ימים פעילים</small><b>${actC}<small>/${cur.length}</small></b>
    ${wsDelta(actC, actP)}</div>`);
  chips.push(`<div class="ws-chip"><small>נפח ריצה</small>
    <b>${fmt(kmC, 1)}<small> ${kmGoal ? `/ ${fmt(kmGoal, 1)} ` : ''}ק״מ</small></b>
    ${kmGoal ? `<div class="ws-bar"><i style="width:${clamp(kmC / kmGoal * 100, 0, 100)}%"></i></div>`
             : wsDelta(kmC, kmP, 1)}</div>`);
  if (swimC > 0 || planAero.swimming > 0) {
    const sg = planAero.swimming || 0;
    chips.push(`<div class="ws-chip"><small>נפח שחייה</small>
      <b>${fmt(swimC, 1)}<small>${sg ? ` / ${fmt(sg, 0)}` : ''} ק״מ</small></b>
      ${sg ? `<div class="ws-bar"><i style="width:${clamp(swimC / sg * 100, 0, 100)}%"></i></div>`
           : wsDelta(swimC, swimP, 1)}</div>`);
  }
  if (bikeC > 0 || planAero.cycling > 0) {
    const bg = planAero.cycling || 0;
    chips.push(`<div class="ws-chip"><small>נפח רכיבה</small>
      <b>${fmt(bikeC, 1)}<small>${bg ? ` / ${fmt(bg, 0)}` : ''} ק״מ</small></b>
      ${bg ? `<div class="ws-bar"><i style="width:${clamp(bikeC / bg * 100, 0, 100)}%"></i></div>`
           : wsDelta(bikeC, bikeP, 1)}</div>`);
  }
  // דופק מנוחה: ירידה היא שיפור, ולכן ההשוואה הפוכה
  chips.push(`<div class="ws-chip"><small>דופק מנוחה</small>
    <b>${rhrC !== null ? Math.round(rhrC) : '—'}</b>${wsDelta(rhrC, rhrP, 0, true)}</div>`);
  // אריח רחב אחרון — מספר אי-זוגי היה מותיר אריח יתום בטור אחד
  chips.push(`<div class="ws-chip ws-wide"><small>דקות אינטנסיביות</small><b>${fmt(intC)}<small>/${intGoal}</small></b>
    <div class="ws-bar"><i style="width:${clamp(intC / intGoal * 100, 0, 100)}%"></i></div></div>`);

  // סיכום כתוב בסגנון מאמן — מספר את הסיפור, לא רק מציג מספרים
  const bits = [];
  if (sleepC !== null && sleepP !== null) {
    const d = sleepC - sleepP;
    bits.push(Math.abs(d) < 0.2 ? 'השינה יציבה' : d > 0 ? 'השינה השתפרה' : 'השינה ירדה מעט');
  }
  const hrvC = avg(cur, 'hrv'), hrvP = avg(prev, 'hrv');
  if (hrvC !== null && hrvP !== null && hrvP) {
    const pct = Math.round((hrvC - hrvP) / hrvP * 100);
    if (Math.abs(pct) >= 4) bits.push(`ה-HRV ${pct > 0 ? 'עלה' : 'ירד'} ב-${Math.abs(pct)}%`);
  }
  const gs = goalStrength(), miss = gs - wC.strength;
  if (miss > 0) bits.push(miss === 1 ? 'חסר אימון כוח אחד ליעד' : `חסרים ${miss} אימוני כוח ליעד`);
  else bits.push('עמדת ביעד אימוני הכוח');
  if (kmGoal && kmC < kmGoal) bits.push(`נשארו ${fmt(kmGoal - kmC, 1)} ק״מ ליעד הריצה`);
  const prose = bits.length ? `<p class="ws-prose">${bits.join(', ')}.</p>` : '';
  // מה זז השבוע ומה זז יחד איתו — ההסבר מגיע מהמודל האישי
  const why = typeof weekWhy === 'function' ? weekWhy() : null;
  const whyLine = why ? `<p class="ws-why">${icon('gauge', 14)} ${why}</p>` : '';
  // הפוקוס לשבוע הבא — הפער היחיד שהכי שווה לסגור
  const focus = typeof weekFocus === 'function' ? weekFocus() : null;
  const focusLine = focus ? `<p class="ws-focus"><b>הפוקוס לשבוע הבא:</b> ${focus}</p>` : '';

  const st = weekStreak();
  const streak = st.current ? `<div class="ws-streak">
      <span class="wst-n">${st.current}</span>
      <span class="wst-txt"><b>שבועות רצופים עם אימון</b>
        <small>${st.current >= st.best ? 'הרצף הארוך שלך עד היום' : `הרצף הארוך ביותר: ${st.best}`}</small></span>
    </div>` : '';

  el.innerHTML = `<article class="card"><div class="card-head"><h2>הסיכום השבועי שלך</h2>
    <span class="unit">מול השבוע הקודם</span></div>${prose}${streak}
    <div class="ws-grid">${chips.join('')}</div>${whyLine}${focusLine}</article>`;
}

/* =========================================================================
 * מירוץ יעד — מירוץ יחיד שמחליף את עצמו כשמסתיים. הקצב הנגזר ממנו גובר
 * על יעד הקצב הידני בפרופיל בכל השוואה, כל עוד הוא מוגדר.
 * ========================================================================= */
const RACE_KEY = 'target_race_v1';
let race = null;
function loadRace() { race = jsonGet(RACE_KEY, null); }
function saveRace() { jsonSet(RACE_KEY, race); }
/* "1:45:30" / "45:30" / "45" → שניות. קלט לא תקין → null */
function parseRaceTime(txt) {
  const parts = String(txt).trim().split(':').map(Number);
  if (!parts.length || parts.some(n => !Number.isFinite(n) || n < 0)) return null;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return Math.round(parts[0] * 60);
}
function raceTimeTxt(sec) {
  if (sec == null) return '';
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s2 = Math.round(sec % 60);
  return (h > 0 ? `${h}:${String(m).padStart(2, '0')}` : `${m}`) + `:${String(s2).padStart(2, '0')}`;
}
function raceTargetPace() { return race && race.km ? race.timeSec / race.km : null; }

// כל הספורטים הזמינים למירוץ: ריצה + ספורטים שנבחרו בפרופיל
function raceAvailableSports() {
  const selected = getSelectedSports() || [];
  const sports = [{ key: 'running', label: 'ריצה', meters: false }];
  for (const s of SPORT_CARDS) {
    if (selected.includes(s.key)) sports.push(s);
  }
  return sports;
}

function raceSportObj() {
  if (!race?.sport || race.sport === 'running') return { key: 'running', label: 'ריצה', meters: false, hasKm: true };
  return SPORT_CARDS.find(s => s.key === race.sport) || { key: 'running', label: 'ריצה', meters: false, hasKm: true };
}

function raceDistDisplay() {
  const s = raceSportObj();
  if (!race?.km) return '';
  if (s.meters) return `${Math.round(race.km * 1000)} מ׳`;
  return `${fmt(race.km, race.km % 1 ? 1 : 0)} ק״מ`;
}

function raceTargetMetric() {
  const s = raceSportObj();
  if (!race?.km || !race?.timeSec) return '';
  if (s.meters) {
    // time per 100m
    const per100 = race.timeSec / (race.km * 10);
    return `${raceTimeTxt(per100)} /100מ׳`;
  }
  return `קצב ${paceTxt(raceTargetPace())}`;
}

function raceLegSportObj(key) {
  if (!key || key === 'running') return { key: 'running', label: 'ריצה', meters: false, hasKm: true };
  return SPORT_CARDS.find(s => s.key === key) || { key: 'running', label: 'ריצה', meters: false, hasKm: true };
}

function legDistDisplay(leg) {
  const s = raceLegSportObj(leg.sport);
  if (!leg.km) return '';
  return s.meters ? `${Math.round(leg.km * 1000)}מ׳` : `${fmt(leg.km, leg.km % 1 ? 1 : 0)}ק״מ`;
}

function raceIsMulti(r) { return r?.legs?.length > 0; }

function raceTotalKm(r) {
  if (!r) return 0;
  if (raceIsMulti(r)) return r.legs.reduce((s, l) => s + (l.km || 0), 0);
  return r.km || 0;
}

function raceSummaryLine(r) {
  if (!r) return '';
  if (raceIsMulti(r)) {
    return r.legs.map(l => {
      const s = raceLegSportObj(l.sport);
      return `${s.label} ${legDistDisplay(l)}`;
    }).join(' + ');
  }
  return raceDistDisplay();
}

function legRow(leg, idx, sports) {
  const s = raceLegSportObj(leg.sport);
  const isSwim = s.meters;
  const distVal = leg.km ? (isSwim ? Math.round(leg.km * 1000) : leg.km) : '';
  return `<div class="rc-leg" data-idx="${idx}" style="display:flex;gap:8px;align-items:center;margin-bottom:6px">
    <select class="rc-leg-sport" style="flex:1;padding:6px 8px;border:1px solid var(--border);border-radius:8px;background:var(--bg);font-size:14px">
      ${sports.map(sp => `<option value="${sp.key}"${sp.key === leg.sport ? ' selected' : ''}>${sp.label}</option>`).join('')}
    </select>
    <input type="number" class="rc-leg-dist" placeholder="${isSwim ? 'מ׳' : 'ק״מ'}" value="${distVal}"
      style="width:80px;padding:6px 8px;border:1px solid var(--border);border-radius:8px;background:var(--bg);font-size:14px">
    <button type="button" class="rc-leg-del" style="background:none;border:none;color:var(--red);font-size:18px;cursor:pointer;padding:0 4px">✕</button>
  </div>`;
}

function raceForm(prefill) {
  const r = prefill || {};
  const sports = raceAvailableSports();
  const isMulti = raceIsMulti(r);
  const legs = r.legs || [];
  const curSport = r.sport || 'running';

  const singleDistSport = raceLegSportObj(curSport);
  const isSwim = singleDistSport.meters;
  const distLabel = isSwim ? 'מרחק (מטרים)' : 'מרחק (ק״מ)';
  const distVal = r.km ? (isSwim ? Math.round(r.km * 1000) : r.km) : '';

  return `
    <div class="field-row">
      <label class="field">שם המירוץ<input type="text" id="rc-name" value="${r.name || ''}" placeholder="למשל: תריאתלון ספרינט"></label>
    </div>
    <div class="field-row">
      <label class="field">תאריך<input type="date" id="rc-date" value="${r.date || ''}"></label>
    </div>
    <div style="margin:10px 0 4px;font-size:13px;color:var(--mid)">סוג מירוץ</div>
    <div style="display:flex;gap:8px;margin-bottom:12px">
      <button type="button" class="btn-ghost rc-type-btn${!isMulti ? ' active' : ''}" data-type="single" style="flex:1">ספורט אחד</button>
      <button type="button" class="btn-ghost rc-type-btn${isMulti ? ' active' : ''}" data-type="multi" style="flex:1">משולב</button>
    </div>

    <div id="rc-single-fields" ${isMulti ? 'style="display:none"' : ''}>
      <div class="field-row">
        <label class="field">סוג ספורט<select id="rc-sport">${
          sports.map(s => `<option value="${s.key}"${s.key === curSport ? ' selected' : ''}>${s.label}</option>`).join('')
        }</select></label>
        <label class="field">${distLabel}<input type="number" id="rc-km" min="0.1" step="${isSwim ? '50' : '0.1'}" value="${distVal}" placeholder="${isSwim ? '1500' : '21.1'}"></label>
      </div>
    </div>

    <div id="rc-multi-fields" ${!isMulti ? 'style="display:none"' : ''}>
      <div id="rc-legs">${legs.map((l, i) => legRow(l, i, sports)).join('')}</div>
      <button type="button" class="btn-ghost" id="rc-add-leg" style="width:100%;margin-bottom:8px">+ הוסף שלב</button>
    </div>

    <div class="field-row">
      <label class="field">זמן יעד כולל (שעה:דקה:שנייה)<input type="text" id="rc-time" value="${r.timeSec ? raceTimeTxt(r.timeSec) : ''}" placeholder="2:00:00"></label>
    </div>
    <div class="field-row">
      <button type="button" class="btn-primary tr-wide" id="rc-save">שמירת מירוץ</button>
      ${prefill ? '<button type="button" class="btn-ghost" id="rc-delete">מחיקה</button>' : ''}
    </div>`;
}

function bindRaceForm() {
  const save = $('rc-save'); if (!save) return;
  const modal = save.closest('.modal-sheet');

  // toggle single/multi
  modal?.querySelectorAll('.rc-type-btn').forEach(btn => {
    btn.onclick = () => {
      modal.querySelectorAll('.rc-type-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const isMulti = btn.dataset.type === 'multi';
      $('rc-single-fields').style.display = isMulti ? 'none' : '';
      $('rc-multi-fields').style.display = isMulti ? '' : 'none';
    };
  });

  // add leg
  $('rc-add-leg')?.addEventListener('click', () => {
    const sports = raceAvailableSports();
    const container = $('rc-legs');
    const idx = container.children.length;
    container.insertAdjacentHTML('beforeend', legRow({ sport: 'running' }, idx, sports));
    bindLegDeletes();
  });

  bindLegDeletes();

  save.onclick = () => {
    const name = $('rc-name').value.trim();
    const date = $('rc-date').value;
    const timeSec = parseRaceTime($('rc-time').value);
    if (!date || !timeSec) { toast('צריך תאריך וזמן יעד'); return; }

    const isMulti = $('rc-multi-fields')?.style.display !== 'none';
    let km, sport, legs;
    if (isMulti) {
      legs = [...($('rc-legs')?.querySelectorAll('.rc-leg') || [])].map(row => {
        const sp = row.querySelector('.rc-leg-sport').value;
        const rawD = Number(row.querySelector('.rc-leg-dist').value);
        const sObj = raceLegSportObj(sp);
        return { sport: sp, km: sObj.meters ? rawD / 1000 : rawD };
      }).filter(l => l.km > 0);
      if (!legs.length) { toast('הוסף לפחות שלב אחד עם מרחק'); return; }
      km = legs.reduce((s, l) => s + l.km, 0);
      sport = 'multi';
    } else {
      sport = $('rc-sport')?.value || 'running';
      const rawDist = Number($('rc-km').value);
      const sObj = raceLegSportObj(sport);
      km = sObj.meters ? rawDist / 1000 : rawDist;
      legs = [];
      if (!km) { toast('צריך מרחק'); return; }
    }
    race = { name, date, km, timeSec, sport, legs, phases: race?.phases || [] };
    saveRace(); renderRace(); toast('המירוץ נשמר ✓');
  };
  const del = $('rc-delete');
  if (del) del.onclick = () => { race = null; saveRace(); renderRace(); };
}

function bindLegDeletes() {
  document.querySelectorAll('.rc-leg-del').forEach(btn => {
    btn.onclick = () => btn.closest('.rc-leg').remove();
  });
}
/* ממוצע קצב על מדגם ריצות — משמש רק להשוואה מול המירוץ, לא לתצוגה כללית */
function avgPaceOf(runs) {
  const withPace = runs.filter(r => r.pace);
  return withPace.length ? withPace.reduce((a, r) => a + r.pace, 0) / withPace.length : null;
}
/* =========================================================================
 * שלבי אימון למירוץ — בסיס / בנייה / שיא / טייפר
 * ========================================================================= */
const PHASE_NAMES = ['בסיס', 'בנייה', 'שיא', 'טייפר'];

function racePhaseNote() {
  if (!race?.phases?.length) return `<button class="btn-ghost tr-wide" id="rc-phases-btn">הגדר שלבי אימון</button>`;
  const today = todayISO();
  const current = race.phases.find(p => today >= p.start && today <= p.end);
  let html = '<div class="race-phases">';
  for (const p of race.phases) {
    const active = p === current;
    html += `<div class="rp${active ? ' rp-active' : ''}">
      <span class="rp-name">${p.name}</span>
      <span class="rp-dates">${shortDate(p.start)}–${shortDate(p.end)}</span>
      <span class="rp-km">${p.weeklyKm} ק״מ/שבוע</span>
    </div>`;
  }
  html += '</div>';
  if (current) {
    const actuals = weekAeroActuals();
    const weekKm = (actuals.running || 0) + (actuals.cycling || 0) + (actuals.swimming || 0);
    html += `<p class="tr-note">שלב נוכחי: <b>${current.name}</b> · ${fmt(weekKm, 1)}/${current.weeklyKm} ק״מ השבוע</p>`;
  }
  html += `<button class="btn-ghost" id="rc-phases-btn" style="margin-top:6px">ערוך שלבים</button>`;
  return html;
}

function openPhaseEditor() {
  const phases = race?.phases || [];
  let rows = '';
  const addRow = (p, i) => `<div class="phase-row" data-i="${i}">
    <select name="pn_${i}">${PHASE_NAMES.map(n => `<option${n === p.name ? ' selected' : ''}>${n}</option>`).join('')}</select>
    <input type="date" name="ps_${i}" value="${p.start || ''}">
    <input type="date" name="pe_${i}" value="${p.end || ''}">
    <input type="number" name="pk_${i}" value="${p.weeklyKm || ''}" min="0" step="1" placeholder="ק״מ/שבוע">
    <button type="button" class="btn-ghost phase-del" data-i="${i}">✕</button>
  </div>`;
  for (let i = 0; i < phases.length; i++) rows += addRow(phases[i], i);
  if (!phases.length) rows = addRow({ name: PHASE_NAMES[0], start: '', end: '', weeklyKm: '' }, 0);

  const modal = document.createElement('div');
  modal.id = 'phase-modal';
  modal.className = 'modal';
  modal.innerHTML = `<div class="modal-backdrop"></div>
    <div class="modal-sheet tall">
      <div class="modal-head"><h2>שלבי אימון</h2>
        <button class="close-btn" aria-label="סגירה">✕</button></div>
      <form id="phase-form">
        <div id="phase-rows">${rows}</div>
        <button type="button" class="btn-ghost tr-wide" id="phase-add">+ שלב</button>
        <div class="modal-actions">
          <button type="button" class="btn-ghost" id="phase-cancel">ביטול</button>
          <button type="submit" class="btn-primary">שמור</button>
        </div>
      </form>
    </div>`;
  document.body.appendChild(modal);

  let nextIdx = Math.max(phases.length, 1);
  const close = () => modal.remove();
  modal.querySelector('.close-btn').onclick = close;
  modal.querySelector('.modal-backdrop').onclick = close;
  $('phase-cancel').onclick = close;
  $('phase-add').onclick = () => {
    const div = document.createElement('div');
    div.innerHTML = addRow({ name: PHASE_NAMES[Math.min(nextIdx, 3)], start: '', end: '', weeklyKm: '' }, nextIdx++);
    $('phase-rows').appendChild(div.firstElementChild);
  };
  modal.addEventListener('click', e => {
    if (e.target.classList.contains('phase-del')) e.target.closest('.phase-row').remove();
  });

  $('phase-form').onsubmit = e => {
    e.preventDefault();
    const newPhases = [];
    for (const row of modal.querySelectorAll('.phase-row')) {
      const i = row.dataset.i;
      const name = e.target[`pn_${i}`]?.value;
      const start = e.target[`ps_${i}`]?.value;
      const end = e.target[`pe_${i}`]?.value;
      const weeklyKm = Number(e.target[`pk_${i}`]?.value);
      if (name && start && end && weeklyKm > 0) newPhases.push({ name, start, end, weeklyKm });
    }
    newPhases.sort((a, b) => a.start.localeCompare(b.start));
    race.phases = newPhases;
    saveRace(); close(); renderRace(); toast('שלבי אימון נשמרו');
  };
}

function renderRace() {
  const el = $('race-card');
  if (!race) {
    el.innerHTML = `<button class="btn-ghost tr-wide" id="rc-open-form">${icon('trophy', 16)} הגדר מירוץ יעד</button>`;
    $('rc-open-form').onclick = () => openRaceModal();
    return;
  }
  const daysLeft = Math.ceil((new Date(`${race.date}T00:00:00`) - new Date(`${todayISO()}T00:00:00`)) / 864e5);
  if (daysLeft < 0) {
    el.innerHTML = `<button class="btn-ghost tr-wide" id="rc-open-form">${icon('trophy', 16)} "${race.name || 'המירוץ'}" עבר — הגדר מירוץ חדש</button>`;
    $('rc-open-form').onclick = () => openRaceModal();
    return;
  }
  const summary = raceIsMulti(race) ? raceSummaryLine(race) : `${raceDistDisplay()} · ${raceTargetMetric()}`;
  el.innerHTML = `<button class="race-compact" id="rc-open-form">
    <span class="race-c-ic">${icon('trophy', 18)}</span>
    <span class="race-c-body"><b>${race.name || 'מירוץ יעד'}</b>
      <small>${summary} · ${daysLeft} ימים</small></span>
    <span class="race-c-arrow">›</span>
  </button>`;
  $('rc-open-form').onclick = () => openRaceModal(race);
}

function openRaceModal(existing) {
  const modal = document.createElement('div');
  modal.className = 'modal';
  modal.innerHTML = `<div class="modal-backdrop"></div>
    <div class="modal-sheet">
      <div class="modal-head"><h2>${icon('trophy', 18)} מירוץ יעד</h2>
        <button class="close-btn" aria-label="סגירה">✕</button></div>
      ${raceForm(existing)}
      ${existing ? `<button class="btn-ghost tr-wide" id="rc-modal-del" style="color:var(--red);margin-top:12px">מחק מירוץ</button>` : ''}
    </div>`;
  document.body.appendChild(modal);
  const close = () => modal.remove();
  modal.querySelector('.close-btn').onclick = close;
  modal.querySelector('.modal-backdrop').onclick = close;
  bindRaceForm();
  const origSave = $('rc-save')?.onclick;
  if ($('rc-save')) $('rc-save').onclick = e => { origSave?.(e); close(); renderRace(); };
  const del = $('rc-modal-del');
  if (del) del.onclick = () => { race = null; saveRace(); close(); renderRace(); toast('המירוץ נמחק'); };
  const phBtn = $('rc-phases-btn');
  if (phBtn) phBtn.onclick = () => { close(); openPhaseEditor(); };
}

/* =========================================================================
 * מודאל פרופיל
 * ========================================================================= */
const PROFILE_FIELDS = ['age', 'heightCm', 'weightKg', 'sleepGoal', 'stepsGoal', 'strengthGoal',
  'weightGoal', 'maxHrOverride'];
/* קצב היעד נשמר בשניות לק״מ אבל מוקלד כ-"5:30" — המרה בשני הכיוונים */
function parsePace(txt) {
  const m = String(txt).trim().match(/^(\d{1,2})[:.](\d{1,2})$/);
  if (m) return Number(m[1]) * 60 + Number(m[2]);
  const n = Number(txt);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : null;
}
function fillProfileForm() {
  const f = $('profile-form');
  PROFILE_FIELDS.forEach(k => { if (f[k]) f[k].value = profile[k] ?? ''; });
  if (f.sex) f.sex.value = profile.sex || '';
  if (f.runGoalPace && profile.runGoalPace) {
    const s = Number(profile.runGoalPace);
    f.runGoalPace.value = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }
}

/* תצוגה מקדימה חיה של הסיווג — בלעדיה כוונון הספים הוא ניחוש עיוור:
 * שומרים, סוגרים, מסתכלים, פותחים שוב. */
function renderRulePreview() {
  const el = $('rr-preview');
  if (!el) return;
  const f = $('profile-form');
  const num = (name, dflt) => {
    const v = Number(f[name]?.value);
    return Number.isFinite(v) && v > 0 ? v : dflt;
  };
  const rules = {
    tempoPct: num('runTempoPct', RUN_RULES_DEFAULT.tempoPct),
    volumeKm: num('runVolumeKm', RUN_RULES_DEFAULT.volumeKm),
    intervalSpread: num('runIntervalSpread', 0),
    // הדופק שמוקלד ברגע זה, לא זה שנשמר — הוא מזיז את כל האזורים
    maxHr: num('maxHrOverride', null) || (num('age', null) ? 220 - num('age', 0) : maxHR()),
  };
  const runs = allRuns().filter(r => r.real);
  if (!runs.length) { el.textContent = 'אין עדיין ריצות להצגה מקדימה.'; return; }
  if (!rules.maxHr) {
    el.textContent = 'בלי גיל או דופק מקסימלי אי אפשר לחשב עוצמה — הסיווג ייפול למרחק בלבד.';
    return;
  }
  const counts = {};
  for (const r of runs) { const k = classifyRun(r, rules); counts[k] = (counts[k] || 0) + 1; }
  const hardPct = Math.round(((counts.tempo || 0) + (counts.intervals || 0)) / runs.length * 100);
  el.innerHTML = `${runs.length} הריצות שלך מתחלקות כך: `
    + RUN_ORDER.filter(k => counts[k]).map(k =>
        `<b style="color:${RUN_TYPES[k].color}">${counts[k]} ${RUN_TYPES[k].label}</b>`).join(' · ')
    + `<small>${hardPct}% ריצות קשות. אימון מאוזן שואף ל-~20%.</small>`;
}
function openProfile() {
  fillProfileForm();
  // Initialize sport chips with current selection
  const sel = getSelectedSports() || [];
  $('settings-sport-chips')?.querySelectorAll('.ob-sport-chip').forEach(btn => {
    btn.classList.toggle('ob-sport-chip-sel', sel.includes(btn.dataset.sport));
  });
  // Sync no-garmin toggle state
  const ngBtn = $('no-garmin-toggle');
  if (ngBtn) ngBtn.setAttribute('aria-checked', String(isNoGarminMode()));
  $('profile-modal').classList.remove('hidden');
}
function closeProfile() { $('profile-modal').classList.add('hidden'); }

$('profile-btn').addEventListener('click', openProfile);
document.addEventListener('click', e => { if (e.target.closest('#manage-sports-btn')) openProfile(); });
$('profile-modal').addEventListener('click', e => { if (e.target.closest('[data-close]')) closeProfile(); });
$('profile-form').addEventListener('submit', e => {
  e.preventDefault();
  const f = e.target, p = {};
  PROFILE_FIELDS.forEach(k => { const v = f[k].value.trim(); if (v !== '') p[k] = Number(v); });
  if (f.sex.value) p.sex = f.sex.value;
  const gp = parsePace(f.runGoalPace.value);
  if (gp) p.runGoalPace = gp;
  saveProfileObj(p); closeProfile(); renderAll();
});
$('profile-clear').addEventListener('click', () => { saveProfileObj({}); fillProfileForm(); closeProfile(); renderAll(); });

// Sport chips in settings — multi-select toggle
$('settings-sport-chips')?.querySelectorAll('.ob-sport-chip').forEach(btn => {
  btn.addEventListener('click', () => btn.classList.toggle('ob-sport-chip-sel'));
});

// Save sports button
$('save-sports-btn')?.addEventListener('click', () => {
  const sel = [...$('settings-sport-chips').querySelectorAll('.ob-sport-chip-sel')].map(b => b.dataset.sport);
  if (!sel.length) { toast('בחר לפחות ספורט אחד'); return; }
  saveSelectedSports(sel);
  applyNavFromSports();
  renderAll();
  closeProfile();
  toast('סוגי הספורט עודכנו');
});
$('profile-form').addEventListener('input', renderRulePreview);

/* --- מודאל שקילה --- */
function openWeight() {
  const f = $('weight-form');
  f.date.value = todayISO();
  f.date.max = todayISO();
  f.kg.value = latestWeight()?.kg ?? '';
  $('weight-modal').classList.remove('hidden');
}
function closeWeight() { $('weight-modal').classList.add('hidden'); }
$('weight-modal').addEventListener('click', e => { if (e.target.closest('[data-close]')) closeWeight(); });
$('weight-form').addEventListener('submit', e => {
  e.preventDefault();
  const f = e.target, kg = Number(f.kg.value), date = f.date.value;
  if (!kg || !date) return;
  addWeight(date, kg);
  haptic(12);
  closeWeight();
  renderWeekSummary();
});

/* --- סימון ידני של אימון כוח (כרטיס תוכנית שבועית) --- */
document.addEventListener('click', e => {
  const container = e.target.closest('#strength-week-card');
  if (!container) return;
  const btn = e.target.closest('.plan-day[data-iso]');
  if (!btn || btn.disabled) return;
  const iso = btn.dataset.iso;
  strengthChecks[iso] = !strengthChecks[iso];
  if (!strengthChecks[iso]) delete strengthChecks[iso];
  haptic(12);
  saveStrength();
  if (typeof renderStrengthWeekCard === 'function') renderStrengthWeekCard();
  renderWeekSummary();
});

/* --- הסבר על גרפים (לחיצה על שם הגרף) --- */
const CHART_INFO = {
  sleep_hours: { title: 'שעות שינה', what: 'סך שעות השינה בפועל בלילה, כפי שהשעון מזהה.',
    help: 'שינה היא הזמן שבו הגוף מתקן את עצמו — חוסר שינה פוגע בהתאוששות, במצב הרוח ובביצועים.',
    conclude: 'עקביות (אותה שעת שינה) חשובה יותר מלילה בודד ארוך. חוסר מצטבר מסמן שכדאי להקדים את השינה.' },
  stages: { title: 'שלבי שינה', what: 'פירוק השינה לשלבים: עמוקה, קלה ו-REM.',
    help: 'שינה עמוקה משקמת את הגוף, REM את המוח והזיכרון. האיזון ביניהם מעיד על איכות השינה.',
    conclude: 'מעט שינה עמוקה למרות שעות רבות = שינה מקוטעת. אלכוהול וארוחה כבדה פוגעים בעיקר בשינה העמוקה.' },
  rhr: { title: 'דופק מנוחה', what: 'מספר פעימות הלב בדקה במנוחה מוחלטת, נמדד בעיקר בשינה.',
    help: 'מדד רגיש למצב הגוף: מתח, מחלה, התייבשות או אימון קשה מעלים אותו; כושר טוב ומנוחה מורידים אותו.',
    conclude: 'מגמת ירידה לאורך זמן = שיפור בכושר ובהתאוששות. עלייה של כמה ימים ברצף = סימן מוקדם לעומס או מחלה.' },
  hrv: { title: 'שונות דופק (HRV)', what: 'השונות בזמן שבין פעימה לפעימה. ערך גבוה יותר = מערכת עצבים גמישה ומאוששת.',
    help: 'אחד המדדים הטובים למוכנות הגוף לעומס — יורד כשאתה עייף, לחוץ, חולה או אחרי אלכוהול.',
    conclude: 'מעל הבסיס האישי שלך = יום טוב להעמיס. מתחת אליו = עדיף יום קל. ההשוואה תמיד לבסיס שלך, כי HRV אישי מאוד.' },
  stress_avg: { title: 'רמת מתח', what: 'ציון של גרמין (0–100) הנגזר משילוב הדופק וה-HRV לאורך היום.',
    help: 'מראה כמה זמן הגוף היה במצב "לחץ" מול "רגיעה" — עוזר לזהות ימים עמוסים ולתזמן התאוששות.',
    conclude: 'ערכים גבוהים לאורך זמן פוגעים בשינה ובהתאוששות. הפוגות נשימה והליכה קצרה בחוץ מורידות אותו.' },
  steps: { title: 'צעדים', what: 'מספר הצעדים היומי — מדד לפעילות הכללית שלך לאורך היום.',
    help: 'תנועה מצטברת תומכת בלב, במשקל ובשינה, גם בלי אימון ייעודי.',
    conclude: 'עקביות עדיפה על "הכול בבת אחת". פיזור הליכות קצרות מצטבר מהר ליעד היומי.' },
};
function openInfo(key) {
  const info = CHART_INFO[key];
  if (!info) return;
  $('info-title').textContent = info.title;
  $('info-body').innerHTML = `
    <div class="info-sec"><h3>מה זה?</h3><p>${info.what}</p></div>
    <div class="info-sec"><h3>איך זה עוזר לך?</h3><p>${info.help}</p></div>
    <div class="info-sec"><h3>מה אפשר להסיק?</h3><p>${info.conclude}</p></div>`;
  $('info-modal').classList.remove('hidden');
}
$('pager').addEventListener('click', e => {
  const t = e.target.closest('[data-info]');
  if (t) openInfo(t.dataset.info);
});
$('info-modal').addEventListener('click', e => { if (e.target.closest('[data-close]')) $('info-modal').classList.add('hidden'); });

/* --- ייצוא / ייבוא גיבוי (מקומי בלבד) --- */
async function exportBackup() {
  const healthRows = await dbGetAll().catch(() => []);
  const backup = {
    version: 2, exportedAt: new Date().toISOString(),
    profile, weight_log_v1: weights, strength_checks_v1: strengthChecks,
    strength_programs_v1: programs, strength_sessions_v1: sessions, run_tags_v1: runTags,
    runs_history_v1: runHistLocal,
    workout_plan_v1: loadPlan(), aero_plan_v1: loadAeroPlan(),
    health_data_v1: healthRows,
  };
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `health-backup-${todayISO()}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
}
function importBackup(file) {
  const reader = new FileReader();
  reader.onload = async () => {
    try {
      const b = JSON.parse(reader.result);
      if (typeof b !== 'object' || !b) throw new Error('bad');
      const ok = await askConfirm('לייבא את הגיבוי?', {
        note: 'הייבוא ידרוס את הנתונים המקומיים הנוכחיים — פרופיל, תוכניות, אימונים ושקילות. הפעולה אינה הפיכה.',
        ok: 'ייבא ודרוס', cancel: 'ביטול', danger: true,
      });
      if (!ok) return;
      if (b.profile) saveProfileObj(b.profile);
      if (Array.isArray(b.weight_log_v1)) { weights = b.weight_log_v1; saveWeights(); }
      if (b.strength_checks_v1 && typeof b.strength_checks_v1 === 'object') { strengthChecks = b.strength_checks_v1; saveStrength(); }
      if (Array.isArray(b.strength_programs_v1)) { programs = b.strength_programs_v1; savePrograms(); }
      if (Array.isArray(b.strength_sessions_v1)) { sessions = b.strength_sessions_v1; saveSessions(); }
      if (b.run_tags_v1 && typeof b.run_tags_v1 === 'object') { runTags = b.run_tags_v1; saveRunTags(); }
      if (Array.isArray(b.runs_history_v1)) { runHistLocal = b.runs_history_v1; saveRunHistory(); }
      if (b.workout_plan_v1) savePlan(b.workout_plan_v1);
      if (Array.isArray(b.aero_plan_v1)) saveAeroPlan(b.aero_plan_v1);
      if (Array.isArray(b.health_data_v1) && b.health_data_v1.length) {
        await dbPutDays(b.health_data_v1);
        state.data = await dbGetAll();
      }
      loadProfile();
      closeProfile();
      renderAll();
      alert('הנתונים יובאו בהצלחה.');
    } catch { alert('קובץ לא תקין.'); }
  };
  reader.readAsText(file);
}
$('garmin-settings-btn').addEventListener('click', () => { closeProfile(); openSetup(); });

// Apple Health modal
$('apple-health-btn').addEventListener('click', async () => {
  closeProfile();
  const modal = $('apple-health-modal');
  modal.classList.remove('hidden');
  modal.querySelectorAll('[data-close]').forEach(el =>
    el.addEventListener('click', () => modal.classList.add('hidden'), { once: true }));
  const tokenEl = $('ah-token');
  const statusEl = $('ah-status');
  tokenEl.textContent = 'טוען…';
  statusEl.textContent = '';
  const user = typeof currentUser === 'function' ? currentUser() : null;
  if (!user) { tokenEl.textContent = 'יש להתחבר עם Google קודם'; return; }
  // Get or create personal token
  let token = '';
  try { token = localStorage.getItem('apple_health_token') || ''; } catch {}
  if (!token) {
    const arr = new Uint8Array(24);
    crypto.getRandomValues(arr);
    token = Array.from(arr, b => b.toString(16).padStart(2, '0')).join('');
    try { localStorage.setItem('apple_health_token', token); } catch {}
    // Save to user_settings via Supabase
    if (typeof sb !== 'undefined') {
      await sb.from('user_settings').upsert({
        user_id: user.id, key: 'apple_health_token', value: token,
      }, { onConflict: 'user_id,key' });
    }
  }
  tokenEl.textContent = token;
  statusEl.innerHTML = `<small>User ID: <code style="direction:ltr;user-select:all">${user.id}</code></small>`;
});
$('ah-copy-token').addEventListener('click', () => {
  const user = typeof currentUser === 'function' ? currentUser() : null;
  const token = $('ah-token').textContent;
  if (!token || token === 'טוען…' || !user) return;
  const text = `TOKEN=${token}\nUSER_ID=${user.id}\nURL=https://gytxwjlicawlfdehszil.supabase.co/functions/v1/apple-health-ingest`;
  navigator.clipboard.writeText(text).then(() => toast('הטוקן ופרטי החיבור הועתקו!'));
});

$('export-btn').addEventListener('click', exportBackup);
$('import-btn').addEventListener('click', () => $('import-file').click());
$('import-file').addEventListener('change', e => { if (e.target.files[0]) importBackup(e.target.files[0]); e.target.value = ''; });
$('check-update-btn').addEventListener('click', async () => {
  const btn = $('check-update-btn');
  btn.textContent = '🔄 בודק...';
  btn.disabled = true;
  window._swUpdateManual = true;
  try {
    const reg = window._swReg || await navigator.serviceWorker.getRegistration();
    if (!reg) throw new Error('no reg');
    await reg.update();
    // אם אין SW חדש — reg.installing יהיה null
    await new Promise(r => setTimeout(r, 2500));
    if (!reg.installing && !reg.waiting) {
      btn.textContent = '✓ האפליקציה מעודכנת';
      btn.disabled = false;
      window._swUpdateManual = false;
    }
  } catch {
    btn.textContent = '🔄 בדיקת עדכון';
    btn.disabled = false;
    window._swUpdateManual = false;
  }
});




/* =========================================================================
 * רינדור כולל
 * ========================================================================= */
function renderAll() {
  document.querySelectorAll('#range-filter .seg-btn').forEach(b => {
    const v = b.dataset.range === 'all' ? 'all' : Number(b.dataset.range);
    b.classList.toggle('active', v === state.range);
  });

  // בית
  renderDashboard();
  if (typeof renderToday === 'function') renderToday();
  renderStrain();
  renderAnomalies();
  renderWeekSummary();
  if (typeof renderInsights === 'function') renderInsights();

  // כוח
  renderStrength();
  renderTrain();
  if (typeof renderStrengthWeekCard === 'function') renderStrengthWeekCard();
  if (typeof renderLab === 'function') renderLab();

  // אירובי
  if (typeof renderPlanner === 'function') renderPlanner();
  renderRace();
  renderRuns();
  renderSports();

  // שינה
  renderSleepRec();
  renderSleepConsistency();
  renderSleepAnalysis();
  renderCharts();
  renderBreathing();

  // לב
  statHero('heart-hero', 'hrv', hrvExtra());
  renderHrZones();


  // כפתור התאמה אישית שינה
  const sleepCustomBtn = $('sleep-customize');
  if (sleepCustomBtn) sleepCustomBtn.onclick = openSleepCustomize;
  applySleepPrefs();

  // תובנות
  if (typeof renderInsightsPage === 'function') renderInsightsPage();

}

/* =========================================================================
 * ניווט — אגנוסטי לכיוון (RTL/LTR) כדי שההחלקה תתאים לסדר הטאבים
 * ========================================================================= */
const pager = $('pager');
const tabs = [...document.querySelectorAll('.tab')];
const pages = [...document.querySelectorAll('.page')];

function setActive(idx) {
  if (idx === state.page) return;
  state.page = idx;
  tabs.forEach((t, i) => t.classList.toggle('active', i === idx));
  // Position pill dynamically so it works with hidden tabs
  requestAnimationFrame(() => {
    const activeTab = tabs[idx];
    if (activeTab && !activeTab.classList.contains('tab-hidden')) {
      const tabbar = $('tabbar');
      const tabRect = activeTab.getBoundingClientRect();
      const barRect = tabbar.getBoundingClientRect();
      // RTL: inset-inline-start is from the right; compute pill center offset from right
      const tabCenterFromLeft = tabRect.left - barRect.left + tabRect.width / 2;
      const pillX = barRect.width - tabCenterFromLeft - 17;
      tabbar.style.setProperty('--tab-pill-x', `${pillX}px`);
    }
  });
  $('page-title').textContent = pages[idx].dataset.title;
  $('page-sub').textContent = pages[idx].dataset.sub || '';
  // בורר הטווח רלוונטי רק לעמודים עם גרפים (לא בית ולא כוח)
  $('range-filter').classList.toggle('hidden', idx === 0 || idx === 1);
  // דסקטופ: מציג רק את הדף הפעיל (ב-mobile scroll-snap מטפל בזה)
  if (window.innerWidth >= 768) {
    pages.forEach((p, i) => p.classList.toggle('active-page', i === idx));
  }
}

/* =========================================================================
 * מצב ללא גרמין — מציג רק כוח + הגדרות
 * ========================================================================= */
const NO_GARMIN_KEY = 'no_garmin_mode_v1';
const tabSettings = $('tab-settings-nav');

function isNoGarminMode() {
  try { return localStorage.getItem(NO_GARMIN_KEY) === '1'; } catch { return false; }
}

function setNoGarminMode(on) {
  try { if (on) localStorage.setItem(NO_GARMIN_KEY, '1'); else localStorage.removeItem(NO_GARMIN_KEY); } catch {}
  applyNoGarminMode(on);
  const btn = $('no-garmin-toggle');
  if (btn) btn.setAttribute('aria-checked', String(on));
}

function applyNoGarminMode(on) {
  // בטאב בר: מסתיר את כל הטאבים חוץ מכוח (1) + הגדרות
  [0, 2, 3, 4].forEach(i => tabs[i]?.classList.toggle('tab-hidden', on));
  if (tabSettings) tabSettings.classList.toggle('tab-hidden', !on);
  // בעמודים: מסתיר הכל חוץ מכוח (1)
  [0, 2, 3, 4].forEach(i => pages[i]?.classList.toggle('page-hidden', on));
  // מסתיר כפתור סנכרון, פרופיל, ושדות גרמיניים בפרופיל
  $('sync-btn')?.classList.toggle('hidden', on);
  $('profile-btn')?.classList.toggle('hidden', on);
  document.querySelectorAll('.garmin-only').forEach(el => el.classList.toggle('hidden', on));
  if (on && state.page !== 1) goTo(1);
}

// כפתור הגדרות בטאב בר — פותח מודאל הפרופיל
tabSettings?.addEventListener('click', () => openProfile());

// כפתור הטוגל בתוך הפרופיל
document.addEventListener('click', e => {
  if (!e.target.closest('#no-garmin-toggle')) return;
  const on = $('no-garmin-toggle').getAttribute('aria-checked') !== 'true';
  setNoGarminMode(on);
  if (typeof renderLab === 'function') renderLab();
  toast(on ? 'מצב ללא גרמין הופעל — מציג כוח בלבד' : 'מצב רגיל — כל העמודים זמינים');
});

function applyNavFromSports() {
  if (isNoGarminMode()) {
    applyNoGarminMode(true);
    return;
  }
  const sports = getSelectedSports() || [];
  const hasStrength = sports.includes('strength');
  const hasAerobic = sports.some(s => ['running', 'walking', 'swimming', 'cycling', 'pilates'].includes(s));
  tabs[1].classList.toggle('tab-hidden', !hasStrength);
  tabs[2].classList.toggle('tab-hidden', !hasAerobic);
  if (tabSettings) tabSettings.classList.add('tab-hidden');
  pages[1].classList.toggle('page-hidden', !hasStrength);
  pages[2].classList.toggle('page-hidden', !hasAerobic);
  [0, 3, 4].forEach(i => pages[i]?.classList.remove('page-hidden'));
  [0, 3, 4].forEach(i => tabs[i]?.classList.remove('tab-hidden'));
  if (state.page > 0 && pages[state.page]?.classList.contains('page-hidden')) {
    goTo(0);
  }
}
/* גלילה אל עמוד — scrollBy על הפייג'ר בלבד, לפי הפרש המלבנים.
 * במכוון *לא* scrollIntoView: הוא מגלגל כל מכל-גלילה בשרשרת ההורים, ולכן
 * עלול להזיז מכלים שלא היו אמורים לזוז. scrollBy נוגע רק בפייג'ר, וההפרש
 * נמדד בפיקסלים על המסך ולכן נכון גם ב-RTL וגם ב-LTR. */
function snapToPage(idx, smooth) {
  const delta = pages[idx].getBoundingClientRect().left - pager.getBoundingClientRect().left;
  if (!delta) return;
  if (smooth) { pager.scrollBy({ left: delta, behavior: 'smooth' }); return; }
  // קפיצה מיידית: scroll-snap-stop:always מחייב עצירה בכל עמוד בדרך ולכן
  // בולם גלילה תכנותית של יותר מעמוד אחד — משביתים את ההצמדה לרגע, קופצים
  // במדויק, ומחזירים אותה (הנחיתה ממילא בדיוק על נקודת הצמדה).
  const prev = pager.style.scrollSnapType;
  pager.style.scrollSnapType = 'none';
  pager.scrollBy({ left: delta, behavior: 'instant' });
  pager.style.scrollSnapType = prev;
}
function goTo(idx) {
  if (pages[idx]?.classList.contains('page-hidden')) return;
  haptic(10);
  // מעבר לעמוד מתחיל תמיד מראש העמוד המבוקש
  pages[idx].scrollTop = 0;
  // קפיצה לעמוד לא-סמוך (מרחק >1) נעשית מיידית — גלילה חלקה דרך עמודי
  // הגרפים הכבדים באמצע נראית קופצנית; מעבר לעמוד סמוך נשאר חלק ומחובר.
  const far = state.page < 0 || Math.abs(idx - state.page) > 1;
  snapToPage(idx, !far);
  setActive(idx);
}
/* איזה עמוד קרוב ביותר לתחילת המכל — עובד גם ב-RTL וגם ב-LTR */
function currentIndex() {
  const box = pager.getBoundingClientRect();
  let best = 0, bestD = Infinity;
  pages.forEach((p, i) => {
    if (p.classList.contains('page-hidden')) return;
    const d = Math.abs(p.getBoundingClientRect().left - box.left);
    if (d < bestD) { bestD = d; best = i; }
  });
  return best;
}

tabs.forEach(t => t.addEventListener('click', () => goTo(Number(t.dataset.index))));

$('dashboard').addEventListener('click', e => {
  const flip = e.target.closest('[data-flip]');
  if (flip) { flip.classList.toggle('flipped'); haptic(8); return; }
  const b = e.target.closest('[data-goto]');
  if (b) goTo(Number(b.dataset.goto));
});

let raf = null, scrollEndTimer = null;
pager.addEventListener('scroll', () => {
  if (!raf) raf = requestAnimationFrame(() => { raf = null; setActive(currentIndex()); });
  clearTimeout(scrollEndTimer);
  scrollEndTimer = setTimeout(onScrollEnd, 110);
}, { passive: true });

/* אחרי שההחלקה נעצרת: מיישרים לעמוד הקרוב (מונע "תקיעה" בין עמודים),
 * וכשנוחתים על הבית — מריצים מחדש את אנימציית הטבעות. */
function onScrollEnd() {
  const idx = currentIndex();
  setActive(idx);
  const off = pages[idx].getBoundingClientRect().left - pager.getBoundingClientRect().left;
  if (Math.abs(off) > 6) {
    // תיקון עדין: העמוד לא התיישב במלואו — מחליקים אליו במדויק
    snapToPage(idx, true);
  } else if (idx === 0) {
    renderDashboard(); // כניסה מחדש לבית → הטבעות מתמלאות מחדש
  }
}

$('range-filter').addEventListener('click', e => {
  const b = e.target.closest('.seg-btn');
  if (!b) return;
  state.range = b.dataset.range === 'all' ? 'all' : Number(b.dataset.range);
  // בלי אנימציית כניסה בבנייה מחדש של 6 גרפים — מונע תקיעה בזמן החלפת טווח
  chartAnim = false; renderAll(); chartAnim = true;
});

/* =========================================================================
 * סנכרון מגרמין — דרך ה-Personal API הרשמי.
 * המשתמש מכניס API key וכתובת proxy, הכל נשמר בדפדפן בלבד.
 * ========================================================================= */

function toast(msg, sticky = false) {
  let t = $('toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; document.body.appendChild(t); }
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast._t);
  if (!sticky) toast._t = setTimeout(() => t.classList.remove('show'), 2600);
}

let syncing = false;
async function syncNow() {
  if (syncing) return;
  if (!hasGarminSetup()) { openSetup(); return; }
  syncing = true;
  haptic(10);
  const btn = $('sync-btn');
  btn.classList.add('spinning');
  try {
    const data = await syncGarminData(msg => msg ? toast(msg, true) : null);
    state.data = data;
    renderAll();
    if (!data || data.length === 0) {
      toast('הסנכרון הצליח אבל לא נמצאו נתונים — בדוק שיש נתונים ב-Garmin Connect');
      return;
    }
    const last = lastRow().date;
    toast(`הנתונים עודכנו · ${data.length} ימים · אחרון ${last ? shortDate(last) : ''}`);
  } catch (e) {
    if (e.message === 'SETUP') { openSetup(); }
    else if (e.message === 'INVALID_KEY') { toast('מפתח ה-API לא תקין — בדוק ונסה שוב'); openSetup(); }
    else if (e.message === 'TOKEN_EXPIRED') { clearGarminToken(); toast('הטוקן פג — מסנכרן מחדש…'); syncNow(); }
    else {
      console.error('Garmin sync error:', e);
      const msg = e.message || '';
      if (msg.startsWith('TOKEN_') || msg.startsWith('GARMIN_') || msg === 'EMPTY_TOKEN')
        toast(`שגיאת סנכרון: ${msg}`);
      else toast('הסנכרון נכשל — בדוק חיבור לרשת');
    }
  } finally {
    btn.classList.remove('spinning');
    syncing = false;
  }
}
$('sync-btn').addEventListener('click', syncNow);

// סנכרון אוטומטי — בפתיחה ובחזרה מהרקע (מינימום 30 דקות בין סנכרונים)
const AUTO_SYNC_KEY = 'garmin_last_auto_sync';
const AUTO_SYNC_INTERVAL = 30 * 60 * 1000;
function autoSyncIfNeeded() {
  if (!hasGarminSetup()) return;
  const last = Number(localStorage.getItem(AUTO_SYNC_KEY) || 0);
  if (Date.now() - last < AUTO_SYNC_INTERVAL) return;
  localStorage.setItem(AUTO_SYNC_KEY, String(Date.now()));
  syncNow();
}
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) autoSyncIfNeeded();
});

/* --- מודאל הגדרות חיבור גרמין --- */
function openSetup() {
  $('setup-key').value = garminApiKey();
  $('setup-proxy').value = garminProxy();
  const hasKey = !!garminApiKey();
  $('setup-remove').classList.toggle('hidden', !hasKey);
  $('backfill-btn').classList.toggle('hidden', !hasKey);
  $('setup-modal').classList.remove('hidden');
}
function closeSetup() { $('setup-modal').classList.add('hidden'); }
$('setup-modal').addEventListener('click', e => { if (e.target.closest('[data-close]')) closeSetup(); });
$('setup-form').addEventListener('submit', e => {
  e.preventDefault();
  const key = $('setup-key').value.trim();
  const proxy = $('setup-proxy').value.trim().replace(/\/+$/, '');
  if (!key) return;
  setGarminKey(key);
  if (proxy) setGarminProxy(proxy);
  clearGarminToken();
  closeSetup();
  syncNow();
});
$('setup-remove').addEventListener('click', () => {
  setGarminKey('');
  clearGarminToken();
  closeSetup();
  toast('ההגדרות נמחקו');
});
$('backfill-btn').addEventListener('click', async () => {
  const days = Number($('setup-backfill').value);
  closeSetup();
  if (!hasGarminSetup()) return;
  syncing = true;
  const btn = $('sync-btn');
  btn.classList.add('spinning');
  try {
    const data = await syncGarminData(msg => msg ? toast(msg, true) : null, days);
    state.data = data;
    renderAll();
    toast(`נמשכו נתוני ${days} ימים אחרונים`);
  } catch (e) {
    console.error('Backfill error:', e);
    toast('משיכת ההיסטוריה נכשלה');
  } finally {
    btn.classList.remove('spinning');
    syncing = false;
  }
});

/* =========================================================================
 * אשף כניסה ראשונה — 4 שלבים (0=login, 1=פרטים, 2=יעדים, 3=garmin)
 * ========================================================================= */
function showOnboarding(startStep = 1) {
  const el = $('onboarding');
  el.classList.remove('hidden');
  let step = startStep;
  const steps = el.querySelectorAll('.ob-step');
  const bar = $('ob-bar');
  const backBtn = $('ob-back');
  const nextBtn = $('ob-next');
  const navRow = $('ob-nav');
  const skipBtn = $('ob-skip');

  // Google login (step 0)
  $('ob-google-btn')?.addEventListener('click', () => signInWithGoogle());

  // Chip buttons (sex, steps) — single-select
  el.querySelectorAll('.ob-chip[data-field]').forEach(btn => {
    btn.addEventListener('click', () => {
      const field = btn.dataset.field;
      el.querySelectorAll(`.ob-chip[data-field="${field}"]`).forEach(b => b.classList.remove('ob-chip-sel'));
      btn.classList.add('ob-chip-sel');
      const input = $(field);
      if (input) input.value = btn.dataset.val;
    });
  });

  // Sport chips — multi-select
  el.querySelectorAll('.ob-sport-chip').forEach(btn => {
    btn.addEventListener('click', () => btn.classList.toggle('ob-sport-chip-sel'));
  });

  // Stepper (+/−) for age
  el.querySelectorAll('.ob-stepper-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const input = $(btn.dataset.target);
      if (!input) return;
      const val = (parseInt(input.value) || 0) + parseInt(btn.dataset.delta);
      input.value = Math.min(Number(input.max), Math.max(Number(input.min), val));
    });
  });

  // Sliders — live label + track fill
  [['ob-height', 'ob-height-val'], ['ob-weight', 'ob-weight-val'], ['ob-sleep', 'ob-sleep-val']].forEach(([id, valId]) => {
    const slider = $(id);
    const valEl = $(valId);
    if (!slider) return;
    const paint = () => {
      if (valEl) valEl.textContent = slider.value;
      const pct = ((slider.value - slider.min) / (slider.max - slider.min)) * 100;
      slider.style.setProperty('--pct', `${pct}%`);
    };
    slider.addEventListener('input', paint);
    paint();
  });

  // Day toggles for strength
  const daysEl = $('ob-strength-days');
  if (daysEl) {
    daysEl.querySelectorAll('.ob-day').forEach(btn => {
      btn.addEventListener('click', () => {
        btn.classList.toggle('ob-day-sel');
        $('ob-strength').value = daysEl.querySelectorAll('.ob-day-sel').length || '';
      });
    });
  }

  // Sport expand toggle
  el.querySelectorAll('.ob-sport-toggle').forEach(btn => {
    btn.addEventListener('click', () => {
      const body = $(btn.dataset.target);
      if (!body) return;
      const opening = body.classList.contains('hidden');
      body.classList.toggle('hidden', !opening);
      btn.textContent = opening ? 'אגדיר בהמשך' : 'הוסף יעד';
      if (opening) $(btn.dataset.target.replace('-body', ''))?.focus?.();
    });
  });

  function show(i) {
    step = i;
    steps.forEach((s, idx) => s.classList.toggle('hidden', idx !== i));

    const head = $('ob-head');
    const count = $('ob-step-count');
    if (i === 0) {
      navRow.classList.add('hidden');
      skipBtn.classList.add('hidden');
      head?.classList.add('hidden');
      bar.style.width = '0%';
    } else {
      navRow.classList.remove('hidden');
      head?.classList.remove('hidden');
      if (count) count.textContent = `שלב ${i} מתוך ${steps.length - 1}`;
      // progress: step 1 of 3 already shows a third filled
      bar.style.width = `${(i / (steps.length - 1)) * 100}%`;
      backBtn.classList.toggle('hidden', i === 1);
      nextBtn.textContent = i === steps.length - 1 ? 'סיום' : 'הבא';
      // skip only on garmin step
      skipBtn.classList.toggle('hidden', i !== steps.length - 1);
    }
  }

  function finish() {
    const p = { ...profile };
    const v = id => { const e = $(id); return e ? e.value.trim() : ''; };
    if (v('ob-age'))    p.age          = Number(v('ob-age'));
    if (v('ob-sex'))    p.sex          = v('ob-sex');
    if (v('ob-height')) p.heightCm     = Number(v('ob-height'));
    if (v('ob-weight')) p.weightKg     = Number(v('ob-weight'));
    saveProfileObj(p);

    // Save selected sports from chip step
    const selectedChips = [...el.querySelectorAll('.ob-sport-chip-sel')].map(c => c.dataset.sport);
    if (selectedChips.length) saveSelectedSports(selectedChips);

    const key = v('ob-garmin-key');
    if (key) setGarminKey(key);

    el.classList.add('hidden');
    $('app').classList.remove('hidden');
    applyNavFromSports();
    renderAll();
    requestAnimationFrame(() => snapToPage(0, false));
    if (key) syncNow();
  }

  backBtn.addEventListener('click', () => { if (step > 1) show(step - 1); });
  nextBtn.addEventListener('click', () => {
    if (step < steps.length - 1) show(step + 1);
    else finish();
  });
  skipBtn.addEventListener('click', finish);

  show(startStep);
}

/* =========================================================================
 * אתחול
 * ========================================================================= */
async function init() {
  // Auth check — show login screen if not signed in
  let user = null;
  try { user = await initAuth(); } catch (e) { console.error('Auth init:', e); }

  $('loading').classList.add('hidden');

  if (!user) {
    showOnboarding(0);
    return;
  }

  // Show user info in profile modal
  const uRow = $('user-info-row');
  if (uRow) {
    uRow.style.display = '';
    const nameEl = $('user-display-name');
    if (nameEl) nameEl.textContent = user.user_metadata?.full_name || user.email || '';
    $('logout-btn')?.addEventListener('click', () => signOut());
    $('force-sync-btn')?.addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      btn.disabled = true;
      btn.textContent = '⏳ מסנכרן...';
      const ok = await forceSyncSettings();
      btn.textContent = ok ? '✅ סונכרן!' : '❌ שגיאה';
      setTimeout(() => { btn.textContent = '☁️ סנכרן לענן'; btn.disabled = false; }, 2000);
    });
  }

  restoreFolds();
  loadProfile();
  loadWeights();
  loadStrength();
  loadTraining();
  loadRace();
  loadRunTags();
  loadRunHistory();

  let data = [];
  try {
    data = await dbGetAll();
  } catch (e) { console.error('dbGetAll:', e); }
  state.data = data;

  // אם אין פרופיל — הצגת אשף כניסה ראשונה (מדלג על שלב הלוגין)
  if (!profile.age) {
    showOnboarding(1);
  } else if (!getSelectedSports()) {
    // משתמש קיים ללא בחירת סוגי ספורט — מציג רק את שלב הבחירה
    showOnboarding(2);
  } else {
    $('app').classList.remove('hidden');
    applyNavFromSports();
  }

  state.page = -1;
  // מצב ללא גרמין — מאתחל לפני setActive כדי שהטאבים הנכונים יהיו גלויים
  if (isNoGarminMode()) {
    applyNoGarminMode(true);
    setActive(1);
    if (window.innerWidth >= 768) pages.forEach((p, i) => p.classList.toggle('active-page', i === 1));
    requestAnimationFrame(() => snapToPage(1, false));
  } else {
    // דסקטופ: מאתחל את הדף הראשון כדף פעיל לפני setActive
    if (window.innerWidth >= 768) pages.forEach((p, i) => p.classList.toggle('active-page', i === 0));
    setActive(0);
  }
  if (typeof initInsights === 'function') initInsights();
  if (typeof loadGoalAdapt === 'function') loadGoalAdapt();
  renderAll();
  // התחלה בעמוד הנכון (חשוב ב-RTL, שבו ההיסט ההתחלתי אינו בהכרח 0)
  if (!isNoGarminMode()) requestAnimationFrame(() => snapToPage(0, false));
  // סנכרון אוטומטי בטעינה ראשונה
  setTimeout(autoSyncIfNeeded, 1500);
  // הצגת Changelog למשתמש מחובר בלבד
  if (profile.age) maybeShowChangelog();
}

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    const isFirstInstall = !navigator.serviceWorker.controller;
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' })
      .then(reg => { window._swReg = reg; })
      .catch(() => {});
    navigator.serviceWorker.addEventListener('message', e => {
      if (e.data?.type !== 'SW_UPDATED') return;
      if (window._swUpdateManual) { location.reload(); return; }
      if (!isFirstInstall) showUpdateBanner();
    });
  });
}

function showUpdateBanner() {
  if (document.querySelector('.update-banner')) return;
  const bar = document.createElement('div');
  bar.className = 'update-banner';
  bar.innerHTML = '<span>עדכון זמין</span><button onclick="location.reload()">רענן עכשיו</button>';
  document.querySelector('.topbar')?.appendChild(bar);
}

/* =========================================================================
 * גרפים מתכווצים — לחיצה/מקלדת על הכותרת פותחת/סוגרת, המצב נשמר
 * ========================================================================= */
const FOLD_KEY = 'chart_folds_v1';

function foldId(toggle) {
  return toggle.querySelector('.ct')?.dataset.info || '';
}

function setFold(card, toggle, collapsed) {
  card.classList.toggle('collapsed', collapsed);
  toggle.setAttribute('aria-expanded', String(!collapsed));
}

function toggleFold(toggle) {
  const card = toggle.closest('.chart-fold');
  if (!card) return;
  const collapsed = !card.classList.contains('collapsed');
  setFold(card, toggle, collapsed);

  const id = foldId(toggle);
  if (!id) return;
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(FOLD_KEY)) || {}; } catch {}
  saved[id] = collapsed;
  try { localStorage.setItem(FOLD_KEY, JSON.stringify(saved)); } catch {}
}

function restoreFolds() {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(FOLD_KEY)) || {}; } catch {}
  document.querySelectorAll('.fold-toggle').forEach(toggle => {
    const card = toggle.closest('.chart-fold');
    if (!card) return;
    setFold(card, toggle, saved[foldId(toggle)] === true);
  });
}

document.addEventListener('click', e => {
  const toggle = e.target.closest('.fold-toggle');
  if (toggle) toggleFold(toggle);
});

document.addEventListener('keydown', e => {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  const toggle = e.target.closest('.fold-toggle');
  if (!toggle) return;
  e.preventDefault();
  toggleFold(toggle);
});

/* =========================================================================
 * Changelog modal — show once per SW cache version
 * ========================================================================= */
const CHANGELOG_VER_KEY = 'changelog_seen_ver';
const APP_VER = 'v116';

function maybeShowChangelog() {
  try {
    if (localStorage.getItem(CHANGELOG_VER_KEY) === APP_VER) return;
  } catch { return; }
  // Small delay so app renders first
  setTimeout(() => {
    const modal = $('changelog-modal');
    if (!modal) return;
    modal.classList.remove('hidden');
    modal.querySelectorAll('[data-close]').forEach(el =>
      el.addEventListener('click', () => {
        modal.classList.add('hidden');
        try { localStorage.setItem(CHANGELOG_VER_KEY, APP_VER); } catch {}
      }, { once: true }));
  }, 1800);
}

// Hook into SW_UPDATED message so changelog also fires after a silent update
navigator.serviceWorker?.addEventListener('message', e => {
  if (e.data?.type === 'SW_UPDATED') {
    try { localStorage.removeItem(CHANGELOG_VER_KEY); } catch {}
  }
});

/* init רק אחרי שכל סקריפטי ה-defer רצו (planner/training/goals נטענים אחרי app.js).
 * בזמן ריצת סקריפט defer ה-readyState הוא 'interactive' ו-DOMContentLoaded טרם נורה. */
if (document.readyState === 'complete') init();
else document.addEventListener('DOMContentLoaded', init);
