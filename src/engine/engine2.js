
/* ===================== UI HELPERS ===================== */
const $ = sel => document.querySelector(sel);
const els = {
  rays: $("#rays"), surface: $("#surface"), life: $("#life"), seaL1: $("#sea .l1"), seaL2: $("#sea .l2"), flash: $("#flash"),
  gauge: $("#gauge"), gMark: $("#gMark"), gLabel: $("#gLabel"),
  hudProg: $("#hudProg"), hudScore: $("#hudScore"), hudDepth: $("#hudDepth"), btnQuit: $("#btnQuit"),
  qCat: $("#qCat"), qPrompt: $("#qPrompt"), askPane: $("#askPane"), revealPane: $("#revealPane"),
  ringWrap: $("#ringWrap"), ringFg: $("#ringFg"), ringNum: $("#ringNum"), form: $("#ansForm"), input: $("#ansInput"),
  hintChip: $("#hintChip"), hintPlain: $("#hintPlain"),
  verdict: $("#verdict"), listCommon: $("#listCommon"), listRare: $("#listRare"), btnNext: $("#btnNext"), toast: $("#toast")
};
const RING_C = 2 * Math.PI * 57;
els.ringFg.style.strokeDasharray = RING_C.toFixed(2);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const pointsOf = r => (typeof r.p === "number" ? r.p : TIERS[r.t].pts);   // old saves have no .p
const sumPts = rs => rs.reduce((a, r) => a + pointsOf(r), 0);
/* SCORING: tier base (10/25/45/65/85/100) + speed bonus (up to +20% of base) + deep streak (+5 per consecutive Uncommon-or-rarer
   answer after the first, max +20) - 10% of base if the answer needed autocorrect. Misses score 0 and break the streak. */
const SPEED_MAX = 0.2, FUZZY_TAX = 0.1, STREAK_STEP = 5, STREAK_CAP = 20, DEEP_TIER = 3;
function trailingDeep(rs) { let n = 0; for (let i = rs.length - 1; i >= 0 && rs[i].t >= DEEP_TIER; i--) n++; return n; }
function scoreAnswer(t, fuzzy, remMs, rs) {
  if (!t) return { p: 0, sp: 0, sb: 0, fp: 0 };
  const base = TIERS[t].pts;
  const sp = Math.round(base * SPEED_MAX * clamp01(remMs / (TIME_LIMIT * 1000)));
  const fp = fuzzy ? -Math.round(base * FUZZY_TAX) : 0;
  const sb = t >= DEEP_TIER ? Math.min(STREAK_CAP, STREAK_STEP * trailingDeep(rs)) : 0;
  return { p: base + sp + fp + sb, sp, sb, fp };
}
const gridOf = rs => rs.map(r => TIERS[r.t].emoji).join("");
const badge = (t, p) => '<span class="tb t' + t + '">' + esc(TIERS[t].name) + (t ? " · " + (p == null ? TIERS[t].pts : p) : "") + "</span>";
const clamp01 = x => Math.max(0, Math.min(1, x));
const TIER_HEX = ["#5b6b79", "#b3c9db", "#4fe0c8", "#86ea84", "#ffd94f", "#ff9c4f", "#dc9cff"];
const CAT_ICON = { all: "🌊", geography: "🌍", science: "🔬", sports: "⚽", movies: "🎬", history: "🏛️", food: "🍽️", cars: "🏎️", animals: "🐾", music: "🎵", misc: "🎲" };
const ZONES = [{ max: 200, name: "Sunlight Zone", short: "Sunlight" }, { max: 450, name: "Twilight Zone", short: "Twilight" }, { max: Infinity, name: "Midnight Zone", short: "Midnight" }];
const zoneOf = m => ZONES.find(z => m < z.max);
const gaugePos = m => 1 - Math.exp(-m / 450);

let toastTimer = 0;
function toast(msg) {
  els.toast.textContent = msg; els.toast.classList.add("show");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => els.toast.classList.remove("show"), 2600);
}
function show(id) {
  document.querySelectorAll(".screen").forEach(s => s.classList.toggle("active", s.id === id));
  els.gauge.classList.toggle("on", id === "s-game" || id === "s-end");
  window.scrollTo(0, 0);
}

