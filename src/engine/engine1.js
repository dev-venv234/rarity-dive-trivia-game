
];
/* ===================== END QUESTION BANK ===================== */

const TIME_LIMIT = 20;          // seconds per prompt
const DAILY_COUNT = 7;          // prompts in the Daily Dive
const MIN_ANSWERS = 25;         // validator threshold
const DEV_VALIDATE = true;      // dev-only: validate the bank on load and log to console
const STORE_KEY = "rarityDive.v1";

const TIERS = [
  { name: "Miss",             pts: 0,   emoji: "⬛" },
  { name: "Obvious",          pts: 10,  emoji: "🟦" },
  { name: "Common",           pts: 25,  emoji: "🟩" },
  { name: "Uncommon",         pts: 45,  emoji: "🟨" },
  { name: "Rare",             pts: 65,  emoji: "🟧" },
  { name: "Very Rare",        pts: 85,  emoji: "🟥" },
  { name: "One in a Million", pts: 100, emoji: "🟪" }
];
const CATEGORIES = {
  geography: "Geography", science: "Science", sports: "Sports", movies: "Movies & TV", history: "History",
  food: "Food", cars: "Cars", animals: "Animals", music: "Music", misc: "Misc"
};

/* ===================== ANSWER MATCHING ===================== */
const CHAR_MAP = { "ß": "ss", "æ": "ae", "œ": "oe", "ø": "o", "ł": "l", "đ": "d", "ð": "d", "þ": "th", "ı": "i" };
const ROMAN = new Set(["ii", "iii", "iv", "vi", "vii", "viii", "ix"]);

function stripThe(s) { return s.startsWith("the ") ? s.slice(4) : s; }

// lowercase, strip accents & punctuation, collapse spaces, drop leading "the"
function norm(s) {
  s = String(s == null ? "" : s).toLowerCase();
  s = s.replace(/[ßæœøłđðþı]/g, c => CHAR_MAP[c]);
  s = s.normalize("NFD").replace(/[̀-ͯ]/g, "");
  s = s.replace(/&/g, " and ").replace(/\+/g, " plus ").replace(/#/g, " sharp ").replace(/\$/g, "s").replace(/['’‘`´]/g, "");
  s = s.replace(/[^a-z0-9]+/g, " ").trim();
  return stripThe(s);
}
function dropWords(n, drop) {
  if (!drop || !drop.length) return n;
  const out = n.split(" ").filter(w => !drop.includes(w)).join(" ");
  return out ? stripThe(out) : n;
}
const compact = n => n.replace(/ /g, "");
// numbers must match exactly for typo tolerance (stops "Toy Story 7" matching "Toy Story 2", "488" matching "458")
function numSig(n) {
  return (n.match(/\d+/g) || []).join(",") + "|" + n.split(" ").filter(w => ROMAN.has(w)).join(",");
}
// Typo allowance by length of the correct answer (letters only, spaces removed).
// <=3 exact · 4-6 one edit · 7-10 two edits · 11+ three edits (never more than 30% of the length)
function typoAllowance(len) { const a = len <= 3 ? 0 : len <= 6 ? 1 : len <= 10 ? 2 : 3; return Math.min(a, Math.floor(len * 0.3)); }

// Damerau-Levenshtein (optimal string alignment): a swapped pair of neighbouring letters counts as ONE edit.
function lev(a, b, max) {
  const la = a.length, lb = b.length;
  if (Math.abs(la - lb) > max) return max + 1;
  let pp = null, p = [], lastMin = 0;
  for (let j = 0; j <= lb; j++) p[j] = j;
  for (let i = 1; i <= la; i++) {
    const c = [i]; let rowMin = i;
    for (let j = 1; j <= lb; j++) {
      let v = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a.charCodeAt(i - 1) === b.charCodeAt(j - 1) ? 0 : 1));
      if (i > 1 && j > 1 && a.charCodeAt(i - 1) === b.charCodeAt(j - 2) && a.charCodeAt(i - 2) === b.charCodeAt(j - 1)) v = Math.min(v, pp[j - 2] + 1);
      c[j] = v; if (v < rowMin) rowMin = v;
    }
    if (Math.min(rowMin, i > 1 ? lastMin : rowMin) > max) return max + 1;
    lastMin = rowMin; pp = p; p = c;
  }
  return p[lb];
}
const sortedKey = m => { const t = m.split(" "); return t.length > 1 ? t.slice().sort().join("") : null; };

