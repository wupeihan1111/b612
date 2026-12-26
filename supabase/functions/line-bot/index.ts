// @ts-nocheck
/* B612 單字信箱 — the LINE bot (Supabase Edge Function).
   You type a word in LINE; it looks the word up, keeps it in your box (table line_words) and sends the box to the
   garden when you ask. B612 collects the sent words itself the next time it opens; the bot only READS progress.

   Plain JavaScript with no imports, so tests/linebot.html can run this very file in a browser.
   Secrets (set in Supabase, never in a file): LINE_CHANNEL_SECRET, LINE_CHANNEL_ACCESS_TOKEN, GEMINI_API_KEY.
   LINE does not send a Supabase login, so deploy with JWT checks off; the signature check below takes their place. */
const env = k => Deno.env.get(k) || "";
const SITE = "https://wupeihan1111.github.io/b612/";
const OPEN_B612 = SITE + "?openExternalBrowser=1";   // LINE opens it in the phone's own browser, where you are signed in
const MODEL = env("GEMINI_MODEL") || "gemini-3.5-flash-lite";
const REMIND = 10, PAGE = 10, MAX_WORDS = 5;
const WORD_RE = /^[A-Za-z][A-Za-z '.\-]{0,39}$/;   // same rule as the seeds in js/app.js
const LIMITS = { w: 40, pos: 12, zh: 60, ex: 300, exZh: 200, tip: 200 };

/* ---------- database ---------- */
function adminKey() {
  if (env("SUPABASE_SERVICE_ROLE_KEY")) return env("SUPABASE_SERVICE_ROLE_KEY");
  try { return JSON.parse(env("SUPABASE_SECRET_KEYS")).default || "" } catch (e) { return "" }
}
async function db(path, method = "GET", body, prefer) {
  const key = adminKey(), headers = { apikey: key, "Content-Type": "application/json" };
  if (key.startsWith("ey")) headers.Authorization = "Bearer " + key;
  if (prefer) headers.Prefer = prefer;
  const r = await fetch(env("SUPABASE_URL") + "/rest/v1/" + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  if (!r.ok) throw new Error(`db ${method} ${path.split("?")[0]} ${r.status} ${await r.text()}`);
  const t = await r.text(); return t ? JSON.parse(t) : null;
}
const q = encodeURIComponent;
async function userOf(lineId) { const r = await db(`line_links?select=user_id&line_user_id=eq.${q(lineId)}`); return r[0] ? r[0].user_id : null }
const boxOf = uid => db(`line_words?select=id,k,data&user_id=eq.${uid}&status=eq.box&order=created_at.desc`);
async function progressOf(uid) { const r = await db(`progress?select=state&user_id=eq.${uid}`); return (r[0] && r[0].state) || {} }

/* ---------- looking a word up: the word bank first, then words asked before, then the AI ---------- */
let bank = null;
async function wordBank() {
  if (!bank) { try { const r = await fetch(SITE + "data/lookup.json"); if (r.ok) bank = await r.json() } catch (e) { } }
  return bank || {};   // without it every word simply goes to the AI
}
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k) ? o[k] : null;
const PROMPT = `你是英文單字卡編輯，使用者是準備多益的台灣人。使用者會給一個英文單字或片語，請填寫單字卡。
- valid：是真的英文單字或片語就填 true；拼錯或不是英文填 false，並在 suggest 填最可能的正確拼法（猜不到就留空）。
- w：原形（applied→apply、tents→tent）；片語照原樣。除了專有名詞都用小寫。
- pos：只能用 n. v. adj. adv. prep. conj. phr.，兩種都常用就寫 n./v.
- zh：繁體中文（台灣用語），1～2 個最常用的意思，用「；」分開，簡短。
- ex：自己寫一句 8～16 個字的自然英文例句，生活或職場情境，一定要出現這個單字。不要抄書或網路上的句子。
- exZh：例句的繁體中文翻譯。
- tip：一句話幫助記憶（字根、聯想或常用搭配），50 字以內；必須正確，沒把握就留空。
- movie：英文片名裡就有這個單字、而且你非常確定真的存在的知名電影，填「英文片名（台灣中文片名）」。沒有或不確定就留空，不要編造。`;
const SCHEMA = {
  type: "object",
  properties: Object.fromEntries([["valid", "boolean"], ...["suggest", "w", "pos", "zh", "ex", "exZh", "tip", "movie"].map(k => [k, "string"])].map(([k, type]) => [k, { type }])),
  required: ["valid", "suggest", "w", "pos", "zh", "ex", "exZh", "tip", "movie"],
};
async function askAI(word) {
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": env("GEMINI_API_KEY") }, signal: AbortSignal.timeout(20000),
    body: JSON.stringify({ systemInstruction: { parts: [{ text: PROMPT }] }, contents: [{ role: "user", parts: [{ text: word }] }], generationConfig: { responseMimeType: "application/json", responseJsonSchema: SCHEMA } }),
  });
  if (!r.ok) throw new Error(`ai ${r.status} ${(await r.text()).slice(0, 300)}`);
  const j = await r.json(), parts = (((j.candidates || [])[0] || {}).content || {}).parts || [];
  return cleanCard(JSON.parse(parts.filter(p => !p.thought).map(p => p.text || "").join("")));
}
// Never trust the answer's shape: trim it to the site's limits, and drop a film whose title lacks the word.
function cleanCard(a) {
  const s = (v, n) => String(v == null ? "" : v).replace(/\s+/g, " ").trim().slice(0, n);
  if (!a || !a.valid) return { valid: false, suggest: WORD_RE.test(s(a && a.suggest, 40)) ? s(a.suggest, 40) : "" };
  const c = {}; Object.keys(LIMITS).forEach(k => c[k] = s(a[k], LIMITS[k]));
  if (!WORD_RE.test(c.w) || !c.zh) throw new Error("ai gave an unusable card");
  const film = s(a.movie, 80);
  if (film.toLowerCase().includes(c.w.toLowerCase())) c.tip = s((c.tip ? c.tip + "　" : "") + "電影：" + film, LIMITS.tip);
  return Object.assign({ valid: true }, c);
}
// Returns { card, book } — card null when nothing could look it up right now.
async function lookUp(word) {
  const k = word.toLowerCase(), words = await wordBank();
  if (own(words, k)) return { card: words[k], book: words[k] };
  let card = null;
  try {
    const hit = await db(`line_lookups?select=data&k=eq.${q(k)}`);
    if (hit[0]) card = hit[0].data;
    else {
      card = await askAI(word);
      await db("line_lookups?on_conflict=k", "POST", { k, data: card }, "resolution=ignore-duplicates,return=minimal");
    }
  } catch (e) { console.error("lookup", String(e)) }
  if (card && card.valid === false) return { card, book: null };
  const book = card && own(words, card.w.toLowerCase());
  return { card: book || card, book };
}
const seedOf = c => ({ w: c.w, pos: c.pos, zh: c.zh, ex: c.ex, exZh: c.exZh, tip: c.tip || "" });

