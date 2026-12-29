/* B612 單字星球 — 地球：主畫面、故事播放、皮箱、走過的路、回頭看 B612。
   The pictures and the lines live in js/earth.js (EARTH); how far he has come is worked out in js/app.js
   (onEarth, earthAt, earthMark, pendingEarth). This file puts them on the screen. */
const EARTH_NAMES = ["沙漠的夜裡", "高山", "玫瑰園", "麥田", "火車站", "沙漠"];
let earthEve = false;      // the day's three things were finished just now: sunset first, then the stars
let earthNight = false, earthTurn = 0, earthX = null;
const earthPx = () => [30, 60, 90][(S.today.done[0] ? 1 : 0) + (S.today.done[1] ? 1 : 0)];

/* ---------- 走到哪裡 ---------- */
// The fox says goodbye when the prince moves on, so the wheat is his from the train station on.
function earthGift(i) { return i === 6 ? wellDone() : i === 3 ? earthAt() >= 4 : onEarth() && earthAt() >= i }
function earthGiftCount() { return EARTH.GIFTS.filter((_, i) => earthGift(i)).length }
function earthLeg() {   // the way to the next stop: how far along (0–1), what is left, and its name
  const at = earthAt();
  if (at === 5) {
    if (wellDone()) return { frac: .5, text: "沙漠沒有盡頭，慢慢走", next: "" };
    const left = wellLeft(), E = examDay(), all = E && E >= earthLog("desert").d ? Math.max(1, E - earthLog("desert").d) : WELL_DAYS;
    return { frac: 1 - Math.min(1, left / all), text: left ? `再走 ${left} 天` : "前面有一口井", next: "井" };
  }
  const a = earthMark(at), b = earthMark(at + 1), n = seenCount();
  return { frac: b > a ? Math.max(0, Math.min(1, (n - a) / (b - a))) : 1, text: n < b ? `再背 ${b - n} 個字就到` : "快到了，明天再走一段", next: EARTH_NAMES[at + 1] };
}
function earthLine(night) {
  const at = earthAt(), id = ESTOPS[at], E = examDay();
  if (E === today()) return "今天是考試的日子。去吧，你走過的每一步都算數。";
  if (ashToday()) return "昨天沒有來，風把腳印吹平了。走完第一段路，就會看清楚。";
  if (letterUnread()) return "候鳥飛過去的時候，好像掉下了一封信。";
  if (canWater()) return "今天的三件事都做完了，寫封信給玫瑰吧。";
  if (night) return "天黑了，你點亮的星星都在這裡。點一顆看是哪個字。";
  if (S.today.done.every(Boolean)) return `今天的路走完了，坐下來看一次${EARTH_NAMES[at]}的夕陽吧。`;
  const k = wellDone() ? 6 : at;
  return EARTH.dayLine(k, Math.max(0, today() - earthLog(ESTOPS[k]).d), today());
}

