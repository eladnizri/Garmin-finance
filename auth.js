'use strict';

/* =========================================================================
 * auth.js — Supabase Auth + cloud storage for multi-user support.
 *
 * Provides: Google OAuth login, per-user settings sync, profile auto-create.
 * Supabase JS loaded from CDN before this file.
 * ========================================================================= */

const SUPABASE_URL = 'https://gytxwjlicawlfdehszil.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imd5dHh3amxpY2F3bGZkZWhzemlsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODU1MTUyMzgsImV4cCI6MjEwMTA5MTIzOH0.LIBV2W0FTq4MHlyO2Z4iiPvBBGBP1btJaJ-qzUrig64';

const sb = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

let _currentUser = null;

function currentUser() { return _currentUser; }

/* --- Auth flow --------------------------------------------------------- */

async function signInWithGoogle() {
  const { error } = await sb.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: window.location.origin + window.location.pathname }
  });
  if (error) throw error;
}

async function signOut() {
  await sb.auth.signOut();
  _currentUser = null;
  localStorage.clear();
  window.location.reload();
}

async function initAuth() {
  const { data: { session } } = await sb.auth.getSession();
  if (session?.user) {
    _currentUser = session.user;
    await _ensureProfile(session.user);
    await _pullSettingsFromCloud();
  }

  sb.auth.onAuthStateChange(async (event, session) => {
    if (event === 'SIGNED_IN' && session?.user) {
      _currentUser = session.user;
      await _ensureProfile(session.user);
      await _pullSettingsFromCloud();
      window.location.reload();
    }
    if (event === 'SIGNED_OUT') {
      _currentUser = null;
    }
  });

  return _currentUser;
}

/* --- Profile auto-create ----------------------------------------------- */

async function _ensureProfile(user) {
  const { data } = await sb.from('profiles').select('id').eq('id', user.id).maybeSingle();
  if (!data) {
    const name = user.user_metadata?.full_name || user.user_metadata?.name || '';
    await sb.from('profiles').insert({ id: user.id, display_name: name });
  }
}

/* --- Settings sync (localStorage ↔ Supabase user_settings) ------------- */

const SYNCED_KEYS = [
  'health_profile_v1', 'weight_log_v1', 'strength_checks_v1', 'run_tags_v1',
  'runs_history_v1', 'workout_plan_v1', 'aero_plan_v1', 'strength_week_plan_v1',
  'strength_programs_v1', 'strength_sessions_v1', 'strength_active_v1',
  'target_race_v1', 'goal_adapt_v1', 'sleep_prefs_v1', 'sleep_order_v1',
  'insights_prefs_v1', 'insights_order_v1', 'anomaly_tags_v1',
  'garmin_api_key', 'garmin_proxy_url', 'garmin_token',
  'selected_sports_v1',
];

/* מתי נכתב כל מפתח מקומית. בלי זה המשיכה מהענן דרסה כתיבה מקומית טרייה
 * שהדחיפה שלה עוד לא הספיקה לעבור — וכך אימון שנשמר כאן נמחק בפתיחה הבאה. */
const SYNC_META = 'sync_meta_v1';

function _syncMeta() {
  try { return JSON.parse(localStorage.getItem(SYNC_META)) || {}; } catch { return {}; }
}
function _setSyncMeta(key, iso) {
  try {
    const m = _syncMeta();
    m[key] = iso;
    _origSetItem(SYNC_META, JSON.stringify(m));
  } catch {}
}
/* מפתח שנכתב לפני שהמעקב הזה היה קיים חוזר 0 — ואז הענן מנצח, כמו קודם */
function _localTime(key) {
  const t = Date.parse(_syncMeta()[key] || '');
  return Number.isNaN(t) ? 0 : t;
}

/* מפתחות שהם יומנים של רשומות — ממוזגים לפי id/date במקום שאחד ידרוס את השני.
 * כך אימון שנשמר מקומית לא נאבד גם אם הדחיפה לענן נכשלה. */
