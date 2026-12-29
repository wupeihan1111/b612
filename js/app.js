/* B612 單字星球 — game logic. Progress lives in this browser's localStorage, with a backup code in Settings. */
"use strict";
const APP_VERSION = "2026-12-29 · 不迷路版";   // keep in sync with version.json   // shown in Settings so you can tell which version the phone is running

/* ---------- 題庫 ---------- */
// Book units first (your handwritten Day 1–2), then the extra topic units, then the movie bonus unit.
const DECKS = (() => {
  // Book Day 1–2, then the two topic units already studied, then the book from Day 3 on, then the remaining
  // topic units and the movie bonus. A word that appears twice is taught once, where it first comes.
  const base = window.B612_DECKS || [], more = window.B612_DECKS_MORE || [], book = window.B612_BOOK || [];
  const early = ["d3", "d4"];
  return [...base.filter(d => d.id !== "d0"), ...more.filter(d => early.includes(d.id)), ...book,
    ...more.filter(d => !early.includes(d.id)), ...base.filter(d => d.id === "d0")];
})();
const seenWords = new Set();
// A word with a second meaning (a[7]) stays one word: pos and zh join both, and senses keeps each with its own example.
const BOOK_WORDS = DECKS.flatMap(d => d.words.map((a, i) => {
  const senses = a[7] ? [a.slice(1, 5), ...a[7]].map(([pos, zh, ex, exZh]) => ({ pos, zh, ex, exZh })) : null;
  return {
    id: d.id + "-" + (i + 1), deck: d.id, w: a[0], pos: senses ? [...new Set(senses.flatMap(s => s.pos.split("/")))].join("/") : a[1],
    zh: senses ? senses.map(s => s.zh).join("／") : a[2], ex: a[3], exZh: a[4], tip: a[5], hook: a[6], senses
  };
})).filter(w => { const k = w.w.toLowerCase(); if (seenWords.has(k)) return false; seenWords.add(k); return true });   // a word in two units is taught once

// Each person sets their own exam date (or none) on first use; it lives in S.profile and syncs with the account.
const DEFAULT_EXAM = dayNum(new Date(2027, 0, 9));
function examDay() { return S.profile && S.profile.exam ? S.profile.exam : null }
function perDay() { return (S.profile && S.profile.perDay) || S.settings.perDay || 40 }
const INTERVALS = [1, 1, 3, 7, 14, 30];
const STAR_STAGE = 4;
/* The journey: every 150 new words the prince lands on the next planet, meets its resident and brings a souvenir home.
   A fixed distance per leg means adding more words never pushes him backwards. */
const LEG = 150;
const STOPS = [
  { id: "b612", name: "B612", who: "你的家", col: "#c49a68" },
  { id: "king", name: "國王的星球", who: "國王", col: "#7f95cf", gift: "crown", giftName: "國王的小王冠",
    lines: ["啊！一個臣民！過來讓我看看你。", "我命令你：明天也要回來背單字。", "這是個合理的命令，因為你做得到。"] },
  { id: "vain", name: "愛慕虛榮的人", who: "愛慕虛榮的人", col: "#e0556e", gift: "hat", giftName: "會打招呼的帽子",
    lines: ["你是來崇拜我的嗎？快拍拍手！", "⋯⋯什麼？你已經認識 300 個單字了？", "好吧，這次換我替你拍手。"] },
  { id: "drunk", name: "酒鬼的星球", who: "酒鬼", col: "#6d8bd6", gift: "hourglass", giftName: "不會忘記的沙漏",
    lines: ["我在這裡，是為了忘記一些事。", "你不一樣，你每天複習，是為了不要忘記。", "這個沙漏給你，提醒你時間會幫你記住。"] },
  { id: "biz", name: "商人的星球", who: "商人", col: "#e8c35a", gift: "starjar", giftName: "裝星星的瓶子",
    lines: ["別吵，我在數我擁有的星星。", "你說你也有星星？是你自己點亮的？", "那些星星比我的更值錢。拿這個瓶子去裝吧。"] },
  { id: "lamp", name: "點燈人的星球", who: "點燈人", col: "#ff8a3d", gift: "lamp", giftName: "一盞小路燈",
    lines: ["早安！晚安！我每天準時點燈、熄燈。", "你也每天準時回來清火山，對吧？", "我們是同一種人。這盞燈送你。"] },
  { id: "geo", name: "地理學家的星球", who: "地理學家", col: "#6cbf7a", gift: "globe", giftName: "地理學家的地球儀",
    lines: ["我只記錄永遠不會改變的東西。", "你腦袋裡的那些單字，已經不會跑掉了。", "下一站，去地球吧。那裡有人在等你。"] },
  { id: "earth", name: "地球", who: "狐狸", col: "#4aa3df", gift: "wheat", giftName: "一片麥田",
    lines: ["你好。我是狐狸。我還不能跟你玩，因為我還沒有被馴養。", "馴養，就是「建立關係」。你每天都回來背單字，你已經馴養了好多個字。",
      "麥田本來對我沒有意義，但它的金黃色會讓我想起你的頭髮。", "只有用心才看得清楚。走吧，我陪你回 B612，繼續加油。"] },
];
function legsDone() { return Math.min(STOPS.length - 1, Math.floor(seenCount() / LEG)) }
function nextStop() { const i = legsDone() + 1; return i < STOPS.length ? { stop: STOPS[i], left: i * LEG - seenCount() } : null }
/* Earth (author, 12/25): from the 1050th word the prince walks on Earth, and the main screen is the stop he is at.
   Stops are kept in S.visited as "e-land" … "e-well" (so two devices simply combine them), and S.earthLog remembers the
   day and the word count of each arrival. The way from landing to the last new word of the chosen bank is split into
   five equal legs, so the last word lands on the desert whatever the size of the book. */
const ESTOPS = ["land", "mount", "roses", "wheat", "train", "desert", "well"];
function onEarth() { return S.visited.includes("e-land") }
function wellDone() { return S.visited.includes("e-well") }
function earthAt() { let at = 0; ESTOPS.slice(0, 6).forEach((id, i) => { if (S.visited.includes("e-" + id)) at = i }); return at }   // after the well he stays in the desert
function planetsSeen() { return STOPS.slice(1, 7).filter(st => S.visited.includes(st.id)).length }
// Where the desert is: at the last new word of the chosen bank, as it was on the day he landed (S.earthLog.land.goal).
// Another bank chosen later can bring the desert nearer, never move it farther away; its other words are learned in the desert.
function bankGoal() { const p = bankProgress(bankId()); return seenCount() + p.total - p.seen }
function earthGoal() { const kept = (S.earthLog && S.earthLog.land || {}).goal; return kept ? Math.min(kept, bankGoal()) : bankGoal() }
function keepGoal() { const l = onEarth() && S.earthLog && S.earthLog.land; if (l && !l.goal) { S.earthLog.land = Object.assign({}, l, { goal: bankGoal() }); save() } }   // landed before this was written down
function earthMark(i) { const a = LEG * 7; return a + Math.round(Math.max(0, earthGoal() - a) * i / 5) }
function earthLog(id) { return (S.earthLog || {})[id] || { d: today(), n: seenCount() } }
// The well: on the day of the exam. Without an exam (or when it was over before he reached the desert): after seven sunsets there.
const WELL_DAYS = 7;
function wellLeft() { const d = earthLog("desert").d, E = examDay(); return E && E >= d ? Math.max(0, E - today()) : Math.max(0, WELL_DAYS - S.sunsets.filter(x => x >= d).length) }
// Short meetings on the road, halfway between two stops: the flower with three petals before the mountain, the pill
// seller before the desert, as in the book. With no new words left he could move on without having met them, so whoever
// is ready for the next stop meets them first. Whoever is already past that point meets them the next time he moves on.
const ROADSIDE = [{ id: "petal", leg: 0, name: "三片花瓣的花" }, { id: "pills", leg: 4, name: "賣止渴藥的人" }];
function pendingRoadside() {
  const at = earthAt(), n = seenCount(), go = nextReady();
  const m = ROADSIDE.find(r => !S.visited.includes("e-" + r.id) && (at > r.leg || (at === r.leg && (go || n >= (earthMark(r.leg) + earthMark(r.leg + 1)) / 2 && n > earthLog(ESTOPS[at]).n))));
  return m ? "e-" + m.id : null;
}
// one stop at a time: some new word must have been learned since the last arrival, or a day must have passed
function nextReady() { const at = earthAt(), last = earthLog(ESTOPS[at]), n = seenCount(); return at < 5 && n >= earthMark(at + 1) && (n > last.n || today() > last.d) }
function pendingEarth() {
  if (!onEarth()) return null;
  const at = earthAt(), road = pendingRoadside(); if (road) return road;
  if (at === 5) return !wellDone() && !wellLeft() ? "e-well" : null;
  return nextReady() ? "e-" + ESTOPS[at + 1] : null;
}
function pendingLanding() {
  const legs = legsDone();
  for (let i = 1; i <= Math.min(6, legs); i++) if (!S.visited.includes(STOPS[i].id)) return STOPS[i].id;
  return onEarth() ? pendingEarth() : legs >= 7 ? "e-land" : null;
}
function goLanding(id) { if (id.startsWith("e-")) { startScene(id.slice(2), true); return } S.landing = id; save(); fly(id, "go") }
let lookHome = false;   // on Earth, looking up at B612: the cabinet and the garden opened from there lead back to it
function goBack() { go(onEarth() && lookHome ? "b612" : "home") }
function waterHourNow() { return new Date().getHours() === S.settings.waterHour }

/* Quotes from the book, translated by me from the French original (public domain); Chinese editions are not copied.
   Each stop's quotes join the daily rotation only after the prince has been there, so the desert waits for Earth. */
const QUOTES = {
  b612: ["有一天，我看了四十四次夕陽。", "人在很難過的時候，會特別喜歡看夕陽。", "我的星球好小，只要把椅子挪幾步，就能再看一次夕陽。",
    "這是紀律的問題：早上打理好自己，就要仔細打理自己的星球。", "猴麵包樹在長大以前，一開始也是小小的。", "火山清得乾淨，就會慢慢地、溫和地燃燒，不會爆發。",
    "我每個星期都會清火山，連熄掉的那座也清。誰知道會發生什麼事呢。", "玫瑰說：「我才不怕老虎，但我怕風。你沒有屏風嗎？」", "玫瑰說：「晚上請把我放在玻璃罩底下。」"],
  king: ["審判自己比審判別人難多了。能好好審判自己的人，才是真正有智慧的人。", "一個人能做到什麼，就要求他做什麼。權威首先要建立在合理之上。", "國王說：等條件合適的時候，我會命令太陽落下。"],
  vain: ["愛慕虛榮的人，只聽得見讚美。", "對愛慕虛榮的人來說，其他人都是崇拜他的人。", "大人真的很奇怪。"],
  drunk: ["「你為什麼喝酒？」「為了忘記。」「忘記什麼？」「忘記我很羞愧。」「羞愧什麼？」「羞愧我喝酒。」", "大人真的非常、非常奇怪。"],
  biz: ["商人說：「我是個正經人，我不閒聊。」", "我有一朵花，我每天幫她澆水，這對她是有用的。可是你擁有星星，對星星有什麼用呢？"],
  lamp: ["點燈人說：「命令就是命令。早安。」", "他是唯一一個我不覺得可笑的人，因為他在乎的是自己以外的事。", "在點燈人的星球上，一天可以看到一千四百四十次夕陽！"],
  geo: ["地理學家說：「我們只記錄永遠不會改變的東西。」", "花是「短暫的」⋯⋯我的花是短暫的，而我把她一個人留在家裡了！", "去地球看看吧，它的名聲很好。"],
  earth: ["沙漠之所以美麗，是因為某個地方藏著一口井。", "只有用心才看得清楚，真正重要的東西，眼睛是看不見的。", "你為你的玫瑰花費的時間，讓你的玫瑰變得那麼重要。",
    "你永遠要對你馴養過的東西負責。", "如果你每天下午四點來，我從三點就會開始覺得幸福。", "星星很美，因為某個地方有一朵看不見的花。", "請你⋯⋯幫我畫一隻羊。"],
};
const PRINCE_TALK = {
  b612: ["你好呀！", "今天也要清火山喔", "我的玫瑰在等我", "Bonjour!", "往右邊走走看？", "猴麵包樹要趁小拔掉", "你看，星星又多一顆了嗎？", "今天想看夕陽"],
  king: ["國王說要等條件合適，才命令太陽下山"], vain: ["大人真奇怪"], drunk: ["複習就是為了不要忘記"],
  biz: ["星星是拿來看的，不是拿來數的"], lamp: ["點燈人好準時"], geo: ["我的花是短暫的⋯⋯好想她"],
  earth: ["狐狸說要每天同一個時間來", "好想喝井裡的水", "用心看才看得見"],
};
function unlockedStops() { return ["b612", ...STOPS.filter(st => !["b612", "earth"].includes(st.id) && S.visited.includes(st.id)).map(st => st.id)] }
function dayQuote() {
  const pool = unlockedStops().flatMap(k => QUOTES[k] || []), d = today();
  let i = (d * 7919) % pool.length; if (pool.length > 1 && i === ((d - 1) * 7919) % pool.length) i = (i + 1) % pool.length;
  return pool[i];
}

function dayNum(d = new Date()) { return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5) }
function esc(s) { return String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])) }
function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1));[a[i], a[j]] = [a[j], a[i]] } return a }
function toast(msg, ms = 2600) { const t = document.getElementById("toast"); t.textContent = msg; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, ms) }

/* ---------- 進度存檔 ---------- */
const LS = "b612.v2";
function fresh() { return { v: 2, words: {}, today: null, sunsets: [], visited: [], earthLog: {}, foxDays: [], roseDays: [], letterDays: [], letterSeen: 0, shieldDay: null, landing: null, settings: { perDay: 40, rate: 0.9, voice: "", sfx: true, waterHour: 21, music: true, musicVol: 0.5, musicSrc: "mine", musicName: "" }, custom: [], seeds: [], installHidden: false, guest: false, profile: null, storySeen: false, updatedAt: 0 } }
var canonReady = false;   // CANON is filled further down; the first load() runs before it exists
/* A word's id can change when words are added to a bank: a seed in no bank is kept under "s-<word>" until a bank teaches
   it, and a word that also comes up in an earlier unit gets that unit's id (survey: d5-5 became b7-1). Its record then
   moves to the id the word has now, or the plant or star would vanish and the word be taught again. If there is a record
   under both ids, the newer one stays. */
function rehomeWords(st) {
  Object.keys(st.words || {}).forEach(id => {
    const to = id.startsWith("s-") ? CANON.get(id.slice(2)) : MOVED.get(id); if (!to || to === id) return;
    const old = st.words[id], now = st.words[to];
    if (!now || !now.seen || (old.seen && (old.t || 0) > (now.t || 0))) st.words[to] = old;
    delete st.words[id];
  });
  return st;
}
function migrate(st) {
  if (canonReady) rehomeWords(st);
  // Fox affinity from before the fox moved to Earth becomes rose affinity; the fox hour becomes the watering hour.
  if (st.foxDays && st.foxDays.length) { st.roseDays = [...new Set([...(st.roseDays || []), ...st.foxDays])].sort((a, b) => a - b); st.foxDays = [] }
  if (st.settings && st.settings.foxHour != null && st.settings.waterHour == null) st.settings.waterHour = st.settings.foxHour;
  if (st.landing === "earth") st.landing = null;   // Earth is no longer one landing: it starts with its own story
  // Progress from before accounts had profiles: keep the old exam date and pace, and only ask for a nickname.
  if (!st.profile && st.words && Object.keys(st.words).length) { st.profile = { nick: "", exam: DEFAULT_EXAM, perDay: (st.settings && st.settings.perDay) || 40, setup: false, t: 0 }; st.storySeen = true }
  return st;
}
function load() { try { const r = localStorage.getItem(LS); if (r) { const o = migrate(JSON.parse(r)); return Object.assign(fresh(), o, { settings: Object.assign(fresh().settings, o.settings) }) } } catch (e) { } return fresh() }
let S = load();
/* Music on/off, track and volume follow the account: they live in S.profile.music, which syncs like the nickname.
   A song picked from this phone's files stays on this phone, so another device falls back to 小王子. */
function saveMusic() { S.profile = Object.assign({ nick: "", exam: null, perDay: 40, setup: false }, S.profile || {}, { music: { on: !!S.settings.music, src: S.settings.musicSrc, vol: S.settings.musicVol }, t: Date.now() }); save() }
function applyAccountMusic() {
  const m = S.profile && S.profile.music; if (!m) return;
  S.settings.music = !!m.on; if (m.vol) S.settings.musicVol = m.vol;
  S.settings.musicSrc = m.src === "custom" && !S.settings.musicName ? "mine" : (m.src || "mine");
}
function save() { S.updatedAt = Date.now(); try { localStorage.setItem(LS, JSON.stringify(S)) } catch (e) { toast("存檔失敗：瀏覽器不允許儲存資料，請關閉無痕模式。") } sbSchedulePush() }
function exportCode() { return btoa(unescape(encodeURIComponent(JSON.stringify(S)))) }
function importCode(code) {
  const o = JSON.parse(decodeURIComponent(escape(atob(code.trim()))));
  if (!o || typeof o !== "object" || !o.words) throw new Error("bad");
  forceRestore(o); S.lastBackup = Date.now(); save();
}
/* Going back to an older copy on purpose. A normal sync merges and the newer answers would win, undoing the restore,
   so every word in the restored copy gets a fresh timestamp and the cloud copy is replaced rather than merged. */
function forceRestore(o) {
  const now = Date.now();
  Object.values(o.words || {}).forEach(x => { x.t = now });
  adoptState(o); byIdCache.clear();
  try { localStorage.setItem(LS, JSON.stringify(S)) } catch (e) { }
  if (SB.user) { clearTimeout(SB.timer); sbPush() }
}
// Sound settings belong to this device (its voices, its music file), so progress from elsewhere keeps them as they are here.
function adoptState(o) {
  const local = S.settings, keep = ["music", "musicVol", "musicSrc", "musicName", "voice", "rate", "sfx"];
  o = migrate(o);
  const settings = Object.assign(fresh().settings, o.settings);
  keep.forEach(k => settings[k] = local[k]);
  S = Object.assign(fresh(), o, { settings, installHidden: S.installHidden, lastBackup: S.lastBackup });
}

/* ---------- 雲端同步（Supabase） ----------
   One row per signed-in person in table "progress" (user_id, state jsonb, updated_at). Login is email + password, which
   works inside the home-screen app and needs no email at all (Supabase's "Confirm email" is turned off). The newer copy wins. */
const SB = { client: null, user: null, state: "off", last: 0, timer: null, busy: false };
function sbConfigured() { const c = window.B612_SUPABASE; return !!(c && c.url && c.anonKey && window.supabase) }
/* A phone on a weak signal, or back from the background, can leave a request waiting forever. Every request to the
   cloud gives up after NET_WAIT, so a sync always ends and can be tried again (author was stuck on the cover, 12/28). */
let NET_WAIT = 12000;
function fetchLimited(url, init = {}) {
  const c = new AbortController(), given = init.signal; setTimeout(() => c.abort(), NET_WAIT);   // also covers reading the answer
  if (given) { if (given.aborted) c.abort(); else given.addEventListener("abort", () => c.abort()) }
  return fetch(url, Object.assign({}, init, { signal: c.signal }));
}
const within = (job, ms) => Promise.race([job, new Promise((_, no) => setTimeout(() => no(new Error("timeout")), ms))]);
function sbInit() {
  if (!sbConfigured()) return;
  try {
    const c = window.B612_SUPABASE;
    SB.client = window.supabase.createClient(c.url, c.anonKey, { auth: { persistSession: true, autoRefreshToken: true, storageKey: "b612.auth" }, global: { fetch: fetchLimited } });
    SB.client.auth.onAuthStateChange((ev, session) => {
      const was = SB.user; SB.user = session ? session.user : null;
      if ((was && was.id) !== (SB.user && SB.user.id)) SB.admin = undefined;   // ask again who may make seed packs
      if (ev === "PASSWORD_RECOVERY") { go("reset"); return }
      if (SB.user && !was) sbPull();
      if (view === "settings") renderSettings();
    });
  } catch (e) { SB.client = null }
}
function sbSafeToSwap() { return !["learn", "quiz", "land", "scene", "setup", "reset"].includes(view) }
/* Merge two copies of the progress instead of letting one replace the other, so an empty or older device can never
   wipe out real progress. Per word: a seen word beats an unseen one, then the more recent answer wins. Lists such as
   sunsets and souvenirs are combined. This device keeps its own sound settings. */
function mergeStates(a, b) {
  const out = Object.assign(fresh(), a), words = {};
  const ids = new Set([...Object.keys(a.words || {}), ...Object.keys(b.words || {})]);
  ids.forEach(id => {
    const x = (a.words || {})[id], y = (b.words || {})[id];
    if (!x || !y) { words[id] = x || y; return }
    if (!!x.seen !== !!y.seen) { words[id] = x.seen ? x : y; return }
    const tx = x.t || 0, ty = y.t || 0;
    words[id] = tx !== ty ? (tx > ty ? x : y) : ((x.s || 0) * 100 + (x.wr || 0) >= (y.s || 0) * 100 + (y.wr || 0) ? x : y);
  });
  out.words = words;
  const uni = (p, q) => [...new Set([...(p || []), ...(q || [])])].sort((m, n) => (m > n ? 1 : m < n ? -1 : 0));
  out.sunsets = uni(a.sunsets, b.sunsets); out.foxDays = []; out.roseDays = uni(a.roseDays, b.roseDays); out.letterDays = uni(a.letterDays, b.letterDays); out.letterSeen = Math.max(a.letterSeen || 0, b.letterSeen || 0); out.shieldDay = a.shieldDay || b.shieldDay || null; out.visited = uni(a.visited, b.visited);
  out.earthLog = Object.assign({}, a.earthLog); Object.entries(b.earthLog || {}).forEach(([id, x]) => { const y = out.earthLog[id]; if (!y || x.d < y.d) out.earthLog[id] = x });   // the earlier arrival wins
  { const g = [a, b].map(q => (q.earthLog && q.earthLog.land || {}).goal).filter(Boolean); if (g.length && out.earthLog.land) out.earthLog.land = Object.assign({}, out.earthLog.land, { goal: Math.min(...g) }) }
  const cust = {}; [...(a.custom || []), ...(b.custom || [])].forEach(c => { cust[c.w.toLowerCase()] = cust[c.w.toLowerCase()] || c }); out.custom = Object.values(cust);
  out.seeds = mergeSeeds(a.seeds, b.seeds);
  const ta = a.today, tb = b.today;
  // Two copies may have planned the same day differently. Then keep one plan whole (the one further along; on a tie
  // the one with progress behind it), never one plan's words with the other's "cleared" marks.
  const aFresh = !Object.values(a.words || {}).some(x => x.seen);
  if (ta && tb && ta.day === tb.day && (ta.temp || tb.temp)) out.today = ta.temp ? tb : ta;
  else if (ta && tb && ta.day === tb.day) {
    const same = ta.v1.join() === tb.v1.join() && ta.v2.join() === tb.v2.join();
    const na = ta.done.filter(Boolean).length, nb = tb.done.filter(Boolean).length;
    const pick = nb > na || (nb === na && aFresh) ? tb : ta;
    out.today = same ? Object.assign({}, pick, { done: ta.done.map((d, i) => d || tb.done[i]), stars: Math.max(ta.stars || 0, tb.stars || 0) },
      ta.dq || tb.dq ? { dq: Math.max(ta.dq || 0, tb.dq || 0), rv: [0, 1, 2].map(i => Math.max((ta.rv || [])[i] || 0, (tb.rv || [])[i] || 0)) } : {}) : Object.assign({}, pick);
  } else out.today = (!ta || (tb && tb.day > ta.day)) ? tb : ta;
  out.settings = a.settings; out.landing = a.landing; out.installHidden = a.installHidden;
  const pa = a.profile, pb = b.profile;   // nickname, exam date and pace follow the account: the newer edit wins
  out.profile = !pa ? pb || null : !pb ? pa : ((pb.t || 0) > (pa.t || 0) || (pb.setup && !pa.setup) ? pb : pa);
  out.storySeen = !!(a.storySeen || b.storySeen);
  out.lastBackup = Math.max(a.lastBackup || 0, b.lastBackup || 0);
  out.updatedAt = Math.max(a.updatedAt || 0, b.updatedAt || 0);
  return out;
}
const syncKey = st => JSON.stringify([st.words, st.sunsets, st.roseDays, st.letterDays || [], st.letterSeen || 0, st.visited, st.earthLog || {}, st.custom, st.seeds || [], st.today, st.profile || null, !!st.storySeen]);
async function sbPull() {
  if (!SB.client || !SB.user || SB.busy || !sbSafeToSwap()) return;
  SB.busy = true; SB.state = "syncing";
  try {
    const { data, error } = await SB.client.from("progress").select("state").eq("user_id", SB.user.id).maybeSingle();
    if (error) throw error;
    const remote = data && data.state;
    const cloudKey = remote && syncKey(remote);   // as it is in the cloud: migrate() changes remote itself
    const merged = remote ? mergeStates(S, migrate(remote)) : S;
    const localChanged = syncKey(merged) !== syncKey(S), remoteChanged = !remote || syncKey(merged) !== cloudKey;
    if (localChanged && sbSafeToSwap()) {
      S = merged; byIdCache.clear(); applyAccountMusic(); setTimeout(musicSync, 0);
      try { localStorage.setItem(LS, JSON.stringify(S)) } catch (e) { }
      render(); toast("已合併雲端的進度", 1800);
    }
    SB.busy = false;
    if (remoteChanged) await sbPush(); else { SB.state = "ok"; SB.last = Date.now() }
    sbSnapshot(remote ? migrate(remote) : null);
  } catch (e) { SB.state = "error"; SB.busy = false }
  finally { SB.syncedOnce = true; if (S.today && S.today.temp && (view === "home" || view === "result")) render() }
}
/* 進度時光機: the first sync of each day keeps a copy of the progress as it was before today, in table "snapshots".
   Only the last 7 days are kept. If the table was never created, this quietly does nothing. */
const SNAP_DAYS = 7;
async function sbSnapshot(before) {
  const t = today();
  if (!SB.user || SB.snapDay === t || !before) return;
  SB.snapDay = t;
  try {
    const { error } = await SB.client.from("snapshots").upsert({ user_id: SB.user.id, day: t, state: before }, { onConflict: "user_id,day", ignoreDuplicates: true });
    if (error) throw error;
    await SB.client.from("snapshots").delete().eq("user_id", SB.user.id).lt("day", t - SNAP_DAYS + 1);
    SB.snapOk = true;
  } catch (e) { SB.snapOk = false }
}
async function sbSnapshots() {
  const { data, error } = await SB.client.from("snapshots").select("day,state,created_at").eq("user_id", SB.user.id).order("day", { ascending: false }).limit(SNAP_DAYS);
  if (error) throw error;
  return data || [];
}
async function sbPush() {
  if (!SB.client || !SB.user) return;
  try {
    const { error } = await SB.client.from("progress").upsert({ user_id: SB.user.id, state: S, updated_at: new Date().toISOString() });
    if (error) throw error;
    SB.state = "ok"; SB.last = Date.now();
  } catch (e) { SB.state = "error" }
  if (view === "settings") { const el = document.getElementById("sbStat"); if (el) el.textContent = sbStatusText() }
}
function sbSchedulePush() { if (!SB.user) return; clearTimeout(SB.timer); SB.timer = setTimeout(sbPull, 1500) }   // pull-merge-push, never a blind overwrite
function sbStatusText() {
  if (SB.state === "syncing") return "同步中⋯";
  if (SB.state === "error") return "這次同步失敗（可能沒有網路），有網路時會再試。";
  if (SB.last) return "已同步 · " + new Date(SB.last).toLocaleTimeString("zh-TW", { hour: "2-digit", minute: "2-digit" });
  return "等待同步";
}
document.addEventListener("visibilitychange", () => { if (!document.hidden) sbPull(); else if (SB.user) { clearTimeout(SB.timer); sbPull() } });
window.addEventListener("online", () => sbPull());

/* ---------- 單字與記憶狀態 ---------- */
function ALL() { return BOOK_WORDS.concat(S.custom || [], seedAll().filter(w => w.deck === "seed")) }
const byIdCache = new Map();
function byId(id) { if (!byIdCache.has(id)) byIdCache.set(id, ALL().find(w => w.id === id)); return byIdCache.get(id) }
function ws(id) { return S.words[id] || { s: 0, due: 0, wr: 0, seen: false } }
function setWs(id, o) { S.words[id] = Object.assign(ws(id), o) }
function today() { return dayNum() }
function dueWords() { const t = today(); return ALL().filter(w => { const x = S.words[w.id]; return x && x.seen && !x.g && x.due <= t }) }   // garden words are watered in the garden
// Words learned in the garden (x.g) belong to the garden: they bloom into flowers instead of stars, do not move the
// journey, and are reviewed by watering, never in the volcanoes.
function seenCount() { return ALL().filter(w => ws(w.id).seen && !ws(w.id).g).length }
function stars() { return ALL().filter(w => !ws(w.id).g && ws(w.id).s >= STAR_STAGE).length }
function status(id) { const x = ws(id); if (!x.seen) return ["new", "還沒遇見"]; if (x.due <= today()) return x.g ? ["baobab", "口渴"] : ["baobab", onEarth() ? "變淡的腳印" : "猴麵包樹"]; if (x.wr >= 3 && x.s < STAR_STAGE) return ["stubborn", "頑固單字"]; if (x.s >= STAR_STAGE) return x.g ? ["star", "開花了"] : ["star", "已點亮"]; return ["taming", "馴養中"] }

/* ---------- 種子與花園 ----------
   Seeds (words the author copied by hand) live in the account (S.seeds), added by pasting a seed code in Settings; the
   public site never carries anyone's seeds. The whole site is one word list: a seed spelled like a bank word IS that
   word, and a word belongs to whichever side teaches it first. A word already learned in the volcanoes never becomes a
   seed; a seed planted first is skipped by the bank. Only seeds that are in no bank get their own id "s-<word>".
   The garden has 30 plots and takes at most 10 new seeds a day. A due plant is thirsty; watering is reviewing it.
   At level 4 it blooms, stays a day, then the prince draws it into the field guide and its plot is free again. */