/* ---------- LINE messages ---------- */
const C = { ink: "#22284a", sub: "#7a7f99", gold: "#b07d1e", leaf: "#3f7d4e", red: "#b4554d", sky: "#2f6fa8" };
const text = t => ({ type: "text", text: t });
const T = (t, o = {}) => Object.assign({ type: "text", text: t, wrap: true, size: "sm", color: C.ink }, o);
const link = (label, action, color = C.leaf) => ({ type: "button", height: "sm", style: "link", color, action: Object.assign({ label }, action) });
const say = t => ({ type: "message", text: t });
const flex = (altText, contents) => ({ type: "flex", altText: altText.slice(0, 300), contents });
const box = (contents, o = {}) => Object.assign({ type: "box", layout: "vertical", contents }, o);
// one word; row (its place in the box) adds the two buttons
function wordBubble(c, note, row) {
  const body = [
    { type: "box", layout: "baseline", spacing: "sm", contents: [T(c.w, { size: "xl", weight: "bold", flex: 0 }), ...(c.pos ? [T(c.pos, { color: C.sub })] : [])] },
    T(c.zh || "解釋等一下補上", { size: "md" }),
    ...(c.ex ? [T(c.ex, { margin: "lg" })] : []), ...(c.exZh ? [T(c.exZh, { size: "xs", color: C.sub })] : []),
    ...(c.tip ? [T("怎麼記", { size: "xs", color: C.gold, margin: "lg" }), T(c.tip)] : []),
    ...(note ? [T(note, { size: "xs", color: C.leaf, margin: "lg" })] : []),
  ];
  const b = { type: "bubble", body: box(body, { spacing: "xs" }) };
  if (row) b.footer = { type: "box", layout: "horizontal", contents: [
    link("改一下", { type: "postback", data: "edit", inputOption: "openKeyboard", fillInText: `改 ${c.w} ${c.zh || ""}` }),
    link("刪掉", { type: "postback", data: "del:" + row.id, displayText: `刪掉 ${c.w}` }, C.red)] };
  return b;
}
const cards = (alt, bubbles) => flex(alt, bubbles.length === 1 ? bubbles[0] : { type: "carousel", contents: bubbles });
function remindBubble(rows) {
  const names = rows.slice(0, 3).map(r => r.data ? r.data.w : r.k).join("、");
  return flex(`風吹來 ${rows.length} 顆種子了`, { type: "bubble",
    body: box([T(`風吹來 ${rows.length} 顆種子了`, { size: "md", weight: "bold" }), T(`${names}⋯要放進花園嗎？`, { color: C.sub })], { spacing: "sm" }),
    footer: { type: "box", layout: "horizontal", contents: [link("先看一下", say("我的單字")), link("放進花園", say("放進花園"))] } });
}
const openBubble = (title, lines, label = "打開 B612") => flex(title, { type: "bubble",
  body: box([T(title, { size: "md", weight: "bold" }), ...lines.map(l => T(l, { color: C.sub }))], { spacing: "sm" }),
  footer: box([link(label, { type: "uri", uri: OPEN_B612 })]) });
