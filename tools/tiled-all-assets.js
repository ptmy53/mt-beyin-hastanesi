// "Yeni klasör" içindeki tüm PNG/GIF varlıklarını Tiled'da doğrudan açılacak
// harici tileset (.tsj) dosyalarına ve tek bir ana haritaya dönüştürür.
const fs = require('fs');
const path = require('path');

const SRC = 'C:/Users/steph/Downloads/Yeni klasör';
const OUT = 'C:/Users/steph/Documents/Varsayılan Proje/HastaneSim/tiled/assets';
const ROOT = 'C:/Users/steph/Documents/Varsayılan Proje/HastaneSim/tiled';
fs.mkdirSync(OUT, { recursive: true });

const walk = (dir, base = '') => {
  const result = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const rel = base ? base + '/' + e.name : e.name;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) result.push(...walk(full, rel));
    else if (/\.(png|gif)$/i.test(e.name)) result.push({ full, rel });
  }
  return result;
};
const pngSize = p => {
  const b = fs.readFileSync(p);
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
};

const GROUPS = [
  { key: '16_tiles', label: '01 · Zemin & Duvar 16x16', match: /^tiles\//, mode: 'collection', tile: 16 },
  { key: '16_objects', label: '02 · Nesneler 16x16', match: /^objects\//, mode: 'collection', tile: 16 },
  { key: 'hospital_arch', label: '02b · Hastane Mimari & Mobilya', match: /^ModernHospital2DPropsPack_v1\.0\/Tiles\//, mode: 'collection', tile: 16 },
  { key: '16_icons', label: '03 · İkonlar', match: /^assets\/icons\//, mode: 'collection', tile: 16 },
  { key: '16_extra', label: '04 · Ek 16 px sprite', match: /^Studio08-Office-Free-Sample\/Sprites\//, mode: 'collection', tile: 16 },
  { key: '16_anim', label: '05 · Animasyon kareleri', match: /frame-\d+\.png$/i, mode: 'collection', tile: 16 },
  { key: 'hospital_big', label: '08b · Hastane büyük tilesheet 288x256', match: /^ModernHospital2DPropsPack_v1\.0\/TileMap\/.*\.png$/i, mode: 'sheet', tile: 288, tileh: 256 },
  { key: 'office_sheets', label: '08 · Ofis atlas sayfaları 32x32', match: /^assets\/tileset\/.*_tileset\.png$|^(office_floors_tileset|office_walls_tileset|all_assets|tiles|Sheet)\.png$/i, mode: 'sheet', tile: 32 },
  { key: 'rubber_sheets', label: '09 · Modern Office 16x16 sayfalar', match: /\.(png)$/i && /^(building_inner|nature_outside|neotiles|retrowave|rural-tileset|shop-and-hospital|street-1-1|streets-tilee)/i, mode: 'sheet', tile: 16 },
  { key: 'pixel16', label: '10 · Yeni 16x16 varlıklar', sourceExtra: 'HastaneSim/assets/pixel16/*.png', mode: 'collection', tile: 16 },
  { key: 'pixel16_chars', label: '11 · Yeni 16x16 karakterler', sourceExtra: 'HastaneSim/assets/pixel16/characters/*_thumb.png', mode: 'collection', tile: 16 },
  { key: 'free_office', label: '12 · free-office-pixel-art', match: /^free-office-pixel-art\/(free-office-pixel-art\/)?[A-Za-z0-9_-]+\.png$/i, mode: 'collection', tile: 16 },
  { key: 'sample', label: '13 · Studio08 Sheet', match: /^Studio08-Office-Free-Sample\/(Sheet\.png|Rooms\/)/i, mode: 'collection', tile: 16 },
  { key: 'misc', label: '14 · Diğer görseller', match: /.*/, mode: 'collection', tile: 16 }
];

const all = walk(SRC).map(f => ({ ...f, rel: f.rel.replace(/\\/g, '/') }));
const used = new Set();
const groups = [];

for (const g of GROUPS) {
  const files = g.sourceExtra
    ? fs.readdirSync(path.dirname(path.resolve('C:/Users/steph/Documents/Varsayılan Proje', g.sourceExtra))).filter(n => /\.(png|gif)$/i.test(n)).map(n => ({ full: path.resolve('C:/Users/steph/Documents/Varsayılan Proje', path.dirname(g.sourceExtra), n), rel: g.key + '/' + n }))
    : all.filter(f => !used.has(f.rel) && (typeof g.match === 'function' ? g.match(f.rel) : g.match.test(f.rel)) && !(g.skipGiant && (() => { try { const [w, h] = pngSize(f.full); return w > 512 || h > 512; } catch { return true; } })()));
  if (!files.length) continue;
  files.forEach(f => used.add(f.rel));
  groups.push({ ...g, files });
}

let firstGid = 1;
const mapTilesets = [];
for (const g of groups) {
  const dir = path.join(OUT, g.key);
  fs.mkdirSync(dir, { recursive: true });
  const tiles = [], sheets = [];
  for (const f of g.files) {
    const name = f.rel.split('/').pop().replace(/[^a-zA-Z0-9_.-]/g, '_');
    const dest = path.join(dir, name);
    try { fs.copyFileSync(f.full, dest); } catch { continue; }
    const rel = 'assets/' + g.key + '/' + name;
    if (g.mode === 'sheet') {
      const [w, h] = pngSize(dest);
      if (w < g.tile || h < g.tile) continue;
      sheets.push({ rel, w, h, name });
    } else {
      const [iw, ih] = pngSize(dest);
      tiles.push({ id: tiles.length, image: rel, imagewidth: iw, imageheight: ih });
    }
  }
  if (g.mode === 'sheet') {
    for (const sh of sheets) {
      const base = sh.name.replace(/\.png$/i, '');
      const ts = {
        type: 'tileset', name: base, tilewidth: g.tile, tileheight: g.tileh || g.tile,
        image: sh.rel, imagewidth: sh.w, imageheight: sh.h,
        columns: Math.floor(sh.w / g.tile), tilecount: Math.floor(sh.w / g.tile) * Math.floor(sh.h / (g.tileh || g.tile)),
        margin: 0, spacing: 0
      };
      const file = `${g.key}_${base}.tsj`;
      fs.writeFileSync(path.join(ROOT, file), JSON.stringify(ts), 'utf8');
      mapTilesets.push({ firstgid: firstGid, source: file });
      firstGid += ts.tilecount;
    }
  } else if (tiles.length) {
    const ts = { type: 'tileset', name: g.label, tilewidth: g.tile, tileheight: g.tile, tilecount: tiles.length, columns: 0, tiles };
    const file = `${g.key}.tsj`;
    fs.writeFileSync(path.join(ROOT, file), JSON.stringify(ts), 'utf8');
    mapTilesets.push({ firstgid: firstGid, source: file });
    firstGid += tiles.length;
  }
}

const W = 84, H = 64;
const master = {
  compressionlevel: -1, height: H, width: W, infinite: false,
  orientation: 'orthogonal', renderorder: 'right-down', tiledversion: '1.11.0',
  tileheight: 16, tilewidth: 16, type: 'map', version: '1.10',
  nextlayerid: 2, nextobjectid: 1,
  tilesets: mapTilesets,
  layers: [{ id: 1, name: 'Çalışma Katmanı', type: 'tilelayer', width: W, height: H, x: 0, y: 0, opacity: 1, visible: true, data: new Array(W * H).fill(0) }],
  properties: [{ name: 'not', type: 'string', value: 'Tüm varlıklar Tilesets panelinde hazır. Sağ alttaki + yerine bu dosyayı aç.' }]
};
fs.writeFileSync(path.join(ROOT, 'tum-assets.tmj'), JSON.stringify(master), 'utf8');
console.log('tilesets:', mapTilesets.length, '| toplam gid:', firstGid - 1, '| dosya:', path.join(ROOT, 'tum-assets.tmj'));
console.log(mapTilesets.map(t => t.source).join('\n'));
