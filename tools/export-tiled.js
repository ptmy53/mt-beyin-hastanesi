// Orijinal hastane planını Tiled (.tmj) haritasına çevirir (yatay, 16x16 ızgara).
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const ROOT = path.resolve(__dirname, '..');
const SRC = 'C:/Users/steph/Downloads/Yeni klasör';
const OUT = path.join(ROOT, 'tiled');
const IMG = path.join(OUT, 'img');
fs.mkdirSync(IMG, { recursive: true });

// --- copy image files ---
const copy = (src, name) => { fs.copyFileSync(src, path.join(IMG, name)); return 'img/' + name; };
const floorNames = ['floor_tile', 'floor_wood', 'floor_carpet'];
const wallNames = ['wall_cap_center', 'wall_cap_left', 'wall_cap_right', 'wall_cap_top', 'wall_lower'];
const objectNames = ['bookshelf', 'box_stack', 'chair_office_down', 'chair_office_up', 'clock', 'coffee_table', 'desk', 'desk_monitor', 'door_wood', 'filing_cabinet', 'laptop_open', 'mug', 'plant_big', 'plant_small', 'printer', 'sofa', 'trash_bin', 'water_dispenser', 'whiteboard', 'window'];
const charNames = ['kadin_doktor', 'erkek_doktor', 'hemsire', 'guvenlik', 'danisman', 'yonetici', 'cocuk', 'temizlik'];
for (const n of floorNames) copy(path.join(SRC, 'tiles', n + '.png'), n + '.png');
for (const n of wallNames) copy(path.join(SRC, 'tiles', n + '.png'), n + '.png');
for (const n of objectNames) copy(path.join(SRC, 'objects', n + '.png'), n + '.png');
for (const n of charNames) copy(path.join(ROOT, 'assets/pixel16/characters', n + '_thumb.png'), n + '.png');