/* ---------- 主畫面 ---------- */
function campOpts() {
  const T = S.today, leg = earthLeg();
  return { thirsty: thirstyIds().length, empty: gardenEmpty(), faded: T.done[2] ? 0 : Math.min(dueWords().length, reviewLeft(2)), dust: ashToday(), near: .2 + .75 * leg.frac, starIds: starIds(), eve: T.done.every(Boolean) };
}
// the picture alone: the sunset on the result screen, or the stop as it is now on the cover (starry once the day is done)
function startCamp(cv, cover) {
  const c = cv.getContext("2d"), o = Object.assign(campOpts(), { x: earthPx(), eve: !cover, night: !!cover && S.today.done.every(Boolean) }); let last = 0;
  const loop = ts => { if (ts - last > 120) { last = ts; tick++; EARTH.camp(c, ESTOPS[earthAt()], tick, o) } anim = requestAnimationFrame(loop) };
  EARTH.camp(c, ESTOPS[earthAt()], tick, o); anim = requestAnimationFrame(loop);
}
function earthIcon(rows) { const c = document.createElement("canvas"); c.width = 24; c.height = 14; drawIcon(c, rows, 1); return c.toDataURL() }
function earthRow(key, t, s, tag, cls, rows, lock, cells = "") {
  return `<button class="btn vol" data-k="${key}" ${lock ? "disabled" : ""}><img src="${earthIcon(rows)}" class="pixi" alt=""><span><span class="t">${t}</span><br><span class="s">${esc(s)}</span>${cells}</span><span class="tag ${cls}">${tag}</span></button>`;
}
function renderEarth() {
  if (giftWait().length) { go("gift"); return }   // a souvenir is still in his hands
  const { T, due, st, nStars, thirsty, allDone, pull, vols } = homeData(), at = earthAt(), id = ESTOPS[at], name = EARTH_NAMES[at], leg = earthLeg(), pend = pendingLanding(), water = canWater(), can = canPlant();
  const eve = allDone && earthEve; if (allDone && !eve && renderEarth.day !== today() + id) { earthNight = true; renderEarth.day = today() + id }   // later the same evening: the stars are out
  if (!allDone && renderEarth.day) { renderEarth.day = null; earthNight = false }
  const night = earthNight && !eve, steps = EARTH.S2.steps, pale = steps.map(q => q.replace(/k/g, "z")), foot = steps.map(q => q.replace(/k/g, "F"));
  app.innerHTML = `
  <header class="top">
    <div class="logo">地球<small>${name} · ${esc(currentDeck())}</small></div>
    <div class="hdr-r"><button class="mbtn ${S.settings.music ? "" : "off"}" id="mbtn" aria-label="背景音樂" aria-pressed="${S.settings.music}">${noteSvg()}</button>
    ${daysLeft() != null ? `<div class="count">距離考試 ${examLabel()}<b>${daysLeft()} 天</b></div>` : `<div class="count">連續<b>${st} 天</b></div>`}</div>
  </header>
  <div class="stage">
    <canvas class="scene camp" id="camp" width="${W}" height="${H}" tabindex="0" role="img" aria-label="${name}：小王子${EARTH.TEXT[id].who && at !== 1 ? "和" + EARTH.TEXT[id].who : ""}，旁邊有花的推車和小皮箱。點他們會說話"></canvas>
    <p class="bubble say" id="bubble" hidden></p>
    <button class="homestar" id="homeStar" aria-label="抬頭看 B612"></button>
    <button class="skycount" id="lookUp">${night ? "✕ 回到" + name : `⭐ 已點亮 ${nStars} 顆 · 抬頭看`}</button>
    ${night || S.settings.earthTold ? "" : `<span class="hint" id="hint">點他們會說話</span>`}
  </div>
  <p class="line">${esc(earthLine(night))}</p>
  <button class="journey" id="journeyBtn" aria-label="打開地球上走過的路。整段旅程共 7 站，現在在第 ${at + 1} 站">
    <canvas id="route" width="128" height="33" class="route" aria-hidden="true"></canvas>
    <span class="lbl"><span>${wellDone() ? "井" : name}</span><span>${leg.text}</span><span>${leg.next}</span></span>
  </button>
  <div class="chips">
    <span class="chip"><i style="background:var(--rose)"></i>玫瑰連續<b>${st} 天</b></span>
    <span class="chip"><i style="background:var(--gold)"></i>點亮星星<b>${nStars}</b></span>
    <span class="chip"><i style="background:var(--leaf)"></i>${pull ? `今天要找<b>${pull}</b>${due > pull ? `<small>共 ${due} 個</small>` : ""}` : `變淡腳印<b>${due}</b>`}</span>
    <span class="chip"><i style="background:var(--ember)"></i>看過夕陽<b>${S.sunsets.length} 次</b></span>
    <span class="chip"><i style="background:#ff8fab"></i>玫瑰好感<b>${tamed() ? "已經馴養" : S.roseDays.length}</b></span>
    <button class="chip" id="caseChip"><i style="background:#9b72cf"></i>紀念物<b>${6 + earthGiftCount()} / 13</b></button>
  </div>
  ${pend ? `<button class="btn gold center" id="goNext">${pend === "e-well" ? "天快亮了，前面好像有一口井 ▸" : ROADSIDE.some(q => pend === "e-" + q.id) ? "路上好像有誰，過去看看 ▸" : "繼續往前走 ▸"}</button>` : ""}
  ${letterUnread() ? `<button class="btn gold center" id="readBtn"><img src="${earthIcon(EARTH.S2.letter)}" class="pixi" alt="">玫瑰寄信來了，打開看看 ▸</button>` : ""}
  ${water ? `<button class="btn gold center" id="letterBtn"><img src="${earthIcon(EARTH.S2.letter)}" class="pixi" alt="">寫信給玫瑰</button>` : ""}
  <div class="list">
    ${vols.map((v, i) => earthRow(i, v.t, v.s, T.done[i] ? (i === 2 ? "找回來了" : "走完了") : v.lock ? (i === 1 ? "先走第一段" : "先學新字") : v.tag || (i === 2 ? "變淡了" : "出發"), T.done[i] ? "clean" : v.lock ? "lock" : "smoke", i === 2 ? foot : EARTH.S2.post, v.lock || T.done[i], v.cells || "")).join("")}
    ${due > pull ? earthRow(3, "多找幾個腳印", "想多練再找，每次 15 個", "加碼", "clean", pale) : ""}
    ${earthRow("cart", "花的推車", gardenEmpty() ? "風還沒有把種子吹來" : thirsty ? `${thirsty} 株口渴了，去澆水吧` : can ? `種子袋還有 ${bagIds().length} 顆，今天可以種 ${can} 顆` : `${growingIds().length} 株在慢慢長大`, gardenEmpty() ? "等風來" : thirsty ? "口渴" : can ? "可播種" : "照顧好了", thirsty || can ? "smoke" : gardenEmpty() ? "lock" : "clean", gardenEmpty() ? EARTH.CART0 : EARTH.S2.cart)}
  </div>
  ${homeFoot()}`;
  const $ = q => document.getElementById(q), cv = $("camp"), c = cv.getContext("2d"), rc = $("route"), o = campOpts();
  $("journeyBtn").onclick = () => go("trip"); $("caseChip").onclick = () => go("suitcase"); $("homeStar").onclick = () => go("b612");
  $("lookUp").onclick = () => { earthEve = false; earthNight = !night; if (allDone) renderEarth.day = today() + id; renderEarth2() };
  $("mbtn").onclick = () => { S.settings.music = !S.settings.music; saveMusic(); unlockAudio(); musicSync(); toast(S.settings.music ? "背景音樂開啟" : "背景音樂關閉", 1400) };
  const rb = $("readBtn"); if (rb) rb.onclick = () => openLetter(S.letterSeen);
  const gn = $("goNext"); if (gn) gn.onclick = () => goLanding(pend);
  app.querySelectorAll("[data-k]").forEach(b => b.onclick = () => { if (b.dataset.k === "cart") go("garden"); else startSession(+b.dataset.k) });
  bindHomeFoot(); paintBankIcons();

  /* 只有點了才說話：點小王子，他先說、那一站的人物接著回；點人物，就只有人物說 */
  const bubble = $("bubble"), talk = EARTH.TEXT[wellDone() ? "well" : id];
  const show = (me, line) => {
    bubble.textContent = (me ? "" : talk.who + "：") + line; bubble.hidden = false; babble(line.length); if (me) hop = 6;
    const x = me ? earthX : EARTH.otherX(id, earthX, o.near), y = me ? 57 : id === "roses" ? 40 : id === "mount" ? 22 : 60, w = bubble.parentElement.clientWidth, bw = bubble.offsetWidth, l = Math.max(4, Math.min(w - bw - 4, x / W * w - bw / 2));
    bubble.style.left = l + "px"; bubble.style.bottom = (1 - y / H) * 100 + "%"; bubble.style.setProperty("--tail", Math.max(10, Math.min(bw - 14, x / W * w - l)) + "px");
    clearTimeout(show.t); show.t = setTimeout(() => bubble.hidden = true, 2400);
  };
  const say = me => {
    clearTimeout(say.t); const n = earthTurn++, line = me ? talk.p : talk.w; show(me, line[n % line.length]);
    if (me) say.t = setTimeout(() => { if (bubble.isConnected) show(false, talk.w[n % talk.w.length]) }, 2500);
    if (!S.settings.earthTold) { S.settings.earthTold = true; save(); const h = $("hint"); if (h) h.hidden = true }
  };
  const wordAt = (tid, text) => { const w = byId(tid); if (!w) return; toast(text(w), 3000); sayWord(w) };
  cv.onclick = e => {
    const b = cv.getBoundingClientRect(), x = (e.clientX - b.left) / b.width * W, y = (e.clientY - b.top) / b.height * H, near = (l, d) => l.map(q => [Math.hypot(q.x - x, q.y - y), q]).filter(q => q[0] < d).sort((p, q) => p[0] - q[0]);
    if (night || at === 0 || at === 4) {   // a star is a word: the big ones one by one, the Milky Way at random
      const h = near(EARTH.STARS, 5)[0]; if (h) { wordAt(h[1].id, w => `⭐ ${w.w}　${w.zh}`); return }
      const m = near(EARTH.MILKY, 6); if (m.length) { wordAt(m[Math.floor(Math.random() * m.length)][1].id, w => `🌌 銀河裡有 ${nStars - BRIGHT_STARS} 顆星，這顆是 ${w.w}　${w.zh}`); return }
    }
    if (y > 66 && x < earthX - 5 && x > earthX - 13) { go("suitcase"); return }
    if (y > 50 && x < earthX - 12 && x > earthX - 30) { go("garden"); return }
    if (y > 28) say(Math.abs(x - earthX) < 8 && y > 55);
  };
  cv.onkeydown = e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); say(true) } };

  let hop = 0, letterT = 0, last = 0; const eveT = performance.now();
  const lb = $("letterBtn");
  if (lb) lb.onclick = () => {
    if (letterT) return; lb.disabled = true; window.scrollTo({ top: 0, behavior: "smooth" }); letterT = performance.now(); babble(5);
  };
  const lettered = () => {
    letterT = 0; const over = tamed(), was = lettersGot(); if (!S.letterDays.includes(today())) S.letterDays.push(today());
    if (over) { save(); toast(`玫瑰短短地回了一句：「${SHORT_REPLY[S.letterDays.length % SHORT_REPLY.length]}」`, 4200); renderEarth2(); return }   // her seven letters are told; the number has stopped
    if (!S.roseDays.includes(today())) S.roseDays.push(today()); save();
    const n = S.roseDays.length, gift = n === 3 ? "玫瑰旁邊多了一面屏風！" : n === 7 ? "玫瑰開始說話了，抬頭看 B612 就能跟她聊天！" : n === 14 ? "玫瑰長出了四根刺！" : n === 21 ? "玫瑰願意原諒你一次沒來！" : lettersGot() > was ? "" : "信還在路上。";
    toast(`玫瑰好感 +1（共 ${n}）${gift ? "　" + gift : ""}`, 4200); if (letterUnread()) openLetter(S.letterSeen); else renderEarth2();
  };
  if (earthX == null) earthX = earthPx();
  const loop = ts => {
    if (ts - last > 120) {
      last = ts; tick++; const now = performance.now(), to = earthPx(), walking = earthX !== to; if (walking) earthX += Math.sign(to - earthX) * Math.min(1, Math.abs(to - earthX));
      if (hop > 0) hop--;
      EARTH.camp(c, id, tick, Object.assign(o, { x: earthX, walking, night, eve: allDone && !night && !walking, jump: hop, letter: letterT ? (now - letterT) / 4000 : null }));
      EARTH.route(rc, at, leg.frac, tick, true, wellDone());
      if (letterT && now - letterT > 4000) { lettered(); return }
      if (eve && now - eveT > 9000 && !letterT) { earthEve = false; earthNight = true; renderEarth.day = today() + id; renderEarth2(); return }
    }
    anim = requestAnimationFrame(loop);
  };
  loop(performance.now() + 1000);
}
const SHORT_REPLY = ["收到了。今天也辛苦了。", "我很好，你呢？", "今天的風很舒服。", "慢慢來，不用急。", "星星亮亮的，我看到了。"];
/* A letter from the rose (js/letter.js). The next unread one comes with the birds; from the suitcase it starts with
   the closed envelope. It counts as opened once it has been read to the end, so leaving halfway keeps the button on the main screen. */
