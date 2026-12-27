/* MT Beyin Hastanesi — Seviye Düzenleyici
   Tasarım: yerleşik oyun verisiyle (app.js) birebir eşleşen ön yükleme; düzen çıktısı
   { version: 2, savedAt, map:{cols,rows,f,w,d,rooms}, items, staff } olarak hem
   localStorage['hospital_layout_v1'] hem de layout.js dosyasına yazılır. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const board = $('board'), ctx = board.getContext('2d');
  const wrap = $('board-wrap');
  const TILE = 32, COLS = 32, ROWS = 42, W = COLS * TILE, H = ROWS * TILE, NCELL = COLS * ROWS;
  const META = window.OFFICE_META || { atlases: {} };
  const STORAGE_KEY = 'hospital_layout_v1';
  const N = 1, E = 2, S = 4, WB = 8;
  const SIDE_DX = { N: 0, E: 1, S: 0, W: -1 }, SIDE_DY = { N: -1, E: 0, S: 1, W: 0 };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const trLower = s => String(s == null ? '' : s).toLocaleLowerCase('tr-TR');

  // =====================================================================
  // 1) OYUN VERİSİNİN KOPYASI (app.js ile eşleşir)
  // =====================================================================
  const FLOORS = [
    { code: 1, kind: 'tile', name: 'Vinil / Fayans', color: '#b7c1c8', alt: '#aeb9c1', line: '#919ea7' },
    { code: 2, kind: 'plank', name: 'Ahşap', color: '#8a8551', alt: '#7f7a48', line: '#6a663a' },
    { code: 3, kind: 'carpet', name: 'Halı', color: '#5c7268', alt: '#556a60', line: '#4a5d54' },
    { code: 4, kind: 'grass', name: 'Çim', color: '#62805f', alt: '#5d7a5a', line: '#516d50' },
    { code: 5, kind: 'asphalt', name: 'Asfalt', color: '#55585c', alt: '#4f5256', line: '#45484b' },
    { code: 6, kind: 'concrete', name: 'Beton', color: '#b9c0bd', alt: '#b1b8b5', line: '#9ba3a0' }
  ];
  const FLOOR_BY_CODE = {}; FLOORS.forEach(f => FLOOR_BY_CODE[f.code] = f);

  // Oyunun koddaki rooms nesnesi (x,y,w,h karo; w/h ondalıklı olabilir)
  // ---- PLAN: plan-referans.pdf -> oyun koordinatları (app.js ile aynı) ----
  const PGX = v => 129 + (v - 128.58) * (766 / 379.92);
  const PGY = v => v >= 262 ? 1024 - (v - 262) * (960 / 462) : (v >= 180 ? 1024 + (262 - v) * (192 / 82) : 1216 + (180 - v) * (128 / 40));
  const PR = (x0, y0, x1, y1) => { const gx0 = PGX(x0), gx1 = PGX(x1), gy0 = PGY(y1), gy1 = PGY(y0); return { x: gx0 / 32, y: gy0 / 32, w: (gx1 - gx0) / 32, h: (gy1 - gy0) / 32 }; };
  const BUILTIN_ROOMS = [
    Object.assign({ id: 'lounge', floor: 'wood' }, PR(128.58, 658.38, 247.62, 724.38), { name: 'KANTİN OTURMA ALANI' }),
    Object.assign({ id: 'kantin', floor: 'wood' }, PR(128.58, 618.78, 173.22, 658.38), { name: 'KANTİN' }),
    Object.assign({ id: 'buffet', floor: 'tile' }, PR(247.62, 658.38, 292.26, 724.38), { name: '' }),
    Object.assign({ id: 'psychiatry', floor: 'tile' }, PR(128.58, 579.18, 247.62, 618.78), { name: 'PSİKİYATRİ' }),
    Object.assign({ id: 'toilet', floor: 'tile' }, PR(128.58, 539.58, 247.62, 579.18), { name: 'BAY-BAYAN TUVALET' }),
    Object.assign({ id: 'lifts', floor: 'tile' }, PR(128.58, 499.98, 247.62, 539.58), { name: 'ASANSÖRLER' }),
    Object.assign({ id: 'archive', floor: 'carpet' }, PR(128.58, 460.38, 247.62, 499.98), { name: '' }),
    Object.assign({ id: 'admin', floor: 'carpet' }, PR(128.58, 420.78, 247.62, 460.38), { name: 'PERSONEL / İDARİ' }),
    Object.assign({ id: 'support', floor: 'tile' }, PR(128.58, 381.18, 247.62, 420.78), { name: 'DESTEK BİRİMİ' }),
    Object.assign({ id: 'foyer', floor: 'tile' }, PR(128.58, 262.38, 247.62, 381.18), { name: '' }),
    Object.assign({ id: 'mola', floor: 'wood' }, PR(345.06, 618.78, 463.86, 671.58), { name: 'MOLA ODASI' }),
    Object.assign({ id: 'bahce', floor: 'tile' }, PR(292.26, 671.58, 463.86, 724.38), { name: 'BAHÇE' }),
    Object.assign({ id: 'consult', floor: 'wood' }, PR(292.26, 579.18, 463.86, 618.78), { name: 'GÖRÜŞME ODASI' }),
    Object.assign({ id: 'stairs', floor: 'tile' }, PR(292.26, 539.58, 463.86, 579.18), { name: 'ÜST KAT MERDİVENLER' }),
    Object.assign({ id: 'neurology', floor: 'tile' }, PR(292.26, 486.78, 463.86, 539.58), { name: 'NÖROLOJİ' }),
    Object.assign({ id: 'muayene2', floor: 'tile' }, PR(292.26, 433.98, 463.86, 486.78), { name: 'MUAYENE ODASI 02' }),
    Object.assign({ id: 'cashier', floor: 'wood' }, PR(292.26, 381.18, 384.66, 433.98), { name: 'VEZNE' }),
    Object.assign({ id: 'account', floor: 'tile' }, PR(384.66, 381.18, 463.86, 433.98), { name: 'MUHASEBE' }),
    Object.assign({ id: 'reception', floor: 'tile' }, PR(305.46, 341.58, 384.66, 381.18), { name: 'DANIŞMA' }),
    Object.assign({ id: 'waiting', floor: 'tile' }, PR(318.66, 262.38, 463.86, 341.58), { name: 'ANA HOL · BEKLEME' }),
    Object.assign({ id: 'hall', floor: 'tile' }, PR(318.66, 262.38, 463.86, 341.58), { name: '' })
  ];

  // Oyunun koddaki staff dizisi
  const BUILTIN_STAFF = [
    { id: 'aylin', name: 'Uzm. Aylin Demir', role: 'Psikiyatrist', initials: 'AD', color: '#7d95d4', room: 'psychiatry', shift: 1020, gender: 'f', age: 42, image: 'assets/characters/hemsire.png' },
    { id: 'murat', name: 'Dr. Murat Kaya', role: 'Nörolog', initials: 'MK', color: '#4ca994', room: 'neurology', shift: 1020, gender: 'm', age: 45, image: 'assets/characters/erkek_doktor.png' },
    { id: 'selin', name: 'Selin Yılmaz', role: 'Hemşire', initials: 'SY', color: '#e49a6d', room: 'reception', shift: 1020, gender: 'f', age: 29, image: 'assets/characters/hemsire.png' },
    { id: 'emre', name: 'Emre Arslan', role: 'Hemşire', initials: 'EA', color: '#d67e8d', room: 'neurology', shift: 1020, gender: 'm', age: 31, image: 'assets/characters/erkek_doktor.png' },
    { id: 'okan', name: 'Okan Şahin', role: 'Hasta danışmanı', initials: 'OŞ', color: '#4b9db1', room: 'hall', shift: 1020, gender: 'm', age: 38, image: 'assets/characters/yonetici.png' },
    { id: 'kaan', name: 'Dr. Kaan Aydın', role: 'Acil hekimi', initials: 'KA', color: '#d05a5a', room: 'psychiatry', shift: 1020, sheet: 'red', gender: 'm', age: 40, image: 'assets/characters/erkek_doktor.png' },
    { id: 'ipek', name: 'İpek Sönmez', role: 'Hemşire', initials: 'İS', color: '#d77b8c', room: 'neurology', shift: 1020, sheet: 'red', gender: 'f', age: 27, image: 'assets/characters/hemsire.png' },
    { id: 'tolga', name: 'Tolga Erdem', role: 'Güvenlik', initials: 'TE', color: '#8a8f98', room: 'hall', shift: 1020, gender: 'm', age: 34, image: 'assets/characters/guvenlik.png' },
    { id: 'merve', name: 'Merve Yılmaz TÜRKOĞLU', role: 'Vezne Görevlisi', initials: 'MT', color: '#d98ab0', room: 'cashier', shift: 1020, cashier: true, gender: 'f', age: 35, image: 'assets/characters/danisma.png', pinned: true },
    { id: 'zeynep', name: 'Zeynep Aksoy', role: 'Danışma Görevlisi', initials: 'ZA', color: '#c98fb5', room: 'reception', shift: 1020, gender: 'f', age: 26, image: 'assets/characters/gemini_danisma_walk.png' },
    { id: 'elif', name: 'Elif Kaya', role: 'Hemşire', initials: 'EK', color: '#e7a27a', room: 'muayene2', shift: 1020, gender: 'f', age: 28, image: 'assets/characters/hemsire_walk.png' },
    { id: 'gizem', name: 'Gizem Arslan', role: 'Danışma Görevlisi', initials: 'GA', color: '#b98fd5', room: 'reception', shift: 1020, gender: 'f', age: 24, image: 'assets/characters/danisma_walk.png' },
    { id: 'burak', name: 'Burak Çetin', role: 'Güvenlik', initials: 'BÇ', color: '#7f8fa6', room: 'hall', shift: 1020, gender: 'm', age: 36, image: 'assets/characters/guvenlik_walk.png' },
    { id: 'hasta4', name: 'Hasan Yıldız', role: 'Hasta', initials: 'HY', color: '#8fc6a8', room: 'waiting', shift: 1020, gender: 'm', age: 58, image: 'assets/characters/hasta_1_walk.png' },
    { id: 'hasta5', name: 'Fatma Demir', role: 'Hasta', initials: 'FD', color: '#d9a0b8', room: 'waiting', shift: 1020, gender: 'f', age: 49, image: 'assets/characters/hasta_2_walk.png' },
    { id: 'hasta1', name: 'Ahmet Hasta', role: 'Hasta', initials: 'AH', color: '#8fb6d8', room: 'waiting', shift: 1020, gender: 'm', age: 52, image: 'assets/characters/hasta_1.png' },
    { id: 'hasta2', name: 'Ayşe Hasta', role: 'Hasta', initials: 'AY', color: '#d8a6c8', room: 'waiting', shift: 1020, gender: 'f', age: 46, image: 'assets/characters/hasta_2.png' },
    { id: 'hasta3', name: 'Mehmet Hasta', role: 'Hasta', initials: 'MH', color: '#a6c9d8', room: 'waiting', shift: 1020, gender: 'm', age: 61, image: 'assets/characters/hasta_3.png' }
  ];

  // Oyunun çizim sırasıyla birebir aynı mobilya listesi (oda içi göreli dx,dy → mutlak px'e çevrilir)
  const PREFILL_FURNITURE = {
    lounge: [
      { e: 'sp_oak_desk', dx: 0.4, dy: 1.2 }, { e: 'sp_teal_chair_front', dx: 0.5, dy: 2.1 }, { e: 'sp_teal_chair_front', dx: 1.45, dy: 2.1 },
      { e: 'sp_oak_desk', dx: 3.6, dy: 1.2 }, { e: 'sp_teal_chair_front', dx: 3.7, dy: 2.1 }, { e: 'sp_teal_chair_front', dx: 4.65, dy: 2.1 },
      { s: 'sofa', dx: 5.55, dy: 0.5 }, { s: 'coffee_table', dx: 5.5, dy: 2.25 },
      { s: 'plant_small', dx: 6.95, dy: 0.25 }, { s: 'clock', dx: 3.2, dy: 0.1 }, { s: 'plant_big', dx: 6.45, dy: 3.1 }
    ],
    kantin: [
      { e: 'sp_coffee-maker', dx: 0.2, dy: 0.25 }, { e: 'Coffe Pot', dx: 0.35, dy: 0.5 }, { e: 'Espresso Machine 1', dx: 1.2, dy: 0.4 },
      { e: 'Cup 1', dx: 1.95, dy: 1.3 }, { e: 'Cup 2', dx: 2.15, dy: 1.35 }, { e: 'Glass 1', dx: 1.9, dy: 1.55 }, { e: 'Shaker', dx: 2.35, dy: 1.45 }, { e: 'Drink 1', dx: 2.5, dy: 1.3 }
    ],
    buffet: [
      { e: 'sp_cabinet', dx: 0.2, dy: 0.25 }, { e: 'sp_bookshelf', dx: 0.25, dy: 2.55 }, { s: 'water_dispenser', dx: 1.95, dy: 2.6 },
      { s: 'plant_small', dx: 2.2, dy: 0.2 }, { e: 'Beer 1', dx: 1.4, dy: 0.9 }, { e: 'Beer 2', dx: 1.62, dy: 0.95 }, { e: 'Glass 2', dx: 1.8, dy: 1.0 }, { e: 'Glass 3', dx: 0.4, dy: 2.3 }, { e: 'Glass 4', dx: 0.62, dy: 2.25 }
    ],
    psychiatry: [
      { s: 'desk', dx: 0.4, dy: 0.45 }, { s: 'chair_office_down', dx: 0.55, dy: 1.3 }, { e: 'sp_PC1', dx: 0.45, dy: 0.4 },
      { s: 'bookshelf', dx: 3.1, dy: 0.15 }, { s: 'whiteboard', dx: 4.9, dy: 0.15 }, { s: 'clock', dx: 6.6, dy: 0.12 },
      { s: 'filing_cabinet', dx: 6.2, dy: 0.25 }, { s: 'plant_small', dx: 6.95, dy: 0.2 }
    ],
    archive: [
      { s: 'filing_cabinet', dx: 0.4, dy: 0.3 }, { s: 'filing_cabinet', dx: 1.0, dy: 0.3 }, { s: 'filing_cabinet', dx: 1.6, dy: 0.3 },
      { s: 'bookshelf', dx: 2.6, dy: 0.15 }, { s: 'bookshelf', dx: 3.6, dy: 0.15 }, { s: 'box_stack', dx: 5.0, dy: 0.4 }, { s: 'box_stack', dx: 5.6, dy: 0.4 },
      { s: 'plant_small', dx: 6.95, dy: 0.2 }, { s: 'clock', dx: 4.4, dy: 0.1 }
    ],
    admin: [
      { e: 'sp_desk-with-pc', dx: 0.3, dy: 0.15 }, { e: 'sp_teal_chair_back', dx: 0.8, dy: 1.78 },
      { e: 'sp_desk-with-pc', dx: 3.2, dy: 0.15 }, { e: 'sp_teal_chair_back', dx: 3.7, dy: 1.78 },
      { s: 'filing_cabinet', dx: 6.1, dy: 0.25 }, { s: 'plant_small', dx: 6.95, dy: 0.2 }, { s: 'clock', dx: 5.4, dy: 0.1 }
    ],
    support: [
      { s: 'desk', dx: 0.4, dy: 0.45 }, { s: 'chair_office_down', dx: 0.55, dy: 1.3 }, { e: 'sp_PC1', dx: 0.45, dy: 0.4 },
      { e: 'sp_printer', dx: 2.4, dy: 0.35 }, { s: 'filing_cabinet', dx: 4.7, dy: 0.3 }, { s: 'bookshelf', dx: 5.6, dy: 0.15 }, { s: 'plant_small', dx: 6.95, dy: 0.2 }
    ],
    foyer: [
      { s: 'plant_big', dx: 0.2, dy: 0.25 }, { s: 'sofa', dx: 0.25, dy: 1.4 }, { s: 'coffee_table', dx: 0.3, dy: 2.75 },
      { e: 'icon_030-waiting-chair', dx: 0.4, dy: 3.7 }, { s: 'plant_big', dx: 0.2, dy: 4.6 },
      { s: 'sofa', dx: 3.0, dy: 0.25 }, { s: 'coffee_table', dx: 4.6, dy: 0.35 }, { s: 'clock', dx: 6.55, dy: 0.12 },
      { s: 'chair_office_down', dx: 6.7, dy: 1.95 }, { s: 'plant_small', dx: 6.75, dy: 3.2 }, { s: 'plant_small', dx: 6.75, dy: 5.0 }
    ],
    mola: [
      { s: 'sofa', dx: 0.4, dy: 0.35 }, { s: 'coffee_table', dx: 2.1, dy: 0.5 }, { s: 'sofa', dx: 3.7, dy: 0.35 },
      { s: 'coffee_table', dx: 2.2, dy: 2.2 }, { s: 'bookshelf', dx: 6.45, dy: 0.2 }, { s: 'plant_big', dx: 6.4, dy: 2.1 },
      { s: 'water_dispenser', dx: 0.3, dy: 2.2 }, { s: 'clock', dx: 4.4, dy: 0.12 }
    ],
    bahce: [
      { s: 'plant_big', dx: 0.4, dy: 0.3 }, { s: 'plant_big', dx: 2.0, dy: 0.3 }, { s: 'plant_big', dx: 4.0, dy: 0.3 }, { s: 'plant_big', dx: 6.0, dy: 0.3 }, { s: 'plant_big', dx: 8.1, dy: 0.3 },
      { s: 'plant_small', dx: 1.2, dy: 0.4 }, { s: 'plant_small', dx: 3.0, dy: 0.4 }, { s: 'plant_small', dx: 5.0, dy: 0.4 }, { s: 'plant_small', dx: 7.0, dy: 0.4 }, { s: 'plant_small', dx: 9.0, dy: 0.4 },
      { s: 'sofa', dx: 4.4, dy: 2.0 }, { s: 'coffee_table', dx: 6.1, dy: 2.1 }, { s: 'sofa', dx: 7.3, dy: 2.0 }
    ],
    consult: [
      { s: 'desk', dx: 0.5, dy: 0.45 }, { s: 'chair_office_down', dx: 0.65, dy: 1.3 }, { e: 'sp_PC1', dx: 0.55, dy: 0.4 },
      { s: 'sofa', dx: 2.6, dy: 0.75 }, { s: 'coffee_table', dx: 4.3, dy: 0.9 }, { s: 'sofa', dx: 5.4, dy: 0.75 },
      { s: 'bookshelf', dx: 7.3, dy: 0.15 }, { s: 'whiteboard', dx: 8.7, dy: 0.15 }, { s: 'plant_big', dx: 9.4, dy: 1.3 }, { s: 'clock', dx: 6.5, dy: 0.1 }
    ],
    neurology: [
      { e: 'sp_desk-with-pc', dx: 0.35, dy: 0.2 }, { e: 'sp_teal_chair_back', dx: 0.85, dy: 1.95 },
      { e: 'sp_desk-with-pc', dx: 3.2, dy: 0.2 }, { e: 'sp_teal_chair_back', dx: 3.7, dy: 1.95 },
      { e: 'sp_oak_desk', dx: 5.9, dy: 0.5 }, { s: 'chair_office_up', dx: 6.05, dy: 1.35 }, { s: 'whiteboard', dx: 5.9, dy: 2.15 },
      { s: 'filing_cabinet', dx: 10.2, dy: 0.25 }, { s: 'plant_big', dx: 9.7, dy: 2.3 }, { s: 'clock', dx: 6.6, dy: 0.1 }
    ],
    muayene2: [
      { s: 'desk', dx: 0.5, dy: 0.5 }, { s: 'chair_office_down', dx: 0.65, dy: 1.35 }, { e: 'sp_PC1', dx: 0.55, dy: 0.45 },
      { e: 'icon_022-hospital-bed', dx: 2.7, dy: 1.1 }, { s: 'coffee_table', dx: 3.1, dy: 2.3 }, { s: 'whiteboard', dx: 4.3, dy: 0.2 },
      { s: 'bookshelf', dx: 5.8, dy: 0.15 }, { s: 'filing_cabinet', dx: 7.3, dy: 0.3 }, { s: 'water_dispenser', dx: 10.2, dy: 0.3 },
      { s: 'plant_big', dx: 9.7, dy: 2.3 }, { s: 'clock', dx: 7.0, dy: 0.1 }
    ],
    cashier: [
      { s: 'desk', dx: 0.6, dy: 0.5 }, { s: 'chair_office_down', dx: 0.9, dy: 1.35 }, { e: 'sp_PC1', dx: 0.7, dy: 0.45 },
      { s: 'filing_cabinet', dx: 4.9, dy: 1.9 }, { s: 'plant_small', dx: 5.2, dy: 0.25 }
    ],
    account: [
      { s: 'desk', dx: 0.5, dy: 0.5 }, { s: 'chair_office_down', dx: 0.65, dy: 1.35 }, { e: 'sp_PC2', dx: 0.55, dy: 0.45 },
      { s: 'filing_cabinet', dx: 3.9, dy: 0.3 }, { s: 'plant_small', dx: 4.4, dy: 2.2 }
    ],
    reception: [
      { s: 'desk', dx: 0.7, dy: 0.4 }, { s: 'chair_office_down', dx: 0.85, dy: 1.2 }, { e: 'sp_PC1', dx: 0.8, dy: 0.35 },
      { s: 'plant_small', dx: 4.4, dy: 0.2 }, { s: 'clock', dx: 2.8, dy: 0.1 }
    ],
    waiting: [
      { s: 'sofa', dx: 0.6, dy: 0.6 }, { s: 'coffee_table', dx: 2.3, dy: 0.75 }, { s: 'sofa', dx: 4.0, dy: 0.6 }, { s: 'sofa', dx: 5.7, dy: 0.6 },
      { s: 'plant_big', dx: 8.1, dy: 0.35 }, { s: 'plant_small', dx: 0.25, dy: 0.2 }, { s: 'water_dispenser', dx: 8.5, dy: 2.2 }, { e: 'icon_021-wheelchair', dx: 0.4, dy: 2.6 },
      { s: 'sofa', dx: 1.2, dy: 3.0 }, { s: 'coffee_table', dx: 2.9, dy: 3.1 }, { s: 'sofa', dx: 4.6, dy: 3.0 },
      { s: 'plant_big', dx: 0.2, dy: 4.0 }, { s: 'plant_big', dx: 8.1, dy: 4.0 }, { e: 'icon_030-waiting-chair', dx: 7.0, dy: 4.2 }
    ]
  };
  const PREFILL_ZONES = [
    [11.53125, 6.2594, [
      { s: 'plant_small', dx: 0.3, dy: 0.8 }, { s: 'water_dispenser', dx: 2.15, dy: 2.2 }, { s: 'plant_small', dx: 2.2, dy: 6.2 },
      { s: 'clock', dx: 1.2, dy: 0.2 }, { s: 'plant_small', dx: 1.1, dy: 12.0 }
    ]]
  ];

  // app.js'deki roomAccess (byId + sezgisel kurallar) — yalnızca ön yükleme kapılarını hesaplamak için
  function builtinRoomAccess(r, id) {
    const midY = (a, b) => (PGY(a) + PGY(b)) / 2, midX = (a, b) => (PGX(a) + PGX(b)) / 2;
    const left = (cy) => ({ inside: { x: PGX(247.62) - 16, y: cy }, outside: { x: PGX(247.62) + 14, y: cy } });
    const right = (cy) => ({ inside: { x: PGX(292.26) + 16, y: cy }, outside: { x: PGX(292.26) - 14, y: cy } });
    switch (id) {
      case 'lounge': { const cy = midY(618.78, 658.38); return { inside: { x: PGX(247.62) - 16, y: cy }, outside: { x: PGX(247.62) + 14, y: cy } }; }
      case 'psychiatry': return left(midY(579.18, 618.78));
      case 'toilet': return left(midY(539.58, 579.18));
      case 'lifts': return left(midY(499.98, 539.58));
      case 'archive': return left(midY(460.38, 499.98));
      case 'admin': return left(midY(420.78, 460.38));
      case 'support': return left(midY(381.18, 420.78));
      case 'kantin': { const cx = midX(128.58, 173.22), y = PGY(658.38); return { inside: { x: cx, y: y + 16 }, outside: { x: cx, y: y - 14 } }; }
      case 'buffet': { const cx = midX(247.62, 292.26), y = PGY(658.38); return { inside: { x: cx, y: y - 16 }, outside: { x: cx, y: y + 14 } }; }
      case 'mola': { const cy = midY(618.78, 671.58); return { inside: { x: PGX(345.06) + 16, y: cy }, outside: { x: PGX(345.06) - 14, y: cy } }; }
      case 'consult': return right(midY(579.18, 618.78));
      case 'neurology': return right(midY(486.78, 539.58));
      case 'muayene2': return right(midY(433.98, 486.78));
      case 'cashier': return right(midY(381.18, 433.98));
      case 'account': { const cy = midY(381.18, 433.98); return { inside: { x: PGX(384.66) + 16, y: cy }, outside: { x: PGX(384.66) - 14, y: cy } }; }
      case 'reception': { const cx = midX(305.46, 384.66), y = PGY(341.58); return { inside: { x: cx, y: y - 16 }, outside: { x: cx, y: y + 14 } }; }
      case 'waiting': case 'hall': { const cx = PGX(318.66); return { inside: { x: cx + 16, y: 930 }, outside: { x: cx - 14, y: 930 } }; }
      case 'foyer': return { inside: { x: 330, y: 900 }, outside: { x: 398, y: 900 } };
      default: return { inside: { x: 200, y: 500 }, outside: { x: 300, y: 500 } };
    }
  }
  // ---- varlık listeleri (app.js ile aynı) ----
  const OBJECTS = ['bookshelf', 'box_stack', 'chair_office_down', 'chair_office_up', 'clock', 'coffee_table', 'desk', 'desk_monitor', 'door_wood', 'filing_cabinet', 'laptop_open', 'mug', 'plant_big', 'plant_small', 'printer', 'sofa', 'trash_bin', 'water_dispenser', 'whiteboard', 'window'];
  const SPRITES = ['printer', 'coffee-maker', 'water-cooler', 'plant', 'planter', 'bookcase_low', 'books', 'cactus', 'Trash', 'sink', 'fan', 'desk_lamp', 'desk_phone', 'keyboard', 'mouse', 'mug_teal', 'PC1', 'PC2', 'stamping-table', 'writing-table', 'oak_desk', 'office-partitions-1', 'office-partitions-2'];
  const EXTRA_NAMES = ["a_001-stethoscope","a_002-syringe","a_003-pill-bottle","a_005-thermometer","a_006-first-aid-kit","a_008-medical-cross","a_009-heart-pulse","a_014-face-mask","a_017-iv-bag","a_021-wheelchair","a_022-hospital-bed","a_023-ambulance","a_025-microscope","a_029-appointment-calendar","a_030-waiting-chair","a_032-water-cup","a_bookshelf","a_box_stack","a_chair_office_down","a_chair_office_up","a_clock","a_coffee_mug_back","a_coffee_mug_front","a_coffee_mug_left","a_coffee_mug_right","a_coffee_table","a_computer_back","a_computer_front","a_computer_left","a_computer_right","a_desk","a_desk_lamp_back","a_desk_lamp_front","a_desk_lamp_left","a_desk_lamp_right","a_desk_monitor","a_doctor-walk-front-16x24","a_doctor-walk-side-16x24","a_door_wood","a_ecg_monitor-32x32-sheet","a_ecg_monitor","a_filing_cabinet","a_filing_cabinet_back","a_filing_cabinet_front","a_filing_cabinet_left","a_filing_cabinet_right","a_flip_chart_front","a_floor_carpet","a_floor_tile","a_floor_wood","a_laptop_back","a_laptop_front","a_laptop_left","a_laptop_open","a_laptop_right","a_mug","a_office_chair_back","a_office_chair_front","a_office_chair_left","a_office_chair_right","a_office_floors_preview","a_office_floors_tileset","a_office_plant_back","a_office_plant_front","a_office_plant_left","a_office_plant_right","a_office_walls_preview","a_office_walls_tileset","a_office_worker","a_office_worker_idle","a_office_worker_preview","a_office_worker_walk","a_paper_stack_back","a_paper_stack_front","a_paper_stack_left","a_paper_stack_right","a_plant_big","a_plant_small","a_printer","a_props_decor","a_props_desks","a_props_desk_items","a_props_kitchen","a_props_meeting","a_props_seating","a_props_storage","a_props_tech","a_sofa","a_tall_plant_front","a_trash_bin","a_trash_bin_back","a_trash_bin_front","a_trash_bin_left","a_trash_bin_right","a_wall_cap_center","a_wall_cap_left","a_wall_cap_right","a_wall_cap_top","a_wall_clock_back","a_wall_clock_front","a_wall_lower","a_water_cooler_back","a_water_cooler_front","a_water_cooler_left","a_water_cooler_right","a_water_dispenser","a_whiteboard","a_window","bookshelf","box_stack","chair_office_down","chair_office_up","clock","coffee_table","desk","desk_monitor","door_wood","filing_cabinet","icon_001-stethoscope","icon_002-syringe","icon_003-pill-bottle","icon_005-thermometer","icon_006-first-aid-kit","icon_008-medical-cross","icon_009-heart-pulse","icon_014-face-mask","icon_017-iv-bag","icon_021-wheelchair","icon_022-hospital-bed","icon_023-ambulance","icon_025-microscope","icon_029-appointment-calendar","icon_030-waiting-chair","icon_032-water-cup","laptop_open","mug","plant_big","plant_small","printer","sofa","sp_bookcase_low","sp_books","sp_bubbling_erlenmeyer_flask_frame-0","sp_bubbling_erlenmeyer_flask_frame-1","sp_bubbling_erlenmeyer_flask_frame-2","sp_bubbling_erlenmeyer_flask_frame-3","sp_bubbling_erlenmeyer_flask_frame-4","sp_bubbling_erlenmeyer_flask_frame-5","sp_cabinet","sp_cactus","sp_Chair","sp_coffee-maker","sp_cozy_architect_lamp_frame-0","sp_cozy_architect_lamp_frame-1","sp_cozy_architect_lamp_frame-2","sp_cozy_architect_lamp_frame-3","sp_desk-with-pc","sp_desk","sp_desk_lamp","sp_desk_phone","sp_display_sunset","sp_dual_monitor_pc_frame-0","sp_dual_monitor_pc_frame-1","sp_dual_monitor_pc_frame-2","sp_dual_monitor_pc_frame-3","sp_dual_monitor_pc_frame-4","sp_dual_monitor_pc_frame-5","sp_fan","sp_keyboard","sp_lab_workstation_desk_frame-0","sp_lab_workstation_desk_frame-1","sp_lab_workstation_desk_frame-2","sp_lab_workstation_desk_frame-3","sp_mouse","sp_mug_teal","sp_oak_desk","sp_office-partitions-1","sp_office-partitions-2","sp_PC1","sp_PC2","sp_pencil_cup","sp_plant","sp_planter","sp_printer","sp_sink","sp_sleeping_lab_cat_frame-0","sp_sleeping_lab_cat_frame-1","sp_sleeping_lab_cat_frame-2","sp_sleeping_lab_cat_frame-3","sp_stamping-table","sp_steaming_coffee_mug_frame-0","sp_steaming_coffee_mug_frame-1","sp_steaming_coffee_mug_frame-2","sp_steaming_coffee_mug_frame-3","sp_studio_cat","sp_teal_chair_back","sp_teal_chair_front","sp_Trash","sp_water-cooler","sp_writing-table","trash_bin","water_dispenser","whiteboard","window"];
  const DRINKS = ["Shaker","Cup 1","Cup 2","Glass 1","Glass 2","Glass 3","Glass 4","Drink 1","Drink 2","Drink 3","Beer 1","Beer 2","Beer 3","Beer 4","Liquor Bottle 1","Liquor Bottle 2","Liquor Bottle 3","Liquor Bottle 4","Liquor Bottle 5","Liquor Bottle 6","Liquor Bottle 7","Liquor Bottle 8","Liquor Bottle 9","Liquor Bottle 10","Liquor Bottle 11","Liquor Bottle 12","Liquor Bottle 13","Liquor Bottle 14","Liquor Bottle 15","Blender 1","Blender 2","Coffe Pot Machine 1","Coffe Pot Machine 2","Coffe Pot Machine 3","Coffe Pot Machine 4","Coffe Pot","Espresso Machine 1","Espresso Machine 2","Espresso Machine 3","Espresso Machine 4"];
  const SEQS = [
    { key: 'dualPc', base: 'dual_monitor_pc', count: 6, fps: 6 },
    { key: 'labDesk', base: 'lab_workstation_desk', count: 4, fps: 4 },
    { key: 'cat', base: 'sleeping_lab_cat', count: 4, fps: 3 },
    { key: 'mug', base: 'steaming_coffee_mug', count: 4, fps: 5 },
    { key: 'lamp', base: 'cozy_architect_lamp', count: 4, fps: 4 },
    { key: 'flask', base: 'bubbling_erlenmeyer_flask', count: 6, fps: 6 }
  ];
  const CHAR_SHEETS = [
    { src: 'assets/characters/hemsire.png', label: 'Hemşire (kadın)' },
    { src: 'assets/characters/erkek_doktor.png', label: 'Doktor (erkek)' },
    { src: 'assets/characters/danisma.png', label: 'Danışma görevlisi' },
    { src: 'assets/characters/yonetici.png', label: 'Yönetici / sekreter' },
    { src: 'assets/characters/guvenlik.png', label: 'Güvenlik' },
    { src: 'assets/characters/gemini_danisma_walk.png', label: 'Danışma (yürüme sayfası)' },
    { src: 'assets/characters/hasta_1.png', label: 'Hasta 1 (Ahmet)' },
    { src: 'assets/characters/hasta_2.png', label: 'Hasta 2 (Ayşe)' },
    { src: 'assets/characters/hasta_3.png', label: 'Hasta 3 (Mehmet)' }
  ];
  const PALETTE_GROUPS = [
    { id: 'all', label: 'Tümü' }, { id: 'objects', label: 'Objeler' }, { id: 'sprites', label: 'Sprite' },
    { id: 'extra', label: 'Ekstra' }, { id: 'drinks', label: 'Büfe' }, { id: 'props', label: 'Atlas' },
    { id: 'seq', label: 'Animasyon' }, { id: 'custom', label: 'Yüklenen' }
  ];

  // =====================================================================
  // 2) GÖRSEL YÜKLEME
  // =====================================================================
  const imgs = {}; // key -> Image
  const customImgs = new Map(); // dataURL -> Image (yüklenen varlıklar)
  const charImgs = new Map();   // src -> Image (karakter sayfaları)
  function imgOk(im) { return !!(im && im.complete && im.naturalWidth > 0); }
  function loadImage(key, src) {
    return new Promise(res => {
      const im = new Image();
      let done = false;
      const fin = () => { if (done) return; done = true; res(); };
      im.onload = fin; im.onerror = fin;
      im.src = src; imgs[key] = im;
      if (im.complete) { fin(); }
    });
  }
  function loadAllImages() {
    const jobs = [];
    for (const [atlas, a] of Object.entries(META.atlases || {})) jobs.push(loadImage('atlas:' + atlas, 'assets/office/' + a.image));
    for (const n of OBJECTS) jobs.push(loadImage('sprite:' + n, 'assets/office/objects/' + encodeURIComponent(n + '.png')));
    for (const n of SPRITES) jobs.push(loadImage('sprite:' + n, 'assets/office/sprites/' + encodeURIComponent(n + '.png')));
    const seenEx = new Set();
    for (const n of EXTRA_NAMES) { seenEx.add(n); jobs.push(loadImage('ex:' + n, 'assets/office/extra/' + encodeURIComponent(n + '.png'))); }
    for (const n of DRINKS) { if (!seenEx.has(n)) jobs.push(loadImage('ex:' + n, 'assets/office/sprites/' + encodeURIComponent(n + '.png'))); }
    for (const sq of SEQS) for (let i = 0; i < sq.count; i++) jobs.push(loadImage(`seq:${sq.key}:${i}`, `assets/office/sprites/${sq.base}_frame-${i}.png`));
    for (const cs of CHAR_SHEETS) jobs.push(loadImage('char:' + cs.src, cs.src));
    return Promise.all(jobs);
  }
  function charImg(src) {
    if (!src) return null;
    if (imgs['char:' + src]) return imgs['char:' + src];
    if (!charImgs.has(src)) { const im = new Image(); im.onload = () => { requestDraw(); }; im.src = src; charImgs.set(src, im); }
    return charImgs.get(src);
  }
  function seqByKey(key) { return SEQS.find(s => s.key === key) || null; }
  function propFrame(it) { const A = META.atlases && META.atlases[it.atlas]; const f = A && A.frames && A.frames[it.name]; return f || null; }
  function extraScale(it) { const v = Number(it.sc != null ? it.sc : it.scale); return Number.isFinite(v) && v > 0 ? v : 1; }
  function imageFor(it) {
    switch (it.type) {
      case 'prop': return imgs['atlas:' + it.atlas] || null;
      case 'sprite': return imgs['sprite:' + it.name] || null;
      case 'extra': return imgs['ex:' + it.name] || null;
      case 'seq': { const s = seqByKey(it.name); return s ? (imgs[`seq:${s.key}:0`] || null) : null; }
      case 'custom': {
        let im = customImgs.get(it.src);
        if (!im) { im = new Image(); im.onload = () => { requestDraw(); }; im.src = it.src; customImgs.set(it.src, im); }
        return im;
      }
    }
    return null;
  }
  function assetImageInfo(a) {
    if (a.type === 'prop') { const f = propFrame(a), im = imgs['atlas:' + a.atlas]; return { im, sx: f ? f.x : 0, sy: f ? f.y : 0, sw: f ? f.w : 0, sh: f ? f.h : 0 }; }
    if (a.type === 'sprite') return { im: imgs['sprite:' + a.name] || null, sx: 0, sy: 0, sw: 0, sh: 0 };
    if (a.type === 'extra') return { im: imgs['ex:' + a.name] || null, sx: 0, sy: 0, sw: 0, sh: 0 };
    if (a.type === 'seq') { const s = seqByKey(a.name); return { im: s ? imgs[`seq:${s.key}:0`] : null, sx: 0, sy: 0, sw: 0, sh: 0 }; }
    if (a.type === 'custom') return { im: customImgs.get(a.src) || null, sx: 0, sy: 0, sw: 0, sh: 0 };
    return { im: null, sx: 0, sy: 0, sw: 0, sh: 0 };
  }

  // =====================================================================
  // 3) DURUM & HARİTA YARDIMCILARI
  // =====================================================================
  const state = {
    rooms: [], items: [], staff: [],
    selected: null, selectedRoomId: null, asset: null, tool: 'select', floorCode: 1,
    zoom: 1, panX: 0, panY: 0, userZoom: false, dpr: 1,
    hover: null, drag: null, roomDraft: null, spaceDown: false, panning: false,
    undo: [], redo: [], charImage: null,
    paletteGroup: 'all', paletteQuery: '', loadInfo: ''
  };
  const MAP = { f: new Uint8Array(NCELL), w: new Uint8Array(NCELL), d: new Uint8Array(NCELL) };
  const customAssetsList = []; // kullanıcının yüklediği PNG/GIF'ler: {name, src(dataURL)}
  let mapDirty = true;
  const mapLayer = document.createElement('canvas'); mapLayer.width = W; mapLayer.height = H;
  const mapCtx = mapLayer.getContext('2d');
  const idx = (tx, ty) => ty * COLS + tx;
  const inMap = (tx, ty) => tx >= 0 && ty >= 0 && tx < COLS && ty < ROWS;
  const snap8 = v => Math.round(v / 8) * 8;

  // Kanonik kenar deposu: dikey kenarlar (W/E) → sağdaki karonun W biti; yatay kenarlar (N/S) → alttaki karonun N biti.
  // (Harita kenarında karşılık yoksa kenar karonun kendi E/S bitine yazılır; oyun da bu bitleri okur.)
  function edgeCanon(tx, ty, side) {
    if (side === 'N') return { tx, ty, bit: N };
    if (side === 'W') return { tx, ty, bit: WB };
    if (side === 'E') { if (tx + 1 < COLS) return { tx: tx + 1, ty, bit: WB }; return { tx, ty, bit: E }; }
    if (ty + 1 < ROWS) return { tx, ty: ty + 1, bit: N };
    return { tx, ty, bit: S };
  }
  function edgeStateAt(tx, ty, side) {
    if (!inMap(tx, ty)) return 'none';
    const c = edgeCanon(tx, ty, side), i = idx(c.tx, c.ty);
    if (MAP.d[i] & c.bit) return 'door';
    if (MAP.w[i] & c.bit) return 'wall';
    return 'none';
  }
  function setEdgeState(tx, ty, side, st) {
    if (!inMap(tx, ty)) return false;
    const c = edgeCanon(tx, ty, side), i = idx(c.tx, c.ty);
    const prev = (MAP.d[i] & c.bit) ? 'door' : (MAP.w[i] & c.bit) ? 'wall' : 'none';
    if (prev === st) return false;
    MAP.w[i] &= ~c.bit; MAP.d[i] &= ~c.bit;
    if (st === 'door') MAP.d[i] |= c.bit; else if (st === 'wall') MAP.w[i] |= c.bit;
    mapDirty = true;
    return true;
  }
  function edgeAtPoint(wx, wy) {
    const tx = Math.floor(wx / TILE), ty = Math.floor(wy / TILE);
    if (!inMap(tx, ty)) return null;
    const fx = wx - tx * TILE, fy = wy - ty * TILE;
    const d = [['N', fy], ['S', TILE - fy], ['W', fx], ['E', TILE - fx]].sort((a, b) => a[1] - b[1])[0];
    return { tx, ty, side: d[0], dist: d[1] };
  }
  function roomById(id) { return state.rooms.find(r => r.id === id) || null; }
  function roomName(id) { const r = roomById(id); return r ? r.name : '(oda yok)'; }
  function roomAt(wx, wy) {
    const tx = wx / TILE, ty = wy / TILE; let best = null, area = Infinity;
    for (const r of state.rooms) if (tx >= r.x && tx <= r.x + r.w && ty >= r.y && ty <= r.y + r.h) { const a = r.w * r.h; if (a < area) { area = a; best = r; } }
    return best;
  }
  function initialsOf(name) {
    const parts = String(name || '').trim().split(/\s+/).filter(w => w && !/^(dr|uzm|op|doç|prof|doc)\.?$/i.test(w));
    return ((parts[0] ? parts[0][0] : '?') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toLocaleUpperCase('tr-TR');
  }
  function uniqueId(prefix, used) { let n = 1; while (used.has(prefix + n)) n++; return prefix + n; }

  // =====================================================================
  // 4) ÖN YÜKLEME: GÜNCEL OYUN HARİTASI
  // =====================================================================
  function cloneRooms() {
    return BUILTIN_ROOMS.map(r => { const o = { id: r.id, name: r.name, x: r.x, y: r.y, w: r.w, h: r.h, floor: r.floor || 'tile' }; if (r.open) o.open = r.open.slice(); return o; });
  }
  function prefillItem(it, ox, oy) {
    const x = (ox + it.dx) * TILE, y = (oy + it.dy) * TILE;
    if (it.e) { const o = { type: 'extra', name: it.e, x, y }; if (it.sc != null && it.sc !== 1) o.sc = it.sc; return o; }
    return { type: 'sprite', name: it.s, x, y };
  }
  function loadBuiltinPrefill(record) {
    if (record) pushHistory();
    MAP.f.fill(0); MAP.w.fill(0); MAP.d.fill(0);
    state.rooms = cloneRooms();
    // 1) karo sahipliği (oda dikdörtgenlerinin merkezine göre; ondalıklı odalar karo ızgarasına oturur)
    const owner = new Int16Array(NCELL).fill(-1);
    state.rooms.forEach((r, ri) => {
      for (let ty = 0; ty < ROWS; ty++) for (let tx = 0; tx < COLS; tx++) {
        const cx = tx + 0.5, cy = ty + 0.5;
        if (cx >= r.x && cx < r.x + r.w && cy >= r.y && cy < r.y + r.h) owner[idx(tx, ty)] = ri;
      }
    });
    // 2) zeminler: bina içi (x4..25, y2..32) koridor fayansı (kod 1), odalar kendi zemin koduyla
    for (let ty = 2; ty < 32; ty++) for (let tx = 4; tx < 26; tx++) MAP.f[idx(tx, ty)] = 1;
    state.rooms.forEach((r, ri) => {
      const code = r.floor === 'wood' ? 2 : r.floor === 'carpet' ? 3 : 1;
      for (let i = 0; i < NCELL; i++) if (owner[i] === ri) MAP.f[i] = code;
    });
    // 3) oda duvarları: sahiplik değişen her kenar (open kenarlar hariç)
    const sides = ['N', 'E', 'S', 'W'];
    state.rooms.forEach((r, ri) => {
      for (let ty = 0; ty < ROWS; ty++) for (let tx = 0; tx < COLS; tx++) {
        if (owner[idx(tx, ty)] !== ri) continue;
        for (const side of sides) {
          if (r.open && r.open.indexOf(side.toLowerCase()) >= 0) continue;
          const nx = tx + SIDE_DX[side], ny = ty + SIDE_DY[side];
          if (inMap(nx, ny) && owner[idx(nx, ny)] === ri) continue;
          setEdgeState(tx, ty, side, 'wall');
        }
      }
    });
    // 4) dış bina duvarları (x4..28, y2..32) ve ana giriş boşluğu (x12..15, alt duvar)
    for (let tx = 4; tx < 28; tx++) { setEdgeState(tx, 2, 'N', 'wall'); setEdgeState(tx, 31, 'S', 'wall'); }
    for (let ty = 2; ty < 32; ty++) { setEdgeState(4, ty, 'W', 'wall'); setEdgeState(27, ty, 'E', 'wall'); }
    for (let tx = 12; tx <= 14; tx++) setEdgeState(tx, 31, 'S', 'door');
    // 5) oyunun kendi kapıları (roomAccess → iç noktanın karosu, dışa bakan kenar)
    for (const r of BUILTIN_ROOMS) {
      const a = builtinRoomAccess(r, r.id);
      const txi = Math.floor(a.inside.x / TILE), tyi = Math.floor(a.inside.y / TILE);
      const dx = a.outside.x - a.inside.x, dy = a.outside.y - a.inside.y;
      let side; if (Math.abs(dx) > Math.abs(dy)) side = dx < 0 ? 'W' : 'E'; else side = dy < 0 ? 'N' : 'S';
      if (inMap(txi, tyi)) setEdgeState(txi, tyi, side, 'door');
    }
    // 6) eşyalar (oyunun çizim sırasıyla)
    const items = [];
    for (const r of BUILTIN_ROOMS) for (const it of (PREFILL_FURNITURE[r.id] || [])) items.push(prefillItem(it, r.x, r.y));
    for (const [ox, oy, list] of PREFILL_ZONES) for (const it of list) items.push(prefillItem(it, ox, oy));
    state.items = items;
    state.staff = BUILTIN_STAFF.map(s => ({ ...s }));
    state.selected = null; state.selectedRoomId = null; state.asset = null; state.roomDraft = null;
    mapDirty = true;
    afterDataChange();
  }

  // =====================================================================
  // 5) EŞYA GEOMETRİSİ / YERLEŞTİRME / TAŞIMA
  // =====================================================================
  function itemBounds(it) {
    if (it.type === 'prop') {
      const f = propFrame(it), rot = ((Number(it.rot) || 0) % 360 + 360) % 360;
      const fw = f ? f.w : 32, fh = f ? f.h : 32, ax = f && f.anchor ? f.anchor.x || 0 : 0, ay = f && f.anchor ? f.anchor.y || 0 : 0;
      const cx = (Number(it.tx) || 0) * TILE - ax + fw / 2, cy = (Number(it.ty) || 0) * TILE - ay + fh / 2;
      const swap = rot === 90 || rot === 270, bw = swap ? fh : fw, bh = swap ? fw : fh;
      return { x: cx - bw / 2, y: cy - bh / 2, w: bw, h: bh };
    }
    const im = imageFor(it), ok = imgOk(im), sc = it.type === 'extra' ? extraScale(it) : 1;
    const w = ok ? im.naturalWidth * sc : (it.type === 'custom' ? 64 : 48), h = ok ? im.naturalHeight * sc : (it.type === 'custom' ? 64 : 48);
    return { x: Number(it.x) || 0, y: Number(it.y) || 0, w, h };
  }
  function clampLinear(it) {
    const b = itemBounds(it), maxX = Math.max(0, W - b.w), maxY = Math.max(0, H - b.h);
    it.x = clamp(snap8(Number(it.x) || 0), 0, maxX);
    it.y = clamp(snap8(Number(it.y) || 0), 0, maxY);
  }
  function clampProp(it) {
    const f = propFrame(it) || { w: 32, h: 32, anchor: { x: 0, y: 0 } }, ax = f.anchor ? f.anchor.x || 0 : 0, ay = f.anchor ? f.anchor.y || 0 : 0;
    it.rot = ((Math.round((Number(it.rot) || 0) / 90) * 90) % 360 + 360) % 360;
    let b = itemBounds(it);
    const hx = Math.min(b.w, W) / 2, hy = Math.min(b.h, H) / 2;
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    const ncx = clamp(cx, hx, W - hx), ncy = clamp(cy, hy, H - hy);
    if (Math.abs(ncx - cx) > 0.01 || Math.abs(ncy - cy) > 0.01) {
      it.tx = Math.round(((ncx - f.w / 2 + ax) / TILE) * 2) / 2;
      it.ty = Math.round(((ncy - f.h / 2 + ay) / TILE) * 2) / 2;
    }
    it.tx = Number(it.tx) || 0; it.ty = Number(it.ty) || 0;
  }
  function makeItemAt(asset, wx, wy) {
    const it = JSON.parse(JSON.stringify(asset));
    if (it.type === 'prop') {
      const f = propFrame(it) || { w: 32, h: 32, anchor: { x: 0, y: 0 } }, ax = f.anchor ? f.anchor.x || 0 : 0, ay = f.anchor ? f.anchor.y || 0 : 0;
      it.rot = 0;
      it.tx = Math.round(((wx + ax - f.w / 2) / TILE) * 2) / 2;
      it.ty = Math.round(((wy + ay - f.h / 2) / TILE) * 2) / 2;
      clampProp(it);
    } else {
      const b = itemBounds(it);
      if (it.type === 'extra') it.sc = extraScale(it);
      it.x = wx - b.w / 2; it.y = wy - b.h / 2;
      clampLinear(it);
    }
    return it;
  }
  function assetLabel(a) {
    if (!a) return '';
    if (a.type === 'prop') return `${a.atlas} · ${String(a.name).replace(/_/g, ' ')}`;
    return a.name;
  }
  function alphaHit(it, wx, wy) {
    const im = imageFor(it); if (!imgOk(im)) return false;
    try {
      if (!alphaHit._c) { alphaHit._c = document.createElement('canvas'); alphaHit._c.width = alphaHit._c.height = 1; alphaHit._x = alphaHit._c.getContext('2d', { willReadFrequently: true }); }
      let sx, sy;
      if (it.type === 'prop') {
        const f = propFrame(it); if (!f) return false;
        const ax = f.anchor ? f.anchor.x || 0 : 0, ay = f.anchor ? f.anchor.y || 0 : 0;
        let lx = wx - ((Number(it.tx) || 0) * TILE - ax), ly = wy - ((Number(it.ty) || 0) * TILE - ay);
        const rot = ((Number(it.rot) || 0) % 360 + 360) % 360;
        if (rot) { const cx = f.w / 2, cy = f.h / 2, a = -rot * Math.PI / 180, dx = lx - cx, dy = ly - cy; lx = cx + dx * Math.cos(a) - dy * Math.sin(a); ly = cy + dx * Math.sin(a) + dy * Math.cos(a); }
        if (lx < 0 || ly < 0 || lx >= f.w || ly >= f.h) return false;
        sx = f.x + lx; sy = f.y + ly;
      } else {
        const sc = it.type === 'extra' ? extraScale(it) : 1, lx = (wx - (Number(it.x) || 0)) / sc, ly = (wy - (Number(it.y) || 0)) / sc;
        if (lx < 0 || ly < 0 || lx >= im.naturalWidth || ly >= im.naturalHeight) return false;
        sx = lx; sy = ly;
      }
      alphaHit._x.clearRect(0, 0, 1, 1);
      alphaHit._x.drawImage(im, Math.floor(sx), Math.floor(sy), 1, 1, 0, 0, 1, 1);
      return alphaHit._x.getImageData(0, 0, 1, 1).data[3] > 10;
    } catch (e) { return false; }
  }
  function hitTestItem(wx, wy) {
    const tol = 2, cands = [];
    for (let i = state.items.length - 1; i >= 0; i--) {
      const it = state.items[i], b = itemBounds(it);
      if (wx >= b.x - tol && wx <= b.x + b.w + tol && wy >= b.y - tol && wy <= b.y + b.h + tol) {
        if (alphaHit(it, wx, wy)) return it;
        cands.push(it);
      }
    }
    return cands[0] || null;
  }

  // =====================================================================
  // 6) GEÇMİŞ (UNDO / REDO)
  // =====================================================================
  function capture() { return JSON.stringify({ rooms: state.rooms, items: state.items, staff: state.staff, f: Array.from(MAP.f), w: Array.from(MAP.w), d: Array.from(MAP.d) }); }
  function pushHistory() {
    state.loadInfo = '';
    state.undo.push(capture()); if (state.undo.length > 80) state.undo.shift();
    state.redo.length = 0; updateHistoryButtons();
  }
  function restoreSnap(txt) {
    const o = JSON.parse(txt);
    state.rooms = o.rooms; state.items = o.items; state.staff = o.staff;
    MAP.f.set(o.f); MAP.w.set(o.w); MAP.d.set(o.d);
    state.selected = null; state.selectedRoomId = null; state.roomDraft = null;
    mapDirty = true; afterDataChange();
  }
  function undo() { if (!state.undo.length) return; state.redo.push(capture()); restoreSnap(state.undo.pop()); updateHistoryButtons(); setStatus('Geri alındı.'); }
  function redo() { if (!state.redo.length) return; state.undo.push(capture()); restoreSnap(state.redo.pop()); updateHistoryButtons(); setStatus('İleri alındı.'); }
  function updateHistoryButtons() { $('undo').disabled = !state.undo.length; $('redo').disabled = !state.redo.length; }

  // =====================================================================
  // 7) ÇİZİM
  // =====================================================================
  const WALL_LINE = '#2c3447', WALL_FILL = '#eef1f4', WALL_HI = '#ffffff', WALL_LOW = '#ccd4dd';
  function resize() {
    const r = wrap.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1); state.dpr = dpr;
    const cssW = Math.max(120, Math.floor(r.width)), cssH = Math.max(120, Math.floor(r.height));
    if (board.width !== Math.round(cssW * dpr) || board.height !== Math.round(cssH * dpr)) {
      board.width = Math.round(cssW * dpr); board.height = Math.round(cssH * dpr);
    }
    board.style.width = cssW + 'px'; board.style.height = cssH + 'px';
    if (!state.userZoom) fitView(); else { clampPan(); updateZoomLabel(); requestDraw(); }
  }
  function fitView() {
    const bw = board.width, bh = board.height;
    state.zoom = Math.min(bw / W, bh / H) * 0.965;
    state.panX = (bw - W * state.zoom) / 2; state.panY = (bh - H * state.zoom) / 2;
    state.userZoom = false; updateZoomLabel(); requestDraw();
  }
  function updateZoomLabel() { const pct = Math.round((state.zoom / state.dpr) * 100); $('zoom-label').textContent = pct + '%'; }
  function clampPan() {
    const bw = board.width, bh = board.height, mw = W * state.zoom, mh = H * state.zoom, pad = 48 * state.dpr;
    let loX = pad - mw, hiX = bw - pad; if (loX > hiX) { loX = hiX = (bw - mw) / 2; }
    let loY = pad - mh, hiY = bh - pad; if (loY > hiY) { loY = hiY = (bh - mh) / 2; }
    state.panX = clamp(state.panX, loX, hiX); state.panY = clamp(state.panY, loY, hiY);
  }
  function toWorld(clientX, clientY) {
    const r = board.getBoundingClientRect(), dpr = state.dpr;
    const mx = (clientX - r.left) * dpr, my = (clientY - r.top) * dpr;
    return { mx, my, wx: (mx - state.panX) / state.zoom, wy: (my - state.panY) / state.zoom };
  }
  let queued = false;
  function requestDraw() { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; draw(); }); }

  // --- harita katmanı (zemin + duvar + kapı + oda etiketleri) ---
  function edgeLine(tx, ty, side) { // kenarın dünya koordinatları: {x,y,x2,y2,horiz}
    const x = tx * TILE, y = ty * TILE;
    if (side === 'N') return { x, y, x2: x + TILE, y2: y, horiz: true };
    if (side === 'S') return { x, y: y + TILE, x2: x + TILE, y2: y + TILE, horiz: true };
    if (side === 'W') return { x, y, x2: x, y2: y + TILE, horiz: false };
    return { x: x + TILE, y, x2: x + TILE, y2: y + TILE, horiz: false };
  }
  function drawWallSeg(t, x, y, horiz) {
    if (horiz) {
      t.fillStyle = WALL_LINE; t.fillRect(x, y - 4, TILE, 8);
      t.fillStyle = WALL_FILL; t.fillRect(x + 1, y - 3, TILE - 2, 6);
      t.fillStyle = WALL_HI; t.fillRect(x + 1, y - 3, TILE - 2, 1);
      t.fillStyle = WALL_LOW; t.fillRect(x + 1, y + 2, TILE - 2, 1);
    } else {
      t.fillStyle = WALL_LINE; t.fillRect(x - 4, y, 8, TILE);
      t.fillStyle = WALL_FILL; t.fillRect(x - 3, y + 1, 6, TILE - 2);
      t.fillStyle = WALL_HI; t.fillRect(x - 3, y + 1, 1, TILE - 2);
      t.fillStyle = WALL_LOW; t.fillRect(x + 2, y + 1, 1, TILE - 2);
    }
  }
  function drawDoorGlyph(t, cx, cy, horiz) { // kapalı kayar çift kanat (oyundaki drawDoor ile aynı görünüm)
    const half = 16;
    const R = (x, y, w, h, c) => { t.fillStyle = c; t.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
    if (horiz) {
      R(cx - half, cy - 5, 32, 1, WALL_LINE); R(cx - half, cy + 4, 32, 1, WALL_LINE);
      const top = cy - 4, bot = cy + 4, lx = cx - half, rx = cx + half - 16;
      R(lx, top, 16, 9, '#2e384c'); R(lx + 1, top + 1, 14, 7, '#b9c7d3'); R(lx + 1, top + 1, 14, 1, '#dde6ec'); R(lx + 1, bot - 2, 14, 2, '#93a5b3'); R(lx + 11, cy - 1, 4, 2, '#3c4a63');
      R(rx, top, 16, 9, '#2e384c'); R(rx, top + 1, 14, 7, '#b9c7d3'); R(rx, top + 1, 14, 1, '#dde6ec'); R(rx, bot - 2, 14, 2, '#93a5b3'); R(rx + 1, cy - 1, 4, 2, '#3c4a63');
    } else {
      R(cx - 5, cy - half, 1, 32, WALL_LINE); R(cx + 4, cy - half, 1, 32, WALL_LINE);
      const ty = cy - half, by = cy + half - 16;
      R(cx - 4, ty, 9, 16, '#2e384c'); R(cx - 3, ty + 1, 7, 14, '#b9c7d3'); R(cx - 3, ty + 1, 1, 14, '#dde6ec'); R(cx + 1, ty + 1, 2, 14, '#93a5b3'); R(cx - 1, ty + 11, 2, 4, '#3c4a63');
      R(cx - 4, by, 9, 16, '#2e384c'); R(cx - 3, by + 1, 7, 14, '#b9c7d3'); R(cx - 3, by + 1, 1, 14, '#dde6ec'); R(cx + 1, by + 1, 2, 14, '#93a5b3'); R(cx - 1, by + 1, 2, 4, '#3c4a63');
    }
  }
  function rebuildMapLayer() {
    const t = mapCtx;
    t.setTransform(1, 0, 0, 1, 0, 0);
    t.clearRect(0, 0, W, H);
    // harita zemini: dış alan (oyunda yerleşik bahçe/otopark çizilir; burada nötr çim tonu)
    t.fillStyle = '#cfdcd4'; t.fillRect(0, 0, W, H);
    for (let ty = 0; ty < ROWS; ty++) for (let tx = 0; tx < COLS; tx++) {
      const i = idx(tx, ty), f = MAP.f[i], x = tx * TILE, y = ty * TILE, st = FLOOR_BY_CODE[f];
      if (st) {
        t.fillStyle = st.color; t.fillRect(x, y, TILE, TILE);
        if (st.kind === 'tile') {
          if (((tx + ty) & 1) === 1) { t.fillStyle = st.alt; t.fillRect(x, y, TILE, TILE); }
          t.globalAlpha = 0.45; t.strokeStyle = st.line; t.strokeRect(x + 0.5, y + 0.5, TILE - 1, TILE - 1); t.globalAlpha = 1;
        } else if (st.kind === 'plank') {
          t.globalAlpha = 0.35; t.fillStyle = st.line; for (let py = 0; py < TILE; py += 8) t.fillRect(x, y + py, TILE, 1); t.globalAlpha = 1;
        } else if (st.kind === 'carpet') {
          t.fillStyle = st.alt; for (let py = 0; py < TILE; py += 8) for (let pxx = 0; pxx < TILE; pxx += 8) if ((((pxx + py) >> 3) + tx + ty) & 1) t.fillRect(x + pxx, y + py, 4, 4);
        } else if (st.kind === 'grass') {
          t.fillStyle = st.alt; t.fillRect(x, y + 16 * ((tx + ty) & 1), 16, 16); t.fillRect(x + 16, y + 16 * (((tx + ty) & 1) ^ 1), 16, 16);
        } else { // asfalt / beton
          if (((tx + ty) & 1) === 1) { t.fillStyle = st.alt; t.fillRect(x, y, TILE, TILE); }
          t.globalAlpha = 0.35; t.strokeStyle = st.line; t.strokeRect(x + 0.5, y + 0.5, TILE - 1, TILE - 1); t.globalAlpha = 1;
        }
        if (f === 5 || st.kind === 'asphalt') { t.globalAlpha = 0.25; t.fillStyle = '#2c2f32'; for (let k = 0; k < 4; k++) t.fillRect(x + ((tx * 13 + ty * 7 + k * 9) % 28) + 2, y + ((tx * 5 + ty * 11 + k * 6) % 28) + 2, 2, 2); t.globalAlpha = 1; }
      }
      // ince karo ızgarası
      t.strokeStyle = 'rgba(20,40,45,0.075)'; t.lineWidth = 1; t.strokeRect(x + 0.5, y + 0.5, TILE - 1, TILE - 1);
    }
    // 4 karo aralıklarla kalın ızgara + koordinat etiketleri
    t.strokeStyle = 'rgba(20,40,45,0.13)'; t.lineWidth = 1; t.beginPath();
    for (let gx = 0; gx <= COLS; gx += 4) { t.moveTo(gx * TILE + 0.5, 0); t.lineTo(gx * TILE + 0.5, H); }
    for (let gy = 0; gy <= ROWS; gy += 4) { t.moveTo(0, gy * TILE + 0.5); t.lineTo(W, gy * TILE + 0.5); }
    t.stroke();
    // kenarlar: her kenar bir kez (N + W tüm karolarda, E son sütunda, S son satırda)
    for (let ty = 0; ty < ROWS; ty++) for (let tx = 0; tx < COLS; tx++) {
      for (const side of ['N', 'W', 'E', 'S']) {
        if (side === 'E' && tx < COLS - 1) continue;
        if (side === 'S' && ty < ROWS - 1) continue;
        const st = edgeStateAt(tx, ty, side); if (st === 'none') continue;
        const g = edgeLine(tx, ty, side);
        if (st === 'wall') drawWallSeg(t, g.x, g.y, g.horiz);
        else drawDoorGlyph(t, (g.x + g.x2) / 2, (g.y + g.y2) / 2, g.horiz);
      }
    }
    // oda etiketleri
    t.textBaseline = 'alphabetic'; t.textAlign = 'left'; t.lineJoin = 'round';
    for (const r of state.rooms) {
      const lx = (r.x + 0.18) * TILE, ly = Math.min(H - 3, (r.y + r.h) * TILE - 5), maxW = Math.max(30, r.w * TILE - 8);
      const fs = r.h < 2.6 ? 8 : 10; t.font = `800 ${fs}px "Segoe UI", Manrope, Arial, sans-serif`;
      t.lineWidth = 3; t.strokeStyle = 'rgba(14,24,32,0.88)'; t.strokeText(r.name, lx, ly, maxW);
      t.fillStyle = '#ffffff'; t.fillText(r.name, lx, ly, maxW);
    }
    // bina dış çerçevesi (x4..28, y2..32) ince ipucu
    t.strokeStyle = 'rgba(18,40,48,0.22)'; t.lineWidth = 1; t.setLineDash([5, 4]); t.strokeRect(4 * TILE + 0.5, 2 * TILE + 0.5, 24 * TILE - 1, 30 * TILE - 1); t.setLineDash([]);
  }

  function drawFixedArchitecturePreview(t) {
    const box = (x, y, w, h, c) => { t.fillStyle = c; t.fillRect(x, y, w, h); };
    const tR = state.rooms.find(r => r.id === 'toilet'), lR = state.rooms.find(r => r.id === 'lifts'), sR = state.rooms.find(r => r.id === 'stairs');
    if (tR) { const n = Math.max(1, Math.min(3, Math.floor((tR.w - 0.5) / 2))); for (let i = 0; i < n; i++) { const x = (tR.x + i * 2) * TILE + 8, y = tR.y * TILE + 14; box(x, y, 44, 46, '#c5d5d4'); box(x + 5, y + 6, 34, 34, '#e5eeee'); box(x + 17, y + 12, 10, 26, '#b7c4c7'); } }
    if (lR) { const n = Math.max(1, Math.min(3, Math.floor((lR.w - 0.5) / 2))); for (let i = 0; i < n; i++) { const x = (lR.x + i * 2) * TILE + 8, y = lR.y * TILE + 14; box(x, y, 46, 42, '#485064'); box(x + 4, y + 4, 38, 34, '#858899'); box(x + 9, y + 9, 28, 24, '#596376'); box(x + 18, y + 12, 7, 18, '#b6bfd0'); } }
    if (sR) { const sx = (sR.x + 1) * TILE + 4, sw = Math.max(TILE, (sR.w - 2) * TILE); for (let i = 0; i < 6; i++) box(sx, sR.y * TILE + 14 + i * 12, sw, 6, i % 2 ? '#9aa6ad' : '#b3bcc2'); }
  }

  function drawPlaceholder(c, it, alpha) {
    const b = itemBounds(it);
    c.save(); if (alpha != null) c.globalAlpha = alpha;
    c.fillStyle = 'rgba(196,84,76,0.16)'; c.fillRect(b.x, b.y, b.w, b.h);
    c.setLineDash([4, 3]); c.lineWidth = 1.5; c.strokeStyle = '#c2544c'; c.strokeRect(b.x + 0.75, b.y + 0.75, Math.max(1, b.w - 1.5), Math.max(1, b.h - 1.5)); c.setLineDash([]);
    c.fillStyle = '#9c3d36'; c.font = '700 8px "Segoe UI", Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    const nm = it.type === 'prop' ? (it.name || '?') : (it.name || it.type || '?');
    c.fillText('görsel yok: ' + nm, b.x + b.w / 2, b.y + b.h / 2, Math.max(70, b.w + 60));
    c.restore();
  }
  function drawOneItem(c, it, alpha) {
    const im = imageFor(it), ok = imgOk(im);
    if (it.type === 'prop') {
      const f = propFrame(it);
      if (f && ok) {
        const ax = f.anchor ? f.anchor.x || 0 : 0, ay = f.anchor ? f.anchor.y || 0 : 0;
        c.save(); if (alpha != null) c.globalAlpha = alpha; c.imageSmoothingEnabled = false;
        c.translate(Math.round((Number(it.tx) || 0) * TILE - ax), Math.round((Number(it.ty) || 0) * TILE - ay));
        const rot = ((Number(it.rot) || 0) % 360 + 360) % 360;
        if (rot) { const cx = f.w / 2, cy = f.h / 2; c.translate(cx, cy); c.rotate(rot * Math.PI / 180); c.translate(-cx, -cy); }
        c.drawImage(im, f.x, f.y, f.w, f.h, 0, 0, f.w, f.h);
        c.restore(); return true;
      }
      drawPlaceholder(c, it, alpha); return false;
    }
    if (ok) {
      const sc = it.type === 'extra' ? extraScale(it) : 1;
      c.save(); if (alpha != null) c.globalAlpha = alpha; c.imageSmoothingEnabled = false;
      c.drawImage(im, 0, 0, im.naturalWidth, im.naturalHeight, Math.round(Number(it.x) || 0), Math.round(Number(it.y) || 0), Math.round(im.naturalWidth * sc), Math.round(im.naturalHeight * sc));
      c.restore(); return true;
    }
    drawPlaceholder(c, it, alpha); return false;
  }
  function drawSelectionOutline(c, it) {
    const b = itemBounds(it);
    c.save();
    c.strokeStyle = '#ffcf4d'; c.lineWidth = 2.5 / Math.max(0.6, state.zoom); c.setLineDash([]);
    c.shadowColor = 'rgba(0,0,0,0.45)'; c.shadowBlur = 4;
    c.strokeRect(b.x - 1, b.y - 1, b.w + 2, b.h + 2);
    c.shadowBlur = 0;
    // köşe tutamaçları
    c.fillStyle = '#ffcf4d';
    const hs = 4 / Math.max(0.6, state.zoom);
    for (const [hx, hy] of [[b.x, b.y], [b.x + b.w, b.y], [b.x, b.y + b.h], [b.x + b.w, b.y + b.h]]) { c.fillRect(hx - hs, hy - hs, hs * 2, hs * 2); }
    c.restore();
  }
  function drawStaffMarkers(c) {
    const byRoom = new Map();
    const ids = new Set(state.rooms.map(r => r.id));
    let fallback = null; for (const r of state.rooms) if (r.id === 'lounge') fallback = r.id; fallback = fallback || (state.rooms[0] && state.rooms[0].id);
    for (const p of state.staff) { const k = ids.has(p.room) ? p.room : fallback; if (!k) continue; if (!byRoom.has(k)) byRoom.set(k, []); byRoom.get(k).push(p); }
    for (const [rid, list] of byRoom) {
      const room = roomById(rid); if (!room) continue;
      const cx = (room.x + room.w / 2) * TILE, cy = (room.y + room.h * 0.40) * TILE;
      const n = list.length, cols = Math.min(4, Math.max(1, Math.ceil(Math.sqrt(n)))), rows = Math.ceil(n / cols), step = 25;
      list.forEach((p, i) => {
        const gx = i % cols, gy = Math.floor(i / cols);
        const x = cx + (gx - (cols - 1) / 2) * step + (rows > 1 && gy % 2 ? 6 : 0), y = cy + (gy - (rows - 1) / 2) * step;
        const r = Math.min(11, 15 / Math.max(1, state.zoom) + 6); // düşük yakınlıkta bile okunur kalsın
        const rad = clamp(r, 7, 13);
        c.save();
        c.beginPath(); c.arc(x, y, rad, 0, Math.PI * 2); c.fillStyle = p.color || '#4ca994'; c.fill();
        c.lineWidth = 2; c.strokeStyle = '#0f1b24'; c.stroke();
        c.fillStyle = '#ffffff'; c.font = `800 ${Math.round(rad * 0.78)}px "Segoe UI", Arial, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(initialsOf(p.name), x, y + 0.5);
        c.restore();
      });
    }
  }
  function drawGhost(c) {
    const h = state.hover; if (!h || !state.asset) return;
    const tmp = makeItemAt(state.asset, h.wx, h.wy);
    drawOneItem(c, tmp, 0.62);
    const b = itemBounds(tmp);
    c.save(); c.strokeStyle = '#12857d'; c.lineWidth = 2 / Math.max(0.6, state.zoom); c.setLineDash([6, 4]);
    c.strokeRect(b.x - 1, b.y - 1, b.w + 2, b.h + 2); c.restore();
  }
  function drawToolHover(c) {
    const h = state.hover; if (!h || state.asset) return;
    const tool = state.tool;
    if (tool === 'floor') {
      const tx = Math.floor(h.wx / TILE), ty = Math.floor(h.wy / TILE); if (!inMap(tx, ty)) return;
      const st = FLOOR_BY_CODE[state.floorCode];
      c.save(); c.globalAlpha = 0.55; c.fillStyle = st ? st.color : '#fff'; c.fillRect(tx * TILE, ty * TILE, TILE, TILE);
      c.globalAlpha = 1; c.strokeStyle = '#0e6f68'; c.lineWidth = 2; c.strokeRect(tx * TILE + 1, ty * TILE + 1, TILE - 2, TILE - 2); c.restore();
    } else if (tool === 'erase') {
      const tx = Math.floor(h.wx / TILE), ty = Math.floor(h.wy / TILE); if (!inMap(tx, ty)) return;
      c.save(); c.fillStyle = 'rgba(190,70,62,0.22)'; c.fillRect(tx * TILE, ty * TILE, TILE, TILE);
      c.strokeStyle = '#b4483f'; c.lineWidth = 2; c.strokeRect(tx * TILE + 1, ty * TILE + 1, TILE - 2, TILE - 2); c.restore();
    } else if (tool === 'wall' || tool === 'door') {
      const eg = edgeAtPoint(h.wx, h.wy); if (!eg) return;
      const g = edgeLine(eg.tx, eg.ty, eg.side), cur = edgeStateAt(eg.tx, eg.ty, eg.side);
      const col = tool === 'door' ? (cur === 'door' ? '#b4483f' : '#e0a21c') : '#0e6f68';
      c.save(); c.strokeStyle = col; c.lineWidth = 5; c.lineCap = 'round'; c.globalAlpha = 0.85;
      c.beginPath(); c.moveTo(g.x, g.y); c.lineTo(g.x2, g.y2); c.stroke(); c.restore();
    } else if (tool === 'room') {
      const tx = Math.floor(h.wx / TILE), ty = Math.floor(h.wy / TILE); if (!inMap(tx, ty)) return;
      c.save(); c.strokeStyle = '#c98a1e'; c.lineWidth = 1.5; c.setLineDash([4, 3]); c.strokeRect(tx * TILE + 1, ty * TILE + 1, TILE - 2, TILE - 2); c.restore();
    }
  }
  function draw() {
    const c = ctx, cw = board.width, ch = board.height;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = '#d5e1de'; c.fillRect(0, 0, cw, ch);
    // harita dışı zemin dokusu (hafif noktalar)
    c.setTransform(state.zoom, 0, 0, state.zoom, state.panX, state.panY);
    c.imageSmoothingEnabled = false;
    // harita gölgesi / çerçevesi
    c.save(); c.shadowColor = 'rgba(12,30,36,0.28)'; c.shadowBlur = 14 / Math.max(0.4, state.zoom); c.shadowOffsetY = 4 / Math.max(0.4, state.zoom);
    c.fillStyle = '#c3d2cb'; c.fillRect(0, 0, W, H); c.restore();
    if (mapDirty) { rebuildMapLayer(); mapDirty = false; }
    c.drawImage(mapLayer, 0, 0);
    drawFixedArchitecturePreview(c);
    // seçili oda çerçevesi
    const sroom = state.selectedRoomId ? roomById(state.selectedRoomId) : null;
    if (sroom) {
      c.save(); c.fillStyle = 'rgba(255,207,77,0.10)'; c.fillRect(sroom.x * TILE, sroom.y * TILE, sroom.w * TILE, sroom.h * TILE);
      c.strokeStyle = '#ffb81f'; c.lineWidth = 2.5 / Math.max(0.6, state.zoom); c.setLineDash([9, 5]);
      c.strokeRect(sroom.x * TILE + 1, sroom.y * TILE + 1, sroom.w * TILE - 2, sroom.h * TILE - 2); c.setLineDash([]);
      // köşe tutamaçları
      c.fillStyle = '#ffb81f'; const hs = 5 / Math.max(0.6, state.zoom);
      for (const [hx, hy] of [[sroom.x, sroom.y], [sroom.x + sroom.w, sroom.y], [sroom.x, sroom.y + sroom.h], [sroom.x + sroom.w, sroom.y + sroom.h]].map(([a, b]) => [a * TILE, b * TILE])) c.fillRect(hx - hs, hy - hs, hs * 2, hs * 2);
      c.restore();
    }
    // eşyalar (sıra = çizim sırası)
    for (const it of state.items) drawOneItem(c, it, null);
    if (state.selected && state.items.indexOf(state.selected) >= 0) drawSelectionOutline(c, state.selected);
    drawStaffMarkers(c);
    drawGhost(c);
    drawToolHover(c);
    // oda çizim önizlemesi
    if (state.roomDraft && state.drag && state.drag.mode === 'room') {
      const rd = state.roomDraft, x = Math.min(rd.x0, rd.x1), y = Math.min(rd.y0, rd.y1), w = Math.abs(rd.x1 - rd.x0) + 1, h = Math.abs(rd.y1 - rd.y0) + 1;
      c.save(); c.fillStyle = 'rgba(18,133,125,0.20)'; c.fillRect(x * TILE, y * TILE, w * TILE, h * TILE);
      c.strokeStyle = '#0c6d66'; c.lineWidth = 2.5 / Math.max(0.6, state.zoom); c.setLineDash([8, 5]); c.strokeRect(x * TILE + 1, y * TILE + 1, w * TILE - 2, h * TILE - 2); c.setLineDash([]);
      c.fillStyle = '#0c4f4a'; c.font = '700 11px "Segoe UI", Arial, sans-serif'; c.textAlign = 'left'; c.textBaseline = 'top'; c.fillText(`${w} × ${h} karo`, x * TILE + 5, y * TILE + 4);
      c.restore();
    }
    // harita çerçevesi
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.strokeStyle = 'rgba(20,44,52,0.55)'; c.lineWidth = 1.5;
    c.strokeRect(Math.round(state.panX) - 0.5, Math.round(state.panY) - 0.5, Math.round(W * state.zoom) + 1, Math.round(H * state.zoom) + 1);
  }

  // =====================================================================
  // 8) KULLANICI ARAYÜZÜ: LİSTELER, PANELLER, PALET
  // =====================================================================
  function setStatus(text) { const el = $('status-bar'); if (el) el.textContent = text; }
  function updateHint() {
    const el = $('hint'); if (!el) return;
    if (state.asset) { el.textContent = `Yerleştirme: ${assetLabel(state.asset)} — haritaya tıkla (art arda ekleyebilirsin). Bitirmek: Esc / sağ tık · Taşı: Seç aracı`; return; }
    const hints = {
      select: 'Seç / Taşı: eşyayı sürükle · boş alanı sürükle = kaydır · oda içine tıkla = odayı seç · tekerlek = yakınlaştır',
      floor: 'Zemin: haritaya tıkla ya da sürükle · zemin türünü soldan seç · sağ tık = eşya sil',
      wall: 'Duvar: karonun kenarına tıkla / sürükle · boşluk veya Shift + sürükle = kaydır',
      door: 'Kapı: karonun kenarına tıkla (mevcut kapıya tekrar tıklamak kaldırır) · oyunda yaklaşan personelce açılır',
      room: 'Oda: dikdörtgen sürükle → ad gir; zemin ve kenar duvarları otomatik eklenir. Kapıyı sonra Kapı aracıyla koy.',
      erase: 'Sil: karonun zeminini ve dört kenarını temizler · eşya silmek için Seç aracı + Delete ya da sağ tık'
    };
    el.textContent = hints[state.tool] || '';
  }
  function updateCursor() {
    let cur = 'default';
    if (state.panning) cur = 'grabbing';
    else if (state.spaceDown) cur = 'grab';
    else if (state.asset || ['floor', 'wall', 'door', 'room', 'erase'].indexOf(state.tool) >= 0) cur = 'crosshair';
    board.style.cursor = cur;
  }
  function renderFloorTypes() {
    const wrapEl = $('floor-types'); wrapEl.innerHTML = '';
    FLOORS.forEach(t => {
      const b = document.createElement('button'); b.type = 'button';
      b.className = 'floor-type' + (t.code === state.floorCode ? ' active' : '');
      b.title = `${t.name} (kod ${t.code})`;
      const ic = document.createElement('i'); ic.style.background = t.color; b.append(ic, document.createTextNode(t.name));
      b.onclick = () => { state.floorCode = t.code; renderFloorTypes(); updateHint(); requestDraw(); };
      wrapEl.append(b);
    });
  }
  function renderRooms() {
    const list = $('room-list'); list.innerHTML = '';
    $('room-count').textContent = state.rooms.length ? `${state.rooms.length} oda` : '';
    if (!state.rooms.length) { const n = document.createElement('div'); n.className = 'empty-note'; n.textContent = 'Henüz oda yok. Oda aracıyla dikdörtgen çiz ya da "Güncel Harita" ile başla.'; list.append(n); return; }
    state.rooms.forEach(r => {
      const cnt = state.staff.filter(c => c.room === r.id).length;
      const d = document.createElement('div'); d.className = 'room-entry' + (state.selectedRoomId === r.id ? ' active' : ''); d.dataset.roomId = r.id;
      d.title = `${r.name} — x:${r.x} y:${r.y} w:${r.w} h:${r.h}`;
      const nm = document.createElement('span'); nm.className = 'room-name'; nm.textContent = r.name;
      const sz = document.createElement('span'); sz.className = 'room-size'; sz.textContent = `${Math.round(r.w * 10) / 10}×${Math.round(r.h * 10) / 10}`;
      d.append(nm, sz);
      if (cnt) { const cs = document.createElement('span'); cs.className = 'room-staff'; cs.textContent = `👤${cnt}`; cs.title = `${cnt} karakter bu odada`; d.append(cs); }
      const ren = document.createElement('button'); ren.type = 'button'; ren.textContent = '✎'; ren.title = 'Odayı yeniden adlandır';
      ren.onclick = e => { e.stopPropagation(); renameRoom(r.id); };
      const del = document.createElement('button'); del.type = 'button'; del.className = 'del'; del.textContent = '✕'; del.title = 'Odayı sil';
      del.onclick = e => { e.stopPropagation(); deleteRoom(r.id); };
      d.append(ren, del);
      d.onclick = () => { state.selectedRoomId = r.id; state.selected = null; syncRoomListActive(); updateSelectionPanel(); requestDraw(); };
      list.append(d);
    });
  }
  function syncRoomListActive() { document.querySelectorAll('.room-entry').forEach(el => el.classList.toggle('active', el.dataset.roomId === state.selectedRoomId)); }
  function renameRoom(id) {
    const r = roomById(id); if (!r) return;
    const name = window.prompt('Odanın yeni adı:', r.name); if (name == null) return;
    const v = name.trim(); if (!v || v === r.name) return;
    pushHistory(); r.name = v; mapDirty = true; afterDataChange(); setStatus(`Oda adı güncellendi: ${v}`);
  }
  function deleteRoom(id) {
    const i = state.rooms.findIndex(r => r.id === id); if (i < 0) return;
    if (state.rooms.length <= 1) { alert('En az bir oda kalmalı.'); return; }
    const r = state.rooms[i], cnt = state.staff.filter(c => c.room === r.id).length;
    if (!window.confirm(`"${r.name}" odası silinsin mi?` + (cnt ? `\nBu odadaki ${cnt} karakter ilk odaya taşınacak.` : '') + '\n(Zemin/duvar çizimleri haritada kalır; onları Sil aracıyla temizleyebilirsin.)')) return;
    pushHistory(); state.rooms.splice(i, 1);
    const first = state.rooms[0].id; state.staff.forEach(c => { if (c.room === r.id) c.room = first; });
    if (state.selectedRoomId === r.id) state.selectedRoomId = null;
    mapDirty = true; afterDataChange(); setStatus(`Oda silindi: ${r.name}`);
  }
  function renderRoomSelect() {
    const sel = $('char-room'); if (!sel) return;
    const cur = sel.value;
    sel.innerHTML = '';
    if (!state.rooms.length) { const o = document.createElement('option'); o.value = ''; o.textContent = 'Önce bir oda ekleyin'; sel.append(o); return; }
    for (const r of state.rooms) { const o = document.createElement('option'); o.value = r.id; o.textContent = r.name; sel.append(o); }
    if (state.rooms.some(r => r.id === cur)) sel.value = cur;
  }
  function buildCharSheetOptions() {
    const sel = $('char-sheet'); sel.innerHTML = '';
    for (const cs of CHAR_SHEETS) { const o = document.createElement('option'); o.value = cs.src; o.textContent = cs.label; sel.append(o); }
    const cur = document.createElement('option'); cur.value = '__custom__'; cur.textContent = 'Yüklenen özel görsel'; cur.hidden = true; sel.append(cur);
  }
  function paintAvatar(cv, src, color, name) {
    const g = cv.getContext('2d'), S = cv.width;
    g.clearRect(0, 0, S, S);
    const im = src ? charImg(src) : null;
    if (imgOk(im)) {
      g.imageSmoothingEnabled = false; g.fillStyle = '#e9f1ef'; g.fillRect(0, 0, S, S);
      if (im.naturalWidth >= 128 && im.naturalHeight >= 128) { // 4x4 (veya 30x4) karakter sayfası: ilk kare
        const cs = Math.floor(Math.min(im.naturalWidth / 4, im.naturalHeight / 4));
        g.drawImage(im, 0, 0, cs, cs, 0, 0, S, S);
      } else {
        const k = Math.min(S / im.naturalWidth, S / im.naturalHeight), w = Math.max(1, Math.round(im.naturalWidth * k)), h = Math.max(1, Math.round(im.naturalHeight * k));
        g.drawImage(im, (S - w) / 2, (S - h) / 2, w, h);
      }
      return;
    }
    g.fillStyle = color || '#4ca994'; g.fillRect(0, 0, S, S);
    g.fillStyle = '#fff'; g.font = `800 ${Math.round(S * 0.42)}px "Segoe UI", Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(initialsOf(name || '?'), S / 2, S / 2 + 1);
  }
  function renderStaff() {
    const list = $('char-list'); list.innerHTML = '';
    $('char-count').textContent = state.staff.length ? `${state.staff.length} karakter` : '';
    if (!state.staff.length) { const n = document.createElement('div'); n.className = 'empty-note'; n.textContent = 'Karakter yok. Yukarıdaki formla ekleyebilirsin (boş bırakılırsa oyun yerleşik ekibi kullanır).'; list.append(n); return; }
    state.staff.forEach((p, i) => {
      const d = document.createElement('div'); d.className = 'char-entry';
      const cv = document.createElement('canvas'); cv.className = 'char-pic'; cv.width = cv.height = 30; paintAvatar(cv, p.image, p.color, p.name);
      if (p.image) { const im = charImg(p.image); if (im && !im.complete) im.addEventListener('load', () => paintAvatar(cv, p.image, p.color, p.name), { once: true }); }
      const info = document.createElement('div'); info.className = 'char-info';
      const b = document.createElement('b'); b.textContent = p.name;
      const sm = document.createElement('small'); sm.textContent = `${p.role} · ${roomName(p.room)}`;
      info.append(b, sm);
      const dot = document.createElement('i'); dot.className = 'dot'; dot.style.background = p.color || '#4ca994'; dot.title = 'Renk';
      const del = document.createElement('button'); del.type = 'button'; del.textContent = '✕'; del.title = 'Karakteri sil';
      del.onclick = () => deleteStaff(i);
      d.append(cv, info, dot, del); list.append(d);
    });
  }
  function deleteStaff(i) {
    const p = state.staff[i]; if (!p) return;
    pushHistory(); state.staff.splice(i, 1); renderStaff(); renderRooms(); renderRoomSelect(); renderSummary(); requestDraw();
    setStatus(state.staff.length ? `Karakter silindi: ${p.name}` : 'Tüm karakterler silindi; oyun yerleşik ekibi kullanacak.');
  }

  // --- seçim paneli ---
  let bindToken = 0;
  function fmtNum(v) { return String(Math.round((Number(v) || 0) * 100) / 100); }
  function updateSelectionPanel() {
    const box = $('selection'); const token = ++bindToken;
    const it = state.selected, room = state.selectedRoomId ? roomById(state.selectedRoomId) : null;
    if (it) {
      box.className = 'selection';
      const typeNames = { sprite: 'Sprite', extra: 'Ekstra görsel', seq: 'Animasyon', prop: 'Atlas objesi', custom: 'Yüklenen görsel' };
      const im = imageFor(it), ok = imgOk(im), b = itemBounds(it);
      let html = `<div class="sel-title"><span class="badge">${esc(typeNames[it.type] || it.type || 'Eşya')}</span></div>`;
      html += `<div class="sel-name">${esc(it.type === 'prop' ? `${it.atlas} · ${it.name}` : (it.name || ''))}</div>`;
      if (!ok) html += `<div class="sel-warn">Bu görselin dosyası bulunamadı; oyunda da görünmez. Silmen ya da başka bir varlıkla değiştirmen önerilir.</div>`;
      if (it.type === 'prop') {
        html += `<div class="prop-grid"><label for="sel-tx">Karo X</label><input id="sel-tx" type="number" step="0.5" value="${fmtNum(it.tx)}" /><label for="sel-ty">Karo Y</label><input id="sel-ty" type="number" step="0.5" value="${fmtNum(it.ty)}" /><label for="sel-rot">Açı</label><select id="sel-rot">${[0, 90, 180, 270].map(a => `<option value="${a}"${((Number(it.rot) || 0) % 360 + 360) % 360 === a ? ' selected' : ''}>${a}°</option>`).join('')}</select></div>`;
        html += `<div class="sel-meta">Tutamaç: (${Math.round((Number(it.tx) || 0) * TILE)}, ${Math.round((Number(it.ty) || 0) * TILE)}) px · Görsel kutusu: ${b.w}×${b.h} px<br/>R tuşu 90° döndürür · oklar 8 px kaydırır (Shift: 32 px)</div>`;
      } else {
        html += `<div class="prop-grid"><label for="sel-x">X (px)</label><input id="sel-x" type="number" step="8" value="${Math.round(Number(it.x) || 0)}" /><label for="sel-y">Y (px)</label><input id="sel-y" type="number" step="8" value="${Math.round(Number(it.y) || 0)}" /></div>`;
        if (it.type === 'extra') html += `<div class="prop-grid"><label for="sel-scale">Ölçek</label><input id="sel-scale" type="number" step="0.1" min="0.2" max="5" value="${extraScale(it)}" /></div>`;
        html += `<div class="sel-meta">Boyut: ${b.w}×${b.h} px · konum sol-üst köşe (8 px ızgarasına yuvarlanır)<br/>Oklar 8 px kaydırır (Shift: 32 px) · Ctrl+D kopyalar</div>`;
      }
      box.innerHTML = html;
      const on = (id, ev, fn) => { const el = $(id); if (el) el.addEventListener(ev, () => { if (token !== bindToken) return; fn(el); }); };
      if (it.type === 'prop') {
        on('sel-tx', 'change', el => { const v = parseFloat(el.value); if (!Number.isFinite(v)) { updateSelectionPanel(); return; } pushHistory(); it.tx = v; clampProp(it); updateSelectionPanel(); requestDraw(); renderSummary(); });
        on('sel-ty', 'change', el => { const v = parseFloat(el.value); if (!Number.isFinite(v)) { updateSelectionPanel(); return; } pushHistory(); it.ty = v; clampProp(it); updateSelectionPanel(); requestDraw(); renderSummary(); });
        on('sel-rot', 'change', el => { pushHistory(); it.rot = ((parseInt(el.value, 10) || 0) % 360 + 360) % 360; clampProp(it); updateSelectionPanel(); requestDraw(); });
      } else {
        on('sel-x', 'change', el => { const v = parseFloat(el.value); if (!Number.isFinite(v)) { updateSelectionPanel(); return; } pushHistory(); it.x = v; clampLinear(it); updateSelectionPanel(); requestDraw(); renderSummary(); });
        on('sel-y', 'change', el => { const v = parseFloat(el.value); if (!Number.isFinite(v)) { updateSelectionPanel(); return; } pushHistory(); it.y = v; clampLinear(it); updateSelectionPanel(); requestDraw(); renderSummary(); });
        if (it.type === 'extra') on('sel-scale', 'change', el => { const v = parseFloat(el.value); if (!Number.isFinite(v)) { updateSelectionPanel(); return; } pushHistory(); it.sc = clamp(Math.round(v * 100) / 100, 0.2, 5); clampLinear(it); updateSelectionPanel(); requestDraw(); });
      }
    } else if (room) {
      box.className = 'selection';
      box.innerHTML = `<div class="sel-title"><span class="badge room">Oda</span></div>` +
        `<div class="prop-grid"><label for="room-name">Ad</label><input id="room-name" type="text" value="${esc(room.name)}" /></div>` +
        `<div class="prop-grid"><label for="room-x">X (karo)</label><input id="room-x" type="number" step="0.5" value="${fmtNum(room.x)}" /><label for="room-y">Y (karo)</label><input id="room-y" type="number" step="0.5" value="${fmtNum(room.y)}" /></div>` +
        `<div class="prop-grid"><label for="room-w">Genişlik</label><input id="room-w" type="number" step="0.5" min="0.5" value="${fmtNum(room.w)}" /><label for="room-h">Yükseklik</label><input id="room-h" type="number" step="0.5" min="0.5" value="${fmtNum(room.h)}" /></div>` +
        `<div class="sel-meta">Oda kaydı: oyunda etiket, karakterlerin başlangıç odası ve kapı yönlendirmesi bu dikdörtgenden hesaplanır. Zemin ve duvarlar harita araçlarıyla çizilir (oda aracıyla yeni oda çizersen ikisi otomatik eklenir).</div>`;
      const on = (id, ev, fn) => { const el = $(id); if (el) el.addEventListener(ev, () => { if (token !== bindToken) return; fn(el); }); };
      on('room-name', 'change', el => { const v = el.value.trim(); if (!v || v === room.name) { updateSelectionPanel(); return; } pushHistory(); room.name = v; mapDirty = true; afterDataChange(); setStatus(`Oda adı güncellendi: ${v}`); });
      const geo = (id, key, min) => on(id, 'change', el => {
        const v = parseFloat(el.value); if (!Number.isFinite(v) || (min != null && v < min)) { updateSelectionPanel(); return; }
        pushHistory(); room[key] = v; mapDirty = true; renderRooms(); updateSelectionPanel(); requestDraw(); renderSummary();
      });
      geo('room-x', 'x'); geo('room-y', 'y'); geo('room-w', 'w', 0.5); geo('room-h', 'h', 0.5);
    } else {
      box.className = 'selection empty'; box.textContent = 'Bir eşya ya da oda seçilmedi. Eşya seçmek için Seç aracıyla üzerine tıkla; oda seçmek için odanın içine tıkla ya da soldaki listeden seç.';
    }
    updateArrangeButtons();
  }
  function updateArrangeButtons() {
    const it = state.selected, has = !!it, prop = has && it.type === 'prop';
    $('rot-left').disabled = !prop; $('rot-right').disabled = !prop;
    ['bring-front', 'send-back', 'duplicate', 'remove'].forEach(id => { $(id).disabled = !has; });
  }
  function renderSummary() {
    const by = { sprite: 0, extra: 0, prop: 0, seq: 0, custom: 0 };
    state.items.forEach(it => { if (by[it.type] != null) by[it.type]++; });
    const parts = [];
    ['sprite', 'extra', 'prop', 'seq', 'custom'].forEach(k => { if (by[k]) parts.push(`${k === 'sprite' ? 'sprite' : k === 'extra' ? 'ekstra' : k === 'prop' ? 'atlas' : k === 'seq' ? 'animasyon' : 'yüklenen'} ${by[k]}`); });
    let storeTxt = '<span class="store-off">tarayıcı önizlemesi yok</span>';
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) { const p = JSON.parse(raw); const t = p && p.savedAt ? new Date(p.savedAt).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : ''; storeTxt = `<span class="store-ok">tarayıcı önizlemesi kayıtlı${t ? ' · ' + esc(t) : ''}</span>`; }
    } catch (e) { storeTxt = '<span class="store-off">tarayıcı kaydı okunamadı</span>'; }
    $('summary').innerHTML =
      `<div>Eşya: <b>${state.items.length}</b>${parts.length ? ' <span style="color:#829899">(' + parts.join(', ') + ')</span>' : ''}</div>` +
      `<div>Oda: <b>${state.rooms.length}</b> · Karakter: <b>${state.staff.length}</b></div>` +
      `<div>Harita: <b>32×42</b> karo · ${W}×${H} px</div>` +
      `<div style="margin-top:4px">${storeTxt}</div>` +
      (state.loadInfo ? `<div style="color:#829899">${esc(state.loadInfo)}</div>` : '');
  }

  // --- palet ---
  const paletteEntries = []; // {asset, btn, group, hay}
  function assetMatchesQuery(a, q) {
    if (!q) return true;
    const hay = trLower(assetLabel(a) + ' ' + (a.atlas || '') + ' ' + (a.name || '') + ' ' + (a.type || ''));
    return q.split(/\s+/).every(w => hay.indexOf(w) >= 0);
  }
  function paintThumb(cv, info) {
    const g = cv.getContext('2d'), S = cv.width;
    g.clearRect(0, 0, S, S); g.imageSmoothingEnabled = false;
    const im = info.im;
    if (!imgOk(im)) {
      g.strokeStyle = '#d6968f'; g.lineWidth = 1.5; g.setLineDash([3, 2]); g.strokeRect(3.5, 3.5, S - 7, S - 7); g.setLineDash([]);
      g.fillStyle = '#c06860'; g.font = '800 15px "Segoe UI", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', S / 2, S / 2 + 1);
      return false;
    }
    const sw = info.sw || im.naturalWidth, sh = info.sh || im.naturalHeight;
    const k = Math.min((S - 6) / sw, (S - 6) / sh, 4), w = Math.max(1, Math.round(sw * k)), h = Math.max(1, Math.round(sh * k));
    g.drawImage(im, info.sx, info.sy, sw, sh, Math.floor((S - w) / 2), Math.floor((S - h) / 2), w, h);
    return true;
  }
  function addPaletteButton(container, asset, group, label) {
    const info = assetImageInfo(asset), has = imgOk(info.im);
    const b = document.createElement('button'); b.type = 'button'; b.className = 'asset' + (has ? '' : ' missing'); b.title = label + (has ? '' : ' — görsel dosyası bulunamadı (oyunda görünmez)');
    const cv = document.createElement('canvas'); cv.width = cv.height = 44; paintThumb(cv, info); b.append(cv);
      const em = document.createElement('em'); em.textContent = label; b.append(em);
    b.addEventListener('click', () => toggleAsset(asset, b));
    container.append(b);
    paletteEntries.push({ asset, btn: b, group, hay: trLower(assetLabel(asset) + ' ' + (asset.atlas || '') + ' ' + (asset.name || '') + ' ' + (asset.type || '')) });
  }
  function buildPalette() {
    const pal = $('palette'); pal.innerHTML = ''; paletteEntries.length = 0;
    const mk = (title, group) => { const g = document.createElement('div'); g.className = 'group'; g.dataset.group = group; const h = document.createElement('h3'); h.textContent = title; g.append(h); const items = document.createElement('div'); items.className = 'items'; g.append(items); pal.append(g); return items; };
    // objeler (objects) — sprite anahtarı; sprites ile aynı isimliler tekrar eklenmez
    const seenSprite = new Set();
    const og = mk('Objeler · objects', 'objects');
    for (const n of OBJECTS) { if (seenSprite.has(n)) continue; seenSprite.add(n); addPaletteButton(og, { type: 'sprite', name: n }, 'objects', n); }
    const sg = mk('Sprite\'lar · sprites', 'sprites');
    for (const n of SPRITES) { if (seenSprite.has(n)) continue; seenSprite.add(n); addPaletteButton(sg, { type: 'sprite', name: n }, 'sprites', n); }
    const eg = mk('Ekstralar · extra (tıbbi, mobilya, dekor)', 'extra');
    for (const n of EXTRA_NAMES) addPaletteButton(eg, { type: 'extra', name: n }, 'extra', n);
    const dg = mk('Büfe / İçecekler · sprites', 'drinks');
    for (const n of DRINKS) addPaletteButton(dg, { type: 'extra', name: n }, 'drinks', n);
    for (const [atlas, data] of Object.entries(META.atlases || {})) {
      const frames = Object.keys((data && data.frames) || {});
      if (!frames.length) continue;
      const ag = mk('Atlas · ' + atlas, 'props');
      for (const fname of frames) addPaletteButton(ag, { type: 'prop', atlas, name: fname }, 'props', String(fname).replace(/_/g, ' '));
    }
    const qg = mk('Animasyonlar (oyunda canlı oynar)', 'seq');
    for (const sq of SEQS) addPaletteButton(qg, { type: 'seq', name: sq.key }, 'seq', sq.key);
    if (customAssetsList.length) {
      const cg = mk('Yüklenenler · senin görsellerin', 'custom');
      for (const ca of customAssetsList) addPaletteButton(cg, { type: 'custom', name: ca.name, src: ca.src }, 'custom', ca.name);
    }
    // seçili varlığın vurgusunu koru
    if (state.asset) {
      const sel = paletteEntries.find(e => e.asset.type === state.asset.type && e.asset.name === state.asset.name && (e.asset.atlas || '') === (state.asset.atlas || '') && (e.asset.src || '') === (state.asset.src || ''));
      if (sel) sel.btn.classList.add('selected');
    }
    // grup çipleri
    const chips = $('palette-groups'); chips.innerHTML = '';
    PALETTE_GROUPS.forEach(g => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'chip' + (state.paletteGroup === g.id ? ' active' : ''); b.textContent = g.label; b.dataset.group = g.id;
      b.onclick = () => { state.paletteGroup = g.id; chips.querySelectorAll('.chip').forEach(c => c.classList.toggle('active', c.dataset.group === g.id)); applyPaletteFilter(); };
      chips.append(b);
    });
    applyPaletteFilter();
  }
  function applyPaletteFilter() {
    const q = trLower(state.paletteQuery.trim()), grp = state.paletteGroup;
    let shown = 0;
    const groupVisible = {};
    for (const e of paletteEntries) {
      const ok = (grp === 'all' || e.group === grp) && assetMatchesQuery(e.asset, q);
      e.btn.classList.toggle('hidden', !ok);
      if (ok) { shown++; groupVisible[e.group] = true; }
    }
    document.querySelectorAll('#palette .group').forEach(g => g.classList.toggle('hidden', !groupVisible[g.dataset.group]));
    const customBtn = $('asset-clear'); if (customBtn) customBtn.disabled = !state.asset;
    $('asset-count').textContent = q || grp !== 'all' ? `${shown} / ${paletteEntries.length} varlık` : `${paletteEntries.length} varlık · ara veya grup seç`;
  }
  function toggleAsset(asset, btn) {
    const same = state.asset && state.asset.type === asset.type && state.asset.name === asset.name && (state.asset.atlas || '') === (asset.atlas || '');
    if (same) { clearAsset(); return; }
    state.asset = asset; state.selectedRoomId = null;
    document.querySelectorAll('.asset.selected').forEach(x => x.classList.remove('selected'));
    btn.classList.add('selected');
    document.querySelectorAll('.tool').forEach(x => x.classList.remove('active'));
    $('asset-clear').disabled = false;
    updateHint(); updateCursor(); requestDraw();
    const info = assetImageInfo(asset);
    setStatus(imgOk(info.im) ? `Varlık seçildi: ${assetLabel(asset)} — haritaya tıklayarak yerleştir.` : `UYARI: ${assetLabel(asset)} görseli bulunamadı; yerleştirirsen oyunda görünmez.`);
  }
  function clearAssetSelectionUI() { document.querySelectorAll('.asset.selected').forEach(x => x.classList.remove('selected')); const b = $('asset-clear'); if (b) b.disabled = true; }
  function clearAsset() {
    state.asset = null; clearAssetSelectionUI();
    if (state.tool !== 'select') { const tb = document.querySelector(`.tool[data-tool="${state.tool}"]`); if (tb) tb.classList.add('active'); }
    updateHint(); updateCursor(); requestDraw(); applyPaletteFilter();
  }
  function addCustomAsset(name, src) {
    if (!customAssetsList.some(c => c.src === src)) customAssetsList.push({ name, src });
    if (!customImgs.has(src)) {
      const im = new Image(); im._custom = true;
      im.onload = () => { buildPalette(); requestDraw(); };
      im.src = src; customImgs.set(src, im);
    }
    if (!imgs['custom:' + src]) imgs['custom:' + src] = customImgs.get(src);
    buildPalette();
  }

  // =====================================================================
  // 9) VERİ DEĞİŞİKLİKLERİ SONRASI SENKRONİZASYON
  // =====================================================================
  function afterDataChange() {
    // seçim geçerliliği
    if (state.selected && state.items.indexOf(state.selected) < 0) state.selected = null;
    if (state.selectedRoomId && !roomById(state.selectedRoomId)) state.selectedRoomId = null;
    mapDirty = true;
    renderRooms(); renderRoomSelect(); renderStaff(); updateSelectionPanel(); renderSummary(); updateHistoryButtons(); applyPaletteFilter(); updateHint(); updateCursor();
    requestDraw();
  }

  // =====================================================================
  // 10) EŞYA İŞLEMLERİ
  // =====================================================================
  function removeSelected() {
    if (state.selected) {
      const it = state.selected, i = state.items.indexOf(it); if (i < 0) return;
      pushHistory(); state.items.splice(i, 1); state.selected = null; afterDataChange(); setStatus(`Eşya silindi: ${it.name || it.type}`);
    } else if (state.selectedRoomId) { deleteRoom(state.selectedRoomId); }
  }
  function rotateSelected(delta) {
    const it = state.selected; if (!it || it.type !== 'prop') return;
    pushHistory(); it.rot = (((Number(it.rot) || 0) + delta) % 360 + 360) % 360; clampProp(it); updateSelectionPanel(); requestDraw(); setStatus(`Döndürüldü: ${it.rot}°`);
  }
  function bringToFront() { const it = state.selected; if (!it) return; const i = state.items.indexOf(it); if (i < 0 || i === state.items.length - 1) return; pushHistory(); state.items.splice(i, 1); state.items.push(it); requestDraw(); setStatus('Öne getirildi.'); }
  function sendToBack() { const it = state.selected; if (!it) return; const i = state.items.indexOf(it); if (i <= 0) return; pushHistory(); state.items.splice(i, 1); state.items.unshift(it); requestDraw(); setStatus('Arkaya gönderildi.'); }
  function duplicateSelected() {
    const it = state.selected; if (!it) return;
    pushHistory(); const copy = JSON.parse(JSON.stringify(it));
    if (copy.type === 'prop') { copy.tx = (Number(copy.tx) || 0) + 1; copy.ty = (Number(copy.ty) || 0) + 1; clampProp(copy); }
    else { copy.x = (Number(copy.x) || 0) + 16; copy.y = (Number(copy.y) || 0) + 16; clampLinear(copy); }
    state.items.push(copy); state.selected = copy; afterDataChange(); setStatus('Kopyalandı.');
  }
  function nudgeSelected(dx, dy) {
    const it = state.selected; if (!it) return;
    pushHistory(); // geri alma noktası: hareketten önceki hâl
    if (it.type === 'prop') { it.tx = (Number(it.tx) || 0) + dx / TILE; it.ty = (Number(it.ty) || 0) + dy / TILE; clampProp(it); }
    else { it.x = (Number(it.x) || 0) + dx; it.y = (Number(it.y) || 0) + dy; clampLinear(it); }
    requestDraw();
    // panel alanlarını yeniden kurmadan yalnızca değerleri tazele
    const sx = $('sel-x'), sy = $('sel-y'), stx = $('sel-tx'), sty = $('sel-ty');
    if (sx) sx.value = Math.round(Number(it.x) || 0); if (sy) sy.value = Math.round(Number(it.y) || 0);
    if (stx) stx.value = fmtNum(it.tx); if (sty) sty.value = fmtNum(it.ty);
  }

  // =====================================================================
  // 11) HARİTA BOYAMA / ODA OLUŞTURMA
  // =====================================================================
  function paintAt(wx, wy, first) {
    const d = state.drag; if (!d || d.mode !== 'paint') return;
    if (d.tool === 'floor' || d.tool === 'erase') {
      const tx = Math.floor(wx / TILE), ty = Math.floor(wy / TILE); if (!inMap(tx, ty)) return;
      const key = tx + ',' + ty; if (key === d.lastKey) return; d.lastKey = key;
      const i = idx(tx, ty); let changed = false;
      if (d.tool === 'floor') { if (MAP.f[i] !== state.floorCode) { MAP.f[i] = state.floorCode; changed = true; } }
      else {
        if (MAP.f[i]) { MAP.f[i] = 0; changed = true; }
        for (const s of ['N', 'E', 'S', 'W']) { const c = edgeCanon(tx, ty, s), ci = idx(c.tx, c.ty); if ((MAP.w[ci] & c.bit) || (MAP.d[ci] & c.bit)) { MAP.w[ci] &= ~c.bit; MAP.d[ci] &= ~c.bit; changed = true; } }
      }
      if (changed) { mapDirty = true; requestDraw(); }
      return;
    }
    const eg = edgeAtPoint(wx, wy); if (!eg) return;
    const cur = edgeStateAt(eg.tx, eg.ty, eg.side), want = d.tool === 'door' ? 'door' : 'wall';
    const key = eg.tx + ',' + eg.ty + ',' + eg.side + ':' + want; if (key === d.lastKey) return;
    if (d.tool === 'door' && first && cur === 'door') { d.lastKey = key; setEdgeState(eg.tx, eg.ty, eg.side, 'none'); requestDraw(); return; }
    d.lastKey = key;
    if (cur !== want) { setEdgeState(eg.tx, eg.ty, eg.side, want); requestDraw(); }
  }
  function createRoom(x, y, w, h, name) {
    const used = new Set(state.rooms.map(r => r.id));
    const id = uniqueId('oda_', used);
    for (let ty = y; ty < y + h; ty++) for (let tx = x; tx < x + w; tx++) MAP.f[idx(tx, ty)] = state.floorCode;
    for (let tx = x; tx < x + w; tx++) { setEdgeState(tx, y, 'N', 'wall'); setEdgeState(tx, y + h - 1, 'S', 'wall'); }
    for (let ty = y; ty < y + h; ty++) { setEdgeState(x, ty, 'W', 'wall'); setEdgeState(x + w - 1, ty, 'E', 'wall'); }
    const room = { id, name, x, y, w, h, floor: state.floorCode === 2 ? 'wood' : state.floorCode === 3 ? 'carpet' : 'tile' };
    state.rooms.push(room); state.selectedRoomId = id; state.selected = null;
    afterDataChange();
    setStatus(`Oda eklendi: ${name} (${w}×${h} karo). Duvar ve zemin otomatik çizildi; kapı için Kapı aracıyla kenara tıkla.`);
  }

  // =====================================================================
  // 12) FARE / DOKUNMATİK / KLAVYE
  // =====================================================================
  function capturePointer(e) { try { board.setPointerCapture(e.pointerId); } catch (err) {} }
  function releasePointer(e) { try { if (e && board.hasPointerCapture && board.hasPointerCapture(e.pointerId)) board.releasePointerCapture(e.pointerId); } catch (err) {} }
  function startPan(e, p) {
    state.drag = { mode: 'pan', sx: p.mx, sy: p.my, px: state.panX, py: state.panY, pointerId: e.pointerId };
    state.panning = true; updateCursor(); capturePointer(e);
  }
  function moveDraggedItem(d, wx, wy) {
    const it = d.it;
    if (it.type === 'prop') {
      const f = propFrame(it) || { w: 32, h: 32, anchor: { x: 0, y: 0 } }, b = itemBounds(it);
      const cx = wx - d.offX + b.w / 2, cy = wy - d.offY + b.h / 2, ax = f.anchor ? f.anchor.x || 0 : 0, ay = f.anchor ? f.anchor.y || 0 : 0;
      it.tx = Math.round(((cx - f.w / 2 + ax) / TILE) * 2) / 2;
      it.ty = Math.round(((cy - f.h / 2 + ay) / TILE) * 2) / 2;
      clampProp(it);
    } else {
      it.x = wx - d.offX; it.y = wy - d.offY; clampLinear(it);
    }
  }
  function handleRightClick(e) {
    const p = toWorld(e.clientX, e.clientY);
    const it = hitTestItem(p.wx, p.wy);
    if (it) {
      pushHistory(); const i = state.items.indexOf(it); if (i >= 0) state.items.splice(i, 1);
      if (state.selected === it) state.selected = null;
      afterDataChange(); setStatus(`Eşya silindi: ${it.name || it.type} (geri almak için Ctrl+Z)`);
      return;
    }
    if (state.asset) { clearAsset(); setStatus('Yerleştirme modundan çıkıldı.'); return; }
    if (state.tool === 'wall' || state.tool === 'door') {
      const eg = edgeAtPoint(p.wx, p.wy); if (eg && edgeStateAt(eg.tx, eg.ty, eg.side) !== 'none') {
        pushHistory(); setEdgeState(eg.tx, eg.ty, eg.side, 'none'); requestDraw(); setStatus('Kenar temizlendi (geri almak için Ctrl+Z).');
      }
    }
  }
  board.addEventListener('pointerdown', e => {
    try { board.focus({ preventScroll: true }); } catch (err) {}
    const p = toWorld(e.clientX, e.clientY); state.hover = p;
    if (e.button === 1 || (e.button === 0 && (e.shiftKey || state.spaceDown))) { e.preventDefault(); startPan(e, p); return; }
    if (e.button === 2) { e.preventDefault(); handleRightClick(e); return; }
    if (e.button !== 0) return;
    if (state.asset) { // varlık yerleştir
      pushHistory();
      const it = makeItemAt(state.asset, p.wx, p.wy);
      state.items.push(it); state.selected = it; state.selectedRoomId = null;
      afterDataChange(); setStatus(`Yerleştirildi: ${assetLabel(state.asset)} — konum (${Math.round(it.x != null ? it.x : it.tx * TILE)}, ${Math.round(it.y != null ? it.y : it.ty * TILE)}) · toplam ${state.items.length} eşya`);
      return;
    }
    if (state.tool === 'select') {
      const hit = hitTestItem(p.wx, p.wy);
      if (hit) {
        state.selected = hit; state.selectedRoomId = null; syncRoomListActive();
        const b = itemBounds(hit);
        state.drag = { mode: 'item', it: hit, offX: p.wx - b.x, offY: p.wy - b.y, startX: p.wx, startY: p.wy, moved: false, snap: capture(), pointerId: e.pointerId };
        capturePointer(e); updateSelectionPanel(); requestDraw(); return;
      }
      const room = roomAt(p.wx, p.wy);
      if (room) { state.selectedRoomId = room.id; state.selected = null; syncRoomListActive(); updateSelectionPanel(); requestDraw(); }
      else if (state.selected || state.selectedRoomId) { state.selected = null; state.selectedRoomId = null; syncRoomListActive(); updateSelectionPanel(); requestDraw(); }
      startPan(e, p); // boş alan → kaydır (tıklama ise sadece seçim temizlenmiş olur)
      return;
    }
    if (state.tool === 'floor' || state.tool === 'wall' || state.tool === 'door' || state.tool === 'erase') {
      pushHistory();
      state.drag = { mode: 'paint', tool: state.tool, snap: capture(), lastKey: '', pointerId: e.pointerId };
      capturePointer(e); paintAt(p.wx, p.wy, true); return;
    }
    if (state.tool === 'room') {
      const tx = clamp(Math.floor(p.wx / TILE), 0, COLS - 1), ty = clamp(Math.floor(p.wy / TILE), 0, ROWS - 1);
      state.drag = { mode: 'room', snap: capture(), pointerId: e.pointerId };
      state.roomDraft = { x0: tx, y0: ty, x1: tx, y1: ty };
      capturePointer(e); requestDraw(); return;
    }
  });
  board.addEventListener('pointermove', e => {
    const p = toWorld(e.clientX, e.clientY); state.hover = p;
    const d = state.drag;
    if (!d) { if (state.asset || state.tool !== 'select') requestDraw(); return; }
    if (d.mode === 'pan') { state.panX = d.px + (p.mx - d.sx); state.panY = d.py + (p.my - d.sy); state.userZoom = true; clampPan(); updateZoomLabel(); requestDraw(); return; }
    if (d.mode === 'item') {
      if (!d.moved) { const dist = Math.hypot(p.wx - d.startX, p.wy - d.startY) * state.zoom; if (dist < 3 * state.dpr) return; d.moved = true; }
      moveDraggedItem(d, p.wx, p.wy); requestDraw(); return;
    }
    if (d.mode === 'paint') { paintAt(p.wx, p.wy, false); return; }
    if (d.mode === 'room') {
      const tx = clamp(Math.floor(p.wx / TILE), 0, COLS - 1), ty = clamp(Math.floor(p.wy / TILE), 0, ROWS - 1);
      if (state.roomDraft && (state.roomDraft.x1 !== tx || state.roomDraft.y1 !== ty)) { state.roomDraft.x1 = tx; state.roomDraft.y1 = ty; requestDraw(); }
    }
  });
  function finishDrag(e, cancelled) {
    const d = state.drag; if (!d) return;
    releasePointer(e);
    if (d.mode === 'pan') { state.drag = null; state.panning = false; updateCursor(); return; }
    if (d.mode === 'item') {
      state.drag = null;
      if (d.moved && !cancelled) { state.undo.push(d.snap); if (state.undo.length > 80) state.undo.shift(); state.redo.length = 0; updateHistoryButtons(); updateSelectionPanel(); setStatus('Eşya taşındı.'); }
      else if (d.moved) { restoreSnapQuiet(d.snap); }
      requestDraw(); return;
    }
    if (d.mode === 'paint') { state.drag = null; if (!cancelled) setStatus('Harita güncellendi.'); return; }
    if (d.mode === 'room') {
      state.drag = null; const rd = state.roomDraft; state.roomDraft = null;
      if (!rd || cancelled) { requestDraw(); return; }
      const x = Math.min(rd.x0, rd.x1), y = Math.min(rd.y0, rd.y1), w = Math.abs(rd.x1 - rd.x0) + 1, h = Math.abs(rd.y1 - rd.y0) + 1;
      const name = window.prompt('Yeni odanın adı:', 'Yeni Oda');
      if (name == null || !name.trim()) { requestDraw(); setStatus('Oda eklenmedi.'); return; }
      createRoom(x, y, w, h, name.trim()); return;
    }
  }
  // taşıma iptalinde seçimi kaybetmeden eski haline dön
  function restoreSnapQuiet(txt) {
    const o = JSON.parse(txt); const selIdx = -1;
    state.rooms = o.rooms; state.items = o.items; state.staff = o.staff; MAP.f.set(o.f); MAP.w.set(o.w); MAP.d.set(o.d);
    state.selected = null; mapDirty = true; afterDataChange();
  }
  board.addEventListener('pointerup', e => finishDrag(e, false));
  board.addEventListener('pointercancel', e => finishDrag(e, true));
  board.addEventListener('pointerleave', () => { if (!state.drag) { state.hover = null; requestDraw(); } });
  board.addEventListener('contextmenu', e => e.preventDefault());
  board.addEventListener('wheel', e => {
    e.preventDefault();
    const p = toWorld(e.clientX, e.clientY);
    zoomAt(p.mx, p.my, Math.exp(-e.deltaY * 0.0016));
  }, { passive: false });
  function zoomAt(cx, cy, factor) {
    const dpr = state.dpr, wx = (cx - state.panX) / state.zoom, wy = (cy - state.panY) / state.zoom;
    const z1 = clamp(state.zoom * factor, 0.22 * dpr, 7 * dpr);
    if (Math.abs(z1 - state.zoom) < 1e-6) return;
    state.zoom = z1; state.panX = cx - wx * z1; state.panY = cy - wy * z1; state.userZoom = true;
    clampPan(); updateZoomLabel(); requestDraw();
  }
  function zoomBy(f) { zoomAt(board.width / 2, board.height / 2, f); }

  // --- klavye ---
  function isTyping(e) { const t = e.target; return t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable); }
  window.addEventListener('keydown', e => {
    if (e.code === 'Space' && !isTyping(e) && !e.ctrlKey && !e.metaKey) { e.preventDefault(); if (!state.spaceDown) { state.spaceDown = true; updateCursor(); } return; }
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key.toLowerCase() === 'z') { if (isTyping(e)) return; e.preventDefault(); if (e.shiftKey) redo(); else undo(); return; }
    if (mod && e.key.toLowerCase() === 'y') { if (isTyping(e)) return; e.preventDefault(); redo(); return; }
    if (isTyping(e)) return;
    if (mod && e.key.toLowerCase() === 'd') { e.preventDefault(); duplicateSelected(); return; }
    if (mod && e.key.toLowerCase() === 's') { e.preventDefault(); saveFile(); return; }
    if (mod || e.altKey) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      if (state.drag) { finishDrag(null, true); return; }
      if (state.asset) { clearAsset(); setStatus('Yerleştirme modundan çıkıldı.'); return; }
      state.selected = null; state.selectedRoomId = null; syncRoomListActive(); updateSelectionPanel(); requestDraw(); return;
    }
    if (e.key === 'Delete' || e.key === 'Backspace') { if (state.selected || state.selectedRoomId) { e.preventDefault(); removeSelected(); } return; }
    if (e.key.toLowerCase() === 'r') { if (state.selected) { e.preventDefault(); rotateSelected(e.shiftKey ? -90 : 90); } return; }
    if (e.key.indexOf('Arrow') === 0 && state.selected) {
      e.preventDefault(); const step = e.shiftKey ? 32 : 8;
      const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0, dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
      nudgeSelected(dx, dy);
    }
  });
  window.addEventListener('keyup', e => { if (e.code === 'Space') { state.spaceDown = false; updateCursor(); } });
  window.addEventListener('blur', () => { state.spaceDown = false; updateCursor(); });

  // =====================================================================
  // 13) KAYDET / UYGULA / YÜKLE
  // =====================================================================
  function buildLayoutObject() {
    return {
      version: 2, savedAt: Date.now(),
      map: {
        cols: COLS, rows: ROWS,
        f: Array.from(MAP.f), w: Array.from(MAP.w), d: Array.from(MAP.d),
        rooms: state.rooms.map(r => { const o = { id: r.id, name: r.name, x: r.x, y: r.y, w: r.w, h: r.h, floor: r.floor || 'tile' }; if (r.open && r.open.length) o.open = r.open.slice(); return o; })
      },
      items: state.items.map(it => { const o = Object.assign({}, it); delete o._ghost; return o; }),
      staff: state.staff.map(s => Object.assign({}, s))
    };
  }
  function validateBeforeExport() {
    if (!state.rooms.length) { alert('En az bir oda gerekli. Harita sekmesindeki Oda aracıyla oda ekleyin ya da "Güncel Harita" ile başlayın.'); return false; }
    const ids = new Set(state.rooms.map(r => r.id));
    state.staff.forEach(c => { if (!ids.has(c.room)) c.room = state.rooms[0].id; });
    return true;
  }
  function applyToGame() {
    if (!validateBeforeExport()) return;
    const data = buildLayoutObject();
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); }
    catch (err) { alert('Tarayıcı kaydı yapılamadı: ' + err.message + '\nYüklenen özel görseller çok büyük olabilir. "layout.js İndir" ile dosya olarak kaydedebilirsin.'); return; }
    state.loadInfo = 'Son işlem: tarayıcıya kaydedildi ve oyun açıldı · ' + new Date().toLocaleTimeString('tr-TR');
    renderSummary();
    setStatus('Düzen tarayıcıya kaydedildi (hospital_layout_v1). Oyun yeni sekmede açılıyor…');
    let w = null; try { w = window.open('index.html?d=' + Date.now(), '_blank'); } catch (err) {}
    if (!w) setStatus('Düzen kaydedildi ancak açılır pencere engellendi. index.html\'i elle açabilirsin (oyun kaydı otomatik okur).');
    else setStatus('Oyunda Dene: düzen tarayıcıya kaydedildi, oyun yeni sekmede açıldı.');
  }
  function saveFile() {
    if (!validateBeforeExport()) return;
    const data = buildLayoutObject();
    const text = 'window.HOSPITAL_LAYOUT = ' + JSON.stringify(data) + ';\n';
    const blob = new Blob([text], { type: 'text/javascript;charset=utf-8' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'layout.js';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => { try { URL.revokeObjectURL(a.href); } catch (err) {} }, 2500);
    state.loadInfo = 'Son işlem: layout.js indirildi · ' + new Date().toLocaleTimeString('tr-TR');
    renderSummary();
    setStatus('layout.js indirildi. Dosyayı HastaneSim klasörüne koyup index.html\'i yenile.');
  }
  function clearPreview() {
    try { localStorage.removeItem(STORAGE_KEY); } catch (err) {}
    state.loadInfo = 'Tarayıcı önizlemesi kaldırıldı.'; renderSummary();
    setStatus('Tarayıcı önizlemesi kaldırıldı. Oyun artık layout.js dosyasını (yoksa yerleşik haritayı) kullanacak.');
  }
  function parseLayoutText(text) {
    if (!text || !String(text).trim()) throw new Error('Dosya boş');
    const s = String(text), a = s.indexOf('{'), b = s.lastIndexOf('}');
    if (a < 0 || b <= a) throw new Error('İçinde JSON nesnesi bulunamadı');
    const obj = JSON.parse(s.slice(a, b + 1));
    if (!obj || typeof obj !== 'object') throw new Error('Geçersiz içerik');
    if (!obj.map || !Array.isArray(obj.map.f) || !Array.isArray(obj.map.w) || !Array.isArray(obj.map.d)) throw new Error('map.f / map.w / map.d dizileri eksik');
    return obj;
  }
  function isValidLayoutData(d) {
    return !!(d && d.map && Array.isArray(d.map.f) && Array.isArray(d.map.w) && Array.isArray(d.map.d)
      && d.map.f.length === NCELL && d.map.w.length === NCELL && d.map.d.length === NCELL && Array.isArray(d.items));
  }
  function normalizeLayout(data) {
    const out = { rooms: [], items: [], staff: [], f: new Uint8Array(NCELL), w: new Uint8Array(NCELL), d: new Uint8Array(NCELL) };
    const roomsIn = Array.isArray(data.rooms) ? data.rooms : (data.map && Array.isArray(data.map.rooms) ? data.map.rooms : []);
    const used = new Set();
    roomsIn.forEach((r, i) => {
      if (!r || typeof r !== 'object') return;
      const x = Number(r.x), y = Number(r.y), w = Number(r.w), h = Number(r.h);
      if (![x, y, w, h].every(Number.isFinite) || w <= 0 || h <= 0) return;
      let id = String(r.id == null ? '' : r.id).trim() || ('oda_' + (i + 1)); const base = id; let n = 1; while (used.has(id)) id = base + '_' + (++n); used.add(id);
      const o = { id, name: String(r.name || id), x, y, w, h, floor: r.floor || 'tile' };
      if (Array.isArray(r.open) && r.open.length) o.open = r.open.slice();
      out.rooms.push(o);
    });
    for (let i = 0; i < NCELL; i++) { out.f[i] = clamp(Number(data.map.f[i]) || 0, 0, 255); out.w[i] = clamp(Number(data.map.w[i]) || 0, 0, 255); out.d[i] = clamp(Number(data.map.d[i]) || 0, 0, 255); }
    (Array.isArray(data.items) ? data.items : []).forEach(it => {
      if (!it || typeof it !== 'object') return;
      const t = it.type || (it.s ? 'sprite' : it.e ? 'extra' : '');
      const c = Object.assign({}, it, { type: t });
      if (t === 'sprite' || t === 'extra' || t === 'seq' || t === 'custom') { if (!c.name && t !== 'custom') return; c.x = Number(c.x); c.y = Number(c.y); if (!Number.isFinite(c.x) || !Number.isFinite(c.y)) return; }
      else if (t === 'prop') { c.tx = Number(c.tx) || 0; c.ty = Number(c.ty) || 0; c.rot = ((Number(c.rot) || 0) % 360 + 360) % 360; }
      else return;
      delete c._ghost; out.items.push(c);
    });
    const ids = new Set(out.rooms.map(r => r.id)), defRoom = out.rooms.some(r => r.id === 'lounge') ? 'lounge' : (out.rooms[0] ? out.rooms[0].id : null);
    if (Array.isArray(data.staff)) data.staff.forEach((c, i) => {
      if (!c || typeof c !== 'object' || !c.name) return;
      const o = Object.assign({}, c); o.id = String(o.id || ('c' + (i + 1) + '_' + Math.random().toString(36).slice(2, 6))); o.name = String(o.name); o.role = String(o.role || 'Personel');
      o.color = o.color || '#4ca994'; o.gender = o.gender === 'm' ? 'm' : 'f'; o.initials = String(o.initials || initialsOf(o.name));
      o.age = Number.isFinite(Number(o.age)) && Number(o.age) > 0 ? Number(o.age) : 30; o.shift = Number.isFinite(Number(o.shift)) && Number(o.shift) > 0 ? Number(o.shift) : 1020;
      if (!ids.has(o.room) && defRoom) o.room = defRoom;
      out.staff.push(o);
    });
    return out;
  }
  function importLayout(data, statusText) {
    const n = normalizeLayout(data);
    if (!n.rooms.length && !n.items.length && !n.f.some(Boolean)) throw new Error('Düzen boş görünüyor');
    state.rooms = n.rooms; state.items = n.items; state.staff = n.staff;
    MAP.f.set(n.f); MAP.w.set(n.w); MAP.d.set(n.d);
    state.selected = null; state.selectedRoomId = null; state.asset = null; state.roomDraft = null;
    clearAssetSelectionUI(); mapDirty = true;
    state.loadInfo = statusText || 'Düzen yüklendi.';
    afterDataChange(); setStatus(statusText || 'Düzen yüklendi.');
  }
  function readStore() {
    try { const raw = localStorage.getItem(STORAGE_KEY); if (!raw) return null; const p = JSON.parse(raw); return isValidLayoutData(p) ? p : null; } catch (err) { return null; }
  }
  function fetchLayoutFile() {
    if (location.protocol === 'file:') return Promise.resolve(null);
    return fetch('layout.js?t=' + Date.now(), { cache: 'no-store' })
      .then(r => r.ok ? r.text() : '').then(txt => { try { const d = parseLayoutText(txt); return isValidLayoutData(d) ? d : null; } catch (err) { return null; } })
      .catch(() => null);
  }

  // =====================================================================
  // 14) OLAY BAĞLAMALARI
  // =====================================================================
  function setTool(tool) {
    state.tool = tool; state.asset = null; clearAssetSelectionUI();
    document.querySelectorAll('.tool').forEach(b => b.classList.toggle('active', b.dataset.tool === tool));
    updateHint(); updateCursor(); applyPaletteFilter(); requestDraw();
  }
  document.querySelectorAll('.tab-btn').forEach(b => b.addEventListener('click', () => {
    const tab = b.dataset.tab;
    document.querySelectorAll('.tab-btn').forEach(x => x.classList.toggle('active', x === b));
    document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t.id === 'tab-' + tab));
  }));
  document.querySelectorAll('.tool').forEach(b => b.addEventListener('click', () => setTool(b.dataset.tool)));
  $('asset-clear').addEventListener('click', () => { clearAsset(); setStatus('Yerleştirme modundan çıkıldı.'); });
  $('palette-search').addEventListener('input', e => { state.paletteQuery = e.target.value || ''; applyPaletteFilter(); });
  $('asset-upload').addEventListener('change', e => {
    const files = Array.from(e.target.files || []); if (!files.length) return;
    let pending = files.length;
    files.forEach(file => {
      const rd = new FileReader();
      rd.onload = () => { const nm = file.name.replace(/\.[^.]+$/, '') || 'gorsel'; addCustomAsset(nm, String(rd.result)); if (--pending === 0) { state.paletteGroup = 'custom'; document.querySelectorAll('.chip').forEach(c => c.classList.toggle('active', c.dataset.group === 'custom')); applyPaletteFilter(); setStatus(`${files.length} özel görsel yüklendi. Varlıklar → Yüklenen grubundan seçebilirsin.`); } };
      rd.readAsDataURL(file);
    });
    e.target.value = '';
  });
  $('char-image').addEventListener('change', e => {
    const f = e.target.files && e.target.files[0]; if (!f) return;
    const rd = new FileReader();
    rd.onload = () => { state.charImage = String(rd.result); $('char-image-label').textContent = f.name; const sel = $('char-sheet'); const opt = Array.from(sel.options).find(o => o.value === '__custom__'); if (opt) { opt.hidden = false; opt.textContent = 'Yüklenen: ' + f.name; sel.value = '__custom__'; } };
    rd.readAsDataURL(f);
  });
  $('char-form').addEventListener('submit', e => {
    e.preventDefault();
    const name = $('char-name').value.trim(), role = $('char-role').value.trim();
    if (!name || !role) { alert('Ad Soyad ve Görev alanları zorunlu.'); return; }
    const roomSel = $('char-room').value || (state.rooms[0] && state.rooms[0].id);
    if (!roomSel) { alert('Önce Harita sekmesinden bir oda ekleyin (ya da "Güncel Harita"ya basın).'); return; }
    const gender = $('char-gender').value === 'm' ? 'm' : 'f';
    const age = clamp(parseInt($('char-age').value, 10) || 30, 16, 99);
    let image = state.charImage; if (!image) image = $('char-sheet').value || 'assets/characters/hemsire.png';
    const color = $('char-color').value || '#4ca994';
    pushHistory();
    const used = new Set(state.staff.map(s => s.id));
    const c = { id: uniqueId('c_', used) + '_' + Date.now().toString(36), name, role, initials: initialsOf(name), color, room: roomSel, shift: 1020, gender, age, image };
    state.staff.push(c);
    // formu sıfırla (oda ve cinsiyet korunur)
    state.charImage = null; $('char-image').value = ''; $('char-image-label').textContent = 'PNG / GIF';
    const cs = $('char-sheet'); if (cs.value === '__custom__') cs.value = CHAR_SHEETS[0].src;
    $('char-name').value = ''; $('char-role').value = '';
    afterDataChange();
    setStatus(`Karakter eklendi: ${name} (${role}) → ${roomName(roomSel)} · toplam ${state.staff.length} karakter`);
  });
  $('undo').addEventListener('click', undo);
  $('redo').addEventListener('click', redo);
  $('prefill').addEventListener('click', () => {
    loadBuiltinPrefill(true);
    state.loadInfo = 'Güncel oyun haritası yüklendi (yerleşik).';
    renderSummary(); setStatus('Güncel oyun haritası yüklendi. Önceki çalışman geri alınabilir (Ctrl+Z / Geri).');
  });
  $('clear').addEventListener('click', () => {
    if (!window.confirm('Harita, eşyalar, odalar ve karakterler tamamen temizlensin mi? (Geri alınabilir)')) return;
    pushHistory();
    MAP.f.fill(0); MAP.w.fill(0); MAP.d.fill(0); mapDirty = true;
    state.rooms = []; state.items = []; state.staff = [];
    state.selected = null; state.selectedRoomId = null; state.asset = null; state.roomDraft = null; clearAssetSelectionUI();
    afterDataChange(); setStatus('Her şey temizlendi. Sıfırdan çizmeye başlayabilirsin; yanlışsa Ctrl+Z.');
  });
  $('rot-left').addEventListener('click', () => rotateSelected(-90));
  $('rot-right').addEventListener('click', () => rotateSelected(90));
  $('bring-front').addEventListener('click', bringToFront);
  $('send-back').addEventListener('click', sendToBack);
  $('duplicate').addEventListener('click', duplicateSelected);
  $('remove').addEventListener('click', removeSelected);
  $('save').addEventListener('click', saveFile);
  $('save2').addEventListener('click', saveFile);
  $('apply').addEventListener('click', applyToGame);
  $('apply2').addEventListener('click', applyToGame);
  $('clear-preview').addEventListener('click', clearPreview);
  $('zoom-in').addEventListener('click', () => zoomBy(1.2));
  $('zoom-out').addEventListener('click', () => zoomBy(1 / 1.2));
  $('zoom-fit').addEventListener('click', () => { fitView(); setStatus('Harita ekrana sığdırıldı.'); });
  $('load').addEventListener('change', e => {
    const file = e.target.files && e.target.files[0]; if (!file) return;
    const rd = new FileReader();
    rd.onload = () => {
      try {
        const data = parseLayoutText(String(rd.result));
        pushHistory();
        importLayout(data, `Dosyadan yüklendi: ${file.name} (${new Date().toLocaleTimeString('tr-TR')})`);
      } catch (err) { alert('Dosya okunamadı: ' + err.message); }
    };
    rd.readAsText(file); e.target.value = '';
  });
  wrap.addEventListener('pointerdown', () => { try { board.focus({ preventScroll: true }); } catch (err) {} });
  window.addEventListener('resize', resize);
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => resize()).observe(wrap);

  // =====================================================================
  // 15) BAŞLATMA
  // =====================================================================
  function init() {
    buildCharSheetOptions(); renderFloorTypes();
    loadBuiltinPrefill(false);
    updateHistoryButtons();
    resize();
    applyPaletteFilter();
    const fileP = fetchLayoutFile(), storeP = Promise.resolve(readStore());
    Promise.all([fileP, storeP]).then(([fromFile, fromStore]) => {
      let pick = null, src = '';
      if (fromFile && fromStore) { const tf = Number(fromFile.savedAt) || 0, ts = Number(fromStore.savedAt) || 0; if (ts >= tf) { pick = fromStore; src = 'store'; } else { pick = fromFile; src = 'file'; } }
      else if (fromStore) { pick = fromStore; src = 'store'; }
      else if (fromFile) { pick = fromFile; src = 'file'; }
      if (pick) {
        try {
          importLayout(pick, src === 'store' ? 'Tarayıcıdaki önizleme yüklendi (oyun şu an bunu gösteriyor).' : 'layout.js dosyasındaki düzen yüklendi.');
          return;
        } catch (err) { console.warn('Düzen yüklenemedi:', err); }
      }
      state.loadInfo = location.protocol === 'file:' ? 'Dosyadan açıldı: layout.js okunamaz. Tam deneyim için http://localhost:8765/editor.html' : 'Güncel oyun haritası yüklendi (yerleşik).';
      renderSummary();
      setStatus(location.protocol === 'file:' ? 'Uyarı: düzenleyiciyi dosyadan açtın; kaydetme/önizleme için OYUNU-AC.cmd ile http://localhost:8765/editor.html adresini kullan.' : 'Hazır: güncel oyun haritası yüklendi. Paletten varlık seçip haritaya tıklayabilir, araçlarla duvar/zemin/oda düzenleyebilirsin.');
    });
    loadAllImages().then(() => { buildPalette(); requestDraw(); });
  }
  // hata ayıklama / otomasyon için küçük arayüz (oyun tarafındaki window.__kng gibi)
  window.__editor = { state, MAP, itemBounds, getLayout: buildLayoutObject };
  init();
})();
