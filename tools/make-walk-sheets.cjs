const { spawnSync } = require('child_process');
const fs = require('fs');
const zlib = require('zlib');

const ff = 'C:/Program Files/Topaz Labs LLC/Topaz Video AI/ffmpeg.exe';
const DIR = 'C:/Users/steph/Documents/Varsayılan Proje/HastaneSim/assets/characters/';
const CW = 160, CH = 360;               // GIF cell (4 columns per 640x360 frame)
const GX = 640, GY = 360;
const OC = 32;                          // output cell size
const OCOLS = 30, OROWS = 4;            // 30 anim frames x 4 directions
const OW = OCOLS * OC, OH = OROWS * OC;

function readGif(name) {
  const r = spawnSync(ff, ['-v','error','-i', DIR + name + '.gif', '-f','rawvideo','-pix_fmt','rgb24','-'], { maxBuffer: 600 * 1024 * 1024 });
  if (r.status !== 0) throw new Error('ffmpeg failed for ' + name + ': ' + r.stderr);
  return { raw: r.stdout };
}

function keepLargest(mask, w, h) {
  const seen = new Uint8Array(w * h);
  let best = null, bestSize = 0;
  const stack = [];
  for (let i = 0; i < w * h; i++) {
    if (!mask[i] || seen[i]) continue;
    stack.length = 0; stack.push(i); seen[i] = 1;
    const comp = [];
    while (stack.length) {
      const p = stack.pop(); comp.push(p);
      const x = p % w, y = (p / w) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const q = ny * w + nx;
        if (mask[q] && !seen[q]) { seen[q] = 1; stack.push(q); }
      }
    }
    if (comp.length > bestSize) { bestSize = comp.length; best = comp; }
  }
  mask.fill(0);
  if (best) for (const p of best) mask[p] = 1;
}