let LTR = { n: 0, again: false }, stopLetter = null;
function openLetter(n, again = false) { LTR = { n, again }; go("letter") }
function renderLetter() {
  if (stopLetter) stopLetter(); const { n, again } = LTR;
  const stop = LETTER.play(app, n, { stop: ESTOPS[earthAt()], read: again, done: () => {
    stopLetter(); if (again) { go("suitcase"); return }
    if (S.letterSeen <= n) { S.letterSeen = n + 1; save() } go("home");
    toast(n === 6 ? "玫瑰已經馴養了。信都收在小皮箱裡" : "信收進小皮箱了，隨時可以再看", 3600);
  } });
  stopLetter = () => { stop(); stopLetter = null };
}
// draw the same screen again without jumping to the top (day ↔ night, after a letter)
function renderEarth2() { cancelAnimationFrame(anim); anim = null; const y = window.scrollY; renderEarth(); window.scrollTo(0, y) }

/* ---------- 故事播放 ----------
   A scene is a list of shots: a picture that moves on by itself (with narration floating up), or a line of dialogue
   that waits for a tap. first: he has just arrived, so the stop is recorded at the end. */
let SCN = null;
function sceneSteps(id, first) {
  const of = q => EARTH.SCENES.find(x => x.id === q).steps;
  if (id === "well") return of("well").concat(of("bye"));
  if ((first || earthAt() === 3) && id === "wheat") return of("wheat").slice(0, 3);                       // the first meeting; the taming is the days he spends here
  if (first && id === "train") return of("wheat").slice(3).concat(of("train"));      // the fox says goodbye, then he goes on
  return of(id);
}
function startScene(id, first) { SCN = { id, first, i: 0, steps: sceneSteps(id, first) }; go("scene") }
function endScene() {
  const { id, first } = SCN; SCN = null; sceneHush = false;
  if (!first) { go("trip"); return }
  if (ROADSIDE.some(r => r.id === id)) {   // only met on the way: he is still at the same stop
    if (!S.visited.includes("e-" + id)) S.visited.push("e-" + id); save(); go("home"); return;
  }
  if (!S.visited.includes("e-" + id)) {
    S.visited.push("e-" + id); S.earthLog = Object.assign({}, S.earthLog, { [id]: Object.assign({ d: today(), n: seenCount() }, id === "desert" ? { bank: wellBank() } : id === "land" ? { goal: bankGoal() } : {}) }); save();
    S.settings.giftWait = id === "wheat" ? [] : id === "train" ? ["wheat", "train"] : [id]; save();
  }
  earthX = null; earthNight = false; earthEve = false; earthTurn = 0; renderEarth.day = null; go("home");
}
function sceneText(o) {
  if (o.nums) return `你看過 ${S.sunsets.length} 次夕陽，\n認識了 ${ALL().filter(w => ws(w.id).seen).length} 個字，點亮了 ${stars()} 顆星。`;
  if (o.last && !(examDay() === today())) return "天亮了。想繼續走，沙漠一直都在。";
  return o.nar || o.t || "";
}
function ropeSound() {
  if (S.settings.sfx) whenAudio(ac => [0, .32, .7].forEach((d, i) => {
    const t = ac.currentTime + d, o = ac.createOscillator(), g = ac.createGain(); o.type = "triangle"; o.frequency.setValueAtTime(420 + i * 60, t); o.frequency.linearRampToValueAtTime(620 + i * 50, t + .22);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.04, t + .05); g.gain.exponentialRampToValueAtTime(.0001, t + .26); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + .28);
  }));
}
/* The well mirrors the constellation of the book that brought him to the desert (author, 12/25), even if another bank was
   chosen since. It is written down on arrival; before that: the current bank if finished, else the biggest finished one. */
