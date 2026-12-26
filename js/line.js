/* B612 × LINE 單字信箱 — the page that links LINE to this account, and collecting the words kept there.
   Words typed to the LINE bot wait in Supabase (supabase/linebox.sql). Once "放進花園" is pressed in LINE, the next time
   B612 opens they blow into the seed bag. The bot itself is supabase/functions/line-bot. Loaded after app.js. */
const LINE_ID = () => (window.B612_LINE_ID || "").trim();   // the bot's public @id, in config.js
const LINE_QR_LIB = "https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js";
function lineChatUrl(code) { return `https://line.me/R/oaMessage/${encodeURIComponent(LINE_ID())}/?${encodeURIComponent(code)}` }   // opens the chat with the code already typed
// true / false = linked or not; null = not available (not signed in, offline, or the database part is not set up)
async function lineLinked() { try { return !!(await seedRpc("is_line_linked")) } catch (e) { return null } }

/* ---------- 風把種子吹來 ----------
   Fetch, save, sync, and only then tell the database they arrived: if anything breaks on the way they simply come
   again next time, and a word already in the bag is never added twice. Returns how many new seeds arrived. */
let lineBusy = false;
async function lineCollect() {
  if (lineBusy || !SB.user || !SB.syncedOnce || !sbSafeToSwap()) return 0;
  lineBusy = true; const uid = SB.user.id, here = () => SB.user && SB.user.id === uid && SB.syncedOnce && sbSafeToSwap();
  try {
    const rows = await seedRpc("list_line_seeds") || [];
    if (!rows.length || !here()) return 0;
    const list = rowsToSeeds(rows.map(r => { const d = r.data || {}; return [d.w, d.pos, d.zh, d.ex, d.exZh, d.tip] }));
    const known = new Set(list.filter(sd => { const c = CANON.get(sd.w.toLowerCase()), x = c && S.words[c]; return x && x.seen && !x.g }).map(sd => sd.w.toLowerCase()));
    const old = new Set((S.seeds || []).map(sd => sd.w.toLowerCase())), n = list.filter(sd => !old.has(sd.w.toLowerCase()) && !known.has(sd.w.toLowerCase())).length;
    addSeeds(list);
    if (n) { if (view === "home") render(); toast(`風吹來 ${n} 顆種子，放進種子袋了`, 3600) }
    SB.state = ""; await sbSync();
    if (SB.state !== "ok" || !SB.user || SB.user.id !== uid) return n;   // not safely in the cloud yet: do not tick them off
    const have = new Set((S.seeds || []).map(sd => sd.w.toLowerCase()));
    const ids = rows.filter(r => r.data && have.has(String(r.data.w || "").trim().toLowerCase())).map(r => r.id);
    if (ids.length) await seedRpc("ack_line_seeds", { p_ids: ids });
    return n;
  } catch (e) { return 0 }   // offline, or the LINE part is not set up yet
  finally { lineBusy = false }
}
document.addEventListener("visibilitychange", () => { if (!document.hidden) lineCollect() });