const SEED_TAG = "B612SEED1:", PLOTS = 30, PLANT_PER_DAY = 10, STAGES = ["小土堆", "冒芽", "長葉", "花苞", "開花", "盛開"];
function isSeedOnly(id) { return typeof id === "string" && id.startsWith("s-") }
const BOOK_BY_ID = new Map(BOOK_WORDS.map(w => [w.id, w]));
let seedMemo = { src: null, n: -1, custom: -1, list: [] };
function seedAll() {
  const src = S.seeds || [], nc = (S.custom || []).length;
  if (seedMemo.src === src && seedMemo.n === src.length && seedMemo.custom === nc) return seedMemo.list;
  const list = src.map(sd => {
    const k = sd.w.toLowerCase(), c = CANON.get(k);
    if (c) return BOOK_BY_ID.get(c);
    const own = (S.custom || []).find(x => x.w.toLowerCase() === k);
    return own || { id: "s-" + k, deck: "seed", w: sd.w, pos: sd.pos || "", zh: sd.zh, ex: sd.ex || "", exZh: sd.exZh || "", tip: sd.tip || null, hook: null };
  });
  seedMemo = { src, n: src.length, custom: nc, list }; return list;
}
// seeds that are still the garden's: not already learned in the volcanoes
function seedWords() { return seedAll().filter(w => { const x = ws(w.id); return !x.seen || x.g }) }
function gardenWords() { return ALL().filter(w => ws(w.id).g) }
function bagIds() { return seedWords().filter(w => !ws(w.id).seen).map(w => w.id) }
function growingIds() { return gardenWords().filter(w => !ws(w.id).drawn).map(w => w.id) }
function bookIds() { return gardenWords().filter(w => ws(w.id).drawn).sort((a, b) => ws(a.id).drawn - ws(b.id).drawn || (ws(a.id).plot || 0) - (ws(b.id).plot || 0)).map(w => w.id) }
function thirstyIds() { const t = today(); return gardenWords().filter(w => ws(w.id).due <= t).map(w => w.id) }
function plantedToday() { const t = today(); return gardenWords().filter(w => ws(w.id).planted === t).length }
function canPlant() { return Math.max(0, Math.min(PLANT_PER_DAY - plantedToday(), PLOTS - growingIds().length, bagIds().length)) }
function freePlot() { const used = new Set(growingIds().map(id => ws(id).plot)); for (let i = 0; ; i++) if (!used.has(i)) return i }
// flowers that bloomed before today and are waiting to be drawn into the field guide
function pendingDrawings() { const t = today(); return growingIds().filter(id => { const x = ws(id); return x.bloom && x.bloom < t && x.s >= STAR_STAGE }) }
// everyone has the sign and the garden; without seeds it waits for the wind (author's choice, 12/2)
function hasGarden() { return true }
function gardenEmpty() { return !seedWords().length && !gardenWords().length }
function mergeSeeds(p, q) { const m = new Map(); [...(p || []), ...(q || [])].forEach(sd => { const k = sd.w.toLowerCase(); if (!m.has(k)) m.set(k, sd) }); return [...m.values()] }
// A seed code is "B612SEED1:" + base64 of {"v":1,"seeds":[[word, pos, zh, example, example in Chinese, tip], ...]}.
function parseSeedCode(code) {
  code = String(code || "").trim();
  if (!code.startsWith(SEED_TAG)) throw new Error("not a seed code");
  const o = JSON.parse(decodeURIComponent(escape(atob(code.slice(SEED_TAG.length).replace(/\s+/g, "")))));
  if (!o || o.v !== 1 || !Array.isArray(o.seeds) || o.seeds.length > 500) throw new Error("bad");
  const str = (x, max) => typeof x === "string" ? x.trim().slice(0, max) : "";
  return rowsToSeeds(o.seeds);
}
function rowsToSeeds(rows) {
  const str = (x, max) => typeof x === "string" ? x.trim().slice(0, max) : "";
  return (Array.isArray(rows) ? rows : []).filter(r => Array.isArray(r)).slice(0, 500).map(r => ({ w: str(r[0], 40), pos: str(r[1], 12), zh: str(r[2], 60), ex: str(r[3], 300), exZh: str(r[4], 200), tip: str(r[5], 200) || null }))
    .filter(sd => /^[A-Za-z][A-Za-z '.\-]*$/.test(sd.w) && sd.zh);
}
/* ---------- 短碼（轉換站第二步）----------
   Seed packs live in Supabase (supabase/seedpacks.sql). Anyone signed in can look at a pack by its short code and
   claim it; only the author (listed in seed_admins) can make, list or switch off packs. */
const SHORT_CODE_RE = /^[A-Za-z0-9]{4}-?[A-Za-z0-9]{4}$/;
function isShortCode(t) { return SHORT_CODE_RE.test(String(t || "").trim()) }
function seedPackError(e) {
  const m = String(e && (e.message || e) || "");
  return /NOT_SIGNED_IN/.test(m) ? "要先登入帳號，才能用短碼領取種子。"
    : /PACK_NOT_FOUND/.test(m) ? "找不到這組短碼，請確認有沒有打錯。"
    : /PACK_DISABLED/.test(m) ? "這組短碼已經停用了。"
    : /PACK_USED_UP/.test(m) ? "這組短碼的領取次數用完了。"
    : /NOT_ADMIN/.test(m) ? "只有作者可以建立種子包。"
    : /BAD_WORDS|TOO_BIG/.test(m) ? "這包單字的格式不對，或太大了（最多 500 個字）。"
    : "連不上雲端，請確認網路再試一次。";
}
async function seedRpc(name, args) {
  if (!SB.client || !SB.user) throw new Error("NOT_SIGNED_IN");
  const { data, error } = await SB.client.rpc(name, args || {});
  if (error) throw new Error(error.message || "RPC_FAILED");
  return data;
}
async function isSeedAdmin() {
  if (!SB.client || !SB.user) return false;
  if (SB.admin === undefined) { try { SB.admin = !!(await seedRpc("is_seed_admin")) } catch (e) { return false } }
  return SB.admin;
}
function addSeeds(list) {
  S.seeds = S.seeds || []; const have = new Set(S.seeds.map(sd => sd.w.toLowerCase())); let added = 0;
  list.forEach(sd => { const k = sd.w.toLowerCase(); if (have.has(k) || S.seeds.length >= 1000) return; have.add(k); S.seeds.push(Object.assign({ at: today() }, sd)); added++ });
  byIdCache.clear(); save(); return added;
}
/* One unit a day. Each morning the two new-word volcanoes split what is left of the current unit evenly (40 → 20+20,
   33 → 17+16, 44 → 22+22). Missed days are not caught up: you simply go on from the first word not yet started. */
/* ---------- 單字庫 ----------
   Each word bank is a list of units (book Days or topics) and has its own constellation. New words come only from the
   bank this person chose, unit by unit. A word that is in two banks exists once (its first copy), so learning it in one
   bank counts in the other too; units list such words by that shared id. Your own words come after the bank. */
const BANKS = [
  { id: "hackers", name: "多益 Hackers", star: "玫瑰座", sprite: "roseBig", desc: "照 Hackers《新制多益 全新!TOEIC 單字大全》的單元順序學，適合手上有這本書、邊看書邊背的人。",
    decks: () => DECKS.filter(d => d.id === "d1" || d.id === "d2" || /^b\d+$/.test(d.id)) },
  { id: "topic", name: "多益主題單字", star: "狐狸座", sprite: "fox", desc: "照多益常考的職場情境分：辦公室、會議、行銷、客服、採購、財務、出差、物流。不需要任何書。",
    decks: () => DECKS.filter(d => /^d([3-9]|10)$/.test(d.id)) },
  { id: "movie", name: "電影單字", star: "帽子座", sprite: "boa", desc: "40 個多益常見字，每個字都配一部片名裡就有這個字的電影，例如 pursuit →《當幸福來敲門》。輕鬆一點的選擇。",
    decks: () => DECKS.filter(d => d.id === "d0") },
];
const CANON = new Map(); BOOK_WORDS.forEach(w => CANON.set(w.w.toLowerCase(), w.id));
const MOVED = new Map(); DECKS.forEach(d => d.words.forEach((a, i) => { const id = d.id + "-" + (i + 1), to = CANON.get(a[0].toLowerCase()); if (to !== id) MOVED.set(id, to) }));   // ids that lost their word to an earlier unit
canonReady = true; rehomeWords(S);
const UNITS = {};
BANKS.forEach(b => UNITS[b.id] = b.decks().map(d => ({ deck: d.id, title: d.title, ids: [...new Set(d.words.map(a => CANON.get(a[0].toLowerCase())).filter(Boolean))] })));
function bankId() { const b = S.profile && S.profile.bank; return BANKS.some(x => x.id === b) ? b : "hackers" }
function bankById(id) { return BANKS.find(b => b.id === id) }
// a bank's pixel icon: put bankIcon(id) in the markup, then paintBankIcons() after it is on screen
function bankIcon(id, h = 18) { return `<canvas class="bicon" data-bicon="${id}" style="height:${h}px" aria-hidden="true"></canvas>` }
function paintBankIcons(root = app) {
  root.querySelectorAll("[data-bicon]").forEach(c => { const rows = SPR[bankById(c.dataset.bicon).sprite]; c.width = rows[0].length; c.height = rows.length; spr(c.getContext("2d"), rows, 0, 0) });
}
function bankIds(id) { return [...new Set(UNITS[id].flatMap(u => u.ids))] }
// Constellations count only words learned in the volcanoes: a word the garden taught is left out of both the lit
// count and the total, so seeds never light a constellation and a bank can still be finished.
function bankProgress(id) { const ids = bankIds(id).filter(x => !ws(x).g), seen = ids.filter(x => ws(x).seen).length; return { seen, total: ids.length, done: seen >= ids.length } }
// A constellation shows for the bank you are studying, and for any bank in which you have learned at least one whole
// unit (author's rule, 12/2). A few words a bank merely shares with your book do not make it appear; they still count
// toward it, so it is already partly lit when it does.
function bankStarted(id) {
  if (id === bankId()) return true;
  return UNITS[id].some(u => { const ids = u.ids.filter(x => !ws(x).g); return ids.length > 0 && ids.every(x => ws(x).seen) });
}
// the unit a word is taught in, within the chosen bank (your own words have no unit)
function unitOf(id) { return UNITS[bankId()].find(u => u.ids.includes(id)) || null }
function volLabel(ids) { return [...new Set(ids.map(unitLabel))].join("＋") }
function unitLabel(id) { const u = unitOf(id); if (!u) return "我的單字"; const t = u.title.split(" · "); return /^Day/.test(t[0]) ? t[0] : t[t.length - 1] }   // "Day 3", or "辦公室日常"
function unitPool(exclude = []) {
  for (const u of UNITS[bankId()]) {
    const ids = u.ids.filter(id => !ws(id).seen && !exclude.includes(id));
    if (ids.length) return ids;
  }
  return (S.custom || []).filter(w => !ws(w.id).seen && !exclude.includes(w.id)).map(w => w.id);
}
function oneUnitADay() { return perDay() >= 40 }
function splitPool(pool) {
  if (oneUnitADay()) {
    const h = Math.ceil(pool.length / 2); return [pool.slice(0, h), pool.slice(h)];
  }
  const per = perDay(), half = Math.ceil(per / 2); return [pool.slice(0, half), pool.slice(half, per)];
}
// Today's new words: what is left of the current unit. If only a small tail of a unit is left (fewer than 15 words,
// e.g. words a volcano skipped), it is learned together with the next unit, so a few stray words never take a day.
const TAIL = 15, DAY_RULE = 3;
function todayPool() {
  let pool = unitPool();
  if (oneUnitADay() && pool.length && pool.length < TAIL) pool = pool.concat(unitPool(pool));
  return pool;
}
/* With an account, a new day is planned only after this device has the latest progress from the cloud, so every copy
   of the account (Safari, the home-screen app, another phone) uses the same plan. Until then the day is a blank
   placeholder that is never kept. Without an account (trying it out) the day is planned right away. */
function hasSession() { try { return !!SB.user || !!localStorage.getItem("b612.auth") } catch (e) { return !!SB.user } }
/* 死火山 and the baobabs (author's rules, 12/22). New words never shrink; a pile of overdue words only makes the dead
   volcano bigger. Its size (T.dq) is fixed the first time the day is opened, from how many words are due then. It is
   cleared in rounds of 20, and T.rv counts what each volcano has reviewed today, so leaving halfway loses nothing. */
const ROUND = 20;
function deadQuota(due) { return due < 10 ? 15 : due < 60 ? Math.min(due, 30) : due < 200 ? 60 : 80 }
function planDead() { const T = S.today; if (T.dq && T.rv) return; T.dq = T.dq || deadQuota(dueWords().length); T.rv = T.rv || [0, 0, 0]; save() }
// how many reviews volcano k still wants today (the new-word volcanoes review 20 each once the bank has no new words)
function reviewLeft(k) { const T = S.today; return Math.max(0, (k === 2 ? T.dq || deadQuota(dueWords().length) : ROUND) - ((T.rv || [])[k] || 0)) }
// A quarter are the words you miss most, the rest have waited longest, so no word is left at the back forever.
function pickTrees(n) {
  const due = shuffle(dueWords()), hard = due.filter(w => ws(w.id).wr > 0).sort((a, b) => ws(b.id).wr - ws(a.id).wr).slice(0, Math.floor(n / 4));
  const old = due.filter(w => !hard.includes(w)).sort((a, b) => ws(a.id).due - ws(b.id).due).slice(0, n - hard.length);
  return shuffle(hard.concat(old)).map(w => w.id);
}
// today's words of a new-word volcano that are not learned yet
function newLeft(k) { const T = S.today; return (k ? T.v2 : T.v1).filter(id => !ws(id).seen) }
// plan the new words again (another bank or pace) without losing what the dead volcano has done today
function replanToday() {
  const o = S.today; S.today = null; ensureToday(); const T = S.today;
  if (o && !o.temp && o.day === T.day && !T.temp) { T.done[2] = o.done[2]; if (o.dq) { T.dq = o.dq; T.rv = o.rv } if (o.stars) T.stars = o.stars; save() }
}
function ensureToday() { planNew(); if (!S.today.temp) { planDead(); keepGoal() } }
function planNew() {
  const t = today();
  if (hasSession() && !SB.syncedOnce && !(S.today && S.today.day === t && !S.today.temp)) {
    if (!S.today || S.today.day !== t) S.today = { day: t, v1: [], v2: [], done: [false, false, false], temp: true };
    return;
  }
  if (S.today && S.today.temp) S.today = null;
  if (S.today && S.today.day === t) {
    // Today's volcanoes are fixed in the morning. They are planned again only while neither new-word volcano has
    // been started: when an older version planned them, or when there were no new words and units were added since.
    const T = S.today;
    if (!T.done[0] && !T.done[1] && (T.rule !== DAY_RULE || (!T.v1.length && !T.v2.length))) {
      const [v1, v2] = splitPool(todayPool());
      if (T.rule !== DAY_RULE || v1.length) { T.v1 = v1; T.v2 = v2; T.rule = DAY_RULE; save() }
    }
    return;
  }
  const [v1, v2] = splitPool(todayPool());
  S.today = { day: t, v1, v2, done: [false, false, false], rule: DAY_RULE };
  save();
}
function streak() {
  // After 21 waterings the rose forgives one missed day: the first gap is bridged once, and remembered.
  const set = new Set(S.sunsets); let d = today(); if (!set.has(d)) d--; let n = 0;
  for (;;) {
    if (set.has(d)) { n++; d--; continue }
    const canShield = (S.roseDays || []).length >= 21 && n > 0 && set.has(d - 1) && (!S.shieldDay || S.shieldDay === d);
    if (canShield) { if (!S.shieldDay) S.shieldDay = d; d--; continue }
    return n;
  }
}
function daysLeft() { const E = examDay(); return E ? Math.max(0, E - today()) : null }
function examLabel() { const E = examDay(); if (!E) return ""; const d = new Date(E * 864e5); return `${d.getUTCMonth() + 1}/${d.getUTCDate()}` }
// The header names what today's new-word volcanoes teach: "Day 3 · 一般工作（1）", or "Day 3＋Day 4" when a day
// finishes the tail of one unit together with the next. Once both are cleared it names the next unit.
function currentDeck() {
  const T = S.today, ids = T && !T.temp && !(T.done[0] && T.done[1]) ? [...T.v1, ...T.v2] : unitPool();
  if (!ids.length) return bankById(bankId()).star + "完整亮起了";
  const units = [...new Set(ids.map(id => unitOf(id)).filter(Boolean))];
  if (units.length > 1) return volLabel(ids);
  return units[0] ? units[0].title : "我的單字";
}

/* A long word shrinks until it fits on one line; phrases may still wrap at their spaces. */
function fitWords(root = app) {
  root.querySelectorAll(".word").forEach(el => {
    el.style.whiteSpace = /\s/.test(el.textContent.trim()) ? "normal" : "nowrap";
    if (el.dataset.fs == null) el.dataset.fs = el.style.fontSize;
    el.style.fontSize = el.dataset.fs;
    for (let px = parseFloat(getComputedStyle(el).fontSize); el.scrollWidth > el.clientWidth && px > 14; px--) el.style.fontSize = px - 1 + "px";
  });
}
if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener("loadingdone", () => fitWords());
window.addEventListener("resize", () => fitWords());

/* ---------- 發音 ---------- */
let voices = [];
function loadVoices() { try { voices = speechSynthesis.getVoices().filter(v => /^en[-_]/i.test(v.lang)) } catch (e) { voices = [] } }
if ("speechSynthesis" in window) { loadVoices(); speechSynthesis.addEventListener?.("voiceschanged", () => { loadVoices(); if (view === "settings") render() }) }
function pickVoice() {
  if (S.settings.voice) { const v = voices.find(v => v.name === S.settings.voice); if (v) return v }
  const pref = ["Samantha", "Ava", "Allison", "Susan", "Google US English", "Microsoft Aria", "Microsoft Jenny", "Karen", "Daniel"];
  for (const p of pref) { const v = voices.find(v => v.name.includes(p) && /en[-_](US|GB|AU)/i.test(v.lang)); if (v) return v }
  return voices.find(v => /en[-_]US/i.test(v.lang) && v.localService) || voices.find(v => /en[-_]US/i.test(v.lang)) || voices[0] || null;
}
let speakTimer = null, warnedNoVoice = false;
function markSpeaking(on) { document.querySelectorAll(".speak").forEach(b => b.classList.toggle("on", on)); musicDuck(on) }
/* The browser cannot be told how to pronounce a word, only what to read. Every word was compared with the CMU
   dictionary using the Samantha voice (12/22); these are the ones it reads wrongly for the meaning taught here
   ("record" n. as the verb, "live" adj. as the verb...), each with a spelling that it reads correctly.
   Key: word|part of speech. SAY_ALL is safe for every voice; SAY_SAMANTHA was only checked with that voice. */
const SAY_ALL = { "resume|n": "résumé", "lax|adj": "lacks", "lead|v": "leed" };   // some voices spell out L-A-X, the airport, or read lead as the metal ("led")
const SAY_SAMANTHA = {
  "affect|v": "afect", "live|adj": "lyve", "record|n": "reckord", "permit|v": "per-mit", "affix|v": "afix", "discharge|v": "dis-charge",
  "object|v": "objekt", "attribute|v": "atribbewt", "exploit|v": "exployt", "insert|v": "in-sert", "transfer|v": "transfur",
  "delegate|v": "delegait", "associate|v": "asoaseeate", "separate|v": "separait", "duplicate|n": "dewplakit", "decrease|v": "de-crease",
  "refund|n": "ree fund", "present|v": "pre-zent", "transport|v": "transporrt"
};
// the same for example sentences, where the voice usually gets it right from context
const SAY_IN_EX = [["close the store", "cloze the store"], ["a duplicate of", "a dewplakit of"], ["Insert your", "In-sert your"],
  ["Affix a", "Afix a"], ["present your", "pre-zent your"], ["full refund", "full ree fund"], ["separate the paper", "separait the paper"]];
function sayAs(text, w) {
  const sam = /Samantha/.test((pickVoice() || {}).name || "");
  if (w) { const k = text.toLowerCase() + "|" + String(w.pos || "").split(/[.\/\s]/)[0]; return SAY_ALL[k] || (sam && SAY_SAMANTHA[k]) || text }
  return sam ? SAY_IN_EX.reduce((t, [a, b]) => t.replace(a, b), text) : text;
}
/* spk is what is being read now. Some phones never report the end (or have no voice), so a timer clears it. */
let spk = null, spkCancelled = 0;
function speechOver(me) { if (spk !== me) return; clearTimeout(me.guard); spk = null; markSpeaking(false); }
function stopSpeech() {
  clearTimeout(speakTimer);
  if (!spk) return;
  clearTimeout(spk.guard); spk = null; markSpeaking(false); spkCancelled = Date.now();
  try { window.speechSynthesis.cancel() } catch (e) { }
}
function speak(text, rateMul = 1, w = null) {
  const synth = window.speechSynthesis;
  if (!synth) { if (!warnedNoVoice) { warnedNoVoice = true; toast("這個瀏覽器不支援發音，建議用 Safari 或 Chrome 打開。") } return }
  try {
    if (!voices.length) loadVoices();
    const u = new SpeechSynthesisUtterance(sayAs(text, w)), v = pickVoice(), rate = S.settings.rate * rateMul; u.lang = "en-US"; if (v) u.voice = v; u.rate = rate; u.volume = 1;
    if (spk) clearTimeout(spk.guard);
    const me = spk = { text, u };
    const guard = ms => { clearTimeout(me.guard); me.guard = setTimeout(() => speechOver(me), ms) };
    u.onstart = () => { if (spk !== me) return; markSpeaking(true); guard(1500 + text.length * 120 / rate) };
    u.onend = () => speechOver(me);
    u.onerror = e => { if (spk === me && e.error === "not-allowed") toast("點一下喇叭就能聽發音。"); speechOver(me) };
    guard(2000);
    clearTimeout(speakTimer);
    // Chrome and Safari drop an utterance queued right after cancel(), so cancel only when something is playing, then wait a beat.
    const busy = synth.speaking || synth.pending; if (busy) { synth.cancel(); spkCancelled = Date.now() }
    if (Date.now() - spkCancelled < 120) speakTimer = setTimeout(() => { synth.resume(); synth.speak(u) }, 120);
    else { synth.resume(); synth.speak(u) }
  } catch (e) { if (spk) speechOver(spk) }
}
function sayWord(w) { speak(w.w, 1, w) }
function sayWordOnce(w) { if (!spk || spk.text !== w.w) sayWord(w) }   // already being read: let it finish instead of starting over
// iOS only allows speech after a tap: unlock it silently on the first touch.
let unlocked = false;
document.addEventListener("pointerdown", () => {
  if (unlocked || !window.speechSynthesis) return; unlocked = true;
  try { const u = new SpeechSynthesisUtterance(" "); u.volume = 0; speechSynthesis.speak(u) } catch (e) { }
}, { capture: true });

/* Sound effects (Web Audio). iOS starts the audio engine suspended, re-suspends it ("interrupted") after the app
   goes to the background, and mutes it with the silent switch, so: unlock on every tap, resume before each sound,
   and ask for a "playback" audio session where Safari supports it. */
let AC = null;
function audio() {
  try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state !== "running") AC.resume().catch(() => { }) } catch (e) { }
  return AC;
}
let audioUnlocked = false;
function rebuildAudio() {
  // iPhone sometimes leaves the audio engine stuck "interrupted" after switching apps; start a fresh one.
  try { waStop(); AC && AC.close() } catch (e) { }
  AC = null; BGM.waGain = null; BGM.waBuf = {}; BGM.waLoading = null; audio(); musicSync();
}
/* Sound follows the phone like a normal game: the "ambient" audio session plays music, effects and words in the
   background, mixes with other apps (Spotify keeps playing), obeys the silent switch, and never shows the iPhone
   "Now Playing" player. (The old "playback" session kept sound on in silent mode but always brought the player.) */
let keepAlive = null;
function keepAudible() {
  try { if (navigator.audioSession && navigator.audioSession.type !== "ambient") navigator.audioSession.type = "ambient" } catch (e) { }
}
function unlockAudio() {
  keepAudible();
  const ac = audio(); if (!ac) return;
  audioUnlocked = true; musicSync();   // inside the tap, so the music element is allowed to start
  if (ac.state !== "running") ac.resume().then(() => { if (ac.state === "running") musicSync() }).catch(() => { }).finally(() => setTimeout(() => { if (AC === ac && ac.state !== "running") rebuildAudio() }, 400));
  try { const s = ac.createBufferSource(); s.buffer = ac.createBuffer(1, 1, 22050); s.connect(ac.destination); s.start(0) } catch (e) { }
}
["touchend", "pointerup", "click", "keydown"].forEach(ev => document.addEventListener(ev, unlockAudio, { capture: true, passive: true }));
document.addEventListener("visibilitychange", () => {
  if (document.hidden) { musicSync(); return }
  if (AC && AC.state !== "running") AC.resume().then(musicSync).catch(() => { });
  musicSync();
});

/* ---------- 背景音樂 ----------
   An original 3/4 music-box waltz played on the same Web Audio engine as the sound effects, or a file the player
   picked from their own phone (kept in this browser's IndexedDB, never uploaded). Music pauses while learning. */
const SONG = [   // [bass, chord tones, melody [step, midi, length in eighths]] — 6 eighths per bar, G major
  [43, [59, 62], [[0, 74, 2], [2, 71, 1], [3, 74, 1], [4, 79, 2]]],
  [40, [59, 64], [[0, 78, 2], [2, 76, 1], [3, 74, 1], [4, 71, 2]]],
  [48, [60, 64], [[0, 72, 2], [2, 76, 2], [4, 79, 2]]],
  [50, [62, 66], [[0, 78, 3], [3, 76, 1], [4, 74, 2]]],
  [43, [59, 62], [[0, 74, 2], [2, 71, 1], [3, 74, 1], [4, 83, 2]]],
  [40, [59, 64], [[0, 81, 2], [2, 79, 1], [3, 78, 1], [4, 76, 2]]],
  [45, [60, 64], [[0, 72, 1], [1, 76, 1], [2, 81, 2], [4, 79, 1], [5, 76, 1]]],
  [50, [62, 66], [[0, 78, 4], [4, 81, 2]]],
  [40, [59, 64], [[0, 79, 2], [2, 78, 1], [3, 76, 1], [4, 71, 2]]],
  [48, [60, 64], [[0, 72, 2], [2, 74, 1], [3, 76, 1], [4, 79, 2]]],
  [43, [59, 62], [[0, 79, 1], [1, 78, 1], [2, 79, 2], [4, 83, 2]]],
  [50, [62, 66], [[0, 81, 3], [3, 78, 1], [4, 74, 2]]],
  [48, [60, 64], [[0, 76, 2], [2, 79, 2], [4, 84, 2]]],
  [50, [62, 66], [[0, 83, 2], [2, 81, 2], [4, 78, 2]]],
  [43, [59, 62], [[0, 79, 6]]],
  [43, [59, 62], [[2, 71, 1], [3, 74, 1], [4, 79, 2]]],
];
/* The waltz is a real audio file in the site (audio/*.m4a, rendered from SONG), looped by an <audio> element that
   lives in the page. That is the most dependable way to get sound in an iPhone home-screen app. */
const BGM = { el: null, chipUrl: ["audio/b612-waltz.m4a", "audio/b612-waltz-night.m4a"], mineUrl: "audio/my-song.m4a", blob: null, customUrl: null, night: false, ducked: false, err: "" };
function customReady() { return S.settings.musicSrc === "custom" && BGM.blob }
function musicWanted() { return S.settings.music && audioUnlocked && !document.hidden && !sceneHush && view !== "learn" && view !== "quiz" }
let sceneHush = false;   // at the well the music stops until the bucket is up
/* Two ways to play: a hidden <audio> element (Safari), or a looping Web Audio buffer on the same engine as the
   sound effects. iPhone home-screen apps often refuse the <audio> element ("NotAllowedError") while the effects play
   fine, so the home-screen app uses Web Audio, and any other browser switches to it after one refusal. */
// Web Audio everywhere: an <audio> element makes iPhone show the "Now Playing" player
BGM.engine = "wa"; BGM.waBuf = {}; BGM.waNode = null; BGM.waGain = null; BGM.waLoading = null;
function waLoad(url) {
  if (BGM.waBuf[url]) return Promise.resolve(BGM.waBuf[url]);
  // a decode on an engine that was closed meanwhile can hang forever, so give up after 20 s and let the next call retry
  const decode = fetch(url).then(r => r.arrayBuffer()).then(ab => new Promise((res, rej) => audio().decodeAudioData(ab, res, rej)));
  const timeout = new Promise((_, rej) => setTimeout(() => rej(new Error("載入逾時")), 20000));
  return Promise.race([decode, timeout]).then(buf => (BGM.waBuf[url] = buf));
}
// remember where each song was, so pausing for a quiz picks up from the same spot instead of starting over
/* The spot is also kept in sessionStorage, so it survives iPhone reloading the page after a short swipe away.
   sessionStorage is emptied when the page is really closed (swiped away in the app switcher), and anything older
   than 10 minutes is ignored too, so a fresh start begins the song from the top. */
const songKey = url => url && url.startsWith("blob:") ? "custom" : url;
const MUSIC_RESUME_MS = 10 * 60 * 1000;
try { localStorage.removeItem("b612.musicPos") } catch (e) { }   // older versions kept it forever
BGM.waPos = (() => {
  try { const o = JSON.parse(sessionStorage.getItem("b612.musicPos")); return o && Date.now() - (o.at || 0) < MUSIC_RESUME_MS ? o.pos || {} : {} } catch (e) { return {} }
})();
function waStop() {
  const n = BGM.waNode;
  if (n && AC) {
    BGM.waPos[songKey(n._url)] = (n._off + AC.currentTime - n._t0) % n.buffer.duration;
    try { sessionStorage.setItem("b612.musicPos", JSON.stringify({ pos: BGM.waPos, at: Date.now() })) } catch (e) { }
  }
  try { n && n.stop() } catch (e) { } BGM.waNode = null;
}
function waPlay(url) {
  const ac = audio(); if (!ac) { BGM.err = "這個瀏覽器不支援 Web Audio"; return }
  if (!BGM.waGain) { BGM.waGain = ac.createGain(); BGM.waGain.connect(ac.destination) }
  BGM.waGain.gain.value = Math.min(1, S.settings.musicVol * (BGM.ducked ? 0.3 : 1));
  if (BGM.waNode && BGM.waNode._url === url) return;
  if (BGM.waLoading === url && BGM.waLoadingAc === ac) return;
  BGM.waLoading = url; BGM.waLoadingAc = ac;
  waLoad(url).then(buf => {
    if (BGM.waLoadingAc !== ac || AC !== ac) return;   // the engine was rebuilt while loading; the newer call takes over
    BGM.waLoading = null;
    if (!musicWanted() || BGM.engine !== "wa") return;
    waStop();
    const n = ac.createBufferSource(); n.buffer = buf; n.loop = true; n.connect(BGM.waGain);
    n._url = url; n._off = (BGM.waPos[songKey(url)] || 0) % buf.duration; n._t0 = ac.currentTime; n.start(0, n._off);
    BGM.waNode = n; BGM.err = ""; mediaSessionSync();
  }).catch(e => { BGM.waLoading = null; BGM.err = "音樂檔讀取失敗：" + (e && (e.message || e.name) || "未知") });
}
function mediaEl() {
  if (!BGM.el) {
    BGM.el = document.createElement("audio"); BGM.el.loop = true; BGM.el.preload = "auto";
    BGM.el.setAttribute("playsinline", ""); BGM.el.setAttribute("webkit-playsinline", ""); BGM.el.hidden = true;
    BGM.el.addEventListener("error", () => { if (BGM.engine === "media") BGM.err = "音樂檔載入失敗（錯誤碼 " + (BGM.el.error ? BGM.el.error.code : "?") + "）" });
    BGM.el.addEventListener("playing", () => { BGM.err = "" });
    document.body.appendChild(BGM.el);
  }
  return BGM.el;
}
function musicSync() {
  BGM.night = !!(S.today && skyStage() === 3);
  if (customReady() && !BGM.customUrl) BGM.customUrl = URL.createObjectURL(BGM.blob);
  const src = customReady() ? BGM.customUrl : S.settings.musicSrc === "mine" ? BGM.mineUrl : (BGM.chipUrl[BGM.night ? 1 : 0] || BGM.chipUrl[0]);
  const want = musicWanted() && src;
  if (BGM.engine === "wa") {
    if (BGM.el && !BGM.el.paused) BGM.el.pause();
    if (want) waPlay(src); else waStop();
  } else {
    const el = mediaEl();
    if (want) {
      if (el.dataset.src !== src) { el.src = src; el.dataset.src = src }
      el.volume = Math.min(1, S.settings.musicVol * (BGM.ducked ? 0.3 : 1));
      if (el.paused) { const p = el.play(); if (p) p.catch(e => { if (e && e.name === "NotAllowedError") { BGM.engine = "wa"; BGM.err = ""; if (audioUnlocked) waPlay(src) } else BGM.err = "播放失敗：" + (e && e.name || "未知") }) }
    } else if (!el.paused) el.pause();
  }
  const mb = document.getElementById("mbtn"); if (mb) { mb.classList.toggle("off", !S.settings.music); mb.setAttribute("aria-pressed", String(S.settings.music)) }
  mediaSessionSync();
}
/* No "Now Playing" player: make sure nothing is registered with it (older versions set a title and buttons). */
function mediaSessionSync() {
  const ms = navigator.mediaSession; if (!ms || mediaSessionSync.cleared) return;
  mediaSessionSync.cleared = true;
  try { ms.metadata = null; ms.playbackState = "none"; ["play", "pause", "stop"].forEach(a => { try { ms.setActionHandler(a, null) } catch (e) { } }) } catch (e) { }
}
function musicStatus() {
  if (!S.settings.music) return "背景音樂已關閉";
  if (BGM.err) return BGM.err;
  const tag = BGM.engine === "wa" ? "（Web Audio）" : "（音樂播放器）";
  const eng = AC ? " · 引擎 " + AC.state + (keepAlive ? (keepAlive.paused ? " · 靜音保護未啟動" : " · 靜音保護開") : "") : "";
  if (BGM.engine === "wa" ? !!BGM.waNode : (BGM.el && !BGM.el.paused)) return "播放中 ♪ " + tag + eng;
  if (BGM.waLoading) return "載入中⋯ " + tag;
  return (audioUnlocked ? "暫停中 " : "點一下畫面後開始 ") + tag + (AC ? " · 音效引擎：" + AC.state : "");
}
function musicDuck(on) {
  BGM.ducked = on; const v = Math.min(1, S.settings.musicVol * (on ? 0.3 : 1));
  if (BGM.el) BGM.el.volume = v; if (BGM.waGain && AC) BGM.waGain.gain.setTargetAtTime(v, AC.currentTime, 0.1);
}
function idb() { return new Promise((res, rej) => { const r = indexedDB.open("b612", 1); r.onupgradeneeded = () => r.result.createObjectStore("files"); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error) }) }
function idbDo(mode, fn) { return idb().then(db => new Promise((res, rej) => { const q = fn(db.transaction("files", mode).objectStore("files")); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error) })) }
if (S.settings.musicName) idbDo("readonly", st => st.get("bgm")).then(b => { if (b) { BGM.blob = b; musicSync() } }).catch(() => { });
function whenAudio(fn) {
  const ac = audio(); if (!ac) return;
  if (ac.state === "running") fn(ac); else ac.resume().then(() => fn(ac)).catch(() => { });
}
function blip(ok) {
  if (!ok && navigator.vibrate && navigator.userActivation?.hasBeenActive) navigator.vibrate(60);
  if (!S.settings.sfx) return;
  whenAudio(ac => {
    const o = ac.createOscillator(), g = ac.createGain(); o.type = "square";
    const t = ac.currentTime + 0.01; const n = ok ? [660, 880] : [220, 165];
    o.frequency.setValueAtTime(n[0], t); o.frequency.setValueAtTime(n[1], t + .08);
    g.gain.setValueAtTime(.05, t); g.gain.exponentialRampToValueAtTime(.001, t + .22); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + .23);
  });
}

/* The glass cabinet's doors: a soft music-box run of glass chimes that rises while they open and falls while they
   close, quiet and slow to match the doors. Follows the 音效 setting and the phone's silent switch, like the others. */
function chime(up) {
  if (!S.settings.sfx) return;
  whenAudio(ac => {
    const notes = [1318.5, 1568, 1760, 2093, 2349.3], seq = up ? notes : notes.slice().reverse(), t0 = ac.currentTime + 0.02;
    seq.forEach((f, i) => {
      const t = t0 + i * 0.42, o = ac.createOscillator(), o2 = ac.createOscillator(), g = ac.createGain();
      o.type = "sine"; o2.type = "sine"; o.frequency.setValueAtTime(f, t); o2.frequency.setValueAtTime(f * 2.01, t);   // a faint overtone makes it ring like glass
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.035, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);
      const g2 = ac.createGain(); g2.gain.value = 0.25; o2.connect(g2).connect(g);
      o.connect(g).connect(ac.destination); o.start(t); o2.start(t); o.stop(t + 1.45); o2.stop(t + 1.45);
    });
  });
}

/* ---------- 像素圖 ---------- */
const PAL = { n: "#7b5134", N: "#9c6c46", h: "#f2c14e", H: "#c9962e", s: "#f6d2b0", e: "#2a2440", g: "#4f9a62", G: "#3a7a4c", y: "#f7dd5a", b: "#3b2f4a", r: "#e0556e", R: "#a83a52", l: "#6cbf7a", L: "#3f8a50", t: "#7a5236", v: "#7a5568", V: "#553a4c", x: "#6d6a7c", X: "#4d4a5c", d: "#2c2236", o: "#ff8a3d", f: "#e8833a", F: "#fff1dc", k: "#2a2440", w: "#ffffff", c: "#c9e6ff", W: "#eceaf8", p: "#8a5cc2", P: "#5e3d8a", u: "#4a74c9", z: "#8f8c9e", a: "#8fa8c8", A: "#5f7896", i: "#d6e2ef", K: "#4a4060", T: "#5a3a24", Y: "#d9b43a" };
const SPR = {
  prince: ["...hhhh...", "..hhhhhh..", ".hhhhhhhh.", ".hHhhhhHh.", "..sesses..", "..ssssss..", ".yyyyyyy..", "..gggggyyy", ".gggggggg.", ".gggggggg.", "..gggggg..", "..gg..gg..", "..gg..gg..", "..bb..bb.."],
  prince2: ["...hhhh...", "..hhhhhh..", ".hhhhhhhh.", ".hHhhhhHh.", "..sesses..", "..ssssss..", ".yyyyyyy..", "..gggggyy.", ".ggggggggy", ".gggggggg.", "..gggggg..", "..gg..gg..", "..gg..gg..", "..bb..bb.."],
  princeHappy: ["...hhhh...", "..hhhhhh..", ".hhhhhhhh.", ".hHhhhhHh.", "..sesses..", "..ssrrss..", "yyyyyyyy..", "g.ggggg.yy", "..gggggg.y", ".gggggggg.", "..gggggg..", "..gg..gg..", "..gg..gg..", "..bb..bb.."],
  rose: [".r.r.", "rrRrr", ".rrr.", "..l..", "ll.l.", "..ll.", "..l.."],
  bud: ["..r..", ".rRr.", "..l..", ".ll..", "..l..", "..ll.", "..l.."],
  wilt: [".....", "...R.", "..R..", "..l..", ".l...", "..l..", "..l.."],
  vol: ["....ddd....", "...vvvvv...", "..vvvvvvV..", ".vvvvvvvVV.", "vvvvvvvvVVV"],
  volHot: ["....dod....", "...vvvvv...", "..vvvvvvV..", ".vvvvvvvVV.", "vvvvvvvvVVV"],
  dead: ["....ddd....", "...xxxxx...", "..xxxxxxX..", ".xxxxxxxXX.", "xxxxxxxxXXX"],
  sprout: ["l.l", "LlL", ".t."],
  sign: ["tttttt", "tFlFFt", "tFFlFt", "tttttt", "..t...", "..t..."],
  // the little glass cabinet that holds the souvenirs, as seen on the planet
  cabinet: ["TTTTTTT", "TcccccT", "ThcucyT", "TTTTTTT", "TcrcWcT", "TTTTTTT", "T.....T"],
  // the square tin watering can (author's pick, 12/2): boxy body, handle on top, long spout rising from the bottom
  wcan: [".AAA.....", "A...A...A", "AiaaA..A.", "AiaaA.A..", "AaaaAA...", "AAAAA...."],
  tree: ["..lllll..", ".lllLlll.", "lllLlLlll", ".lL.t.Ll.", "....t....", "...ttt...", "...ttt..."],
  boa: ["..........kkkk..................", ".........kNNNNkk................", "........kNnnnnNNkkk.............", "........knnnnnnnNNNk............", ".......knnnnnnnnnnnNk...........", ".......knnnnnnnnnnnnNk..........", "k.....knnnnnnnnnnnnnnNk........k", "kkkkkkNnnnnnnnnnnnnnnnNkkkkkkkkk", "knnnnnnnnnnnnnnnnnnnnnnnnnnnnnnk", "kkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkk"],
  fox: ["f...f......", "ff.ff......", "fffff......", "fkffk......", "FfffF....ff", "Ffff....fff", ".fffffffff.", ".f.f..f.f.."],
  mini: ["..h..", ".hhh.", ".ses.", ".yyy.", ".ggg.", ".g.g."],
};
function spr(ctx, rows, x, y, s = 1) { for (let j = 0; j < rows.length; j++)for (let i = 0; i < rows[j].length; i++) { const c = rows[j][i]; if (c === ".") continue; ctx.fillStyle = PAL[c]; ctx.fillRect(x + i * s, y + j * s, s, s) } }
function seeded(n) { let x = n * 9301 + 49297; return () => { x = (x * 9301 + 49297) % 233280; return x / 233280 } }

/* Side view, facing right. Two walking frames: legs apart / legs passing, scarf flapping behind. */
SPR.walk1 = ["...hh.h...", "..hhhhhh..", ".hhhhhhhh.", "hhhhhhsss.", ".hhhhsses.", "..hhssss..", "yyyyyyyy..", "yy.gggggg.", "y..ggggg..", "...gggggg.", "..ggggggg.", "...g...g..", "..bb...bb."];
SPR.walk2 = ["...hh.h...", "..hhhhhh..", ".hhhhhhhh.", "hhhhhhsss.", ".hhhhsses.", "..hhssss..", ".yyyyyyy..", "yyygggggg.", "...ggggg..", "...gggggg.", "..ggggggg.", "....g.g...", "....bbbb.."];
SPR.roseDome = ["...ccccc...", "..c.....c..", ".c..r.r..c.", ".c.rrRrr.c.", ".c..rrr..c.", ".c...l...c.", ".c.ll.l..c.", ".c...ll..c.", ".c...l...c.", "ccccccccccc"];

Object.assign(SPR, {
  king: ["..h.h.h..", "..hhhhh..", "..sssss..", "..seses..", "..wwwww..", "...www...", ".ppppppp.", "ppwpppwpp", "ppppppppp", "PpppppppP", ".PPPPPPP."],
  vainman: ["..kkkkk..", "..kkkkk..", "..rrrrr..", "kkkkkkkkk", "..sssss..", "..seses..", "..sssss..", ".rrrrrrr.", "r.rrrrr.r", "..rrrrr..", "..b...b.."],
  drunkard: ["...zzz...", "..zzzzz..", "..sssss..", "..sesse..", "..sssss..", ".uuuuuuu.", "uuuuuuull", "uuuuuuul.", ".uuuuuu..", ".uu..uu..", ".bb..bb.."],
  businessman: ["..sssss..", ".sssssss.", ".skkskks.", ".sssssss.", "..sssss..", ".XXXrXXX.", "XXXXrXXXX", "XXXXXXXXX", ".XXXXXXX.", ".XX...XX.", ".bb...bb."],
  lamplighter: ["..uuuu..o", ".uuuuuu.o", "..ssss..k", "..sese..k", "..ssss..k", ".uuuuuu.k", "uuuuuuusk", ".uuuuuu.k", ".uuuuuu.k", ".uu..uu.k", ".bb..bb.k"],
  geographer: ["..zzzzz..", "..sssss..", "..kskks..", "..wwwww..", "..wwwww..", "...www...", ".ttttttt.", "tttFFFttt", "ttttttttt", ".ttttttt.", ".tt...tt."],
  crown: ["h.h.h", "hhhhh", "hrhuh"],
  hat: [".kkk.", ".kkk.", ".rrr.", "kkkkk"],
  hourglass: ["ttttt", ".cyc.", "..y..", ".cyc.", ".yyy.", "ttttt"],
  starjar: [".ttt.", "c...c", "cy.yc", "c.y.c", "cyyyc", "ccccc"],
  lamp: [".kkk.", "kyyyk", ".kyk.", "..k..", "..k..", "..k..", "..k..", ".kkk."],
  globe: [".uuu.", "ulluu", "uuull", ".uuu.", "..t..", ".ttt."],
});
Object.assign(SPR, {
  mystery: ["..kkk..", ".k...k.", ".....k.", "....k..", "...k...", ".......", "...k..."],
  wheat: ["y.y.y.y", "yyyyyyy", ".y.y.y.", "..l.l..", ".l.l.l.", "lllllll"],
  screen: ["t.t.t.t", "tFtFtFt", "tFtFtFt", "tFtFtFt", "tFtFtFt", "ttttttt", "t.....t"],   // a three-panel folding screen
  roseBig: [".r.r.r.", "rrRrRrr", "rrrRrrr", ".rrrrr.", "...l...", ".ll.l..", "...ll..", "...l..."],
  can: ["..xx..", "xxxxx.", "xxxx.x", "xxxx.."],
  birdUp: ["W...W", ".W.W.", "..W.."],
  birdDown: [".....", "WW.WW", "..W.."],
});
SPR.dome = SPR.roseDome.map(r => r.replace(/[rRl]/g, "."));   // the glass globe alone, to lower it over the rose
const RESIDENT = { king: SPR.king, vain: SPR.vainman, drunk: SPR.drunkard, biz: SPR.businessman, lamp: SPR.lamplighter, geo: SPR.geographer, earth: SPR.globe };
const GIFT_AT = { crown: 1.55, hat: -1.2, hourglass: 2.2, starjar: -1.95, lamp: -2.7, globe: 2.5, wheat: 2.85, fox: 1.0 };
const sprCache = new Map();
function sprCanvas(rows, flip) {
  const key = rows.join("|") + (flip ? "<" : "");
  if (sprCache.has(key)) return sprCache.get(key);
  const c = document.createElement("canvas"); c.width = rows[0].length; c.height = rows.length;
  spr(c.getContext("2d"), flip ? rows.map(r => r.split("").reverse().join("")) : rows, 0, 0);
  sprCache.set(key, c); return c;
}