function wellBank() {
  const kept = (S.earthLog && S.earthLog.desert || {}).bank; if (kept) return kept;
  if (bankProgress(bankId()).done) return bankId();
  const done = BANKS.filter(b => bankProgress(b.id).done).sort((a, b) => bankProgress(b.id).total - bankProgress(a.id).total)[0];
  return done ? done.id : bankId();
}
function renderScene() {
  if (!SCN) { go("home"); return }
  EARTH.setBank(wellBank());
  app.innerHTML = `
  <div class="stage tap" id="sst"><canvas class="scene" id="scv" width="${W}" height="${H}" role="img" aria-label="小王子的故事"></canvas><div class="nar" id="nar" aria-live="polite"></div><div id="ecs"></div></div>
  <button class="card dialog" id="talk" aria-live="polite"></button>
  <button class="linkbtn center" id="skip">跳過這段故事</button>`;
  const $ = q => document.getElementById(q), c = $("scv").getContext("2d"), me = SCN; let t0 = 0, wood = 0;
  const show = () => {
    const [, sec, o = {}] = me.steps[me.i], nar = $("nar"), txt = sceneText(o); t0 = performance.now(); clearTimeout(wood);
    nar.className = "nar"; nar.textContent = o.nar ? txt : ""; nar.style.top = (o.y || 40) + "%";
    if (o.nar) { void nar.offsetWidth; nar.style.setProperty("--d", (o.nd || (o.quick ? sec : Math.max(sec, 4.4))) + "s"); nar.className = "nar go" }
    $("ecs").innerHTML = o.echo ? [0, 1, 2].map(i => `<span class="ec" style="--o:${.95 - i * .3};left:${58 + i * 7}%;top:${12 + i * 13}%;font-size:${18 - i * 3}px;animation-delay:${.5 + i * .7}s">${esc(o.echo)}</span>`).join("") : "";
    $("talk").innerHTML = o.say ? `<span class="lab">${esc(o.say)}</span><span>${esc(txt)}</span><span class="note">點這裡繼續 ▸</span>` : o.tap ? `<span class="lab">${esc(o.tap)}</span><span class="note">點畫面或這裡</span>` : `<span class="note">點一下，看下一段 ▸</span>`;
    if (sceneHush !== !!o.hush) { sceneHush = !!o.hush; musicSync() }
    if (o.drawer) wood = setTimeout(() => EARTH.leather(false), 1300);
    if (o.creak) ropeSound(); else if (o.say) babble(txt.length);
  };
  const next = () => { if (SCN !== me) return; if (me.i < me.steps.length - 1) { me.i++; show() } else { clearTimeout(wood); endScene() } };
  $("sst").onclick = next; $("talk").onclick = next; $("skip").onclick = () => { clearTimeout(wood); endScene() };
  const loop = () => {
    const step = me.steps[me.i], o = step[2] || {}, s = (performance.now() - t0) / 1000; EARTH.draw(c, step, s, Math.floor(performance.now() / 120)); anim = requestAnimationFrame(loop);
    if (!o.say && !o.tap && s > Math.max(step[1], o.nar && !o.quick ? 4.4 : 0) + (o.quick ? 0 : .2)) next();
  };
  show(); loop();
}