/* ---------- 連結 LINE ---------- */
const FLUFF = [".w.w.", ".www.", "..z..", "..N.."];
function lineScene(cv) {   // B612 at night, with seeds drifting past the prince on the wind
  const g = cv.getContext("2d"), still = matchMedia("(prefers-reduced-motion: reduce)").matches; let last = 0, t = 120;
  const frame = () => {
    drawScene(cv, tick, sceneOpts(0));
    for (let i = 0; i < 6; i++) spr(g, FLUFF, Math.round((t * 0.22 + i * 23) % (W + 16)) - 10, Math.round(6 + i * 4 + Math.sin((t + i * 40) / 26) * 3));
  };
  const loop = ts => { if (ts - last > 60) { last = ts; t++; if (t % 2) tick++; frame() } anim = requestAnimationFrame(loop) };
  frame(); if (!still) anim = requestAnimationFrame(loop);
}
let linePoll = null;
async function renderLine() {
  clearInterval(linePoll);
  app.innerHTML = `
  <div class="qtop" style="grid-template-columns:auto 1fr"><button class="btn small" id="back" aria-label="回到設定">✕</button><h2 style="font-size:18px">LINE 單字信箱</h2></div>
  <div class="stage"><canvas class="scene" id="scene" width="${W}" height="${H}" role="img" aria-label="風把種子吹向 B612 上的小王子"></canvas></div>
  <section class="sect" id="lnBox"><p class="note">確認中⋯</p></section>`;
  const $ = id => document.getElementById(id), box = $("lnBox"), mine = () => view === "line" && document.getElementById("lnBox") === box;
  lineScene($("scene")); $("back").onclick = () => go("settings");
  const linked = await lineLinked(); if (!mine()) return;
  if (linked === null) { box.innerHTML = `<p>${SB.user ? "現在連不上，等一下再試。" : "要先登入 B612 帳號，才能連結 LINE。"}</p>`; return }
  if (linked) {
    box.innerHTML = `<h3>LINE 已經連結好了</h3>
      <p>看到生字，打進 LINE。按「放進花園」之後，打開 B612，風就會把它們吹進種子袋。</p>
      ${LINE_ID() ? `<a class="btn gold center" style="text-decoration:none" href="https://line.me/R/ti/p/${encodeURIComponent(LINE_ID())}">打開 LINE 單字信箱</a>` : ""}
      <button class="linkbtn center" id="lnOff">解除連結</button>`;
    $("lnOff").onclick = async () => {
      if (!confirm("要解除 LINE 連結嗎？記下的單字會留著，重新連結就看得到。")) return;
      try { await seedRpc("unlink_line"); toast("解除連結了"); if (mine()) renderLineAgain() } catch (e) { toast("現在連不上，等一下再試") }
    };
    return;
  }
  let code;
  try { code = await seedRpc("create_line_link_code") } catch (e) { if (mine()) box.innerHTML = `<p>${/NOT_ADMIN/.test(e.message) ? "LINE 單字信箱還在試用，之後會開放給大家。" : "現在連不上，等一下再試。"}</p>`; return }
  if (!mine()) return;
  const id = LINE_ID(), desk = matchMedia("(hover: hover) and (pointer: fine)").matches;
  box.innerHTML = `<h3 style="text-align:center;font-size:18px">把路上遇到的單字，吹回 B612</h3>
    <p>看到生字，打進 LINE，會幫你查好、記下來。按一下，就變成花園裡的種子。</p>
    ${!id ? "" : desk ? `<div id="lnQr" style="align-self:center;background:#fff;padding:10px;width:200px;min-height:200px"></div><p class="note" style="text-align:center">用手機掃描，會打開 LINE 並填好連結碼，按「傳送」就好。</p>`
      : `<a class="btn gold center" style="text-decoration:none" href="${esc(lineChatUrl(code))}">加入 LINE 並連結</a><p class="note" style="text-align:center">LINE 會填好連結碼，按「傳送」就好。</p>`}
    <div class="peek"><span class="note">${id ? "沒自動填好？傳這組碼給它" : "把這組碼傳給 LINE 單字信箱"}（10 分鐘內有效）</span>
      <div class="row" style="justify-content:flex-start;gap:12px"><span class="code" lang="en" style="font-size:20px;letter-spacing:.04em">${esc(code)}</span><button class="linkbtn" id="lnCopy">複製</button></div></div>
    <button class="linkbtn center" id="lnLater">之後再說</button>`;
  $("lnCopy").onclick = async () => { try { await navigator.clipboard.writeText(code); toast("連結碼複製好了") } catch (e) { toast(code, 4000) } };
  $("lnLater").onclick = () => go("settings");
  if (id && desk) lineQr($("lnQr"), lineChatUrl(code));
  // the code is sent from LINE, so ask now and then whether it has arrived; it is only good for ten minutes
  const t0 = Date.now();
  linePoll = setInterval(async () => {
    if (!mine()) return clearInterval(linePoll);
    if (Date.now() - t0 > 6e5) { clearInterval(linePoll); box.innerHTML = `<p>這組碼過期了。</p><button class="btn gold center" id="lnNew">再拿一組</button>`; $("lnNew").onclick = renderLineAgain; return }
    if (document.hidden) return;
    if (await lineLinked() && mine()) { clearInterval(linePoll); toast("LINE 連結好了"); renderLineAgain() }
  }, 3000);
}
function renderLineAgain() { go("line") }
async function lineQr(el, url) {
  try {
    if (!window.qrcode) await new Promise((ok, no) => { const s = document.createElement("script"); s.src = LINE_QR_LIB; s.onload = ok; s.onerror = no; document.head.append(s) });
    const qr = qrcode(0, "M"); qr.addData(url); qr.make(); el.innerHTML = qr.createSvgTag({ scalable: true, margin: 0 });
  } catch (e) { el.remove() }   // the code below still works
}
VIEWS.line = renderLine;
// Settings: for now only the author sees the way in, and only once the database part is set up.
async function lineEntry() {
  if (!(await isSeedAdmin())) return;
  const on = await lineLinked(), el = document.getElementById("lineEntry"); if (on === null || !el || view !== "settings") return;
  el.innerHTML = `<button class="btn small" id="toLine" style="margin-top:8px">${on ? "LINE 單字信箱（已連結）" : "連結 LINE 記單字"}</button>`;
  document.getElementById("toLine").onclick = () => go("line");
}