/* The whole little planet is visible; things on it sit at an angle (0 = top, clockwise) and turn with PHI. */
const W = 112, H = 84, PX = 56, PY = 50, PR = 24;
const PLACES = { v0: -0.55, v1: -0.95, v2: 2.3, rose: 0.6, sign: 0.3, cabinet: -1.95, baobab: [1.2, -1.5, 2.8, -2.4, 1.85, -3.0] };
const CRATERS = [[9, 0.3], [16, -0.9], [12, 1.9], [19, 2.6], [7, -2.2], [18, -1.8], [14, 0.9]];
const walker = { phi: 0, vel: 0, dist: 0, face: 1, dragging: false, talk: 0 };
function polar(r, a) { return [PX + r * Math.sin(a), PY - r * Math.cos(a)] }
function onPlanet(ctx, rows, ang, lift = 0) {
  const c = sprCanvas(rows); ctx.save(); ctx.translate(PX, PY); ctx.rotate(ang);
  ctx.drawImage(c, -Math.floor(c.width / 2), -PR - c.height + 1 - lift); ctx.restore();
}
function drawScene(cv, tick, opt) {
  const ctx = cv.getContext("2d"); ctx.imageSmoothingEnabled = false;
  // sky: 0 night · 1 sun going down · 2 sun almost gone · 3 the starry night after the day's sunset
  const sky = opt.sky || 0, sunset = sky === 1 || sky === 2, phi = walker.phi;
  const bands = [["#0d1129", "#11163a", "#151b45", "#1a2150", "#20285c", "#262f68"],
    ["#3a4a8a", "#5b5a9a", "#9a6a8f", "#d98a6a", "#f2b56a", "#f8d27a"],
    ["#2b2f6b", "#4c3a78", "#8a4c7c", "#c8636d", "#ee8f5c", "#f6b766"],
    ["#0a0d24", "#101438", "#1a1a48", "#272356", "#362a5e", "#4b3268"]][sky];
  const bh = Math.ceil(H / bands.length);
  for (let b = 0; b < bands.length; b++) {
    ctx.fillStyle = bands[b]; ctx.fillRect(0, b * bh, W, bh);
    if (b > 0) { ctx.fillStyle = bands[b - 1]; for (let x = 0; x < W; x += 2) { ctx.fillRect(x + (b % 2), b * bh, 1, 1); ctx.fillRect(x + ((b + 1) % 2), b * bh + 1, 1, 1) } }
  }
  const r1 = seeded(7);
  for (let i = 0; i < 55; i++) { const x = Math.floor(r1() * W), y = Math.floor(r1() * H); const tw = (Math.floor(tick / 3) + i) % 9 === 0; ctx.fillStyle = tw ? "#ffffff" : (sunset ? "rgba(255,230,200,.35)" : "rgba(200,205,255,.45)"); ctx.fillRect(x, y, 1, 1) }
  // Milky Way: older lit stars sink into a band behind the planet; it gets denser and brighter as words pile up
  STAR_HIT.length = 0; GALAXY.ids = [];
  const ids = opt.starIds || [], bright = ids.slice(0, BRIGHT_STARS), deep = ids.slice(BRIGHT_STARS);
  if (deep.length) {
    GALAXY.ids = deep;
    const glow = Math.min(.3, .08 + deep.length / 700 * .22);
    for (let x = 0; x < W; x++) { const c = galaxyY(x); ctx.fillStyle = `rgba(190,200,255,${glow / 2})`; ctx.fillRect(x, Math.round(c - 7), 1, 14); ctx.fillStyle = `rgba(220,225,255,${glow})`; ctx.fillRect(x, Math.round(c - 3), 1, 6) }
    deep.forEach((id, i) => {
      const r = seeded(hashId(id)), x = Math.floor(r() * W), off = (r() + r() + r() - 1.5) * 4.5, y = Math.round(galaxyY(x) + off);
      ctx.fillStyle = (Math.floor(tick / 4) + i) % 11 === 0 ? "#ffffff" : r() < .5 ? "#fff2c4" : "#d8dcff"; ctx.fillRect(x, y, 1, 1);
    });
  }
  // the most recent lit stars stay big and tappable; each word keeps its own spot in the sky
  for (let i = 0; i < bright.length; i++) {
    const r2 = seeded(hashId(bright[i])); let x, y, k = 0;
    do { x = 4 + Math.floor(r2() * (W - 8)); y = 3 + Math.floor(r2() * (H - 6)) } while ((Math.hypot(x - PX, y - PY) < PR + 18 || STAR_HIT.some(h => Math.abs(h.x - x) < 4 && Math.abs(h.y - y) < 4)) && ++k < 40);
    if (k >= 40) continue;
    STAR_HIT.push({ x, y, id: bright[i] });
    const on = (Math.floor(tick / 2) + i) % 7 !== 0;
    ctx.fillStyle = on ? "#ffe9a8" : "#f2c14e"; ctx.fillRect(x, y, 1, 1); ctx.fillRect(x - 1, y, 1, 1); ctx.fillRect(x + 1, y, 1, 1); ctx.fillRect(x, y - 1, 1, 1); ctx.fillRect(x, y + 1, 1, 1);
    if (on) { ctx.fillStyle = "#fff"; ctx.fillRect(x, y, 1, 1) }
  }
  const sp = tick % 90; if (sp < 8) { ctx.fillStyle = "#fff"; for (let k = 0; k < 4; k++)ctx.fillRect(104 - sp * 5 + k * 2, 6 + sp * 2 - k, 1, 1) }
  if (sunset) { const sy = sky === 1 ? 54 : 76; ctx.fillStyle = sky === 1 ? "#ffe08a" : "#ffb35c"; for (let y = -9; y <= 9; y++) { const hw = Math.floor(Math.sqrt(81 - y * y)); ctx.fillRect(98 - hw, sy + y, hw * 2, 1) } }
  if (sky === 3) { const r3 = seeded(99); for (let i = 0; i < 30; i++) { const x = Math.floor(r3() * W), y = Math.floor(r3() * H); if ((Math.floor(tick / 2) + i) % 5) { ctx.fillStyle = "#fff6d0"; ctx.fillRect(x, y, 1, 1) } } }
  // planet body, light from upper left
  for (let y = -PR - 1; y <= PR + 1; y++) {
    const hw = Math.floor(Math.sqrt(Math.max(0, (PR + 1) * (PR + 1) - y * y)));
    ctx.fillStyle = "#2a1f3a"; ctx.fillRect(PX - hw, PY + y, hw * 2 + 1, 1);
  }
  for (let y = -PR; y <= PR; y++) {
    const hw = Math.floor(Math.sqrt(Math.max(0, PR * PR - y * y)));
    for (let x = -hw; x <= hw; x++) {
      const d = Math.hypot(x + PR * 0.45, y + PR * 0.45) / PR;   // light from upper left, crescent shadow lower right
      ctx.fillStyle = d > 1.2 ? (sunset ? "#a8724e" : "#8f6b4a") : d > 0.7 ? (sunset ? "#d29a64" : "#b8905f") : (sunset ? "#e8b67a" : "#d3ad74");
      ctx.fillRect(PX + x, PY + y, 1, 1);
    }
  }
  ctx.fillStyle = sunset ? "#9c6a48" : "#8c6646";
  CRATERS.forEach(([r, a]) => { const [x, y] = polar(r, a + phi); ctx.fillRect(Math.round(x) - 1, Math.round(y), 3, 1); ctx.fillRect(Math.round(x), Math.round(y) - 1, 1, 1) });
  // things on the planet
  opt.baobabs.slice(0, 6).forEach((od, i) => onPlanet(ctx, od > 2 ? SPR.tree : SPR.sprout, PLACES.baobab[i] + phi));
  [0, 1, 2].forEach(i => {
    const a = PLACES["v" + i] + phi, dirty = !opt.done[i];
    onPlanet(ctx, i === 2 ? SPR.dead : (dirty && tick % 4 < 2 ? SPR.volHot : SPR.vol), a);
    if (dirty) {
      const [x, y] = polar(PR + 6, a);
      for (let k = 0; k < 4; k++) { const p = (tick + k * 4) % 14; ctx.fillStyle = k % 2 ? "#8d8aa8" : "#b9b6cf"; ctx.fillRect(Math.round(x + Math.sin((p + k) / 3) * 2), Math.round(y - p), 2, 2) }
    }
  });
  // the souvenirs live in the glass cabinet now (author's choice, 12/2); a new one is carried there when the prince comes home
  onPlanet(ctx, SPR.cabinet, PLACES.cabinet + phi);
  if (opt.shelf) {
    const k = opt.shelf.p, [cx, cy] = polar(PR + 6, PLACES.cabinet + phi), hx = PX + 4, hy = PY - PR - 9;
    if (k < 0.75) { const f = Math.max(0, (k - 0.4) / 0.35), gx = hx + (cx - hx) * f, gy = hy + (cy - hy) * f - Math.sin(f * Math.PI) * 4; spr(ctx, SPR[opt.shelf.gift], Math.round(gx - 2), Math.round(gy - 3)) }
    else if (tick % 4 < 2) { ctx.fillStyle = "#fff6a8"; ctx.fillRect(Math.round(cx) - 4, Math.round(cy) - 5, 1, 1); ctx.fillRect(Math.round(cx) + 4, Math.round(cy) - 2, 1, 1) }
  }
  // the little wooden sign to the garden, next to the rose (it blinks while plants are thirsty or seeds wait)
  if (opt.sign) { onPlanet(ctx, SPR.sign, PLACES.sign + phi); if (opt.sign === 2 && tick % 6 < 3) { const [x, y] = polar(PR + 9, PLACES.sign + phi); ctx.fillStyle = "#f2c14e"; ctx.fillRect(Math.round(x), Math.round(y), 1, 1) } }
  // ash: a day with no volcano cleared leaves soot on the ground until the first volcano today
  if (opt.ash) { const ra = seeded(5); ctx.fillStyle = "#57525f"; for (let i = 0; i < 40; i++) { const [x, y] = polar(PR - 1 - ra() * 6, ra() * Math.PI * 2 + phi); ctx.fillRect(Math.round(x), Math.round(y), 1 + (i % 2), 1) } }
  // the rose: grows with the streak; a screen, thorns and (at night) the glass globe come from caring for her
  const st = opt.streak, ra = PLACES.rose + phi, love = opt.love;
  if (love >= 3) onPlanet(ctx, SPR.screen, ra + (opt.domeBy ? 0.68 : 0.3));
  if (opt.domeBy) onPlanet(ctx, SPR.dome, ra + 0.35);   // no longer over her, but still hers
  const rose = st === 0 ? SPR.wilt : st < 3 ? SPR.bud : st < 7 ? SPR.rose : SPR.roseBig;
  onPlanet(ctx, love >= 14 && st > 0 ? rose.map((r, j) => j === rose.length - 3 ? r.replace(/\.l/, "Ll").replace(/l\./, "lL") : r) : rose, ra);
  if (opt.dome != null) onPlanet(ctx, SPR.dome, ra, Math.round(opt.dome * 26));
  if (opt.roseHint && tick % 12 < 9) {   // a small "…" bubble: tap her and she will talk
    const [x, y] = polar(PR + 15, ra), X = Math.round(x) + 2, Y = Math.round(y) - 3; ctx.fillStyle = "#fff8e6"; ctx.fillRect(X - 4, Y - 3, 9, 6); ctx.fillRect(X - 5, Y - 2, 11, 4); ctx.fillRect(X - 2, Y + 3, 2, 1); ctx.fillStyle = "#2a1d08"; [-3, 0, 3].forEach(q => ctx.fillRect(X + q, Y, 1, 1));
  }
  // the prince always stands on top; side view while walking, facing the rose while watering
  const moving = walker.dragging || Math.abs(walker.vel) > 0.002;
  let rows, flip = moving && walker.face < 0;
  if (opt.water != null && opt.water > 0.35) { rows = SPR.walk1; flip = false }
  else if (moving || (opt.water != null)) rows = Math.floor(walker.dist / 0.09) % 2 ? SPR.walk2 : SPR.walk1;
  else rows = sky === 3 ? SPR.princeHappy : (tick % 6 < 3 ? SPR.prince : SPR.prince2);
  const c = sprCanvas(rows, flip);
  const hop = opt.jump > 0 ? Math.round(Math.sin(opt.jump / 6 * Math.PI) * 4) : 0;
  const top = PY - PR - c.height + 1 - hop;
  ctx.drawImage(c, PX - Math.floor(c.width / 2), top);
  if (opt.water != null && opt.water > 0.35) {
    const p = opt.water;
    spr(ctx, SPR.wcan, PX + 5, top + 6);
    if (p < 0.85) { ctx.fillStyle = "#8fd3ff"; for (let k = 0; k < 4; k++) { const f = ((p - 0.35) * 6 + k / 4) % 1; ctx.fillRect(PX + 14 + Math.round(f * 2), top + 8 + Math.round(f * 9), 1, 2) } }
    if (p > 0.7) { const [hx, hy] = polar(PR + 12 + (p - 0.7) * 30, ra); ctx.fillStyle = "#ff7a9a"; ctx.fillRect(Math.round(hx) - 1, Math.round(hy), 1, 1); ctx.fillRect(Math.round(hx) + 1, Math.round(hy), 1, 1); ctx.fillRect(Math.round(hx) - 1, Math.round(hy) + 1, 3, 1); ctx.fillRect(Math.round(hx), Math.round(hy) + 2, 1, 1) }
  }
}
function drawIcon(cv, rows, scale) { const ctx = cv.getContext("2d"); ctx.imageSmoothingEnabled = false; ctx.clearRect(0, 0, cv.width, cv.height); spr(ctx, rows, Math.floor((cv.width - rows[0].length * scale) / 2), Math.floor((cv.height - rows.length * scale) / 2), scale) }
/* ---------- 植物 ----------
   Every seed grows its own plant through six stages (soil mound, sprout, leaves, bud, flower, full bloom). The flower's
   shape follows the part of speech (noun round, verb star, adjective bell, adverb daisy); its colour, petal count and
   leaf side come from the word itself, so it never changes. Drawn on a 16 × 24 grid. */
const PETALS = ["#ff8fab", "#f2c14e", "#ff7a5c", "#8fd3ff", "#fff4e0", "#ffb3c0", "#f7dd5a", "#7fd0c8", "#ffa94d", "#e0556e", "#c9e6ff", "#ffd1a8"];
function flowerLook(w) {
  const r = seeded(hashId(w.w.toLowerCase())), c = PETALS[Math.floor(r() * PETALS.length)], p = (w.pos || "").trim();
  return { k: /^v/.test(p) ? "star" : /^adj/.test(p) ? "bell" : /^adv/.test(p) ? "daisy" : "round", c, hi: shadeHex(c, 1.2), lo: shadeHex(c, 0.66), n: 5 + Math.floor(r() * 3), mid: r() < 0.5 ? "#f2c14e" : "#a8734a", leaf: r() < 0.5 ? -1 : 1, t: r() * 6.28 };
}
// o: { soil, droop (answered wrong), dry (thirsty soil), glow (a bud about to open) }
function paintPlant(g, ox, oy, w, st, o = {}) {
  const P = (x, y, c) => { g.fillStyle = c; g.fillRect(ox + x, oy + y, 1, 1) }, f = flowerLook(w), L = "#6cbf7a", D = "#3f8a50";
  const S1 = o.dry ? "#b8905f" : "#7a5236", S2 = o.dry ? "#d3ad74" : "#9c6c46";
  if (o.soil !== false) { [[5, 23], [6, 22], [7, 22], [8, 22], [9, 22], [10, 22], [11, 23]].forEach(([x, y]) => P(x, y, S2)); for (let x = 4; x < 13; x++) P(x, 23, S1) }
  if (st <= 0) { P(8, 21, S2); P(7, 21, S1); P(9, 21, S1); P(8, 20, "#c9a06e"); return }
  const top = st === 1 ? 19 : st === 2 ? 14 : 11, lean = o.droop ? 1 : 0;
  for (let y = top; y < 22; y++) P(8 + (o.droop && y < top + 3 ? 1 : 0), y, y % 3 ? L : D);
  if (st === 1) { P(7, 18 + lean, L); P(6, 17 + lean, L); P(9, 18 + lean, L); P(10, 17 + lean, D); return }
  [[1, 18], [2, 17], [3, 17], [1, 19]].forEach(([a, b]) => P(8 + f.leaf * a, b + lean, b === 17 ? D : L));
  if (st === 2) { [[1, 15], [2, 14], [1, 16]].forEach(([a, b]) => P(8 - f.leaf * a, b + lean, L)); P(8, 13, L); return }
  [[1, 15], [2, 14]].forEach(([a, b]) => P(8 - f.leaf * a, b, D));
  if (st === 3) {
    const bx = 8 + lean;
    if (o.glow) [[bx - 2, 8], [bx + 2, 8], [bx, 5], [bx - 2, 10], [bx + 2, 10]].forEach(([x, y]) => P(x, y, "#fff6a8"));
    P(bx, 8, f.c); P(bx, 9, f.c); P(bx - 1, 9, f.lo); P(bx + 1, 9, f.hi); P(bx, 10, L); P(bx - 1, 10, D); P(bx + 1, 10, D); P(bx, 7, f.hi); return;
  }
  const cx = 8 + lean, cy = 6 + lean;
  if (f.k === "round") {
    for (let i = 0; i < f.n; i++) { const a = f.t + i * 6.283 / f.n, x = cx + Math.round(Math.cos(a) * 3.6), y = cy + Math.round(Math.sin(a) * 3.6); [[0, 0, f.c], [1, 0, f.c], [-1, 0, f.lo], [0, 1, f.lo], [0, -1, f.hi], [1, -1, f.hi], [1, 1, f.c], [-1, -1, f.c]].forEach(([dx, dy, c]) => P(x + dx, y + dy, c)) }
    [[0, 0], [1, 0], [0, 1], [1, 1], [-1, 0], [0, -1]].forEach(([dx, dy]) => P(cx + dx, cy + dy, f.mid)); P(cx, cy, "#fff2c4");
  } else if (f.k === "star") {
    for (let i = 0; i < f.n; i++) { const a = f.t + i * 6.283 / f.n; for (let d = 1; d <= 5; d++) { const x = cx + Math.round(Math.cos(a) * d), y = cy + Math.round(Math.sin(a) * d); P(x, y, d === 5 ? f.lo : d < 3 ? f.hi : f.c); if (d === 3) P(x + Math.round(Math.cos(a + 1.57)), y + Math.round(Math.sin(a + 1.57)), f.c) } }
    P(cx, cy, f.mid); P(cx + 1, cy, f.mid);
  } else if (f.k === "daisy") {
    for (let i = 0; i < f.n * 2; i++) { const a = f.t + i * 3.1416 / f.n; for (let d = 2; d <= 5; d++) P(cx + Math.round(Math.cos(a) * d), cy + Math.round(Math.sin(a) * d), d === 5 ? f.lo : f.c) }
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) P(cx + dx, cy + dy, (dx + dy) % 2 ? f.mid : shadeHex(f.mid, 0.8));
  } else {
    for (let y = 3; y < 11; y++) P(8, y, L); P(9, 2, L); P(10, 2, L);
    ["..hhhh..", ".hcccch.", "hcccccch", "hccccccl", "cccccccl", "cccccccl", "ccllccll", "l.c.l.c."].forEach((r, j) => [...r].forEach((ch, i) => { if (ch !== ".") P(4 + i + lean, 3 + j, ch === "h" ? f.hi : ch === "l" ? f.lo : f.c) })); P(8 + lean, 11, f.mid);
  }
  if (st >= 5) [[1, 1], [15, 3], [2, 10], [14, 9]].forEach(([x, y], i) => P(x, y, i % 2 ? "#fff6a8" : "#ffe9a8"));
}
// the garden-sized plant: 10 × 15, drawn for that size (not shrunk), so it stays shorter than the prince
function paintPlantMid(g, ox, oy, w, st, o = {}) {
  const P = (x, y, c) => { g.fillStyle = c; g.fillRect(ox + x, oy + y, 1, 1) }, f = flowerLook(w), L = "#6cbf7a", D = "#3f8a50";
  const S1 = o.dry ? "#c49c66" : "#6b4a2e", S2 = o.dry ? "#d9b783" : "#8a6040";
  [3, 4, 5, 6].forEach(x => P(x, 13, S2)); for (let x = 2; x < 8; x++) P(x, 14, S1);
  if (st <= 0) { P(4, 12, S2); P(5, 12, S2); P(4, 11, "#c9a06e"); return }
  const lean = o.droop ? 1 : 0, top = st === 1 ? 11 : st === 2 ? 8 : 6;
  for (let y = top; y < 13; y++) P(5 + (o.droop && y < top + 2 ? 1 : 0), y, y % 3 ? L : D);
  if (st === 1) { P(4, 10 + lean, L); P(6, 10 + lean, D); return }
  P(5 + f.leaf, 10 + lean, L); P(5 + f.leaf * 2, 9 + lean, L); P(5 - f.leaf, 11, D);
  if (st === 2) { P(5 - f.leaf, 8 + lean, L); return }
  P(5 - f.leaf, 8, L);
  if (st === 3) {
    const bx = 5 + lean;
    if (o.glow) [[bx - 2, 4], [bx + 2, 4], [bx, 2], [bx - 2, 6], [bx + 2, 6]].forEach(([x, y]) => P(x, y, "#fff6a8"));
    P(bx, 4, f.hi); P(bx, 5, f.c); P(bx - 1, 5, f.lo); P(bx + 1, 5, f.c); return;
  }
  const cx = 5 + lean, cy = 3;
  if (f.k === "round") { [[0, -2], [-2, 0], [2, 0], [0, 2], [-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([dx, dy], i) => P(cx + dx, cy + dy, dy < 0 ? f.hi : dy > 0 ? f.lo : f.c)); P(cx - 1, cy, f.c); P(cx + 1, cy, f.c); P(cx, cy - 1, f.c); P(cx, cy + 1, f.c); P(cx, cy, f.mid) }
  else if (f.k === "star") { for (let i = 0; i < f.n; i++) { const a = f.t + i * 6.283 / f.n; for (let d = 1; d <= 2; d++) P(cx + Math.round(Math.cos(a) * d), cy + Math.round(Math.sin(a) * d), d === 2 ? f.lo : f.c) } P(cx, cy, f.mid) }
  else if (f.k === "daisy") { for (let i = 0; i < 8; i++) { const a = i * 0.785; P(cx + Math.round(Math.cos(a) * 2), cy + Math.round(Math.sin(a) * 2), f.c) } P(cx, cy, f.mid); P(cx + 1, cy, f.mid); P(cx, cy + 1, shadeHex(f.mid, 0.8)) }
  else { P(5, 5, L); P(6, 1, L); [".hh.", "hcch", "ccl.", "c.c."].forEach((r, j) => [...r].forEach((ch, i) => { if (ch !== ".") P(3 + i + lean, 2 + j, ch === "h" ? f.hi : ch === "l" ? f.lo : f.c) })); P(4 + lean, 5, f.mid) }
  if (st >= 5) [[0, 1], [9, 2], [1, 6], [9, 7]].forEach(([x, y], i) => P(x, y, i % 2 ? "#fff6a8" : "#ffe9a8"));
}
const plantCache = new Map();
function plantCanvas(w, st, o = {}, mid) {
  const key = [w.id, st, !!o.droop, !!o.dry, !!o.glow, o.soil !== false, !!mid].join("|");
  if (!plantCache.has(key)) { const c = document.createElement("canvas"); c.width = mid ? 10 : 16; c.height = mid ? 15 : 24; (mid ? paintPlantMid : paintPlant)(c.getContext("2d"), 0, 0, w, st, o); plantCache.set(key, c) }
  return plantCache.get(key);
}
function drawJourney(cv, frac, tick) {
  const ctx = cv.getContext("2d"), w = 128, h = 24; ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = "#0f1430"; ctx.fillRect(0, 0, w, h);
  // one continuous track: dim for the road ahead, and the walked part blends from planet colour to planet colour
  const sx = i => 8 + Math.round(i * 112 / (STOPS.length - 1)), mx = 8 + Math.round(Math.min(1, frac) * 112);
  const mix = (a, b, k) => { const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16); const c = [16, 8, 0].map(sh => Math.round(((pa >> sh) & 255) * (1 - k) + ((pb >> sh) & 255) * k)); return `rgb(${c.join(",")})` };
  // Each stretch between two stops is drawn on its own, so the gaps beside every stop are equal:
  // the walked part is a solid line blending between the two planet colours, the road ahead is evenly spaced dots.
  for (let i = 0; i < STOPS.length - 1; i++) {
    const a = sx(i) + 4, b = sx(i + 1) - (i + 1 === STOPS.length - 1 ? 5 : 4), len = b - a;
    const n = Math.floor(len / 3) + 1, off = Math.floor((len - (n - 1) * 3) / 2);
    for (let x = a; x <= b; x++) {
      const k = (x - sx(i)) / (sx(i + 1) - sx(i));
      if (x <= mx) continue;   // walked part is drawn below, right up against the stops
      else if ((x - a - off) % 3 === 0 && x - a >= off) { ctx.fillStyle = "#39427a"; ctx.fillRect(x, 19, 1, 1) }
    }
  }
  // walked road: one unbroken line touching each stop, from B612 to wherever the prince is now
  for (let x = sx(0) + 3; x <= Math.min(mx, sx(STOPS.length - 1) - 4); x++) {
    const f = (x - 8) / 112 * (STOPS.length - 1), i = Math.min(STOPS.length - 2, Math.floor(f));
    ctx.fillStyle = mix(STOPS[i].col, STOPS[i + 1].col, f - i); ctx.fillRect(x, 19, 1, 1);
  }
  STOPS.forEach((p, i) => {
    const x = sx(i), r = i === 7 ? 3 : 2;
    ctx.fillStyle = frac >= i / (STOPS.length - 1) - 1e-9 ? p.col : "#3a4277";
    for (let y = -r; y <= r; y++) { const hw = Math.floor(Math.sqrt(r * r - y * y + .5)); ctx.fillRect(x - hw, 19 + y, hw * 2 + 1, 1) }
  });
  spr(ctx, Math.floor(tick / 2) % 2 ? SPR.walk2 : SPR.walk1, Math.max(0, Math.min(w - 10, mx - 5)), 3);
}

function shadeHex(hex, f) { const n = parseInt(hex.slice(1), 16); const c = [n >> 16, (n >> 8) & 255, n & 255].map(v => Math.max(0, Math.min(255, Math.round(v * f)))); return "#" + c.map(v => v.toString(16).padStart(2, "0")).join("") }
function drawVisit(cv, stop, tick) {
  const ctx = cv.getContext("2d"); ctx.imageSmoothingEnabled = false;
  const bands = ["#0d1129", "#11163a", "#151b45", "#1a2150", "#20285c", "#262f68"], bh = Math.ceil(H / bands.length);
  bands.forEach((c, b) => { ctx.fillStyle = c; ctx.fillRect(0, b * bh, W, bh) });
  const r1 = seeded(stop.id.length * 13);
  for (let i = 0; i < 60; i++) { const x = Math.floor(r1() * W), y = Math.floor(r1() * H); ctx.fillStyle = (Math.floor(tick / 3) + i) % 9 ? "rgba(200,205,255,.5)" : "#fff"; ctx.fillRect(x, y, 1, 1) }
  // far away: a tiny B612 to fly home to
  ctx.fillStyle = "#c49a68"; for (let y = -3; y <= 3; y++) { const hw = Math.floor(Math.sqrt(9 - y * y + .5)); ctx.fillRect(100 - hw, 14 + y, hw * 2 + 1, 1) }
  const cx = 56, cy = 58, r = 20;
  for (let y = -r - 1; y <= r + 1; y++) { const hw = Math.floor(Math.sqrt(Math.max(0, (r + 1) * (r + 1) - y * y))); ctx.fillStyle = "#1a1430"; ctx.fillRect(cx - hw, cy + y, hw * 2 + 1, 1) }
  for (let y = -r; y <= r; y++) { const hw = Math.floor(Math.sqrt(Math.max(0, r * r - y * y))); for (let x = -hw; x <= hw; x++) { const d = Math.hypot(x + r * .45, y + r * .45) / r; ctx.fillStyle = d > 1.2 ? shadeHex(stop.col, .62) : d > .7 ? shadeHex(stop.col, .82) : stop.col; ctx.fillRect(cx + x, cy + y, 1, 1) } }
  // Visitors stand upright on the top of the little planet (rotated pixel sprites looked crooked).
  const at = (rows, ang) => { const c = sprCanvas(rows), x = cx + r * Math.sin(ang), y = cy - r * Math.cos(ang); ctx.drawImage(c, Math.round(x - c.width / 2), Math.round(y - c.height + 2)) };
  if (stop.id === "b612") { at(SPR.rose, .5); at(SPR.vol, -.6) }
  else {
    if (stop.gift) at(SPR[stop.gift], 0.75);
    at(RESIDENT[stop.id], 0.28);
    at(tick % 6 < 3 ? SPR.walk1 : SPR.walk2, -0.32);
  }
}

/* The prince talks in chiptune babble, not the word-reading voice. */
const ROSE_TALK = ["我才不怕老虎呢，我有四根刺。", "這裡好冷⋯⋯晚上記得幫我蓋玻璃罩。", "你今天有好好背單字嗎？", "我可是全宇宙獨一無二的玫瑰。", "有風！你沒有屏風嗎？", "⋯⋯謝謝你今天來看我。",
  "我的花瓣，今天整理了很久喔。", "你剛剛是不是在看別的地方？", "早安。啊，我還沒睡醒呢。", "火山清乾淨了，空氣好多了。", "你不在的時候，我才沒有無聊。", "聞聞看，我是不是很香？", "那邊那棵小樹苗，要趁小的時候拔喔。", "今天的夕陽，陪我一起看吧。"];
function babble(n) {
  if (!S.settings.sfx) return;
  whenAudio(ac => {
    const t0 = ac.currentTime + 0.02, base = 900 + Math.random() * 200;
    for (let i = 0; i < Math.min(n, 9); i++) {
      const o = ac.createOscillator(), g = ac.createGain(), t = t0 + i * 0.075;
      o.type = "triangle"; o.frequency.setValueAtTime(base * (0.85 + Math.random() * 0.45), t);
      o.frequency.exponentialRampToValueAtTime(base * 1.3, t + 0.05);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
      o.connect(g).connect(ac.destination); o.start(t); o.stop(t + 0.07);
    }
  });
}
// Looking up from Earth, B612 has nothing to do on it, so its lines are its own (author, 12/25).
const LOOK_TALK = ["從地球看，我的星球好小喔", "火山都安靜地睡著了", "我的玫瑰，你今天好嗎？", "信有收到嗎？", "櫃子裡都是朋友送的東西", "等我喔，我每天都會寫信"];
// [line, from which letter on, up to which letter]: what she says follows the letters he has read
const LOOK_ROSE = [["你寫的信，我每一封都有看。"], ["⋯⋯我才沒有在等你呢。"], ["今天的風有點大，不過我有屏風。"], ["你在地球，也要好好背單字喔。"], ["地球的花，有我漂亮嗎？"], ["你那邊是白天，還是晚上？"], ["我今天開得特別好，可惜你沒看到。"], ["候鳥飛過去的時候，我有跟牠們打招呼。"], ["火山很乖，都在睡覺。"], ["你有好好吃飯嗎？我只是問問。"], ["我抬頭看，哪一顆才是地球呢？"], ["記得早點睡，不要背到太晚。"],
  ["晚上好冷⋯⋯還好有玻璃罩。", 0, 3], ["我寄的信，你有收好嗎？", 1], ["我那天真的沒有打扮很久。", 1], ["咳、咳⋯⋯我沒事。", 3, 3],
  ["玻璃罩放在旁邊就好，我想吹吹風。", 4], ["晚上的風涼涼的，很舒服。", 4], ["毛毛蟲今天又胖了一點。", 5], ["不知道蝴蝶是什麼顏色的？", 5], ["風把我的香味帶過去了嗎？", 6], ["我說不喜歡你，都是騙人的。", 7], ["你那麼傻，我也是。", 7], ["我會好好的，你也要幸福喔。", 7]];
function roseLines() { const n = S.letterSeen; return LOOK_ROSE.filter(([, a = 0, b = 7]) => n >= a && n <= b).map(q => q[0]) }
function roseTalks() { return S.roseDays.length >= 7 }
function princeTalk(bubble, who) {
  const look = view === "b612", rose = who === "rose";
  const pool = rose ? (look ? roseLines() : ROSE_TALK) : look ? LOOK_TALK : unlockedStops().flatMap(k => PRINCE_TALK[k] || []);
  let line; do line = pool[Math.floor(Math.random() * pool.length)]; while (line === princeTalk.last && pool.length > 1); princeTalk.last = line;   // never the same line twice in a row
  if (rose && look && !S.settings.roseMet) { S.settings.roseMet = true; save() }
  bubble.textContent = (rose ? "玫瑰：" : "") + line; bubble.hidden = false; if (!rose) jump = 6; babble(line.length);
  clearTimeout(princeTalk.t); princeTalk.t = setTimeout(() => bubble.hidden = true, 2200);
}
let lastTap = { x: 0, y: 0 };
function bindWalk(cv, bubble) {
  let sx = 0, lx = 0, st = 0, moved = 0;
  cv.addEventListener("pointerdown", e => { lastTap = { x: e.clientX, y: e.clientY }; walker.dragging = true; sx = lx = e.clientX; st = performance.now(); moved = 0; cv.setPointerCapture?.(e.pointerId) });
  cv.addEventListener("pointermove", e => {
    if (!walker.dragging) return;
    const dx = e.clientX - lx; lx = e.clientX; moved += Math.abs(dx);
    if (!dx) return;
    const k = 4 / cv.clientWidth;                 // a full swipe across turns the planet about 4 radians
    walker.vel = -dx * k; walker.phi += walker.vel; walker.dist += Math.abs(walker.vel); walker.face = dx > 0 ? 1 : -1;
  });
  const end = () => {
    if (!walker.dragging) return; walker.dragging = false;
    if (moved < 6 && performance.now() - st < 400) {
      walker.vel = 0;
      const r = cv.getBoundingClientRect(), tx = (lastTap.x - r.left) / r.width * W, ty = (lastTap.y - r.top) / r.height * H;
      // a tap on a gold star shows the word it stands for
      let best = null, bd = 6;
      STAR_HIT.forEach(h => { const d = Math.hypot(h.x - tx, h.y - ty); if (d < bd) { bd = d; best = h } });
      if (best && byId(best.id)) {
        const w = byId(best.id); bubble.textContent = "⭐ " + w.w + "　" + w.zh; bubble.hidden = false; sayWord(w);
        clearTimeout(princeTalk.t); princeTalk.t = setTimeout(() => bubble.hidden = true, 2600); return;
      }
      // a tap on the Milky Way picks one of the older stars at random
      if (GALAXY.ids.length && Math.abs(ty - galaxyY(tx)) < 6 && Math.hypot(tx - PX, ty - PY) > PR + 2) {
        const w = byId(GALAXY.ids[Math.floor(Math.random() * GALAXY.ids.length)]);
        if (w) { bubble.textContent = `🌌 銀河裡有 ${GALAXY.ids.length} 顆星，這顆是 ${w.w}　${w.zh}`; bubble.hidden = false; sayWord(w); clearTimeout(princeTalk.t); princeTalk.t = setTimeout(() => bubble.hidden = true, 3200); return }
      }
      // the glass cabinet holds the souvenirs
      if (view === "home" || view === "b612") { const [cx, cy] = polar(PR + 4, PLACES.cabinet + walker.phi); if (Math.hypot(tx - cx, ty - cy) < 7 && Math.cos(PLACES.cabinet + walker.phi) > -0.2) { go("cabinet"); return } }
      // the wooden sign next to the rose leads into the garden
      if ((view === "home" || view === "b612") && hasGarden()) { const [gx, gy] = polar(PR + 4, PLACES.sign + walker.phi); if (Math.hypot(tx - gx, ty - gy) < 7 && Math.cos(PLACES.sign + walker.phi) > -0.2) { go("garden"); return } }
      // once she has warmed up to you (7 waterings), tapping near the rose lets her speak
      const [rx, ry] = polar(PR, PLACES.rose + walker.phi);
      const near = Math.hypot((lastTap.x - r.left) / r.width * W - rx, (lastTap.y - r.top) / r.height * H - ry) < 14;
      princeTalk(bubble, near && roseTalks() && Math.cos(PLACES.rose + walker.phi) > -0.2 ? "rose" : "prince");
    }
  };
  cv.addEventListener("pointerup", end); cv.addEventListener("pointercancel", end);
  cv.addEventListener("keydown", e => {
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); const d = e.key === "ArrowRight" ? 1 : -1; walker.face = d; walker.vel = -d * 0.06 }
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); princeTalk(bubble) }
  });
}