/* ---------- 收到紀念物 ----------
   The author could not feel that a souvenir had been given (12/30): so it fills the screen and waits for a tap, then the
   suitcase opens, it drops into its own place and the lid closes. What is still waiting is saved, so closing the
   app halfway never skips it. Two at once (the wheat and the ticket) come one after the other into the open case. */
function giftWait() { return S.settings.giftWait || [] }
function giftRing(notes) {
  if (S.settings.sfx) whenAudio(ac => notes.forEach((f, i) => {
    const t = ac.currentTime + .02 + i * .13, o = ac.createOscillator(), g = ac.createGain(); o.type = "triangle"; o.frequency.value = f;
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.06, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + .6); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + .65);
  }));
}
const GIFT_SKY = Array.from({ length: 34 }, (_, i) => [(i * 37) % 120, (i * 53) % 100, i % 5]);
function renderGift() {
  const id = giftWait()[0], gi = EARTH.GIFTS.findIndex(q => q.id === id); if (gi < 0) { S.settings.giftWait = []; go("home"); return }
  const g = EARTH.GIFTS[gi], more = giftWait().length > 1, opened = renderGift.open; renderGift.open = false;
  app.innerHTML = `<canvas class="scene case" id="gcv" width="120" height="100" role="img" aria-label="${g.from}送給你：${g.name}"></canvas>
  <button class="btn gift-say" id="gsay"></button>`;
  const cv = document.getElementById("gcv"), c = cv.getContext("2d"), say = document.getElementById("gsay"), cl = v => Math.max(0, Math.min(1, v)), ez = v => (1 - Math.cos(Math.PI * cl(v))) / 2;
  const mid = (x, y, z) => spr(c, g.rows, Math.round(x - g.rows[0].length * z / 2), Math.round(y - g.rows.length * z / 2), z);
  const glow = (x, y, k, r) => { for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + (k >> 4) % 2 * .39, d = r + (k + i) % 6 / 3, z = i % 2 ? 1 : 2; c.fillStyle = (k + i * 3) % 9 < 5 ? "#fff6a8" : "#f2c14e"; c.fillRect(Math.round(x + Math.cos(a) * d), Math.round(y + Math.sin(a) * d), z, z) } };
  const [ax, ay] = EARTH.CASE_AT[gi], t0 = performance.now(), wait = giftWait().slice(1); let tap = 0, step = 0, last = 0;
  const OPEN = opened ? .2 : 1.8, LAND = OPEN + .9, SHUT = LAND + 1.2, END = more ? SHUT : SHUT + 1.5;   // seconds after the tap
  const done = () => { S.settings.giftWait = wait; save(); renderGift.open = more; go(more ? "gift" : "home") };
  cv.onclick = say.onclick = () => {
    if (tap) { if (step === 3 && !more) done(); return }
    if (performance.now() - t0 < 900) return; tap = performance.now(); if (!opened) EARTH.leather(true);
  };
  const frame = now => {
    const k = Math.floor(now / 120), s = (now - t0) / 1000, u = tap ? (now - tap) / 1000 : 0; c.imageSmoothingEnabled = false;
    if (!tap || u < .15) {
      c.fillStyle = "#1b2350"; c.fillRect(0, 0, 120, 100); GIFT_SKY.forEach(([x, y, q]) => { c.fillStyle = (k + q * 4) % 20 < 14 ? "#6d6a9c" : "#fff6a8"; c.fillRect(x, y, 1, 1) });
      const w = Math.round(38 * ez(s / .8)); c.fillStyle = "#2a3468"; for (let q = -w; q <= w; q++) { const h = Math.round(Math.sqrt(w * w - q * q)); c.fillRect(60 + q, 48 - h, 1, h * 2) }
      if (s > .5) { mid(60, 48 + Math.round(Math.sin(k / 5) * 1.4), s < .7 ? 2 : s < .85 ? 4 : 5); glow(60, 48, k, 40) }
      if (s > .6 && !step) { step = 1; giftRing([523, 659, 784, 1046]); say.innerHTML = `<span class="lab">${g.from}${id === "well" ? "留給你的" : "送給你"}</span><b>${g.name}</b><span class="note">點一下，放進小皮箱 ▸</span>` }
      return;
    }
    EARTH.suitcase(c, k, EARTH.GIFTS.map((_, i) => i === gi ? u >= LAND : earthGift(i) && !wait.includes(EARTH.GIFTS[i].id)), -1, u >= SHUT && !more ? 1 - ez((u - SHUT) / 1.3) : opened ? 1 : ez((u - .3) / 1.4));
    if (u < LAND) { const f = ez((u - OPEN) / .9); mid(60 + (ax - 60) * f, 15 + (ay + 1 - g.rows.length / 2 - 15) * f, f < .35 ? 3 : f < .7 ? 2 : 1) }
    else if (u < SHUT) glow(ax, ay - 4, k, 9);
    if (u >= LAND && step < 2) { step = 2; giftRing([392, 523]); say.innerHTML = `<b>${g.name}放進去了</b><span class="note">小皮箱 ${EARTH.GIFTS.filter((q, i) => earthGift(i) && !wait.includes(q.id)).length} / 7 件</span>` }
    if (u >= SHUT && step < 3) { step = 3; if (!more) EARTH.leather(false) }
  };
  const loop = ts => {
    if (tap && performance.now() - tap > END * 1000) { done(); return }
    if (ts - last > 40) { last = ts; frame(performance.now()) } anim = requestAnimationFrame(loop);
  };
  frame(t0); anim = requestAnimationFrame(loop);
}