function buildIndex(q) {
  if (q._idx) return q._idx;
  const drop = (q.drop || []).map(norm);
  const keys = [], exact = new Map(), exactSorted = new Map();
  q.answers.forEach(ans => {
    [ans.a].concat(Array.isArray(ans.alias) ? ans.alias : []).forEach(v => {
      const n = norm(v); if (!n) return;
      new Set([n, dropWords(n, drop)]).forEach(m => {
        const c = compact(m); if (!c) return;
        const sc = sortedKey(m);
        if (!exact.has(c)) exact.set(c, ans);
        if (sc && !exactSorted.has(sc)) exactSorted.set(sc, ans);
        keys.push({ c, sc, sig: numSig(m), ans });
      });
    });
  });
  Object.defineProperty(q, "_idx", { value: { drop, keys, exact, exactSorted }, enumerable: false });
  return q._idx;
}

// Returns { ans, fuzzy } or null. Forgives: case, accents, punctuation, spacing, leading "the", word order,
// and typos (see typoAllowance). Numbers / roman numerals must match exactly.
function matchAnswer(q, input) {
  const idx = buildIndex(q);
  const n = norm(input);
  if (!n) return null;
  const variants = [...new Set([n, dropWords(n, idx.drop)])];
  for (const v of variants) {
    const hit = idx.exact.get(compact(v)) || (sortedKey(v) && idx.exactSorted.get(sortedKey(v)));
    if (hit) return { ans: hit, fuzzy: false };
  }
  let best = null, bestD = 99;
  for (const v of variants) {
    const c = compact(v), sc = sortedKey(v), sig = numSig(v);
    if (c.length < 4) continue;
    for (const k of idx.keys) {
      if (k.sig !== sig) continue;
      const allow = typoAllowance(k.c.length);
      if (!allow) continue;
      let d = lev(c, k.c, allow);
      if (sc && k.sc && d > 0) d = Math.min(d, lev(sc, k.sc, allow));
      // ties resolve to the MORE common answer, so typos can never be used to farm rarity
      if (d <= allow && (d < bestD || (d === bestD && k.ans.t < best.t))) { best = k.ans; bestD = d; }
    }
  }
  return best ? { ans: best, fuzzy: true } : null;
}

/* ===================== DEV VALIDATOR ===================== */
function validateBank() {
  const issues = new Set(), warns = new Set(), ids = new Set();
  let total = 0;
  QUESTIONS.forEach((q, qi) => {
    const tag = q && q.id ? q.id : "question #" + qi;
    if (!q || typeof q !== "object") { issues.add(tag + ": not an object"); return; }
    if (!q.id) issues.add(tag + ": missing id");
    else if (ids.has(q.id)) issues.add(tag + ": DUPLICATE id");
    else ids.add(q.id);
    if (!CATEGORIES[q.category]) issues.add(tag + ': unknown category "' + q.category + '"');
    if (!q.prompt) issues.add(tag + ": missing prompt");
    if (!Array.isArray(q.answers)) { issues.add(tag + ": answers is not an array"); return; }
    total += q.answers.length;
    if (q.answers.length < MIN_ANSWERS) issues.add(tag + ": only " + q.answers.length + " answers (minimum " + MIN_ANSWERS + ")");
    const drop = (q.drop || []).map(norm), seen = new Map(), tiers = {};
    q.answers.forEach((ans, ai) => {
      if (!ans || !ans.a) { issues.add(tag + ": answer #" + ai + ' is missing "a"'); return; }
      if (!Number.isInteger(ans.t) || ans.t < 1 || ans.t > 6) issues.add(tag + ': "' + ans.a + '" has a missing/invalid tier');
      else tiers[ans.t] = (tiers[ans.t] || 0) + 1;
      if (ans.alias !== undefined && !Array.isArray(ans.alias)) issues.add(tag + ': "' + ans.a + '" alias must be an array');
      [ans.a].concat(Array.isArray(ans.alias) ? ans.alias : []).forEach(v => {
        const n = norm(v);
        if (!n) { issues.add(tag + ': "' + ans.a + '" has an empty answer/alias'); return; }
        new Set([n, dropWords(n, drop)]).forEach(m => {
          const c = compact(m), prev = seen.get(c);
          if (prev && prev !== ans) issues.add(tag + ': DUPLICATE answer "' + v + '" collides with "' + prev.a + '"');
          else seen.set(c, ans);
        });
      });
    });
    for (let t = 1; t <= 6; t++) if (!tiers[t]) warns.add(tag + ": no tier-" + t + " (" + TIERS[t].name + ") answers");
    if ((tiers[1] || 0) < 3) warns.add(tag + ": fewer than 3 tier-1 (obvious) answers");
  });
  const head = "[Rarity Dive] validator: " + QUESTIONS.length + " prompts, " + total + " answers";
  if (!issues.size && !warns.size) { console.info(head + " — all checks passed ✓"); return; }
  console.groupCollapsed(head + " — " + issues.size + " issue(s), " + warns.size + " warning(s)");
  issues.forEach(m => console.error(m));
  warns.forEach(m => console.warn(m));
  console.groupEnd();
}

