#!/usr/bin/env python3
"""畫出 LINE 歡迎卡片的圖（作者 12/27 看過示意圖），存進 icons/line/。
  welcome.png  信封打開、單字卡飛出來（動畫）
  linked.png   單字卡收進信封、蓋上封蠟（動畫）
  send / find / keep.png  三個小圖案
LINE 的規定：動畫用 APNG、300KB 以內、1024px 以內。LINE 認網址快取，改圖時要存成新檔名。
用法：python3 tools/line_welcome.py"""
import math, os, struct, zlib
W, H, S = 120, 72, 8
SKY, PA, FO, RE, DK, INK = "#8fb8de", "#fff1dc", "#d9c3a0", "#c0394f", "#8c2438", "#2a2440"
PAL = [SKY, PA, FO, RE, DK, INK, "#eadcc0", "#e8833a", "#2f7f86", "#7a5bb0", "#ffffff", "#f2c14e", "#3d5a9e", "#cfe3f5"]
X, Y, EW, EH = 32, 36, 56, 31
A = ["..k..", ".k.k.", "k...k", "k...k", "kkkkk", "k...k", "k...k"]
b = ["k....", "k....", "kkkk.", "k...k", "k...k", "k...k", "kkkk."]
c = [".....", ".....", ".kkkk", "k....", "k....", "k....", ".kkkk"]
rd = lambda v: math.floor(v + .5)
cl = lambda v: max(0, min(1, v))

