// 16x16 pixel-art ikon üretici (özgün çizimler) - PNG dosyaları yazar.
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

// ---- minimal PNG encoder ----
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = buf => { let c = 0xffffffff; for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}
function png16(grid, palette) {
  const w = 16, h = 16, rgba = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const ch = grid[y][x], col = palette[ch];
    const o = (y * w + x) * 4;
    if (!col) continue;
    rgba[o] = col[0]; rgba[o + 1] = col[1]; rgba[o + 2] = col[2]; rgba[o + 3] = col[3] ?? 255;
  }
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4); }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

// ---- shared palette (hex -> rgba) ----
const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16), 255];
const PAL = { k: hex('#20262f'), w: hex('#f5f4ee'), l: hex('#d8dbdd'), g: hex('#9aa1a6'), G: hex('#5d646b'), b: hex('#9a7550'), B: hex('#6b4f33'), s: hex('#e9bb95'), S: hex('#c28d68'), t: hex('#42a39a'), T: hex('#2a6f6b'), r: hex('#cf5b5b'), R: hex('#8d3c3c'), y: hex('#ecd27a'), o: hex('#da9152'), e: hex('#6ba478'), E: hex('#427a4f'), u: hex('#7897cf'), U: hex('#4b6696'), p: hex('#e3a6b8'), c: hex('#a6dcd6'), d: hex('#b9c7c0') };

// ---- original 16x16 art ----
const ART = {};
const def = (name, rows) => { if (rows.length !== 16 || rows.some(r => r.length !== 16)) throw new Error('16x16 değil: ' + name); ART[name] = rows; };

