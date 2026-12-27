"""16x16 hareketli karakter GIF'leri (Pillow ile, özgün piksel çizimleri)."""
from pathlib import Path
from PIL import Image

OUT = Path(__file__).resolve().parents[1] / "assets" / "pixel16" / "characters"
OUT.mkdir(parents=True, exist_ok=True)

DEFS = [
    ("kadin_doktor", "#5a3a28", "#f0c4a0", "#eef2f3", "#8a93a3", dict(hairLong=True, stetho=True)),
    ("erkek_doktor", "#3c2f26", "#e0b08c", "#eef2f3", "#5a6474", dict(stetho=True)),
    ("hemsire", "#6b4a2f", "#f0c4a0", "#e3a6b8", "#d8dde4", dict(hairLong=True, cap2=True)),
    ("guvenlik", "#2f2a26", "#d9a87e", "#2e3745", "#242b36", dict(cap=True)),
    ("danisman", "#4a3327", "#e8b894", "#3fa79c", "#3c4a63", dict()),
    ("yonetici", "#2e2622", "#e0b08c", "#3b4a63", "#242c3a", dict(tie=True)),
    ("cocuk", "#6b4a2f", "#f2c8a6", "#e7c46a", "#6b8fc9", dict(child=True)),
    ("temizlik", "#3a2c24", "#d9a87e", "#6ba478", "#3c4a63", dict()),
]


def frame(file, hair, skin, shirt, pants, f, o):
    im = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
    px = im.load()
    def s(x, y, c):
        if 0 <= x < 16 and 0 <= y < 16:
            px[x, y] = Image.new("RGB", (1, 1), c).getpixel((0, 0)) + (255,)
    def r(x, y, w, h, c):
        for j in range(h):
            for i in range(w):
                s(x + i, y + j, c)
    child = o.get("child", False)
    top = 5 if child else 2
    bob = f % 2
    swing = 1 if f == 1 else -1 if f == 3 else 0
    r(5, top, 6, 2, hair)
    r(6, top + 2, 4, 4, skin)
    s(6, top + 3, "#20262f"); s(9, top + 3, "#20262f")
    s(7, top + 5, "#d99a86")
    if o.get("hairLong"):
        r(4, top + 1, 1, 5, hair); r(11, top + 1, 1, 5, hair)
    if o.get("cap"):
        r(5, top - 1, 6, 2, "#1f2732"); r(8, top + 1, 4, 1, "#1f2732")
    if o.get("cap2"):
        r(5, top - 1, 6, 1, "#f2f2ec"); s(8, top - 2, "#cf5b5b")
    by = top + 6 + bob
    body_h = 3 if child else 4
    r(5, by, 6, body_h, shirt)
    r(4, by + swing, 1, body_h, shirt)
    r(11, by - swing, 1, body_h, shirt)
    s(5, by, skin); s(10, by, skin)
    if o.get("tie"): r(7, by + 1, 2, 3, "#b9503f")
    if o.get("stetho"):
        for x, y in [(6, by+1), (9, by+1), (6, by+2), (9, by+2), (7, by+3), (8, by+3)]: s(x, y, "#3b3b40")
    ly = by + body_h
    lh = 2 if child else 3
    r(5 + swing, ly, 2, lh, pants)
    r(9 - swing, ly, 2, lh, pants)
    r(5 + swing, ly + lh, 2, 1, "#242a33")
    r(9 - swing, ly + lh, 2, 1, "#242a33")
    return im


for name, hair, skin, shirt, pants, o in DEFS:
    frames = [frame(name, hair, skin, shirt, pants, f, o) for f in range(4)]
    frames[0].save(
        OUT / (name + ".gif"),
        save_all=True, append_images=frames[1:], duration=150, loop=0,
        transparency=0, disposal=2, optimize=False,
    )
    frames[0].save(OUT / (name + "_thumb.png"))
    print("yazıldı:", name + ".gif")
(OUT / "manifest.json").write_text(
    "[\n" + ",\n".join('  "' + d[0] + '"' for d in DEFS) + "\n]\n", "utf-8"
)