/* ===================== OCEAN ===================== */
function buildWaves() {
  let d = "M0 36";
  for (let x = 0; x < 1600; x += 200) d += " Q " + (x + 50) + " 6 " + (x + 100) + " 36 T " + (x + 200) + " 36";
  d += " L1600 70 L0 70Z";
  const fills = ["rgba(175,238,255,.30)", "rgba(110,205,245,.32)", "rgba(60,150,215,.38)"];
  fills.forEach((f, i) => {
    els.surface.insertAdjacentHTML("beforeend", '<svg class="w' + (i + 1) + '" viewBox="0 0 1600 70" preserveAspectRatio="none"><path d="' + d + '" fill="' + f + '"/></svg>');
  });
}
function buildGaugeTicks() {
  [[200, "200 m · Twilight", 1], [450, "450 m · Midnight", 1]].forEach(([m, label]) => {
    const t = document.createElement("div");
    t.className = "g-tick zone"; t.style.top = (gaugePos(m) * 100) + "%"; t.textContent = label;
    els.gauge.appendChild(t);
  });
}
let depthNow = 0;
function setDepth(m) {
  depthNow = m;
  els.seaL1.style.opacity = (clamp01(m / 260) * 0.95).toFixed(3);
  els.seaL2.style.opacity = clamp01((m - 150) / 450).toFixed(3);
  els.rays.style.opacity = clamp01(1 - m / 380).toFixed(3);
  els.surface.style.opacity = clamp01(1 - m / 110).toFixed(3);
  const L = els.life.children;
  L[0].style.opacity = (clamp01((m - 30) / 220) * 0.9).toFixed(3);
  L[1].style.opacity = (clamp01((m - 180) / 300) * 0.9).toFixed(3);
  L[2].style.opacity = (clamp01((m - 90) / 260) * 0.8).toFixed(3);
  L[3].style.opacity = (clamp01((m - 260) / 260) * 0.9).toFixed(3);
  L[4].style.opacity = (clamp01((m - 100) / 200) * clamp01(1 - (m - 600) / 500) * 0.6).toFixed(3);
  const top = (gaugePos(m) * 100) + "%";
  els.gMark.style.top = top; els.gLabel.style.top = top;
  els.gLabel.textContent = "−" + m + " m";
  els.hudScore.textContent = m;
  els.hudDepth.textContent = m + " m · " + zoneOf(m).short;
}

/* marine snow + bioluminescent motes (one canvas, glow sprites pre-rendered) */
function makeSprite(rgb) {
  const c = document.createElement("canvas"); c.width = c.height = 64;
  const g = c.getContext("2d"), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, "rgba(" + rgb + ",.95)"); gr.addColorStop(.25, "rgba(" + rgb + ",.35)"); gr.addColorStop(1, "rgba(" + rgb + ",0)");
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return c;
}
const snow = { c: null, ctx: null, w: 0, h: 0, flakes: [], glows: [], boost: 0, last: 0, reduced: false, sprites: [] };
function newFlake(anywhere) {
  return { x: Math.random() * snow.w, y: anywhere ? Math.random() * snow.h : snow.h + 8, r: .4 + Math.random() * 1.7,
    v: 5 + Math.random() * 16, a: .12 + Math.random() * .5, ph: Math.random() * 6.28, sw: .3 + Math.random() * .8 };
}
function newGlow(anywhere) {
  return { x: Math.random() * snow.w, y: anywhere ? Math.random() * snow.h : snow.h + 30, s: 7 + Math.random() * 20, v: 4 + Math.random() * 10,
    ph: Math.random() * 6.28, sp: .6 + Math.random() * 1.4, k: Math.random() < .55 ? 0 : Math.random() < .6 ? 1 : 2 };
}
function initSnow() {
  snow.c = $("#snow"); snow.ctx = snow.c.getContext("2d");
  snow.reduced = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  snow.sprites = [makeSprite("120,235,255"), makeSprite("205,145,255"), makeSprite("130,255,195")];
  const resize = () => {
    const dpr = Math.min(1.5, window.devicePixelRatio || 1);
    snow.w = window.innerWidth; snow.h = window.innerHeight;
    snow.c.width = Math.round(snow.w * dpr); snow.c.height = Math.round(snow.h * dpr);
    snow.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const fx = $("#fx"); fx.width = snow.c.width; fx.height = snow.c.height; fx.getContext("2d").setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = Math.min(130, Math.floor(snow.w * snow.h / 11000));
    while (snow.flakes.length < n) snow.flakes.push(newFlake(true));
    snow.flakes.length = n;
    if (snow.reduced) drawSnow(0);
  };
  window.addEventListener("resize", resize);
  resize();
  if (!snow.reduced) requestAnimationFrame(loopSnow);
}
function drawSnow(t) {
  const ctx = snow.ctx; ctx.clearRect(0, 0, snow.w, snow.h);
  ctx.fillStyle = "#d4f1ff";
  for (const p of snow.flakes) { ctx.globalAlpha = p.a; ctx.beginPath(); ctx.arc(p.x + Math.sin(t / 1000 * p.sw + p.ph) * 7, p.y, p.r, 0, 6.283); ctx.fill(); }
  ctx.globalCompositeOperation = "lighter";
  const k = clamp01((depthNow - 60) / 350);
  for (const g of snow.glows) {
    const al = (.25 + .4 * (.5 + .5 * Math.sin(t / 1000 * g.sp + g.ph))) * (.35 + .65 * k);
    ctx.globalAlpha = al; ctx.drawImage(snow.sprites[g.k], g.x + Math.sin(t / 2600 + g.ph) * 18 - g.s, g.y - g.s, g.s * 2, g.s * 2);
  }
  ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
}
function loopSnow(t) {
  const dt = Math.min(.05, (t - (snow.last || t)) / 1000); snow.last = t;
  if (!document.hidden) {
    const sp = 1 + snow.boost * 9;
    for (const p of snow.flakes) { p.y -= p.v * sp * dt; if (p.y < -8) Object.assign(p, newFlake(false)); }
    const want = Math.round(clamp01((depthNow - 60) / 450) * 34);
    if (snow.glows.length < want) snow.glows.push(newGlow(false)); else if (snow.glows.length > want) snow.glows.pop();
    for (const g of snow.glows) { g.y -= g.v * sp * dt; if (g.y < -40) Object.assign(g, newGlow(false)); }
    snow.boost *= .965;
    drawSnow(t);
  }
  requestAnimationFrame(loopSnow);
}