/* ---------- 畫面 ---------- */
const app = document.getElementById("app");
let view = "title", SES = null, tick = 0, anim = null, colFilter = "all", openWord = null, confirmReset = false, confirmDelete = false, lastResult = null, jump = 0;
const VIEWS = { home: renderHome, learn: renderLearn, quiz: renderQuiz, result: renderResult, cards: renderCards, settings: renderSettings, planets: renderPlanets, land: renderLand, fly: renderFly, title: renderTitle, about: renderAbout, banks: renderBanks, sky: renderSky, garden: renderGarden, book: renderBook, cabinet: renderCabinet, station: renderStation, welcome: renderWelcome, auth: renderAuth, reset: renderReset, setup: renderSetup, story: renderStory };   // js/earth-game.js adds the screens of Earth
function go(v) { view = v; render(); window.scrollTo(0, 0) }
function render() {
  cancelAnimationFrame(anim); anim = null; anims.spin = 0;
  ensureToday();
  setTimeout(musicSync, 0);
  app.classList.toggle("cine", ["scene", "fly", "land", "letter"].includes(view));   // little films sit in the middle of the screen (author, 12/26)
  VIEWS[view]();
}
function skyStage() { return S.today.done.filter(Boolean).length }
const anims = { water: null, dome: null, spin: 0, shelf: null };   // spin: the title screen turns the planet by itself
// Soot from a day with no volcano cleared stays until the first volcano of today is cleared.
function ashToday() { const t = today(); return S.sunsets.length > 0 && Math.min(...S.sunsets) < t - 1 && !S.sunsets.includes(t - 1) && !S.today.done.some(Boolean) }
// On B612: within the watering hour, after one volcano. On Earth: a letter to the rose, at any hour, once the day's three things are done (author, 12/28).
function canWater() {
  if (S.roseDays.includes(today()) || S.letterDays.includes(today())) return false;
  return onEarth() ? S.today.done.every(Boolean) : waterHourNow() && S.today.done.some(Boolean);
}
/* The rose's seven letters. They count the letters he has written since this began (letterDays, one a day); the older
   affection (roseDays) is kept and goes on by itself. letterSeen: how many of hers have been opened. */
const LETTER_AT = [1, 3, 6, 10, 15, 21, 28];
function lettersGot() { return LETTER_AT.filter(n => S.letterDays.length >= n).length }
function letterUnread() { return S.letterSeen < lettersGot() }
function tamed() { return lettersGot() === LETTER_AT.length }   // after the last one the number stops; he can still write
function domeOff() { return S.letterSeen >= 4 }   // in the fourth letter she gives up the glass globe: it stays beside her
// Each lit star is one mastered word; the order is fixed so a word keeps its place in the sky.
const STAR_HIT = [];
const BRIGHT_STARS = 30, GALAXY = { ids: [] };
function galaxyY(x) { return 8 + x * 0.58 }
function hashId(id) { let h = 2166136261; for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return ((h >>> 0) % 233280) || 1 }
// newest first: words lit or reviewed most recently are the big stars, the rest go to the Milky Way
function starIds() { return ALL().filter(w => !ws(w.id).g && ws(w.id).s >= STAR_STAGE).sort((a, b) => (ws(b.id).t || 0) - (ws(a.id).t || 0)).map(w => w.id) }
function sceneOpts(sky) {
  const t = today();
  const shelf = anims.shelf ? { gift: anims.shelf.gift, p: Math.min(1, (performance.now() - anims.shelf.t0) / 3600) } : null;
  if (view === "b612") return { sky: skyStage() === 3 ? 3 : 0, jump, shelf: null, ash: false, love: S.roseDays.length, water: null, dome: skyStage() === 3 && !domeOff() ? 0 : null, domeBy: domeOff(), stars: stars(), starIds: starIds(), sign: 1, done: [true, true, true], streak: streak(), baobabs: [], roseHint: roseTalks() && !S.settings.roseMet };   // looking up from Earth: no volcano work here
  const p = anims.water ? Math.min(1, (performance.now() - anims.water.t0) / 3200) : null;
  const d = anims.dome ? Math.max(0, 1 - (performance.now() - anims.dome.t0) / 1800) : (sky === 3 && !domeOff() ? 0 : null);
  return { sky, jump, shelf, domeBy: domeOff(), ash: ashToday(), love: S.roseDays.length, water: p, dome: d, stars: stars(), starIds: starIds(), sign: hasGarden() ? (thirstyIds().length || canPlant() || pendingDrawings().length ? 2 : 1) : 0, done: S.today.done, streak: streak(), baobabs: dueWords().map(w => t - ws(w.id).due).sort((a, b) => b - a) };
}
function startAnim(cv, sunset, journey) {
  let last = 0; const total = ALL().length || 1;
  const frame = () => { drawScene(cv, tick, sceneOpts(sunset)); if (journey) drawJourney(journey, Math.min(1, seenCount() / (LEG * (STOPS.length - 1))), tick) };
  const loop = ts => {
    if (anims.water) {   // walk the rose round to just right of the prince, then pour
      const p = (performance.now() - anims.water.t0) / 3200, target = 0.45 - PLACES.rose;
      if (p < 0.35) { const k = p / 0.35; walker.phi = anims.water.from + (target - anims.water.from) * k; walker.dist += 0.02; walker.face = 1 }
      if (p >= 1) { const done = anims.water.done; anims.water = null; done() }
    }
    if (anims.shelf) {   // turn the planet so the cabinet comes to the prince, then he puts the souvenir on the shelf
      const p = (performance.now() - anims.shelf.t0) / 3600, target = 0.35 - PLACES.cabinet;
      if (p < 0.4) { const k = p / 0.4; walker.phi = anims.shelf.from + (target - anims.shelf.from) * k; walker.dist += 0.02; walker.face = -1 }
      if (p >= 1) { const done = anims.shelf.done; anims.shelf = null; done() }
    }
    if (anims.dome && performance.now() - anims.dome.t0 > 1900) anims.dome = null;
    if (anims.spin && !walker.dragging) { walker.phi -= anims.spin; walker.dist += anims.spin; walker.face = 1 }
    const moving = walker.dragging || Math.abs(walker.vel) > 0.002 || anims.water || anims.dome || anims.spin || anims.shelf;
    if (!walker.dragging && moving) { walker.phi += walker.vel; walker.dist += Math.abs(walker.vel); walker.vel *= 0.93 }
    else if (!walker.dragging) walker.vel = 0;
    if (ts - last > 125) { tick++; if (jump > 0) jump--; last = ts; frame() }
    else if (moving) drawScene(cv, tick, sceneOpts(sunset));
    anim = requestAnimationFrame(loop);
  };
  frame();
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) anim = requestAnimationFrame(loop);
}
function isAndroid() { return /android/i.test(navigator.userAgent) }
function isStandalone() { return window.navigator.standalone === true || matchMedia("(display-mode: standalone)").matches }

// a round left halfway is finished first, so the squares on the home screen always stand for whole rounds of 20
function deadRound() {
  const n = Math.min(ROUND - S.today.rv[2] % ROUND, reviewLeft(2)), few = dueWords().length < 10 && S.today.dq <= 15, list = pickTrees(n).map(id => ({ id, mode: "srs" }));
  if (few && list.length < n) {   // hardly anything is due: go over today's new words once more
    const learned = [...S.today.v1, ...S.today.v2].filter(id => ws(id).seen && !ws(id).g && !list.some(d => d.id === id));
    const extra = learned.length ? learned : ALL().filter(w => ws(w.id).seen && !ws(w.id).g && ws(w.id).s < STAR_STAGE && !list.some(d => d.id === w.id)).map(w => w.id);
    shuffle(extra).slice(0, n - list.length).forEach(id => list.push({ id, mode: "practice" }));
  }
  return list;
}

// The converter opens from the hidden address #station (until step 2 puts a button in Settings), both when the page
// loads with it and when it is typed into an open page.
// #station opens the transfer station, #line the page that links LINE (the button in the bot's welcome card)
function openFromHash() { const v = { "#station": "station", "#line": "line" }[location.hash]; if (!v || !VIEWS[v]) return false; history.replaceState(null, "", location.pathname + location.search); go(v); return true }
window.addEventListener("hashchange", () => { if (!["title", "welcome", "auth", "reset", "setup", "story", "learn", "quiz"].includes(view)) openFromHash() });
// the lower part of both home screens: next word bank, notes, backup and install reminders, the three big buttons
function homeFoot() {
  const showInstall = !isStandalone() && !S.installHidden;
  return `${bankProgress(bankId()).done ? `<button class="btn gold center" id="nextBank">${bankIcon(bankId())} ${bankById(bankId()).star}完整亮起了！要不要選下一個單字庫？</button>` : ""}
  <p class="note">${onEarth() ? "每件事每天做一次，午夜會重新開始；沒做的不會留到明天。" : "每座火山每天只能清一次，午夜會重新冒煙；沒清的機會不會留到明天。"}</p>
  ${needBackup() ? `<div class="install" id="bk">
    <b>試玩的進度只存在這支手機裡</b>
    <span class="note">註冊之後，進度會自動存到雲端，換手機也不會不見。不想註冊的話，可以先複製備份碼存到備忘錄。</span>
    <div class="row" style="justify-content:flex-start;gap:8px;flex-wrap:wrap"><button class="btn small" id="bkUp">註冊並保存進度</button><button class="btn small" id="bkCopy">複製備份碼</button></div>
  </div>` : ""}
  ${showInstall ? `<div class="install">
    <div class="row"><b>把 B612 放到手機主畫面</b><button class="btn small" id="hideInstall" aria-label="不再顯示">✕</button></div>
    ${isAndroid() ? `<span>用 Chrome 打開這個網站 → 點右上角「⋮」→「加到主畫面」（有些手機叫「安裝應用程式」）。之後點主畫面上的圖示就能打開 B612。</span>`
      : `<span>用 Safari 打開這個網站 → 點下方「分享」→「加入主畫面」。之後點主畫面上的圖示就能打開 B612。</span>
    <span class="note">如果看到「以網頁 App 打開」的選項，請把它關掉，音樂和發音才會正常。</span>`}
  </div>` : ""}
  <nav class="nav">
    <button class="btn" data-go="cards">星空圖鑑</button>
    <button class="btn" data-go="sky">✦ 星座</button>
    <button class="btn" data-go="settings">設定</button>
  </nav>`;
}
function bindHomeFoot() {
  app.querySelectorAll("[data-go]").forEach(b => b.onclick = () => go(b.dataset.go));
  const bk = document.getElementById("bkCopy"); if (bk) bk.onclick = () => copyBackup(() => renderHome());
  const bu = document.getElementById("bkUp"); if (bu) bu.onclick = () => { authMode = "up"; go("auth") };
  const nb = document.getElementById("nextBank"); if (nb) nb.onclick = () => go("banks");
  paintBankIcons();
  const hi = document.getElementById("hideInstall"); if (hi) hi.onclick = () => { S.installHidden = true; save(); renderHome() };
}
/* What the home screen shows today. The rules are the same on B612 and on Earth; only the words change
   (volcano → stretch of road, baobab → faded footprint). */
function homeData() {
  const E = onEarth(), T = S.today, due = dueWords().length, st = streak(), nStars = stars(), total = ALL().length, anySeen = ALL().some(w => ws(w.id).seen);
  const garden = hasGarden(), thirsty = garden ? thirstyIds().length : 0;
  const allDone = T.done.every(Boolean);
  const pull = T.done[2] ? 0 : Math.min(due, reviewLeft(2));   // baobabs the dead volcano still wants today
  // today's rounds of the dead volcano: one square each, lit when that round is finished; gone once it is cleared (author, 12/22)
  const did = (T.rv || [])[2] || 0, rounds = Math.ceil((did + pull) / ROUND), lit = Math.floor(did / ROUND);
  const cells = pull && rounds > 1 ? `<span class="cells" role="img" aria-label="今天 ${rounds} 回，清好 ${lit} 回">${Array.from({ length: rounds }, (_, i) => `<i${i < lit ? ' class="on"' : ""}></i>`).join("")}</span>` : "";
  const newText = k => {
    const v = k ? T.v2 : T.v1, left = newLeft(k).length;
    if (!v.length) return due ? `新字都學完了，${E ? "改成找" : "改成拔"} ${Math.min(due, reviewLeft(k))} ${E ? "個變淡的腳印" : "棵猴麵包樹"}` : "新字都學完了，隨機練習";
    return `${volLabel(v)} · ${left && left < v.length ? `還剩 ${left} 個新單字` : `新單字 ${v.length} 個`}`;
  };
  const vols = [
    { t: E ? "今天的路 · 第一段" : "活火山 · 第一座", s: newText(0), lock: false },
    { t: E ? "今天的路 · 第二段" : "活火山 · 第二座", s: newText(1), lock: !T.done[0] },
    { t: E ? "回頭找腳印" : "死火山", s: T.done[2] ? (E ? "今天的腳印都踩清楚了" : "今天的份拔完了") : pull ? (E ? `${did ? "還有" : "今天有"} ${pull} 個腳印變淡了` : `${did ? "還剩" : "今天要拔"} ${pull} 棵猴麵包樹`) : "今天學過的字再考一次", lock: !anySeen, cells, tag: did && rounds > 1 ? `${lit} / ${rounds} 回` : "" },
  ];
  return { T, due, st, nStars, garden, thirsty, allDone, pull, vols };
}
function renderHome() {
  if (openFromHash()) return;
  if (onEarth()) { lookHome = false; renderEarth(); return }
  const { T, due, st, nStars, garden, thirsty, allDone, pull, vols } = homeData(), pend = pendingLanding();
  const wh = S.settings.waterHour, nx = nextStop(), water = canWater();
  const line = ashToday() ? "昨天火山沒有清，星球上積了一層煙灰。清完第一座火山就會乾淨。"
    : water ? `現在是澆水時間（${wh}:00–${wh}:59），去幫玫瑰澆水吧。`
    : allDone ? "三座火山都清好了，玫瑰蓋上了玻璃罩，晚安。"
    : dayQuote();
  app.innerHTML = `
  <header class="top">
    <div class="logo">B612<small>單字星球 · ${esc(currentDeck())}</small></div>
    <div class="hdr-r"><button class="mbtn ${S.settings.music ? "" : "off"}" id="mbtn" aria-label="背景音樂" aria-pressed="${S.settings.music}">${noteSvg()}</button>
    ${daysLeft() != null ? `<div class="count">距離考試 ${examLabel()}<b>${daysLeft()} 天</b></div>` : `<div class="count">連續<b>${st} 天</b></div>`}</div>
  </header>
  <div class="stage">
    <canvas class="scene" id="scene" width="${W}" height="${H}" tabindex="0" role="img" aria-label="B612 星球：小王子、玫瑰、三座火山${due ? `和 ${due} 棵猴麵包樹` : ""}，天上有 ${nStars} 顆點亮的星星。左右滑動可以繞著星球走，點一下小王子會說話"></canvas>
    <p class="bubble" id="bubble" hidden></p>
    <span class="hint">← 左右滑動繞星球 →</span>
    <span class="skycount" title="每一顆金色星星是一個馴養熟的單字，點它看是哪個字">⭐ 已點亮 ${nStars} 顆</span>
  </div>
  <p class="line">${esc(line)}</p>
  <button class="journey" id="journeyBtn" aria-label="打開星球之旅">
    <canvas id="journey" width="128" height="24" aria-hidden="true"></canvas>
    <span class="lbl"><span>B612</span><span>${nx ? `下一站：${esc(nx.stop.name)} · 還差 ${nx.left} 字` : "可以出發去地球了"}</span><span>地球</span></span>
  </button>
  <div class="chips">
    <span class="chip"><i style="background:var(--rose)"></i>玫瑰連續<b>${st} 天</b></span>
    <span class="chip"><i style="background:var(--gold)"></i>點亮星星<b>${nStars}</b></span>
    <span class="chip"><i style="background:var(--leaf)"></i>${pull ? `今天要拔<b>${pull}</b>${due > pull ? `<small>共 ${due} 棵</small>` : ""}` : `猴麵包樹<b>${due}</b>`}</span>
    <span class="chip"><i style="background:var(--ember)"></i>看過夕陽<b>${S.sunsets.length} 次</b></span>
    <span class="chip"><i style="background:#ff8fab"></i>玫瑰好感<b>${S.roseDays.length}</b></span>
    <button class="chip" id="cabChip"><i style="background:#9b72cf"></i>紀念物<b>${planetsSeen()} / 6</b></button>
  </div>
  ${pend ? `<button class="btn gold center" id="goNext">${pend === "e-land" ? "準備好了，出發去地球 ▸" : "出發，前往新的星球 ▸"}</button>` : ""}
  ${water ? `<button class="btn gold center" id="waterBtn">💧 幫玫瑰澆水</button>` : ""}
  <div class="list">
    ${vols.map((v, i) => `<button class="btn vol" data-vol="${i}" ${v.lock || T.done[i] ? "disabled" : ""}>
      <canvas width="24" height="14" style="width:48px;height:28px" data-icon="${i}"></canvas>
      <span><span class="t">${v.t}</span><br><span class="s">${esc(v.s)}</span>${v.cells || ""}</span>
      <span class="tag ${T.done[i] ? "clean" : v.lock ? "lock" : "smoke"}">${T.done[i] ? "已清理" : v.lock ? (i === 1 ? "先清第一座" : "先學新字") : v.tag || "冒煙中"}</span>
    </button>`).join("")}
    ${bonusIds().length ? `<button class="btn vol" data-vol="4">
      <canvas width="24" height="14" style="width:48px;height:28px" data-icon="4"></canvas>
      <span><span class="t">加碼 · 讀完 ${esc(deckTitle(byId(bonusIds()[0]).deck))}</span><br><span class="s">這個單元還剩 ${bonusIds().length} 個字（可選）；沒清的話明天會跟下一個單元一起平分</span></span>
      <span class="tag smoke">可選</span></button>` : ""}
    ${due > pull ? `<button class="btn vol" data-vol="3">
      <canvas width="24" height="14" style="width:48px;height:28px" data-icon="3"></canvas>
      <span><span class="t">多拔幾棵猴麵包樹</span><br><span class="s">想多練再拔，每次 15 棵</span></span>
      <span class="tag clean">加碼</span></button>` : ""}
    ${garden ? `<button class="btn vol seed" id="gardenBtn">
      <canvas width="24" height="14" style="width:48px;height:28px" data-icon="5"></canvas>
      <span><span class="t">花園</span><br><span class="s">${gardenEmpty() ? "風還沒有把種子吹來" : thirsty ? `${thirsty} 株口渴了，去澆水吧` : canPlant() ? `種子袋還有 ${bagIds().length} 顆，今天可以種 ${canPlant()} 顆` : `${growingIds().length} 株在慢慢長大`}</span></span>
      <span class="tag ${thirsty || canPlant() ? "smoke" : gardenEmpty() ? "lock" : "clean"}">${gardenEmpty() ? "等風來" : thirsty ? "口渴" : canPlant() ? "可播種" : "照顧好了"}</span></button>` : ""}
  </div>
  ${homeFoot()}`;
  const cv = document.getElementById("scene");
  if (S.shelfNew && !anims.shelf) {
    const gift = S.shelfNew, stop = STOPS.find(x => x.gift === gift);
    anims.shelf = { t0: performance.now() + 400, gift, from: walker.phi, done: () => { S.shelfNew = null; save(); toast(`「${stop ? stop.giftName : "紀念物"}」放上櫃子了`, 2600) } };
  }
  startAnim(cv, skyStage(), document.getElementById("journey"));
  document.getElementById("journeyBtn").onclick = () => go("planets");
  document.getElementById("mbtn").onclick = () => { S.settings.music = !S.settings.music; saveMusic(); unlockAudio(); musicSync(); toast(S.settings.music ? "背景音樂開啟" : "背景音樂關閉", 1400) };
  bindWalk(cv, document.getElementById("bubble"));
  const wb = document.getElementById("waterBtn");
  if (wb) wb.onclick = () => {
    if (anims.water) return; wb.disabled = true; window.scrollTo({ top: 0, behavior: "smooth" });
    anims.water = { t0: performance.now(), from: walker.phi, done: () => {
      if (!S.roseDays.includes(today())) S.roseDays.push(today());
      save(); const n = S.roseDays.length;
      const gift = n === 3 ? "玫瑰旁邊多了一面屏風！" : n === 7 ? "玫瑰開始會說話了，點她看看！" : n === 14 ? "玫瑰長出了四根刺！" : n === 21 ? "玫瑰願意原諒你一次沒回來！" : "";
      toast(`玫瑰好感 +1（共 ${n}）${gift ? "　" + gift : ""}`, 3200); renderHome();
    } };
    babble(5);
  };
  app.querySelectorAll("[data-icon]").forEach(c => { const i = +c.dataset.icon; drawIcon(c, i === 5 ? SPR.sign : i === 3 ? SPR.tree : i === 2 ? SPR.dead : SPR.volHot, 2) });
  app.querySelectorAll("[data-vol]").forEach(b => b.onclick = () => startSession(+b.dataset.vol));
  const gb = document.getElementById("gardenBtn"); if (gb) gb.onclick = () => go("garden");
  document.getElementById("cabChip").onclick = () => go("cabinet");
  const gn = document.getElementById("goNext"); if (gn) gn.onclick = () => goLanding(pend);
  bindHomeFoot();
}

/* ---------- 清火山（一回合） ---------- */
function deckTitle(id) { const d = DECKS.find(d => d.id === id); return d ? d.title.split(" · ")[0] : "我的單字" }
// After both new-word volcanoes, if today's unit still has words left, offer them so tomorrow starts on a fresh unit.
function bonusIds() { return [] }   // the 加碼 volcano was retired on 2026-12-01
function startSession(kind) {
  const T = S.today;
  SES = { kind, first: {}, retries: {}, right: 0, wrong: 0, newStars: 0, newFlowers: 0, combo: 0, best: 0, mode: {}, q: [], cur: null, answered: false, order: [], before: {} };
  // garden: 5 plant new seeds (at most 10 a day, only into free plots) · 6 water the thirsty plants · 7 talk to the seeds (practice)
  if (kind < 2 || kind === 4 || kind === 5) {
    const ids = (kind < 2 ? newLeft(kind) : kind === 5 ? bagIds().slice(0, canPlant()) : bonusIds()).filter(id => kind === 5 || !ws(id).g);
    if (ids.length) {
      ids.forEach(id => { SES.mode[id] = "new"; const x = ws(id); SES.before[id] = { s: x.s, seen: !!x.seen, drawn: x.drawn || 0, lw: !!x.lw } });
      SES.chunks = []; for (let i = 0; i < ids.length; i += 5) SES.chunks.push(ids.slice(i, i + 5));
      SES.ci = 0; SES.li = 0; SES.total = ids.length;
      view = "learn"; render(); return;
    }
    if (kind === 5) { finishSession(); return }
    if (kind < 2 && (kind ? T.v2 : T.v1).some(id => !ws(id).g)) { finishSession(); return }   // left after the very last new word
    // no new words left in this bank: clear baobabs here too, or practise at random when nothing is due
    const n = reviewLeft(kind), trees = pickTrees(n);
    const pool = trees.length || !n ? trees : shuffle(ALL().filter(w => ws(w.id).seen && !ws(w.id).g).map(w => w.id)).slice(0, Math.min(n, 15));
    pool.forEach(id => SES.mode[id] = ws(id).due <= today() ? "srs" : "practice");
    SES.q = pool; SES.total = pool.length;
  } else {
    const list = kind === 6 ? thirstyIds().map(id => ({ id, mode: "srs" })) : kind === 7 ? shuffle(gardenWords().map(w => w.id)).slice(0, 15).map(id => ({ id, mode: "practice" })) : kind === 2 ? deadRound() : dueWords().sort((a, b) => ws(a.id).due - ws(b.id).due).slice(0, 15).map(w => ({ id: w.id, mode: "srs" }));
    list.forEach(x => SES.mode[x.id] = x.mode);
    SES.q = shuffle(list.map(x => x.id)); SES.total = SES.q.length;
  }
  Object.keys(SES.mode).forEach(id => { const x = ws(id); SES.before[id] = { s: x.s, seen: !!x.seen, drawn: x.drawn || 0, lw: !!x.lw } });
  if (!SES.q.length) { finishSession(); return }
  nextQ();
}
// leaving a garden session goes back to the garden; leaving a volcano goes back to B612
function quitSession() {
  stopSpeech();
  if (SES && SES.kind < 3 && Object.values(SES.mode)[0] !== "new" && SES.order.length && !reviewLeft(SES.kind)) { finishSession(); return }   // only re-asks were left
  const back = SES && SES.kind >= 5 ? "garden" : "home"; SES = null; go(back);
}
function topBar(done, total, label) {
  const prog = Math.round(done / Math.max(1, total) * 100);
  return `<div class="qtop">
    <button class="btn small" id="quit" aria-label="回到星球">✕</button>
    <div class="bar" role="progressbar" aria-label="${label}" aria-valuenow="${prog}" aria-valuemin="0" aria-valuemax="100"><span style="width:${prog}%"></span></div>
    <span class="combo" id="combo">${SES.combo >= 3 ? "連擊×" + SES.combo : `<span class="note en">${done}/${total}</span>`}</span>
  </div>`;
}
function renderLearn() {
  const chunk = SES.chunks[SES.ci], id = chunk[SES.li], w = byId(id);
  const seenSoFar = SES.chunks.slice(0, SES.ci).flat().length + SES.li;
  app.innerHTML = `
  ${topBar(seenSoFar, SES.total, "新單字進度")}
  <p class="prompt">新朋友 ${SES.li + 1}/${chunk.length} · 先認識，等一下就考這 ${chunk.length} 個</p>
  <article class="card enter">
    <div class="row"><button class="word" id="w" lang="en">${esc(w.w)}</button><button class="speak" id="say" aria-label="播放發音">${speakerSvg()}</button></div>
    <span class="pos">${esc(w.pos)}</span>
    <p class="zh">${esc(w.zh)}</p>
    ${exHtml(w)}
    ${w.tip ? `<div class="tip"><span class="lab">記憶小技巧</span>${esc(w.tip)}</div>` : ""}
  </article>
  <button class="btn gold center stay" id="next">${SES.li < chunk.length - 1 ? "認識了，下一個" : SES.kind === 5 ? "認識了，種下去" : onEarth() ? "認識了，往前走" : "認識了，開始清火山"}</button>`;
  document.getElementById("say").onclick = () => sayWord(w);
  document.getElementById("w").onclick = () => sayWord(w);
  bindEx(app);
  document.getElementById("quit").onclick = quitSession;
  document.getElementById("next").onclick = () => {
    if (SES.li < chunk.length - 1) { SES.li++; renderLearn() }
    else { SES.q = shuffle(chunk); nextQ() }
  };
  fitWords();
  sayWord(w);
}
/* Cloze and word-family questions use the word's own example sentence with the word blanked out.
   They only appear in reviews: first meet a word, then learn to use it. */