// Prompts the game can actually use (a malformed pasted pack never crashes the game)
const VALID_QS = QUESTIONS.filter(q => q && q.id && q.prompt && CATEGORIES[q.category] && Array.isArray(q.answers) &&
  q.answers.some(a => a && a.a && Number.isInteger(a.t) && a.t >= 1 && a.t <= 6))
  .map(q => Object.assign({}, q, { answers: q.answers.filter(a => a && a.a && Number.isInteger(a.t) && a.t >= 1 && a.t <= 6) }));
const qById = new Map();
VALID_QS.forEach(q => { if (!qById.has(q.id)) qById.set(q.id, q); });

/* ===================== STORAGE (every access guarded) ===================== */
function defaultState() {
  return { v: 1, daily: null, streak: 0, bestStreak: 0, lastDaily: null, bestDaily: 0, bestUnlimited: 0,
    gamesDaily: 0, gamesUnlimited: 0, answers: 0, points: 0, tierCounts: [0, 0, 0, 0, 0, 0, 0], history: [], seen: [] };
}
let storageOK = true;
function loadState() {
  const d = defaultState();
  let s = null;
  try {
    const raw = window.localStorage.getItem(STORE_KEY);
    if (raw) s = JSON.parse(raw);
    window.localStorage.setItem(STORE_KEY + ".probe", "1");
    window.localStorage.removeItem(STORE_KEY + ".probe");
  } catch (e) { storageOK = false; }
  if (!s || typeof s !== "object") return d;
  for (const k in d) if (s[k] === undefined || s[k] === null && d[k] !== null) s[k] = d[k];
  if (!Array.isArray(s.tierCounts) || s.tierCounts.length !== 7) s.tierCounts = d.tierCounts;
  if (!Array.isArray(s.history)) s.history = [];
  if (!Array.isArray(s.seen)) s.seen = [];
  if (s.daily && (!Array.isArray(s.daily.ids) || !Array.isArray(s.daily.results))) s.daily = null;
  return s;
}
function saveState() {
  try { window.localStorage.setItem(STORE_KEY, JSON.stringify(S)); storageOK = true; }
  catch (e) { storageOK = false; }
}
let S = loadState();

/* ===================== DATES & SEEDED RNG ===================== */
function dateKey(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
function todayKey() { return dateKey(new Date()); }
function prevKey(key) { const [y, m, d] = key.split("-").map(Number); return dateKey(new Date(y, m - 1, d - 1)); }
function msToMidnight() { const n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1) - n; }
function fmtCountdown(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map(x => String(x).padStart(2, "0")).join(":");
}
function seedFrom(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function shuffle(arr, rng) {
  for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
  return arr;
}
// Same 7 prompts for everyone on a given date; spread across categories first.
function dailyIds(key) {
  const rng = mulberry32(seedFrom("rarity-dive|" + key));
  const pool = shuffle(VALID_QS.slice().sort((a, b) => a.id < b.id ? -1 : 1), rng);
  const picked = [], cats = new Set();
  for (const q of pool) { if (picked.length >= DAILY_COUNT) break; if (!cats.has(q.category)) { picked.push(q); cats.add(q.category); } }
  for (const q of pool) { if (picked.length >= DAILY_COUNT) break; if (!picked.includes(q)) picked.push(q); }
  return picked.map(q => q.id);
}