/* ---------- 走過的路 ---------- */
function renderTrip() {
  const at = earthAt();
  app.innerHTML = `
  <div class="qtop" style="grid-template-columns:auto 1fr"><button class="btn small" id="back" aria-label="回到主畫面">✕</button><h2 style="font-size:18px">地球上走過的路</h2></div>
  <p class="note">走過的站，隨時可以再看一次那裡的故事。</p>
  <div class="list">${ESTOPS.map((id, i) => {
    const been = i === 6 ? wellDone() : i <= at, here = i === at && !(i === 5 && wellDone()), left = i < 6 ? earthMark(i) - seenCount() : 0;
    return earthRow(i, EARTH_NAMES[i] || "井", been ? "遇見：" + EARTH.TEXT[id].who : i === 6 ? "藏在沙漠的某個地方" : left > 0 ? `再背 ${left} 個字` : "就在前面", been ? (here ? "現在在這裡" : "再看一次") : "還沒走到", been ? (here ? "smoke" : "clean") : "lock", been && earthGift(i) ? EARTH.GIFTS[i].rows : been ? SPR.fox : SOUV.mystery, !been)
      + ROADSIDE.filter(r => r.leg === i && S.visited.includes("e-" + r.id)).map(r => earthRow(r.id, r.name, "路上遇見的", "再看一次", "clean", EARTH.S2[r.id === "petal" ? "petal" : "seller"], false)).join("");
  }).join("")}</div>`;
  document.getElementById("back").onclick = () => go("home");
  app.querySelectorAll("[data-k]").forEach(b => b.onclick = () => startScene(ESTOPS[+b.dataset.k] || b.dataset.k, false));
}