function buildSheet(name, opts) {
  const { raw } = readGif(name);
  const F = Math.round(raw.length / (GX * GY * 3));
  // background colour from top-left corner of frame 0
  let bg = [0, 0, 0], n = 0;
  for (let y = 0; y < 20; y++) for (let x = 0; x < 20; x++) { const i = (y * GX + x) * 3; bg[0] += raw[i]; bg[1] += raw[i+1]; bg[2] += raw[i+2]; n++; }
  bg = bg.map(v => Math.round(v / n));
  const TH = opts.thresh || 16;

  // masks[col][frame]
  const masks = [];
  for (let c = 0; c < 4; c++) {
    const arr = [];
    for (let f = 0; f < F; f++) {
      const off = f * GX * GY * 3;
      const m = new Uint8Array(CW * CH);
      for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) {
        const i = off + (y * GX + c * CW + x) * 3;
        const d = Math.max(Math.abs(raw[i] - bg[0]), Math.abs(raw[i+1] - bg[1]), Math.abs(raw[i+2] - bg[2]));
        if (d > TH) m[y * CW + x] = 1;
      }
      keepLargest(m, CW, CH);
      arr.push(m);
    }
    masks.push(arr);
  }

  // bbox union per column
  const bbox = masks.map(col => {
    let minX = CW, maxX = -1, minY = CH, maxY = -1;
    for (const m of col) for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) if (m[y * CW + x]) {
      if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y;
    }
    return { minX, maxX, minY, maxY };
  });

  // direction sources: rows = down, left, right, up
  // col0=front, col1 & col2 = sides, col3=back
  const rowsSpec = opts.rows; // [{col, mirror}]
  // compute scale from max char height across used columns
  let maxH = 0, maxW = 0;
  for (const r of rowsSpec) { const b = bbox[r.col]; if (b.maxY >= 0) { maxH = Math.max(maxH, b.maxY - b.minY + 1); maxW = Math.max(maxW, b.maxX - b.minX + 1); } }
  let scale = 27 / maxH;                      // character height 27px inside 32px cell
  const fitW = 30 / maxW;
  if (scale > fitW) scale = fitW;

  const sheet = new Uint8Array(OW * OH * 4); // RGBA
  const K = 6;

  rowsSpec.forEach((spec, row) => {
    const c = spec.col, mirror = !!spec.mirror;
    const b = bbox[c];
    const cxSrc = mirror ? (CW - 1 - (b.minX + b.maxX) / 2) : (b.minX + b.maxX) / 2; // in (possibly mirrored) cell coords
    const baseY = b.maxY + 1; // exclusive bottom edge in source px
    // NOTE: if mirroring, the mask/color sampling uses x' = CW-1-x, baseline y unchanged
    for (let f = 0; f < F; f++) {
      const off = f * GX * GY * 3;
      const m = masks[c][f];
      for (let dy = 0; dy < OC; dy++) {
        for (let dx = 0; dx < OC; dx++) {
          let acc = 0, r = 0, g = 0, bl = 0;
          for (let iy = 0; iy < K; iy++) {
            const sy = baseY + ((dy + (iy + 0.5) / K) - 31.5) / scale;
            const y0 = Math.floor(sy);
            if (y0 < 0 || y0 >= CH) continue;
            for (let ix = 0; ix < K; ix++) {
              const sxc = cxSrc + ((dx + (ix + 0.5) / K) - 16) / scale;
              let x0 = Math.floor(sxc);
              if (x0 < 0 || x0 >= CW) continue;
              if (mirror) x0 = CW - 1 - x0;
              if (!m[y0 * CW + x0]) continue;
              const i = off + (y0 * GX + c * CW + x0) * 3;
              r += raw[i]; g += raw[i+1]; bl += raw[i+2]; acc++;
            }
          }
          if (acc > 0) {
            const o = ((row * OC + dy) * OW + f * OC + dx) * 4;
            sheet[o] = Math.round(r / acc); sheet[o+1] = Math.round(g / acc); sheet[o+2] = Math.round(bl / acc);
            sheet[o+3] = Math.round(acc / (K * K) * 255);
          }
        }
      }
    }
  });

  // preview: frames [0,7,15,22] x 4 rows, 4x nearest, on light bg
  {
    const frames = [0,7,15,22]; const Z=4, PC=OC*Z, PW=4*PC, PH=4*PC;
    const pv = new Uint8Array(PW*PH*4);
    for(let i=0;i<PW*PH;i++){ pv[i*4]=230; pv[i*4+1]=232; pv[i*4+2]=236; pv[i*4+3]=255; }
    for(let row=0;row<4;row++) for(let ci=0;ci<4;ci++){
      const f=frames[ci];
      for(let dy=0;dy<PC;dy++) for(let dx=0;dx<PC;dx++){
        const sy=Math.floor(dy/Z), sx=Math.floor(dx/Z);
        const so=((row*OC+sy)*OW+f*OC+sx)*4;
        const a=sheet[so+3]; if(!a) continue;
        const po=((row*PC+dy)*PW+ci*PC+dx)*4;
        const t=a/255;
        pv[po]=Math.round(sheet[so]*t+230*(1-t)); pv[po+1]=Math.round(sheet[so+1]*t+232*(1-t)); pv[po+2]=Math.round(sheet[so+2]*t+236*(1-t)); pv[po+3]=255;
      }
    }
    fs.writeFileSync(require('path').join(__dirname,'sheetpreview_'+name+'.png'), encodePng(PW,PH,pv));
  }
  // write PNG
  const png = encodePng(OW, OH, sheet);
  fs.writeFileSync(DIR + name + '_walk.png', png);
  console.log(name, 'frames', F, 'bg', bg.join(','), 'scale', scale.toFixed(3), 'bboxH', maxH, 'bboxW', maxW, 'png bytes', png.length);
  return { sheet, F };
}

// --- minimal PNG encoder ---
function crcTable() { const t = new Int32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c; } return t; }
const CRC = crcTable();
function crc32(buf) { let c = -1; for (let i = 0; i < buf.length; i++) c = CRC[(c ^ buf[i]) & 0xff] ^ (c >>> 8); return (c ^ -1) >>> 0; }
function chunk(type, data) { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const t = Buffer.from(type, 'ascii'); const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(Buffer.concat([t, data]))); return Buffer.concat([len, t, data, crc]); }
function encodePng(w, h, rgba) {
  const sig = Buffer.from([137,80,78,71,13,10,26,10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const stride = w * 4;
  const raw = Buffer.alloc((stride + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (stride + 1)] = 0;
    Buffer.from(rgba.buffer, rgba.byteOffset + y * stride, stride).copy(raw, y * (stride + 1) + 1);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))]);
}

// danisma & hasta_1: col1 = left-facing, col2 = right-facing
// hemsire, guvenlik, hasta_2: col1 & col2 both face right -> left = mirrored col2
const JOBS = {
  danisma:  { rows: [{col:0},{col:1},{col:2},{col:3}] },
  hasta_1:  { rows: [{col:0},{col:1},{col:2},{col:3}] },
  hemsire:  { rows: [{col:0},{col:2,mirror:true},{col:2},{col:3}] },
  guvenlik: { rows: [{col:0},{col:2,mirror:true},{col:2},{col:3}] },
  hasta_2:  { rows: [{col:0},{col:2,mirror:true},{col:2},{col:3}] }
};
const only = process.argv.slice(2);
for (const [name, opts] of Object.entries(JOBS)) {
  if (only.length && !only.includes(name)) continue;
  try { buildSheet(name, opts); } catch (e) { console.error('ERR', name, e.message); }
}

