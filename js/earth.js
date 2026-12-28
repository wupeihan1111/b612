/* 地球篇的動畫（由 js/earth-game.js 播放；單看動畫：tests/earth.html；腳本：docs/EARTH.md）
   Uses SPR, PAL, spr, sprCanvas, seeded, W and H from app.js. Every shot is draw(ctx, p, k, n):
   p goes 0 → 1 over the shot and then stays at 1, k counts frames (about 8 a second), n is the shot's own number. */
const EARTH = (() => {
  const S2 = {
    // the little flower with three petals (chapter 18) and the man who sells pills against thirst (chapter 23)
    petal: ["....www....", "...wwWww...", "...wwWww...", "....wWw....", ".www.Y.www.", "wwwWYYYWwww", "wwWW.Y.WWww", ".ww..l..ww.", ".....l.....", ".ll..l.....", "..llll.lll.", ".....lll...", ".....l....."],
    seller: ["...dddd...", "...dddd...", "..dddddd..", "...ssss...", "...esse...", "...bbbb...", "..RRssRR..", ".RRRFFRRR.", ".RRRFFRRR.", ".sRRFFRRs.", "..RRRRRR..", "..kk..kk..", "..kk..kk..", "..bb..bb.."],
    camel: [".......kk", "..kk...kk", ".kkkk..k.", "kkkkkkkk.", ".kkkkkk..", ".k.kk.k..", ".k.k..k.."],
    walker: [".kk.", ".kk.", "kkkk", "kkkk", ".kk.", ".k.k"],
    jar: [".tt.", "cccc", "cFFc", "cFFc", "cccc"],
    snake: [".hh......", "hehh.....", ".hhh.....", "..hh...hh", "..hhhhhh.", "...hhhh.."],
    coil: ["..HHH..", ".H...H.", "..HHH.."],
    pilot: ["..tttt..", ".tttttt.", ".tkssk..", "..ssss..", ".nnnnnn.", "nnnFFnnn", "nnnnnnnn", ".nnnnnn.", ".nnnnnn.", "..kk.kk.", "..kk.kk.", "..bb.bb."],
    pilotSit: ["..tttt..", ".tttttt.", ".tsssk..", "..ssss..", ".nnnnn..", "nnnnnn..", "nnnnnn..", "nnnnkkkk", ".....kkb"],
    sit: ["...hhhh...", "..hhhhhh..", ".hhhhhhhh.", ".hHhhhhHh.", "..sesses..", "..ssssss..", ".yyyyyyy..", "..gggggyy.", ".gggggggg.", ".ggggggggb"],
    sad: ["..hhhh....", ".hhhhhh...", "hhhhhhhh..", "hhhhhhhh..", ".hhsssss..", ".yyyyyy...", "ygggggg...", ".ggggggg..", ".gggggggb."],
    cart: ["...r....y....p..", "..rRr..yhy..pPp.", "...l..r.l....l..", "...l.rRr.l.y.l..", "tttttttttttttt..", "tNNNNNNNNNNNNt.t", "tnnnnnnnnnnnntt.", ".tttttttttttt...", "..kkk.....kkk...", ".k.t.k...k.t.k..", "..kkk.....kkk..."],
    // the same cart when the flowers are thirsty: heads hang down
    cartDry: ["................", "..ll...ll...ll..", ".l.l..l.l..l.l..", "rR.l.YY.l.zP.l..", "tttttttttttttt..", "tNNNNNNNNNNNNt.t", "tnnnnnnnnnnnntt.", ".tttttttttttt...", "..kkk.....kkk...", ".k.t.k...k.t.k..", "..kkk.....kkk..."],
    drop: ["..q..", ".qqq.", "qqqqq", "qwqqq", ".qqq."],
    steps: ["..kk........", ".kkkk....kk.", ".kkk....kkkk", "..k......kkk", ".kk.......k.", ".........kk."],
    post: ["tttttttt.", "tFFFFFFFt", "tttttttt.", "...tt....", "...tt....", "...tt...."],
    letter: ["kkkkkkkkkkkkk", "kFkFFFFFFFkFk", "kFFkFFFFFkFFk", "kFFFkFFFkFFFk", "kFFFFkrkFFFFk", "kFFFFrrrFFFFk", "kFFFFFrFFFFFk", "kFFFFFFFFFFFk", "kkkkkkkkkkkkk"],
    well: ["....tttttttt....", "...t........t...", "...t..xxx...t...", "...t..x.x...t...", "...t..xxx...t...", "...t...F....t...", "...t...F....t...", "...t...F....t...", "...t...F....t...", ".XXxxxxxxxxxxXX.", ".xXxxXxxxXxxXxx.", ".xxxXxxXxxxXxxX.", ".XxxxxXxxXxxxxx.", ".xxXxxxxXxxxXxx."],
    bucket: ["n....n", "nccccn", "nNnnNn", "nnNnnn", ".nnnn."],
    man: ["..uuuu..", ".uuuuuu.", "..ssss..", "..sese..", "..ssss..", ".uuuuuu.", "uuyuuyuu", "uuuuuuuu", ".uuuuuu.", ".uu..uu.", ".bb..bb."],
    miniPilot: [".ttt.", ".tst.", ".nnn.", "nnnnn", ".nnn.", ".k.k."],
    apple: ["....lllll....", "..lllLllrll..", ".llrlllLllll.", "lllLlllllrlll", ".lLllrlllLll.", "...ll.t.ll...", "......t......", ".....tt......", ".....tt......", ".....ttt....."],
    child: [".nnnnnn.", "nnnnnnnn", "nnssssnn", ".sesses.", ".ssRRss.", "..ssss..", ".rrrrrr.", "rrrrrrrr"],
  };
  const mixc = (a, b, t) => { const h = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)), x = h(a), y = h(b); return "#" + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, "0")).join("") };
  const ease = p => p < .5 ? 2 * p * p : 1 - 2 * (1 - p) * (1 - p), cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), seg = (p, a, b) => cl((p - a) / (b - a));
  const NIGHT = ["#0a0d24", "#0e1230", "#141a40", "#1b2350", "#25305f", "#33406e"], DUSK = ["#2b2f6b", "#4c3a78", "#8a4c7c", "#c8636d", "#ee8f5c", "#f6b766"],
    PRE = ["#141a44", "#202659", "#37346e", "#67477c", "#b0626f", "#f0965c"], DAWN = ["#7fa3d8", "#a3bbdf", "#cdc9d8", "#f0cfb0", "#f9d68c", "#ffe69a"], DAY = ["#6fa8dc", "#86b8e2", "#9dc7e8", "#b5d5ec", "#cbe2f0", "#dfeef4"];
  const sky2 = (a, b, t) => a.map((c, i) => mixc(c, b[i], t));
  function box(c, x, y, w, h, col) { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)) }
  function sky(c, b, bottom = H) { const h = Math.ceil(bottom / b.length); b.forEach((col, i) => { box(c, 0, i * h, W, h + 1, col); if (i) { c.fillStyle = b[i - 1]; for (let x = 0; x < W; x += 2) { c.fillRect(x + i % 2, i * h, 1, 1); c.fillRect(x + (i + 1) % 2, i * h + 1, 1, 1) } } }) }
  function stars(c, k, n = 60, yMax = 55, a = 1) { const r = seeded(11); for (let i = 0; i < n; i++) { const x = Math.floor(r() * W), y = Math.floor(r() * yMax), tw = (Math.floor(k / 3) + i) % 8 === 0; c.fillStyle = tw ? `rgba(255,255,255,${a})` : `rgba(205,212,255,${.5 * a})`; c.fillRect(x, y, 1, 1) } }
  function star(c, x, y, on = true, col = "#ffe9a8") { box(c, x, y - 1, 1, 3, col); box(c, x - 1, y, 3, 1, col); if (on) box(c, x, y, 1, 1, "#fff") }
  // B612 seen from Earth: a round, glowing star whose little rays take turns, so it never looks like a cross
  function homeStar(c, x, y, k) {
    const big = k % 12 < 6; [[5, .1], [4, .14], [3, .2]].forEach(([r, a]) => { c.fillStyle = `rgba(255,236,170,${big ? a : a * .6})`; for (let j = -r; j <= r; j++) { const h = Math.floor(Math.sqrt(r * r + 1 - j * j)); c.fillRect(x - h, y + j, h * 2 + 1, 1) } });
    box(c, x - 1, y - 2, 3, 5, "#ffe08a"); box(c, x - 2, y - 1, 5, 3, "#ffe08a"); box(c, x - 1, y - 1, 3, 3, "#fff8dc");
    (big ? [[0, -4], [4, 0], [0, 4], [-4, 0]] : [[3, -3], [3, 3], [-3, 3], [-3, -3]]).forEach(([a, b]) => box(c, x + a, y + b, 1, 1, "#ffe9a8"));
  }
  // a ground line made of soft hills; returns the height at x
  const hill = (base, amp, f, ph) => x => base + Math.sin(x * f + ph) * amp + Math.sin(x * f * 2.3 + ph * 1.7) * amp * .3;
  function ground(c, fn, top, body, low) { for (let x = 0; x < W; x++) { const y = Math.round(fn(x)); box(c, x, y, 1, 1, top); box(c, x, y + 1, 1, H - y, body); if (low) { for (let q = y + 5; q < H; q++) if ((x * 3 + q * 5) % 17 === 0) box(c, x, q, 1, 1, low) } } }
  function put(c, rows, x, y, flip) { c.drawImage(sprCanvas(rows, flip), Math.round(x), Math.round(y)) }
  function stand(c, rows, x, gy, flip) { put(c, rows, x - rows[0].length / 2, gy - rows.length + 1, flip) }
  const shade = (rows, ch) => rows.map(q => q.replace(/[^.]/g, ch));
  function among(c, rows, x, gy, ch, flip) { const o = shade(rows, ch); [[-1, 0], [1, 0], [0, -1]].forEach(([a, b]) => stand(c, o, x + a, gy + b, flip)); stand(c, rows, x, gy, flip) }
  // turn a sprite around its bottom-right corner (px, py), picking whole pixels so it stays sharp
  function turned(c, rows, px, py, a) {
    const w = rows[0].length, h = rows.length, ca = Math.cos(a), sa = Math.sin(a), R = w + h;
    for (let y = -R; y < R; y++) for (let x = -R; x < R; x++) { const i = Math.floor((x + .5) * ca + (y + .5) * sa + w), j = Math.floor(-(x + .5) * sa + (y + .5) * ca + h), ch = rows[j] && rows[j][i]; if (ch && ch !== ".") box(c, px + x, py + y, 1, 1, PAL[ch]) }
  }
  const walkSpr = k => k % 4 < 2 ? SPR.walk1 : SPR.walk2;
  function globe(c, cx, cy, r, k = 0) {   // Earth: sea, land that slowly turns, a pale edge of air
    const blobs = [[-.5, -.35, .42], [-.25, .2, .3], [.35, -.3, .5], [.6, .25, .32], [.05, .62, .28], [-.75, .4, .22], [1.2, -.1, .4], [1.55, .4, .3], [-1.3, 0, .4]];
    const y0 = Math.max(-r - 2, -cy), y1 = Math.min(r + 2, H - cy);
    for (let y = Math.floor(y0); y <= y1; y++) for (let x = Math.floor(Math.max(-r - 2, -cx)); x <= Math.min(r + 2, W - cx); x++) {
      const d = Math.hypot(x, y); if (d > r + 1.5) continue;
      if (d > r) { box(c, cx + x, cy + y, 1, 1, "#9fd6ff"); continue }
      const u = x / r + k, v = y / r, land = blobs.some(([bx, by, br]) => Math.hypot(u - bx, (v - by) * 1.2) < br + Math.sin(u * 14 + by * 9) * .04 + Math.sin(v * 17) * .04);
      const sh = Math.hypot(x + r * .45, y + r * .45) / r;
      let col = land ? (Math.sin(u * 6 + 1) + Math.sin(v * 8 + u * 3) > .7 ? "#4a9a5c" : "#63b56e") : "#3f8fd0"; if (sh > 1.2) col = mixc(col, "#0d1129", .5); else if (sh > .85) col = mixc(col, "#0d1129", .22);
      box(c, cx + x, cy + y, 1, 1, col);
    }
  }
  const BIRDS = [[-10, -22], [-1, -27], [8, -23], [16, -28], [-6, -33], [4, -36], [13, -38]];
  function flock(c, x, y, k, up = 0) {
    if (!up) { c.fillStyle = "rgba(220,215,240,.45)"; BIRDS.forEach(([bx, by], i) => { if (i % 2) return; const hx = x + 5, hy = y + 6, tx = x + bx + 2, ty = y + by + 3, n = Math.max(Math.abs(tx - hx), Math.abs(ty - hy)); for (let q = 0; q <= n; q += 3) c.fillRect(Math.round(hx + (tx - hx) * q / n), Math.round(hy + (ty - hy) * q / n), 1, 1) }) }
    BIRDS.forEach(([bx, by], i) => put(c, (k + i) % 4 < 2 ? SPR.birdUp : SPR.birdDown, x + bx + up * (i - 3) * 6, y + by - up * 45));
  }
  function cloud(c, x, y, w, col = "rgba(225,232,250,.9)") { box(c, x + 3, y, w - 6, 2, col); box(c, x, y + 2, w, 3, col); box(c, x + 5, y - 2, w * .4, 2, col) }
  function prints(c, x0, x1, fn, col, dx = 5) { for (let x = x0, i = 0; x < x1; x += dx, i++) box(c, x, fn(x) + 3 + (i % 2) * 2, 2, 1, col) }
  // the constellation of a word bank, from the same data as the 星座 page; its stars light up in order as a goes 0 → 1
  let bank = "hackers";   // whose constellation lights up at the well: the word bank being studied
  function constellation(c, cx, y, bw, bh, a, k, day, id = bank) {
    const sh = CONST_SHAPES[id], lit = Math.floor(a * sh.pts.length + .001), xy = ([px, py]) => [Math.round(cx + (px - 50) / 100 * bw), Math.round(y + py / 100 * bh)];
    c.fillStyle = day ? "rgba(255,255,255,.75)" : "rgba(255,214,110,.6)";
    sh.lines.forEach(([m, n]) => { if (m >= lit || n >= lit) return; const [ax, ay] = xy(sh.pts[m]), [bx, by] = xy(sh.pts[n]), len = Math.max(1, Math.abs(bx - ax), Math.abs(by - ay)); for (let t = 0; t <= len; t += 2) c.fillRect(Math.round(ax + (bx - ax) * t / len), Math.round(ay + (by - ay) * t / len), 1, 1) });
    sh.pts.forEach((pt, i) => { if (i < lit) star(c, ...xy(pt), (k + i * 3) % 10 < 7, day ? "#fff6c8" : PAL.y) });
  }
  // ---- places
  const dune1 = hill(60, 3, .05, 1), dune2 = hill(66, 2, .07, 3);
  function desert(c, b, k, cols = ["#51507e", "#45446f", "#5d5c8a", "#4d4c79", "#434268"], nStars = 60) { sky(c, b, 66); if (nStars) stars(c, k, nStars); ground(c, dune1, cols[0], cols[1]); ground(c, dune2, cols[2], cols[3], cols[4]) }
  const GOLD = ["#eab873", "#d39a58", "#f3ca83", "#dfab66", "#c99352"], DUSKSAND = ["#b87a5c", "#9c6350", "#c98d63", "#b37a58", "#9b6549"];
  const blend = (a, b, t) => a.map((x, i) => mixc(x, b[i], t)), NSAND = ["#51507e", "#45446f", "#5d5c8a", "#4d4c79", "#434268"];

  // the pilot's little biplane, nose down in the sand. Drawn level, then each column is moved down by whole pixels,
  // so it leans without being rotated (rotating blurs the pixels).
  const PLANE = [
    "................rrrrrrrrrrrrrrr....",
    "................RRRRRRRRRRRRRRR....",
    "iirr..............t.......t........",
    "iirr..............t.......t......t.",
    "iirr..............t.......t......t.",
    "iirr........kk..c.t.......t......t.",
    "iirriiiiiiiikkkicciiiiiiiiiixxxx.t.",
    "iiiiiiiiiiiiiiiiiiiiiiiiiiiixxxxxhh",
    "rrrrrriiiiiiiiiiiiiiiiiiiiiixxxxxhh",
    "RRRRRRaaiiiiiiiiiiiiiiiiiiiiXXXX.t.",
    "......aaaaaaaaaaaaaaaaaaaaaaXXXX.t.",
    "............aaaaaaaaaaaaaaaaXXX..t.",
    "..................t.......t......t.",
    "...............rrrrrrrrrrrrrrr.....",
    "...............RRRRRRRRRRRRRRR.....",
    ".....................t.............",
    "....................kkk............",
    "....................kxk............",
    "....................kkk............"];
  function crash(c, x, y, k, night) {
    x = Math.round(x); y = Math.round(y);
    PLANE.forEach((row, j) => [...row].forEach((ch, i) => { if (ch !== ".") box(c, x + i, y + 2 + j + Math.floor(i / 9), 1, 1, PAL[ch]) }));
    for (let i = 0; i < 3; i++) { const q = Math.floor((k * .35 + i * 6) % 18), w = q > 9 ? 3 : 2; c.fillStyle = `rgba(74,66,88,${.55 * (1 - q / 18)})`; c.fillRect(x + 30 + (q >> 2), y + 9 - q, w, w) }
    for (let i = 0; i < 30; i++) { const h = Math.round(Math.sin(i / 29 * Math.PI) * 6); if (!h) continue; box(c, x + 13 + i, y + 26 - h, 1, h + 1, night ? "#5b5478" : "#bd8562"); box(c, x + 13 + i, y + 26 - h, 1, 1, night ? "#77709a" : "#d9a272") }
  }
  // the main screen on Earth: the scenery of a station with a path in front. o: done (0–2 stretches walked), faded (faint footprints), thirsty, near (fox), eve (today's sunset)
  const CAMP = {
    land: { col: ["#5d5c8a", "#4d4c79", "#33325a"], bg(c, k, e) { desert(c, eveSky(e, NIGHT), k, e === 1 ? DUSKSAND : NSAND, e === 1 ? 15 : 60) } },
    mount: { col: ["#8fa56a", "#7d9459", "#5c7043"], bg(c, k, e) { sky(c, eveSky(e, DAY)); if (e === 1) disc2(c, 26, 27, 8, "#ffd98a"); else sun(c, e); ridge(c, e === 2 ? "#303a6a" : e ? "#7a5a86" : "#93a7c4", 30, 9, 2); for (let x = 0; x < W; x++) { const y = 20 + Math.abs(x - 78) * 1.1 + (Math.floor(x / 4) % 2) * 2; if (y < 66) { box(c, x, y, 1, 66 - y, x < 78 ? "#8791a6" : "#5f6880"); if (y < 32) box(c, x, y, 1, 4 + x % 3, "#f2f6ff") } } cloud(c, (k * .3) % 150 - 34, 48, 34, "rgba(235,241,252,.85)") } },
    roses: { col: ["#a98a5a", "#98794c", "#6f5633"], bg(c, k, e) { sky(c, eveSky(e, ["#8fc3e6", "#a9d2ea", "#c4e0ee", "#dcebf0", "#eef1e4", "#f6f0d4"]), 40); sun(c, e); box(c, 0, 36, W, 30, "#5c9a55"); for (let j = 0; j < 5; j++) for (let x = (j % 2) * 4 - 4; x < W; x += 8) put(c, SPR.rose, x + Math.round(Math.sin(k * .22 + x * .1 + j) * .8), 34 + j * 6) } },
    wheat: { col: ["#b98a48", "#a8783a", "#7d5626"], bg(c, k, e) { D.field(c, k, e === 2 ? 1 : e ? .86 : .74, 0, { empty: 1 }) } },
    train: { col: ["#5a5f7c", "#4b506c", "#31354e"], bg(c, k, e) { D.rails(c, (k % 120) / 120, k, 1); if (e === 1) { c.fillStyle = "rgba(238,143,92,.22)"; c.fillRect(0, 0, W, 66) } } },
    desert: { col: ["#c98d63", "#b37a58", "#7f4f3f"], bg(c, k, e) { desert(c, eveSky(e, GOLDSKY), k, e === 2 ? NSAND : e ? DUSKSAND : GOLD, 0); sun(c, e); c.save(); c.translate(0, -8); crash(c, 68, 42, k, e === 2); c.restore() } },
  };
  const GOLDSKY = ["#e8b877", "#edc487", "#f1cf98", "#f5daa9", "#f8e3ba", "#fbebca"];
  function eveSky(e, day) { return e === 2 ? NIGHT : e ? DUSK : day }
  function sun(c, e) { if (e === 2) return; if (e) disc2(c, 20, 46, 9, "#ffd98a"); else disc2(c, 14, 14, 5, "#fff3c0") }
  // the learner's own stars, by the same rule as on B612: the newest 30 are big and can be tapped, older ones sink into the Milky Way
  const STARS = [], MILKY = [], skyEnd = { land: 50, mount: 26, roses: 32, wheat: 34, train: 32, desert: 36 };
  function litStars(c, id, k, ids) {
    STARS.length = MILKY.length = 0; const bot = skyEnd[id], band = x => bot * .85 - x * bot * .0055, deep = ids.slice(BRIGHT_STARS), clear = (x, y) => id !== "mount" || y < 16 + Math.abs(x - 78) * 1.0;
    if (deep.length) {
      const a = Math.min(.26, .08 + deep.length / 700 * .2); for (let x = 0; x < W; x++) for (let q = -6; q <= 6; q++) { const y = Math.round(band(x) + q); if (y >= 0 && y < bot + 4 && clear(x, y)) { c.fillStyle = `rgba(205,212,255,${Math.abs(q) < 3 ? a : a / 2})`; c.fillRect(x, y, 1, 1) } }
      deep.forEach((w, i) => { const r = seeded(hashId(w)), x = Math.floor(r() * W), y = Math.round(band(x) + (r() + r() + r() - 1.5) * 5), col = r() < .5 ? "#fff2c4" : "#d8dcff"; if (y >= 0 && clear(x, y)) MILKY.push({ x, y, id: w }), box(c, x, y, 1, 1, (Math.floor(k / 4) + i) % 11 ? col : "#fff") });
    }
    ids.slice(0, BRIGHT_STARS).forEach((w, i) => { const r = seeded(hashId(w)); let x, y, t = 0; do { x = 4 + Math.floor(r() * (W - 8)); y = 3 + Math.floor(r() * (bot - 3)) } while ((!clear(x, y + 3) || Math.hypot(x - 100, y - 9) < 9 || STARS.some(h => Math.abs(h.x - x) < 4 && Math.abs(h.y - y) < 4)) && ++t < 60); if (t >= 60) return; STARS.push({ x, y, id: w }); star(c, x, y, (Math.floor(k / 2) + i) % 7 > 0) });
  }
  /* Words of each stop. q: one line a day (translated for B612 from the French original, no Chinese edition copied);
     p: what the prince says; w: what the one he meets there says (p and w take turns; both written for B612). */
  const TEXT = {
    land: { who: "蛇", q: ["星星會發亮，是不是為了讓每個人有一天都能找到自己的那一顆？", "你看我的星球，它就在我們頭頂上⋯⋯可是好遠！", "「人都在哪裡？沙漠裡有一點孤單。」「在人群裡，也一樣會孤單。」", "蛇說：「我可以帶你去很遠的地方，比任何一艘船都遠。」", "蛇說：「被我碰到的人，我會把他送回他來的地方。」"],
      p: ["你怎麼繞成一個圈圈呀？", "沙子好軟，還有一點溫溫的", "我的星球就在正上方耶", "玫瑰現在在做什麼呢？", "再走一段，就會遇到人了吧"], w: ["我這樣，像不像金色的手環？", "我只有在晚上才出來", "你從很遠的地方來", "想家的時候，記得來找我", "地球很大，慢慢走"] },
    mount: { who: "回音", q: ["從這麼高的山上，我應該可以一眼看見整顆星球和所有的人。", "他以前只認識三座火山，每一座都只到他的膝蓋。", "「你們是誰？」「你們是誰⋯⋯你們是誰⋯⋯」", "這顆星球真奇怪，又乾、又尖、又鹹。", "這裡的人只會重複別人說的話。在我家，總是我的花先開口。"],
      p: ["你好！", "有人在嗎？", "我有一朵玫瑰！", "明天也要來喔！", "再背一個字！"], w: ["你好⋯⋯你好⋯⋯", "在嗎⋯⋯在嗎⋯⋯", "玫瑰⋯⋯玫瑰⋯⋯", "來喔⋯⋯來喔⋯⋯", "一個字⋯⋯一個字⋯⋯"] },
    roses: { who: "玫瑰們", q: ["光是這一座花園，就有五千朵，長得全都一樣。", "我以為我很富有，有一朵獨一無二的花，原來只是一朵普通的玫瑰。", "你們一點也不像我的玫瑰，還沒有人馴養過你們。", "我的那一朵，比你們全部加起來都重要，因為我澆過水的是她。", "是她，我才放在玻璃罩底下；是她，我才用屏風擋住風。因為她是我的玫瑰。"],
      p: ["你們每一朵都好像她", "她咳嗽的時候，是假裝的", "好想知道她今天有沒有喝水", "五千朵⋯⋯我數到一半就忘了", "她只有四根刺，卻很勇敢"], w: ["你好，我們是玫瑰", "你的那一朵，也跟我們一樣嗎？", "風來了，一起點點頭", "你為什麼看起來有點難過？"] },
    wheat: { who: "狐狸", q: ["只有用心才看得清楚，真正重要的東西，眼睛是看不見的。", "如果你每天下午四點來，我從三點就會開始覺得幸福。", "你為你的玫瑰花費的時間，讓你的玫瑰變得那麼重要。", "儀式，就是讓某一天跟其他的日子不一樣。", "如果你馴養我，我的生活就會充滿陽光。", "你永遠要對你馴養過的東西負責。"],
      p: ["我今天也準時來了喔", "可以再坐近一點嗎？", "麥子在風裡會發出聲音耶", "要有耐心，一天靠近一點點", "狐狸教我的，我不會忘記"], w: ["你的腳步聲，跟別人不一樣", "今天可以再坐近一點點", "先不要說話，坐著就好", "明天同一個時間來，好嗎？", "麥子的顏色，跟你的頭髮一樣"] },
    train: { who: "扳道員", q: ["只有小孩知道自己在找什麼。", "「他們對自己待的地方不滿意嗎？」「人對自己待的地方，從來不會滿意。」", "如果我有五十三分鐘可以自由使用，我會慢慢地走向一口井。", "人們擠進特快車，卻不知道自己在找什麼。", "小孩把時間花在一個布娃娃身上，布娃娃就變得很重要。"],
      p: ["火車好亮，像一條會跑的燈", "他們要去哪裡呢？", "我想坐在靠窗的位子", "走路比較慢，可是看得比較清楚", "那個小孩在跟我揮手耶"], w: ["往右的一班，往左的一班", "一次送走一千個人", "小心，火車要來囉", "他們又回來了？不是，是另一班"] },
    desert: { who: "飛行員", q: ["沙漠之所以美麗，是因為某個地方藏著一口井。", "星星很美，因為某個地方有一朵看不見的花。", "請你⋯⋯幫我畫一隻羊。", "不管是房子、星星還是沙漠，讓它們美麗的東西，都是看不見的。", "就算快要渴死了，有過一個朋友，還是一件很好的事。", "水，對心也是有好處的。"],
      p: ["幫我畫一隻羊好不好？", "箱子裡的羊睡著了", "你的飛機是從天上掉下來的嗎？", "我也是從天上來的喔", "走吧，井一定在某個地方"], w: ["引擎還差一顆螺絲", "我六歲的時候，畫過一條蟒蛇", "水只夠再喝幾天", "你笑起來，像沙漠裡的泉水", "好，我們去找井"] },
    well: { who: "飛行員", q: ["眼睛是看不見的，要用心去找。", "你看星星的時候，會覺得每一顆都在笑，因為我住在其中一顆上面。", "他們要找的東西，也許在一朵玫瑰，或是一點點水裡，就能找到。", "每個人都有星星，可是每個人的星星都不一樣。", "這水，是從星空下的路、轆轤的歌聲和手臂的力氣裡生出來的。"],
      p: ["井在唱歌，你聽", "沙漠很長，可是我不怕", "今天也留下一排腳印", "抬頭看，你的星星都在"], w: ["這水真甜", "我會記得你的笑聲", "今天晚上星星很多"] },
  };
  // the day's line: first this stop's own lines, one a day; when they run out, every stop he has seen joins in
  function dayLine(at, dayAtStop, day) {
    const ids = Object.keys(TEXT), own = TEXT[ids[at]].q; if (dayAtStop < own.length) return own[dayAtStop];
    const pool = ids.slice(0, at + 1).flatMap(q => TEXT[q].q); return pool[(day * 7919) % pool.length];
  }
  // souvenirs of Earth, kept in the little suitcase: who gave it, and what he remembers
  const GIFTS = [
    { id: "land", name: "金色的手環", from: "蛇", rows: ["..hhhhh..", ".h.....h.", "h.......h", "H.......h", "H.......H", ".H.....H.", "..HHHHH.."], line: "蛇繞成一圈的時候，就像一只金色的手環。牠說：「想家的時候，記得來找我。」" },
    { id: "mount", name: "山頂的小石頭", from: "回音", rows: ["...zzz...", "..zWzzx..", ".zzzzzxx.", "zzzzzxxxX", "xxxxxXXXX"], line: "把它靠近耳朵，好像還聽得見：「你好⋯⋯你好⋯⋯」" },
    { id: "roses", name: "一片玫瑰花瓣", from: "玫瑰們", rows: ["....rrr.", "..rrrrr.", ".rRrrrr.", "rrrRrr..", "rRrrr...", ".rrr...."], line: "五千朵都一樣美。可是只有一朵，是我澆過水的。" },
    { id: "wheat", name: "一把麥穗", from: "狐狸", rows: SOUV.wheat, line: "狐狸說：「看到金色的麥子，我就會想起你。」" },
    { id: "train", name: "一張舊車票", from: "扳道員", rows: ["FFFFFFFFFFFF", "FrrrrrFFFkFF", "FFFFFFFFFFFF", "FkkkFkkFFkFF", "FFFFFFFFFFFF", "FkkFkkkFFkFF", "FFFFFFFFFFFF"], line: "扳道員說：「他們什麼也沒在追。你呢，知道自己在找什麼嗎？」" },
    { id: "desert", name: "一張畫：箱子裡的羊", from: "飛行員", rows: ["FFFFFFFFFFFF", "FFFkkkkkkkFF", "FFkFFFFFkkFF", "FkkkkkkkFkFF", "FkFFFFFkFkFF", "FkFkFkFkFkFF", "FkFFFFFkkFFF", "FkkkkkkkFFFF", "FFFFFFFFFFFF"], line: "飛行員說：「這是箱子，你要的羊就在裡面。」" },
    { id: "well", name: "井的小水桶", from: "井", rows: ["..nnnn..", ".n....n.", "nccccccn", "nNNNNNNn", "NnNNnNNN", "kkkkkkkk", ".nNNnNn.", ".nnnnnn."], line: "這水真甜，因為我們走了一整夜，因為你自己拉起了繩子。" },
  ];
  const CASE_AT = [[32, 58], [51, 58], [69, 58], [88, 58], [35, 83], [60, 83], [85, 83]];
  const CASE = [".kk...", "k..k..", "nnnnnn", "nNNNNn", "hNNNNh", "nnnnnn"];
  const CART0 = S2.cart.map((q, i) => i < 4 ? q.replace(/./g, ".") : q);   // no seeds yet: an empty cart
  const CASE9 = ["..kkkk..", "..k..k..", "nnnnnnnn", "nNNNNNNn", "hNNNNNNh", "nNNNNNNn", "nnnnnnnn"];
  // the wooden drawer at the foot of the cabinet, where his own suitcase is kept until he leaves for Earth.
  // It takes the place of the old "?" for a seventh souvenir. p: 0 shut, 1 pulled out; full: the suitcase is in it.
  function drawer(c, p, full, ox = 0) {
    const h = Math.round(9 * p), g = p > .5 ? 1 : 0, x = 21 + ox, y = 49 + h;
    if (h) { box(c, x, 49, 38, h + 1, "#21150c"); box(c, x + 1, 49, 36, 1, "#120b06"); if (full && h > 2) for (let j = 0; j < Math.min(7, h); j++) [...CASE9[j]].forEach((ch, i) => { if (ch !== ".") box(c, x + 15 + i, y - Math.min(7, h) + j, 1, 1, PAL[ch]) }) }
    box(c, x - g, y, 38 + g * 2, 16, "#5a3a24"); box(c, x + 1 - g, y + 1, 36 + g * 2, 14, "#8a6040"); box(c, x + 1 - g, y + 1, 36 + g * 2, 1, "#b08458"); box(c, x + 3, y + 3, 32, 10, "#7a5236"); box(c, x + 4, y + 4, 30, 8, "#8a6040");
    box(c, x + 14, y + 7, 10, 2, "#f2c14e"); box(c, x + 14, y + 9, 10, 1, "#5a3a24"); box(c, x + 14, y + 6, 1, 1, "#f2c14e"); box(c, x + 23, y + 6, 1, 1, "#f2c14e");
  }
  // the cabinet as he stands in front of it, glass doors open (same look as the souvenir page); spin turns the globe
  function cabinetAt(c, ox, k, spin, dp, full) {
    const b = (x, y, w, h, col) => box(c, x + ox, y, w, h, col); b(18, 8, 44, 68, "#5a3a24"); b(21, 11, 38, 55, "#3b2618"); for (let x = 22; x < 58; x += 5) b(x, 11, 1, 55, "#44301e");
    [29, 47].forEach(y => { b(21, y, 38, 2, "#9c6c46"); b(21, y, 38, 1, "#c79a5e") });
    const gl = SOUV.globe.map((rw, j) => { if (j < 1 || j > 6) return rw; const core = [...rw.slice(0, 7)], idx = core.map((q, i) => q === "u" || q === "l" ? i : -1).filter(i => i >= 0), v = idx.map(i => core[i]); idx.forEach((i, m) => core[i] = v[(m + spin) % v.length]); return core.join("") + rw.slice(7) });
    [SOUV.crown, SOUV.hat, hourglassRows(k), SOUV.starjar, SOUV.lamp, gl].forEach((rows, i) => { const [cx, y] = CAB_SLOT[i]; put(c, rows, Math.round(cx - rows[0].length / 2) + ox, y - rows.length) });
    b(18, 66, 44, 10, "#5a3a24"); b(20, 68, 40, 6, "#7a5236"); b(16, 6, 48, 3, "#3b2618"); b(16, 5, 48, 1, "#7a5236"); b(19, 76, 3, 2, "#3b2618"); b(58, 76, 3, 2, "#3b2618"); drawer(c, dp, full, ox);
    [[11, 21, 1], [59, 69, -1]].forEach(([x0, x1, d]) => { for (let x = x0; x < x1; x++) { const e = Math.round((d > 0 ? x1 - x : x - x0) * .4); b(x, 11 - e, 1, 55 + e * 2, "rgba(201,230,255,.13)"); b(x, 11 - e, 1, 1, "#8a6040"); b(x, 65 + e, 1, 1, "#8a6040") } const o = d > 0 ? x0 : x1 - 1; b(o, 7, 1, 63, "#8a6040") });
  }
  function suitcase(c, k, have, sel, p = 1) {   // have: one true/false per souvenir
      // p: 0 shut, 1 wide open
    // the picture is 120 × 100: a case 82 wide and 54 deep, its lid 34 high when open (it used to look flat; author, 12/28)
    c.imageSmoothingEnabled = false; box(c, 0, 0, 120, 100, "#151b45"); const r = seeded(5); for (let i = 0; i < 34; i++) box(c, Math.floor(r() * 120), Math.floor(r() * 80), 1, 1, (k + i * 3) % 30 < 4 ? "#fff" : "#4d5088"); box(c, 0, 85, 120, 15, "#3a3866");
    const up = Math.round(34 * cl(p * 2 - 1));   // the lid seen from inside, once it is past upright
    if (up > 1) { box(c, 21, 38 - up, 78, up, "#5a3a24"); box(c, 22, 39 - up, 76, up - 1, "#9c6c46"); if (up > 5) { box(c, 25, 42 - up, 70, up - 5, "#7a3f4c"); for (let y = 43 - up; y < 37; y += 4) for (let x = 27 + ((y + up) % 8 > 3 ? 3 : 0); x < 94; x += 6) box(c, x, y, 1, 1, "#9a5766") } }
    box(c, 19, 38, 82, 54, "#5a3a24"); box(c, 20, 39, 80, 52, "#9c6c46"); box(c, 23, 41, 74, 47, "#54303c"); box(c, 23, 62, 74, 2, "#9c6c46"); [41, 60, 78].forEach(x => box(c, x, 41, 1, 21, "#9c6c46")); [47, 72].forEach(x => box(c, x, 64, 1, 24, "#9c6c46"));
    [[20, 39], [97, 39], [20, 88], [97, 88]].forEach(([x, y]) => box(c, x, y, 3, 3, "#f2c14e")); box(c, 34, 37, 5, 3, "#f2c14e"); box(c, 81, 37, 5, 3, "#f2c14e");
    GIFTS.forEach((g, i) => { const [x, y] = CASE_AT[i]; if (!have[i]) { c.globalAlpha = .55 + .25 * Math.sin((k + i * 9) / 8); stand(c, SOUV.mystery, x, y); c.globalAlpha = 1; return } const on = i === sel, w = g.rows[0].length; put(c, g.rows, Math.round(x - w / 2), y - g.rows.length + 1 - (on && k % 8 < 4 ? 1 : 0)); if (on && k % 8 < 5) box(c, x, y - 14, 1, 1, "#f2c14e"); if (on) star(c, Math.round(x + w / 2 + 1), y - g.rows.length, k % 6 < 3) });
    box(c, 50, 92, 20, 1, "#5a3a24"); box(c, 50, 92, 2, 4, "#5a3a24"); box(c, 68, 92, 2, 4, "#5a3a24"); box(c, 51, 95, 18, 2, "#7a5236");   // handle
    const h = Math.round(54 * cl(1 - p * 2)); if (h < 1) return;   // the lid seen from outside, swinging up towards us
    const g = Math.round(Math.sin(cl(p * 2) * Math.PI / 2) * 4), x0 = 19 - g, w = 82 + g * 2, yy = v => 38 + Math.round(v * h / 54);
    box(c, x0, 38, w, h, "#5a3a24"); if (h < 3) return; box(c, x0 + 1, 39, w - 2, h - 2, "#9c6c46"); box(c, x0 + 1, 39, w - 2, 1, "#c79a5e");
    for (let x = x0 + 4; x < x0 + w - 4; x += 4) { box(c, x, yy(4), 2, 1, "#c79a5e"); box(c, x, yy(49), 2, 1, "#c79a5e") }
    [34, 81].forEach(x => { box(c, x, 39, 5, h - 2, "#7a5236"); box(c, x, 39, 1, h - 2, "#5a3a24"); const by = yy(41); if (h > 14) { box(c, x - 1, by, 7, 5, "#f2c14e"); box(c, x + 1, by + 1, 3, 3, "#7a5236") } });
    if (h > 10) [[x0, 38], [x0 + w - 3, 38], [x0, 35 + h], [x0 + w - 3, 35 + h]].forEach(([x, y]) => box(c, x, y, 3, 3, "#f2c14e"));
  }
  /* The suitcase's own sound, in place of the glass cabinet's bells: two brass latches, then old leather creaking.
     A creak is stick and slip: a slow buzz sliding in pitch through two resonances, in a few uneven groans. */
  function leatherOn(ac, up, at = ac.currentTime + .02) {
    const out = ac.createGain(); out.gain.value = 1.8; out.connect(ac.destination);
    const nb = leatherOn.nb && leatherOn.nb.sampleRate === ac.sampleRate ? leatherOn.nb : (leatherOn.nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate)), d = nb.getChannelData(0); if (!d[5]) for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const hiss = (t, len, f, q, v) => { const n = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); n.buffer = nb; b.type = "bandpass"; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + len * .25); g.gain.exponentialRampToValueAtTime(.0001, t + len); n.connect(b).connect(g).connect(out); n.start(t, Math.random() * .5); n.stop(t + len + .02) };
    const latch = t => { hiss(t, .03, 3200, 3, .5); hiss(t + .035, .05, 1900, 5, .4) };
    const groan = (t, len, f0, f1, v) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = "sawtooth"; o.frequency.setValueAtTime(f0, t); for (let i = 1; i <= 6; i++) o.frequency.linearRampToValueAtTime((f0 + (f1 - f0) * i / 6) * (.9 + Math.random() * .2), t + len * i / 6);
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + len * .3); g.gain.exponentialRampToValueAtTime(.0001, t + len); [[430, 6], [980, 8]].forEach(([f, q]) => { const b = ac.createBiquadFilter(); b.type = "bandpass"; b.frequency.value = f; b.Q.value = q; o.connect(b).connect(g) }); g.connect(out); o.start(t); o.stop(t + len + .02); hiss(t, len, 1500, 1.2, v * .22) };
    if (up) { latch(at); latch(at + .13); [[.3, .3, 55, 95, .5], [.66, .22, 70, 120, .42], [.95, .42, 60, 150, .5]].forEach(([a, l, x, y, v]) => groan(at + a, l, x, y, v)); hiss(at + 1.5, .16, 260, 1, .6) }
    else { [[0, .4, 140, 70, .45], [.5, .26, 110, 60, .4], [.86, .3, 95, 50, .4]].forEach(([a, l, x, y, v]) => groan(at + a, l, x, y, v)); hiss(at + 1.36, .16, 200, 1, .9); latch(at + 1.55); latch(at + 1.68) }
  }
  function leather(up) { if (S.settings.sfx) whenAudio(ac => leatherOn(ac, up)) }
  // where the one he meets stands on the main screen (for the speech bubble and for taps)
  function otherX(id, x, near = .5) { return { land: 104, mount: 78, roses: 84, wheat: Math.min(102, x + 10 + (1 - near) * 40), train: 104, desert: x + 13, well: x + 13 }[id] }
  // inside the cart, without the plants: three wooden steps, with the scenery of the stop behind (the garden screen draws the rest)
  function cartBack(c, id, k) {
    const t = cartBack.t || (cartBack.t = document.createElement("canvas")); t.width = W; t.height = H; const tc = t.getContext("2d"); tc.imageSmoothingEnabled = false; CAMP[id].bg(tc, k, 0);
    c.imageSmoothingEnabled = false; c.drawImage(t, 0, -30); c.save(); c.scale(-1, 1); c.drawImage(t, 104, 0, 8, H, -120, -30, 8, H); c.restore();
    const [top, body, dark] = CAMP[id].col; box(c, 0, 34, 120, 62, body); for (let x = 0; x < 120; x++) { box(c, x, 33 + (Math.sin(x * .4) > .3 ? 1 : 0), 1, 2, top); if ((x * 5) % 13 < 2) box(c, x, 76 + (x * 7) % 19, 1, 1, top) }
    box(c, 6, 90, 106, 2, dark); [[24, 84], [94, 84]].forEach(([x, y]) => { disc2(c, x, y, 7, "#4a3220"); disc2(c, x, y, 5, body); box(c, x - 5, y, 11, 1, "#7a5236"); box(c, x, y - 5, 1, 11, "#7a5236"); box(c, x - 1, y - 1, 3, 3, "#c79a5e") });
    box(c, 112, 72, 7, 2, "#7a5236"); box(c, 118, 68, 1, 5, "#7a5236"); box(c, 4, 37, 2, 44, "#5a3a24"); box(c, 113, 37, 2, 44, "#5a3a24"); box(c, 3, 36, 4, 2, "#c79a5e"); box(c, 112, 36, 4, 2, "#c79a5e");
    for (let row = 0; row < 3; row++) {
      const y = 48 + row * 14; box(c, 6, y - 1, 107, 3, "#5a3d28"); for (let x = 6; x < 113; x++) if ((x * 7 + row * 3) % 5 === 0) box(c, x, y - 1, 1, 1, "#7a5236");
      const h = row === 2 ? 7 : 4; box(c, 5, y + 2, 109, h, "#9c6c46"); box(c, 5, y + 2, 109, 1, "#c79a5e"); box(c, 5, y + 1 + h, 109, 1, "#7a5236"); for (let x = 22 + row * 9; x < 110; x += 27) box(c, x, y + 3, 1, h - 1, "#7a5236");
    }
  }
  function camp(c, id, k, o = {}) {
    c.imageSmoothingEnabled = false; c.globalAlpha = 1; const s = CAMP[id], e = o.night ? 2 : o.eve ? 1 : 0, [top, body, dark] = e === 2 ? s.col.map(q => mixc(q, "#1b2350", .5)) : s.col; s.bg(c, k, e);
    if (e === 2 && !["land", "train", "wheat", "desert"].includes(id)) { c.fillStyle = "rgba(16,20,60,.5)"; if (id === "roses") c.fillRect(0, 33, W, 33); else for (let x = 0; x < W; x++) { const y = Math.round(Math.min(20 + Math.abs(x - 78) * 1.1, 40)); c.fillRect(x, y, 1, 66 - y) } }
    if (e === 2 || id === "land" || id === "train") litStars(c, id, k, o.starIds || []);
    homeStar(c, 100, 9, k);   // B612, the brightest star, visible even by day
    box(c, 0, 62, W, H, body); for (let x = 0; x < W; x++) { box(c, x, 61 + (Math.sin(x * .4) > .3 ? 1 : 0), 1, 2, top); if ((x * 5) % 13 < 2) box(c, x, 66 + (x * 7) % 16, 1, 1, top) }
    const at = [30, 60, 90], x = o.x == null ? at[o.done || 0] : o.x;
    if (o.dust) { const q = seeded(23); for (let i = 0; i < 26; i++) box(c, Math.floor(q() * 108), 65 + Math.floor(q() * 17), 5 + Math.floor(q() * 9), 1, mixc(top, "#fff2cf", .25)); for (let i = 0; i < 7; i++) { const y = 48 + i * 5, sx = (k * (2 + i % 3) + i * 37) % 140 - 20; c.globalAlpha = .5; box(c, sx, y + Math.round(Math.sin(k / 6 + i) * 1), 9 + i % 4 * 2, 1, "#fff2cf"); c.globalAlpha = 1 } }   // a day away: the wind has blown over his footprints
    else prints(c, 2, x - 5, () => 67, dark, 5); const r = seeded(17); for (let i = 0; i < Math.min(14, Math.ceil((o.faded || 0) / 4)); i++) { c.fillStyle = mixc(body, dark, .45); c.fillRect(Math.floor(4 + r() * 102), Math.floor(77 + r() * 6), 2, 1) }
    if (o.cart !== false) { put(c, CASE, x - 12, 68); put(c, o.empty ? CART0 : o.thirsty ? S2.cartDry : S2.cart, x - 28, 60); if (o.thirsty) S2.drop.forEach((row, j) => [...row].forEach((ch, i) => { if (ch !== ".") box(c, x - 23 + i, 53 + (k % 8 < 4 ? 0 : 1) + j, 1, 1, ch === "w" ? "#ffffff" : "#58a6ee") })) }
    if (id === "wheat") { const fx = Math.min(102, x + 10 + (1 - (o.near ?? .5)) * 40); stand(c, SPR.fox, fx, 72, true) }
    if (id === "land") { const w = (k >> 3) % 2; stand(c, S2.snake, 104 + w, 73); if (k % 14 < 2) box(c, 98 + w, 69, 2, 1, "#e0556e") }
    if (id === "train") { stand(c, S2.man, 104, 73); box(c, 109, 66, 2, 3, k % 10 < 8 ? "#ff8a3d" : "#ffd97a") }
    if (id === "desert") stand(c, S2.pilot, x + 13, 74);
    stand(c, o.walking ? walkSpr(k) : k % 40 < 2 ? SPR.prince2 : SPR.prince, x, 73 - Math.round(Math.sin((o.jump || 0) / 6 * Math.PI) * 4));
    if (o.gift) { const p = o.gift.p, w = o.gift.rows[0].length, f = cl((p - .45) / .35), gx = x + (-9 - 0) * f, gy = 48 + 18 * f - Math.sin(f * Math.PI) * 8; if (p < .82) { put(c, o.gift.rows, gx - w / 2, gy - o.gift.rows.length / 2); if (p < .45 && k % 6 < 3) star(c, Math.round(x + w / 2 + 3), 43, true) } else if (k % 4 < 2) { star(c, x - 13, 64, true); star(c, x - 4, 65, false) } }
    if (o.letter != null) { const f = ease(cl(o.letter / .7)), lx = x + (100 - x) * f, ly = 50 - 41 * f + Math.sin(f * Math.PI) * -6; if (o.letter < .7) { put(c, S2.letter, lx - 6, ly - 4); for (let i = 1; i < 4; i++) box(c, lx - 6 - i * 3, ly + 3 + i * 2, 1, 1, "#fff6a8") } else { const hy = 20 - Math.round((o.letter - .7) * 14); box(c, 98, hy, 2, 1, "#ff7a9a"); box(c, 101, hy, 2, 1, "#ff7a9a"); box(c, 97, hy + 1, 7, 2, "#ff7a9a"); box(c, 98, hy + 3, 5, 1, "#ff7a9a"); box(c, 99, hy + 4, 3, 1, "#ff7a9a"); box(c, 100, hy + 5, 1, 1, "#ff7a9a") } }
  }
  // the route on the ground, in place of the star map: this stop on the left, the next one on the right, and the
  // prince at his usual size walking between them with his footprints behind him. frac = how far he has come.
  const TRAIN = ["...kk...............", "...kk...............", "..kkkkk.kkkkkkkkkkkk", "XXXXXXX.RRRRRRRRRRRR", "XyyXXXX.RyyRyyRyyRyR", "XyyXXXX.RyyRyyRyyRyR", "XXXXXXX.rrrrrrrrrrrr", "XXXXXXX.RRRRRRRRRRRR", ".kk.kk...kk.kk..kk.."];
  const PLACE = [
    (c, x, y, k) => put(c, S2.snake, x - 4 + ((k >> 3) % 2), y - 6),
    (c, x, y) => { for (let i = -13; i <= 13; i++) { const h = 16 - Math.round(Math.abs(i) * 1.2); if (h > 0) { box(c, x + i, y - h, 1, h, i < 0 ? "#8791a6" : "#5f6880"); if (h > 10) box(c, x + i, y - h, 1, 3 + (i & 1), "#f2f6ff") } } },
    (c, x, y) => [-9, 0, 9].forEach((d, i) => put(c, i === 1 ? SPR.roseBig : SPR.rose, x + d - 3, y - (i === 1 ? 8 : 7))),
    (c, x, y) => [-10, 0, 10].forEach(d => put(c, SOUV.wheat, x + d - 4, y - 9)),
    (c, x, y) => put(c, TRAIN, x - 10, y - 9),
    (c, x, y) => PLANE.slice(0, 16).forEach((row, j) => [...row].forEach((ch, i) => { if (ch !== ".") box(c, x - 17 + i, y - 16 + j, 1, 1, PAL[ch]) })),
    (c, x, y) => put(c, S2.well, x - 8, y - 14),
  ];
  function route(cv, at, frac, k, walking = true, done = false) {   // done: past the well, the desert goes on
    const c = cv.getContext("2d"), gy = 19; c.imageSmoothingEnabled = false; 
    const r = seeded(9); box(c, 0, 0, 128, 24, "#151b45"); for (let i = 0; i < 26; i++) box(c, Math.floor(r() * 128), Math.floor(r() * 14), 1, 1, (k + i * 5) % 40 < 4 ? "#fff" : "#4d5088");
    box(c, 0, gy, 128, 5, "#3a3866"); box(c, 0, gy, 128, 1, "#5d5c8a"); PLACE[done ? 6 : at](c, 18, gy, k); if (!done) PLACE[at + 1](c, 109, gy, k);
    const from = at === 5 ? 46 : 38, x = Math.round(from + cl(frac) * (84 - from)); for (let q = from - 8, i = 0; q < x - 5; q += 5, i++) box(c, q, gy + 2 + (i % 2) * 2, 2, 1, "#f2c14e"); for (let q = x + 8; q < (done ? 124 : 92); q += 5) box(c, q, gy + 2, 1, 1, "#6b699c");
    stand(c, walking ? walkSpr(k) : SPR.walk2, x, gy); wholeLine(c, at, done ? 1 : frac, k);
  }

  // the whole journey: one thin line at the foot of the same box, like the star map on B612. The walked part blends
  // from stop colour to stop colour, a small square marks each of the seven stops, the road ahead is dotted.
  const LINE = ["#8f86c9", "#9fb2d0", "#e0556e", "#f2c14e", "#c85a86", "#e8935a", "#6db4f0"];
  function wholeLine(c, at, frac, k) {
    const y = 28, X = i => 9 + Math.round(i * 109 / 6), mx = Math.round(X(at) + (X(at + 1) - X(at)) * cl(frac)); box(c, 0, 24, 128, 9, "#0f1430");
    for (let x = X(0); x <= X(6); x++) { const f = (x - 9) / 109 * 6, i = Math.min(5, Math.floor(f)); if (x <= mx) box(c, x, y, 1, 1, mixc(LINE[i], LINE[i + 1], f - i)); else if ((x - X(0)) % 3 === 0) box(c, x, y, 1, 1, "#39427a") }
    LINE.forEach((col, i) => box(c, X(i) - 1, y - 1, 3, 3, i <= at || (i === 6 && frac >= 1) ? col : "#4a5390"));
    if (mx > X(at) + 1) box(c, mx, y, 1, 1, k % 8 < 5 ? "#ffffff" : "#ffe9a8");
  }

  const D = {
    // before Earth: the geographer's globe turns by itself, then he takes his own suitcase out of the drawer
    cab(c, p, k, n) {
      sky(c, NIGHT); stars(c, k, 45, 60); box(c, 0, 76, W, 8, "#c49c66"); box(c, 0, 76, W, 1, "#e0bb82"); for (let x = 3; x < W; x += 9) box(c, x, 79 + x % 4, 2, 1, "#a07a50");
      const t = p * 4.4, turn = Math.floor(t < 3 ? t * 9 : 27 + (1 - (1 - (t - 3) / 1.4) ** 2) * 5), pull = n === 1 ? ease(seg(p, .3, .5)) * (1 - ease(seg(p, .82, .97))) : 0, lift = n === 1 ? seg(p, .55, .8) : n === 2 ? 1 : 0;
      cabinetAt(c, 34, k, n === 0 ? turn : 0, pull, n === 1 && lift === 0);
      if (n === 0) { const [gx, gy] = [86, 47]; if (k % 4 < 2) { star(c, gx - 8, gy - 9, true, "#f7dd5a"); star(c, gx + 8, gy - 4, false, "#f7dd5a") } else star(c, gx + 5, gy - 13, true, "#f7dd5a") }
      const x = n === 1 ? 24 + ease(seg(p, 0, .28)) * 20 - ease(seg(p, .86, 1)) * 6 : n === 2 ? 38 : 24, mv = n === 1 && (p < .28 || p > .86);
      if (lift > 0) { const f = ease(lift), cx = n === 2 ? x - 13 : 70 + (x - 13 - 70) * f, cy = 70 + (f >= 1 ? 0 : -Math.sin(f * Math.PI) * 16 - (1 - f) * 18); put(c, CASE9, cx, cy) }
      stand(c, mv ? walkSpr(k) : k % 40 < 2 ? SPR.prince2 : n === 0 && p > .3 ? SPR.walk1 : SPR.prince, x, 77);
    },
    globeStop(c, p, k) {
      box(c, 0, 0, W, H, "#3b2618"); for (let x = 5; x < W; x += 13) box(c, x, 0, 1, H, "#44301e"); box(c, 0, 76, W, 8, "#9c6c46"); box(c, 0, 76, W, 2, "#c79a5e");
      const q = 1 - (1 - seg(p, 0, .8)) ** 3; for (let a = -1.35; a < 1.75; a += .02) { const r = 31; box(c, 56 + Math.cos(a) * r, 38 + Math.sin(a) * r, 2, 2, "#a5723f") } box(c, 55, 68, 3, 5, "#a5723f"); box(c, 44, 72, 25, 2, "#c79a5e"); box(c, 42, 74, 29, 2, "#7a5236");
      globe(c, 56, 38, 27, -.75 + q * .95); if (p > .8) { star(c, 30, 18, k % 6 < 3, "#f7dd5a"); star(c, 85, 60, k % 6 >= 3, "#f7dd5a") }
    },
    leave(c, p, k) { sky(c, NIGHT); stars(c, k, 70, H); disc(c, 14 - p * 46, 74, 19 - p * 4, "#c49a68"); const r = 3 + ease(p) * 11; globe(c, 100 - p * 6, 34, r, p * .2); const x = 14 + p * 40, y = 58 - Math.sin(p * 3) * 6; flock(c, x, y, k); put(c, CASE9, x - 7, y + 6 + (k % 6 < 3 ? 0 : 1)); put(c, k % 6 < 3 ? SPR.prince : SPR.prince2, x, y) },
    near(c, p, k) { const q = ease(p); sky(c, NIGHT); stars(c, k, 70, H, 1 - q); globe(c, 94 - q * 34, 34 + q * 118, 14 + q * 106, .2 + p * .12); const s = 1 - q * .25, x = 54 - q * 6, y = 52 - q * 6; c.save(); c.translate(x, y); c.scale(s, s); flock(c, 0, 0, k); put(c, CASE9, -7, 6 + (k % 6 < 3 ? 0 : 1)); put(c, k % 6 < 3 ? SPR.prince : SPR.prince2, 0, 0); c.restore() },
    clouds(c, p, k) {
      sky(c, sky2(["#5f9bd6", "#6fa8dc", "#86b8e2", "#9dc7e8", "#b5d5ec", "#cbe2f0"], NIGHT, ease(seg(p, .15, .8)))); stars(c, k, 50, H, seg(p, .6, 1));
      const r = seeded(5); for (let i = 0; i < 12; i++) { const y = ((r() * 150 - p * 230) % 150 + 150) % 150 - 25; cloud(c, r() * 120 - 15, y, 22 + r() * 24, `rgba(${p > .5 ? "120,130,175" : "235,241,252"},${.9 - p * .5})`) }
      const up = seg(p, .45, .85), y = 46 + Math.sin(p * 9) * 2 + seg(p, .5, 1) * 14; flock(c, 50, 46, k, up); const m = SPR.prince; put(c, CASE9, 43, y + 6 + (k % 6 < 3 ? 0 : 1)); put(c, k % 6 < 3 ? m : SPR.prince2, 50, y);
    },
    fall(c, p, k) {
      desert(c, NIGHT, k); const f = seg(p, 0, .5), q = f * f, x = 108 - q * 52, y = -6 + q * 70;
      if (f < 1) { for (let i = 0; i < 16; i++) { c.fillStyle = `rgba(255,${225 - i * 6},${150 - i * 6},${.9 - i * .055})`; c.fillRect(Math.round(x + i * 1.5), Math.round(y - i * 2), i < 5 ? 2 : 1, 2) } star(c, x, y, true, "#fff2c4"); box(c, 0, dune2(56) + 3, W, 1, `rgba(255,230,160,${q * .12})`) }
      else {
        const s = seg(p, .5, .8), r = seeded(8); if (p < .56) { c.fillStyle = `rgba(255,240,200,${.7 - (p - .5) * 10})`; c.fillRect(0, 0, W, H) }
        for (let i = 0; i < 26; i++) { const a = r() * Math.PI, v = 10 + r() * 24, px = 56 + Math.cos(a) * v * s, py = 66 - Math.sin(a) * v * s * 1.2 + 26 * s * s; if (s < 1 && py < 72) box(c, px, py, 1 + (i % 3 === 0), 1, i % 2 ? "#c9bfa0" : "#8f88a8") }
        if (p > .62) stand(c, CASE9, 44, dune2(44) + 3); if (p > .62) stand(c, p > .86 ? SPR.prince : S2.sit, 56, dune2(56) + 3);
      }
    },
    snake(c, p, k, n) {
      desert(c, NIGHT, k); star(c, 89, 13, k % 8 > 1); stand(c, CASE9, 32, dune2(32) + 3); stand(c, k % 40 === 0 ? SPR.prince2 : SPR.prince, 44, dune2(44) + 3); const gy = dune2(74) + 4;
      if (n === 0) { if (p > .25) { if ((k >> 1) % 6 === 0) star(c, 72, gy - 3, true, "#f7dd5a"); stand(c, S2.coil, 74, gy) } }
      else { const w = (k >> 2) % 2; stand(c, S2.snake, 74 + w, gy); if (k % 14 < 2) box(c, 74 + w - 6, gy - 4, 2, 1, "#e0556e") }
    },
    // the next morning, on the way to the mountain
    cross(c, p, k) {
      sky(c, DAWN, 66); disc2(c, 20, 40 - ease(p) * 14, 7, "#fff1b0"); ground(c, dune1, GOLD[0], GOLD[1]); ground(c, dune2, GOLD[2], GOLD[3], GOLD[4]);
      const x = 8 + p * 42; prints(c, 2, x - 14, y => dune2(y) + 1, "#b07f45", 5); stand(c, CASE9, x - 12, dune2(x - 12) + 5); stand(c, p < 1 ? walkSpr(k) : SPR.prince, x, dune2(x) + 5); if (p > .55) { c.globalAlpha = seg(p, .55, .8); stand(c, S2.petal, 80, dune2(80) + 6); c.globalAlpha = 1 }
    },
    // n 0 the two of them, 1 she remembers a caravan, 2 the wind carries people away
    petal(c, p, k, n) {
      sky(c, DAWN, 66); disc2(c, 20, 26, 7, "#fff1b0"); ground(c, dune1, GOLD[0], GOLD[1]);
      if (n) {
        const who = [S2.walker, S2.walker, S2.camel, S2.walker, S2.walker, S2.camel, S2.walker, S2.walker];
        who.forEach((q, i) => {
          const x0 = (n === 1 ? -26 + ease(p) * 26 : 0) + 10 + i * 12, w = n === 2 ? ease(seg(p, .1 + i * .06, .5 + i * .06)) : 0, a = n === 1 ? seg(p, 0, .4) : 1 - w; if (a <= 0) return;
          c.globalAlpha = a * .75; stand(c, shade(q, "T"), x0 + w * 34, dune1(x0) - (k + i) % 4 * (n === 1 && p < 1 ? .4 : 0) - w * (16 + i % 3 * 7)); c.globalAlpha = 1;
        });
        if (n === 2 && p < 1) for (let i = 0; i < 7; i++) { const x = (k * 7 + i * 37) % 150 - 24; c.fillStyle = "rgba(255,255,255,.6)"; c.fillRect(x, 30 + i * 5, 10 + i % 3 * 4, 1) }
      }
      ground(c, dune2, GOLD[2], GOLD[3], GOLD[4]); prints(c, 2, 34, y => dune2(y) + 1, "#b07f45", 5); stand(c, CASE9, 38, dune2(38) + 5); stand(c, k % 40 < 2 ? SPR.prince2 : SPR.prince, 50, dune2(50) + 5);
      const sway = n === 2 && p < 1 ? k % 4 < 2 ? 1 : 0 : k % 16 < 4 ? 1 : 0; const fy = Math.round(dune2(80)) + 6; S2.petal.forEach((rw, j) => { const o = j < 8 ? sway : 0;[...rw].forEach((ch, i) => { if (ch !== ".") box(c, 75 + i + o, fy - 12 + j, 1, 1, PAL[ch]) }) });
    },
    petalBye(c, p, k) {
      sky(c, DAY, 66); disc2(c, 24, 14, 6, "#fff3c0"); c.save(); c.beginPath(); c.rect(56, 0, 56, H); c.clip(); for (let x = 60; x < W; x++) { const y = 26 + Math.abs(x - 92) * 1.15 + (x >> 2) % 2 * 2; box(c, x, y, 1, 50, x < 92 ? "#93a7c4" : "#7488aa"); if (y < 36) box(c, x, y, 1, 4 + x % 3, "#f2f6ff") } c.restore();
      ground(c, dune1, GOLD[0], GOLD[1]); ground(c, dune2, GOLD[2], GOLD[3], GOLD[4]); stand(c, S2.petal, 22, dune2(22) + 6);
      const x = 40 + p * 46; prints(c, 30, x - 14, y => dune2(y) + 1, "#b07f45", 5); stand(c, CASE9, x - 12, dune2(x - 12) + 5); stand(c, p < 1 ? walkSpr(k) : SPR.prince, x, dune2(x) + 5);
    },
    climb(c, p, k) {
      sky(c, DAY); disc2(c, 92, 14, 5, "#fff0b8"); ridge(c, "#93a7c4", 30, 9, 2); ridge(c, "#7488aa", 44, 12, 5);
      const peak = x => 84 - Math.max(0, 74 - Math.abs(x - 62) * 1.55) + (Math.floor(x / 4) % 2) * 2; for (let x = 0; x < W; x++) { const y = Math.round(peak(x)); if (y >= H) continue; box(c, x, y, 1, H - y, x < 62 ? "#8791a6" : "#5f6880"); if (y < 28) box(c, x, y, 1, 4 + x % 3, "#f2f6ff"); if ((x * 7) % 11 === 0) box(c, x, y + 9, 1, 7, x < 62 ? "#727c92" : "#4f576d") }
      cloud(c, (k * .4) % 150 - 34, 62, 40); cloud(c, 108 - (k * .3) % 150, 71, 46); cloud(c, 20, 76, 60);
      const q = Math.floor(ease(p) * 9) / 9, x = 24 + q * 37; stand(c, p < 1 ? walkSpr(k) : SPR.prince, x, peak(x) + (p < 1 ? 5 : 1));
    },
    echo(c, p, k) { D.climb(c, 1, k); const q = seg(p, .1, 1); for (let i = 0; i < 3; i++) { const r = (q * 60 + i * 9); if (r > 4 && r < 60) { c.strokeStyle = `rgba(255,255,255,${.5 * (1 - r / 60)})`; c.beginPath(); c.arc(68, 14, r, -.7, .7); c.stroke() } } },
    roses(c, p, k) {
      sky(c, ["#8fc3e6", "#a9d2ea", "#c4e0ee", "#dcebf0", "#eef1e4", "#f6f0d4"], 40); box(c, 0, 34, W, H, "#5c9a55");
      const z = 3 - ease(p) * 1.8, rows = 9; for (let j = 0; j < rows; j++) { const d = (j + 1) / rows, s = Math.max(.55, z * (0.35 + d * .75)), y = 34 + Math.pow(d, 1.25) * 50, step = 6.4 * s, off = (j % 2) * step / 2; if (j % 2) box(c, 0, y - 2 * s, W, 1, "#4f8a4a"); for (let x = -step + off; x < W + step; x += step) { const sw = Math.round(Math.sin(k * .22 + x * .1 + j) * .8), cv = sprCanvas(SPR.rose); c.drawImage(cv, Math.round(x + sw), Math.round(y - 7 * s), Math.max(3, Math.round(5 * s)), Math.max(4, Math.round(7 * s))) } if (j === 6 && p > .5) { c.globalAlpha = seg(p, .5, .7); among(c, S2.sad, 57, 70, "G"); c.globalAlpha = 1 } }
    },
    // t = time of day (0 dawn → 1 night), near = how close the fox sits (0 → 1), o: gust of wind, glint on the hair, fox leaving
    field(c, k, t, near, o = {}) {
      const G1 = ["#f0b56a", "#f3c27c", "#f6cf90", "#f8dba6", "#fae4b8", "#fcebc8"], noon = seg(t, .15, .4) * (1 - seg(t, .5, .68)), dark = Math.max(1 - seg(t, 0, .2), seg(t, .76, 1));
      const base = sky2(G1, DAY, noon); sky(c, dark < .5 ? sky2(base, DUSK, dark * 2) : sky2(DUSK, NIGHT, dark * 2 - 1), 46); if (dark > .3) stars(c, k, 50, 38, dark);
      if (t > .02 && t < .98) disc2(c, Math.round(4 + t * 104), Math.round(46 - Math.sin(t * Math.PI) * 36), 6, mixc("#ffd98a", "#fff3c0", noon)); ground(c, hill(40, 3, .05, 2), "#c99a46", "#bd8d3e"); stand(c, S2.apple, 92, 45);
      const leave = o.leave || 0, foxX = leave ? 50 + leave * 74 : 90 - near * 40, foxY = Math.round(leave ? 70 - leave * 13 : 57 + near * 13), who = o.empty ? [] : [[S2.sit, 34, 70, false], [SPR.fox, foxX, foxY, !leave]];
      for (let j = 0; j < 7; j++) {
        const y = 46 + j * 6; box(c, 0, y, W, 6, j % 2 ? "#e2b04a" : "#eabb55"); for (let x = (j % 2) * 2; x < W; x += 4) { const wave = Math.sin(k * (o.gust ? .5 : .18) - x * .09 + j * .6), q = Math.round(wave * (o.gust ? 2 : 1)); box(c, x + q, y - 3, 1, 3, o.gust && wave > .6 ? "#fff3a8" : "#f7dd5a"); box(c, x, y, 1, 3, "#c9962e") }
        who.forEach(([rows, x, gy, flip]) => { if (gy > y && gy <= y + 6) among(c, rows, x, gy, "t", flip) });
      }
      if (o.glint && k % 8 < 5) { star(c, 30, 61, true, "#fff3a8"); star(c, 74, 62, true, "#fff3a8"); star(c, 12, 74, true, "#fff3a8") }
      if (dark) { c.fillStyle = `rgba(16,20,60,${dark * .62})`; const h = hill(40, 3, .05, 2); for (let x = 0; x < W; x++) c.fillRect(x, Math.min(Math.round(h(x)), Math.abs(x - 92) < 6 ? 36 : 99), 1, H) }
    },
    wheat(c, p, k, n) { const o = { 6: { leave: ease(p) }, 7: { glint: 1 }, 8: { gust: 1 } }[n] || {}; D.field(c, k, .74, n >= 5 ? 1 : 0, o) },
    // one whole day: the sun comes up, crosses and goes down; each morning the fox sits a little closer
    day(c, p, k, n) { const t = n === 1 ? .74 + p * .26 : p; D.field(c, k, t, (n - 2 + (n === 1 ? 1 : ease(seg(p, .12, .4)))) / 4) },
    manyDays(c, p, k) { const q = p * 3.74; D.field(c, k, p >= 1 ? .74 : q % 1, .75 + ease(p) * .25) },
    rails(c, p, k, bare) {
      sky(c, NIGHT, 54); stars(c, k, 50, 46); ridge(c, "#1b2146", 40, 6, 3); box(c, 0, 52, W, H, "#27304f"); for (let x = 0; x < W; x += 6) box(c, x, 65, 4, 2, "#4a3b46"); box(c, 0, 63, W, 1, "#9aa3bd"); box(c, 0, 67, W, 1, "#7d86a3");
      const x0 = 130 - ease(p) * 330, sh = k % 2; for (let i = 0; i < 6; i++) { const x = x0 + i * 32; box(c, x, 46 + sh, 30, 16, i ? "#6b3346" : "#3a3f5c"); box(c, x, 44 + sh, 30, 2, "#2a2440"); if (!i) { box(c, x + 3, 38 + sh, 5, 7, "#2a2440"); box(c, x - 2, 54 + sh, 3, 3, "#ffe9a8"); for (let q = 0; q < 4; q++) box(c, x + 4 + q * 7, 34 - q * 4 + (k + q) % 3, 5 + q, 3, "rgba(200,205,225,.45)") } for (let w = 0; w < 4; w++) box(c, x + 3 + w * 7, 49 + sh, 4, 5, "#ffd97a"); for (let w = 0; w < 3; w++) box(c, x + 4 + w * 9, 61, 4, 3, "#2a2440") }
      if (bare) return; stand(c, SPR.prince, 40, 80); stand(c, S2.man, 60, 80); box(c, 66, 72, 2, 3, k % 10 < 8 ? "#ff8a3d" : "#ffd97a");
    },
    window(c, p, k, dry) {
      const b = sky2(["#7fb4dc", "#93c1e2", "#a9cfe8", "#c0dcee", "#d6e8f0", "#e6eee2"], ["#e59a5c", "#eaa969", "#f0ba7c", "#f4c98d", "#f7d69e", "#fae0ac"], dry); sky(c, b, 56);
      const t = k * 2, g1 = mixc("#6ea870", "#d9a863", dry), g2 = mixc("#4f8f55", "#c98f50", dry); for (let x = 0; x < W; x++) { box(c, x, 44 + Math.sin((x + t * .3) * .06) * 4, 1, 40, g1); box(c, x, 54 + Math.sin((x + t) * .09) * 3, 1, 30, g2) }
      for (let i = 0; i < 4; i++) { const x = ((i * 41 - t * 1.6) % 164 + 164) % 164 - 20; if (dry < .7) put(c, SPR.tree, x, 48); else { box(c, x, 54, 3, 9, "#7c9a52"); box(c, x - 2, 56, 2, 3, "#7c9a52") } }
      const fr = "#5e3a30", fd = "#452a26"; box(c, 0, 0, W, 9, fr); box(c, 0, 62, W, 22, fr); box(c, 0, 0, 8, H, fr); box(c, 104, 0, 8, H, fr); box(c, 54, 9, 4, 53, fr); [[8, 9, 46], [58, 9, 46]].forEach(([x, y, w]) => { box(c, x, y, w, 1, fd); box(c, x, y, 1, 53, fd) }); box(c, 0, 62, W, 2, "#7d5040"); for (let i = 0; i < 9; i++) box(c, i * 13, 70, 1, 14, fd);
      const j = k % 8 < 4 ? 0 : 1; put(c, S2.child, 76, 48 + j); box(c, 79, 49 + j - 4, 3, 1, "rgba(255,255,255,.6)"); put(c, S2.sit, 24, 60 - 7 + j);
    },
    // his little stall by the road: jars under a striped roof, and a sign with a pill on it
    stall(c, ox, gy, k) {
      const b = (x, y, w, h, col) => box(c, x + ox, y + gy, w, h, col); b(0, -34, 2, 34, "#5a3a24"); b(38, -34, 2, 34, "#5a3a24");
      for (let i = 0; i < 11; i++) { b(-2 + i * 4, -38, 4, 6, i % 2 ? "#fff1dc" : "#e0556e"); b(-2 + i * 4, -32, 4, 1, i % 2 ? "#d8c7ac" : "#a83a52") } b(-2, -39, 44, 1, "#a83a52");
      b(0, -13, 40, 3, "#9c6c46"); b(0, -13, 40, 1, "#c79a5e"); b(2, -10, 36, 10, "#7a5236"); for (let i = 0; i < 4; i++) b(2 + i * 9, -10, 1, 10, "#5a3a24");
      b(12, -10, 13, 9, "#fff1dc"); [[14, -7, 5, 3, "#e0556e"], [19, -7, 4, 3, "#5aa9e6"], [15, -8, 4, 5, "#e0556e"], [19, -8, 3, 5, "#5aa9e6"], [16, -7, 2, 1, "#ffb3c0"]].forEach(q => b(...q));
      [4, 10, 31].forEach(x => put(c, S2.jar, x + ox, gy - 18)); if (k % 20 < 5) star(c, ox + 6, gy - 17, true, "#fff");
    },
    // n 0 he walks up, 1 they talk, 2 the prince thinks of a well
    pills(c, p, k, n) {
      sky(c, GOLDSKY, 66); disc2(c, 16, 30, 7, "#fff1b0"); ground(c, dune1, GOLD[0], GOLD[1]); ground(c, dune2, GOLD[2], GOLD[3], GOLD[4]);
      stand(c, S2.seller, 85, 66, true); D.stall(c, 62, 78, k);
      const x = n === 0 ? 4 + ease(p) * 32 : 36, wk = n === 0 && p < 1; stand(c, CASE9, x - 12, 79); stand(c, wk ? walkSpr(k) : k % 40 < 2 ? SPR.prince2 : SPR.prince, x, 79);
      if (n === 2) { const q = ease(seg(p, .1, .6)); [[36, 58, 1.5, 0], [34, 53, 2.5, .15]].forEach(([a, b, r, at]) => { if (p > at) ring(c, a, b, r, "rgba(255,248,230,.8)") }); if (q > .05) dreamClip(c, 30, 29, 20 * q, () => { box(c, 0, 0, W, H, "#1b2350"); stars(c, k, 70, 48); box(c, 0, 42, W, 20, "#5d5c8a"); stand(c, S2.well, 30, 43) }) }
    },
    // the minutes the pills save: the hand goes round and the saved time lights up, 53 of 60
    minutes(c, p, k) {
      sky(c, GOLDSKY); const cx = 56, cy = 42, q = ease(seg(p, .1, .85)) * 53; disc2(c, cx, cy, 33, "#7a5236"); disc2(c, cx, cy, 31, "#c79a5e"); disc2(c, cx, cy, 29, "#fff1dc");
      for (let y = -25; y <= 25; y++) for (let x = -25; x <= 25; x++) { const d = Math.hypot(x, y), m = (Math.atan2(x, -y) / 6.2832 * 60 + 60) % 60; if (d < 25.5 && d > 13 && m < q) box(c, cx + x, cy + y, 1, 1, "#f2c14e") }
      for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; box(c, cx + Math.cos(a) * 27 - (i % 3 ? 0 : 1), cy + Math.sin(a) * 27 - (i % 3 ? 0 : 1), i % 3 ? 1 : 3, i % 3 ? 1 : 3, "#5a3a24") }
      const a = q / 60 * 6.283 - 1.571; for (let r = 0; r < 24; r += .5) box(c, cx + Math.cos(a) * r, cy + Math.sin(a) * r, 2, 2, "#2a2440"); disc2(c, cx, cy, 2, "#e0556e");
    },
    pillsBye(c, p, k) {
      sky(c, sky2(GOLDSKY, DUSK, ease(p) * .8), 66); disc2(c, 84, 44 + p * 12, 8, "#ffd98a"); const g = blend(GOLD, DUSKSAND, ease(p) * .8); ground(c, dune1, g[0], g[1]); ground(c, dune2, g[2], g[3], g[4]); D.stall(c, -16 - p * 8, 76, 9);
      const x = 44 + p * 44; prints(c, 36, x - 14, y => dune2(y) + 2, "#9b6549", 5); stand(c, CASE9, x - 12, dune2(x - 12) + 6); stand(c, p < 1 ? walkSpr(k) : SPR.prince, x, dune2(x) + 6);
    },
    plane(c, p, k, days = 0) {
      const t = cl(days / 9); desert(c, sky2(DUSK, NIGHT, t), k, blend(DUSKSAND, NSAND, t), Math.round(t * 60)); if (t < .4) disc2(c, 18, 52 + t * 30, 7, "#ffd98a"); ground(c, dune1, blend(DUSKSAND, NSAND, t)[0], blend(DUSKSAND, NSAND, t)[1]); ground(c, dune2, blend(DUSKSAND, NSAND, t)[2], blend(DUSKSAND, NSAND, t)[3], blend(DUSKSAND, NSAND, t)[4]);
      if (!days) { crash(c, 65, 44, k); stand(c, S2.pilot, 50, dune2(50) + 8); stand(c, SPR.prince, 34, dune2(34) + 8) }
      else { const col = mixc("#7f4f3f", "#33325a", t); for (let d = 0; d < days; d++) prints(c, 3 + (d % 3) * 2, 40 + d * 3, x => dune2(x) - 2 + (d % 6) * 2.6, col, 5); stand(c, walkSpr(k), 52 + days * 3, dune2(60) + 6); stand(c, S2.pilot, 66 + days * 3, dune2(70) + 6) }
    },
    walkNight(c, p, k) { desert(c, sky2(NIGHT, PRE, p), k); prints(c, 0, 30 + p * 30, x => dune1(x) - 4, "#2f2e52", 4); const x = 32 + p * 30, b = (k >> 1) % 2; put(c, SPR.mini, x, dune1(x + 2) - 5 - b); put(c, S2.miniPilot, x - 9, dune1(x - 7) - 5 - (1 - b)); if (p > .7) { const a = seg(p, .7, 1); c.globalAlpha = a; box(c, 92, dune1(92) - 7, 7, 1, "#1a1834"); box(c, 92, dune1(92) - 7, 1, 7, "#1a1834"); box(c, 98, dune1(98) - 7, 1, 7, "#1a1834"); box(c, 91, dune1(92) - 2, 9, 3, "#1a1834"); c.globalAlpha = 1 } },
    well(c, p, k, pulls) {
      desert(c, PRE, k, blend(NSAND, DUSKSAND, .35), 40); const gx = 58, gy = 74, s = 2; c.imageSmoothingEnabled = false; c.drawImage(sprCanvas(S2.well), gx - 16, gy - 28, 32, 28);
      const q = (pulls - 1 + ease(p)) / 3, by = gy - 9 - (pulls ? q * 11 : 0); if (pulls) { c.save(); c.beginPath(); c.rect(gx - 14, gy - 27, 28, 17); c.clip(); put(c, S2.bucket, gx - 3, by); c.restore(); if (p < 1 && k % 2) box(c, gx - 4, gy - 24, 6, 1, "#fff") }
      stand(c, SPR.prince, 28, 78); if (pulls) { const pull = p < 1 ? (k % 4 < 2 ? 1 : 0) : 0; c.strokeStyle = "#fff1dc"; c.beginPath(); c.moveTo(gx - 2.5, gy - 23.5); c.lineTo(33.5, 70.5 + pull); c.stroke() } stand(c, S2.pilot, 88, 78, true);
    },
    water(c, p, k) {
      box(c, 0, 0, W, H, "#5a3b28"); for (let i = 0; i < 9; i++) box(c, i * 13, 0, 1, H, "#46301f"); const cx = 56, cy = 42;
      for (let y = -36; y <= 36; y++) { const hw = Math.floor(Math.sqrt(36 * 36 - y * y) * 1.35); box(c, cx - hw - 2, cy + y, hw * 2 + 4, 1, "#9c6c46"); box(c, cx - hw, cy + y, hw * 2, 1, mixc("#0c1130", "#233061", (y + 36) / 72)) }
      const r = seeded(21), wob = Math.sin(k * .3) * (1 - p) * 2; for (let i = 0; i < 46; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * 32, x = cx + Math.cos(a) * d * 1.3 + wob, y = cy + Math.sin(a) * d; if (i / 46 < p * 1.15 && !(Math.abs(x - 56) < 19 && Math.abs(y - 42) < 30)) (i % 4 ? box(c, x, y, 1, 1, (k + i) % 7 ? "#ffe9a8" : "#fff") : star(c, x, y, (k + i) % 6 > 0)) }
      constellation(c, 56, 11, 82, 62, seg(p, .3, .95), k); [12, 22].forEach((q, i) => { const w = (q + k * .5) % 30; c.strokeStyle = `rgba(190,210,255,${.2 * (1 - w / 30)})`; c.beginPath(); c.ellipse(cx, cy, w * 1.35, w, 0, 0, 7); c.stroke() });
    },
    sunrise(c, p, k) {
      const t = ease(p); sky(c, sky2(PRE, DAWN, t), 66); stars(c, k, 40, 40, 1 - t); disc2(c, 86, 72 - t * 22, 9, "#fff1b0"); constellation(c, 20, 1, 50, 38, 1, k, true); const g = blend(blend(NSAND, DUSKSAND, .35), GOLD, t); ground(c, dune1, g[0], g[1]); ground(c, dune2, g[2], g[3], g[4]); c.drawImage(sprCanvas(S2.well), 50, 58, 16, 14); stand(c, SPR.princeHappy, 38, dune2(38) + 6); stand(c, S2.pilot, 78, dune2(78) + 6, true);
    },
    wall(c, p, k, up) { desert(c, NIGHT, k, NSAND, 80); for (let y = 0; y < 3; y++) for (let x = 0; x < 9; x++) box(c, 24 + x * 7 + (y % 2) * 3 - 3, 60 + y * 4, 6, 3, (x + y) % 3 ? "#6d6a7c" : "#7d7a8e"); put(c, S2.sit, 38, 50); put(c, S2.pilotSit, 56, 51); homeStar(c, 46, 9, k); if (up) { const r = seeded(31); for (let i = 0; i < 16; i++) { const x = 4 + r() * 104, y = 3 + r() * 40; if (i / 16 < p) star(c, x, y, (k + i * 3) % 7 > 1) } } },
    alone(c, p, k) { desert(c, NIGHT, k, NSAND, 80); star(c, 56, 8, true); const x = 12 + ease(p) * 44; prints(c, 4, x - 5, y => dune2(y) - 1, "#33325a", 5); stand(c, p < 1 ? walkSpr(k) : SPR.prince, x, dune2(x) + 3) },
    down(c, p, k) {
      desert(c, NIGHT, k, NSAND, 80); star(c, 56, 8, true); prints(c, 4, 50, y => dune2(y) - 1, "#33325a", 5); const gy = Math.round(dune2(56)) + 3;
      if (p > .12 && p < .3) { const f = 1 - Math.abs(p - .2) * 10; c.fillStyle = `rgba(247,221,90,${cl(f) * .8})`; c.fillRect(46, gy - 2, 22, 1); star(c, 60, gy - 1, true, "#f7dd5a"); box(c, 58, gy, 6, 1, "#f7dd5a") }
      const f = seg(p, .42, .92), a = f * f * Math.PI / 2; turned(c, SPR.prince, 61, gy + 1, a);
      if (f >= 1 && p < 1) { box(c, 60, gy, 3, 1, "#8f88a8"); box(c, 74, gy - 1, 3, 1, "#8f88a8") }
    },
    bubble(c, p, k) { D.down(c, 1, k); const gy = dune2(56); [[70, gy - 9, 2, .05], [76, gy - 17, 3, .2], [80, gy - 27, 5, .35]].forEach(([x, y, r, at]) => { if (p > at) ring(c, x, y, r * seg(p, at, at + .15), "rgba(235,225,255,.35)") }); if (p > .5) { const r = 4 + Math.pow(seg(p, .5, 1), 2) * 100; dreamClip(c, 76 - seg(p, .5, 1) * 20, 26 + seg(p, .5, 1) * 16, r, () => D.home(c, 0, k, true)) } },
    home(c, p, k, raw) {
      const body = () => {
        sky(c, sky2(PRE, ["#8fb2e0", "#b0c3e4", "#d5cbe0", "#f2cdd0", "#f8d9b8", "#fce6b4"], .75 + ease(p) * .25)); stars(c, k, 40, 40, .5 - p * .4); disc(c, 56, 96, 40, "#d3ad74"); if (p < .35) { const q = p / .35; for (let i = 0; i < 9; i++) star(c, 110 - q * 60 + i * 3, 4 + q * 46 - i * 3, i < 2, "#fff2c4") }
        stand(c, SPR.volHot, 36, 63); const up = p > .45; stand(c, up ? SPR.roseBig : SPR.bud, 70, 58); if (up && k % 6 < 3) star(c, 77, 47, true); if (p > .3) { c.globalAlpha = seg(p, .3, .5); stand(c, p > .7 ? SPR.princeHappy : SPR.prince, 57, 57); c.globalAlpha = 1 }
      }; if (raw) body(); else { body(); dreamEdge(c, k) }
    },
    listen(c, p, k) { desert(c, NIGHT, k, NSAND, 40); const r = seeded(31); for (let i = 0; i < 34; i++) { const x = 4 + r() * 104, y = 3 + r() * 44; if (i / 34 < p * 1.1) star(c, x, y + ((k >> 1) + i) % 5 * .3, (k + i * 3) % 7 > 1) } stand(c, S2.pilotSit, 56, dune2(56) + 5); dreamEdge(c, k) },
    wake(c, p, k) {
      const t = seg(p, .1, .7); sky(c, sky2(PRE, DAWN, t), 66); disc2(c, 90, 72 - t * 26, 8, "#fff1b0"); const g = blend(NSAND, GOLD, t); ground(c, dune1, g[0], g[1]); ground(c, dune2, g[2], g[3], g[4]);
      if (p < .12) { const r = seeded(4); for (let i = 0; i < 14; i++) ring(c, r() * W, r() * H, 2 + p * 30, `rgba(240,232,255,${.5 - p * 4})`) }
      const pc = mixc("#33325a", "#b07f45", t); prints(c, 4, 50, y => dune2(y) - 1, pc, 5);
      if (p < .4) { turned(c, SPR.prince, 61, Math.round(dune2(56)) + 4, Math.PI / 2 * (1 - seg(p, .3, .4))) } else if (p < .55) stand(c, S2.sit, 56, dune2(56) + 3); else { const x = 56 + seg(p, .6, 1) * 44; prints(c, 54, x - 5, y => dune2(y) - 1, pc, 5); stand(c, p < .6 || p >= 1 ? SPR.princeHappy : walkSpr(k), x, dune2(x) + 3) }
    },
  };
  function disc2(c, cx, cy, r, col) { for (let y = -r; y <= r; y++) { const hw = Math.floor(Math.sqrt(r * r - y * y)); box(c, cx - hw, cy + y, hw * 2 + 1, 1, col) } }
  function ridge(c, col, base, amp, seed) { for (let x = 0; x < W; x++) { const y = base + Math.abs(((x + seed * 13) % 34) - 17) / 17 * amp * (1 + ((x + seed * 13) / 34 | 0) % 2 * .5); box(c, x, y, 1, H - y, col) } }
  function ring(c, x, y, r, fill) { if (r <= 0) return; c.fillStyle = fill; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.strokeStyle = "rgba(255,240,255,.85)"; c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); box(c, x - r * .5, y - r * .6, 1, 1, "#fff") }
  function dreamClip(c, x, y, r, fn) { c.save(); c.beginPath(); c.arc(x, y, r, 0, 7); c.clip(); fn(); c.restore(); c.strokeStyle = "rgba(255,240,255,.9)"; c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke() }
  function dreamEdge(c, k) { const cols = ["240,225,255", "215,232,255", "255,225,236"]; for (let i = 0; i < 30; i++) { const a = i / 30 * 6.283, x = 56 + Math.cos(a) * 59, y = 42 + Math.sin(a) * 45, r = 7 + Math.sin(k * .15 + i * 1.7) * 1.5 + i % 3; c.fillStyle = `rgba(${cols[i % 3]},.45)`; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill() } }

  /* Steps: [shot, seconds, extras]. say = a character speaks (waits for a tap); nar = narration that floats up, y = its height in % (author, 12/26: in the empty part of the picture, never over a face; \n breaks a line where the meaning breaks), nd = seconds the narration stays (the mountain: gone before he reaches the top);
     echo = the call comes back fainter. A step with neither goes on by itself. */
  const P = "小王子", A = "飛行員";
  const SCENES = [
    { id: "land", name: "1 出發和降落", steps: [
      ["cab", 4.4, { n: 0, nar: "有一天晚上，\n架子上的地球儀，自己轉了起來。", y: 22 }], ["globeStop", 4.4, { nar: "它越轉越慢，越轉越慢⋯⋯停住了。", y: 80 }],
      ["cab", 1, { n: 3, say: P, t: "地理學家說過：「去地球看看吧，它的名聲很好。」" }],
      ["cab", 5, { n: 1, nar: "他拉開最下面的抽屜，\n拿出一只空皮箱。", y: 22, drawer: 1 }], ["cab", 1, { n: 2, say: P, t: "路上遇見的東西，就裝在這裡面，帶著一起走。" }],
      ["leave", 3.2], ["near", 3.6, { nar: "地球不是一顆普通的星球。\n它好大，大得看不見邊。", y: 73 }], ["clouds", 3.6], ["fall", 4],
      ["snake", 2.5, { n: 0, say: P, t: "這裡是地球嗎？怎麼一個人都沒有。" }], ["snake", 1, { n: 1, say: "蛇", t: "這裡是沙漠，沙漠裡沒有人。地球很大。" }],
      ["snake", 1, { n: 1, say: P, t: "沙漠裡，有一點孤單。" }], ["snake", 1, { n: 1, say: "蛇", t: "在人群裡，也一樣會孤單。你為什麼來這裡？" }],
      ["snake", 1, { n: 1, say: P, t: "我跟一朵花吵架了。" }], ["snake", 1, { n: 1, say: "蛇", t: "哪一天你很想家，就回來找我。我可以幫你。" }]] },
    { id: "petal", name: "路上 三片花瓣的花", steps: [
      ["cross", 5, { nar: "天亮了，他一個人走過沙漠。", y: 18 }], ["petal", 1, { n: 0, say: P, t: "你好。請問，人都在哪裡？" }],
      ["petal", 4, { n: 1, say: "小花", t: "人嗎？好多年前，我看過一隊人走過去。大概有六、七個吧。" }], ["petal", 4, { n: 2, say: "小花", t: "可是不知道去哪裡找他們。他們沒有根，風一吹，就到處走。" }],
      ["petal", 1, { n: 0, say: P, t: "沒有根，一定很辛苦。再見了。" }], ["petalBye", 5, { nar: "他跟小花說再見，\n往遠遠的高山走去。", y: 14 }]] },
    { id: "mount", name: "2 高山", steps: [
      ["climb", 7, { nd: 4.4, nar: "他爬上一座很高的山，\n想一眼看見所有的人。", y: 11 }], ["echo", 3, { say: P, t: "你好！", echo: "你好⋯⋯" }], ["echo", 3, { say: P, t: "有人嗎？當我的朋友吧，我好孤單。", echo: "我好孤單⋯⋯" }],
      ["echo", 1, { say: P, t: "這裡的人只會重複別人的話。我的玫瑰，總是她先開口。" }]] },
    { id: "roses", name: "3 玫瑰園", steps: [
      ["roses", 5.5, { nar: "他走到一座花園。\n裡面的花，每一朵都跟她一樣。", y: 12 }], ["rosesEnd", 1, { say: P, t: "她說過，全宇宙只有她一朵。" }], ["rosesEnd", 1, { say: P, t: "原來我擁有的，只是一朵普通的花⋯⋯" }]] },
    { id: "wheat", name: "4 麥田", steps: [
      ["wheat", 1, { n: 1, say: "狐狸", t: "我不能跟你玩，我還沒有被馴養。" }], ["wheat", 1, { n: 1, say: P, t: "馴養是什麼意思？" }], ["wheat", 1, { n: 1, say: "狐狸", t: "就是建立關係。每天來，坐近一點點。" }],
      ["day", 1.6, { n: 1, nar: "第一天", y: 11, quick: 1 }], ["day", 2.8, { n: 2, nar: "第二天", y: 11, quick: 1 }], ["day", 2.8, { n: 3, nar: "第三天", y: 11, quick: 1 }], ["day", 2.8, { n: 4, nar: "第四天", y: 11, quick: 1 }], ["manyDays", 5, { nar: "一天，又一天。", y: 11 }],
      ["wheat", 1, { n: 5, say: "狐狸", t: "你花在玫瑰身上的時間，讓她變得這麼重要。" }], ["wheat", 1, { n: 5, say: "狐狸", t: "用心才看得清楚。重要的東西，眼睛看不見。" }],
      ["wheat", 1, { n: 5, say: "狐狸", t: "你看這片麥田。我不吃麵包，麥子對我本來一點意義也沒有。" }], ["wheat", 1, { n: 7, say: "狐狸", t: "可是你的頭髮是金色的，跟麥子一樣。" }], ["wheat", 1, { n: 8, say: "狐狸", t: "以後看到金色的麥子，我就會想起你。連風吹過麥田的聲音，我都會喜歡。" }], ["wheat", 3.5, { n: 6 }]] },
    { id: "train", name: "5 火車", steps: [
      ["rails", 5], ["rails", 5, { say: P, t: "他們在追什麼？" }], ["rails", 5, { say: "扳道員", t: "什麼也沒追。他們在裡面睡覺、打呵欠。" }],
      ["window", 1, { n: 0, say: P, t: "只有小孩知道自己在找什麼。" }], ["ride", 5, { nar: "窗外的綠色，\n慢慢變成了沙子的顏色。", y: 16 }]] },
    { id: "pills", name: "路上 賣止渴藥的人", steps: [
      ["pills", 5, { n: 0, nar: "火車走遠了。\n路邊有一個人在賣藥。", y: 14 }], ["pills", 1, { n: 1, say: "賣藥的人", t: "這是止渴的藥。一個星期吃一顆，就不用喝水了。" }], ["pills", 1, { n: 1, say: P, t: "為什麼要賣這個？" }],
      ["minutes", 3.5, { say: "賣藥的人", t: "可以省時間呀。專家算過，一個星期能省下 53 分鐘。" }], ["pills", 1, { n: 1, say: P, t: "省下來的 53 分鐘，要做什麼呢？" }], ["pills", 1, { n: 1, say: "賣藥的人", t: "想做什麼，就做什麼。" }],
      ["pills", 2.5, { n: 2, say: P, t: "如果是我，我會慢慢地走，走向一口井。" }], ["pillsBye", 5, { nar: "他沒有買藥，慢慢走進了沙漠。", y: 18 }]] },
    { id: "desert", name: "6 沙漠", steps: [
      ["plane", 1, { n: 0, say: A, t: "我的飛機壞了，水也快喝完了。" }], ["plane", 1, { n: 0, say: P, t: "我也渴了。我們去找一口井吧。" }], ["plane", 1, { n: 0, say: A, t: "在這麼大的沙漠裡找井？" }],
      ["plane", 1, { n: 0, say: P, t: "沙漠這麼美，是因為某個地方藏著一口井。" }], ["trek", 6, { nar: "每天清完，就多一排腳印。\n天色慢慢變深。", y: 18 }]] },
    { id: "well", name: "結局 井", steps: [
      ["walkNight", 5, { nar: "他們走了一整夜。\n天快亮的時候，看見了一口井。", y: 20 }], ["well", 1, { n: 0, tap: "點一下，拉繩子", hush: 1 }], ["well", 1.6, { n: 1, tap: "再拉一次", creak: 1, hush: 1 }], ["well", 1.6, { n: 2, tap: "再一次！", creak: 1, hush: 1 }], ["well", 1.6, { n: 3, say: P, t: "你聽，我們把井叫醒了，它在唱歌。", creak: 1 }],
      ["water", 5.5, { nar: "水面映出天空。\n亮著的，都是你自己點亮的星星。", y: 72 }], ["water", 1, { hold: 1, say: A, t: "這水真甜。" }], ["water", 1, { hold: 1, say: P, t: "因為我們走了一整夜，因為你自己拉起了繩子。" }],
      ["sunrise", 5, { nar: "你走了 41 天，\n認識了 1240 個字，點亮了 386 顆星。", nums: 1, y: 42 }], ["sunrise", 1, { hold: 1, say: P, t: "去吧。你要的水，已經在你心裡了。", last: 1 }]] },
    { id: "bye", name: "尾聲 離別和夢", steps: [
      ["wall", 1, { say: P, t: "我的星星，今晚剛好在我們頭頂上。" }], ["wall", 3, { n: 1, say: P, t: "以後你看星星，會覺得每一顆都在笑，因為我在其中一顆上面笑。" }], ["alone", 5.5, { nar: "他想回去找他的玫瑰。可是路太遠了，\n他沒辦法帶著身體一起走。", y: 36 }],
      ["down", 6, { nar: "他像一棵樹，輕輕地倒下。\n沙地很軟，連一點聲音都沒有。", y: 36 }], ["bubble", 4.5], ["home", 5, { nar: "她是他澆過水、陪過的那一朵。" }], ["home", 1, { hold: 1, say: "玫瑰", t: "你回來了。" }],
      ["listen", 5.5, { nar: "從此以後，\n飛行員總喜歡在夜裡聽星星。", y: 48 }], ["wake", 7, { nar: "天亮了。沙漠還很長，\n他拍拍身上的沙，繼續往前走。", y: 37 }]] },
  ];
  D.rosesEnd = (c, p, k) => D.roses(c, 1, k); D.ride = (c, p, k) => D.window(c, p, k, ease(p)); D.trek = (c, p, k) => D.plane(c, p, k, 1 + Math.floor(p * 8));
  return { D, drawer, CART0, S2, SCENES, camp, route, cartBack, leather, leatherOn, STARS, MILKY, setBank(id) { bank = id }, TEXT, GIFTS, CASE, CASE_AT, dayLine, suitcase, otherX, draw(c, step, sec, k) { const [shot, dur, o = {}] = step, p = o.hold ? 1 : cl(sec / dur); c.imageSmoothingEnabled = false; c.lineWidth = 1; D[shot](c, p, k, o.n); return p } };
})();