/* ---------- 小王子的皮箱 ---------- */
function giftStat(id) {
  if (id === "land") return `走在地球上的第 ${today() - earthLog("land").d + 1} 天`;
  if (id === "mount") { const w = ALL().filter(x => ws(x.id).wr > 0).sort((a, b) => ws(b.id).wr - ws(a.id).wr)[0]; return w ? `最常答錯的字：${w.w}（${ws(w.id).wr} 次）` : "還沒有常答錯的字" }
  if (id === "roses") return tamed() ? "玫瑰已經馴養" : `玫瑰好感 ${S.roseDays.length}`;
  if (id === "wheat") return `馴養了 ${ALL().filter(w => ws(w.id).seen).length} 個字`;
  if (id === "train") return `看過 ${S.sunsets.length} 次夕陽`;
  if (id === "desert") return `變淡的腳印：${dueWords().length} 個`;
  return `點亮了 ${stars()} 顆星星`;
}
function renderSuitcase() {
  const have = EARTH.GIFTS.map((_, i) => earthGift(i));
  app.innerHTML = `
  <div class="qtop" style="grid-template-columns:auto 1fr"><button class="btn small" id="back" aria-label="回到主畫面">✕</button><h2 style="font-size:18px">小王子的皮箱 <span class="note">${have.filter(Boolean).length} / 7 件</span></h2></div>
  <canvas class="scene case" id="cse" width="120" height="100" role="img" aria-label="打開的皮箱，放著 ${have.filter(Boolean).length} 件地球的紀念物"></canvas>
  <div class="card memo" id="memo"><p class="note">點一件紀念物，看小王子想起了什麼。點皮箱的蓋子就會關上。</p></div>
  <div class="card"><span class="lab">玫瑰的信 ${S.letterSeen} / 7</span><div class="mail">${LETTER_AT.map((_, i) => `<button data-l="${i}" ${i < S.letterSeen ? "" : "disabled"} aria-label="第 ${i + 1} 封信${i < S.letterSeen ? "" : "，還沒收到"}"><img src="${earthIcon(EARTH.S2.letter)}" class="pixi" alt=""><span>${i + 1}</span></button>`).join("")}</div>
    <p class="note">${letterUnread() ? "有一封新的信，還在主畫面等你打開。" : tamed() ? "點一封，再看一次。" : `${S.letterSeen ? "點一封，再看一次。" : ""}再寫 ${LETTER_AT[lettersGot()] - S.letterDays.length} 封信給她，就會收到下一封。`}</p></div>`;
  app.querySelectorAll("[data-l]").forEach(b => b.onclick = () => openLetter(+b.dataset.l, true));
  const cv = document.getElementById("cse"), c = cv.getContext("2d"), memo = document.getElementById("memo"), ease = q => -(Math.cos(Math.PI * Math.max(0, Math.min(1, q))) - 1) / 2;
  let to = 0, t0 = -1e6, sel = -1, bye = 0, last = 0;
  const lid = () => { const t = (performance.now() - t0) / 1000; return to ? ease((t - .25) / 1.4) : 1 - ease(t / 1.4) };
  const move = v => { to = v; t0 = performance.now(); EARTH.leather(v > 0) }, leave = () => { clearTimeout(bye); go("home") };
  setTimeout(() => { if (cv.isConnected && !bye && !to) move(1) }, 600);
  const loop = ts => { if (ts - last > (performance.now() - t0 < 1900 ? 30 : 110)) { last = ts; EARTH.suitcase(c, Math.floor(performance.now() / 120), have, sel, lid()) } anim = requestAnimationFrame(loop) };
  EARTH.suitcase(c, 0, have, sel, 0); anim = requestAnimationFrame(loop);
  // same manners as the cabinet: ✕ closes it first, a second ✕ leaves at once
  document.getElementById("back").onclick = () => {
    if (bye || (!to && lid() < .02)) { leave(); return }
    if (to) { sel = -1; move(0) } bye = setTimeout(() => { if (cv.isConnected) leave() }, Math.max(0, 1850 - (performance.now() - t0)));
  };
  cv.onclick = e => {
    if (bye) return; const p = lid(), tip = `<p class="note">點一件紀念物，看小王子想起了什麼。</p>`;
    if (!to) { if (p < .02) { move(1); memo.innerHTML = tip } return } if (p < .98) return;
    const b = cv.getBoundingClientRect(), x = (e.clientX - b.left) / b.width * 120, y = (e.clientY - b.top) / b.height * 100; let q = -1, d = 12;
    EARTH.CASE_AT.forEach(([a, g], n) => { const h = Math.hypot(a - x, g - 6 - y); if (h < d) { d = h; q = n } });
    if (q < 0 || y < 39) { sel = -1; move(0); memo.innerHTML = `<p class="note">皮箱關上了。再點一下就會打開。</p>`; return }
    const g = EARTH.GIFTS[q];
    if (!have[q]) { sel = -1; memo.innerHTML = `<span class="lab">${EARTH_NAMES[q] || "井"}</span><p>${q === 3 && earthAt() === 3 ? "狐狸還在跟你慢慢變熟。道別的時候，就會得到。" : "還沒走到這一站，走到那裡就會得到。"}</p>`; return }
    sel = q; memo.innerHTML = `<span class="lab">${g.name} · ${g.from}給的</span><p>${esc(g.line)}</p><p class="stat-line">${esc(giftStat(g.id))}</p>`;
  };
}

