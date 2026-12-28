/* 玫瑰的信：打開一封信的動畫（一封一封試看：tests/letter.html）
   Seven letters from the rose. A migrating bird drops one beside the prince; a tap breaks the seal, the paper slides
   out and the words appear line by line, then her name and a small drawing of a rose that opens a little more with
   each letter. What she tells comes from the farewell and the early chapters of the book; that she writes is ours.
   Uses SPR, S (sound setting), sprCanvas, seeded and whenAudio from app.js, and EARTH from earth.js. */
const LETTER = (() => {
  const LW = 112, LH = 126, GO = 42, OPEN = 5.4;                  // the picture; the ground scene (84 high) sits at the bottom
  const TEXT = [
    { t: ["啊⋯⋯我才剛睡醒。", "頭髮還亂亂的，你不要看。", "", "我沒有打扮很久。", "真的沒有。"], by: "玫瑰" },
    { t: ["早餐時間到了吧？", "", "今天有人記得幫我澆水嗎？", "我不是在想你，", "我只是口渴。"], by: "玫瑰" },
    { t: ["我以前住的地方，", "比這裡好多了。", "", "⋯⋯咳、咳。", "我沒有說謊，我是感冒了。"], by: "玫瑰 留" },
    { t: ["玻璃罩，不用再幫我蓋了。", "", "我的感冒沒有那麼嚴重。", "晚上的風涼涼的，很舒服。", "我可是一朵花呢。"], by: "玫瑰 留" },
    { t: ["我身上來了兩三隻毛毛蟲。", "", "沒關係。", "想認識蝴蝶，", "總要先忍耐一下。"], by: "你的玫瑰" },
    { t: ["我說過的話，", "你不要太當真。", "", "看我做了什麼就好。", "我為你開花，", "讓你的星球香香的。"], by: "你的玫瑰" },
    { t: ["我當然喜歡你。", "你一直都不知道，", "那是我的錯。", "", "不過，你也跟我一樣傻。", "要幸福喔。"], by: "愛你的玫瑰" },
  ];
  const COL = { r: "#d9455f", R: "#a83a52", q: "#f08a9a", l: "#5da56a", L: "#3a7a4c", t: "#c98a5a", y: "#a9c94f", Y: "#6f9438", k: "#2a2440" };
  // the seven drawings: only the flower changes, from a closed bud to a full rose
  const HEAD = [
    [".....r.....", "....rRr....", "....rRr....", "....lRl....", ".....l....."],
    [".....r.....", "....rRr....", "...rrRrr...", "...rRrRr...", "...lrRrl...", "....lll...."],
    ["....r.r....", "...rrqrr...", "...rRrRr...", "...rrRrr...", "...lrrrl...", "....lll...."],
    ["....rrr....", "...rqqqrr..", "..rrRrRrr..", "..rRrrRrr..", "..rrRRrrr..", "...lrrrl...", "....lll...."],
    ["...rrrr....", "..rqqqrrr..", "..rrRRRrrr.", ".rrRrrrRrr.", ".rrrRRrRr..", "..rrrrrrr..", "...lrrrl...", "....lll...."],
    ["...rrrrr...", "..rqqqqrr..", ".rrrRRRrrr.", ".rrRrrrRrr.", ".rRrrRrRrr.", ".rrRRrrRr..", "..rrrRRrr..", "...lrrrl...", "....lll...."],
    ["...rr.rr...", "..rqqrqqr..", ".rqrRRRrqr.", "rrrRrrrRrrr", "rrRrrRrrRrr", "rrRrRRrRrrr", ".rrRrrrRrr.", "..rrRRRrr..", "...lrrrl...", "....lll...."],
  ];
  const STEM = [".....l.....", ".....l.....", ".....Ll....", ".....l..ll.", ".....l.lLl.", ".....lll...", ".ll..l.....", ".lLl.l.....", "..llll.....", ".....l.....", ".....L.....", ".....l....."];
  const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ease = p => p < .5 ? 2 * p * p : 1 - 2 * (1 - p) * (1 - p), seg = (p, a, b) => cl((p - a) / (b - a));
  const box = (c, x, y, w, h, col) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)) };
  const off = document.createElement("canvas"); off.width = LW; off.height = 84;

  /* the rose drawn on the paper: it grows from the foot of the stem, row by row. x = middle, y = foot */
  function rose(c, n, x, y, p = 1) {
    const rows = HEAD[n].concat(STEM), h = rows.length, from = Math.round(h * (1 - cl(p)));
    for (let j = from; j < h; j++) for (let i = 0; i < 11; i++) { const ch = rows[j][i]; if (ch !== ".") box(c, x - 5 + i, y - h + 1 + j, 1, 1, COL[ch]) }
    if (n >= 3 && p >= 1) [[-1, 8], [1, 5], [1, 2]].forEach(([a, b]) => box(c, x + a, y - b, 1, 1, "#3a7a4c"));   // her thorns
    if (n === 4 && p >= 1) { box(c, x + 2, y - 7, 5, 1, COL.y); box(c, x + 3, y - 8, 1, 1, COL.Y); box(c, x + 5, y - 8, 1, 1, COL.Y); box(c, x + 6, y - 8, 1, 1, COL.y); box(c, x + 6, y - 9, 1, 1, COL.k) }   // a caterpillar on the leaf
    return h;
  }
  function night(c, k) {
    const b = ["#0a0d24", "#0e1230", "#141a40", "#1b2350", "#25305f"], h = Math.ceil(LH / b.length);
    b.forEach((q, i) => { box(c, 0, i * h, LW, h + 1, q); if (i) for (let x = 0; x < LW; x += 2) { box(c, x, i * h, 1, 1, b[i - 1]); box(c, x + 1, i * h + 1, 1, 1, b[i - 1]) } });
    const r = seeded(31); for (let i = 0; i < 60; i++) box(c, Math.floor(r() * LW), Math.floor(r() * LH), 1, 1, (Math.floor(k / 3) + i) % 9 === 0 ? "#fff" : "#6a70a8");
  }

  /* 1. the birds pass over the camp and one of them lets the letter fall. sec 0–6 */
  const FALL = 2.6, ARRIVE = 6;
  function arrive(c, sec, k, stop) {
    const g = off.getContext("2d"), hop = sec > 4.3 && sec < 4.9 ? (sec - 4.3) * 10 : 0; EARTH.camp(g, stop, k, { night: true, x: 46, near: .8, starIds: [], jump: hop });
    box(c, 0, 0, LW, GO, "#0a0d24"); const r = seeded(12); for (let i = 0; i < 34; i++) box(c, Math.floor(r() * LW), Math.floor(r() * GO), 1, 1, (Math.floor(k / 3) + i) % 9 === 0 ? "#fff" : "#6a70a8");
    c.drawImage(off, 0, GO);
    const lead = 118 - sec * 27, wave = i => Math.round(Math.sin(sec * 3 + i) * 1.5);   // they come from the side of B612, the bright star
    [[0, 0], [9, -6], [10, 6], [19, -11], [20, 11]].forEach(([dx, dy], i) => { const x = Math.round(lead + dx), y = 26 + dy + wave(i); c.drawImage(sprCanvas((k + i) % 4 < 2 ? SPR.birdUp : SPR.birdDown), x, y); if (i === 0 && sec < FALL) c.drawImage(sprCanvas(EARTH.S2.letter), x - 4, y + 4) });
    if (sec >= FALL) {   // swaying down like a leaf; he jumps, catches it and holds it over his head
      const f = cl((sec - FALL) / 2), hold = GO + 49, up = Math.round(Math.sin(hop / 6 * Math.PI) * 4), x = lead0 - 4 + (40 - lead0 + 4) * ease(f) + Math.sin(f * Math.PI * 3) * 7 * (1 - f), y = 30 + (hold - 30) * f - up; c.drawImage(sprCanvas(EARTH.S2.letter), Math.round(x), Math.round(y));
      if (f >= 1 && !hop && k % 8 < 4) [[36, hold], [56, hold + 5]].forEach(([X, Y]) => { box(c, X, Y - 1, 1, 3, "#ffe9a8"); box(c, X - 1, Y, 3, 1, "#ffe9a8") });
    }
  }
  const lead0 = 118 - FALL * 27;

  /* 2. the envelope from close by. open 0 → 1: the seal breaks, the flap turns up, the folded sheet slides out, the
     envelope sinks away, the sheet comes closer and is unfolded: first the upper part, then the lower. */
  const EX = 14, EW = 84, EH = 54;
  function envelope(c, k, inn, open) {
    night(c, k);
    // in seconds; only the two turns of the paper are quick, the rest takes its time (author, 12/28)
    const at = open * OPEN, seal = seg(at, 0, .46), flap = ease(seg(at, .4, 1.32)), up = ease(seg(at, 1.32, 2.31)), sink = ease(seg(at, 2.24, 3.17)), near = ease(seg(at, 3.3, 4.09)), top = ease(seg(at, 4.25, 4.7)), low = ease(seg(at, 4.78, 5.23));
    const bob = open > 0 ? 0 : Math.round(Math.sin(k / 7) * 1), ey = 46 + (1 - ease(inn)) * 90 + bob + sink * 116, mid = EX + EW / 2;
    const fl = (h, col, edge, dir) => { for (let i = 0; i <= Math.abs(h); i++) { const w = EW * (1 - i / (Math.abs(h) + 1)); box(c, mid - w / 2, ey + i * dir, w, 1, col); box(c, mid - w / 2, ey + i * dir, 2, 1, edge); box(c, mid + w / 2 - 2, ey + i * dir, 2, 1, edge) } };
    if (sink < 1) {
      box(c, EX - 1, ey - 1, EW + 2, EH + 2, "#4a3220"); box(c, EX, ey, EW, EH, "#c9a878");           // the inside
      if (flap > .5) fl((flap - .5) * 2 * 32, "#d8bb8c", "#a8875c", -1);                              // the flap, turned up behind the paper
    }
    if (at > 1.32) folded(c, mid, (54 - up * 40) * (1 - near) + 43 * near, .72 + .28 * near, top, low);
    if (sink < 1) {
      for (let j = 0; j < EH; j++) { const w = j < 30 ? EW / 2 * (1 - (30 - j) / 30 * 0) * (j / 30) : EW / 2; box(c, EX, ey + j, w, 1, "#f1dfbb"); box(c, EX + EW - w, ey + j, w, 1, "#f1dfbb"); if (j < 30) { box(c, EX + w - 1, ey + j, 2, 1, "#c9a878"); box(c, EX + EW - w - 1, ey + j, 2, 1, "#c9a878") } }
      for (let j = 0; j < 26; j++) { const w = j / 26 * (EW / 2); box(c, EX + w, ey + EH - 1 - j, 2, 1, "#d8bf92"); box(c, EX + EW - w - 2, ey + EH - 1 - j, 2, 1, "#d8bf92") }
      if (flap <= .5) fl((1 - flap * 2) * 32, "#f7e8c8", "#c9a878", 1);
      if (seal < 1) { const s = Math.round(seal * 5), y = Math.round(ey + 30); [-1, 1].forEach(d => { for (let j = -6; j <= 6; j++) { const w = Math.floor(Math.sqrt(43 - j * j)); box(c, d < 0 ? mid - w - s : mid + s, y + j + s, w, 1, j > 3 ? "#8c2c43" : "#c23b55") } }); if (!s) c.drawImage(sprCanvas(SPR.rose.map(q => q.replace(/r/g, "s").replace(/R/g, "r").replace(/[lL]/g, "s"))), mid - 3, y - 4) }
    }
  }
  /* the sheet folded in three, always in its own proportions: it only comes closer (size .72 → 1), then the upper
     part turns up and the lower part turns down. y = top of the middle part. */
  const TH = 39;
  function folded(c, mid, y, size, top, low) {
    const w = Math.round(100 * size), h = Math.round(TH * size), x = Math.round(mid - w / 2); y = Math.round(y);
    box(c, x + 1, y + 1, w, h, "rgba(60,40,24,.45)"); box(c, x, y, w, h, "#fbf1d9");
    const turn = (hinge, dir, p) => {   // dir: which way it points once open
      const far = -Math.cos(p * Math.PI) * h, lift = Math.sin(p * Math.PI), n = Math.max(1, Math.round(Math.abs(far))), d = far < 0 ? -dir : dir, col = p < .5 ? (lift > .5 ? "#e3d2a8" : "#f1e4c4") : lift > .5 ? "#f3e6c8" : "#fbf1d9";
      for (let i = 0; i < n; i++) { const e = Math.round(4 * lift * i / n), yy = d > 0 ? hinge + i : hinge - 1 - i; box(c, x - e, yy, w + e * 2, 1, i === n - 1 && p < 1 ? "#cdb888" : col); box(c, x + w + e - 1, yy, 1, 1, "#d8c49a") }
      box(c, x, d > 0 ? hinge : hinge - 1, w, 1, p < 1 ? "#d8c49a" : "#f5e9cd");
    };
    turn(y + h, 1, low); turn(y, -1, top);   // the upper part lies on top of the lower one
  }
  function paper(c, x, y, w, h) {
    x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
    box(c, x + 1, y + 1, w, h, "rgba(60,40,24,.45)"); box(c, x, y, w, h, "#fbf1d9"); box(c, x, y + h - 1, w, 1, "#d8c49a"); box(c, x + w - 1, y, 1, h, "#e6d5ae"); box(c, x, y, w, 1, "#fffaf0");
    [TH, TH * 2].forEach(f => box(c, x, y + f, w, 1, "#f5e9cd"));   // where it was folded
  }
  // 3. the open letter: the page, with her rose in the corner
  function page(c, n, k, grow) { night(c, k); paper(c, 6, 4, 100, TH * 3); rose(c, n, 92, 114, grow) }

  /* sounds: wings and paper are short puffs of filtered noise; the seal is a small crack */
  function puff(list) {
    if (!S.settings.sfx) return;
    whenAudio(ac => {
      const nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      list.forEach(([at, len, f0, f1, vol]) => { const t = ac.currentTime + .02 + at, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = nb; f.type = "bandpass"; f.Q.value = .9; f.frequency.setValueAtTime(f0, t); f.frequency.linearRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + len * .3); g.gain.exponentialRampToValueAtTime(.0001, t + len); s.connect(f).connect(g).connect(ac.destination); s.start(t, Math.random() * .4, len + .05) });
    });
  }
  const sound = { wings: () => puff([0, .28, .56, .84, 1.12].map(t => [t, .16, 500, 300, .05])), open: () => puff([[0, .05, 2600, 1800, .16], [.35, .5, 1500, 2600, .05], [1.3, .9, 2200, 3600, .06], [4.25, .4, 1800, 3200, .06], [4.78, .4, 3000, 1700, .06]]) };

  /* Plays one letter in el. o.stop = where he is on Earth, o.done = called by the button, o.read = reading it
     again: no birds, it starts with the closed envelope. Returns a function that stops it. */
  function play(el, n, o = {}) {
    const L = TEXT[n]; let raf, last = 0, k = 0, part = "", t0 = 0, grown = 0;
    el.innerHTML = `<div class="letter" id="ltr"><canvas class="scene" width="${LW}" height="${LH}" role="img" aria-label="玫瑰寄來的信"></canvas>
      <div class="ltext" hidden><p class="lto" style="clip-path:inset(0 100% 0 0)">給小王子：</p>${L.t.map(q => `<p style="clip-path:inset(0 100% 0 0)">${q || "&nbsp;"}</p>`).join("")}</div><p class="lby" style="opacity:0" hidden>${L.by}</p></div>
      <p class="ltap note center blink" aria-live="polite">&nbsp;</p><button class="btn gold center" style="visibility:hidden">把信收好</button>`;
    const box0 = el.querySelector("#ltr"), c = el.querySelector("canvas").getContext("2d"), tx = el.querySelector(".ltext"), by = el.querySelector(".lby"), tip = el.querySelector(".ltap"), btn = el.querySelector(".btn");
    c.imageSmoothingEnabled = false; const lines = [...tx.children], len = q => q.textContent.trim().length, SPEED = 9;   // characters a second
    let at = .3; const starts = lines.map(q => { const a = at; at += len(q) ? len(q) / SPEED + .25 : .3; return a }), wrote = at;
    const to = q => {
      part = q; t0 = performance.now(); tip.textContent = q === "wait" ? "點一下，打開信" : "\u00a0"; box0.classList.toggle("tap", q !== "end");
      if (q === "arrive") setTimeout(sound.wings, 500); if (q === "open") sound.open();
      if (q === "write" || q === "end") { tx.hidden = false; by.hidden = false } if (q === "end") { btn.style.visibility = ""; grown = 1 }
    };
    const draw = now => {
      const s = (now - t0) / 1000;
      if (part === "arrive") { arrive(c, s, k, o.stop || "wheat"); if (s > ARRIVE) to("in") }
      else if (part === "in") { envelope(c, k, cl(s / .8), 0); if (s > .8) to("wait") }
      else if (part === "wait") envelope(c, k, 1, 0);
      else if (part === "open") { envelope(c, k, 1, cl(s / OPEN)); if (s > OPEN) to("write") }
      else {
        const all = part === "end"; lines.forEach((q, i) => { const m = len(q), f = all || !m ? 1 : cl((s - starts[i]) * SPEED / m); q.style.clipPath = `inset(-20% ${100 - Math.round(f * m) / (m || 1) * 100}% -20% 0)` });
        by.style.opacity = all || s > wrote + .3 ? 1 : 0; if (!all) grown = Math.round(cl((s - wrote - .8) / 1.8) * 22) / 22; page(c, n, k, grown); if (!all && s > wrote + 2.8) to("end");
      }
    };
    const loop = now => { if (now - last > 60) { last = now; k = Math.floor(now / 120); draw(now) } raf = requestAnimationFrame(loop) };
    box0.onclick = () => { if (part === "arrive") to("in"); else if (part === "wait" || part === "in") to("open"); else if (part === "open") to("write"); else if (part === "write") to("end") };
    btn.onclick = () => o.done && o.done(); to(o.read ? "in" : "arrive"); draw(performance.now()); raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }
  return { play, rose, arrive, envelope, page, TEXT, HEAD };
})();
