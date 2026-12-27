// 16x16 hareketli karakter GIF'leri üretir (özgün çizimler).
const fs = require('fs');
const path = require('path');

// ---------- 16x16 piksel tuvali ----------
class Px {
  constructor() { this.d = new Array(256).fill(null); }
  set(x, y, c) { if (x >= 0 && y >= 0 && x < 16 && y < 16) this.d[y * 16 + x] = c; }
  rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c); }
}

// ---------- karakter çizimi ----------
const CHAR_DEFS = [
  { file: 'kadin_doktor', pal: { hair: '#5a3a28', skin: '#f0c4a0', shirt: '#eef2f3', pants: '#8a93a3' }, opts: { hairLong: true, stetho: true } },
  { file: 'erkek_doktor', pal: { hair: '#3c2f26', skin: '#e0b08c', shirt: '#eef2f3', pants: '#5a6474' }, opts: { stetho: true } },
  { file: 'hemsire', pal: { hair: '#6b4a2f', skin: '#f0c4a0', shirt: '#e3a6b8', pants: '#d8dde4' }, opts: { hairLong: true, cap2: true } },
  { file: 'guvenlik', pal: { hair: '#2f2a26', skin: '#d9a87e', shirt: '#2e3745', pants: '#242b36' }, opts: { cap: true } },
  { file: 'danisman', pal: { hair: '#4a3327', skin: '#e8b894', shirt: '#3fa79c', pants: '#3c4a63' }, opts: {} },
  { file: 'yonetici', pal: { hair: '#2e2622', skin: '#e0b08c', shirt: '#3b4a63', pants: '#242c3a' }, opts: { tie: true } },
  { file: 'cocuk', pal: { hair: '#6b4a2f', skin: '#f2c8a6', shirt: '#e7c46a', pants: '#6b8fc9' }, opts: { child: true } },
  { file: 'temizlik', pal: { hair: '#3a2c24', skin: '#d9a87e', shirt: '#6ba478', pants: '#3c4a63' }, opts: {} }
];

function drawChar(p, pal, frame, o = {}) {
  const child = !!o.child;
  const bob = frame % 2;
  const top = (child ? 5 : 2) + 0;
  const h = pal.hair;
  // saç ve kafa
  p.rect(5, top, 6, 2, h);
  p.rect(6, top + 2, 4, 4, pal.skin);
  p.set(6, top + 3, '#20262f'); p.set(9, top + 3, '#20262f');
  p.set(7, top + 5, '#d99a86');
  if (o.hairLong) { p.rect(4, top + 1, 1, 5, h); p.rect(11, top + 1, 1, 5, h); }
  if (o.cap) { p.rect(5, top - 1, 6, 2, '#1f2732'); p.rect(8, top + 1, 4, 1, '#1f2732'); }
  if (o.cap2) { p.rect(5, top - 1, 6, 1, '#f2f2ec'); p.set(8, top - 2, '#cf5b5b'); }
  // gövde
  const by = top + 6 + bob;
  const bodyH = child ? 3 : 4;
  p.rect(5, by, 6, bodyH, pal.shirt);
  const swing = frame === 1 ? 1 : frame === 3 ? -1 : 0;
  p.rect(4, by + swing, 1, bodyH, pal.shirt);
  p.rect(11, by - swing, 1, bodyH, pal.shirt);
  p.rect(5, by, 1, 1, pal.skin); p.rect(10, by, 1, 1, pal.skin);
  if (o.tie) p.rect(7, by + 1, 2, 3, '#b9503f');
  if (o.stetho) { p.set(6, by + 1, '#3b3b40'); p.set(9, by + 1, '#3b3b40'); p.set(6, by + 2, '#3b3b40'); p.set(9, by + 2, '#3b3b40'); p.set(7, by + 3, '#3b3b40'); p.set(8, by + 3, '#3b3b40'); }
  // bacaklar ve ayakkabılar
  const legY = by + bodyH, legH = child ? 2 : 3;
  p.rect(5 + swing, legY, 2, legH, pal.pants);
  p.rect(9 - swing, legY, 2, legH, pal.pants);
  p.rect(5 + swing, legY + legH, 2, 1, '#242a33');
  p.rect(9 - swing, legY + legH, 2, 1, '#242a33');
}