/* ---------- 抬頭看 B612 ----------
   The same planet as before, only for looking: swipe to walk, talk to the rose, open the cabinet, look at the garden,
   see the six planets again. No word work here (author, 12/25). */
function renderLook() {
  if (!onEarth()) { go("home"); return }
  lookHome = true; const n = S.roseDays.length, can = roseTalks();
  app.innerHTML = `
  <header class="top"><div class="logo">B612<small>小王子想起他的星球</small></div></header>
  <div class="stage"><canvas class="scene" id="scene" width="${W}" height="${H}" tabindex="0" role="img" aria-label="B612 星球：小王子和玫瑰。左右滑動可以繞著星球走，點玫瑰她會說話"></canvas>
    <p class="bubble" id="bubble" hidden></p><span class="hint">← 左右滑動繞星球 →</span></div>
  <p class="line">${can ? "這裡沒有單字任務。點玫瑰，她就會跟你說話。" : "這裡沒有單字任務，只是回來看看。"}</p>
  <div class="list">
    ${earthRow("rose", "跟玫瑰說話", can ? "點這裡，或直接點星球上的玫瑰" : `再寫 ${7 - n} 封信，她就會開口說話`, can ? "聊天" : "還在害羞", can ? "clean" : "lock", SPR.rose, !can)}
    ${earthRow("cabinet", "紀念品櫃子", "6 顆星球送的紀念物", "打開", "clean", SPR.cabinet)}
    ${earthRow("garden", "花園", "看看花長得怎麼樣", "看看", "clean", SPR.sign)}
    ${earthRow("planets", "再去看看星球", "國王、點燈人⋯⋯拜訪過的 6 顆星球", "再看一次", "clean", SPR.birdUp)}
  </div>
  <button class="btn gold center" id="back">回到${EARTH_NAMES[earthAt()]}</button>`;
  const cv = document.getElementById("scene"), bubble = document.getElementById("bubble"); walker.phi = 0; walker.vel = 0;
  startAnim(cv, skyStage() === 3 ? 3 : 0); bindWalk(cv, bubble);
  document.getElementById("back").onclick = () => go("home");
  app.querySelectorAll("[data-k]").forEach(b => b.onclick = () => { if (b.dataset.k === "rose") { window.scrollTo({ top: 0, behavior: "smooth" }); princeTalk(bubble, "rose") } else go(b.dataset.k) });
}
Object.assign(VIEWS, { scene: renderScene, trip: renderTrip, suitcase: renderSuitcase, gift: renderGift, letter: renderLetter, b612: renderLook });
render();   // everything is loaded: show the cover