// The first words are for everybody, whatever story they pick later, so nothing here belongs to one story (author, 12/27).
const LINK_STEPS = "1. 打開 B612，進入「設定」\n2. 找到「連結 LINE」，照著按\n3. 回到這裡按傳送，就完成了";
const HOW_LINK = "還沒連結你的帳號，先做這三步：\n\n" + LINK_STEPS + "\n\n（連結碼 10 分鐘內有效）";
/* Two cards with a little film on top (tools/line_welcome.py draws them; LINE plays APNG up to 300 KB). Someone who has
   just joined is called by their LINE name; once linked, by the nickname they chose in B612. Without a name it still reads well. */
const film = name => ({ type: "image", url: SITE + `icons/line/${name}.png`, size: "full", aspectRatio: "5:3", aspectMode: "cover", animated: true });
const row = (icon, t) => ({ type: "box", layout: "horizontal", spacing: "md", alignItems: "center", contents: [{ type: "image", url: SITE + `icons/line/${icon}.png`, size: "24px", flex: 0 }, T(t, { flex: 1 })] });
const card = (alt, name, title, rows, button) => flex(alt, { type: "bubble", hero: film(name), body: box([T(title, { size: "lg", weight: "bold" }), box(rows, { spacing: "md", margin: "lg" })]), footer: box([button]) });
const guide = () => link("看使用說明", say("說明"), C.sky);
const welcomeCard = (name, linked) => card("你的單字信箱開張了", "welcome", name ? `Hello，${name}\n你的單字信箱開張了` : "Hello，你的單字信箱開張了",
  [row("send", "路上看到生字，隨手寄過來"), row("find", "我幫你查好、整理成單字卡"), row("keep", "按一下放進系統，開始背")],
  linked ? guide() : link("連結我的帳號", { type: "uri", uri: OPEN_B612 + "#line" }, C.sky));
const linkedCard = name => card("連結好了", "linked", name ? `${name}，連結好了` : "連結好了", [row("send", "現在就寄第一個字給我吧，例如 umbrella")], guide());
const nickOf = async uid => { const p = (await progressOf(uid)).profile; return String((p && p.nick) || "").trim().slice(0, 20) };
async function welcome(lineId) {
  const uid = await userOf(lineId); let name = uid ? await nickOf(uid) : "";
  if (!name) name = await lineCall("GET", "profile/" + lineId).then(p => String(p.displayName || "").trim().slice(0, 20)).catch(() => "");
  return [welcomeCard(name, !!uid)];
}
const HELP = "遇到生字，直接把英文打進來就好，我會查好、記下來。\n一次最多 5 個字，一行一個。\n\n我的單字：看還沒放進花園的字\n放進花園：把記下的字變成種子，打開 B612 就能播種\n今天複習：看今天還有什麼要做\n\n想改中文，這樣傳：\n改 apple 蘋果\n\n解釋是 AI 寫的，偶爾會錯。打進來的字會送給 AI 查，請不要輸入私人的事。";