// ---------- GIF kodlayıcı ----------
function encodeGif(frames, delay = 15) {
  // palet: indeks 0 = saydam, diğerleri karelerden toplanır
  const colors = ['#000000'];
  const index = new Map([['#000000', 0]]);
  const indexed = frames.map(g => g.map(c => {
    if (!c) return 0;
    if (!index.has(c)) { index.set(c, colors.length); colors.push(c); }
    return index.get(c);
  }));
  let bits = 4; while (1 << bits < colors.length) bits++;
  const size = 1 << bits;
  const gct = Buffer.alloc(size * 3);
  colors.forEach((hex, i) => { if (hex && hex !== '#000000') { gct[i * 3] = parseInt(hex.slice(1, 3), 16); gct[i * 3 + 1] = parseInt(hex.slice(3, 5), 16); gct[i * 3 + 2] = parseInt(hex.slice(5, 7), 16); } });
  const out = [Buffer.from('GIF89a', 'ascii')];
  const lsd = Buffer.alloc(7); lsd[0] = 16; lsd[1] = 0; lsd[2] = 16; lsd[3] = 0; lsd[4] = 0xf0 | (bits - 1); out.push(lsd, gct);
  // döngü
  out.push(Buffer.from([0x21, 0xff, 0x0b, ...Buffer.from('NETSCAPE2.0'), 0x03, 0x01, 0x00, 0x00, 0x00]));
  for (const frame of indexed) {
    // grafik kontrol bloğu (saydamlık + 15/100 sn gecikme)
    out.push(Buffer.from([0x21, 0xf9, 0x04, 0x09, delay & 0xff, delay >> 8, 0x00, 0x00]));
    const desc = Buffer.from([0x2c, 0, 0, 0, 0, 16, 0, 16, 0, 0]);
    out.push(desc);
    const data = lzw(frame, Math.max(2, bits));
    out.push(Buffer.from([Math.max(2, bits)]));
    for (let i = 0; i < data.length; i += 255) {
      const part = data.slice(i, i + 255);
      out.push(Buffer.from([part.length]), Buffer.from(part));
    }
    out.push(Buffer.from([0]));
  }
  out.push(Buffer.from([0x3b]));
  return Buffer.concat(out);
}
function lzw(indices, minCodeSize) {
  const clear = 1 << minCodeSize, eoi = clear + 1;
  let dictSize = eoi + 1, codeSize = minCodeSize + 1;
  const dict = new Map(), out = [];
  let bitBuf = 0, bitCount = 0;
  const write = code => {
    bitBuf |= code << bitCount; bitCount += codeSize;
    while (bitCount >= 8) { out.push(bitBuf & 255); bitBuf >>= 8; bitCount -= 8; }
  };
  write(clear);
  let prefix = indices[0];
  for (let i = 1; i < indices.length; i++) {
    const k = indices[i], key = prefix + ',' + k;
    if (dict.has(key)) prefix = dict.get(key);
    else {
      write(prefix);
      if (dictSize < 4096) { dict.set(key, dictSize++); if (dictSize >= (1 << codeSize) && codeSize < 12) codeSize++; }
      else { write(clear); dict.clear(); dictSize = eoi + 1; codeSize = minCodeSize + 1; }
      prefix = k;
    }
  }
  write(prefix); write(eoi);
  if (bitCount > 0) out.push(bitBuf & 255);
  return out;
}

// ---------- yaz ----------
const outDir = path.resolve(__dirname, '../../HastaneSim/assets/pixel16/characters');
fs.mkdirSync(outDir, { recursive: true });
const manifest = [];
for (const def of CHAR_DEFS) {
  const frames = [];
  for (let f = 0; f < 4; f++) {
    const p = new Px();
    drawChar(p, def.pal, f, def.opts);
    frames.push(p.d);
  }
  fs.writeFileSync(path.join(outDir, def.file + '.gif'), encodeGif(frames));
  manifest.push(def.file);
}
fs.writeFileSync(path.join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 1), 'utf8');
console.log('yazıldı:', manifest.length, 'GIF ->', outDir);
console.log(manifest.join(', '));