const MERGE_KEYS = new Set([
  'strength_sessions_v1', 'weight_log_v1', 'runs_history_v1',
]);

function _mergeArrayById(local, cloud) {
  if (!Array.isArray(local)) return Array.isArray(cloud) ? cloud : [];
  if (!Array.isArray(cloud)) return local;
  const map = new Map();
  // ענן קודם — רשומות מקומיות שאינן בענן מתווספות (אך לא מדרסות)
  for (const item of cloud) { const k = item.id ?? item.date; if (k != null) map.set(k, item); }
  for (const item of local) { const k = item.id ?? item.date; if (k != null && !map.has(k)) map.set(k, item); }
  return [...map.values()];
}

async function _pullSettingsFromCloud() {
  if (!_currentUser) return;
  const { data, error } = await sb.from('user_settings')
    .select('key, value, updated_at')
    .eq('user_id', _currentUser.id);
  if (error) { console.error('Settings pull failed:', error); return; }

  const cloudKeys = new Set();
  const pushes = [];
  const now = new Date().toISOString();

  for (const row of (data || [])) {
    cloudKeys.add(row.key);
    const cloudT = Date.parse(row.updated_at || '') || 0;
    const localT = _localTime(row.key);

    if (MERGE_KEYS.has(row.key)) {
      // מפתח יומן — ממזגים תמיד כדי שרשומות מקומיות שלא עלו לענן לא יאבדו
      try {
        const localRaw = localStorage.getItem(row.key);
        const localArr = localRaw ? JSON.parse(localRaw) : [];
        const cloudArr = Array.isArray(row.value) ? row.value
          : (typeof row.value === 'string' ? JSON.parse(row.value) : []);
        const merged = _mergeArrayById(localArr, cloudArr);
        const mergedStr = JSON.stringify(merged);
        _origSetItem(row.key, mergedStr);
        _setSyncMeta(row.key, now);
        // אם המיזוג הוסיף רשומות מקומיות — דוחפים ענן
        if (merged.length > cloudArr.length) {
          pushes.push({ user_id: _currentUser.id, key: row.key, value: merged, updated_at: now });
        }
      } catch {}
      continue;
    }

    if (localT > cloudT) {
      // המקומי טרי יותר — הדחיפה הקודמת לא עברה. דוחפים אותו במקום לדרוס.
      try {
        const raw = localStorage.getItem(row.key);
        if (raw != null) {
          let jsonVal;
          try { jsonVal = JSON.parse(raw); } catch { jsonVal = raw; }
          pushes.push({ user_id: _currentUser.id, key: row.key, value: jsonVal, updated_at: now });
        }
      } catch {}
      continue;
    }
    try {
      const val = typeof row.value === 'string' ? row.value : JSON.stringify(row.value);
      _origSetItem(row.key, val);
      _setSyncMeta(row.key, row.updated_at || now);
    } catch {}
  }

  // מפתחות שקיימים מקומית אך עוד לא בענן
  for (const key of SYNCED_KEYS) {
    if (cloudKeys.has(key)) continue;
    try {
      const raw = localStorage.getItem(key);
      if (raw == null) continue;
      let jsonVal;
      try { jsonVal = JSON.parse(raw); } catch { jsonVal = raw; }
      pushes.push({ user_id: _currentUser.id, key, value: jsonVal, updated_at: now });
    } catch {}
  }

  if (pushes.length) {
    const { error: pErr } = await sb.from('user_settings')
      .upsert(pushes, { onConflict: 'user_id,key' });
    if (pErr) console.error('Settings push failed:', pErr);
    else {
      for (const p of pushes) _setSyncMeta(p.key, p.updated_at);
      console.log(`Pushed ${pushes.length} settings to cloud`);
    }
  }
}