/* ---------- what each message does: every handler returns the messages to reply with ---------- */
// taipei day number, the same count as dayNum() in js/app.js
const today = () => Math.floor((Date.now() + 8 * 36e5) / 864e5);

async function addWords(uid, list) {
  const before = await boxOf(uid), state = await progressOf(uid), out = [], notes = [];
  const found = await Promise.all(list.map(async w => ({ w, r: await lookUp(w) })));
  let added = 0;
  for (const { w, r: { card, book } } of found) {
    if (card && card.valid === false) { notes.push(`「${w}」好像不是英文單字，沒有記下來。${card.suggest ? `是不是 ${card.suggest}？` : ""}`); continue }
    const learned = book && own(state.words || {}, book.id);
    if (learned && learned.seen) { out.push(wordBubble(book, learned.g ? "這個字已經種在你的花園裡了" : `火山學過這個字了（${book.unit}），不用再種`)); continue }
    const k = (card ? card.w : w).toLowerCase();
    const row = (await db("line_words?on_conflict=user_id,k", "POST", { user_id: uid, k, data: card ? seedOf(card) : null }, "resolution=ignore-duplicates,return=representation"))[0];
    if (row) {
      added++;
      if (!card) notes.push(`「${w}」先記下來了，現在查不到解釋，之後會自動補上。`);
      else out.push(wordBubble(card, book ? `單字庫也有這個字（${book.unit}），進度會共用` : "", row));
    } else {
      const old = (await db(`line_words?select=id,data,status&user_id=eq.${uid}&k=eq.${q(k)}`))[0] || {};
      if (card) out.push(wordBubble(old.data || card, old.status === "box" ? "信箱裡已經有這個字了" : "這個字已經送去花園了", old.status === "box" ? old : null));
      else notes.push(`「${w}」已經記過了。`);
    }
  }
  const total = before.length + added, msgs = out.length ? [cards(list.join("、"), out)] : [];
  if (added) notes.push(`記好了，信箱裡有 ${total} 個字`);
  if (notes.length) msgs.push(text(notes.join("\n")));
  if (Math.floor(total / REMIND) > Math.floor(before.length / REMIND)) msgs.push(remindBubble(await boxOf(uid)));
  return msgs;
}
// words that were kept while the AI was unreachable: try again, a few at a time
async function fillPending(uid) {
  const rows = (await boxOf(uid)).filter(r => !r.data).slice(0, MAX_WORDS);
  await Promise.all(rows.map(async r => {
    const { card } = await lookUp(r.k);
    if (!card) return;
    const one = `line_words?id=eq.${r.id}`;
    if (card.valid === false) return db(one, "DELETE");
    try { await db(one, "PATCH", { k: card.w.toLowerCase(), data: seedOf(card) }) }
    catch (e) { if (/ 409 /.test(String(e))) await db(one, "DELETE"); else throw e }   // its base form is already kept
  }));
}
async function showBox(uid, from = 0) {
  if (!from) await fillPending(uid);
  const rows = await boxOf(uid), page = rows.slice(from, from + PAGE), rest = rows.length - from - page.length;
  if (!page.length) return [text("信箱是空的。遇到生字時，直接把英文打進來就好。")];
  const m = text(`信箱裡有 ${rows.length} 個字${rest > 0 ? `，還有 ${rest} 個沒列出來` : ""}`), items = [{ type: "action", action: { type: "message", label: "放進花園", text: "放進花園" } }];
  if (rest > 0) items.unshift({ type: "action", action: { type: "postback", label: "看更多", data: "list:" + (from + PAGE), displayText: "看更多" } });
  m.quickReply = { items };
  return [cards("我的單字", page.map(r => wordBubble(r.data || { w: r.k }, "", r))), m];
}
async function sendToGarden(uid) {
  await fillPending(uid);
  const sent = await db(`line_words?user_id=eq.${uid}&status=eq.box&data=not.is.null`, "PATCH", { status: "sent" }, "return=representation"), left = (await boxOf(uid)).length;
  const wait = left ? [`有 ${left} 個字還沒查到解釋，先留在信箱`] : [];
  if (!sent.length) return [text(wait[0] || "信箱是空的，還沒有字可以放進花園。")];
  return [openBubble(`${sent.length} 顆種子準備好了`, ["打開 B612，它們就會飄進你的種子袋。", ...wait])];
}
async function todayPlan(uid) {
  const s = await progressOf(uid), t = today(), all = Object.values(s.words || {});
  // same words as thirstyIds() in js/app.js, but told apart: flowers already drawn into the field guide are thirsty
  // too, and the garden picture does not show them
  const thirsty = all.filter(x => x && x.g && x.due <= t), dry = thirsty.length, book = thirsty.filter(x => x.drawn).length;
  const done = s.today && s.today.day === t ? (s.today.done || []).filter(Boolean).length : 0;
  return [openBubble(dry || done < 3 ? "今天還有這些" : "今天都做完了", [
    ...(dry - book || !dry ? [dry ? `花園：${dry - book} 株口渴` : "花園：沒有口渴的植物"] : []),
    ...(book ? [`植物圖鑑：${book} 朵口渴（到花園按「澆水」一起複習）`] : []),
    done < 3 ? `火山：還剩 ${3 - done} 座` : "火山：三座都清好了", "（以 B612 上次存到雲端的為準）"])];
}
async function editWord(uid, w, zh) {
  const r = (await db(`line_words?select=id,data&user_id=eq.${uid}&k=eq.${q(w.toLowerCase())}&status=eq.box`))[0];
  if (!r) return [text(`信箱裡沒有「${w}」。放進花園之後的字，不能在這裡改。`)];
  const data = Object.assign({ w, pos: "", ex: "", exZh: "", tip: "" }, r.data, { zh: zh.trim().slice(0, LIMITS.zh) });
  await db(`line_words?id=eq.${r.id}`, "PATCH", { data });
  return [cards("改好了", [wordBubble(data, "改好了", r)])];
}
/* The menu under the chat puts itself up: after a message is answered, the bot checks that the menu everybody sees is
   the one drawn in MENU_PIC, and replaces it if not. To change the picture, save it under a NEW file name and change
   MENU_PIC: the name is how the bot can tell. If the site does not have the file yet, the old menu simply stays. */