const FAMILIES = window.B612_FAMILIES || {};
function blankIn(sentence, form) {
  const m = sentence && new RegExp("\\b" + form.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\b", "i").exec(sentence);
  return m ? { before: sentence.slice(0, m.index), word: m[0], after: sentence.slice(m.index + m[0].length) } : null;
}
function plural(w) { return /(s|x|ch|sh)$/.test(w) ? w + "es" : /[^aeiou]y$/.test(w) ? w.slice(0, -1) + "ies" : w + "s" }
function clozeFor(w) {
  if (!w.ex || /\s/.test(w.w)) return null;
  const b = blankIn(w.ex, w.w); if (b) return { blank: b, form: f => f };
  if (/^n\./.test(w.pos)) { const p = blankIn(w.ex, plural(w.w)); if (p) return { blank: p, form: plural } }
  return null;
}
/* Two answers that mean nearly the same thing make a question unfair, so such words never share a question:
   the same Chinese characters in both meanings, a group in ZH_NEAR, or a close pair in data/similar.js. */
const ZH_NEAR = ["可能 也許 預期 大概 潛在 未來", "重要 主要 關鍵 必要 首要 不可或缺 核心", "增加 上升 成長 提高 增強 擴大 擴張 擴充 提升", "減少 降低 下降 縮減 削減 衰退 減輕 緩和 緩解",
  "立刻 立即 馬上 迅速 快速 即時 很快 趕快", "員工 職員 人員 同事 工作人員 人事", "主管 經理 老闆 上司 監督 管理 負責人 董事 高層", "顧客 客戶 客人 消費者 買家", "開始 啟動 著手 發起 創立 設立 成立 建立 創辦",
  "結束 終止 完成 停止 中止 取消 終結", "費用 花費 支出 成本 開銷 價格 收費 票價 車資 款項", "收入 薪水 薪資 工資 收益 利潤 營收 獲利 所得", "合約 契約 協議 協定", "檢查 檢驗 審查 視察 調查 檢視 查看 評估 評價 審核",
  "展示 顯示 呈現 示範 證明 表明 說明 解釋 展覽", "幫助 協助 援助 支援 支持 輔助", "足夠 充足 充分 大量 豐富 充裕 許多 相當多", "很大 相當 可觀 顯著 明顯 重大 大幅 巨大 引人注目", "便宜 平價 負擔得起 經濟實惠 節省 節約", "昂貴 貴的 高價",
  "同意 批准 許可 允許 准許 核准 認可 贊成 授權", "拒絕 否決 回絕 婉拒 駁回 反對", "通知 告知 宣布 公告 公布 發表", "要求 請求 需要 需求 必須", "申請 應徵 報名 登記 註冊 求職", "雇用 聘用 錄用 任命 指派 招募 指定 分配 分派 委派",
  "修理 維修 修復 整修 翻新 修繕 保養 維護 改建", "損壞 損害 毀損 故障 破壞 傷害 有瑕疵 缺陷", "延期 延後 延誤 延遲 推遲 耽擱 延長", "參加 參與 出席 加入 與會", "會議 大會 研討會 集會 座談會", "目標 目的 宗旨 意圖 打算",
  "通常 一般 往往 經常 時常 頻繁 定期 規律", "幾乎 將近 大約 接近 差不多", "分開 個別 各自 單獨", "準確 精確 正確 確切 明確", "仔細 小心 謹慎 慎重 徹底 周到", "優秀 傑出 出色 卓越 優異 非凡", "熟練 擅長 精通 專業 有造詣 專家 老練",
  "替換 取代 代替 更換 交換 替代", "獲得 得到 取得 贏得 收到 領取", "保證 確保 擔保 保固 保險", "運送 運輸 配送 寄送 貨運 遞送 交付 出貨", "包裹 行李 包裝", "住宿 住處 居民 住所 居住", "旅行 旅程 行程 遊覽 觀光 短程旅行", "遵守 遵循 遵從 服從 依照",
  "處理 應付 解決 對付", "有效 有用 有效率 效率", "改善 改進 改良 增進 升級", "改變 變更 修改 修正 修訂 更改 調整 轉換", "適合 合適 適當 恰當 適宜", "滿意 滿足 滿足感 高興 開心", "建議 提議 推薦 忠告 勸告 提案", "預測 預料 預期 預見 期待 預計",
  "暫時 臨時 短暫 暫定", "永久 持久 長期 耐用", "有名 著名 知名 聲譽 名聲", "災害 污染 環境 生態", "投資 股票 基金 資金 資產", "貸款 借款 債務 抵押 借", "折扣 優惠 特價 降價 折價", "庫存 存貨 貨物 商品 產品 貨品", "工廠 製造 生產 組裝 廠商",
  "附上 附加 貼上 隨信附", "合作 協力 共同 協同", "競爭 對手 比賽", "責任 義務 職責 負責", "資格 合格 有資格 證書 證照 執照", "缺乏 不足 短缺 缺少 欠缺", "剩餘 剩下 其餘 過剩 過多 多餘 超過", "複雜 精密 精緻", "簡短 簡潔 扼要 簡略"].map(g => g.split(" "));
const ZH_WEAK = new Set(["的人", "某人", "某物", "使人", "人的", "有人", "事物", "一個", "進行", "東西", "事情", "地的"]);
const zhKeyCache = new Map();
function zhKeys(zh) {
  if (zhKeyCache.has(zh)) return zhKeyCache.get(zh);
  const plain = zh.replace(/（[^）]*）/g, "；"), parts = plain.split(/[^\u4e00-\u9fff]+/).map(p => p.replace(/[的地]$/, "")).filter(Boolean), keys = new Set();
  parts.forEach(p => { if (p.length === 1) keys.add(p); for (let i = 0; i + 1 < p.length; i++) { const b = p.slice(i, i + 2); if (!ZH_WEAK.has(b)) keys.add(b) } });
  ZH_NEAR.forEach((g, i) => { if (g.some(t => plain.includes(t))) keys.add("#" + i) });
  zhKeyCache.set(zh, keys); return keys;
}
const SIMILAR = new Set(Object.entries(window.B612_SIMILAR || {}).flatMap(([a, bs]) => bs.split(" ").map(b => a + "|" + b)));
function tooClose(a, b) {
  const x = a.w.toLowerCase(), y = b.w.toLowerCase();
  if (SIMILAR.has(x + "|" + y) || SIMILAR.has(y + "|" + x)) return true;
  const ka = zhKeys(a.zh), kb = zhKeys(b.zh);
  return [...ka].some(k => kb.has(k));
}
function makeQ(id) {
  const w = byId(id), mode = SES.mode[id];
  let types = mode === "new" ? ["en2zh", "en2zh", "zh2en"] : ["en2zh", "ear2zh", "zh2en"];
  const cz = mode !== "new" ? clozeFor(w) : null, fam = mode !== "new" && FAMILIES[w.w.toLowerCase()] && blankIn(w.ex, w.w);
  if (cz) types = types.concat(["cloze", "cloze"]);
  if (fam) types = types.concat(["family", "family"]);
  const type = types[Math.floor(Math.random() * types.length)];
  if (type === "family") {
    const opts = shuffle([{ w: w.w, pos: w.pos, zh: w.zh, self: true }, ...FAMILIES[w.w.toLowerCase()].map(([f, p, z]) => ({ w: f, pos: p, zh: z }))]);
    return { id, type, opts, ans: opts.findIndex(o => o.self), blank: fam };
  }
  const others = ALL().filter(x => x.id !== id && x.zh !== w.zh && x.w.toLowerCase() !== w.w.toLowerCase() && !/\s/.test(x.w) && !tooClose(w, x));
  const same = shuffle(others.filter(x => x.pos === w.pos)), diff = shuffle(others.filter(x => x.pos !== w.pos));
  if (type === "cloze") {
    const ds = same.filter(x => !blankIn(w.ex, x.w)).concat(diff).slice(0, 3);
    const opts = shuffle([w, ...ds]).map(o => ({ w: cz.form(o.w), pos: o.pos, zh: o.zh, self: o === w }));
    return { id, type, opts, ans: opts.findIndex(o => o.self), blank: cz.blank };
  }
  const opts = shuffle([w, ...same.concat(diff).slice(0, 3)]);
  return { id, type, opts, ans: opts.indexOf(w) };
}
function nextQ() {
  stopSpeech();
  if (!SES.q.length) {
    if (SES.chunks && SES.ci < SES.chunks.length - 1) { SES.ci++; SES.li = 0; view = "learn"; render(); return }
    finishSession(); return;
  }
  SES.cur = makeQ(SES.q.shift()); SES.answered = false; view = "quiz"; render();
}
function renderQuiz() {
  const q = SES.cur, w = byId(q.id), x = ws(q.id);
  const prompts = { en2zh: "這個字是什麼意思？", ear2zh: "聽聽看，這是什麼意思？", zh2en: "哪一個英文是這個意思？", cloze: "克漏字：空格填哪個字？", family: "詞性題：空格要用哪一種形式？" };
  const enOpts = q.type === "zh2en" || q.type === "cloze" || q.type === "family";
  app.innerHTML = `
  ${topBar(Object.keys(SES.first).length, SES.total, onEarth() ? "今天的進度" : "火山清理進度")}
  <p class="prompt">${x.wr >= 3 ? "頑固單字出沒！ " : ""}${prompts[q.type]}</p>
  <article class="card enter" id="qcard">
    ${q.type === "en2zh" ? `<div class="row"><button class="word" id="w" lang="en">${esc(w.w)}</button><button class="speak" id="say" aria-label="播放發音">${speakerSvg()}</button></div><span class="pos">${esc(w.pos)}</span>` : ""}
    ${q.type === "ear2zh" ? `<button class="speak big" id="say" aria-label="播放發音">${speakerSvg(2)}</button><p class="note center">點喇叭可以重聽</p>` : ""}
    ${q.type === "zh2en" ? `<p class="zh" style="font-size:26px">${esc(w.zh)}</p><span class="pos">${esc(w.pos)}</span>` : ""}
    ${q.blank ? `<p class="cloze" lang="en">${esc(q.blank.before)}<span class="gap" id="gap">______</span>${esc(q.blank.after)}</p>` : ""}
  </article>
  <div class="choices" id="choices">
    ${q.opts.map((o, i) => `<button class="btn ${enOpts ? "en" : ""}" data-i="${i}" ${enOpts ? 'lang="en"' : ""}>${esc(enOpts ? o.w : o.zh)}</button>`).join("")}
  </div>
  <div id="reveal"></div>`;
  document.getElementById("quit").onclick = quitSession;
  const say = document.getElementById("say"); if (say) say.onclick = () => sayWord(w);
  const wb = document.getElementById("w"); if (wb) wb.onclick = () => sayWord(w);
  app.querySelectorAll("[data-i]").forEach(b => b.onclick = () => answer(+b.dataset.i));
  fitWords();
  if (q.type !== "zh2en" && !q.blank) sayWord(w);
}
function applySRS(id, ok, soft) {
  const mode = SES.mode[id], x = ws(id), t = today();
  if (SES.order) SES.order.push(id);
  if (mode !== "new" && SES.kind < 3 && S.today && S.today.rv) S.today.rv[SES.kind]++;
  // planting a seed puts it in the garden for good: it gets a plot and is watered there from now on
  if (mode === "new") { setWs(id, Object.assign({ t: Date.now(), seen: true, s: ok ? 1 : 0, due: t + 1, wr: x.wr + (ok ? 0 : 1), lw: !ok }, SES.kind === 5 ? { g: true, planted: t, plot: freePlot() } : {})); return }
  if (mode === "practice") { if (!ok) setWs(id, { t: Date.now(), wr: x.wr + 1, due: Math.min(x.due, t + 1), lw: x.g ? true : x.lw }); return }
  if (ok) {
    // Remembered after a week or more without seeing it: skip ahead to level 3, but not to a star. It may have been a
    // lucky tap, so it is asked again in 5 days first. Words missed 3 times or more climb one level at a time.
    const gap = Math.max(x.t ? t - dayNum(new Date(x.t)) : 0, t - x.due + 1), skip = !x.g && gap >= 7 && x.s < 2 && x.wr < 3;
    const ns = skip ? 3 : Math.min(x.s + 1, 5), lit = ns >= STAR_STAGE && x.s < STAR_STAGE;
    if (lit && !x.g) SES.newStars++;
    if (lit && x.g) SES.newFlowers++;
    setWs(id, Object.assign({ t: Date.now(), s: ns, due: t + (skip ? 5 : INTERVALS[ns]), lw: false }, lit && x.g ? { bloom: t } : {}));
  }
  else {
    const ns = soft ? Math.max(0, x.s - 1) : 0;   // usage questions only step back one level
    const back = x.g && ns < STAR_STAGE ? (x.drawn ? { drawn: 0, bloom: 0, wilts: (x.wilts || []).concat(t), plot: freePlot() } : { bloom: 0 }) : {};   // a flower in the guide that is forgotten wilts and goes back to the garden
    setWs(id, Object.assign({ t: Date.now(), s: ns, due: t + 1, wr: x.wr + 1, lw: true }, back));
  }
}
function answer(i) {
  if (SES.answered) return; SES.answered = true;
  const q = SES.cur, w = byId(q.id), ok = i === q.ans;
  if (!(q.id in SES.first)) { SES.first[q.id] = ok; applySRS(q.id, ok, !!q.blank); ok ? SES.right++ : SES.wrong++; save() }
  if (ok) { SES.combo++; SES.best = Math.max(SES.best, SES.combo) } else SES.combo = 0;
  if (!ok) { const r = SES.retries[q.id] || 0; if (r < 2) { SES.retries[q.id] = r + 1; SES.q.splice(Math.min(SES.q.length, 2), 0, q.id) } }
  blip(ok);
  const card = document.getElementById("qcard");
  const btns = app.querySelectorAll("[data-i]"); btns.forEach(b => b.disabled = true);
  // every option now shows its other half: the English word under a Chinese meaning, or the meaning under an English word
  const enOpts = q.type !== "en2zh" && q.type !== "ear2zh";
  document.getElementById("choices").classList.add("done");
  btns.forEach((b, n) => { const o = q.opts[n]; b.insertAdjacentHTML("beforeend", `<span class="also">${enOpts ? "" : `<b lang="en">${esc(o.w)}</b> `}<span class="pos">${esc(o.pos)}</span>${enOpts ? " " + esc(o.zh) : ""}</span>`) });
  btns[q.ans].disabled = false; btns[q.ans].classList.add("right");
  const cb = document.getElementById("combo"); if (cb && SES.combo >= 3) cb.textContent = "連擊×" + SES.combo;
  const gap = document.getElementById("gap"); if (gap) { gap.textContent = q.blank.word; gap.classList.add(ok ? "ok" : "no") }
  if (ok) {
    card.insertAdjacentHTML("beforeend", `<span class="pop" aria-hidden="true">+★</span>`);
    if (q.blank) speak(w.ex, 0.92); else if (q.type !== "en2zh") sayWordOnce(w);
    // the question stays until 「下一題」 is tapped, so there is time to read what every option means (author, 12/22)
    document.getElementById("reveal").innerHTML = `<button class="btn gold center stay" id="cont">下一題</button>`;
    document.getElementById("cont").onclick = nextQ; showReveal();
    return;
  }
  btns[i].disabled = false; btns[i].classList.add("wrong");
  card.classList.remove("enter"); card.classList.add("shake");
  sayWordOnce(w);
  const x = ws(q.id), showHook = w.hook && x.wr >= 2;
  document.getElementById("reveal").innerHTML = `
   <article class="card enter">
     <div class="row"><button class="word" id="w2" lang="en" style="font-size:28px">${esc(w.w)}</button><button class="speak" id="say2" aria-label="播放發音">${speakerSvg()}</button></div>
     <span class="pos">${esc(w.pos)}　<span style="font-family:var(--font-zh);color:var(--ink)">${esc(w.zh)}</span></span>
     ${(() => { const c = q.opts[i]; return c && !c.self && c.id !== w.id ? `<p class="chosen">你選的：<span lang="en">${esc(c.w)}</span> <span class="pos">${esc(c.pos)}</span> ＝ ${esc(c.zh)}</p>` : "" })()}
     ${exHtml(w)}
     ${showHook ? hookHtml(w, true) : ""}
     ${w.tip ? `<div class="tip"><span class="lab">記憶小技巧</span>${esc(w.tip)}</div>` : ""}
     ${w.hook && !showHook ? `<p class="note">再錯一次，就會解鎖這個字的電影記憶句。</p>` : ""}
   </article>
   <button class="btn gold center stay" id="cont">知道了，繼續</button>`;
  document.getElementById("say2").onclick = () => sayWord(w);
  document.getElementById("w2").onclick = () => sayWord(w);
  document.getElementById("cont").onclick = nextQ;
  bindEx(document.getElementById("reveal")); fitWords();
  showReveal();
}
/* After an answer: go to the end of the page when what appeared fits on the screen, so the button is clear of the
   browser's address bar; otherwise start at the top of the explanation (the button stays in view: .stay). */
function showReveal() {
  const first = document.getElementById("reveal").firstElementChild, top = first.getBoundingClientRect().top + window.scrollY, end = document.documentElement.scrollHeight;
  window.scrollTo({ top: end - top + 14 <= window.innerHeight ? end : top - 14, behavior: "smooth" });
}
/* Two meanings: each with its own example, and its own speaker when the two are read differently (résumé / resume). */
function sensesHtml(w) {
  const twoSounds = new Set(w.senses.map(s => sayAs(w.w, s))).size > 1;
  return w.senses.map((s, n) => `<div class="sense"><div class="row"><span><span class="pos">${esc(s.pos)}</span>　${esc(s.zh)}</span>${twoSounds ? `<button class="speak sm" data-say-sense="${esc(w.id)}" data-n="${n}" aria-label="播放「${esc(s.zh)}」的發音">${speakerSvg()}<span>單字</span></button>` : ""}</div>
    <div class="exrow"><p class="ex" lang="en">${esc(s.ex)}</p><button class="speak sm" data-say-ex="${esc(w.id)}" data-n="${n}" aria-label="播放例句">${speakerSvg()}<span>句子</span></button></div><p class="exzh">${esc(s.exZh)}</p></div>`).join("");
}
function exHtml(w) { return w.senses ? sensesHtml(w) : w.ex ? `<div class="exrow"><p class="ex" lang="en">${esc(w.ex)}</p><button class="speak sm" data-say-ex="${esc(w.id)}" aria-label="播放例句">${speakerSvg()}<span>句子</span></button></div><p class="exzh">${esc(w.exZh)}</p>` : "" }
function bindEx(root) { root.querySelectorAll("[data-say-ex]").forEach(b => b.onclick = e => { e.stopPropagation(); const w = byId(b.dataset.sayEx); speak(w.senses ? w.senses[b.dataset.n].ex : w.ex, 0.92) });
  root.querySelectorAll("[data-say-sense]").forEach(b => b.onclick = e => { e.stopPropagation(); const w = byId(b.dataset.saySense); speak(w.w, 1, w.senses[b.dataset.n]) }) }
const imgCache = {};
function sprSrc(name) { if (!imgCache[name]) imgCache[name] = sprCanvas(SPR[name]).toDataURL(); return imgCache[name] }
function hookHtml(w, coach) { const h = w.hook; return `<div class="hook">${coach ? `<div class="coach"><img src="${sprSrc("prince")}" alt="" width="20" height="28"><span>小王子：「這個字好難記⋯⋯我陪你，用這句來記住它。」</span></div>` : ""}<span class="lab">記憶句 · 頑固單字解鎖</span>${h.q ? `<p class="ex" lang="en">“${esc(h.q)}”</p><span class="note" lang="en">— ${esc(h.src)}${h.zh ? `（${esc(h.zh)}）` : ""}</span>` : `<span class="src" lang="en">${esc(h.src)}</span>${h.zh ? `<span class="note">${esc(h.zh)}</span>` : ""}`}<span>${esc(h.note)}</span></div>` }
function finishSession() {
  const T = S.today, t = today(), seedRun = SES.kind >= 5;
  if (seedRun) {   // garden sessions go straight back to the garden, where the prince waters what you answered
    GFX = { kind: SES.kind, order: [...new Set(SES.order)], before: SES.before, right: SES.right, wrong: SES.wrong, flowers: SES.newFlowers };
    save(); SES = null; go("garden"); return;
  }
  // a volcano of new words is clear when they are all learned; one of reviews when today's share is done or nothing is due
  const k = SES.kind, fresh1 = k < 2 && (k ? T.v2 : T.v1).some(id => !ws(id).g);
  if (k < 3 && (fresh1 || !reviewLeft(k) || !dueWords().length)) T.done[k] = true;
  if (SES.kind === 4) T.v2 = T.v2.concat(Object.keys(SES.mode));
  const firstSunset = !seedRun && T.done.some(Boolean) && !S.sunsets.includes(t);   // seeds are extra: they never count as a sunset
  if (firstSunset) S.sunsets.push(t);
  T.stars = (T.stars || 0) + SES.newStars;
  const stage = skyStage(), nightNow = stage === 3 && !T.domed;
  if (nightNow) T.domed = true;   // the glass globe goes on once, the moment the last volcano is cleared
  save();
  lastResult = { part: k < 3 && !T.done[k], kind: SES.kind, right: SES.right, wrong: SES.wrong, newStars: SES.newStars, newFlowers: SES.newFlowers, best: SES.best, firstSunset, n: S.sunsets.length, stage, dayStars: T.stars, nightNow };
  SES = null; go("result");
}
function renderResult() {
  const r = lastResult, E = onEarth(), names = E ? ["第一段路", "第二段路", "變淡的腳印", "變淡的腳印", "加碼"] : ["第一座活火山", "第二座活火山", "死火山", "猴麵包樹", "加碼火山"];
  const stage = Math.max(1, r.stage);
  let big, note;
  const more = r.part ? Math.min(reviewLeft(r.kind), dueWords().length) : r.kind === 3 ? dueWords().length : 0;
  if (r.part) { big = `還剩 ${more} ${E ? "個" : "棵"}`; note = `可以先休息，進度會記住，晚一點再回來${E ? "找" : "清"}。` }
  else if (r.kind === 3) { big = "做得好"; note = more ? `還有 ${more} ${E ? "個" : "棵"}，今天想停也可以。` : E ? "每一個腳印都踩清楚了。" : "猴麵包樹都拔光了，B612 很安全。" }
  else if (r.kind === 4) { big = "單元讀完了"; note = "明天開始，一天剛好一個單元。" }
  else if (stage === 3) { big = "今天的夕陽落下了"; note = `${E ? "今天的路走完了" : "三座火山都清好了"}${r.dayStars ? `，今天點亮了 ${r.dayStars} 顆新星星` : "，今晚的星空屬於你"}${daysLeft() != null ? `。離考試還有 ${daysLeft()} 天` : ""}。` }
  else if (r.firstSunset) { big = `第 ${r.n} 次夕陽`; note = `小王子曾經在一天裡看了 44 次夕陽${daysLeft() != null ? `。離考試還有 ${daysLeft()} 天` : ""}。` }
  else { big = "夕陽更低了"; note = E ? "今天還剩一件事，做完就能看到今晚的星空。" : "今天還剩一座火山，清完就能看到今晚的星空。" }
  const talk = E && stage === 3 ? "晚安。今天也離她近了一點點。"
    : E && canWater() ? "現在是寫信時間，寫封信給玫瑰吧。"
    : r.nightNow ? "晚安，玫瑰。（幫她蓋上了玻璃罩）"
    : stage === 3 ? "晚安。你已經把今天的 B612 照顧得很好。"
    : canWater() ? "現在是澆水時間，回 B612 幫玫瑰澆水吧。"
    : r.wrong ? "答錯的字別擔心，明天它們會再回來找你。"
    : "全部答對！玫瑰一定會很高興。";
  const pend = pendingLanding();
  app.innerHTML = `
  <canvas class="scene" id="scene" width="${W}" height="${H}" role="img" aria-label="${E ? "地球上的夕陽" : stage === 3 ? "夕陽落下後的星空" : "B612 上的夕陽"}"></canvas>
  <div class="center" style="display:flex;flex-direction:column;gap:6px">
    <p class="prompt">${E ? (r.kind === 4 ? "加碼的路走完了" : r.kind >= 2 ? (r.part ? "找回了一些腳印" : "腳印找回來了") : names[r.kind] + "走完了") : r.kind === 3 ? "猴麵包樹拔掉了" : r.part ? names[r.kind] + "清了一回" : names[r.kind] + "清乾淨了"}</p>
    <p class="big-num">${big}</p><p class="note">${esc(note)}</p>
  </div>
  <div class="stats">
    <div class="stat"><b>${r.right}</b>一次就答對</div>
    <div class="stat"><b>${r.best}</b>最高連擊</div>
    <div class="stat"><b>${r.newStars}</b>新點亮星星</div>
  </div>
  <div class="card" style="flex-direction:row;align-items:center;gap:12px">
    <canvas width="24" height="18" style="width:56px;height:42px;flex:none" id="fox"></canvas>
    <p style="font-size:14px">小王子說：${esc(talk)}${r.wrong && stage < 3 ? `（${r.wrong} 個字明天再見）` : ""}</p>
  </div>
  ${pend ? `<p class="note center">${pend.startsWith("e-") ? (ROADSIDE.some(q => pend === "e-" + q.id) ? "路上好像有誰⋯⋯" : E ? "前面的風景，好像不一樣了⋯⋯" : "地球就在前面⋯⋯") : "小王子的旅程走到了新的星球⋯⋯"}</p>` : ""}
  ${more && !pend ? `<button class="btn gold center" id="again">${E ? "繼續找" : r.kind === 3 ? "再拔" : "繼續清"} ${Math.min(more, r.kind === 3 ? 15 : ROUND)} ${E ? "個" : "棵"}</button>` : ""}
  <button class="btn ${more && !pend ? "" : "gold "}center" id="home">${pend ? (E ? "繼續往前走" : pend === "e-land" ? "出發去地球" : "出發，前往新的星球") : E ? "回到" + EARTH_NAMES[earthAt()] : "回到 B612"}</button>`;
  if (r.nightNow) { if (E) earthEve = true; else anims.dome = { t0: performance.now() + 500 }; r.nightNow = false }
  if (E) startCamp(document.getElementById("scene")); else startAnim(document.getElementById("scene"), stage);
  drawIcon(document.getElementById("fox"), SPR.prince, 1);
  const again = document.getElementById("again"); if (again) again.onclick = () => startSession(r.kind);
  document.getElementById("home").onclick = () => { if (pend) goLanding(pend); else go("home") };
}

/* ---------- 星球之旅 ---------- */
function renderPlanets() {
  // on Earth this list only looks back at the six planets; the road on Earth has its own list (author, 12/25)
  const seen = seenCount(), done = legsDone(), E = onEarth(), list = STOPS.map((st, i) => [st, i]).filter(([st, i]) => !E || (i > 0 && i < 7));
  app.innerHTML = `
  <div class="qtop" style="grid-template-columns:auto 1fr"><button class="btn small" id="back" aria-label="回到 B612">✕</button><h2 style="font-size:18px">${E ? "拜訪過的星球" : `星球之旅 <span class="note">每遇見 ${LEG} 個新字抵達下一站</span>`}</h2></div>
  <p class="note">${E ? "來地球以前拜訪過的星球，隨時可以再去看看。" : "B612 永遠是你的家，每天回來清火山。旅程是小王子晚上出去拜訪的地方，去過的星球隨時可以再回去看看。"}</p>
  <div class="list">
    ${list.map(([st, i]) => {
      const earth = i === 7, visited = i === 0 || (!earth && S.visited.includes(st.id)), reached = i <= done && (!earth || planetsSeen() === 6);
      const state = E ? "再看一次" : i === 0 ? "你的家" : visited ? "已拜訪" : reached ? (earth ? "可以出發了" : "可以登陸了") : i === done + 1 && i * LEG > seen ? `還差 ${i * LEG - seen} 字` : `第 ${i * LEG} 字抵達`;
      return `<button class="btn vol" data-stop="${i}" ${reached ? "" : "disabled"}>
        <canvas width="16" height="14" style="width:48px;height:42px" data-res="${i}"></canvas>
        <span><span class="t">${esc(st.name)}</span><br><span class="s">${i === 0 ? "火山、玫瑰和你點亮的星星" : earth ? "一顆好大的星球" : E ? "遇見：" + esc(st.who) : visited ? "紀念物：" + esc(st.giftName) : reached ? "居民：" + esc(st.who) : "居民：抵達後揭曉"}</span></span>
        <span class="tag ${visited ? "clean" : reached ? "smoke" : "lock"}">${state}</span></button>`;
    }).join("")}
  </div>`;
  document.getElementById("back").onclick = goBack;
  app.querySelectorAll("[data-res]").forEach(c => { const i = +c.dataset.res, st = STOPS[i]; drawIcon(c, st.id === "b612" ? SPR.prince : i <= done ? RESIDENT[st.id] : SPR.mystery, 1) });
  app.querySelectorAll("[data-stop]").forEach(b => b.onclick = () => { const st = STOPS[+b.dataset.stop]; if (st.id === "b612") { go("home"); return } goLanding(st.id === "earth" ? "e-land" : st.id) });
}
/* ---------- 候鳥飛行 ----------
   As in the book, the prince leaves his planet holding on to a flock of migrating birds. */
let FLY = null;
function fly(stopId, dir) { FLY = { stop: STOPS.find(x => x.id === stopId), dir, t0: performance.now() }; go("fly") }
function disc(ctx, cx, cy, r, col) {
  cx = Math.round(cx); cy = Math.round(cy); r = Math.round(r);
  for (let y = -r - 1; y <= r + 1; y++) { const hw = Math.floor(Math.sqrt(Math.max(0, (r + 1) * (r + 1) - y * y))); ctx.fillStyle = "#1a1430"; ctx.fillRect(cx - hw, cy + y, hw * 2 + 1, 1) }
  for (let y = -r; y <= r; y++) { const hw = Math.floor(Math.sqrt(Math.max(0, r * r - y * y))); for (let x = -hw; x <= hw; x++) { const d = Math.hypot(x + r * .45, y + r * .45) / Math.max(1, r); ctx.fillStyle = d > 1.2 ? shadeHex(col, .62) : d > .7 ? shadeHex(col, .82) : col; ctx.fillRect(cx + x, cy + y, 1, 1) } }
}
function drawFly(cv, st, back, p, tk) {
  const ctx = cv.getContext("2d"); ctx.imageSmoothingEnabled = false;
  const bands = ["#0d1129", "#11163a", "#151b45", "#1a2150", "#20285c", "#262f68"], bh = Math.ceil(H / bands.length);
  bands.forEach((c, b) => { ctx.fillStyle = c; ctx.fillRect(0, b * bh, W, bh) });
  const r1 = seeded(3);
  for (let i = 0; i < 60; i++) { const x = ((r1() * W - p * 50 * (1 + i % 3)) % W + W) % W, y = r1() * H; ctx.fillStyle = (tk + i) % 9 ? "rgba(200,205,255,.5)" : "#fff"; ctx.fillRect(Math.floor(x), Math.floor(y), 1, 1) }
  const home = "#c49a68", from = back ? st.col : home, to = back ? home : st.col;
  disc(ctx, 16 - p * 40, 74, 18 - p * 8, from);
  disc(ctx, W + 14 - p * 40, 60, 5 + p * 14, to);
  const x = Math.round(14 + p * (W - 40)), y = Math.round(62 - Math.sin(p * Math.PI) * 18);
  const birds = [[-10, -22], [-1, -27], [8, -23], [16, -28], [-6, -33], [4, -36], [13, -38]];
  ctx.fillStyle = "rgba(220,215,240,.45)";
  birds.forEach(([bx, by], i) => { if (i % 2) return; const hx = x + 5, hy = y + 6, tx = x + bx + 2, ty = y + by + 3, n = Math.max(Math.abs(tx - hx), Math.abs(ty - hy)); for (let k = 0; k <= n; k += 3) ctx.fillRect(Math.round(hx + (tx - hx) * k / n), Math.round(hy + (ty - hy) * k / n), 1, 1) });
  birds.forEach(([bx, by], i) => spr(ctx, (tk + i) % 4 < 2 ? SPR.birdUp : SPR.birdDown, x + bx, y + by + ((tk + i) % 4 < 2 ? 0 : 1)));
  spr(ctx, tk % 6 < 3 ? SPR.prince : SPR.prince2, x, y);
}
function renderFly() {
  const st = FLY.stop, back = FLY.dir === "back";
  app.innerHTML = `
  <canvas class="scene" id="flyc" width="${W}" height="${H}" role="img" aria-label="${back ? "候鳥帶著小王子飛回 B612" : "候鳥帶著小王子飛往" + esc(st.name)}"></canvas>
  <p class="line">${back ? "候鳥帶著小王子飛回 B612⋯⋯" : `小王子抓著一群候鳥，飛向${esc(st.name)}⋯⋯`}</p>
  <p class="note center">點一下畫面可以跳過</p>`;
  const cv = document.getElementById("flyc"); let done = false;
  const finish = () => {
    if (done) return; done = true; cancelAnimationFrame(anim); anim = null;
    if (!back) { go("land"); return }
    const more = pendingLanding();
    if (more) goLanding(more); else go("home");
  };
  cv.onclick = finish;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches, DUR = reduce ? 600 : 3200;
  const loop = () => { const p = Math.min(1, (performance.now() - FLY.t0) / DUR); drawFly(cv, st, back, p, Math.floor(performance.now() / 120)); if (p >= 1) { finish(); return } anim = requestAnimationFrame(loop) };
  anim = requestAnimationFrame(loop); babble(4);
}

function renderLand() {
  const st = STOPS.find(x => x.id === S.landing) || STOPS[1];
  const first = !S.visited.includes(st.id);
  let li = 0;
  app.innerHTML = `
  <canvas class="scene" id="visit" width="${W}" height="${H}" role="img" aria-label="${esc(st.name)}，上面住著${esc(st.who)}"></canvas>
  <div class="center" style="display:flex;flex-direction:column;gap:4px">
    <p class="prompt">${first ? "登陸新星球" : "再次拜訪"}</p>
    <p class="big-num" style="font-size:30px">${esc(st.name)}</p>
  </div>
  <button class="card dialog" id="talk" aria-live="polite">
    <span class="lab">${esc(st.who)}</span>
    <span id="dline">${esc(st.lines[0])}</span>
    <span class="note" id="dhint">點這裡繼續 ▸</span>
  </button>
  <div class="card gift" id="gift" hidden>
    <canvas width="12" height="10" style="width:48px;height:40px;flex:none" id="giftIcon"></canvas>
    <span><span class="lab">${first ? "得到紀念物" : "你的紀念物"}</span><br>${esc(st.giftName)}<br><span class="note">它會收進 B612 上的玻璃櫃，點櫃子就看得到。</span></span>
  </div>
  <button class="btn gold center" id="fly" hidden>${first ? "收下紀念物，飛回 B612" : onEarth() ? "回到星球清單" : "飛回 B612"}</button>`;
  const cv = document.getElementById("visit");
  let last = 0; const loop = ts => { if (ts - last > 140) { tick++; last = ts; drawVisit(cv, st, tick) } anim = requestAnimationFrame(loop) };
  drawVisit(cv, st, tick); anim = requestAnimationFrame(loop);
  drawIcon(document.getElementById("giftIcon"), SPR[st.gift], 2);
  babble(st.lines[0].length);
  const showEnd = () => { document.getElementById("gift").hidden = false; document.getElementById("fly").hidden = false; document.getElementById("dhint").textContent = "" };
  document.getElementById("talk").onclick = () => {
    if (li >= st.lines.length - 1) { showEnd(); return }
    li++; document.getElementById("dline").textContent = st.lines[li]; babble(st.lines[li].length);
    if (li === st.lines.length - 1) showEnd();
  };
  document.getElementById("fly").onclick = () => {
    if (first) { S.visited.push(st.id); S.shelfNew = st.gift }
    S.landing = null; save();
    if (!first && onEarth()) { go("planets"); return }
    fly(st.id, "back");
  };
}

/* ---------- 紀念品櫃子 ----------
   A glass display cabinet on B612 holds the souvenirs (author's design, 12/2). Its glass doors open slowly (2.8 s,
   swinging out to about 130° and resting at an angle) and close slowly when you leave. Seven souvenirs, in the order
   they were brought home; ones not yet found are a faint "?". Tapping one makes it move and shows its planet's
   resident with a line of memory and a number about your learning. The hourglass always runs. */
const SOUV = {
  crown: ["h....h....h.", "hh..hhh..hh.", "hhhhhhhhhhh.", "hHrHHuHHrHh.", "hhhhhhhhhhh.", "HHHHHHHHHHH."],
  hat: ["..kkkkk...", "..kKkkk...", "..kKkkk...", "..kkkkk...", "..rrrrr...", "kkkkkkkkk."],
  starjar: ["..ttttt..", "..TTTTT..", ".c.....c.", "c..y....c", "c.....y.c", "c.y.y...c", "c.yyyyy.c", ".ccccccc."],
  lamp: ["..kkk..", ".kyyyk.", "kyywyyk", ".kyyyk.", "..kkk..", "...k...", "...k...", "...k...", "..kkk..", ".kkkkk."],
  globe: ["..uuuu...", ".uullu.t.", "uuulllu.t", "uluuuuu.t", "ulluuuu.t", ".uuuuu.t.", "..uuu.t..", "....tt...", "..ttttt.."],
  wheat: [".y.y.y.y.", "yyyyyyyyy", ".yyYyyYy.", "..y.y.y..", "...lll...", "...rrr...", "...lll...", "..l.l.l..", ".l..l..l."],
  // a souvenir not found yet: a pale gold "?" on a small empty stand, softly glowing (author: the dark one was too hard to see)
  mystery: ["..hhhh..", ".hH..hh.", "......hh", ".....hh.", "....hh..", "...hh...", "........", "...hh...", "........", ".TTTTTT."],
};
function hourglassRows(t) {
  const ph = t % 60, top = Math.round((1 - Math.min(ph, 50) / 50) * 6), bot = 6 - top;
  return ["tttttttt", top >= 5 ? ".cyyyyc." : ".c....c.", top >= 3 ? ".cyyyyc." : top >= 1 ? ".c.yy.c." : ".c....c.", top >= 1 ? "..cyyc.." : "..c..c..", top > 0 ? "...yy..." : "...cc...", top > 0 && ph % 2 ? "..cy.c.." : "..c..c..", bot >= 5 ? ".cyyyyc." : ".c....c.", bot >= 2 ? ".cyyyyc." : ".c.yy.c.", "tttttttt"];
}
// what each souvenir remembers, and the number it shows (lines written for B612, not copied from any translation)
const MEMORY = {
  king: { line: "國王說：「我命令你，今天把該清的火山清完。這是個合理的命令。」", stat: () => { const n = S.today.done.filter(d => !d).length; return onEarth() ? (n ? `今天還有 ${n} 件事沒做` : "今天的路走完了") : n ? `今天還有 ${n} 座火山沒清` : "今天三座火山都清好了" } },
  vain: { line: "帽子自己掀了起來。愛慕虛榮的人說：「好吧，這次換我替你拍手！」", stat: () => `你總共學過 ${ALL().filter(w => ws(w.id).seen).length} 個字` },
  drunk: { line: "酒鬼說：「我喝酒是為了忘記。你每天回來，是為了不要忘記。」", stat: () => `連續 ${streak()} 天沒有中斷` },
  biz: { line: "商人說：「這些星星是你自己點亮的？那它們比我的值錢。」", stat: () => `點亮了 ${stars()} 顆星星` },
  lamp: { line: "點燈人說：「早安！⋯⋯晚安！命令就是命令。」", stat: () => `看過 ${S.sunsets.length} 次夕陽` },
  geo: { line: "地理學家說：「我只記錄不會改變的東西。你記住的字，也不會跑掉了。」", stat: () => BANKS.filter(b => bankStarted(b.id)).map(b => { const p = bankProgress(b.id); return `${b.name} ${Math.round(p.seen / Math.max(1, p.total) * 100)}%` }).join("・") || "還沒開始任何單字庫" },
};
const CAB_SLOT = [[28, 29], [41, 29], [53, 29], [28, 47], [40, 47], [52, 47]];
let cabSel = -1;
function renderCabinet() {
  const stops = STOPS.slice(1, 7), got = planetsSeen();
  app.innerHTML = `
  <div class="qtop" style="grid-template-columns:auto 1fr"><button class="btn small" id="back" aria-label="回到 B612">✕</button><h2 style="font-size:18px">紀念品櫃子 <span class="note">${got} / 6 件</span></h2></div>
  <canvas class="scene cab" id="ccv" width="80" height="84" role="img" aria-label="玻璃展示櫃，放著 ${got} 件紀念物。點一件看小王子想起了什麼"></canvas>
  <div class="card memo" id="memo"><p class="note">${got ? "點架子上的紀念物，看小王子想起了什麼。" : "還沒有紀念物。每遇見 150 個新字，小王子就會飛到下一顆星球，帶一件紀念物回來。"}</p></div>`;
  const cv = document.getElementById("ccv"), g = cv.getContext("2d"); g.imageSmoothingEnabled = false;
  const DUR = 2800, MAXA = Math.PI * 0.72, TOP = 11, BOT = 66, DW = 19;
  const ease = x => -(Math.cos(Math.PI * x) - 1) / 2;
  let from = 0, to = 0, t0 = performance.now(), selT = 0, leaving = false;
  const doorP = () => { const k = Math.min(1, (performance.now() - t0) / DUR); return from + (to - from) * ease(k) };
  const setDoors = v => { from = doorP(); to = v; t0 = performance.now(); chime(v > 0) };
  setTimeout(() => { if (view === "cabinet" && !leaving) setDoors(1) }, 700);
  let drFrom = 0, drTo = 0, drT = -1e6; const drawerP = () => drFrom + (drTo - drFrom) * ease(Math.min(1, (performance.now() - drT) / 700));
  const plank = (x, y, w) => { g.fillStyle = "#9c6c46"; g.fillRect(x, y, w, 2); g.fillStyle = "#c79a5e"; g.fillRect(x, y, w, 1) };
  const put = (rows, cx, y, dy = 0) => { const c = sprCanvas(rows); g.drawImage(c, Math.round(cx - c.width / 2), y - c.height + dy); return c };
  const door = (hinge, dir, p) => {
    const ang = p * MAXA, reach = DW * Math.cos(ang), grow = 5 * Math.sin(ang), fe = Math.round(hinge + dir * reach);
    const a = Math.min(hinge, fe), b = Math.max(hinge, fe), span = Math.max(1, b - a), back = Math.cos(ang) < 0;
    for (let x = a; x <= b; x++) { const f = Math.abs(x - hinge) / Math.max(1, Math.abs(fe - hinge)), e = Math.round(grow * f), top = TOP - e, bot = BOT + e; g.fillStyle = back ? "rgba(201,230,255,.12)" : "rgba(201,230,255,.07)"; g.fillRect(x, top, 1, bot - top); g.fillStyle = "#8a6040"; g.fillRect(x, top, 1, 1); g.fillRect(x, bot - 1, 1, 1) }
    const eg = Math.round(grow); g.fillStyle = "#8a6040"; g.fillRect(hinge, TOP, 1, BOT - TOP); g.fillRect(fe, TOP - eg, 1, BOT - TOP + eg * 2);
    if (p > 0.05) { g.fillStyle = "#5a3a24"; g.fillRect(fe + (fe < hinge ? -1 : 1), TOP - eg, 1, BOT - TOP + eg * 2) }
    g.fillStyle = "#c79a5e"; g.fillRect(fe + (fe < hinge ? 1 : -1), 37, 1, 3);
    if (span > 4) { const n = Math.min(span - 3, 9); g.fillStyle = "rgba(255,255,255,.32)"; for (let k = 0; k < n; k++) { const xx = hinge < fe ? a + 2 + k : b - 2 - k, f = Math.abs(xx - hinge) / Math.max(1, span), e = Math.round(grow * f); g.fillRect(xx, TOP + 5 - e + k * 2, 1, 2) } g.fillStyle = "rgba(255,255,255,.18)"; for (let k = 0; k < Math.min(span - 3, 5); k++) g.fillRect(hinge < fe ? a + 4 + k : b - 4 - k, TOP + 26 + k * 2, 1, 1) }
    if (p > 0.05 && p < 0.97) for (let k = 0; k < 3; k++) { const yy = TOP + 8 + ((tick * 3 + k * 17) % (BOT - TOP - 10)); if ((tick + k * 5) % 9 < 4) { g.fillStyle = "#fff6c8"; g.fillRect(fe, yy, 1, 1); g.fillStyle = "rgba(255,246,200,.35)"; g.fillRect(fe - 1, yy, 3, 1) } }
  };
  const frame = () => {
    const p = doorP(), t = tick - selT;
    g.fillStyle = "#1a1f45"; g.fillRect(0, 0, 80, 84); g.fillStyle = "#2a1f3a"; g.fillRect(0, 80, 80, 4);
    g.fillStyle = "#5a3a24"; g.fillRect(18, 8, 44, 68); g.fillStyle = "#3b2618"; g.fillRect(21, 11, 38, 55);
    for (let x = 22; x < 58; x += 5) { g.fillStyle = "#44301e"; g.fillRect(x, 11, 1, 55) }
    plank(21, 29, 38); plank(21, 47, 38);
    stops.forEach((st, i) => {
      const [cx, y] = CAB_SLOT[i], has = S.visited.includes(st.id), on = i === cabSel;
      if (!has) { g.globalAlpha = 0.55 + 0.25 * Math.sin((tick + i * 9) / 8); put(SOUV.mystery, cx, y); g.globalAlpha = 1; return }
      if (st.gift === "hourglass") { put(hourglassRows(tick), cx, y); }
      else if (st.gift === "hat") put(SOUV.hat, cx, y, on ? -Math.max(0, Math.round(Math.sin(t / 2) * 3)) : 0);
      else if (st.gift === "crown") put(SOUV.crown, cx, y, on && t % 6 < 3 ? -1 : 0);
      else if (st.gift === "lamp") { if (on && Math.floor(t / 6) % 2 === 0) { g.fillStyle = "rgba(255,233,140,.22)"; g.fillRect(cx - 7, y - 14, 15, 9); g.fillStyle = "rgba(255,233,140,.14)"; g.fillRect(cx - 9, y - 15, 19, 12) } put(SOUV.lamp, cx, y) }
      else if (st.gift === "globe") { const rows = on ? SOUV.globe.map((rw, j) => { if (j < 1 || j > 6) return rw; const core = [...rw.slice(0, 7)], idx = core.map((c, k) => c === "u" || c === "l" ? k : -1).filter(k => k >= 0), vals = idx.map(k => core[k]); idx.forEach((k, m) => core[k] = vals[(m + Math.floor(t / 2)) % vals.length]); return core.join("") + rw.slice(7) }) : SOUV.globe; put(rows, cx, y) }
      else if (st.gift === "starjar") { put(SOUV.starjar, cx, y); if (on) { if (t % 4 < 2) { g.fillStyle = "#fff"; g.fillRect(cx - 1, y - 6, 1, 1) } g.fillStyle = "#fff6a8"; g.fillRect(cx, y - 9 - (t % 4), 1, 1) } }
      if (on && tick % 8 < 5) { g.fillStyle = "#f2c14e"; g.fillRect(cx, y - 14, 1, 1); g.fillRect(cx - 1, y - 15, 3, 1) }
    });
    g.fillStyle = "#5a3a24"; g.fillRect(18, 66, 44, 10); g.fillStyle = "#7a5236"; g.fillRect(20, 68, 40, 6); g.fillStyle = "#3b2618"; g.fillRect(16, 6, 48, 3); g.fillRect(19, 76, 3, 2); g.fillRect(58, 76, 3, 2); g.fillStyle = "#7a5236"; g.fillRect(16, 5, 48, 1);
    EARTH.drawer(g, drawerP(), !onEarth());   // his own suitcase lies in here until he leaves for Earth
    door(21, 1, p); door(59, -1, p);
    if (p > 0.9) { g.fillStyle = "rgba(255,246,200,.5)"; [[30, 14], [50, 33], [34, 52]].forEach(([x, y], i) => { if ((tick + i * 7) % 14 < 5) g.fillRect(x, y, 1, 1) }) }
  };
  let last = 0; const loop = ts => { if (ts - last > 90) { tick++; last = ts } frame(); anim = requestAnimationFrame(loop) };
  frame(); anim = requestAnimationFrame(loop);
  // tap the cabinet to open it; once open, tap a souvenir to remember, or tap the glass / the wood to close it again
  cv.onclick = e => {
    if (leaving) return;
    const memo = document.getElementById("memo");
    if (to === 0) { setDoors(1); memo.innerHTML = `<p class="note">點架子上的紀念物，看小王子想起了什麼；點玻璃門就會關上。</p>`; return }
    if (doorP() < 0.6) return;   // still opening
    const b = cv.getBoundingClientRect(), x = (e.clientX - b.left) / b.width * 80, y = (e.clientY - b.top) / b.height * 84;
    if (x >= 20 && x < 60 && y >= 49 && y < 76) {
      drFrom = drawerP(); drTo = drTo ? 0 : 1; drT = performance.now(); cabSel = -1; EARTH.leather(false);
      memo.innerHTML = !drTo ? `<p class="note">點架子上的紀念物，看小王子想起了什麼。</p>` : `<span class="lab">最下面的抽屜</span><p>${onEarth() ? "抽屜是空的。皮箱跟小王子去旅行了。" : "裡面收著一只空皮箱。出遠門的時候才會用到。"}</p>`; return;
    }
    let bi = -1, bd = 9; CAB_SLOT.forEach(([cx, sy], i) => { const d = Math.hypot(cx - x, sy - 5 - y); if (d < bd) { bd = d; bi = i } });
    if (bi < 0) { cabSel = -1; setDoors(0); memo.innerHTML = `<p class="note">玻璃門關上了。再點一下櫃子，就會打開。</p>`; return }
    const st = stops[bi];
    if (!S.visited.includes(st.id)) { cabSel = -1; const left = Math.max(0, (bi + 1) * LEG - seenCount()); memo.innerHTML = `<span class="lab">還沒拜訪的星球</span><p>${left ? `再遇見 ${left} 個新字，就會抵達${esc(st.name)}，帶回這件紀念物。` : `已經可以飛去${esc(st.name)}了，回到主畫面出發吧。`}</p>`; return }
    cabSel = bi; selT = tick; const m = MEMORY[st.id];
    memo.innerHTML = `<div class="row" style="justify-content:flex-start;gap:10px;align-items:center"><canvas id="who" style="height:44px;image-rendering:pixelated;flex:none"></canvas><div><span class="lab">${esc(st.giftName)}</span><p>${esc(m.line)}</p></div></div><p class="stat-line">${esc(m.stat())}</p>`;
    const who = document.getElementById("who"), c = sprCanvas(RESIDENT[st.id]); who.width = c.width; who.height = c.height; who.getContext("2d").drawImage(c, 0, 0);
  };
  document.getElementById("back").onclick = () => {
    if (leaving) { cabSel = -1; goBack(); return }   // a second tap skips the slow closing
    leaving = true;
    // doors already shut: leave at once. Already closing: let that finish, without a second chime. Open: close them.
    if (to === 0 && doorP() < 0.02) { cabSel = -1; goBack(); return }
    let wait = DUR;
    if (to === 0) wait = Math.max(0, DUR - (performance.now() - t0)); else setDoors(0);
    setTimeout(() => { if (view === "cabinet") { cabSel = -1; goBack() } }, wait + 100);
  };
}

/* ---------- 轉換站（種子包）----------
   Step 1 of the converter (12/7): a friend pastes SEED_PROMPT into their own AI with photos of their words; the AI
   answers with one word per line. The author pastes that answer here, checks it in an editable table, and turns it
   into a seed code (or puts it straight into their own seed bag). Short codes stored in Supabase come in step 2.
   Nothing here reads or sends anyone's data. Opened from the hidden address #station until step 2 adds the button. */
const SEED_PROMPT = `請幫我把附上的單字（照片或清單）整理成「B612 單字星球」的種子格式。

規則：
1. 一個單字一行，格式固定是：英文 | 詞性 | 中文 | 英文例句 | 例句的中文翻譯 | 記憶小技巧
2. 英文：用原形（例如 applies 寫成 apply）；片語照原樣（例如 plug in）。
3. 詞性只能用：n. v. adj. adv. prep. conj. phr.（兩種都有就寫 n./v.）
4. 中文：用繁體中文，簡短，1～2 個意思就好；照片上有寫中文的話，以照片為準。
5. 英文例句：請你自己寫一句，10～20 個字，最好是職場、生活或多益常見的情境，句子裡一定要出現這個單字。**不要照抄書上或網路上的例句。**
6. 例句翻譯：繁體中文。
7. 記憶小技巧：一句話（字根、聯想、常考搭配）；想不到就寫「無」。
8. 只輸出單字那幾行，放在一個程式碼區塊裡；不要加標題、編號、表頭或其他說明。
9. 單字很多（超過 30 個）時，請改成直接給我一個 .csv 檔案下載，欄位順序一樣（英文,詞性,中文,英文例句,例句翻譯,記憶小技巧），不要表頭。

範例：
apply | v. | 申請；應用 | She applied for a job at the airport. | 她應徵了機場的工作。 | apply for 申請～，多益很常考`;
const POS_RE = /^(n|v|adj|adv|prep|conj|phr|pron|int)\.(\/(n|v|adj|adv|prep|conj|phr|pron|int)\.)*$/;
const SEED_LIMITS = [40, 12, 60, 300, 200, 200];
// Reads what an AI answered: lines split by | or tabs (a copied table), a markdown table, or a JSON array. Code fences,
// header rows and table separator lines are skipped. Each row becomes [word, pos, zh, example, example zh, tip].
function parseWordTable(text) {
  text = String(text || "").trim();
  if (/^\[/.test(text)) {
    try {
      const a = JSON.parse(text);
      if (Array.isArray(a)) return a.map(r => Array.isArray(r) ? r : [r.w || r.word || r.english, r.pos, r.zh || r.chinese, r.ex || r.example, r.exZh || r.translation, r.tip]).map(r => [0, 1, 2, 3, 4, 5].map(i => String(r[i] == null ? "" : r[i]).trim()));
    } catch (e) { }
  }
  const rows = [];
  if (!/[|\t]/.test(text) && text.includes(",")) {   // a .csv file: commas between cells, "quoted" cells may hold commas
    parseCsv(text).forEach(cells => {
      cells = cells.map(c => c.trim()); if (cells.length < 2 || /^(英文|單字|word|english)$/i.test(cells[0])) return;
      while (cells.length < 6) cells.push(""); const r = cells.slice(0, 6); if (/^(無|none|-|—)$/i.test(r[5])) r[5] = ""; rows.push(r);
    });
    return rows;
  }
  text.split(/\r?\n/).forEach(line => {
    const l = line.trim();
    if (!l || /^```/.test(l) || /^\|?\s*:?-{2,}/.test(l)) return;
    let cells = l.includes("\t") ? l.split("\t") : l.split("|");
    if (!l.includes("\t") && l.startsWith("|")) cells = cells.slice(1);
    if (!l.includes("\t") && l.endsWith("|")) cells = cells.slice(0, -1);
    cells = cells.map(c => c.trim().replace(/^\*\*(.*)\*\*$/, "$1"));
    if (cells.length < 2) return;
    if (/^(英文|單字|word|english)$/i.test(cells[0])) return;
    while (cells.length < 6) cells.push("");
    const r = cells.slice(0, 6); if (/^(無|none|-|—)$/i.test(r[5])) r[5] = "";
    rows.push(r);
  });
  return rows;
}
function parseCsv(text) {
  const out = []; let row = [], cell = "", q = false;
  text = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++ } else if (ch === '"') q = false; else cell += ch; continue }
    if (ch === '"') q = true;
    else if (ch === ",") { row.push(cell); cell = "" }
    else if (ch === "\n" || ch === "\r") { if (ch === "\r" && text[i + 1] === "\n") i++; row.push(cell); cell = ""; if (row.some(c => c.trim())) out.push(row); row = [] }
    else cell += ch;
  }
  row.push(cell); if (row.some(c => c.trim())) out.push(row);
  return out;
}
// Checks one row. errors must be fixed before a code is made; warnings are worth a look; notes are just information.
function checkSeedRow(r, rows, i) {
  const out = { errors: [], warns: [], notes: [] }, [w, pos, zh, ex, exZh] = r, k = w.toLowerCase();
  if (!w) out.errors.push("缺英文");
  else if (!/^[A-Za-z][A-Za-z '.\-]*$/.test(w)) out.errors.push("英文只能有字母、空格、連字號");
  if (!zh) out.errors.push("缺中文");
  r.forEach((c, j) => { if (c.length > SEED_LIMITS[j]) out.errors.push(`${["英文", "詞性", "中文", "例句", "翻譯", "記憶法"][j]}太長（最多 ${SEED_LIMITS[j]} 字）`) });
  if (w && rows.findIndex(x => x[0].toLowerCase() === k) < i) out.errors.push("表格裡重複了");
  if (pos && !POS_RE.test(pos)) out.warns.push("詞性寫法不太一樣（n. v. adj. adv. prep. conj. phr.）");
  if (!pos) out.warns.push("缺詞性");
  if (!ex) out.warns.push("沒有例句：就不會出克漏字題");
  else if (w && !ex.toLowerCase().includes(k.slice(0, Math.max(3, Math.min(k.length, k.length - 2))))) out.warns.push("例句裡好像沒有這個字");
  if (ex && !exZh) out.warns.push("例句沒有翻譯");
  if (w && CANON.has(k)) out.notes.push("書裡也有這個字，進度會共用");
  if (w && (S.seeds || []).some(sd => sd.w.toLowerCase() === k)) out.notes.push("你的種子袋已經有了");
  return out;
}
function makeSeedCode(rows, name) { return SEED_TAG + btoa(unescape(encodeURIComponent(JSON.stringify({ v: 1, name: name || "", seeds: rows })))) }
let stationRows = [], stationOpen = new Set();   // rows opened by hand (rows with problems always open)
function renderStation() {
  // only the author may use the converter: check with the database first
  if (SB.admin !== true) {
    app.innerHTML = `<div class="qtop" style="grid-template-columns:auto 1fr"><button class="btn small" id="back" aria-label="回到 B612">✕</button><h2 style="font-size:18px">🧰 轉換站</h2></div><p class="note" id="stGate">確認中⋯</p>`;
    document.getElementById("back").onclick = () => go("home");
    isSeedAdmin().then(ok => { if (view !== "station") return; if (ok) renderStation(); else document.getElementById("stGate").textContent = SB.user ? "轉換站只給作者使用。" : "請先登入作者的帳號。" });
    return;
  }
  app.innerHTML = `
  <div class="qtop" style="grid-template-columns:auto 1fr"><button class="btn small" id="back" aria-label="回到 B612">✕</button><h2 style="font-size:18px">🧰 轉換站 <span class="note">種子包</span></h2></div>
  <section class="sect">
    <h3>1. 給朋友的提示詞</h3>
    <p class="note">朋友把這段提示詞貼到自己的 AI（ChatGPT、Gemini、Claude 免費版都可以），附上單字的照片或清單，再把 AI 的回答傳給你。</p>
    <button class="btn small" id="copyPrompt">複製提示詞</button>
  </section>
  <section class="sect">
    <h3>2. 貼上 AI 的回答</h3>
    <textarea id="stIn" placeholder="apply | v. | 申請；應用 | She applied for a job at the airport. | 她應徵了機場的工作。 | apply for 申請～"></textarea>
    <div class="row" style="justify-content:flex-start;gap:8px;flex-wrap:wrap"><button class="btn small" id="stCheck">檢查</button>
      <label class="btn small" for="stFile" style="cursor:pointer">或匯入檔案（.csv .txt .json）</label><input type="file" id="stFile" accept=".csv,.txt,.tsv,.json,.md,text/plain,text/csv,application/json" hidden></div>
    <p class="note">字不多就貼上；字很多時，請朋友的 AI 直接給一個 .csv 檔，用匯入的比較不會漏行。</p>
  </section>
  <div id="stTable"></div>
  <section class="sect">
    <h3>做過的種子包</h3>
    <div id="stPacks"><p class="note">讀取中⋯</p></div>
  </section>`;
  const $ = id => document.getElementById(id);
  // the packs you have made: code, who for, how many words, how often claimed; switch one off (or on again)
  const loadPacks = async () => {
    const box = $("stPacks"); if (!box) return;
    try {
      const list = await seedRpc("list_seed_packs") || [];
      if (!list.length) { box.innerHTML = `<p class="note">還沒有做過種子包。</p>`; return }
      box.innerHTML = `<div class="packs">${list.map(p => `<div class="pack ${p.disabled ? "off" : ""}">
        <div class="row"><b>${esc(p.name)}</b><span class="note">${new Date(p.created_at).toLocaleDateString("zh-TW", { month: "numeric", day: "numeric" })}</span></div>
        <div class="row" style="justify-content:flex-start;gap:8px;flex-wrap:wrap"><span class="code" lang="en">${esc(p.code)}</span><button class="linkbtn" data-pcopy="${esc(p.code)}">複製</button></div>
        <span class="note">${p.note ? `給 ${esc(p.note)}・` : ""}${p.word_count} 個字・領了 ${p.uses}${p.max_uses ? ` / ${p.max_uses}` : ""} 次${p.disabled ? "・<b class=\"no\">已停用</b>" : ""}</span>
        <button class="btn small" data-ptoggle="${esc(p.code)}" data-off="${p.disabled ? 1 : 0}">${p.disabled ? "重新啟用" : "停用"}</button></div>`).join("")}</div>`;
      box.querySelectorAll("[data-pcopy]").forEach(b => b.onclick = async () => { try { await navigator.clipboard.writeText(b.dataset.pcopy); toast("短碼複製好了") } catch (e) { toast(b.dataset.pcopy, 4000) } });
      box.querySelectorAll("[data-ptoggle]").forEach(b => b.onclick = async () => {
        b.disabled = true;
        try { await seedRpc("set_seed_pack_disabled", { p_code: b.dataset.ptoggle, p_disabled: b.dataset.off !== "1" }); toast(b.dataset.off === "1" ? "重新啟用了" : "停用了：這組短碼不能再領"); loadPacks() } catch (err) { toast(seedPackError(err)); b.disabled = false }
      });
    } catch (err) { box.innerHTML = `<p class="note no">${esc(seedPackError(err))}</p>` }
  };
  loadPacks();
  $("back").onclick = () => go("home");
  $("copyPrompt").onclick = async () => { try { await navigator.clipboard.writeText(SEED_PROMPT); toast("提示詞複製好了") } catch (e) { toast("沒辦法自動複製，請長按選取") } };
  $("stFile").onchange = async e => {
    const f = e.target.files && e.target.files[0]; if (!f) return;
    if (f.size > 2 * 1024 * 1024) { toast("檔案太大了（最多 2MB）"); return }
    try { $("stIn").value = await f.text(); $("stCheck").click(); toast(`讀了檔案：${f.name}`, 1800) } catch (err) { toast("這個檔案讀不出來，請確認是 .csv 或 .txt") }
    e.target.value = "";
  };
  $("stCheck").onclick = () => { stationRows = parseWordTable($("stIn").value); stationOpen = new Set(); if (!stationRows.length) { toast("沒有讀到單字，請確認是 AI 回答的那幾行"); return } drawTable() };
  const drawTable = () => {
    const checks = stationRows.map((r, i) => checkSeedRow(r, stationRows, i));
    const bad = checks.filter(c => c.errors.length).length, warn = checks.filter(c => !c.errors.length && c.warns.length).length;
    const labels = ["英文", "詞性", "中文", "例句", "翻譯", "記憶法"];
    $("stTable").innerHTML = `<section class="sect">
      <h3>3. 檢查結果</h3>
      <p class="st-sum">${stationRows.length} 個字：<b class="ok">✓ ${stationRows.length - bad - warn} 個沒問題</b>　<b class="wa">⚠ ${warn} 個看一下</b>　<b class="no">✗ ${bad} 個要修正</b></p>
      <p class="note">沒問題的字收成一行，點一下可以展開修改；有問題的字會自動展開。</p>
      <div class="st-rows">${stationRows.map((r, i) => { const c = checks[i], cls = c.errors.length ? "no" : c.warns.length ? "wa" : "ok", open = cls !== "ok" || stationOpen.has(r);
        if (!open) return `<button class="st-line" data-open="${i}"><span class="ok">✓</span><b class="en">${esc(r[0])}</b><span class="pos">${esc(r[1])}</span><span class="zh">${esc(r[2])}</span><span class="note">▾</span></button>`;
        return `
        <div class="st-row ${cls}"><div class="row"><b class="en">${i + 1}. ${esc(r[0]) || "（沒有英文）"}</b><span class="row" style="gap:10px">${cls === "ok" ? `<button class="linkbtn" data-close="${i}">收起</button>` : ""}<button class="linkbtn" data-del="${i}">刪掉</button></span></div>
          ${[...c.errors.map(m => `<span class="no">✗ ${esc(m)}</span>`), ...c.warns.map(m => `<span class="wa">⚠ ${esc(m)}</span>`), ...c.notes.map(m => `<span class="nt">・${esc(m)}</span>`)].join("")}
          <div class="st-cells">${r.map((v, j) => `<label>${labels[j]}<input class="field" data-r="${i}" data-c="${j}" value="${esc(v)}"></label>`).join("")}</div>
        </div>` }).join("")}</div>
    </section>
    <section class="sect">
      <h3>4. 產生短碼</h3>
      <label for="stName">這包的名稱（朋友領取時會看到，例如「小明的生活單字 12 月」）<input class="field" id="stName" maxlength="30"></label>
      <label for="stNote">給誰（只有你看得到）<input class="field" id="stNote" maxlength="30"></label>
      <label for="stMax">可以領幾次（空白＝不限）<input class="field" id="stMax" type="number" min="1" max="999" inputmode="numeric" style="width:8em"></label>
      ${bad ? `<p class="note no">還有 ${bad} 個字要修正，修好才能產生短碼。</p>` : ""}
      <div class="row" style="justify-content:flex-start;gap:8px;flex-wrap:wrap"><button class="btn small gold" id="stUp" ${bad ? "disabled" : ""}>上傳並產生短碼</button><button class="btn small" id="stMine" ${bad ? "disabled" : ""}>放進我的種子袋</button></div>
      <p class="note">不想上傳的話，也可以 <button class="linkbtn" id="stMake" ${bad ? "disabled" : ""}>產生長種子碼</button>（整包單字都在碼裡，很長）。</p>
      <div id="stOut"></div>
    </section>`;
    app.querySelectorAll("[data-r]").forEach(inp => inp.onchange = () => { stationRows[+inp.dataset.r][+inp.dataset.c] = inp.value.trim(); const y = window.scrollY; drawTable(); window.scrollTo(0, y) });
    app.querySelectorAll("[data-open]").forEach(b => b.onclick = () => { stationOpen.add(stationRows[+b.dataset.open]); const y = window.scrollY; drawTable(); window.scrollTo(0, y) });
    app.querySelectorAll("[data-close]").forEach(b => b.onclick = () => { stationOpen.delete(stationRows[+b.dataset.close]); const y = window.scrollY; drawTable(); window.scrollTo(0, y) });
    app.querySelectorAll("[data-del]").forEach(b => b.onclick = () => { stationRows.splice(+b.dataset.del, 1); const y = window.scrollY; drawTable(); window.scrollTo(0, y) });
    const rows = () => stationRows.map(r => r.map((v, j) => j === 5 && !v ? null : v));
    const mk = $("stMake"); if (mk) mk.onclick = () => {
      const code = makeSeedCode(rows(), $("stName").value.trim());
      $("stOut").innerHTML = `<p class="note">把這段種子碼傳給朋友，請他到「設定 → 🌱 種子 → 有種子碼嗎？」貼上。</p><textarea readonly id="stCode">${esc(code)}</textarea><button class="btn small" id="stCopy">複製種子碼</button>`;
      $("stCopy").onclick = async () => { try { await navigator.clipboard.writeText(code); toast("種子碼複製好了") } catch (e) { $("stCode").select() } };
    };
    const up = $("stUp"); if (up) up.onclick = async () => {
      const name = $("stName").value.trim(); if (!name) { toast("先幫這包取個名稱，朋友領取時會看到"); $("stName").focus(); return }
      const max = parseInt($("stMax").value, 10);
      up.disabled = true; $("stOut").innerHTML = `<p class="note">上傳中⋯</p>`;
      try {
        const code = await seedRpc("create_seed_pack", { p_name: name, p_note: $("stNote").value.trim(), p_words: rows(), p_max_uses: max > 0 ? max : null });
        $("stOut").innerHTML = `<div class="peek"><span class="note">短碼做好了！傳給朋友，請他到「設定 → 🌱 種子」輸入：</span><b class="code" lang="en">${esc(code)}</b><button class="btn small" id="stCopy">複製短碼</button></div>`;
        $("stCopy").onclick = async () => { try { await navigator.clipboard.writeText(code); toast("短碼複製好了") } catch (e) { toast(code, 4000) } };
        loadPacks();
      } catch (err) { $("stOut").innerHTML = `<p class="note no">${esc(seedPackError(err))}</p>`; up.disabled = false }
    };
    const mine = $("stMine"); if (mine) mine.onclick = () => { const n = addSeeds(parseSeedCode(makeSeedCode(rows(), ""))); toast(n ? `${n} 顆種子放進你的種子袋了` : "這些種子你的種子袋都已經有了", 2600) };
  };
  if (stationRows.length) drawTable();
}

/* ---------- 星空圖鑑 ---------- */
function renderCards() {
  const filters = [["all", "全部"], ["taming", "馴養中"], ["baobab", onEarth() ? "變淡的腳印" : "猴麵包樹"], ["stubborn", "頑固"], ["star", "已點亮"], ["new", "還沒遇見"]];
  const list = ALL().filter(w => colFilter === "all" || status(w.id)[0] === colFilter);
  app.innerHTML = `
  <div class="qtop" style="grid-template-columns:auto 1fr"><button class="btn small" id="back" aria-label="回到星球">✕</button><h2 style="font-size:18px">星空圖鑑 <span class="note">${stars()} 顆已點亮 · 共 ${ALL().length} 字</span></h2></div>
  <details class="help"><summary>標籤和格子是什麼意思？</summary>
    <p><b>5 格馴養程度</b>：答對一次多一格，下次複習間隔變長。1 格＝剛學會（隔天複習）· 2 格＝隔天還記得（3 天後）· 3 格＝3 天後還記得（7 天後）· 4 格＝<b>點亮星星</b>（14 天後）· 5 格＝完全馴養（30 天後）。答錯一次就歸零，隔天重來。</p>
    <p><b>還沒遇見</b>：還沒學到。<b>馴養中</b>：學過了，還沒到複習日。<b>${onEarth() ? "變淡的腳印" : "猴麵包樹"}</b>：今天到期，該複習了${onEarth() ? "" : "（拖超過 2 天會長成大樹）"}。<b>頑固單字</b>：累計答錯 3 次以上、還沒點亮。<b>已點亮</b>：到達第 4 格，變成 B612 夜空的一顆星。</p>
    <p>累計答錯 2 次，會解鎖這個字的電影或台詞記憶句。</p>
  </details>
  <div class="tabs">${filters.map(([k, n]) => `<button class="btn ${colFilter === k ? "on" : ""}" data-f="${k}">${n}</button>`).join("")}</div>
  <div class="list">
    ${list.length ? list.map(w => {
      const x = ws(w.id), [k, n] = status(w.id); const open = openWord === w.id; return `
      <div class="wrow" role="button" tabindex="0" data-w="${w.id}" aria-expanded="${open}">
        <div class="row"><span class="w" lang="en">${esc(w.w)}</span><span class="st ${k}">${n}</span></div>
        <div class="row"><span style="font-size:14px">${esc(w.zh)}</span><span class="pips" aria-label="馴養程度 ${x.seen ? x.s : 0}/5">${[1, 2, 3, 4, 5].map(i => `<i class="${x.seen && x.s >= i ? "on" : ""}"></i>`).join("")}</span></div>
        ${open ? `<div class="detail">${exHtml(w)}${w.tip ? `<div class="tip"><span class="lab">記憶小技巧</span>${esc(w.tip)}</div>` : ""}${w.hook ? hookHtml(w) : ""}${x.wr ? `<p class="note">答錯過 ${x.wr} 次</p>` : ""}</div>` : ""}
      </div>`}).join("") : `<p class="note">這裡還沒有單字。</p>`}
  </div>`;
  document.getElementById("back").onclick = () => go("home");
  app.querySelectorAll("[data-f]").forEach(b => b.onclick = () => { colFilter = b.dataset.f; renderCards() });
  bindEx(app);
  app.querySelectorAll("[data-w]").forEach(el => { const f = () => { const id = el.dataset.w; openWord = openWord === id ? null : id; sayWord(byId(id)); renderCards() }; el.onclick = f; el.onkeydown = e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); f() } } });
}

/* ---------- 花園 ----------
   A close-up of the corner of B612 next to the rose: the same soil and curve, 30 plots in three rows. Thirsty plants
   have dry soil and a drop above them; watering is reviewing them. After a garden session the prince walks along the
   rows and waters (or plants) each word you answered, in order. Flowers that bloomed before today are then drawn,
   one by one, into the field guide; a small "快速跳過" files them all at once. */
let GFX = null, gardenSel = null;
const GW = 120, GH = 96, GCY = 430, GR = 380;
function groundY(x) { return Math.round(GCY - Math.sqrt(GR * GR - (x - GW / 2) ** 2)) }
function gardenInCart() { return onEarth() && !lookHome }   // on Earth the plants travel with him in a little cart, on three wooden steps
function plotXY(p) { const row = Math.floor(p / 10) % 3, col = p % 10; if (gardenInCart()) return { x: 10 + col * 10 + (p >= PLOTS ? 4 : 0), y: 49 + row * 14, row }; const x = 16 + col * 10 + [3, 6, 0][row] + (p >= PLOTS ? 4 : 0); return { x, y: groundY(x + 5) + 6 + row * 12, row } }
function mdLabel(day) { const d = new Date(day * 864e5); return `${d.getUTCMonth() + 1}/${d.getUTCDate()}` }
function plantLook(id, shown) {
  const x = ws(id), t = today(), st = shown ? shown.s : x.s;
  return { st: shown && !shown.seen ? -1 : st, o: { droop: shown ? shown.lw : !!x.lw, dry: shown ? !!shown.dry : x.due <= t, glow: st === 3 && x.due <= t + 1 } };
}
function renderGarden() {
  const thirsty = thirstyIds().length, grow = growingIds(), bag = bagIds().length, can = canPlant(), book = bookIds().length;
  const empty = gardenEmpty(), look = onEarth() && lookHome, cart = gardenInCart();   // from B612 (look) the garden is only for looking
  const why = empty ? "種子袋是空的：風還沒有把種子吹來" : !bag ? "種子袋空了，到設定貼上新的種子碼" : grow.length >= PLOTS ? "花園 30 格都種滿了，等花開收進圖鑑" : plantedToday() >= PLANT_PER_DAY ? `今天已經種了 ${PLANT_PER_DAY} 顆，明天再種` : "";
  app.innerHTML = `
  <div class="qtop" style="grid-template-columns:auto 1fr"><button class="btn small" id="back" aria-label="回去">✕</button><h2 style="font-size:18px">${cart ? `花的推車 <span class="note">停在${EARTH_NAMES[earthAt()]}</span>` : `花園 <span class="note">玫瑰旁邊的一角</span>`}</h2></div>
  <div class="stage"><canvas class="scene garden" id="gcv" width="${GW}" height="${GH}" role="img" aria-label="花園：${grow.length} 株植物，${thirsty} 株口渴。點一株植物看它是哪個字"></canvas>
    <div class="sketch" id="sketch" hidden></div></div>
  <p class="line" id="gmsg"></p>
  <button class="btn gold center" id="gDraw" hidden></button>
  <button class="linkbtn center" id="gskip" hidden>跳過</button>
  <div class="card gcard" id="gcard"><p class="note">${empty ? "風還沒有把種子吹來。等風把種子吹來，這裡就會長出屬於你的花。" : "點一株植物，看它是哪個字。"}</p></div>
  <div class="chips">
    <span class="chip"><i style="background:#8fd3ff"></i>口渴<b>${thirsty}</b></span>
    <span class="chip"><i style="background:var(--leaf)"></i>在長大<b>${grow.length} / ${PLOTS}</b></span>
    <span class="chip"><i style="background:#c9a06e"></i>種子袋<b>${bag}</b></span>
    <span class="chip"><i style="background:#ff8fab"></i>圖鑑裡的花<b>${book}</b></span>
  </div>
  <div class="list" ${look ? "hidden" : ""}>
    <button class="btn vol" id="gWater" ${thirsty ? "" : "disabled"}><canvas width="24" height="14" style="width:48px;height:28px" data-gicon="can"></canvas><span><span class="t">澆水</span><br><span class="s">${thirsty ? `${thirsty} 株口渴了：複習到期的種子` : grow.length ? "今天都澆過了" : "花園裡還沒有植物"}</span></span><span class="tag ${thirsty ? "smoke" : grow.length ? "clean" : "lock"}">${thirsty ? "口渴" : grow.length ? "澆好了" : "等一下"}</span></button>
    <button class="btn vol" id="gPlant" ${can ? "" : "disabled"}><canvas width="24" height="14" style="width:48px;height:28px" data-gicon="seed"></canvas><span><span class="t">播種</span><br><span class="s">${can ? `從種子袋種下 ${can} 顆：認識新的種子` : esc(why)}</span></span><span class="tag ${can ? "smoke" : "lock"}">${can ? "可播種" : "等一下"}</span></button>
    ${gardenWords().length ? `<button class="btn vol" id="gTalk"><canvas width="24" height="14" style="width:48px;height:28px" data-gicon="talk"></canvas><span><span class="t">陪種子說說話</span><br><span class="s">隨時練習；答對不加快開花，答錯明天會口渴</span></span><span class="tag clean">練習</span></button>` : ""}
  </div>
  <button class="btn gold center" id="gBook">植物圖鑑（${book} 朵）</button>`;
  const $ = id => document.getElementById(id), cv = $("gcv"), ctx = cv.getContext("2d"); ctx.imageSmoothingEnabled = false;
  $("back").onclick = () => { GFX = null; goBack() };
  $("gWater").onclick = () => startSession(6); $("gPlant").onclick = () => startSession(5); $("gBook").onclick = () => go("book");
  const tk = $("gTalk"); if (tk) tk.onclick = () => startSession(7);
  app.querySelectorAll("[data-gicon]").forEach(c => drawIcon(c, SPR[{ can: "wcan", seed: "sign", talk: "prince" }[c.dataset.gicon]], c.dataset.gicon === "talk" ? 1 : 2));
  // the watering walk after a garden session
  let walk = null;
  if (GFX) {
    const ids = GFX.kind === 7 ? [] : GFX.order.filter(id => ws(id).g && !ws(id).drawn);
    if (ids.length) walk = { ids, i: 0, t0: performance.now(), shown: Object.fromEntries(ids.map(id => [id, Object.assign({}, GFX.before[id], { dry: GFX.kind === 6 })])) };
    const r = GFX;
    $("gmsg").textContent = r.kind === 5 ? `種下了 ${r.right + r.wrong} 顆種子` : r.kind === 6 ? `澆好水了：${r.right} 株長大${r.wrong ? `，${r.wrong} 株垂著頭，明天再澆` : ""}${r.flowers ? `，開了 ${r.flowers} 朵花！` : ""}` : `陪種子說了 ${r.right + r.wrong} 句話${r.wrong ? `，${r.wrong} 株明天會口渴` : ""}`;
    GFX = null;
  }
  /* Drawing flowers into the field guide, one at a time: a button says flowers have bloomed; the prince walks to the
     first flower, takes out paper and crayons, then the paper fills the screen and the flower appears on it pixel by
     pixel, stem first. "跳過" files the rest at once. At the end a button leads to the field guide. */
  let draw = null, drawn = 0;
  const offerDrawing = () => {
    const n = pendingDrawings().length, b = $("gDraw");
    if (!n) { b.hidden = true; return }
    b.hidden = false; b.textContent = n > 1 ? `有 ${n} 朵花開了！讓小王子把它們畫下來` : "有一朵花開了！讓小王子把它畫下來";
    b.onclick = () => { b.hidden = true; draw = { ids: pendingDrawings(), i: 0, phase: "walk", t0: performance.now() }; drawn = 0; $("gskip").hidden = false };
  };
  const endDrawing = () => {
    const n = drawn; draw = null; $("sketch").hidden = true; $("gskip").hidden = true;
    $("gmsg").textContent = `畫好了 ${n} 朵花，都收進植物圖鑑了`;
    const b = $("gDraw"); b.hidden = false; b.textContent = "去植物圖鑑看看"; b.onclick = () => go("book");
    $("gBook").textContent = `植物圖鑑（${bookIds().length} 朵）`;
  };
  if (look) $("gmsg").textContent = "這裡和推車上是同一批花。澆水、播種在推車上做。"; else if (!walk) offerDrawing(); else $("gskip").hidden = false;
  if (empty && !look) $("gmsg").textContent = "風還沒有把種子吹來⋯";
  $("gskip").onclick = () => {
    if (walk) { walk = null; $("gskip").hidden = true; offerDrawing(); return }
    if (draw) { draw.ids.slice(draw.i).forEach(id => { setWs(id, { drawn: today(), fresh: true }); drawn++ }); save(); endDrawing() }
  };
  // the prince walks between the rows: princeY is where his feet are, so he can stand beside a plant in any row
  let princeX = 6, princeY = GH - 2, sketchFor = null;
  const spot = id => { const { x, y } = plotXY(ws(id).plot || 0); return cart ? [Math.max(0, x - 7), GH - 1] : [x - 9, y + 1] };
  const sky = () => { ["#0d1129", "#11163a", "#151b45", "#1a2150", "#20285c", "#262f68"].forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(0, i * 10, GW, 10) }); const r = seeded(7); for (let i = 0; i < 50; i++) { ctx.fillStyle = (Math.floor(tick / 3) + i) % 9 ? "rgba(200,205,255,.45)" : "#fff"; ctx.fillRect(Math.floor(r() * GW), Math.floor(r() * 52), 1, 1) } };
  const ground = () => {
    for (let x = 0; x < GW; x++) { const top = groundY(x); for (let y = top; y < GH; y++) { const d = y - top; ctx.fillStyle = d < 1 ? "#e0bb82" : d < 4 ? "#d3ad74" : d < 26 ? ((x + y) % 2 ? "#c49c66" : "#b8905f") : ((x + y) % 2 ? "#b08758" : "#a07a50"); ctx.fillRect(x, y, 1, 1) } }
    [[30, 92], [70, 93], [100, 90], [52, 95]].forEach(([x, y]) => { ctx.fillStyle = "#9c7652"; ctx.fillRect(x, y, 3, 1); ctx.fillRect(x + 1, y - 1, 1, 1) });
    const ry = groundY(6); ctx.drawImage(sprCanvas(SPR.rose), 4, ry - 6); ctx.globalAlpha = 0.55; ctx.drawImage(sprCanvas(SPR.dome), 1, ry - 9); ctx.globalAlpha = 1;
    ctx.drawImage(sprCanvas(SPR.sign), 2, groundY(4) + 22);
    // a low fence behind the last row: a few wooden posts joined by a rope that sags a little (author's pick, 12/2)
    const posts = []; for (let x = 15; x < GW - 2; x += 16) posts.push(x);
    for (let k = 0; k < posts.length - 1; k++) { const a = posts[k] + 1, b = posts[k + 1]; for (let x = a; x <= b; x++) { const sag = Math.round(Math.sin((x - a) / (b - a) * Math.PI) * 2); ctx.fillStyle = "#e3cf9a"; ctx.fillRect(x, groundY(x) - 4 + sag, 1, 1) } }
    posts.forEach(x => { const y = groundY(x) + 1; ctx.fillStyle = "#9c6c46"; ctx.fillRect(x, y - 6, 2, 6); ctx.fillStyle = "#c79a5e"; ctx.fillRect(x, y - 6, 2, 1) });
  };
  const plantAt = (id, shown) => {
    const x = ws(id), p = x.plot == null ? 0 : x.plot, { x: px, y } = plotXY(p), w = byId(id); if (!w) return;
    const L = plantLook(id, shown); if (L.st < 0) return;
    ctx.drawImage(plantCanvas(w, L.st, L.o, true), px, y - 15);
    if (L.o.dry && tick % 8 < 5) { ctx.fillStyle = "#8fd3ff"; ctx.fillRect(px + 5, y - 19, 1, 2); ctx.fillRect(px + 4, y - 18, 1, 1) }
    if (gardenSel === id && tick % 8 < 5) { ctx.fillStyle = "#f2c14e"; ctx.fillRect(px + 5, y - 22, 1, 1); ctx.fillRect(px + 4, y - 23, 3, 1) }
  };
  const frame = () => {
    if (cart) EARTH.cartBack(ctx, ESTOPS[earthAt()], tick); else { sky(); ground() }
    if (!cart) for (let p = 0; p < PLOTS; p++) { const { x, y } = plotXY(p); ctx.fillStyle = "#8a6040"; ctx.fillRect(x + 3, y - 2, 4, 1); ctx.fillStyle = "#6b4a2e"; ctx.fillRect(x + 2, y - 1, 6, 1) }
    const ids = growingIds().sort((a, b) => plotXY(ws(a).plot || 0).y - plotXY(ws(b).plot || 0).y);
    const STEP = 1100;
    if (walk && walk.i < walk.ids.length) {
      const id = walk.ids[walk.i], k = (performance.now() - walk.t0) / STEP, [tx, ty] = spot(id);
      if (k < 0.45) { const f = Math.min(1, k / 0.45 * 0.35 + 0.08); princeX += (tx - princeX) * f; princeY += (ty - princeY) * f } else { princeX = tx; princeY = ty }
      if (k >= 1) { delete walk.shown[id]; walk.i++; walk.t0 = performance.now(); $("gmsg").textContent = `小王子在照顧花園⋯（${walk.i} / ${walk.ids.length}）` }
    } else if (walk) { walk = null; $("gskip").hidden = true; offerDrawing() }
    const watering = walk && walk.i < walk.ids.length && (performance.now() - walk.t0) / STEP >= 0.45;
    const sketching = draw && draw.phase !== "walk", moving = (walk && !watering) || (draw && draw.phase === "walk");
    const px = Math.round(princeX), py = Math.round(princeY) - 14;
    const drawPrince = () => {
      ctx.drawImage(sprCanvas(moving ? (Math.floor(tick / 2) % 2 ? SPR.walk1 : SPR.walk2) : tick % 6 < 3 ? SPR.prince : SPR.prince2), px, py);
      if (sketching) {   // paper in his hands and a crayon moving over it
        const x0 = px + 8, y0 = py + 6; ctx.fillStyle = "#f4ecd8"; ctx.fillRect(x0, y0, 6, 5); ctx.fillStyle = "#c9b48e"; ctx.fillRect(x0 + 1, y0 + 1, 4, 1); ctx.fillRect(x0 + 1, y0 + 3, 3, 1);
        const cx = x0 + 1 + (tick % 4), c = flowerLook(byId(draw.ids[Math.min(draw.i, draw.ids.length - 1)])).c; ctx.fillStyle = c; ctx.fillRect(cx, y0 - 2, 1, 3);
      }
      if (watering) { ctx.drawImage(sprCanvas(SPR.wcan), px + 9, py + 6); ctx.fillStyle = "#8fd3ff"; for (let k = 0; k < 3; k++) { const f = ((tick * 0.3) + k / 3) % 1; ctx.fillRect(px + 18 + Math.round(f * 2), py + 8 + Math.round(f * 6), 1, 2) } }
    };
    // plants in rows behind him first, then the prince, then the rows in front of him (they hide his feet)
    let placed = false;
    ids.forEach(id => { if (!placed && plotXY(ws(id).plot || 0).y > princeY) { drawPrince(); placed = true } plantAt(id, walk && walk.shown[id]) });
    if (!placed) drawPrince();
    if (cart && watering) { const { x, y } = plotXY(ws(walk.ids[walk.i]).plot || 0); ctx.fillStyle = "#8fd3ff"; for (let k = 0; k < 4; k++) ctx.fillRect(x + 2 + k * 2, y - 18 + (tick * 2 + k * 3) % 12, 1, 2) }
    if (empty) for (let k = 0; k < 4; k++) { const x = (tick * (0.6 + k * 0.15) + k * 37) % (GW + 20) - 10, y = 18 + k * 9 + Math.round(Math.sin(tick / 6 + k) * 3); ctx.fillStyle = "rgba(255,255,255,.75)"; ctx.fillRect(Math.round(x), y, 1, 1); ctx.fillStyle = "rgba(255,255,255,.35)"; ctx.fillRect(Math.round(x) - 1, y, 1, 1); ctx.fillRect(Math.round(x), y - 1, 1, 1) }
    if (draw) drawStep();
  };
  const drawStep = () => {
    if (draw.i >= draw.ids.length) { endDrawing(); return }
    const id = draw.ids[draw.i], w = byId(id), el = $("sketch"), now = performance.now(), [tx, ty] = spot(id);
    if (draw.phase === "walk") {
      princeX += (tx - princeX) * 0.12; princeY += (ty - princeY) * 0.12; $("gmsg").textContent = `小王子走到 ${w.w} 旁邊⋯`;
      if (Math.hypot(tx - princeX, ty - princeY) < 0.6 || now - draw.t0 > 1600) { princeX = tx; princeY = ty; draw.phase = "prep"; draw.t0 = now }
      return;
    }
    if (draw.phase === "prep") {
      $("gmsg").textContent = "小王子拿出紙和蠟筆⋯";
      if (now - draw.t0 > 1500) { draw.phase = "draw"; draw.t0 = now; sketchFor = null }
      return;
    }
    const k = (now - draw.t0) / 3000;
    if (sketchFor !== id) {
      $("gmsg").textContent = `第 ${draw.i + 1} / ${draw.ids.length} 朵`;
      sketchFor = id; el.hidden = false; el.classList.remove("done");
      el.innerHTML = `<span class="h">小王子在畫 ${esc(w.w)}⋯</span><div class="paper"><canvas width="16" height="24" id="skc"></canvas><i class="crayon" id="cray" style="background:${flowerLook(w).c}"></i></div><span class="w" lang="en">${esc(w.w)}</span><span class="z">${esc(w.zh)}</span><span class="n" id="skn"></span>`;
      const src = plantCanvas(w, Math.max(4, ws(id).s), { soil: false }), d = src.getContext("2d").getImageData(0, 0, 16, 24).data, px = [];
      for (let y = 23; y >= 0; y--) for (let x = 0; x < 16; x++) { const a = (y * 16 + x) * 4; if (d[a + 3]) px.push([x, y, `rgb(${d[a]},${d[a + 1]},${d[a + 2]})`]) }
      draw.px = px; draw.shown = 0;
    }
    const want = Math.floor(Math.min(1, k / 0.6) * draw.px.length), g = $("skc").getContext("2d"), cr = $("cray");
    for (; draw.shown < want; draw.shown++) { const [x, y, c] = draw.px[draw.shown]; g.fillStyle = c; g.fillRect(x, y, 1, 1); cr.style.left = (x * 4 + 2) + "px"; cr.style.top = (y * 4 - 10) + "px"; cr.style.background = c }
    if (k > 0.6) { el.classList.add("done"); $("skn").textContent = `收進植物圖鑑・第 ${bookIds().length + 1} 朵` }
    if (k >= 1) { setWs(id, { drawn: today(), fresh: true }); save(); drawn++; draw.i++; draw.phase = "walk"; draw.t0 = now; sketchFor = null; el.hidden = true; el.classList.remove("done") }
  };
  let last = 0;
  const loop = ts => { if (ts - last > 110) { tick++; last = ts } frame(); anim = requestAnimationFrame(loop) };
  frame(); anim = requestAnimationFrame(loop);
  // tap a plant to see its word
  const showCard = id => {
    const w = byId(id), x = ws(id), t = today(), state = x.due <= t ? (x.lw ? "口渴，而且垂著頭（上次答錯）" : "口渴了") : x.s === 3 && x.due <= t + 1 ? "花苞微微發光：明天澆水就會開花" : x.lw ? "垂著頭（上次答錯）" : `下次澆水：${mdLabel(x.due)}`;
    $("gcard").innerHTML = `<div class="row"><span class="word" lang="en" style="font-size:24px">${esc(w.w)}</span><span class="row" style="gap:6px"><button class="speak sm" id="gsw" aria-label="聽單字">${speakerSvg()}<span>單字</span></button>${w.ex ? `<button class="speak sm" id="gse" aria-label="聽句子">${speakerSvg()}<span>句子</span></button>` : ""}</span></div>
      <span class="pos">${esc(w.pos)}　<span style="font-family:var(--font-zh);color:var(--ink)">${esc(w.zh)}</span></span>
      <p class="note">${STAGES[Math.max(0, Math.min(5, x.s))]} · ${esc(state)}</p>${w.ex ? `<p class="ex" lang="en" style="font-size:15px">${esc(w.ex)}</p><p class="exzh">${esc(w.exZh)}</p>` : ""}${(w.senses || []).slice(1).map(s => `<p class="ex" lang="en" style="font-size:15px">${esc(s.ex)}</p><p class="exzh">${esc(s.exZh)}</p>`).join("")}`;
    fitWords($("gcard")); $("gsw").onclick = () => sayWord(w); const se = $("gse"); if (se) se.onclick = () => speak(w.ex, 0.92);
    sayWord(w);
  };
  cv.onclick = e => {
    const b = cv.getBoundingClientRect(), tx = (e.clientX - b.left) / b.width * GW, ty = (e.clientY - b.top) / b.height * GH;
    let best = null, bd = 9; growingIds().forEach(id => { const { x, y } = plotXY(ws(id).plot || 0), d = Math.hypot(x + 5 - tx, y - 7 - ty); if (d < bd) { bd = d; best = id } });
    if (best) { gardenSel = best; showCard(best) }
  };
  if (gardenSel && growingIds().includes(gardenSel)) showCard(gardenSel); else gardenSel = null;
}

/* ---------- 植物圖鑑 ----------
   A book the prince fills with every flower that has bloomed, five to a page, on paper-coloured pages. Pages turn with
   a pixel page-curl drawn on a canvas over the page. Tap a word to open its example sentence; both can be heard. */
let bookPage = 0, bookOpen = null, bookBusy = false;
const BOOK_PER = 5;
function bookPages() { return 1 + Math.ceil(bookIds().length / BOOK_PER) }
function bookPageHtml(n) {
  const ids = bookIds();
  if (n === 0) {
    const last = ids[ids.length - 1], growing = growingIds().length;
    return `<div class="bcover"><canvas width="16" height="24" data-bp="${last ? esc(last) : ""}"></canvas><span class="bt" lang="en">Flora of B612</span><span class="bz">B612 植物圖鑑</span>
      <span class="bn">${ids.length ? `小王子畫下每一朵為你開的花<br>開花 ${ids.length} 朵 · 在長大 ${growing} 株` : "第一朵花，還在路上<br>種子第 1、4、11 天都答對就會開花"}</span></div>`;
  }
  const page = ids.slice((n - 1) * BOOK_PER, n * BOOK_PER);
  const slots = page.concat(Array(BOOK_PER - page.length).fill(null));
  return `<div class="bhead"><span lang="en">Flora of B612</span><span>開花 ${ids.length} 朵</span></div><div class="bslots">` + slots.map(id => {
    if (!id) return `<div class="bslot empty"></div>`;
    const w = byId(id), x = ws(id), open = bookOpen === id;
    return `<div class="bslot${open ? " open" : ""}"><div class="bent" data-be="${esc(id)}"><canvas width="16" height="24" data-bp="${esc(id)}"></canvas>
      <div class="bt2"><span><span class="bw" lang="en">${esc(w.w)}</span> <span class="bpos">${esc(w.pos)}</span>${x.fresh ? ` <span class="bnew">新</span>` : ""}</span><span class="bzh">${esc(w.zh)}</span>
        <span class="bmeta">${STAGES[Math.min(5, x.s)]}${x.bloom ? ` · ${mdLabel(x.bloom)} 開花` : ""}${(x.wilts || []).map(d => ` · ${mdLabel(d)} 枯萎過一次`).join("")} · ${open ? "收起 ▴" : "例句 ▾"}</span></div>
      <button class="bspk" data-say="${esc(id)}" aria-label="聽單字">${speakerSvg()}</button></div>
      ${open && w.ex ? `<div class="bdet"><div class="row" style="align-items:flex-start;gap:8px"><span class="bex" lang="en">${esc(w.ex)}</span><button class="bspk" data-sayex="${esc(id)}" aria-label="聽句子">${speakerSvg()}</button></div><span class="bexzh">${esc(w.exZh)}</span>${(w.senses || []).slice(1).map(s => `<span class="bex" lang="en">${esc(s.ex)}</span><span class="bexzh">${esc(s.exZh)}</span>`).join("")}${w.tip ? `<span class="btip">${esc(w.tip)}</span>` : ""}</div>` : ""}</div>`;
  }).join("") + `</div><span class="bfoot">— ${n} —</span>`;
}
function fillBookPage(el, n) {
  el.innerHTML = bookPageHtml(n);
  el.querySelectorAll("[data-bp]").forEach(c => { const id = c.dataset.bp, w = id ? byId(id) : null; const g = c.getContext("2d"); g.clearRect(0, 0, 16, 24); if (w) paintPlant(g, 0, 0, w, Math.max(4, ws(id).s), { soil: false }); else paintPlant(g, 0, 0, { w: "b612", pos: "n." }, 3, { soil: false }) });
  el.querySelectorAll("[data-say]").forEach(b => b.onclick = e => { e.stopPropagation(); sayWord(byId(b.dataset.say)) });
  el.querySelectorAll("[data-sayex]").forEach(b => b.onclick = e => { e.stopPropagation(); speak(byId(b.dataset.sayex).ex, 0.92) });
  el.querySelectorAll("[data-be]").forEach(b => b.onclick = () => { const id = b.dataset.be; bookOpen = bookOpen === id ? null : id; if (bookOpen) sayWord(byId(id)); fillBookPage(el, n) });
}
function renderBook() {
  bookPage = 0; bookOpen = null;   // the guide always opens on its cover
  app.innerHTML = `
  <div class="qtop" style="grid-template-columns:auto 1fr"><button class="btn small" id="back" aria-label="回到花園">✕</button><h2 style="font-size:18px">植物圖鑑</h2></div>
  <div class="book" id="book"><div class="bpage" id="under"></div><div class="bpage" id="over"></div><canvas id="curl" width="120" height="157"></canvas></div>
  <div class="row"><button class="btn small" id="pv">‹ 上一頁</button><span class="note" id="pn"></span><button class="btn small" id="nx">下一頁 ›</button></div>
  ${bookPages() > 2 ? `<button class="linkbtn center" id="latest">快速翻到最新的花 »</button>` : ""}`;
  const $ = id => document.getElementById(id), over = $("over"), under = $("under"), cv = $("curl"), g = cv.getContext("2d");
  const show = () => {
    fillBookPage(over, bookPage); under.innerHTML = ""; over.style.clipPath = "none"; g.clearRect(0, 0, 120, 157);
    $("pn").textContent = `第 ${bookPage + 1} / ${bookPages()} 頁`;
    // once a page has been seen, its new flowers are no longer new
    const fresh = bookIds().slice((bookPage - 1) * BOOK_PER, bookPage * BOOK_PER).filter(id => bookPage > 0 && ws(id).fresh);
    if (fresh.length) { fresh.forEach(id => setWs(id, { fresh: false })); save() }
  };
  const curl = p => {
    const W2 = 120, H2 = 157, xt = 1.35 - 1.7 * p, xb = 1.05 - 1.7 * p, f = v => xt + (xb - xt) * v;
    over.style.clipPath = `polygon(0 0, ${Math.max(0, xt) * 100}% 0, ${Math.max(0, xb) * 100}% 100%, 0 100%)`;
    g.clearRect(0, 0, W2, H2);
    for (let y = 0; y < H2; y++) {
      const v = y / H2, fl = f(v) * W2, wid = W2 - fl; if (wid <= 0) continue;
      const bow = Math.sin(v * Math.PI) * 3 * Math.sin(p * Math.PI), left = fl - wid * 0.92 + bow;
      g.fillStyle = "rgba(60,35,15,.28)"; g.fillRect(Math.round(fl), y, 3, 1); g.fillStyle = "rgba(60,35,15,.14)"; g.fillRect(Math.round(fl) + 3, y, 3, 1);
      g.fillStyle = "rgba(60,35,15,.2)"; g.fillRect(Math.round(left) - 2, y, 2, 1);
      for (let x = Math.max(0, Math.round(left)); x < Math.min(W2, Math.round(fl)); x++) { const t = (fl - x) / Math.max(1, fl - left); g.fillStyle = t < 0.15 ? "#c9b48e" : t < 0.35 ? "#d8c7a0" : t < 0.8 ? "#e9dcbc" : "#f3ead2"; g.fillRect(x, y, 1, 1) }
      if (left >= 0 && left < W2) { g.fillStyle = "#6b4a2e"; g.fillRect(Math.round(left), y, 1, 1) }
    }
  };
  // fast: the quick flip to the newest page turns each page in a few quick frames
  const flip = (d, fast, then) => {
    const n = bookPage + d; if ((bookBusy && !fast) || n < 0 || n >= bookPages()) { if (then) then(); return } bookBusy = true; bookOpen = null;
    if (d > 0) { fillBookPage(under, n); fillBookPage(over, bookPage) } else { fillBookPage(under, bookPage); fillBookPage(over, n) }
    let step = 0; const steps = fast ? 5 : 11;
    const tickF = () => { step++; const q = step / steps; curl(d > 0 ? q : 1 - q); if (step < steps) setTimeout(tickF, fast ? 35 : 55); else { bookPage = n; bookBusy = false; show(); if (then) then() } };
    if (d < 0) curl(1); setTimeout(tickF, fast ? 10 : 30);
  };
  const toLatest = () => { if (bookPage >= bookPages() - 1) return; bookBusy = true; flip(1, true, () => { if (bookPage < bookPages() - 1) toLatest(); else bookBusy = false }) };
  const lt = $("latest"); if (lt) lt.onclick = () => { if (!bookBusy) toLatest() };
  $("back").onclick = () => go("garden"); $("nx").onclick = () => flip(1); $("pv").onclick = () => flip(-1);
  let sx = null; $("book").onpointerdown = e => sx = e.clientX; $("book").onpointerup = e => { if (sx != null && Math.abs(e.clientX - sx) > 30) flip(e.clientX < sx ? 1 : -1); sx = null };
  show();
}

/* ---------- 設定 ---------- */
function renderSettings() {
  const st = S.settings;
  app.innerHTML = `
  <div class="qtop" style="grid-template-columns:auto 1fr"><button class="btn small" id="back" aria-label="回到星球">✕</button><h2 style="font-size:18px">設定</h2></div>
  <section class="sect">
    <h3>帳號</h3>
    ${!sbConfigured() ? `<p class="note">現在連不上帳號系統（可能沒有網路），進度先存在這支手機裡。</p>`
      : SB.user ? `${fieldHtml("acNick", "暱稱", "text", `maxlength="12" value="${esc(nickName())}"`)}
        <div class="row" style="justify-content:flex-start;gap:8px"><button class="btn small" id="acNickSave">儲存暱稱</button></div>
        <p class="note">Email：<span class="en">${esc(SB.user.email || "")}</span></p>
        <p class="note" id="sbStat">${sbStatusText()}</p>
        <p class="note">進度會自動同步。換手機或用電腦時，用同一個 Email 登入就好。</p>
        <div class="row" style="justify-content:flex-start;gap:8px;flex-wrap:wrap"><button class="btn small" id="sbNow">立即同步</button><button class="btn small" id="sbOut">登出</button><button class="btn small" id="acDel">刪除帳號</button></div>
        ${confirmDelete ? `<div class="sect" style="background:#3a1f2c;gap:8px"><p>確定要刪除帳號嗎？雲端的進度、時光機都會一起刪掉，<b>沒辦法復原</b>。</p>
          <div class="row" style="justify-content:flex-start;gap:8px"><button class="btn small wrong" id="acDelYes">確定刪除</button><button class="btn small" id="acDelNo">取消</button></div></div>` : ""}
        <h3 style="margin-top:14px">進度時光機</h3>
        <p class="note">每天第一次同步時，雲端會自動保存一份前一天的進度，保留最近 ${SNAP_DAYS} 天。進度出問題時，可以回到那天。</p>
        <button class="btn small" id="snapShow">查看最近 ${SNAP_DAYS} 天</button>
        <div class="list" id="snapList" style="gap:8px;margin-top:8px"></div>`
      : `<p class="note">${S.guest ? "你現在是試玩，進度只存在這支手機裡。" : ""}登入或註冊之後，進度會存到雲端，換手機也不會不見。</p>
        <div class="row" style="justify-content:flex-start;gap:8px;flex-wrap:wrap"><button class="btn small" id="acIn">登入</button><button class="btn small" id="acUp">註冊（需要邀請碼）</button></div>`}
  </section>
  <section class="sect">
    <h3>學習計畫</h3>
    <div class="row" style="justify-content:space-between;gap:8px"><span>${examDay() ? `考試日期：${examLabel()}（還有 ${daysLeft()} 天）` : "沒有設定考試日期，慢慢學"}</span><button class="btn small" id="acExam">更改</button></div>
    <div class="row" style="justify-content:space-between;gap:8px"><span>單字庫：${bankIcon(bankId())} ${esc(bankById(bankId()).name)}</span><button class="btn small" id="acBank">更換</button></div>
    <label for="per">每天新單字數量（明天起生效）
      <select id="per">${[[40, "一天一個單元（約 40 字，兩座火山對半分）"], [30, "每天 30 個"], [20, "每天 20 個"], [10, "每天 10 個"]].map(([n, l]) => `<option value="${n}" ${perDay() === n ? "selected" : ""}>${l}</option>`).join("")}</select></label>
  </section>
  <section class="sect">
    <h3>${onEarth() ? "寫信給玫瑰" : "澆水時間"}</h3>
    ${onEarth() ? `<p>每天三件事都做完，就能寫一封信，幾點都可以。寫到第 ${LETTER_AT.join("、")} 封時，玫瑰會回信。</p>` : `<label for="foxh">每天固定幫玫瑰澆水的時間（這個小時內，清過一座火山就能澆水，玫瑰好感 +1）
      <select id="foxh">${Array.from({ length: 18 }, (_, i) => i + 6).map(h => `<option value="${h}" ${st.waterHour === h ? "selected" : ""}>${h}:00 – ${h}:59</option>`).join("")}</select></label>`}
    <p class="note">玫瑰好感 3：屏風 · 7：玫瑰會說話 · 14：四根刺 · 21：原諒你一次沒回來（連續天數不中斷）</p>
  </section>
  <section class="sect">
    <h3>背景音樂</h3>
    <label style="flex-direction:row;align-items:center;gap:8px" for="mus"><input type="checkbox" id="mus" ${st.music ? "checked" : ""}> 播放背景音樂（做題時會自動暫停）</label>
    <label for="mvol">音量 <input type="range" id="mvol" min="0.1" max="1" step="0.05" value="${st.musicVol}"></label>
    <label for="msrc">曲目
      <select id="msrc"><option value="mine" ${st.musicSrc === "mine" ? "selected" : ""}>小王子</option><option value="chip" ${st.musicSrc !== "custom" && st.musicSrc !== "mine" ? "selected" : ""}>八音盒（比較安靜）</option>${st.musicName ? `<option value="custom" ${st.musicSrc === "custom" ? "selected" : ""}>我的音樂：${esc(st.musicName)}</option>` : ""}</select></label>
    <div class="row" style="justify-content:flex-start;flex-wrap:wrap"><label class="btn small" for="mfile" style="display:inline-block;cursor:pointer">選擇手機裡的音樂檔</label>
      <input type="file" id="mfile" accept="audio/*" hidden>
      ${st.musicName ? `<button class="btn small" id="mdel">移除我的音樂</button>` : ""}</div>
    <p class="note">也可以換成手機裡的音樂檔，只存在這支手機，不會上傳。Apple Music、Spotify 的歌沒辦法選。</p>
  </section>
  <section class="sect">
    <h3>發音</h3>
    <label for="voice">聲音
      <select id="voice"><option value="">自動挑選美式發音</option>${voices.map(v => `<option value="${esc(v.name)}" ${st.voice === v.name ? "selected" : ""}>${esc(v.name)} (${esc(v.lang)})</option>`).join("")}</select></label>
    ${voices.length ? "" : `<p class="note">還沒讀到手機的英文語音。如果一直是空的，iPhone 可以到「設定 → 輔助使用 → 朗讀內容 → 聲音 → 英文」下載 Samantha。</p>`}
    <label for="rate">語速 <span class="en" id="rateV">${st.rate.toFixed(2)}x</span>
      <input type="range" id="rate" min="0.6" max="1.2" step="0.05" value="${st.rate}"></label>
    <div class="row"><button class="btn small" id="test">試聽 negotiate</button>
      <label style="flex-direction:row;align-items:center;gap:8px" for="sfx"><input type="checkbox" id="sfx" ${st.sfx ? "checked" : ""}> 音效（答題、小王子說話）</label></div>
    <p class="note">手機切到靜音時，B612 也會安靜。</p>
  </section>
  <section class="sect">
    <h3>🌱 種子（自己手抄的生字）</h3>
    ${gardenEmpty() ? `<details class="help"><summary>有種子碼嗎？</summary>` : ""}
    <label for="seedCode">輸入短碼，或貼上種子碼
      <textarea id="seedCode" placeholder="ROSE-7K2Q，或 B612SEED1:⋯⋯"></textarea></label>
    <button class="btn small" id="doSeed">看看這包種子</button>
    <div id="seedPeek"></div>
    <p class="note" id="seedMsg">種子袋裡有 ${bagIds().length} 顆種子，花園裡有 ${growingIds().length} 株。種子跟著帳號走，只有你看得到。</p>
    ${gardenEmpty() ? `</details>` : ""}
    <div id="lineEntry"></div>
    <div id="stationEntry"></div>
  </section>
  ${SB.user ? "" : `<section class="sect">
    <h3>備份進度</h3>
    <p class="note">進度存在這支手機的瀏覽器裡。換手機或怕被清掉時，先複製備份碼存到備忘錄，之後貼回來就能還原。</p>
    <div class="row" style="justify-content:flex-start"><button class="btn small" id="copyCode">複製備份碼</button></div>
    <label for="code">貼上備份碼還原
      <textarea id="code" placeholder="把備份碼貼在這裡"></textarea></label>
    <button class="btn small" id="restore">用備份碼還原</button>
  </section>`}
  <section class="sect">
    <h3>關於</h3>
    <div class="row" style="justify-content:flex-start;gap:8px;flex-wrap:wrap"><button class="btn small" id="aboutBtn">關於 B612 與隱私</button><button class="btn small" id="replayStory">重看開場故事</button></div>
    <div class="row" style="justify-content:space-between;gap:8px;flex-wrap:wrap"><span class="note">版本 ${esc(APP_VERSION)}</span><button class="btn small" id="chkUpd">檢查更新</button></div>
    <p class="note">畫面怪怪的、更新不了？<button class="linkbtn" id="forceUpd">重新下載 App</button>（進度不會受影響）</p>
  </section>
  <section class="sect">
    <h3>重新開始</h3>
    ${confirmReset ? `<p>確定要清除全部進度嗎？星星、玫瑰和夕陽都會歸零${SB.user ? "，雲端的進度也會一起清掉" : ""}，無法復原。</p>
      <div class="row"><button class="btn small" id="resetNo">取消</button><button class="btn small" id="resetYes" style="background:#7a2f3e">清除全部進度</button></div>`
      : `<div class="row" style="justify-content:flex-start"><button class="btn small" id="reset">清除全部進度，從頭開始</button></div>`}
  </section>`;
  const $ = id => document.getElementById(id);
  $("back").onclick = () => { confirmReset = false; go("home") };
  $("chkUpd").onclick = () => checkUpdate(true);
  $("forceUpd").onclick = forceUpdate;
  $("mus").onchange = e => { st.music = e.target.checked; saveMusic(); unlockAudio(); musicSync() };
  $("mvol").oninput = e => { st.musicVol = +e.target.value; musicSync() };
  $("mvol").onchange = () => saveMusic();
  $("msrc").onchange = e => { st.musicSrc = e.target.value; saveMusic(); musicSync() };
  $("mfile").onchange = async e => {
    const f = e.target.files && e.target.files[0]; if (!f) return;
    if (f.size > 30 * 1024 * 1024) { toast("檔案太大了，請選 30MB 以下的音樂檔"); return }
    try {
      await idbDo("readwrite", s2 => s2.put(f, "bgm"));
      BGM.blob = f; if (BGM.customUrl) { URL.revokeObjectURL(BGM.customUrl); BGM.customUrl = null }
      st.musicName = f.name.replace(/\.[^.]+$/, ""); st.musicSrc = "custom"; st.music = true; saveMusic();
      toast("已換成你的音樂"); renderSettings(); musicSync();
    } catch (err) { toast("這個檔案沒辦法存進來，換一個音樂檔試試") }
  };
  const md = $("mdel"); if (md) md.onclick = async () => {
    try { await idbDo("readwrite", s2 => s2.delete("bgm")) } catch (err) { }
    BGM.blob = null; if (BGM.customUrl) { URL.revokeObjectURL(BGM.customUrl); BGM.customUrl = null }
    st.musicName = ""; st.musicSrc = "mine"; saveMusic(); renderSettings(); musicSync();
  };
  if ($("foxh")) $("foxh").onchange = e => { st.waterHour = +e.target.value; save(); toast(`玫瑰會在 ${st.waterHour}:00 等你澆水`) };
  $("per").onchange = e => { const n = +e.target.value; st.perDay = n; setProfile({ perDay: n }); toast("明天開始，每天 " + n + " 個新字") };
  $("voice").onchange = e => { st.voice = e.target.value; save(); speak("negotiate") };
  $("rate").oninput = e => { st.rate = +e.target.value; $("rateV").textContent = st.rate.toFixed(2) + "x" };
  $("rate").onchange = () => { save(); speak("negotiate") };
  $("test").onclick = () => speak("negotiate");
  $("sfx").onchange = e => { st.sfx = e.target.checked; save() };
  // look first (name, how many words, the first few), then put them in the seed bag
  const putSeeds = list => {
    const before = new Set((S.seeds || []).map(sd => sd.w.toLowerCase())), n = addSeeds(list), dup = list.filter(sd => before.has(sd.w.toLowerCase())).length;
    const known = list.filter(sd => { const c = CANON.get(sd.w.toLowerCase()), x = c && S.words[c]; return !before.has(sd.w.toLowerCase()) && x && x.seen && !x.g }).length;
    $("seedCode").value = ""; $("seedPeek").innerHTML = "";
    $("seedMsg").textContent = `${Math.max(0, n - known)} 顆種子放進種子袋了${dup ? `（${dup} 顆本來就有）` : ""}${known ? `；${known} 個字已經在火山學過，不用再種` : ""}。${onEarth() ? "到花的推車播種。" : "到 B612 玫瑰旁邊的木牌，進花園播種。"}`;
  };
  const showPeek = (name, count, sample, onYes) => {
    $("seedPeek").innerHTML = `<div class="peek"><b>${name ? `「${esc(name)}」` : "這包種子"}有 ${count} 個字</b><span class="note" lang="en">${esc(sample.join("、"))}${count > sample.length ? "⋯" : ""}</span>
      <div class="row" style="justify-content:flex-start;gap:8px"><button class="btn small gold" id="peekYes">放進種子袋</button><button class="btn small" id="peekNo">取消</button></div></div>`;
    $("peekNo").onclick = () => { $("seedPeek").innerHTML = "" };
    $("peekYes").onclick = onYes;
  };
  $("doSeed").onclick = async () => {
    const text = $("seedCode").value.trim(); if (!text) return;
    if (isShortCode(text)) {
      $("seedMsg").textContent = "找種子包中⋯";
      try {
        const p = await seedRpc("peek_seed_pack", { p_code: text });
        $("seedMsg").textContent = "";
        showPeek(p.name, p.count, p.sample || [], async () => {
          $("peekYes").disabled = true;
          try { const got = await seedRpc("claim_seed_pack", { p_code: text }); putSeeds(rowsToSeeds(got.words)) } catch (err) { $("seedMsg").textContent = seedPackError(err) }
        });
      } catch (err) { $("seedMsg").textContent = seedPackError(err) }
      return;
    }
    let list, name = ""; try { list = parseSeedCode(text); name = (JSON.parse(decodeURIComponent(escape(atob(text.slice(SEED_TAG.length).replace(/\s+/g, ""))))).name || "") } catch (err) { $("seedMsg").textContent = "這不是短碼也不是種子碼。短碼長得像 ROSE-7K2Q；種子碼開頭是 B612SEED1:，要整段複製。"; return }
    showPeek(name, list.length, list.slice(0, 8).map(sd => sd.w), () => putSeeds(list));
  };
  lineEntry();   // js/line.js
  // only the author sees the converter button
  isSeedAdmin().then(ok => { const el = document.getElementById("stationEntry"); if (ok && el && view === "settings") { el.innerHTML = `<button class="btn small" id="toStation" style="margin-top:8px">🧰 轉換站</button>`; document.getElementById("toStation").onclick = () => go("station") } });
  if (sbConfigured()) {
    if (SB.user) {
      $("snapShow").onclick = async () => {
        const box = $("snapList"); box.innerHTML = `<p class="note">讀取中⋯</p>`;
        try {
          const rows = await sbSnapshots();
          if (!rows.length) { box.innerHTML = `<p class="note">還沒有快照。明天第一次打開時會存下第一份。</p>`; return }
          box.innerHTML = rows.map((r, i) => {
            const ws = Object.values(r.state.words || {}), seen = ws.filter(x => x.seen).length, lit = ws.filter(x => (x.s || 0) >= STAR_STAGE).length;
            const d = new Date(r.created_at), label = `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
            return `<div class="row" style="justify-content:space-between;gap:8px"><span class="note">${label} · 學過 ${seen} 字 · 點亮 ${lit} 顆</span><button class="btn small" data-snap="${i}">回到這天</button></div>`;
          }).join("");
          box.querySelectorAll("[data-snap]").forEach(b => b.onclick = () => {
            const r = rows[+b.dataset.snap], d = new Date(r.created_at);
            if (!confirm(`要把進度換回 ${d.getMonth() + 1}/${d.getDate()} 的樣子嗎？之後學的會被這份蓋過。`)) return;
            forceRestore(JSON.parse(JSON.stringify(r.state))); toast("已回到那天的進度"); go("home");
          });
        } catch (e) { box.innerHTML = `<p class="note">時光機還沒設定好：要先在 Supabase 執行 supabase/snapshots.sql 那段指令。</p>` }
      };
      $("sbNow").onclick = async () => { SB.state = "syncing"; $("sbStat").textContent = sbStatusText(); await sbPull(); const el = $("sbStat"); if (el) el.textContent = sbStatusText() };
      $("acNickSave").onclick = () => { const n = $("acNick").value.trim(); if (!n) { toast("暱稱不能空白"); return } setProfile({ nick: n }); toast("暱稱改好了") };
      // Logging out leaves nothing of this account on the phone, so the next person to log in here starts clean.
      $("sbOut").onclick = async () => {
        $("sbOut").disabled = true; await sbSync();
        if (SB.state !== "ok") { toast("最新的進度還沒同步上去，等有網路再登出", 3600); $("sbOut").disabled = false; return }
        await SB.client.auth.signOut(); SB.user = null; SB.last = 0;
        wipeLocal(); toast("已登出"); go("welcome");
      };
      $("acDel").onclick = () => { confirmDelete = true; renderSettings() };
      if (confirmDelete) {
        $("acDelNo").onclick = () => { confirmDelete = false; renderSettings() };
        $("acDelYes").onclick = async () => {
          $("acDelYes").disabled = true;
          const { error } = await SB.client.rpc("delete_my_account");
          if (error) { toast("刪除沒有成功，請稍後再試", 3600); $("acDelYes").disabled = false; return }
          confirmDelete = false; await SB.client.auth.signOut().catch(() => { }); SB.user = null;
          wipeLocal(); toast("帳號已經刪除了"); go("welcome");
        };
      }
    } else {
      $("acIn").onclick = () => { authMode = "in"; go("auth") };
      $("acUp").onclick = () => { authMode = "up"; go("auth") };
    }
  }
  $("acExam").onclick = () => go("setup");
  $("acBank").onclick = () => go("banks");
  paintBankIcons();
  $("replayStory").onclick = () => { storyStep = 0; go("story") };
  $("aboutBtn").onclick = () => go("about");
  if (!SB.user) $("copyCode").onclick = () => copyBackup(null, $("code"));
  if (!SB.user) $("restore").onclick = () => { try { importCode($("code").value); toast("進度已還原"); go("home") } catch (e) { toast("備份碼看起來不完整，請重新複製一次") } };
  if (confirmReset) { $("resetNo").onclick = () => { confirmReset = false; renderSettings() }; $("resetYes").onclick = () => { const o = fresh(); o.settings = S.settings; o.profile = S.profile; o.storySeen = true; o.installHidden = true; confirmReset = false; forceRestore(o); go("home") } }
  else $("reset").onclick = () => { confirmReset = true; renderSettings() };
}