/* Force-push all local settings to cloud (called from profile modal) */
async function forceSyncSettings() {
  if (!_currentUser) return;
  const pushes = [];
  for (const key of SYNCED_KEYS) {
    try {
      const raw = localStorage.getItem(key);
      if (raw == null) continue;
      let jsonVal;
      try { jsonVal = JSON.parse(raw); } catch { jsonVal = raw; }
      pushes.push({
        user_id: _currentUser.id, key, value: jsonVal,
        updated_at: new Date().toISOString(),
      });
    } catch {}
  }
  if (pushes.length) {
    const { error } = await sb.from('user_settings')
      .upsert(pushes, { onConflict: 'user_id,key' });
    if (error) console.error('Force sync failed:', error);
    else for (const p of pushes) _setSyncMeta(p.key, p.updated_at);
    return !error;
  }
  return true;
}

/* --- Auto-sync localStorage writes to cloud ----------------------------- */

const _origSetItem = localStorage.setItem.bind(localStorage);
const _origRemoveItem = localStorage.removeItem.bind(localStorage);

localStorage.setItem = function(key, value) {
  _origSetItem(key, value);
  if (_currentUser && SYNCED_KEYS.includes(key)) {
    const stamp = new Date().toISOString();
    // רושמים מיד, לפני הרשת: אם הדחיפה תיכשל, המשיכה הבאה תדע שהמקומי טרי
    _setSyncMeta(key, stamp);
    let jsonVal;
    try { jsonVal = JSON.parse(value); } catch { jsonVal = value; }
    sb.from('user_settings').upsert({
      user_id: _currentUser.id, key, value: jsonVal, updated_at: stamp,
    }, { onConflict: 'user_id,key' }).then(({ error }) => {
      if (error) console.error(`Cloud push failed for ${key}:`, error);
    });
  }
};

localStorage.removeItem = function(key) {
  _origRemoveItem(key);
  if (_currentUser && SYNCED_KEYS.includes(key)) {
    sb.from('user_settings').delete()
      .eq('user_id', _currentUser.id).eq('key', key).then(() => {});
  }
};

/* --- Daily data (replaces IndexedDB) ----------------------------------- */

async function dbGetAll() {
  if (!_currentUser) return [];
  const { data, error } = await sb.from('daily_data')
    .select('date, data')
    .eq('user_id', _currentUser.id)
    .order('date', { ascending: true });
  if (error) { console.error('dbGetAll:', error); return []; }
  return (data || []).map(r => ({ date: r.date, ...r.data }));
}

async function dbPutDays(rows) {
  if (!rows.length || !_currentUser) return;
  const uid = _currentUser.id;

  // Fetch existing rows for merge
  const dates = rows.map(r => r.date);
  const { data: existing } = await sb.from('daily_data')
    .select('date, data')
    .eq('user_id', uid)
    .in('date', dates);

  const existMap = {};
  for (const e of (existing || [])) existMap[e.date] = e.data;

  const upserts = rows.map(row => {
    const { date, ...fields } = row;
    const patch = Object.fromEntries(
      Object.entries(fields).filter(([, v]) => v !== null && v !== undefined)
    );
    const merged = { ...(existMap[date] || {}), ...patch };
    return { user_id: uid, date, data: merged, updated_at: new Date().toISOString() };
  });

  // Upsert in chunks of 500
  for (let i = 0; i < upserts.length; i += 500) {
    const chunk = upserts.slice(i, i + 500);
    const { error } = await sb.from('daily_data')
      .upsert(chunk, { onConflict: 'user_id,date' });
    if (error) console.error('dbPutDays chunk error:', error);
  }
}

async function dbClear() {
  if (!_currentUser) return;
  await sb.from('daily_data').delete().eq('user_id', _currentUser.id);
}

async function dbCount() {
  if (!_currentUser) return 0;
  const { count } = await sb.from('daily_data')
    .select('date', { count: 'exact', head: true })
    .eq('user_id', _currentUser.id);
  return count || 0;
}