/* bubble burst on reveal */
const fx = { parts: [], run: false, last: 0 };
function burst(x, y, hex, count, power) {
  if (snow.reduced) return;
  for (let i = 0; i < count; i++) {
    const a = Math.random() * 6.283, v = (60 + Math.random() * 300) * power;
    fx.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, r: 2 + Math.random() * 6, life: 0, max: .9 + Math.random() * 1.1, hex });
  }
  if (!fx.run) { fx.run = true; fx.last = performance.now(); requestAnimationFrame(loopFx); }
}
function loopFx(t) {
  const c = $("#fx"), ctx = c.getContext("2d"), dt = Math.min(.05, (t - fx.last) / 1000); fx.last = t;
  ctx.clearRect(0, 0, snow.w, snow.h);
  const drag = Math.pow(.05, dt);
  fx.parts = fx.parts.filter(p => (p.life += dt) < p.max);
  for (const p of fx.parts) {
    p.vx *= drag; p.vy = p.vy * drag - 55 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
    const k = 1 - p.life / p.max;
    ctx.globalAlpha = k * .9; ctx.strokeStyle = p.hex; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.stroke();
    ctx.globalAlpha = k * .5; ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(p.x - p.r * .3, p.y - p.r * .3, p.r * .22, 0, 6.283); ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (fx.parts.length) requestAnimationFrame(loopFx); else { fx.run = false; ctx.clearRect(0, 0, snow.w, snow.h); }
}
function flash(hex) { els.flash.style.setProperty("--flash", hex); els.flash.classList.remove("go"); void els.flash.offsetWidth; els.flash.classList.add("go"); }

/* ===================== GAME FLOW ===================== */
let run = null, cur = null, phase = "idle", rafId = 0, revealAt = 0, selectedCat = "all";
let hintTimer = 0, hintShown = null, hintsUsed = new Set();
const MAX_HINTS = 4;
function runResults() { return run && run.mode === "daily" ? S.daily.results : (run ? run.results : []); }

function startDaily() {
  const key = todayKey();
  if (!S.daily || S.daily.date !== key) { S.daily = { date: key, ids: dailyIds(key), results: [], qStart: null, done: false }; saveState(); }
  if (S.daily.done) { showEnd("daily", S.daily.results, S.daily.date); return; }
  run = { mode: "daily" };
  nextDaily();
}
function nextDaily() {
  const d = S.daily;
  while (d.results.length < d.ids.length && !qById.has(d.ids[d.results.length])) d.results.push({ id: d.ids[d.results.length], input: "", a: null, t: 0, f: false, to: false });
  if (d.results.length >= d.ids.length) { finishDaily(); return; }
  const q = qById.get(d.ids[d.results.length]);
  let remaining = TIME_LIMIT * 1000;
  if (d.qStart) {
    remaining -= Date.now() - d.qStart;
    if (remaining <= 250) { commitResult({ id: q.id, input: "", a: null, t: 0, f: false, to: true }); toast("That prompt timed out while you were away"); return nextDaily(); }
  } else { d.qStart = Date.now(); saveState(); }
  ask(q, remaining);
}
function startUnlimited() { run = { mode: "unlimited", cat: selectedCat, results: [] }; nextUnlimited(); }
function nextUnlimited() {
  const pool = VALID_QS.filter(q => run.cat === "all" || q.category === run.cat);
  if (!pool.length) { toast("No prompts in that category yet"); goHome(); return; }
  const poolIds = new Set(pool.map(q => q.id));
  let fresh = pool.filter(q => !S.seen.includes(q.id));
  if (!fresh.length) {
    const last = S.seen[S.seen.length - 1];
    S.seen = S.seen.filter(id => !poolIds.has(id));
    fresh = pool.length > 1 ? pool.filter(q => q.id !== last) : pool.slice();
    toast("You've seen every prompt here — reshuffling the bank");
  }
  const q = fresh[Math.floor(Math.random() * fresh.length)];
  S.seen.push(q.id); saveState();
  ask(q, TIME_LIMIT * 1000);
}

function clearHint() { clearTimeout(hintTimer); hintShown = null; els.hintChip.hidden = true; els.hintPlain.hidden = false; }
function ask(q, ms) {
  cur = { q, deadline: performance.now() + ms, startedAt: performance.now() };
  phase = "asking"; hintsUsed = new Set(); clearHint();
  show("s-game");
  const rs = runResults();
  if (run.mode === "daily") { els.hudProg.textContent = (rs.length + 1) + "/" + S.daily.ids.length; els.btnQuit.textContent = "✕ Leave"; }
  else { els.hudProg.textContent = "#" + (rs.length + 1); els.btnQuit.textContent = "⤒ Surface"; }
  setDepth(sumPts(rs));
  els.qCat.textContent = (CAT_ICON[q.category] || "") + "  " + CATEGORIES[q.category];
  els.qPrompt.textContent = q.prompt;
  els.qPrompt.classList.remove("pop"); void els.qPrompt.offsetWidth; els.qPrompt.classList.add("pop");
  els.revealPane.hidden = true; els.askPane.hidden = false;
  els.input.value = ""; els.input.disabled = false;
  els.input.focus({ preventScroll: true });
  cancelAnimationFrame(rafId); tick();
}
function tick() {
  if (phase !== "asking") return;
  const rem = Math.max(0, cur.deadline - performance.now());
  els.ringFg.style.strokeDashoffset = (RING_C * (1 - rem / (TIME_LIMIT * 1000))).toFixed(2);
  els.ringNum.textContent = Math.ceil(rem / 1000);
  els.ringWrap.classList.toggle("low", rem <= 5000);
  if (rem <= 0) { submitAnswer(true); return; }
  rafId = requestAnimationFrame(tick);
}

/* live "Did you mean…?" — only for near-misses (never prefix autocomplete), a few per prompt, so it can't leak the list */
function updateHint() {
  if (phase !== "asking") return;
  const v = els.input.value;
  clearHint();
  if (compact(norm(v)).length < 5) return;
  hintTimer = setTimeout(() => {
    if (phase !== "asking") return;
    const m = matchAnswer(cur.q, els.input.value);
    if (!m || !m.fuzzy) return;
    if (!hintsUsed.has(m.ans.a) && hintsUsed.size >= MAX_HINTS) return;
    hintsUsed.add(m.ans.a); hintShown = m.ans;
    els.hintChip.innerHTML = "Did you mean <b>" + esc(m.ans.a) + "</b>? <kbd>Tab</kbd>";
    els.hintChip.hidden = false; els.hintPlain.hidden = true;
  }, 320);
}
function acceptHint() {
  if (!hintShown) return false;
  els.input.value = hintShown.a; clearHint(); els.input.focus({ preventScroll: true });
  const l = els.input.value.length; els.input.setSelectionRange(l, l);
  return true;
}

function submitAnswer(timedOut) {
  if (phase !== "asking") return;
  const input = timedOut ? "" : els.input.value.trim();
  if (!timedOut && !input && performance.now() - cur.startedAt < 400) return;
  phase = "reveal"; cancelAnimationFrame(rafId); clearHint();
  els.input.disabled = true;
  const m = !timedOut && input ? matchAnswer(cur.q, input) : null;
  const remMs = timedOut ? 0 : Math.max(0, cur.deadline - performance.now());
  const t = m ? m.ans.t : 0, f = !!(m && m.fuzzy);
  const res = Object.assign({ id: cur.q.id, input: input.slice(0, 80), a: m ? m.ans.a : null, t, f, to: !!timedOut }, scoreAnswer(t, f, remMs, runResults()));
  commitResult(res);
  showReveal(cur.q, res);
}
function commitResult(res) {
  S.answers++; S.points += pointsOf(res); S.tierCounts[res.t]++;
  if (run.mode === "daily") { S.daily.results.push(res); S.daily.qStart = null; } else run.results.push(res);
  saveState();
}
function countUp(el, to, ms, prefix) {
  if (snow.reduced || !to) { el.textContent = prefix + to; return; }
  const t0 = performance.now();
  (function f(t) { const k = Math.min(1, (t - t0) / ms); el.textContent = prefix + Math.round(to * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(f); })(t0);
}
function breakdownHtml(res) {
  if (!res.t) return "";
  const bits = ['<span>Base ' + TIERS[res.t].pts + "</span>"];
  if (res.sp) bits.push('<span class="up">Speed +' + res.sp + "</span>");
  if (res.sb) bits.push('<span class="up">Deep streak +' + res.sb + "</span>");
  if (res.fp) bits.push('<span class="dn">Autocorrect ' + String(res.fp).replace("-", "−") + "</span>");
  return '<div class="bd">' + bits.join("") + "</div>";
}
function showReveal(q, res) {
  const total = sumPts(runResults());
  setDepth(total);
  snow.boost = res.t / 5;
  let said = "";
  if (res.to) said = "Time's up — no answer locked in.";
  else if (!res.input) said = "No answer given.";
  else if (!res.a) said = "“" + esc(res.input) + "” isn't on our list for this prompt.";
  else if (res.f) said = "“" + esc(res.input) + "” → <b>" + esc(res.a) + "</b> <span class=\"muted\">(autocorrected)</span>";
  else said = "<b>" + esc(res.a) + "</b>";
  const name = res.t ? TIERS[res.t].name : (res.to ? "Too slow" : "Miss");
  els.verdict.className = "verdict t" + res.t;
  els.verdict.innerHTML = '<div class="sonar"><i></i><i></i><i></i></div><div class="tier-name">' + esc(name) + '</div><div class="pts" id="ptsNum">' + (res.t ? "+0" : "0") + "</div>" + breakdownHtml(res) +
    '<p class="said">' + said + "</p>" +
    (res.input && !res.a && !res.to ? '<p class="note">Answers come from a fixed list — a correct answer that isn\'t accepted is missing, not wrong.</p>' : "");
  els.verdict.classList.remove("pop"); void els.verdict.offsetWidth; els.verdict.classList.add("pop");
  if (!res.t) { els.verdict.classList.remove("shake"); void els.verdict.offsetWidth; els.verdict.classList.add("shake"); }

  const sorted = q.answers.map((a, i) => ({ a, i })).sort((x, y) => x.a.t - y.a.t || x.i - y.i).map(x => x.a);
  const common = sorted.slice(0, 5);
  const byTier = {}; q.answers.forEach(a => (byTier[a.t] = byTier[a.t] || []).push(a));
  let rare = [];
  for (let t = 6; t >= 1 && rare.length < 5; t--) if (byTier[t]) rare = rare.concat(shuffle(byTier[t].slice(), Math.random));
  rare = rare.slice(0, 5);
  const li = (a, i) => '<li style="--i:' + i + '" class="' + (a.a === res.a ? "you" : "") + '"><span>' + esc(a.a) + '</span><span class="tb t' + a.t + '">' + TIERS[a.t].pts + "</span></li>";
  els.listCommon.innerHTML = common.map(li).join("");
  els.listRare.innerHTML = rare.map(li).join("");

  const last = run.mode === "daily" && S.daily.results.length >= S.daily.ids.length;
  els.btnNext.textContent = last ? "See results ↵" : "Next prompt ↵";
  els.askPane.hidden = true; els.revealPane.hidden = false;
  revealAt = performance.now();
  els.btnNext.focus({ preventScroll: true });
  if (res.t) {
    countUp($("#ptsNum"), res.p, 650, "+");
    flash(TIER_HEX[res.t]);
    if (res.t >= 3) {
      const r = els.verdict.getBoundingClientRect();
      burst(r.left + r.width / 2, r.top + r.height * .48, TIER_HEX[res.t], [0, 0, 0, 14, 28, 46, 90][res.t], res.t >= 6 ? 1.35 : 1);
    }
  }
}
function goNext() {
  if (phase !== "reveal" || performance.now() - revealAt < 450) return;
  phase = "idle";
  if (run.mode === "daily") nextDaily(); else nextUnlimited();
}
function quitRun() {
  if (!run) { goHome(); return; }
  if (run.mode === "daily") {
    if (phase === "asking" && !window.confirm("Leave the dive? Your progress is saved, but this prompt's 20-second clock keeps running.")) return;
    phase = "idle"; cancelAnimationFrame(rafId); clearHint(); run = null; goHome();
  } else {
    phase = "idle"; cancelAnimationFrame(rafId); clearHint();
    if (run.results.length) finishUnlimited(); else { run = null; goHome(); }
  }
}
function pushHistory(mode, rs, date, label) {
  S.history.unshift({ d: date, m: mode, l: label || "", s: sumPts(rs), n: rs.length, g: gridOf(rs) });
  S.history = S.history.slice(0, 30);
}
function finishDaily() {
  const d = S.daily;
  if (!d.done) {
    d.done = true; d.qStart = null;
    const total = sumPts(d.results);
    S.gamesDaily++; S.bestDaily = Math.max(S.bestDaily, total);
    if (S.lastDaily !== d.date) S.streak = S.lastDaily === prevKey(d.date) ? S.streak + 1 : 1;
    S.lastDaily = d.date; S.bestStreak = Math.max(S.bestStreak, S.streak);
    pushHistory("daily", d.results, d.date); saveState();
  }
  run = null; showEnd("daily", d.results, d.date);
}
function finishUnlimited() {
  const rs = run.results, cat = run.cat;
  S.gamesUnlimited++; S.bestUnlimited = Math.max(S.bestUnlimited, sumPts(rs));
  pushHistory("unlimited", rs, todayKey(), cat === "all" ? "All" : CATEGORIES[cat]); saveState();
  run = null; showEnd("unlimited", rs, todayKey(), cat);
}
function currentStreak() { return S.lastDaily === todayKey() || S.lastDaily === prevKey(todayKey()) ? S.streak : 0; }

/* ===================== END SCREEN ===================== */
let endCtx = null;
function shareText(mode, rs, date, cat) {
  const total = sumPts(rs), grid = gridOf(rs);
  const rows = grid.match(/(?:\S️?){1,10}/gu) || [grid];
  const head = mode === "daily" ? "Rarity Dive · Daily " + date : "Rarity Dive · Unlimited (" + (cat === "all" ? "All" : CATEGORIES[cat]) + ")";
  return head + "\n" + rows.join("\n") + "\n" + total + " pts · " + total + " m deep · " + zoneOf(total).name + (mode === "unlimited" ? " · " + rs.length + " prompts" : "");
}
function renderBars(counts, el) {
  const max = Math.max(1, ...counts); let html = "";
  for (let t = 6; t >= 0; t--) {
    html += '<div class="bar"><span class="c' + t + '">' + TIERS[t].emoji + " " + esc(TIERS[t].name) + '</span><div class="track"><div class="fill" data-w="' +
      (counts[t] / max * 100).toFixed(1) + '" style="background:var(--t' + t + ')"></div></div><span class="n">' + counts[t] + "</span></div>";
  }
  el.innerHTML = html;
  requestAnimationFrame(() => requestAnimationFrame(() => el.querySelectorAll(".fill").forEach(f => f.style.width = f.dataset.w + "%")));
}
function showEnd(mode, rs, date, cat) {
  endCtx = { mode, rs, date, cat: cat || "all" };
  phase = "idle"; show("s-end");
  const total = sumPts(rs); setDepth(total);
  $("#endMode").textContent = mode === "daily" ? "Daily Dive · " + date : "Unlimited · " + (endCtx.cat === "all" ? "All categories" : CATEGORIES[endCtx.cat]);
  $("#endZone").textContent = "Reached the " + zoneOf(total).name;
  const best = mode === "daily" ? S.bestDaily : S.bestUnlimited;
  $("#endDepth").textContent = rs.length + " prompt" + (rs.length === 1 ? "" : "s") + " · personal best " + best + " m";
  $("#endGrid").textContent = gridOf(rs);
  countUp($("#endScore"), total, 1000, "");
  const counts = [0, 0, 0, 0, 0, 0, 0]; rs.forEach(r => counts[r.t]++);
  renderBars(counts, $("#endTiers"));
  $("#endList").innerHTML = rs.map(r => {
    const q = qById.get(r.id);
    const ans = r.to ? "Timed out" : !r.input ? "No answer" : r.a ? (r.f ? esc(r.input) + " → " + esc(r.a) : esc(r.a)) : esc(r.input) + " (not on list)";
    return '<li><span class="pq">' + esc(q ? q.prompt : r.id) + '</span><span class="pa">' + ans + "</span>" + badge(r.t, pointsOf(r)) + "</li>";
  }).join("");
  $("#copyFallback").hidden = true;
  $("#btnAgain").textContent = mode === "daily" ? "Play unlimited" : "Dive again";
  updateCountdowns();
  if (mode === "daily" ? false : false) {}
  $("#btnCopy").focus({ preventScroll: true });
  const hi = Math.max.apply(null, rs.map(r => r.t).concat(0));
  if (hi >= 5) setTimeout(() => { const r = $("#endGrid").getBoundingClientRect(); burst(r.left + r.width / 2, r.top + r.height / 2, TIER_HEX[hi], hi >= 6 ? 90 : 50, 1.2); flash(TIER_HEX[hi]); }, 500);
}
async function copyText(text) {
  try { if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(text); return true; } } catch (e) {}
  try {
    const ta = document.createElement("textarea"); ta.value = text; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select(); const ok = document.execCommand("copy"); ta.remove(); return ok;
  } catch (e) { return false; }
}

/* ===================== HOME / STATS ===================== */
function renderLegend(el) {
  el.innerHTML = TIERS.slice(1).map((t, i) => '<div><b class="c' + (i + 1) + '">' + t.emoji + " " + t.pts + "</b>" + esc(t.name) + "</div>").join("");
}
function renderCats() {
  const counts = {}; VALID_QS.forEach(q => counts[q.category] = (counts[q.category] || 0) + 1);
  const opts = [["all", "All"]].concat(Object.keys(CATEGORIES).filter(k => counts[k]).map(k => [k, CATEGORIES[k]]));
  $("#catChips").innerHTML = opts.map(([k, n]) => '<button type="button" class="chipbtn" data-cat="' + k + '" aria-pressed="' + (k === selectedCat) + '">' + (CAT_ICON[k] || "") + " " + esc(n) + "</button>").join("");
  const n = selectedCat === "all" ? VALID_QS.length : (counts[selectedCat] || 0);
  $("#poolInfo").textContent = n + " prompt" + (n === 1 ? "" : "s");
}
function renderHome() {
  const key = todayKey(), d = S.daily && S.daily.date === key ? S.daily : null;
  $("#dailyDate").textContent = key;
  const btn = $("#btnDaily"), st = $("#dailyStatus"), streak = currentStreak();
  const streakTxt = streak ? " · 🔥 " + streak + "-day streak" : "";
  if (d && d.done) {
    st.innerHTML = "Done — <b>" + sumPts(d.results) + " m</b> " + gridOf(d.results) + streakTxt + '<br>Next dive in <span data-countdown>' + fmtCountdown(msToMidnight()) + "</span>";
    btn.textContent = "View today's result";
  } else if (d && d.results.length) {
    st.textContent = "In progress — " + d.results.length + "/" + d.ids.length + " answered. The clock on an open prompt keeps running." + streakTxt;
    btn.textContent = "Resume dive";
  } else {
    st.textContent = DAILY_COUNT + " prompts · same set for everyone today · one attempt" + streakTxt;
    btn.textContent = "Start today's dive";
  }
  renderCats(); $("#storageWarn").hidden = storageOK;
}
function goHome() { phase = "idle"; cancelAnimationFrame(rafId); clearHint(); renderHome(); setDepth(0); show("s-home"); }
function renderStats() {
  const avg = S.answers ? (S.points / S.answers).toFixed(1) : "0";
  const deep = S.answers ? Math.round((S.tierCounts[5] + S.tierCounts[6]) / S.answers * 100) + "%" : "0%";
  const tiles = [[currentStreak(), "Current streak"], [S.bestStreak, "Best streak"], [S.bestDaily + " m", "Best daily"], [S.bestUnlimited + " m", "Best unlimited run"],
    [S.gamesDaily, "Daily dives"], [S.gamesUnlimited, "Unlimited runs"], [S.answers, "Answers given"], [avg, "Avg pts / answer"], [deep, "Very Rare or better"], [S.points + " m", "Lifetime depth"]];
  $("#statTiles").innerHTML = tiles.map(([v, k]) => '<div class="tile"><div class="v">' + esc(v) + '</div><div class="k">' + esc(k) + "</div></div>").join("");
  renderBars(S.tierCounts, $("#statTiers"));
  $("#statRecent").innerHTML = S.history.length ? S.history.slice(0, 12).map(h =>
    "<li><span>" + esc(h.d) + " · " + (h.m === "daily" ? "Daily" : "Unlimited" + (h.l ? " (" + esc(h.l) + ")" : "")) + " · <b>" + h.s + " m</b></span><span class=\"g\">" + esc(h.g) + "</span></li>").join("")
    : '<li class="muted">No dives yet.</li>';
  show("s-stats");
}
function updateCountdowns() {
  const txt = fmtCountdown(msToMidnight());
  document.querySelectorAll("[data-countdown]").forEach(e => e.textContent = txt);
  const endNext = $("#endNext");
  if (endCtx && endCtx.mode === "daily" && $("#s-end").classList.contains("active")) endNext.innerHTML = 'Next Daily Dive in <span data-countdown>' + txt + "</span>";
  else endNext.textContent = "";
  if ($("#s-home").classList.contains("active") && $("#dailyDate").textContent !== todayKey()) renderHome();
}

/* ===================== WIRING ===================== */
els.form.addEventListener("submit", e => { e.preventDefault(); submitAnswer(false); });
els.input.addEventListener("input", updateHint);
els.input.addEventListener("keydown", e => {
  if (e.key === "Enter" && e.repeat) e.preventDefault();
  if (e.key === "Tab" && !e.shiftKey && hintShown) { e.preventDefault(); acceptHint(); }
});
els.hintChip.addEventListener("click", acceptHint);
els.btnNext.addEventListener("click", goNext);
els.btnQuit.addEventListener("click", quitRun);
document.addEventListener("keydown", e => {
  if (e.key === "Enter" && !e.repeat && phase === "reveal" && e.target !== els.btnNext) { e.preventDefault(); goNext(); }
});
$("#btnDaily").addEventListener("click", startDaily);
$("#btnUnlimited").addEventListener("click", startUnlimited);
$("#catChips").addEventListener("click", e => {
  const b = e.target.closest("[data-cat]"); if (!b) return;
  selectedCat = b.dataset.cat; renderCats();
  const again = document.querySelector('[data-cat="' + selectedCat + '"]'); if (again) again.focus();
});
$("#btnStats").addEventListener("click", renderStats);
$("#btnHelp").addEventListener("click", () => show("s-help"));
document.querySelectorAll("[data-home]").forEach(b => b.addEventListener("click", goHome));
$("#btnEndHome").addEventListener("click", goHome);
$("#btnAgain").addEventListener("click", () => { if (endCtx && endCtx.mode === "unlimited") selectedCat = endCtx.cat; startUnlimited(); });
$("#btnCopy").addEventListener("click", async () => {
  if (!endCtx) return;
  const text = shareText(endCtx.mode, endCtx.rs, endCtx.date, endCtx.cat);
  if (await copyText(text)) toast("Result copied — paste it anywhere");
  else { const ta = $("#copyFallback"); ta.value = text; ta.hidden = false; ta.focus(); ta.select(); toast("Copy blocked — select the text below"); }
});
$("#btnReset").addEventListener("click", () => {
  if (!window.confirm("Reset all stats, streaks and history? (Today's Daily Dive stays completed.)")) return;
  const keepDaily = S.daily; S = defaultState(); S.daily = keepDaily; saveState(); renderStats(); toast("Stats reset");
});

/* ===================== BOOT ===================== */
if (DEV_VALIDATE) { try { validateBank(); } catch (e) { console.error("[Rarity Dive] validator crashed", e); } }
renderLegend($("#legend")); renderLegend($("#legend2"));
buildWaves(); buildGaugeTicks(); initSnow();
goHome();
setInterval(updateCountdowns, 1000);
</script>
</body>
</html>