/* ---------- 開場、登入、第一次設定 ----------
   Every fresh start opens on the title screen; its one tap also lets the music start. Then: no account and no
   progress → welcome (log in / sign up with the invite code / try as a guest); no profile yet → the short setup and
   story; otherwise straight to the planet. Returning from the background never shows the title again. */
let authMode = "in", storyStep = 0, titleBusy = false, titleFailed = false;
const sleep = ms => new Promise(r => setTimeout(r, ms));
// Logging in to an existing account: start from an empty copy, so the next sync simply takes the account's progress
// and settings (its music choice included) instead of merging this phone's guest data into it.
function startFromAccount() { wipeLocal(); SB.syncedOnce = false }
// Forget this device's progress (after logout / account deletion); sound settings stay with the phone.
function wipeLocal() { const keep = S.settings; S = fresh(); S.settings = keep; byIdCache.clear(); try { localStorage.setItem(LS, JSON.stringify(S)); localStorage.removeItem("b612.musicPos"); sessionStorage.removeItem("b612.musicPos") } catch (e) { } }
function setProfile(o) { S.profile = Object.assign({ nick: "", exam: null, perDay: 40, setup: false }, S.profile || {}, o, { t: Date.now() }); save() }
async function sbSync() {   // wait for a sync already running, then do one more so the account's progress is here
  if (!SB.user) return;
  for (let i = 0; i < NET_WAIT / 50 && SB.busy; i++) await sleep(100);   // long enough for a pull and a push to give up
  await sbPull();
}
function route() {
  if (!SB.user && !S.guest && !Object.keys(S.words).length) return go("welcome");
  if (!S.profile || !S.profile.setup) return go("setup");
  if (!S.storySeen) { storyStep = 0; return go("story") }
  go("home");
}
function nickName() { return (S.profile && S.profile.nick) || "" }
function fieldHtml(id, label, type, attrs = "") { return `<label for="${id}">${label}<input class="field" type="${type}" id="${id}" ${attrs}></label>` }