def('masa', [
  '................',
  '................',
  '................',
  '................',
  '.kkkkkkkkkkkkkk.',
  '.kbbbbbbbbbbbbk.',
  '.kbBBBBBBBBBBbk.',
  '.kbBwwwwwwwwBbk.',
  '.kbBwGGGGGGwBbk.',
  '.kbBwGllllGwBbk.',
  '.kbBwwwwwwwwBbk.',
  '.kbbbbbbbbbbbbk.',
  '.kbBk......kBbk.',
  '.kBBk......kBBk.',
  '.kkkk......kkkk.',
  '................'
]);
def('sandalye', [
  '................',
  '................',
  '....kkkkkkkk....',
  '....kGGGGGGk....',
  '....kGllllGk....',
  '....kGllllGk....',
  '....kGGGGGGk....',
  '....kkkkkkkk....',
  '....kGllllGk....',
  '....kGllllGk....',
  '....kGllllGk....',
  '....kGGGGGGk....',
  '.....kGkkGk.....',
  '.....kGkkGk.....',
  '....kkk..kkk....',
  '................'
]);
def('bilgisayar', [
  '................',
  '................',
  '..kkkkkkkkkkkk..',
  '..kGGGGGGGGGGk..',
  '..kGccccccccGk..',
  '..kGcuuuuuuGck..',
  '..kGcuuwwuuGck..',
  '..kGcuwkwkuGck..',
  '..kGcuuwwuuGck..',
  '..kGcuuuuuuGck..',
  '..kGccccccccGk..',
  '..kGGGGGGGGGGk..',
  '..kkkkkkkkkkkk..',
  '......kGGk......',
  '....kkkkkkkk....',
  '................'
]);
def('yazıcı', [
  '................',
  '................',
  '................',
  '...kkkkkkkkkk...',
  '...kwwwwwwwwk...',
  '...kwGGGGGGwk...',
  '...kwwwwwwwwk...',
  '.kkkkkkkkkkkkkk.',
  '.kGGGGGGGGGGGGk.',
  '.kGllllllllllGk.',
  '.kGlkkkkkkkkLGk.',
  '.kGlkwwwwwwkLGk.',
  '.kGlkwGGGGwkLGk.',
  '.kGlkwwwwwwkLGk.',
  '.kkkkkkkkkkkkkk.',
  '................'
]);
def('dolap', [
  '................',
  '..kkkkkkkkkkkk..',
  '..kGGGGGGGGGGk..',
  '..kGllllllllGk..',
  '..kGlGGGGGGlGk..',
  '..kGlGkkkkGlGk..',
  '..kGlGkllkGlGk..',
  '..kGlGkllkGlGk..',
  '..kGlGkkkkGlGk..',
  '..kGlGGGGGGlGk..',
  '..kGllllllllGk..',
  '..kGlGGGGGGlGk..',
  '..kGlGkkkkGlGk..',
  '..kGlGkllkGlGk..',
  '..kGllllllllGk..',
  '..kkkkkkkkkkkk..'
]);
def('saksı', [
  '................',
  '................',
  '......k..k......',
  '.....kek kek....',
  '....kekkkekk....',
  '...kekkkkkek....',
  '..kekkkkkkkek...',
  '..kekkkkkkkek...',
  '...kkkkkkkkk....',
  '....kkkkkkk.....',
  '.....kkkkk......',
  '.....koook......',
  '.....koook......',
  '......kok.......',
  '......kkk.......',
  '................'
]);
def('su_sebili', [
  '................',
  '....kkkkkkkk....',
  '....kwwwwwwk....',
  '....kwccccwk....',
  '....kwccccwk....',
  '....kwwwwwwk....',
  '....kkkkkkkk....',
  '....kllllllk....',
  '....klkkkklk....',
  '....klkwwwklk...',
  '....klkwwwklk...',
  '....klkkkklk....',
  '....kllllllk....',
  '....kllkkllk....',
  '....kkkkkkkk....',
  '................'
]);
def('hasta_yatağı', [
  '................',
  '................',
  '................',
  '..kkkkkkkkkkkk..',
  '..kllllllllllk..',
  '..kwkkkkkkkkwk..',
  '..kwkwwwwwwkwk..',
  '..kwkwwwwwwkwk..',
  '..kllllllllllk..',
  '..kllllllllllk..',
  '..kGGGGGGGGGGk..',
  '..kkkkkkkkkkkk..',
  '...kGk....kGk...',
  '...kkk....kkk...',
  '................',
  '................'
]);
def('serum', [
  '................',
  '.......kk.......',
  '......kwwk......',
  '......kcck......',
  '......kcck......',
  '......kcck......',
  '.....kkkkkk.....',
  '.....kccckk.....',
  '.....kccckk.....',
  '.....kccckk.....',
  '.....kkkkkk.....',
  '.......kG.......',
  '.......kG.......',
  '......kkGk......',
  '.....kkkkkk.....',
  '................'
]);
def('tekerlekli_sandalye', [
  '................',
  '................',
  '......kkkk......',
  '.....kGGGGk.....',
  '.....kGllGk.....',
  '.....kGllGk.....',
  '.....kGGGGk.....',
  '....kkGGGGkk....',
  '...kGkkkkkkGk...',
  '...kGk....kGk...',
  '...kGk....kGk...',
  '..kkkkkkkkkkkk..',
  '..kGk......kGk..',
  '..kkk......kkk..',
  '................',
  '................'
]);
def('stetoskop', [
  '................',
  '................',
  '.....kk.........',
  '....kGk.....kk..',
  '....kGk....kGGk.',
  '....kGk....kGGk.',
  '....kGk....kGGk.',
  '....kGk.....kk..',
  '....kGk.........',
  '...kGkGk........',
  '..kGk.kGk.......',
  '..kGk.kGk.......',
  '...kGkGk........',
  '....kGk.........',
  '.....k..........',
  '................'
]);
def('ilaç', [
  '................',
  '................',
  '................',
  '......kkkk......',
  '.....klllk......',
  '.....kwwwk......',
  '...kkkkkkkkk....',
  '...kwwwwwwwk....',
  '...kwrrrrrwk....',
  '...kwrrrrrwk....',
  '...kwrrrrrwk....',
  '...kwrrrrrwk....',
  '...kwwwwwwwk....',
  '...kkkkkkkkk....',
  '................',
  '................'
]);
def('röntgen', [
  '................',
  '................',
  '..kkkkkkkkkkkk..',
  '..kGGGGGGGGGGk..',
  '..kGllllllllGk..',
  '..kGlkkkkkkllk..',
  '..kGlkllllkllk..',
  '..kGlkllllkllk..',
  '..kGlkkkkkkllk..',
  '..kGllllllllGk..',
  '..kGGGGGGGGGGk..',
  '..kkkkkkkkkkkk..',
  '................',
  '................',
  '................',
  '................'
]);
def('monitör', [
  '................',
  '................',
  '..kkkkkkkkkkkk..',
  '..kGGGGGGGGGGk..',
  '..kGkkkkkkkkGk..',
  '..kGkeeeeekkGk..',
  '..kGkeekeekkGk..',
  '..kGkkkkkkkkGk..',
  '..kGkyykkyykGk..',
  '..kGkkkkkkkkGk..',
  '..kGGGGGGGGGGk..',
  '..kkkkkkkkkkkk..',
  '......kGGk......',
  '....kkkkkkkk....',
  '................',
  '................'
]);
def('ameliyat_lambası', [
  '................',
  '................',
  '......kkkk......',
  '....kkkwwkkk....',
  '...kwwwwwwwwk...',
  '..kwwyyyyyywwk..',
  '..kwywwwwwwywk..',
  '..kwyyyyyyyywk..',
  '..kwwyyyyyywwk..',
  '...kwwwwwwwwk...',
  '....kkkwwkkk....',
  '......kGGk......',
  '.......kk.......',
  '................',
  '................',
  '................'
]);
def('çöp_kutusu', [
  '................',
  '................',
  '................',
  '.....kkkkkk.....',
  '.....kGGGGk.....',
  '...kkkkkkkkkk...',
  '...kGllllllGk...',
  '....kGllllGk....',
  '....kGllllGk....',
  '....kGllllGk....',
  '....kGllllGk....',
  '....kGllllGk....',
  '....kGGGGGGk....',
  '.....kkkkkk.....',
  '................',
  '................'
]);
def('telefon', [
  '................',
  '................',
  '................',
  '..kkkkkkkkkkkk..',
  '..kGGGGGGGGGGk..',
  '..kGllllllllGk..',
  '..kGlwwwwwwlGk..',
  '..kGlwkkkkwlGk..',
  '..kGlwkllkwlGk..',
  '..kGlwkllkwlGk..',
  '..kGlwkkkkwlGk..',
  '..kGlwwwwwwlGk..',
  '..kGllllllllGk..',
  '..kGGGGGGGGGGk..',
  '..kkkkkkkkkkkk..',
  '................'
]);
def('koltuk', [
  '................',
  '................',
  '................',
  '..kkkkkkkkkkkk..',
  '..kGggggggggk...',
  '..kGggggggggk...',
  '..kGkkkkkkkkk...',
  '..kGglllggggk...',
  '..kGglllggggk...',
  '..kGglllggggk...',
  '..kGkkkkkkkkk...',
  '..kkk......kkk..',
  '................',
  '................',
  '................',
  '................'
]);
def('kitaplık', [
  '................',
  '..kkkkkkkkkkkk..',
  '..kGGGGGGGGGGk..',
  '..kGrrrbbbyyyGk.',
  '..kGrrrbbbyyyGk.',
  '..kGrrrbbbyyyGk.',
  '..kGGGGGGGGGGk..',
  '..kGeeettuuwwGk.',
  '..kGeeettuuwwGk.',
  '..kGeeettuuwwGk.',
  '..kGGGGGGGGGGk..',
  '..kGbbbyyyeeeGk.',
  '..kGbbbyyyeeeGk.',
  '..kGbbbyyyeeeGk.',
  '..kGGGGGGGGGGk..',
  '..kkkkkkkkkkkk..'
]);
def('kapı', [
  '................',
  '..kkkkkkkkkkkk..',
  '..kGGGGGGGGGGk..',
  '..kGbbbbbbbbGk..',
  '..kGbbbbbbbbGk..',
  '..kGbbkbbbbbbk..',
  '..kGbbkbbbbbbk..',
  '..kGbbkbbbbbbk..',
  '..kGbbbbbbbbGk..',
  '..kGbbbbbbbbGk..',
  '..kGbbbbbbbbGk..',
  '..kGbbbbbbbbGk..',
  '..kGbbbbbbbbGk..',
  '..kGGGGGGGGGGk..',
  '..kkkkkkkkkkkk..',
  '................'
]);
def('asansör', [
  '................',
  '..kkkkkkkkkkkk..',
  '..kGGGGGGGGGGk..',
  '..kGllllllllGk..',
  '..kGlGGGGGGlGk..',
  '..kGlGkkkkGlGk..',
  '..kGlGkllkGlGk..',
  '..kGlGkllkGlGk..',
  '..kGlGkkkkGlGk..',
  '..kGlGGGGGGlGk..',
  '..kGllllllllGk..',
  '..kGGGGGGGGGGk..',
  '..kkkkkkkkkkkk..',
  '................',
  '................',
  '................'
]);
def('merdiven', [
  '................',
  '................',
  '..kkkkkkkkkkkk..',
  '..klllllllllGk..',
  '..kkkkkkkkkkGk..',
  '..klllllllGGGk..',
  '..kkkkkkkkkGGk..',
  '..kllllllGGGGk..',
  '..kkkkkkkGGGGk..',
  '..kllllGGGGGGk..',
  '..kkkkkGGGGGGk..',
  '..klllGGGGGGGk..',
  '..kkkkkkkkkkkk..',
  '................',
  '................',
  '................'
]);

// ---- write ----
const outDir = path.resolve(__dirname, '../../HastaneSim/assets/pixel16');
fs.mkdirSync(outDir, { recursive: true });
const manifest = [];
for (const [name, grid] of Object.entries(ART)) {
  fs.writeFileSync(path.join(outDir, name + '.png'), png16(grid, PAL));
  manifest.push(name);
}
fs.writeFileSync(path.join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 1), 'utf8');
console.log('yazıldı:', manifest.length, 'adet 16x16 PNG ->', outDir);
console.log(manifest.join(', '));