class Pic:
    def __init__(s): s.p = [bytearray(W) for _ in range(H)]; s.dx = 0
    def box(s, x, y, w, h, f):
        x, y, k = rd(x) + s.dx, rd(y), PAL.index(f)
        for j in range(max(0, y), min(H, y + h)):
            for i in range(max(0, x), min(W, x + w)): s.p[j][i] = k
    def glyph(s, g, x, y, f, z=1):
        for j, r in enumerate(g):
            for i, q in enumerate(r):
                if q == "k": s.box(rd(x) + i * z, rd(y) + j * z, z, z, f)
    def flap(s, h, f):
        for i in range(EW // 2):
            d = rd(h * i / (EW / 2))
            for x in (X + i, X + EW - 1 - i): s.box(x, min(Y, Y + d), 1, abs(d) + 1, f); s.box(x, Y + d, 1, 1, FO)
    def disc(s, x, y, r, f):
        for j in range(-9, 10):
            for i in range(-9, 10):
                if i * i + j * j <= r * r: s.box(x + i, y + j, 1, 1, f)

def scene(t, spark=None):
    p = Pic(); p.box(0, 0, W, H, SKY); op = cl((t - 1.1) / .5)
    if .3 < t < .8: p.dx = 1 if math.floor(t * 16) % 2 else -1
    if op > .5: p.flap(-(op - .5) * 2 * 17, "#eadcc0")
    for i, (g, x, y, f) in enumerate([(A, 14, 15, "#e8833a"), (b, 50, 5, "#2f7f86"), (c, 86, 15, "#7a5bb0")]):
        k = 1 - (1 - cl((t - 1.6 - i * .18) / .8)) ** 3
        if k <= 0: continue
        x, y = 50 + (x - 50) * k, 41 + (y - 41) * k
        p.box(x, y, 20, 23, PA); p.box(x, y + 22, 20, 1, FO); p.box(x, y, 20, 3, f); p.glyph(g, x + 5, y + 6, INK, 2)
    p.box(X, Y, EW, EH, PA); p.box(X, Y + EH - 1, EW, 1, FO)
    if op > .5: p.box(X, Y, EW, 1, FO)
    else: p.flap((1 - op * 2) * 15, PA)
    k = 1 - cl((t - .8) / .3)
    if 7.4 * k >= 1:
        p.disc(60, Y + 15, 7.4 * k, DK); p.disc(60, Y + 14, 7.4 * k, RE)
        if k > .9: p.glyph(A, 58, Y + 11, PA)
    p.dx = 0
    if spark is not None:
        for i, (x, y) in enumerate([(8, 8), (111, 9), (20, 54), (100, 56), (42, 8), (78, 8), (10, 38), (110, 40)]):
            q = (spark + i) % 4
            if q == 0: p.box(x, y, 1, 1, "#ffffff")
            if q == 1: p.box(x - 1, y, 3, 1, "#ffffff"); p.box(x, y - 1, 1, 3, "#ffffff")
            if q == 2: p.box(x, y, 1, 1, "#f2c14e")
    return p.p

def pack(rows, z):   # 4 bits a pixel: every pixel z times wide and tall
    out = bytearray()
    for r in rows:
        wide = [v for v in r for _ in range(z)]
        line = bytes((wide[i] << 4) | wide[i + 1] for i in range(0, len(wide), 2))
        out += b"\x00" + line + (b"\x02" + bytes(len(line))) * (z - 1)   # the rows below are "same as above"
    return zlib.compress(bytes(out), 9)
chunk = lambda k, d: struct.pack(">I", len(d)) + k + d + struct.pack(">I", zlib.crc32(k + d))
def png(path, frames, w, h, z, plays=3, clear=None):   # frames: (rows, milliseconds)
    n = [0]; seq = lambda: (n.__setitem__(0, n[0] + 1), struct.pack(">I", n[0] - 1))[1]
    out = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w * z, h * z, 4, 3, 0, 0, 0))
    if len(frames) > 1: out += chunk(b"acTL", struct.pack(">II", len(frames), plays))
    out += chunk(b"PLTE", b"".join(bytes.fromhex(f[1:]) for f in PAL + (["#000000"] if clear else [])))
    if clear: out += chunk(b"tRNS", b"\xff" * len(PAL) + b"\x00")
    for i, (rows, ms) in enumerate(frames):
        if len(frames) > 1: out += chunk(b"fcTL", seq() + struct.pack(">IIIIHHBB", w * z, h * z, 0, 0, ms, 1000, 0, 0))
        out += chunk(b"IDAT", pack(rows, z)) if i == 0 else chunk(b"fdAT", seq() + pack(rows, z))
    open(path, "wb").write(out + chunk(b"IEND", b"")); print(os.path.relpath(path), len(out) // 1024 + 1, "KB", len(frames), "frames")
def film(steps):   # frames that look the same become one longer frame
    out = []
    for rows, ms in steps:
        if out and out[-1][0] == rows: out[-1] = (rows, out[-1][1] + ms)
        else: out.append((rows, ms))
    return out

os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")); os.makedirs("icons/line", exist_ok=True)
D = 70; run = [i * D / 1000 for i in range(41)]   # 0 – 2.8 s
twinkle = [i for i in range(14)]
png("icons/line/welcome.png", film([(scene(t), D) for t in run] + [(scene(4, i), 170) for i in twinkle]), W, H, S)
png("icons/line/linked.png", film([(scene(4), 700)] + [(scene(t), D) for t in reversed(run)] + [(scene(0, i), 170) for i in twinkle]), W, H, S)
ICONS = {"send": ["............", "..kkkkkkkk..", ".kyyyyyyyyk.", ".kykkkykkyk.", ".kyyyyyyyyk.", ".kykkykkkyk.", ".kyyyyyyyyk.", "..kkkkkkkk..", ".....kk.....", ".....kk.....", ".....kk.....", "............"],
         "find": ["............", "...kkkk.....", "..kwwwwk....", ".kwwwwwwk...", ".kwwwwwwk...", ".kwwwwwwk...", ".kwwwwwwk...", "..kwwwwk....", "...kkkkkk...", "........kkk.", ".........kk.", "............"],
         "keep": ["............", ".....kk.....", ".....kk.....", ".....kk.....", "...kkkkkk...", "....kkkk....", ".....kk.....", ".kk......kk.", ".kk......kk.", ".kkkkkkkkkk.", ".kkkkkkkkkk.", "............"]}
KEY = {"k": PAL.index("#3d5a9e"), "y": PAL.index("#f2c14e"), "w": PAL.index("#cfe3f5"), ".": len(PAL)}
for name, g in ICONS.items(): png(f"icons/line/{name}.png", [([[KEY[q] for q in r] for r in g], 0)], 12, 12, S, clear=True)