function renderTitle() {
  const n = nickName();
  app.innerHTML = `
  <button class="title-screen" id="titleGo" aria-label="點一下開始">
    <canvas class="scene" id="scene" width="${W}" height="${H}" aria-hidden="true"></canvas>
    <span class="title-name">B612</span>
    <span class="title-sub">單字星球</span>
    <span class="title-hello">${n ? `歡迎回來，${esc(n)}` : "&nbsp;"}</span>
    <span class="title-tap blink" id="titleTap">${titleBusy ? "正在拿最新的進度⋯" : "點一下開始"}</span>
  </button>
  <p class="note" style="text-align:center">${esc(APP_VERSION)}</p>`;
  anims.spin = 0.004;
  // the cover shows where he is now: B612 turning, or the stop on Earth (author, 12/25)
  if (onEarth()) startCamp(document.getElementById("scene"), true); else startAnim(document.getElementById("scene"), skyStage());
  document.getElementById("titleGo").onclick = async () => {
    if (titleBusy) return; titleBusy = true;
    // With an account, nothing is shown until the latest progress has come from the cloud (and today's time-machine
    // copy has been saved). Without a connection the title stays, the planet keeps turning, and a tap tries again.
    // The sync may draw the cover again, so the line is looked up each time.
    const say = (txt, blink) => { const tap = document.getElementById("titleTap"); if (tap) { tap.textContent = txt; tap.classList.toggle("blink", blink) } anims.spin = blink ? 0.004 : 0.014 };   // turns faster while loading
    // the sync library did not load with the page: only loading the page again can bring it back
    if (!SB.client && hasSession() && titleFailed) { location.reload(); return }
    let ok = true; const slow = setTimeout(() => say("網路有點慢，再等一下⋯", false), 5000);
    try {
      if (SB.client) {
        if (hasSession()) say("連線中⋯", false);
        const { data } = await within(SB.client.auth.getSession(), NET_WAIT);
        SB.user = data && data.session ? data.session.user : null;
        if (SB.user) { say("正在拿最新的進度⋯", false); SB.state = ""; await within(sbSync(), NET_WAIT * 2); ok = SB.state === "ok" }
      } else ok = !hasSession();
    } catch (e) { ok = false }
    clearTimeout(slow); titleBusy = false;
    if (view !== "title") return;
    if (!ok) { titleFailed = true; say("連不上網路，確認網路後再點一次", true); return }
    titleFailed = false; SB.syncedOnce = true; route(); lineCollect();   // seeds waiting in LINE (js/line.js)
  };
}