const MENU = ["我的單字", "放進花園", "今天複習", "說明"], MENU_PIC = "icons/line-menu.png", MENU_NAME = "b612 " + MENU_PIC;
let menuNext = 0;   // when to look again: never once it is right, 10 minutes after something went wrong
async function lineCall(method, path, body, type = "application/json", host = "api.line.me") {
  const r = await fetch(`https://${host}/v2/bot/${path}`, { method, headers: Object.assign({ Authorization: "Bearer " + env("LINE_CHANNEL_ACCESS_TOKEN") }, body ? { "Content-Type": type } : {}), body });
  if (!r.ok) throw new Error(`line ${method} ${path} ${r.status} ${await r.text()}`);
  return r.json();
}
async function keepMenu() {
  if (Date.now() < menuNext) return;
  menuNext = Date.now() + 6e5;
  try {
    const ours = (await lineCall("GET", "richmenu/list")).richmenus.filter(m => /^b612( |$)/.test(m.name));
    const shown = await lineCall("GET", "user/all/richmenu").catch(() => ({}));   // LINE answers 404 when there is none
    if (!ours.some(m => m.name === MENU_NAME && m.richMenuId === shown.richMenuId)) {
      const pic = await fetch(SITE + MENU_PIC); if (!pic.ok) throw new Error("no menu picture yet " + pic.status);
      const image = await pic.arrayBuffer();
      const { richMenuId } = await lineCall("POST", "richmenu", JSON.stringify({
        size: { width: 2500, height: 843 }, selected: true, name: MENU_NAME, chatBarText: "選單",
        areas: MENU.map((t, i) => ({ bounds: { x: i * 625, y: 0, width: 625, height: 843 }, action: say(t) })) }));
      try {
        await lineCall("POST", `richmenu/${richMenuId}/content`, image, "image/png", "api-data.line.me");
        await lineCall("POST", "user/all/richmenu/" + richMenuId);
      } catch (e) { await lineCall("DELETE", "richmenu/" + richMenuId).catch(() => { }); throw e }
      for (const m of ours) await lineCall("DELETE", "richmenu/" + m.richMenuId).catch(e => console.error("menu", String(e)));
    }
    menuNext = Infinity;
  } catch (e) { console.error("menu", String(e)) }
}
async function onText(lineId, raw) {
  const t = raw.trim();
  if (/^B612-[0-9A-F]{8}$/i.test(t)) {
    const ok = await db("rpc/claim_line_link_code", "POST", { p_code: t, p_line_user_id: lineId });
    return [ok ? linkedCard(await nickOf(await userOf(lineId))) : text("這組碼不對，或超過 10 分鐘了。請回 B612 再拿一組新的。")];
  }
  const uid = await userOf(lineId);
  if (!uid) return [text(HOW_LINK)];
  if (t === "我的單字") return showBox(uid);
  if (t === "放進花園") return sendToGarden(uid);
  if (t === "今天複習") return todayPlan(uid);
  if (t === "說明") return [text(HELP)];
  const ed = t.match(/^改\s*([A-Za-z][A-Za-z '.\-]*?)\s+([^A-Za-z\s].*)$/);
  if (ed) return editWord(uid, ed[1], ed[2]);
  const list = [...new Map(t.split(/[\n,，、;；]+/).map(x => x.replace(/’/g, "'").replace(/\s+/g, " ").trim().replace(/[.!?]+$/, "")).filter(Boolean).map(x => [x.toLowerCase(), x])).values()];
  if (!list.length || list.some(x => !WORD_RE.test(x) || x.split(" ").length > 5)) return [text("我只看得懂英文單字或短的片語。\n一次可以打 1～5 個，一行一個。")];
  if (list.length > MAX_WORDS) return [text(`一次最多 ${MAX_WORDS} 個字，請分幾次傳給我。`)];
  return addWords(uid, list);
}
async function onPostback(lineId, data) {
  if (data === "edit") return [];   // LINE itself opens the keyboard with the text ready to change
  const uid = await userOf(lineId); if (!uid) return [text(HOW_LINK)];
  const [what, arg] = data.split(":");
  if (what === "list") return showBox(uid, Number(arg) || 0);
  if (what === "del" && /^[0-9a-f-]{36}$/.test(arg || "")) {
    const gone = await db(`line_words?id=eq.${arg}&user_id=eq.${uid}&status=eq.box`, "DELETE", undefined, "return=representation");
    return [text(gone.length ? `刪掉「${gone[0].data ? gone[0].data.w : gone[0].k}」了` : "這個字已經不在信箱裡了")];
  }
  return [];
}

/* ---------- LINE webhook ---------- */
const line = (path, body) => fetch("https://api.line.me/v2/bot/" + path, { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + env("LINE_CHANNEL_ACCESS_TOKEN") }, body: JSON.stringify(body) });
async function signedByLine(body, signature) {
  const secret = env("LINE_CHANNEL_SECRET"); if (!secret || !signature) return false;
  try {
    const enc = new TextEncoder(), key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
    return await crypto.subtle.verify("HMAC", key, Uint8Array.from(atob(signature), c => c.charCodeAt(0)), enc.encode(body));
  } catch (e) { return false }
}
async function onEvent(ev) {
  const id = ev.source && ev.source.type === "user" && ev.source.userId;   // one-to-one chats only
  if (!id || !ev.replyToken) return;
  let msgs = [];
  try {
    if (ev.type === "follow") msgs = await welcome(id);
    else if (ev.type === "postback") msgs = await onPostback(id, ev.postback.data);
    else if (ev.type === "message") {
      line("chat/loading/start", { chatId: id, loadingSeconds: 20 }).catch(() => { });   // the "typing" dots
      msgs = ev.message.type === "text" ? await onText(id, ev.message.text) : [text("我現在只看得懂文字，請把英文單字打給我。")];
    }
  } catch (e) { console.error("event", String(e)); msgs = [text("剛剛出了點問題，請再傳一次。")] }
  if (!msgs.length) return;
  const r = await line("message/reply", { replyToken: ev.replyToken, messages: msgs.slice(0, 5) });
  if (!r.ok) console.error("reply", r.status, await r.text());
}
Deno.serve(async req => {
  if (req.method !== "POST") return new Response("B612");
  const body = await req.text();
  if (!await signedByLine(body, req.headers.get("x-line-signature"))) return new Response("bad signature", { status: 401 });
  const work = Promise.all((JSON.parse(body).events || []).map(onEvent)).then(keepMenu);
  if (typeof EdgeRuntime !== "undefined") EdgeRuntime.waitUntil(work); else await work;   // answer LINE at once, keep working
  return new Response("ok");
});