// extra ground tiles (grass, asphalt, concrete) so every floor code has a tile
function solidPng(r, g, b) {
  const w = 16, h = 16, raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 3 + 1)] = 0; for (let x = 0; x < w; x++) { const o = y * (w * 3 + 1) + 1 + x * 3; raw[o] = r + ((x + y) % 4 ? 0 : 6); raw[o+1] = g + ((x + y) % 4 ? 0 : 6); raw[o+2] = b; } }
  const crcT = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcT[n] = c >>> 0; }
  const crc = buf => { let c = 0xffffffff; for (const q of buf) c = crcT[(c ^ q) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const b = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(b)); return Buffer.concat([l, b, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(16, 0); ihdr.writeUInt32BE(16, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
for (const [n, c] of [['ground_grass', [111,144,116]], ['ground_asphalt', [66,76,84]], ['ground_concrete', [185,192,189]]]) {
  fs.writeFileSync(path.join(IMG, n + '.png'), solidPng(...c));
}
const floorAll = [...floorNames, 'ground_grass', 'ground_asphalt', 'ground_concrete'];

const pngSize = rel => {
  const b = fs.readFileSync(path.join(OUT, rel));
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
};

// --- read the exact room list and staff from editor.js ---
const editor = fs.readFileSync(path.join(ROOT, 'editor.js'), 'utf8');
const R = eval(editor.match(/const R = (\[[\s\S]*?\n    \]);/)[1]);
const staffBlock = editor.match(/state\.staff = (\[[\s\S]*?\n    \]);/)[1];
const staff = eval(staffBlock);

// --- original portrait map (32x42 tiles of 32px = 64x84 tiles of 16px) ---
const CW = 64, CH = 84;
const f = new Uint8Array(CW * CH), w = new Uint8Array(CW * CH), d = new Uint8Array(CW * CH);
const at = (x, y) => y * CW + x;
const setE = (x, y, bit, on, door) => {
  if (x < 0 || y < 0 || x >= CW || y >= CH) return;
  const i = at(x, y);
  if (door) { if (on) { d[i] |= bit; w[i] &= ~bit; } else d[i] &= ~bit; }
  else { if (on) { w[i] |= bit; d[i] &= ~bit; } else w[i] &= ~bit; }
};
const N = 1, E = 2, S = 4, Wb = 8;
for (let y = 4; y < 64; y++) for (let x = 8; x < 56; x++) f[at(x, y)] = 1;
for (let y = 80; y < CH; y++) for (let x = 0; x < CW; x++) f[at(x, y)] = 5;
for (let y = 66; y < 80; y++) for (let x = 6; x < 58; x++) f[at(x, y)] = 6;
for (const [name, rx, ry, rw, rh] of R) {
  const x = rx * 2, y = ry * 2, cw = rw * 2, ch = rh * 2;
  for (let ty = y; ty < y + ch; ty++) for (let tx = x; tx < x + cw; tx++) f[at(tx, ty)] = 1;
  for (let tx = x; tx < x + cw; tx++) { setE(tx, y, N, true); setE(tx, y + ch - 1, S, true); }
  for (let ty = y; ty < y + ch; ty++) { setE(x, ty, Wb, true); setE(x + cw - 1, ty, E, true); }
  const mid = y + Math.floor(ch / 2);
  if (x < 24) setE(x + cw - 1, mid, E, true, true); else if (x >= 30) setE(x, mid, Wb, true, true);
}
setE(26, 64, S, true, true); setE(28, 64, S, true, true);

// --- rotate 90° clockwise -> landscape 84x64 ---
const MW = CH, MH = CW;
const rotBit = b => ((b << 1) & 15) | (b >> 3);
const rf = new Uint8Array(MW * MH), rw = new Uint8Array(MW * MH), rd = new Uint8Array(MW * MH);
for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) {
  const nx = CH - 1 - y, ny = x, i = at(x, y), j = ny * MW + nx;
  rf[j] = f[i]; rw[j] = rotBit(w[i]); rd[j] = rotBit(d[i]);
}
const rotRect = (x, y, cw, ch) => ({ x: CH - (y + ch), y: x, w: ch, h: cw });

// --- tilesets (collection of images) ---
let firstGid = 1;
function collection(name, rels, tileW = 16, tileH = 16, extra = {}) {
  const tiles = rels.map((rel, id) => {
    const [iw, ih] = pngSize(rel);
    return { id, image: rel, imagewidth: iw, imageheight: ih };
  });
  const set = { firstgid: firstGid, name, tilewidth: tileW, tileheight: tileH, tilecount: tiles.length, columns: 0, tiles, ...extra };
  firstGid += tiles.length;
  return set;
}
const tilesets = [
  collection('zeminler', floorAll.map(n => 'img/' + n + '.png')),
  collection('duvarlar', wallNames.map(n => 'img/' + n + '.png')),
  collection('objeler', objectNames.map(n => 'img/' + n + '.png')),
  collection('karakterler', charNames.map(n => 'img/' + n + '.png'))
];
const gidOf = (set, id) => set.firstgid + id;

const floorLayer = new Array(MW * MH).fill(0);
const wallLayer = new Array(MW * MH).fill(0);
const doorLayer = new Array(MW * MH).fill(0);
for (let i = 0; i < MW * MH; i++) {
  const code = rf[i];
  if (code === 1 || code === 3) floorLayer[i] = gidOf(tilesets[0], 0);
  else if (code === 2) floorLayer[i] = gidOf(tilesets[0], 1);
  else if (code === 4) floorLayer[i] = gidOf(tilesets[0], 3);
  else if (code === 5) floorLayer[i] = gidOf(tilesets[0], 4);
  else if (code === 6) floorLayer[i] = gidOf(tilesets[0], 5);
  if (rw[i]) wallLayer[i] = gidOf(tilesets[1], 4); // wall_lower
  if (rd[i]) doorLayer[i] = gidOf(tilesets[2], objectNames.indexOf('door_wood'));
}
const tileLayer = (name, data) => ({ id: 0, name, type: 'tilelayer', width: MW, height: MH, x: 0, y: 0, opacity: 1, visible: true, data });

// object placements (original 32px tile coords, then scaled x2 and rotated)
const placements = [
  ['window', 4, 2.2], ['window', 15.5, 2.2], ['window', 4, 9.4], ['window', 15.5, 19.4],
  ['door_wood', 12.6, 31.6], ['whiteboard', 19.2, 9.4],
  ['sofa', 17, 7.6], ['coffee_table', 19, 7.8], ['water_dispenser', 12.2, 12.4],
  ['plant_big', 5, 21.4], ['plant_small', 10.4, 24.4], ['trash_bin', 7.2, 5.2],
  ['bookshelf', 4.2, 18.4], ['clock', 9.8, 9.2], ['mug', 5.4, 3.2],
  ['laptop_open', 9.4, 24.2], ['chair_office_down', 6, 18.8],
  ['desk_monitor', 5, 9.5], ['desk_monitor', 17, 15.5], ['desk', 16.5, 24.5],
  ['filing_cabinet', 9.6, 9.9], ['printer', 8.3, 25.7], ['plant_big', 15.1, 17.6]
];
const objLayer = { id: 0, name: 'Objeler', type: 'objectgroup', draworder: 'topdown', opacity: 1, visible: true, objects: [] };
for (const [name, tx, ty] of placements) {
  const id = objectNames.indexOf(name);
  const [iw, ih] = pngSize('img/' + name + '.png');
  // original 16px-grid position
  const ox = tx * 2, oy = ty * 2;
  // rotate point clockwise: nx = CH-1-oy, ny = ox
const SOUND_OF = { desk: 'klavye_tiklama', desk_monitor: 'klavye_tiklama', laptop_open: 'laptop_keyboard_typing_sequence', printer: 'yazici_calisiyor', door_wood: 'kapi_zili', coffee_table: 'kahve_makinesi', water_dispenser: 'kahve_makinesi', chair_office_down: 'sandalye_gicirtisi', chair_office_up: 'sandalye_gicirtisi', filing_cabinet: 'kagit_hisirtisi', bookshelf: 'pages_of_paper_moving', clock: 'duvar_saati', phone: 'telefon_zili' };
  objLayer.objects.push({ id: objLayer.objects.length + 1, name, gid: gidOf(tilesets[2], id), x: (CH - 1 - oy) * 16, y: ox * 16, width: ih, height: iw, rotation: 90, visible: true,
    properties: SOUND_OF[name] ? [{ name: 'sound', type: 'file', value: '../../assets/office/audio/' + SOUND_OF[name] + '.wav' }] : [] });
}
const charLayer = { id: 0, name: 'Karakterler', type: 'objectgroup', draworder: 'topdown', opacity: 1, visible: true, objects: [] };
for (const c of staff) {
  const num = parseInt(String(c.room || '').replace(/\D/g, ''), 10);
  const r = num > 0 ? R[num - 1] : null;
  if (!r) continue;
  const [, rx, ry, rw, rh] = r;
  const ox = (rx + rw / 2) * 2, oy = (ry + rh / 2) * 2;
  const sprite = c.sprite || (c.gender === 'm' ? 'erkek_doktor' : 'kadin_doktor');
  charLayer.objects.push({ id: charLayer.objects.length + 1, name: c.name, type: c.role, gid: gidOf(tilesets[3], charNames.indexOf(sprite)), x: (CH - 1 - oy) * 16, y: ox * 16, width: 16, height: 16, rotation: 90, visible: true, properties: [{ name: 'color', type: 'color', value: c.color }] });
}
const roomLayer = { id: 0, name: 'Odalar', type: 'objectgroup', draworder: 'index', opacity: 1, visible: true, objects: [] };
for (const [name, rx, ry, rw, rh] of R) {
  const r = rotRect(rx * 2, ry * 2, rw * 2, rh * 2);
  roomLayer.objects.push({ id: roomLayer.objects.length + 1, name, type: 'room', x: r.x * 16, y: r.y * 16, width: r.w * 16, height: r.h * 16, rotation: 0, visible: true, properties: [] });
}

const map = {
  compressionlevel: -1, height: MH, width: MW, infinite: false,
  orientation: 'orthogonal', renderorder: 'right-down', tiledversion: '1.11.0',
  tileheight: 16, tilewidth: 16, type: 'map', version: '1.10', nextlayerid: 6, nextobjectid: 100,
  tilesets,
  layers: [tileLayer('Zemin', floorLayer), tileLayer('Duvarlar', wallLayer), tileLayer('Kapılar', doorLayer), objLayer, charLayer, roomLayer]
};
fs.writeFileSync(path.join(OUT, 'hastane.tmj'), JSON.stringify(map), 'utf8');
console.log('Tiled haritası yazıldı:', path.join(OUT, 'hastane.tmj'), MW + 'x' + MH, '| katmanlar:', map.layers.map(l => l.name).join(', '));