function renderWelcome() {
  app.innerHTML = `
  <div class="stage"><canvas class="scene" id="scene" width="${W}" height="${H}" aria-hidden="true"></canvas></div>
  <section class="sect" style="text-align:center">
    <h3 style="font-size:18px">歡迎來到 B612</h3>
    <p class="note">一顆很小的星球，每天清三座火山，把單字一個一個馴養成星星。</p>
    <div class="list">
      <button class="btn gold center" id="wIn">登入</button>
      <button class="btn center" id="wUp">註冊（需要邀請碼）</button>
      <button class="btn center" id="wGuest">先試玩看看</button>
    </div>
    <p class="note">試玩的進度只存在這支手機裡；之後註冊，進度會一起帶過去。</p>
  </section>`;
  startAnim(document.getElementById("scene"), 0);
  document.getElementById("wIn").onclick = () => { authMode = "in"; go("auth") };
  document.getElementById("wUp").onclick = () => { authMode = "up"; go("auth") };
  document.getElementById("wGuest").onclick = () => { S.guest = true; save(); route() };
}

function renderAuth() {
  const m = authMode, $ = id => document.getElementById(id);
  const head = { in: "登入", up: "註冊", forgot: "忘記密碼" }[m];
  app.innerHTML = `
  <div class="qtop" style="grid-template-columns:auto 1fr"><button class="btn small" id="back" aria-label="返回">✕</button><h2 style="font-size:18px">${head}</h2></div>
  <form class="sect" id="authForm">
    ${m === "up" ? fieldHtml("aNick", "暱稱（小王子會這樣叫你）", "text", 'maxlength="12" autocomplete="nickname"') : ""}
    ${fieldHtml("aEmail", "Email", "email", 'autocomplete="username" inputmode="email" placeholder="you@example.com"')}
    ${m !== "forgot" ? fieldHtml("aPass", "密碼（至少 6 個字）", "password", `minlength="6" autocomplete="${m === "up" ? "new-password" : "current-password"}"`) : ""}
    ${m === "up" ? fieldHtml("aCode", "邀請碼（跟邀請你的朋友拿）", "text", 'autocapitalize="characters" autocomplete="off"') : ""}
    ${m === "forgot" ? `<p class="note">輸入註冊時的 Email，會收到一封重設密碼的信。點信裡的連結，就能設定新密碼。</p>` : ""}
    <button class="btn gold center" type="submit" id="aGo">${{ in: "登入", up: "建立帳號", forgot: "寄重設信給我" }[m]}</button>
    <div class="row" style="justify-content:center;gap:8px;flex-wrap:wrap">
      ${m !== "in" ? `<button class="btn small" type="button" data-mode="in">我有帳號，去登入</button>` : `<button class="btn small" type="button" data-mode="up">還沒有帳號？註冊</button><button class="btn small" type="button" data-mode="forgot">忘記密碼</button>`}
    </div>
  </form>`;
  $("back").onclick = () => go(SB.user || S.guest || Object.keys(S.words).length ? "settings" : "welcome");
  app.querySelectorAll("[data-mode]").forEach(b => b.onclick = () => { authMode = b.dataset.mode; renderAuth() });
  $("authForm").onsubmit = async e => {
    e.preventDefault();
    if (!SB.client) { toast("現在連不上帳號系統，請檢查網路"); return }
    const email = $("aEmail").value.trim(), password = $("aPass") ? $("aPass").value : "";
    if (!/^\S+@\S+\.\S+$/.test(email)) { toast("請輸入正確的 Email"); return }
    if (m !== "forgot" && password.length < 6) { toast("密碼至少要 6 個字"); return }
    const btn = $("aGo"); btn.disabled = true;
    try {
      if (m === "forgot") {
        const { error } = await SB.client.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
        if (error) throw error;
        toast("重設信寄出了，請到信箱收信", 4000); authMode = "in"; renderAuth(); return;
      }
      if (m === "up") {
        const nick = $("aNick").value.trim(), invite = $("aCode").value.trim().toUpperCase();
        if (!nick) { toast("取個暱稱吧"); btn.disabled = false; return }
        if (!invite) { toast("請輸入邀請碼"); btn.disabled = false; return }
        const { data, error } = await SB.client.auth.signUp({ email, password, options: { data: { invite, nick } } });
        if (error) throw error;
        if (!data.session) { toast("帳號建立了，請直接登入"); authMode = "in"; renderAuth(); return }
        SB.user = data.session.user;
        setProfile({ nick });
      } else {
        // Logging in to an account that already exists: the account is the truth. Whatever was tried on this phone
        // before (nickname, pace, words learned as a guest) is set aside, so it can never overwrite the account.
        const guestWords = Object.values(S.words).filter(x => x.seen).length;
        if (guestWords && !confirm(`這支手機有 ${guestWords} 個試玩時學的字。登入後會改用帳號裡的進度，試玩的進度不會帶進帳號。要繼續登入嗎？`)) { btn.disabled = false; return }
        const { data, error } = await SB.client.auth.signInWithPassword({ email, password });
        if (error) throw error;
        SB.user = data.user;
        startFromAccount();
      }
      S.guest = false;
      btn.textContent = "正在同步進度⋯";
      await sbSync();
      toast(m === "up" ? "帳號建立好了" : "登入成功", 1800);
      route();
    } catch (err) {
      const msg = (err && err.message) || "";
      toast(/database error|invite/i.test(msg) ? "邀請碼不對，請再確認一次"
        : /registered|exists/i.test(msg) ? "這個 Email 已經註冊過了，直接登入就好"
        : /invalid/i.test(msg) ? "Email 或密碼不對"
        : /rate|seconds/i.test(msg) ? "太多次了，請過幾分鐘再試"
        : "沒有成功：" + msg, 3600);
      const b2 = $("aGo"); if (b2) b2.disabled = false;
    }
  };
}

function renderReset() {
  app.innerHTML = `
  <div class="qtop" style="grid-template-columns:1fr"><h2 style="font-size:18px">設定新密碼</h2></div>
  <form class="sect" id="rsForm">
    ${fieldHtml("rsPass", "新密碼（至少 6 個字）", "password", 'minlength="6" autocomplete="new-password"')}
    <button class="btn gold center" type="submit" id="rsGo">儲存新密碼</button>
  </form>`;
  document.getElementById("rsForm").onsubmit = async e => {
    e.preventDefault();
    const password = document.getElementById("rsPass").value;
    if (password.length < 6) { toast("密碼至少要 6 個字"); return }
    const { error } = await SB.client.auth.updateUser({ password });
    if (error) { toast("沒有成功：" + error.message, 3600); return }
    toast("新密碼設定好了"); history.replaceState(null, "", location.pathname);
    await sbSync(); route();
  };
}

function renderSetup() {
  const p = S.profile || {}, t = today(), fmt = n => new Date(n * 864e5).toISOString().slice(0, 10);
  const hasExam = p.exam !== null && p.exam !== undefined ? !!p.exam : true;
  app.innerHTML = `
  <div class="qtop" style="grid-template-columns:1fr"><h2 style="font-size:18px">出發前，先告訴小王子幾件事</h2></div>
  <form class="sect" id="suForm">
    ${fieldHtml("suNick", "你的暱稱", "text", `maxlength="12" value="${esc(p.nick || "")}" autocomplete="nickname"`)}
    <fieldset class="list" style="border:0;padding:0;margin:0;gap:8px">
      <legend style="margin-bottom:6px">有要考試嗎？</legend>
      <label class="opt"><input type="radio" name="suExam" value="yes" ${hasExam ? "checked" : ""}> 有，考試日期是
        <input class="field" type="date" id="suDate" min="${fmt(t + 1)}" value="${p.exam ? fmt(p.exam) : ""}"></label>
      <label class="opt"><input type="radio" name="suExam" value="no" ${hasExam ? "" : "checked"}> 沒有，慢慢學就好</label>
      <p class="note">有考試日期的話，主畫面會倒數。</p>
    </fieldset>
    <label for="suBank">想從哪個單字庫開始？
      <select id="suBank">${BANKS.map(b => `<option value="${b.id}" ${bankId() === b.id ? "selected" : ""}>${b.name}（${b.star}）</option>`).join("")}</select></label>
    <p class="note" id="suBankDesc">${esc(bankById(bankId()).desc)}</p>
    <label for="suPace">學習步調
      <select id="suPace">${[[40, "一天一個單元（約 40 字，兩座火山對半分）"], [30, "每天 30 個新字"], [20, "每天 20 個新字"], [10, "每天 10 個新字"]].map(([n, l]) => `<option value="${n}" ${(p.perDay || 40) === n ? "selected" : ""}>${l}</option>`).join("")}</select></label>
    <label for="suMusic">背景音樂
      <select id="suMusic">${[["mine", "小王子"], ["chip", "八音盒（比較安靜）"], ["off", "先不要音樂"]].map(([v, l]) => `<option value="${v}" ${(S.settings.music ? (S.settings.musicSrc === "chip" ? "chip" : "mine") : "off") === v ? "selected" : ""}>${l}</option>`).join("")}</select></label>
    <p class="note">想安靜一點可以選八音盒。之後也可以在設定裡換。</p>
    <button class="btn gold center" type="submit">完成，出發！</button>
  </form>`;
  const $ = id => document.getElementById(id);
  $("suMusic").onchange = e => { const v = e.target.value; S.settings.music = v !== "off"; if (v !== "off") S.settings.musicSrc = v; saveMusic(); musicSync() };
  $("suBank").onchange = e => { $("suBankDesc").textContent = bankById(e.target.value).desc };
  $("suDate").onfocus = () => { app.querySelector('[name="suExam"][value="yes"]').checked = true };
  $("suForm").onsubmit = e => {
    e.preventDefault();
    const nick = $("suNick").value.trim(), yes = app.querySelector('[name="suExam"]:checked').value === "yes";
    if (!nick) { toast("取個暱稱吧"); return }
    let exam = 0;
    if (yes) {
      const v = $("suDate").value; if (!v) { toast("請選考試日期，或選「沒有」"); return }
      const [y, mo, d] = v.split("-").map(Number); exam = dayNum(new Date(y, mo - 1, d));
      if (exam <= t) { toast("考試日期要在今天之後"); return }
    }
    const pace = +$("suPace").value; S.settings.perDay = pace;
    const bank = $("suBank").value, changed = bank !== bankId();
    setProfile({ nick, exam, perDay: pace, bank, setup: true });
    if (changed && S.today && !S.today.done[0] && !S.today.done[1]) replanToday()
    route();
  };
}

/* ---------- 選單字庫 ---------- */
function chooseBank(id) {
  if (id === bankId()) return;
  setProfile({ bank: id });
  // today's volcanoes switch right away if neither has been started; otherwise the new bank starts tomorrow
  const T = S.today;
  if (T && !T.done[0] && !T.done[1]) { replanToday(); toast("換好了，今天的火山已經改成「" + bankById(id).name + "」") }
  else toast("換好了，明天開始學「" + bankById(id).name + "」");
}
function renderBanks() {
  const cur = bankId();
  app.innerHTML = `
  <div class="qtop" style="grid-template-columns:auto 1fr"><button class="btn small" id="back" aria-label="返回">✕</button><h2 style="font-size:18px">單字庫</h2></div>
  <p class="note">一次學一套，隨時可以換。換過去會從那一套還沒學的地方開始，原本的進度都會留著；兩套都有的字只要學一次。</p>
  <div class="list">${BANKS.map(b => {
    const p = bankProgress(b.id), pct = Math.round(p.seen / Math.max(1, p.total) * 100);
    return `<section class="sect bankcard ${b.id === cur ? "on" : ""}">
      <div class="row" style="justify-content:space-between;gap:8px"><h3>${bankIcon(b.id)} ${esc(b.name)}</h3>${b.id === cur ? `<span class="tag clean">正在學</span>` : ""}</div>
      <p class="note">${esc(b.desc)}</p>
      <div class="bar" aria-hidden="true"><span style="width:${pct}%"></span></div>
      <p class="note">學過 ${p.seen} / ${p.total} 個字 · 星座：${b.star}${p.done ? " · 已完整亮起 ✦" : ""}</p>
      ${b.id === cur ? "" : `<div class="row" style="justify-content:flex-start"><button class="btn small" data-bank="${b.id}">改學這套</button></div>`}
    </section>`;
  }).join("")}</div>`;
  document.getElementById("back").onclick = () => go("home");
  app.querySelectorAll("[data-bank]").forEach(btn => btn.onclick = () => { chooseBank(btn.dataset.bank); renderBanks() });
  paintBankIcons();
}

/* ---------- 星座 ----------
   Every word bank you have started is a constellation. Its stars light up in order as you meet the bank's words,
   so a half-learned bank is a half-lit constellation. Banks you never chose do not appear at all. */
const CONST_SHAPES = {   // chosen 2026-11-30: rose A (single rose), fox C (running fox), and the hat traced from the book's drawing
  hackers: { pts: [[50, 8], [40, 12], [33, 22], [36, 33], [44, 39], [56, 39], [64, 33], [67, 22], [60, 12], [50, 24], [50, 50], [50, 68], [50, 90], [34, 60], [66, 76]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 0], [1, 9], [8, 9], [4, 10], [5, 10], [10, 11], [11, 12], [11, 13], [12, 14]] },
  topic: { pts: [[8, 40], [18, 30], [30, 36], [44, 40], [62, 40], [76, 34], [82, 22], [86, 30], [94, 36], [84, 42], [74, 52], [70, 72], [56, 54], [44, 58], [30, 52], [22, 72], [34, 70]],
    lines: [[0, 1], [1, 2], [0, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9], [9, 5], [9, 10], [10, 11], [10, 12], [12, 13], [13, 14], [14, 2], [14, 15], [13, 16]] },
  movie: { pts: [[0, 82], [14, 80], [22, 72], [27, 58], [33, 44], [42, 34], [52, 32], [60, 37], [68, 43], [75, 52], [82, 66], [90, 76], [100, 80], [100, 86], [50, 87], [0, 87]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9], [9, 10], [10, 11], [11, 12], [12, 13], [13, 14], [14, 15], [15, 0]] },
};
// The sky is one big field you can drag around. Each constellation sits at its own place; only banks you have
// started are drawn, so the rest of the sky is just stars. "回到我的星座" glides the view to them one by one.
const SKY = { W: 360, H: 270, VW: 160, VH: 120, at: { hackers: [36, 34], topic: [228, 58], movie: [120, 168] }, box: [96, 72] };
function constLit(id) { const p = bankProgress(id), n = CONST_SHAPES[id].pts.length; return p.done ? n : Math.floor(p.seen / Math.max(1, p.total) * n) }
function drawSky(cv, cam, tk, mine, sel) {
  const ctx = cv.getContext("2d"), { VW, VH } = SKY;
  ctx.fillStyle = "#0b1029"; ctx.fillRect(0, 0, VW, VH);
  const r = seeded(612);
  for (let i = 0; i < 520; i++) {   // background stars across the whole field
    const x = Math.floor(r() * SKY.W) - cam.x, y = Math.floor(r() * SKY.H) - cam.y, k = r();
    if (x < 0 || y < 0 || x >= VW || y >= VH) continue;
    ctx.fillStyle = k > .93 ? ((tk + i) % 9 < 5 ? "#e8e6ff" : "#8a87b8") : k > .7 ? "#4d5088" : "#2b3068"; ctx.fillRect(x, y, 1, 1);
  }
  const r2 = seeded(77);
  for (let i = 0; i < 260; i++) {   // a faint Milky Way running across the field
    const t = r2(), x = Math.floor(t * SKY.W) - cam.x, y = Math.floor(40 + t * 170 + (r2() + r2() - 1) * 22) - cam.y;
    if (x < 0 || y < 0 || x >= VW || y >= VH) continue;
    ctx.fillStyle = "rgba(150,150,220,.22)"; ctx.fillRect(x, y, 1, 1);
  }
  mine.forEach(id => {
    const sh = CONST_SHAPES[id], lit = constLit(id), [ox, oy] = SKY.at[id], [bw, bh] = SKY.box;
    const xy = ([x, y]) => [Math.round(ox + x / 100 * bw) - cam.x, Math.round(oy + y / 100 * bh) - cam.y];
    sh.lines.forEach(([a, b]) => {
      const on = a < lit && b < lit, [x1, y1] = xy(sh.pts[a]), [x2, y2] = xy(sh.pts[b]), n = Math.max(1, Math.abs(x2 - x1), Math.abs(y2 - y1));
      ctx.fillStyle = on ? (id === sel ? "rgba(255,214,110,.75)" : "rgba(242,193,78,.5)") : "rgba(170,168,204,.16)";
      for (let i = 0; i <= n; i += 2) ctx.fillRect(Math.round(x1 + (x2 - x1) * i / n), Math.round(y1 + (y2 - y1) * i / n), 1, 1);
    });
    sh.pts.forEach((pt, i) => {
      const [x, y] = xy(pt);
      if (i < lit) { ctx.fillStyle = PAL.y; ctx.fillRect(x - 1, y, 3, 1); ctx.fillRect(x, y - 1, 1, 3); if ((tk + i * 3) % 10 < 7) { ctx.fillStyle = PAL.w; ctx.fillRect(x, y, 1, 1) } }
      else { ctx.fillStyle = "#5a5d96"; ctx.fillRect(x, y, 1, 1) }
    });
  });
}
let skySel = null;
function renderSky() {
  cancelAnimationFrame(anim); anim = null;
  const mine = BANKS.filter(b => bankStarted(b.id)).map(b => b.id);
  if (!mine.includes(skySel)) skySel = bankId();
  const centerOn = id => { const [ox, oy] = SKY.at[id], [bw, bh] = SKY.box; return { x: Math.round(ox + bw / 2 - SKY.VW / 2), y: Math.round(oy + bh / 2 - SKY.VH / 2) } };
  const clamp = c => ({ x: Math.max(0, Math.min(SKY.W - SKY.VW, c.x)), y: Math.max(0, Math.min(SKY.H - SKY.VH, c.y)) });
  let cam = clamp(centerOn(skySel)), glide = null, tk = 0;
  app.innerHTML = `
  <div class="qtop" style="grid-template-columns:auto 1fr"><button class="btn small" id="back" aria-label="回到星球">✕</button><h2 style="font-size:18px">我的星座</h2></div>
  <div class="stage"><canvas class="scene skyfield" id="sky" width="${SKY.VW}" height="${SKY.VH}" role="img" aria-label="可以拖動的星空，上面有你的星座"></canvas>
    <span class="hint">拖動看看整片星空</span></div>
  <div class="row" style="justify-content:center;margin:10px 0"><button class="btn small" id="focus">◎ 回到我的星座</button></div>
  <div class="list" id="skyList"></div>
  <p class="note">每個單字庫都是一個星座，學得越多就越亮；整套學完，星座會完整亮起。</p>
  <div class="row" style="justify-content:center;margin-top:8px"><button class="btn small" id="toBanks">換單字庫</button></div>`;
  const cv = document.getElementById("sky");
  const list = () => {
    document.getElementById("skyList").innerHTML = mine.map(id => {
      const b = bankById(id), p = bankProgress(id), n = CONST_SHAPES[id].pts.length;
      return `<button class="btn skyrow ${id === skySel ? "on" : ""}" data-sky="${id}">${bankIcon(id, 16)}<span><b>${b.star}</b><br><span class="note">${esc(b.name)} · 亮了 ${constLit(id)} / ${n} 顆 · 學過 ${p.seen} / ${p.total} 字${id === bankId() ? " · 正在學" : ""}</span></span></button>`;
    }).join("");
    paintBankIcons(document.getElementById("skyList"));
    app.querySelectorAll("[data-sky]").forEach(btn => btn.onclick = () => focus(btn.dataset.sky));
  };
  const focus = id => { skySel = id; glide = { from: { ...cam }, to: clamp(centerOn(id)), t0: performance.now() }; list() };
  // drag to look around; a tap on a constellation selects it
  let drag = null;
  cv.onpointerdown = e => { cv.setPointerCapture(e.pointerId); const k = SKY.VW / cv.clientWidth; drag = { x: e.clientX, y: e.clientY, cam: { ...cam }, k, moved: 0 }; glide = null };
  cv.onpointermove = e => { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.moved = Math.max(drag.moved, Math.abs(dx) + Math.abs(dy)); cam = clamp({ x: Math.round(drag.cam.x - dx * drag.k), y: Math.round(drag.cam.y - dy * drag.k) }) };
  cv.onpointerup = e => {
    if (drag && drag.moved < 6) {
      const r = cv.getBoundingClientRect(), wx = cam.x + (e.clientX - r.left) * drag.k, wy = cam.y + (e.clientY - r.top) * drag.k;
      const hit = mine.find(id => { const [ox, oy] = SKY.at[id], [bw, bh] = SKY.box; return wx >= ox && wx <= ox + bw && wy >= oy && wy <= oy + bh });
      if (hit) { skySel = hit; list(); const b = bankById(hit); toast(`${b.star} · ${b.name} · 亮了 ${constLit(hit)} / ${CONST_SHAPES[hit].pts.length} 顆`) }
    }
    drag = null;
  };
  let order = 0;
  document.getElementById("focus").onclick = () => { order = (mine.indexOf(skySel) + (Math.abs(cam.x - clamp(centerOn(skySel)).x) + Math.abs(cam.y - clamp(centerOn(skySel)).y) < 4 ? 1 : 0)) % mine.length; focus(mine[order]) };
  document.getElementById("back").onclick = () => go("home");
  document.getElementById("toBanks").onclick = () => go("banks");
  list();
  let last = 0;
  const loop = ts => {
    if (glide) { const p = Math.min(1, (ts - glide.t0) / 450), e = 1 - Math.pow(1 - p, 3); cam = { x: Math.round(glide.from.x + (glide.to.x - glide.from.x) * e), y: Math.round(glide.from.y + (glide.to.y - glide.from.y) * e) }; if (p >= 1) glide = null }
    if (ts - last > 180) { last = ts; tk++ }
    drawSky(cv, cam, tk, mine, skySel);
    anim = requestAnimationFrame(loop);
  };
  drawSky(cv, cam, 0, mine, skySel); anim = requestAnimationFrame(loop);
}

/* ---------- 關於 B612 與隱私 ---------- */
const AUTHOR = "嘎哩補幾";
function renderAbout() {
  app.innerHTML = `
  <div class="qtop" style="grid-template-columns:auto 1fr"><button class="btn small" id="back" aria-label="回到設定">✕</button><h2 style="font-size:18px">關於 B612</h2></div>
  <section class="sect">
    <h3>B612 單字星球</h3>
    <p>一顆很小的星球，每天清三座火山，把英文單字一個一個馴養成夜空裡的星星。</p>
    <p class="note">製作：${esc(AUTHOR)}<br>版本：${esc(APP_VERSION)}</p>
  </section>
  <section class="sect">
    <h3>故事與音樂</h3>
    <p class="note">故事靈感來自聖修伯里（Antoine de Saint-Exupéry）的《小王子》。遊戲裡的對話和說明都是重新寫的，不是書中原文。</p>
    <p class="note">背景音樂〈小王子〉：${esc(AUTHOR)} 作曲。〈八音盒〉：B612 原創 8-bit 小曲。</p>
  </section>
  <section class="sect">
    <h3>單字</h3>
    <p class="note">單元順序參考 Hackers《新制多益 全新!TOEIC 單字大全》。例句、中文翻譯和記憶法都是 B612 自己寫的。發音使用手機內建的英文語音。</p>
  </section>
  <section class="sect">
    <h3>隱私說明</h3>
    <p class="note"><b>存了什麼：</b>註冊時的 Email、暱稱、考試日期，以及學習進度（每個字學到哪裡、夕陽、玫瑰等）。雲端每天另外保留一份前一天的進度，最多 ${SNAP_DAYS} 天，給「進度時光機」用。</p>
    <p class="note"><b>誰看得到：</b>只有你自己能讀寫自己的進度，其他使用者看不到。網站管理者在後台看得到 Email 和進度資料，但不會拿去做別的用途，也不會給任何人。</p>
    <p class="note"><b>沒有的東西：</b>沒有廣告、沒有追蹤。音樂檔如果是你自己選的，只存在你的手機裡，不會上傳。</p>
    <p class="note"><b>試玩：</b>沒有註冊時，進度只存在這支手機的瀏覽器裡。</p>
    <p class="note"><b>怎麼刪除：</b>設定 → 帳號 → 刪除帳號。雲端的進度和時光機會一起刪掉，沒辦法復原。</p>
    <p class="note">網站的字型由 Google Fonts 提供，帳號與進度存放在 Supabase。</p>
  </section>`;
  document.getElementById("back").onclick = () => go("settings");
}

const STORY = [
  { img: "planet", text: "這是 B612，一顆比房子大不了多少的星球。小王子住在這裡，還有一朵很驕傲的玫瑰。" },
  { img: "volHot", text: "每天早上，火山都會冒煙。兩座活火山裡藏著新單字，死火山裡是該複習的字。三座都清乾淨，星球才會平安。" },
  { img: "tree", text: "學過的單字到了該複習的那天，如果沒有複習，就會長成猴麵包樹。拖越久長越大，要趁它們還小的時候拔掉，不然整顆星球都會被撐破。" },
  { img: "sunset", text: "小王子最喜歡看夕陽。他的星球很小，只要把椅子往後挪幾步，就能再看一次；有一天，他看了 44 次。在這裡，每天清完三座火山，你也能陪他看一次夕陽。" },
  { img: "star", text: "每個你真正記住的單字，都會變成夜空裡的一顆星星。累積夠多，就能出發去拜訪其他星球。" },
];
// Story pictures: the volcano puffs smoke, the star twinkles.
const STAR_BIG = ["....y....", "....y....", "...yhy...", "..yhFhy..", "yyhFwFhyy", "..yhFhy..", "...yhy...", "....y....", "....y...."];
const STAR_SMALL = [".........", ".........", "....y....", "...yhy...", "..yhwhy..", "...yhy...", "....y....", ".........", "........."];
function drawStory(cv, img, tk) {
  const ctx = cv.getContext("2d"); ctx.imageSmoothingEnabled = false; ctx.clearRect(0, 0, cv.width, cv.height);
  if (img === "planet") {   // B612 itself: a small planet with its rose, two volcanoes, and twinkling stars around it
    [[4, 5, 0], [34, 4, 3], [3, 30, 5], [36, 22, 2], [27, 2, 4], [9, 16, 6]].forEach(([x, y, k]) => { ctx.fillStyle = (tk + k) % 7 < 3 ? PAL.w : "#6d6a9c"; ctx.fillRect(x, y, 1, 1) });
    disc(ctx, 20, 26, 11, "#c49a68");
    ctx.fillStyle = shadeHex("#c49a68", .7); [[15, 28], [23, 31], [19, 22], [25, 25]].forEach(([x, y]) => ctx.fillRect(x, y, 2, 1));
    // the rose and two volcanoes stand on the curved ground, each tilted to the planet's surface
    const on = (rows, ang) => { const c = sprCanvas(rows); ctx.save(); ctx.translate(20, 26); ctx.rotate(ang); ctx.drawImage(c, -Math.floor(c.width / 2), -11 - c.height + 1); ctx.restore() };
    on(["..dod..", ".vvvvv.", "vvvvvvV", "vvvvvVV"], -0.75); on(["..ddd..", ".xxxxx.", "xxxxxxX", "xxxxxXX"], 0.8); on(SPR.rose, 0.05);
    return;
  }
  if (img === "sunset") {   // the sun sinking behind the edge of a tiny planet, the prince watching
    const bands = ["#2b2f6b", "#4c3a78", "#8a4c7c", "#c8636d", "#ee8f5c", "#f6b766"];
    bands.forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(0, i * 5, 40, 5) }); ctx.fillStyle = bands[5]; ctx.fillRect(0, 30, 40, 10);
    const sy = 22 + (tk % 24) * 0.4; ctx.fillStyle = "#ffe08a";
    for (let y = -5; y <= 5; y++) { const hw = Math.floor(Math.sqrt(25 - y * y)); ctx.fillRect(27 - hw, Math.round(sy) + y, hw * 2 + 1, 1) }
    disc(ctx, 20, 62, 31, "#c49a68");
    spr(ctx, SPR.prince, 7, 31 - SPR.prince.length + 1);
    return;
  }
  if (img === "star") {
    const big = tk % 8 < 5; spr(ctx, big ? STAR_BIG : STAR_SMALL, 11, 11, 2);
    [[6, 8, 0], [32, 10, 3], [8, 31, 5], [31, 30, 2]].forEach(([x, y, k]) => { if ((tk + k) % 7 < 3) { ctx.fillStyle = PAL.w; ctx.fillRect(x, y, 1, 1) } });
    return;
  }
  const rows = SPR[img], sc = 3, w = rows[0].length * sc, h = rows.length * sc, x = Math.floor((cv.width - w) / 2), y = cv.height - h - 1;
  if (img === "volHot") {
    const cx = x + Math.floor(rows[0].length / 2) * sc;
    for (let i = 0; i < 4; i++) {
      const ph = (tk + i * 4) % 16, py = Math.round(y - 1 - ph * 1.5), px = Math.round(cx + 1 + Math.sin((tk + i * 4) / 3) * 2 + ph * 0.4);
      ctx.globalAlpha = Math.max(0.15, 1 - ph / 16); ctx.fillStyle = ph < 6 ? "#d8d5e6" : "#a9a6bc";
      const r = 3 + Math.floor(ph / 4); ctx.fillRect(px - Math.floor(r / 2), py - r, r, r);
    }
    ctx.globalAlpha = 1;
  }
  spr(ctx, rows, x, y, sc);
}
function renderStory() {
  cancelAnimationFrame(anim); anim = null;
  const s = STORY[storyStep], last = storyStep === STORY.length - 1, n = nickName();
  app.innerHTML = `
  <div class="center-screen"><section class="sect story enter" style="text-align:center;align-items:center">
    <canvas id="storyImg" width="40" height="40" style="width:120px;height:120px;image-rendering:pixelated" aria-hidden="true"></canvas>
    <p style="font-size:16px">${storyStep === 0 && n ? `${esc(n)}，你好！<br>` : ""}${esc(s.text)}</p>
    <p class="note">${storyStep + 1} / ${STORY.length}</p>
    <div class="row" style="width:100%;gap:10px">
      <button class="btn center" id="stPrev" ${storyStep === 0 ? "disabled" : ""} style="flex:1">← 上一頁</button>
      <button class="btn gold center" id="stNext" style="flex:2">${last ? "降落到 B612" : "下一頁 →"}</button>
    </div>
    ${last ? "" : `<button class="story-skip" id="stSkip">跳過</button>`}
  </section></div>`;
  const cv = document.getElementById("storyImg");
  if (["volHot", "star", "planet", "sunset"].includes(s.img)) {
    let tk = 0, last = 0; const loop = ts => { if (ts - last > 140) { last = ts; drawStory(cv, s.img, tk++) } anim = requestAnimationFrame(loop) };
    drawStory(cv, s.img, 0); if (!matchMedia("(prefers-reduced-motion: reduce)").matches) anim = requestAnimationFrame(loop);
  } else drawIcon(cv, SPR[s.img], 3);
  const done = () => { cancelAnimationFrame(anim); anim = null; S.storySeen = true; save(); go("home") };
  document.getElementById("stNext").onclick = () => { if (last) done(); else { storyStep++; renderStory() } };
  document.getElementById("stPrev").onclick = () => { if (storyStep > 0) { storyStep--; renderStory() } };
  const sk = document.getElementById("stSkip"); if (sk) sk.onclick = done;
}

function noteSvg() { return `<svg width="20" height="20" viewBox="0 0 10 10" shape-rendering="crispEdges" aria-hidden="true"><g fill="currentColor"><rect x="4" y="1" width="1" height="6"/><rect x="5" y="1" width="3" height="1"/><rect x="7" y="2" width="1" height="4"/><rect x="2" y="6" width="3" height="2"/><rect x="5" y="5" width="3" height="2"/></g><rect class="slash" x="0" y="0" width="1" height="1" fill="none"/></svg>` }
function needBackup() { return !SB.user && seenCount() > 0 && Date.now() - (S.lastBackup || 0) > 3 * 864e5 }
async function copyBackup(after, box) {
  const code = exportCode();
  try { await navigator.clipboard.writeText(code); S.lastBackup = Date.now(); save(); toast("備份碼已複製，貼到備忘錄保存吧"); after && after() }
  catch (e) {
    if (box) { box.value = code; box.select(); toast("請手動複製下面框框裡的備份碼") }
    else { S.lastBackup = Date.now(); save(); go("settings"); setTimeout(() => { const b = document.getElementById("code"); if (b) { b.value = code; b.select() } toast("請手動複製框框裡的備份碼") }, 50) }
  }
}
function speakerSvg(s = 1) { return `<svg width="${20 * s}" height="${18 * s}" viewBox="0 0 10 9" shape-rendering="crispEdges" aria-hidden="true"><g fill="currentColor"><rect x="0" y="3" width="2" height="3"/><rect x="2" y="2" width="1" height="5"/><rect x="3" y="1" width="1" height="7"/><rect x="4" y="0" width="1" height="9"/><rect x="6" y="3" width="1" height="3"/><rect x="7" y="2" width="1" height="1"/><rect x="7" y="6" width="1" height="1"/><rect x="8" y="1" width="1" height="1"/><rect x="8" y="7" width="1" height="1"/><rect x="9" y="2" width="1" height="5"/></g></svg>` }

document.addEventListener("visibilitychange", async () => {
  if (document.hidden || !S.today || S.today.day === today() || !["home", "result", "b612", "trip", "suitcase"].includes(view)) return;
  if (SB.user) { SB.syncedOnce = false; go("title"); return }   // a new day starts from the title, after a fresh sync
  go("home");
});
/* ---------- 更新 ----------
   version.json on the site names the newest version. When it differs from this copy, a banner offers to reload,
   which fetches the new files (the service worker always asks the network first). Progress is untouched. */
async function checkUpdate(manual) {
  try {
    const r = await fetch("version.json?t=" + Date.now(), { cache: "no-store" }); const j = await r.json();
    if (j.v && j.v !== APP_VERSION) showUpdate(j.v);
    else if (manual) toast("已經是最新版本了");
  } catch (e) { if (manual) toast("沒有網路，等一下再試") }
}
function showUpdate(v) {
  let b = document.getElementById("upd");
  if (!b) { b = document.createElement("button"); b.id = "upd"; b.className = "upd"; document.body.appendChild(b) }
  b.textContent = "✨ 有新版本（" + v + "），點這裡更新"; b.hidden = false;
  b.onclick = async () => {
    b.textContent = "更新中⋯";
    try { const reg = await navigator.serviceWorker?.getRegistration(); await reg?.update() } catch (e) { }
    location.reload();
  };
}
setTimeout(() => checkUpdate(false), 1500);
document.addEventListener("visibilitychange", () => { if (!document.hidden) checkUpdate(false) });
sbInit();
if ("serviceWorker" in navigator && location.protocol === "https:") {
  // updateViaCache "none": always fetch sw.js fresh, and re-check whenever the app comes back to the front.
  navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then(reg => {
    document.addEventListener("visibilitychange", () => { if (!document.hidden) reg.update().catch(() => { }) });
  }).catch(() => { });
}
async function forceUpdate() {
  toast("正在下載最新版⋯", 4000);
  try { const regs = await navigator.serviceWorker?.getRegistrations(); for (const r of regs || []) await r.unregister() } catch (e) { }
  try { for (const k of await caches.keys()) await caches.delete(k) } catch (e) { }
  location.replace(location.pathname + "?v=" + Date.now());
}
// the first render() is at the end of js/earth-game.js, because the cover may need the pictures of Earth
