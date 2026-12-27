(() => {
  const canvas = document.getElementById('world'), ctx = canvas.getContext('2d'), el = id => document.getElementById(id);
  // Whole scene is built from 32x32 tiles and scaled with nearest-neighbour.
  const TILE = 32, COLS = 32, ROWS = 42, W = COLS * TILE, H = ROWS * TILE;
  const META = window.OFFICE_META || { atlases: {}, floors: {} };
  // ---- PLAN: plan-referans.pdf -> oyun koordinatları ----
  // PDF (pt): bina içi x 128.58..508.50 -> 129..895 px ; y 262..724 -> 1024..64 px
  const PGX = v => 129 + (v - 128.58) * (766 / 379.92);
  const PGY = v => v >= 262 ? 1024 - (v - 262) * (960 / 462) : (v >= 180 ? 1024 + (262 - v) * (192 / 82) : 1216 + (180 - v) * (128 / 40));
  const PR = (x0, y0, x1, y1) => { const gx0 = PGX(x0), gx1 = PGX(x1), gy0 = PGY(y1), gy1 = PGY(y0); return { x: gx0 / 32, y: gy0 / 32, w: (gx1 - gx0) / 32, h: (gy1 - gy0) / 32 }; };
  const rooms = {
    lounge:     Object.assign(PR(128.58, 658.38, 247.62, 724.38), { name: 'KANTİN OTURMA ALANI', floor: 'wood' }),
    kantin:     Object.assign(PR(128.58, 618.78, 173.22, 658.38), { name: 'KANTİN', floor: 'wood' }),
    buffet:     Object.assign(PR(247.62, 658.38, 292.26, 724.38), { name: '', floor: 'tile' }),
    psychiatry: Object.assign(PR(128.58, 579.18, 247.62, 618.78), { name: 'PSİKİYATRİ', sub: 'Muayene odası 01', floor: 'tile' }),
    toilet:     Object.assign(PR(128.58, 539.58, 247.62, 579.18), { name: 'BAY-BAYAN TUVALET', floor: 'tile' }),
    lifts:      Object.assign(PR(128.58, 499.98, 247.62, 539.58), { name: 'ASANSÖRLER', sub: '3 adet asansör', floor: 'tile' }),
    admin:      Object.assign(PR(128.58, 420.78, 247.62, 499.98), { name: 'PERSONEL / İDARİ', sub: 'İdari işler ve arşiv · tek oda', floor: 'carpet' }),
    support:    Object.assign(PR(128.58, 356.5, 247.62, 420.78), { name: 'BAŞHEKİM ODASI', sub: 'Başhekim Kürşat Türkoğlu', floor: 'tile' }), // eski DESTEK BİRİMİ odası; aşağı doğru uzatıldı (saksı içeride)
    foyer:      Object.assign(PR(128.58, 262.38, 247.62, 356.5), { name: '', floor: 'tile' }),
    mola:       Object.assign(PR(345.06, 618.78, 463.86, 671.58), { name: 'MOLA ODASI', sub: 'Personel dinlenme alanı · kenarlarda koltuklar', floor: 'wood' }),
    bahce:      Object.assign(PR(292.26, 671.58, 463.86, 724.38), { name: 'BAHÇE', floor: 'tile' }),
    consult:    Object.assign(PR(292.26, 539.58, 463.86, 618.78), { name: 'GÖRÜŞME ODASI', sub: 'Aile görüşmesi · merdivenler dahil tek oda', floor: 'wood' }),
    neurology:  Object.assign(PR(292.26, 486.78, 463.86, 539.58), { name: 'NÖROLOJİ', floor: 'tile' }),
    muayene2:   Object.assign(PR(292.26, 433.98, 463.86, 486.78), { name: 'MUAYENE ODASI 02', floor: 'tile' }),
    cashier:    Object.assign(PR(292.26, 381.18, 384.66, 433.98), { name: 'VEZNE', floor: 'wood' }),
    account:    Object.assign(PR(384.66, 381.18, 463.86, 433.98), { name: 'MUHASEBE', floor: 'tile' }),
    reception:  Object.assign(PR(305.46, 341.58, 463.86, 381.18), { name: 'DANIŞMA', sub: 'Karşılama · yönlendirme · sağ duvara kadar uzatıldı', floor: 'tile' }),
    waiting:    Object.assign(PR(318.66, 262.38, 463.86, 341.58), { name: 'ANA HOL · BEKLEME', sub: 'Aydınlık ortak alan · danışmaya açık görüş', floor: 'tile' }),
    hall:       Object.assign(PR(318.66, 262.38, 463.86, 341.58), { name: 'ANA HOL · BEKLEME', floor: 'tile' })
  };
  const spine = { x: PGX(247.62) / 32, y: PGY(658.38) / 32, w: (PGX(292.26) - PGX(247.62)) / 32, h: (PGY(381.18) - PGY(658.38)) / 32 };
  // ---- Düzen (layout) altyapısı ----
  // Kaynaklar: localStorage['hospital_layout_v1'] (editörde "Oyunda Dene") ve layout.js.
  // İkisi de geçerliyse daha yeni kaydedilmiş olan (savedAt) kullanılır. Geçerli bir düzen
  // yoksa (ör. varsayılan layout.js) oyun koddaki yerleşik haritayla birebir çalışır.
  function isValidLayout(d) {
    return !!(d && typeof d === 'object' && d.map && typeof d.map === 'object'
      && Array.isArray(d.map.f) && Array.isArray(d.map.w) && Array.isArray(d.map.d)
      && d.map.f.length === COLS * ROWS && d.map.w.length === COLS * ROWS && d.map.d.length === COLS * ROWS
      && Array.isArray(d.items));
  }
  function resolveLayout() {
    let fromFile = null, fromStore = null;
    try { if (isValidLayout(window.HOSPITAL_LAYOUT)) fromFile = window.HOSPITAL_LAYOUT; } catch (e) {}
    try { const raw = localStorage.getItem('hospital_layout_v1'); if (raw) { const p = JSON.parse(raw); if (isValidLayout(p)) fromStore = p; } } catch (e) {}
    if (fromStore && fromFile) {
      const ts = Number(fromStore.savedAt) || 0, tf = Number(fromFile.savedAt) || 0;
      return ts >= tf ? { data: fromStore, src: 'preview' } : { data: fromFile, src: 'file' };
    }
    if (fromStore) return { data: fromStore, src: 'preview' };
    if (fromFile) return { data: fromFile, src: 'file' };
    return null;
  }
  const LAYOUT_PICK = resolveLayout();
  const LAYOUT = LAYOUT_PICK ? LAYOUT_PICK.data : null;
  const LAYOUT_SRC = LAYOUT_PICK ? LAYOUT_PICK.src : null;
  const CUSTOM = !!LAYOUT; // özel düzen etkin mi?
  const staff = [
    { id: 'aylin', name: 'Uzm. Aylin Demir', role: 'Psikiyatrist', initials: 'AD', color: '#7d95d4', room: 'psychiatry', shift: 17 * 60, gender:'f', age:42, image:'assets/characters/hemsire.png' },
    { id: 'murat', name: 'Dr. Murat Kaya', role: 'Nörolog', initials: 'MK', color: '#4ca994', room: 'neurology', shift: 17 * 60, gender:'m', age:45, image:'assets/characters/erkek_doktor.png' },
    { id: 'selin', name: 'Selin Yılmaz', role: 'Hemşire', initials: 'SY', color: '#e49a6d', room: 'reception', shift: 17 * 60, gender:'f', age:29, image:'assets/characters/hemsire.png' },
    { id: 'emre', name: 'Emre Arslan', role: 'Hemşire', initials: 'EA', color: '#d67e8d', room: 'neurology', shift: 17 * 60, gender:'m', age:31, image:'assets/characters/erkek_doktor.png' },
    { id: 'okan', name: 'Okan Şahin', role: 'Hasta danışmanı', initials: 'OŞ', color: '#4b9db1', room: 'hall', shift: 17 * 60, gender:'m', age:38, image:'assets/characters/yonetici.png' },
    { id: 'kaan', name: 'Dr. Kaan Aydın', role: 'Acil hekimi', initials: 'KA', color: '#d05a5a', room: 'psychiatry', shift: 17 * 60, sheet: 'red', gender:'m', age:40, image:'assets/characters/erkek_doktor.png' },
    { id: 'ipek', name: 'İpek Sönmez', role: 'Hemşire', initials: 'İS', color: '#d77b8c', room: 'neurology', shift: 17 * 60, sheet: 'red', gender:'f', age:27, image:'assets/characters/hemsire.png' },
    { id: 'tolga', name: 'Tolga Erdem', role: 'Güvenlik', initials: 'TE', color: '#8a8f98', room: 'hall', shift: 17 * 60, gender:'m', age:34, image:'assets/characters/guvenlik.png' },
    { id: 'merve', name: 'Merve Yılmaz TÜRKOĞLU', role: 'Vezne Görevlisi', initials: 'MT', color: '#d98ab0', room: 'cashier', shift: 17 * 60, cashier: true, gender:'f', age:35, image:'assets/characters/danisma.png', pinned:true, spouse:'kursat', spouseName:'Kürşat Türkoğlu' },
    // Kürşat Türkoğlu: 38 yaşında, hastanenin BAŞHEKİMİ; Merve Türkoğlu ile evli. Odası: BAŞHEKİM ODASI (eski destek birimi; rotasyona girmez, odasında kalır).
    { id: 'kursat', name: 'Kürşat Türkoğlu', role: 'Başhekim', initials: 'KT', color: '#3568a8', room: 'support', shift: 17 * 60, gender:'m', age:38, image:'assets/characters/erkek_doktor.png', spouse:'merve', spouseName:'Merve Türkoğlu' },
    { id: 'zeynep', name: 'Zeynep Aksoy', role: 'Danışma Görevlisi', initials: 'ZA', color: '#c98fb5', room: 'reception', shift: 17 * 60, gender:'f', age:26, image:'assets/characters/gemini_danisma_walk.png' },
    { id: 'elif', name: 'Elif Kaya', role: 'Hemşire', initials: 'EK', color: '#e7a27a', room: 'muayene2', shift: 17 * 60, gender:'f', age:28, image:'assets/characters/hemsire_walk.png' },
    { id: 'gizem', name: 'Gizem Arslan', role: 'Danışma Görevlisi', initials: 'GA', color: '#b98fd5', room: 'reception', shift: 17 * 60, gender:'f', age:24, image:'assets/characters/danisma_walk.png' },
    { id: 'burak', name: 'Burak Çetin', role: 'Güvenlik', initials: 'BÇ', color: '#7f8fa6', room: 'hall', shift: 17 * 60, gender:'m', age:36, image:'assets/characters/guvenlik_walk.png' },
    { id: 'hasta4', name: 'Hasan Yıldız', role: 'Hasta', initials: 'HY', color: '#8fc6a8', room: 'waiting', shift: 17 * 60, gender:'m', age:58, image:'assets/characters/erkekhasta1_walk.png' },
    { id: 'hasta5', name: 'Fatma Demir', role: 'Hasta', initials: 'FD', color: '#d9a0b8', room: 'waiting', shift: 17 * 60, gender:'f', age:49, image:'assets/characters/hasta_2_walk.png' },
    { id: 'hasta1', name: 'Ahmet Hasta', role: 'Hasta', initials: 'AH', color: '#8fb6d8', room: 'waiting', shift: 17 * 60, gender:'m', age:52, image:'assets/characters/erkekhasta2_walk.png' },
    { id: 'hasta2', name: 'Ayşe Hasta', role: 'Hasta', initials: 'AY', color: '#d8a6c8', room: 'waiting', shift: 17 * 60, gender:'f', age:46, image:'assets/characters/hasta_2.png' },
    { id: 'hasta3', name: 'Mehmet Hasta', role: 'Hasta', initials: 'MH', color: '#a6c9d8', room: 'waiting', shift: 17 * 60, gender:'m', age:61, image:'assets/characters/erkekhasta3_walk.png' },
    // Yeni erkek hasta karakterleri (erkekhasta1/2/3.gif -> 30 karelik yürüme sayfaları)
    { id: 'hasta36', name: 'Ege Yaman', role: 'Hasta', initials: 'EY', color: '#e08a5a', room: 'waiting', shift: 17 * 60, gender:'m', age:34, image:'assets/characters/erkekhasta1_walk.png' },
    { id: 'hasta37', name: 'Mert Tekin', role: 'Hasta', initials: 'MT', color: '#5f8fc4', room: 'waiting', shift: 17 * 60, gender:'m', age:41, image:'assets/characters/erkekhasta2_walk.png' },
    { id: 'hasta38', name: 'Kerem Aslan', role: 'Hasta', initials: 'KA', color: '#4f9d7a', room: 'waiting', shift: 17 * 60, gender:'m', age:26, image:'assets/characters/erkekhasta3_walk.png' }
  ];
  // ---- Ek kadro: +10 doktor, +10 hemşire, +30 hasta, +20 personel, +5 güvenlik, +5 yönetici ----
  (function addCrowd(){
    const firstM = ['Ali','Hüseyin','İbrahim','Osman','Yusuf','Ramazan','Halil','Süleyman','İsmail','Bekir','Kadir','Serkan','Barış','Cemal','Furkan','Onur','Tolga','Ufuk','Bülent','Levent'];
    const firstF = ['Hatice','Elif','Meryem','Şerife','Zehra','Sultan','Hanife','Özlem','Yasemin','Esra','Derya','Pınar','Sevgi','Nurcan','Songül','Hülya','Filiz','Gül','Sibel','Tuğba'];
    const last = ['Yılmaz','Kaya','Demir','Çelik','Şahin','Yıldız','Yıldırım','Öztürk','Aydın','Özdemir','Arslan','Doğan','Kılıç','Aslan','Çetin','Kara','Koç','Kurt','Özkan','Şimşek'];
    const cols = ['#7d95d4','#4ca994','#e49a6d','#d67e8d','#4b9db1','#d05a5a','#d77b8c','#8a8f98','#d98ab0','#c98fb5','#e7a27a','#b98fd5','#7f8fa6','#8fc6a8','#d9a0b8'];
    let nm = 0;
    function mk(id, role, gender, room, image, age){
      const f = firstM[(nm * 3) % firstM.length], g2 = firstF[(nm * 5 + 2) % firstF.length], l = last[(nm * 7 + 3) % last.length];
      const name = (gender === 'f' ? g2 : f) + ' ' + l; nm++;
      const initials = name.split(' ').map(w => w[0]).join('').toLocaleUpperCase('tr-TR');
      staff.push({ id, name, role, initials, color: cols[staff.length % cols.length], room, shift: 99 * 60, gender, age, image });
    }
    for (let i = 1; i <= 10; i++) { const g = i % 2 ? 'm' : 'f'; mk('dok_' + i, 'Doktor', g, 'consult', g === 'f' ? 'assets/characters/hemsire.png' : 'assets/characters/erkek_doktor.png', 30 + (i * 3) % 20); }
    for (let i = 1; i <= 10; i++) { const g = i % 4 === 0 ? 'm' : 'f'; mk('hems_' + i, 'Hemşire', g, 'neurology', g === 'f' ? 'assets/characters/hemsire.png' : 'assets/characters/erkek_doktor.png', 24 + (i * 2) % 14); }
    // Cinsiyete uygun hasta sprite'lari: erkekler erkekhasta1/2/3_walk.png, kadinlar hasta_1_walk / hasta_2_walk / hasta_3.png
    const pImgsM = ['assets/characters/erkekhasta1_walk.png', 'assets/characters/erkekhasta2_walk.png', 'assets/characters/erkekhasta3_walk.png'];
    const pImgsF = ['assets/characters/hasta_1_walk.png', 'assets/characters/hasta_2_walk.png', 'assets/characters/hasta_3.png'];
    for (let i = 1; i <= 30; i++) { const g = i % 2 ? 'm' : 'f'; mk('hasta' + (i + 5), 'Hasta', g, 'waiting', (g === 'f' ? pImgsF : pImgsM)[i % 3], 20 + (i * 5) % 55); }
    for (let i = 1; i <= 20; i++) { const g = i % 2 ? 'f' : 'm'; mk('pers_' + i, 'Personel', g, 'support', i % 2 ? 'assets/characters/danisma.png' : 'assets/characters/yonetici.png', 25 + (i * 3) % 20); }
    for (let i = 1; i <= 5; i++) mk('guv_' + i, 'Güvenlik', 'm', 'hall', 'assets/characters/guvenlik.png', 28 + (i * 3) % 15);
    for (let i = 1; i <= 5; i++) { const g = i % 2 ? 'f' : 'm'; mk('yon_' + i, 'Yönetici', g, 'admin', g === 'f' ? 'assets/characters/danisma.png' : 'assets/characters/yonetici.png', 35 + i * 2); }
  })();
  const BUILTIN_ROOMS = Object.fromEntries(Object.entries(rooms).map(([k, r]) => [k, { ...r }]));
  const BUILTIN_STAFF = staff.map(s => ({ ...s }));
  const staffGender = { aylin: 'f', murat: 'm', kursat: 'm', selin: 'f', emre: 'm', deniz: 'f', okan: 'm', elif: 'f', baris: 'm', kaan: 'm', ipek: 'f', zeynep: 'f', burak: 'm', melis: 'f', tolga: 'm', merve: 'f', ceren: 'f', gizem: 'f', dilara: 'f', buse: 'f', temizlik: 'f', cocuk: 'm' };
  function layoutInitials(name) {
    const parts = String(name || '').trim().split(/\s+/).filter(w => w && !/^(dr|uzm|op|doç|prof|doc)\.?$/i.test(w));
    return ((parts[0] ? parts[0][0] : '?') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toLocaleUpperCase('tr-TR');
  }
  function layoutDefaultImage(c) {
    const role = String(c.role || '').toLocaleLowerCase('tr-TR');
    if (role.includes('hasta')) return 'assets/characters/hasta_1.png';
    if (role.includes('güvenlik')) return 'assets/characters/guvenlik.png';
    if (role.includes('danışma')) return 'assets/characters/danisma.png';
    if (role.includes('yönetici') || role.includes('sekreter') || role.includes('müdür')) return 'assets/characters/yonetici.png';
    if (role.includes('hemşire') || role.includes('fizyoterap')) return 'assets/characters/hemsire.png';
    return c.gender === 'f' ? 'assets/characters/hemsire.png' : 'assets/characters/erkek_doktor.png';
  }
  // Düzen varsa odaları uygular. Eksik yerleşik odalar görünmez (non-enumerable) yedek olarak
  // korunur; böylece hem çizim/etiketler yalnızca düzen odalarını gösterir hem de simülasyon
  // (kantin, vezne, tuvalet vb.) çökmeden çalışmaya devam eder.
  function applyLayoutRooms() {
    const defs = Array.isArray(LAYOUT.rooms) ? LAYOUT.rooms : (LAYOUT.map && Array.isArray(LAYOUT.map.rooms) ? LAYOUT.map.rooms : []);
    for (const k of Object.keys(rooms)) delete rooms[k];
    const used = new Set();
    const put = (def, hidden) => {
      if (!def || typeof def !== 'object') return null;
      let id = String(def.id == null ? '' : def.id).trim();
      if (!id || used.has(id)) { let n = 1; while (used.has('oda_' + n) || BUILTIN_ROOMS['oda_' + n]) n++; id = 'oda_' + n; }
      const x = Number(def.x), y = Number(def.y), w = Number(def.w), h = Number(def.h);
      if (![x, y, w, h].every(Number.isFinite) || w <= 0 || h <= 0) return null;
      const r = { x, y, w, h, name: String(def.name || id), floor: def.floor || 'tile', id };
      if (Array.isArray(def.open) && def.open.length) r.open = def.open.slice();
      used.add(id);
      Object.defineProperty(rooms, id, { value: r, enumerable: !hidden, configurable: true, writable: true });
      return r;
    };
    let count = 0;
    for (const def of defs) if (put(def, false)) count++;
    if (!count) { // geçerli oda yoksa yerleşik odalara dön
      for (const [k, r] of Object.entries(BUILTIN_ROOMS)) Object.defineProperty(rooms, k, { value: { ...r }, enumerable: true, configurable: true, writable: true });
      return false;
    }
    for (const [k, r] of Object.entries(BUILTIN_ROOMS)) if (!used.has(k)) put({ ...r, id: k }, true);
    return true;
  }
  // Düzen varsa personel listesini uygular (id eşleşen yerleşik alanlar korunur, yenileri eklenir).
  function applyLayoutStaff() {
    if (!Array.isArray(LAYOUT.staff) || !LAYOUT.staff.length) return;
    const byId = {}; for (const s of BUILTIN_STAFF) byId[s.id] = s;
    const roomKeys = Object.keys(rooms);
    const defRoom = roomKeys.includes('lounge') ? 'lounge' : roomKeys[0];
    const list = [], seen = new Set();
    LAYOUT.staff.forEach((c, i) => {
      if (!c || typeof c !== 'object' || !c.name) return;
      const base = c.id && byId[c.id] ? byId[c.id] : null;
      let id = String(c.id || ('c' + (i + 1) + '_' + Math.random().toString(36).slice(2, 6)));
      while (seen.has(id)) id += '_' + (i + 1);
      seen.add(id);
      const m = Object.assign({}, base || {}, c, { id });
      m.name = String(m.name);
      m.role = String(m.role || (base && base.role) || 'Personel');
      m.initials = String(m.initials || layoutInitials(m.name));
      m.color = m.color || (base && base.color) || '#4ca994';
      m.gender = m.gender === 'f' ? 'f' : (m.gender === 'm' ? 'm' : ((base && base.gender) || 'm'));
      const age = Number(m.age); m.age = Number.isFinite(age) && age > 0 ? age : ((base && base.age) || 30);
      const shift = Number(m.shift); m.shift = Number.isFinite(shift) && shift > 0 ? shift : 17 * 60;
      m.room = (c.room && rooms[c.room]) ? String(c.room) : ((base && base.room && rooms[base.room]) ? base.room : defRoom);
      if (!m.image) m.image = layoutDefaultImage(m);
      list.push(m);
    });
    if (!list.length) return;
    staff.length = 0; for (const s of list) staff.push(s);
  }
  if (CUSTOM) {
    try { applyLayoutRooms(); } catch (err) { console.warn('Düzen odaları uygulanamadı:', err); }
    try { applyLayoutStaff(); } catch (err) { console.warn('Düzen personeli uygulanamadı:', err); }
  }
  staff.forEach(s => {
    s.gender = s.gender || staffGender[s.id] || 'm';
    if (!s.initials) s.initials = layoutInitials(s.name);
    if (!s.room || !rooms[s.room]) s.room = (rooms.lounge ? 'lounge' : Object.keys(rooms)[0]);
  });
  // Oyun saati: sayfa acildigi andaki GERCEK Istanbul saat/dakikasi ile baslar; asla 08:00'e sifirlanmaz.
  function istanbulNowMinutes(){
    try {
      const parts = new Intl.DateTimeFormat('tr-TR', { timeZone: 'Europe/Istanbul', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date());
      const get = t => { const p = parts.find(x => x.type === t); return p ? parseInt(p.value, 10) : 0; };
      const h = (get('hour') || 0) % 24, m = get('minute') || 0;
      return h * 60 + m;
    } catch (e) { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); }
  }
  const GAME_MIN_PER_SEC = 2; // 1x: 1000 acc = 1 gercek saniye -> +2 oyun dakikasi (5 sn'de 10 dk)
  const STAY_MIN = 10;        // hedefe varan karakter (personel/hasta) en az 10 oyun dakikasi orada kalir (sabit kalip sohbet)
  // Ayni anda gorunen cekirdek kadro: 15 personel (DUTY_ROLE) + 10 hasta (PATIENT_SLOTS) = 25 = MAX_PEOPLE.
  // Servis yolculari yedek/gecici personeldir; yururken gorunur ama bu 25'e ve panele dahil edilmez.
  const MAX_PEOPLE = 25;
  const ENFORCE_MAX_PEOPLE = true; // cekirdek kadro (pooled olmayan aktif personel + hastalar) MAX_PEOPLE'i asarsa servis yolcusu spawn edilmez
  let gameMinutes = istanbulNowMinutes(), speed = 1, paused = false, selected = null, last = performance.now(), acc = 0, toastTimer, lastNeedDecayAt = gameMinutes;
  // ---- SERVIS (10 kisilik): durum makinesi waiting -> departing -> departed -> arriving -> waiting ----
  const BUS_CAP = 10;
  const BUS_PALETTE = ['#3fae6a', '#d9534f', '#3b82d6', '#f08a2c', '#8a5cd1']; // yesil (varsayilan), kirmizi, mavi, turuncu, mor
  const BUS_STOP_X = 12.7, BUS_OFF_LEFT = -6, BUS_OFF_RIGHT = 35, BUS_DRIVE_MS = 2200; // gidis sagda 35T (>34T) gorunumden cikar, yeni servis soldan -6T'den girer
  const SHUTTLE_MAX_ENROUTE = 3; // ayni anda yolda en fazla 3 servis yolcusu (kapi onunde yigilma olmasin, aralikli cikis)
  const bus = { x: BUS_STOP_X, y: 35.78, state: 'waiting', color: 0, px: BUS_STOP_X, riders: 0, nextCommuterAt: 0, phaseStart: 0, gateToggle: false };
  const commuterGateNear = { left: false, right: false };
  const gates = { right: { open: 0, target: 0 }, left: { open: 0, target: 0 } };
  const walkers = [];
  const entrance = { open: 0 };
  const car = { active: false, x: 0, y: 0, wp: 0, waitUntil: 0, next: 9000, color: '#b9503f', vertical: false };
  const carRoute = [
    { x: 38, y: 36.95 }, { x: 26.5, y: 36.95 },
    { x: 26.5, y: 35.75, gate: 'right' }, { x: 26.5, y: 34.7 },
    { x: 19, y: 34.45 }, { x: 13.6, y: 33.55, stop: true },
    { x: 8.5, y: 34.45 }, { x: 6.5, y: 34.8 },
    { x: 6.5, y: 35.75, gate: 'left' }, { x: 6.5, y: 36.95 },
    { x: 2, y: 36.95 }, { x: -4, y: 36.95 }
  ];
  const rand = (a, b) => a + Math.random() * (b - a), clamp = (n, a, b) => Math.max(a, Math.min(b, n)), px = n => Math.round(n);

  // ---------- assets ----------
  const img = {};
  function load(key, src) { const im = new Image(); im.onload = () => { im.ready = true; }; im.src = src; img[key] = im; }
  load('char', 'assets/office/characters/office_worker.png');
  for (const [name, a] of Object.entries(META.atlases)) load('atlas:' + name, 'assets/office/' + a.image);
  load('floors', 'assets/office/tiles/office_floors_tileset.png');
  for (const [k, f] of [['wallTop', 'wall_cap_top'], ['wallLower', 'wall_lower'], ['floorWood', 'floor_wood'], ['floorTile', 'floor_tile'], ['floorCarpet', 'floor_carpet']]) load('tile:' + k, `assets/office/tiles2/${f}.png`);
  for (const n of ['bookshelf', 'box_stack', 'chair_office_down', 'chair_office_up', 'clock', 'coffee_table', 'desk', 'desk_monitor', 'door_wood', 'filing_cabinet', 'laptop_open', 'mug', 'plant_big', 'plant_small', 'printer', 'sofa', 'trash_bin', 'water_dispenser', 'whiteboard', 'window']) load('sprite:' + n, `assets/office/objects/${n}.png`);
  // extra sprite collection (Studio08 sample): animated props, static props and a second character
  const seq = {};
  function loadSeq(key, base, count, fps) {
    const frames = [];
    for (let i = 0; i < count; i++) { const im = new Image(); im.src = `assets/office/sprites/${base}_frame-${i}.png`; frames.push(im); }
    seq[key] = { frames, fps };
  }
  loadSeq('dualPc', 'dual_monitor_pc', 6, 6);
  loadSeq('labDesk', 'lab_workstation_desk', 4, 4);
  loadSeq('cat', 'sleeping_lab_cat', 4, 3);
  loadSeq('mug', 'steaming_coffee_mug', 4, 5);
  loadSeq('lamp', 'cozy_architect_lamp', 4, 4);
  loadSeq('flask', 'bubbling_erlenmeyer_flask', 6, 6);
  const vehBus = new Image(); vehBus.onload = () => { vehBus.ready = true; }; vehBus.src = 'assets/oyun/veh_bus.png';
  // Servis otobüsü çeşitleri (assets/yeni/Bus Station): her servis değişiminde sıradaki araç gelir.
  // 0: yeşil/beyaz (Bus5), 1: sarı (Bus1), 2: kırmızı (Bus2), 3: mavi (Bus3)
  const BUS_IMG_SRC = [
    'assets/yeni/Bus Station/Bus Station/Bus5.png',
    'assets/yeni/Bus Station/Bus Station/Bus1.png',
    'assets/yeni/Bus Station/Bus Station/Bus2.png',
    'assets/yeni/Bus Station/Bus Station/Bus3.png'
  ];
  const busImgs = BUS_IMG_SRC.map(src => { const im = new Image(); im.onload = () => { im.ready = true; }; im.src = src; return im; });
  // Sokak lambası (assets/yeni/Bus Station) — cadde kenarına konur
  const vehLamp = new Image(); vehLamp.onload = () => { vehLamp.ready = true; }; vehLamp.src = 'assets/yeni/Bus Station/Bus Station/Street lamp2.png';
  // Xmas_Decorations.png: bahçeye küçük ağaçlar koymak için
  const xmasDecor = new Image(); xmasDecor.onload = () => { xmasDecor.ready = true; }; xmasDecor.src = 'assets/yeni/Xmas/Xmas/Xmas_Decorations.png';
  const vehCars = new Image(); vehCars.onload = () => { vehCars.ready = true; }; vehCars.src = 'assets/oyun/veh_cars.png';
  load('sprite:julia', 'assets/office/sprites/Julia-Idle.png');
  load('sprite:redIdle', 'assets/office/characters/office_worker_red_idle.png');
  load('sprite:redWalk', 'assets/office/characters/office_worker_red_walk.png');
  for (const n of ['printer', 'coffee-maker', 'water-cooler', 'plant', 'planter', 'bookcase_low', 'books', 'cactus', 'Trash', 'sink', 'fan', 'desk_lamp', 'desk_phone', 'keyboard', 'mouse', 'mug_teal', 'PC1', 'PC2', 'stamping-table', 'writing-table', 'oak_desk', 'office-partitions-1', 'office-partitions-2']) load('sprite:' + n, `assets/office/sprites/${n}.png`);

  // Oyun alani: bina + on bahce + cadde (otobus ve otopark gorunur; cevrede yesillik yok)
  const GX0 = 4 * TILE - 6, GY0 = 2 * TILE - 6, GX1 = 28 * TILE + 6, GY1 = 37.9 * TILE;
  const VW = GX1 - GX0, VH = GY1 - GY0;
  let fit = { scale: 1 }, view = { scale: 1, ox: 0, oy: 0 }, cam = { zoom: 1, px: 0, py: 0 };
  function baseOffsets(s) {
    return [ (canvas.width - VW * s) / 2 - s * GX0, (canvas.height - VH * s) / 2 - s * GY0 ];
  }
  function setup() {
    const r = canvas.getBoundingClientRect(), dpr = Math.min(3, window.devicePixelRatio || 1);
    canvas.width = Math.max(1, Math.round(r.width * dpr));
    canvas.height = Math.max(1, Math.round(r.height * dpr));
    ctx.imageSmoothingEnabled = false;
    fit = { scale: Math.min(canvas.width / VW, canvas.height / VH) };
    clampCam(); applyCam();
  }
  function clampCam() {
    const s = fit.scale * cam.zoom, w = VW * s, h = VH * s, cw = canvas.width, ch = canvas.height;
    const maxX = Math.max(0, (w - cw) / 2), maxY = Math.max(0, (h - ch) / 2);
    cam.px = clamp(cam.px, -maxX, maxX);
    cam.py = clamp(cam.py, -maxY, maxY);
  }
  function applyCam() {
    const s = fit.scale * cam.zoom; const [bx, by] = baseOffsets(s);
    const ox = bx + cam.px, oy = by + cam.py;
    view = { scale: s, ox, oy };
    // (x,y) -> (s*x+ox, s*y+oy): dunya dik (dondurulmemis)
    ctx.setTransform(s, 0, 0, s, ox, oy);
  }
  function screenToWorld(devX, devY) {
    const s = view.scale;
    return [(devX - view.ox) / s, (devY - view.oy) / s];
  }
  function box(x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(px(x), px(y), px(w), px(h)); }
  function txt(text, x, y, color = '#d7dbe7', size = 7, align = 'left') {
    ctx.font = `bold ${size}px monospace`; ctx.textAlign = align;
    ctx.fillStyle = '#222a38'; ctx.fillText(text, x + 1, y + 1);
    ctx.fillStyle = color; ctx.fillText(text, x, y);
    ctx.textAlign = 'left';
  }
  function prop(atlas, name, tx, ty, dx = 0, dy = 0) {
    const A = META.atlases[atlas], im = img['atlas:' + atlas];
    if (!A || !im || !im.ready) return;
    const f = A.frames[name]; if (!f) return;
    const ax = f.anchor ? f.anchor.x : 0, ay = f.anchor ? f.anchor.y : 0;
    ctx.drawImage(im, f.x, f.y, f.w, f.h, Math.round(tx * TILE - ax + dx), Math.round(ty * TILE - ay + dy), f.w, f.h);
  }
  // draw a prop rotated -90deg (to the left) around its anchor
  function propLeft(atlas, name, tx, ty) {
    const A = META.atlases[atlas], im = img['atlas:' + atlas];
    if (!A || !im || !im.ready) return;
    const f = A.frames[name]; if (!f) return;
    const ax = f.anchor ? f.anchor.x : 0, ay = f.anchor ? f.anchor.y : 0;
    ctx.save();
    ctx.translate(Math.round(tx * TILE - ax), Math.round(ty * TILE - ay));
    ctx.rotate(-Math.PI / 2);
    ctx.drawImage(im, f.x, f.y, f.w, f.h, 0, 0, f.w, f.h);
    ctx.restore();
  }
  function propRot(atlas, name, tx, ty, deg) {
    if (!deg) return prop(atlas, name, tx, ty);
    const A = META.atlases[atlas], im = img['atlas:' + atlas];
    if (!A || !im || !im.ready) return;
    const f = A.frames[name]; if (!f) return;
    const ax = f.anchor ? f.anchor.x : 0, ay = f.anchor ? f.anchor.y : 0;
    ctx.save();
    ctx.translate(Math.round(tx * TILE - ax), Math.round(ty * TILE - ay));
    const cx = f.w / 2, cy = f.h / 2;
    ctx.translate(cx, cy); ctx.rotate(deg * Math.PI / 180); ctx.translate(-cx, -cy);
    ctx.drawImage(im, f.x, f.y, f.w, f.h, 0, 0, f.w, f.h);
    ctx.restore();
  }
  const extraNames = ["a_001-stethoscope","a_002-syringe","a_003-pill-bottle","a_005-thermometer","a_006-first-aid-kit","a_008-medical-cross","a_009-heart-pulse","a_014-face-mask","a_017-iv-bag","a_021-wheelchair","a_022-hospital-bed","a_023-ambulance","a_025-microscope","a_029-appointment-calendar","a_030-waiting-chair","a_032-water-cup","a_bookshelf","a_box_stack","a_chair_office_down","a_chair_office_up","a_clock","a_coffee_mug_back","a_coffee_mug_front","a_coffee_mug_left","a_coffee_mug_right","a_coffee_table","a_computer_back","a_computer_front","a_computer_left","a_computer_right","a_desk","a_desk_lamp_back","a_desk_lamp_front","a_desk_lamp_left","a_desk_lamp_right","a_desk_monitor","a_doctor-walk-front-16x24","a_doctor-walk-side-16x24","a_door_wood","a_ecg_monitor-32x32-sheet","a_ecg_monitor","a_filing_cabinet","a_filing_cabinet_back","a_filing_cabinet_front","a_filing_cabinet_left","a_filing_cabinet_right","a_flip_chart_front","a_floor_carpet","a_floor_tile","a_floor_wood","a_laptop_back","a_laptop_front","a_laptop_left","a_laptop_open","a_laptop_right","a_mug","a_office_chair_back","a_office_chair_front","a_office_chair_left","a_office_chair_right","a_office_floors_preview","a_office_floors_tileset","a_office_plant_back","a_office_plant_front","a_office_plant_left","a_office_plant_right","a_office_walls_preview","a_office_walls_tileset","a_office_worker","a_office_worker_idle","a_office_worker_preview","a_office_worker_walk","a_paper_stack_back","a_paper_stack_front","a_paper_stack_left","a_paper_stack_right","a_plant_big","a_plant_small","a_printer","a_props_decor","a_props_desks","a_props_desk_items","a_props_kitchen","a_props_meeting","a_props_seating","a_props_storage","a_props_tech","a_sofa","a_tall_plant_front","a_trash_bin","a_trash_bin_back","a_trash_bin_front","a_trash_bin_left","a_trash_bin_right","a_wall_cap_center","a_wall_cap_left","a_wall_cap_right","a_wall_cap_top","a_wall_clock_back","a_wall_clock_front","a_wall_lower","a_water_cooler_back","a_water_cooler_front","a_water_cooler_left","a_water_cooler_right","a_water_dispenser","a_whiteboard","a_window","bookshelf","box_stack","chair_office_down","chair_office_up","clock","coffee_table","desk","desk_monitor","door_wood","filing_cabinet","icon_001-stethoscope","icon_002-syringe","icon_003-pill-bottle","icon_005-thermometer","icon_006-first-aid-kit","icon_008-medical-cross","icon_009-heart-pulse","icon_014-face-mask","icon_017-iv-bag","icon_021-wheelchair","icon_022-hospital-bed","icon_023-ambulance","icon_025-microscope","icon_029-appointment-calendar","icon_030-waiting-chair","icon_032-water-cup","laptop_open","mug","plant_big","plant_small","printer","sofa","sp_bookcase_low","sp_books","sp_bubbling_erlenmeyer_flask_frame-0","sp_bubbling_erlenmeyer_flask_frame-1","sp_bubbling_erlenmeyer_flask_frame-2","sp_bubbling_erlenmeyer_flask_frame-3","sp_bubbling_erlenmeyer_flask_frame-4","sp_bubbling_erlenmeyer_flask_frame-5","sp_cabinet","sp_cactus","sp_Chair","sp_coffee-maker","sp_cozy_architect_lamp_frame-0","sp_cozy_architect_lamp_frame-1","sp_cozy_architect_lamp_frame-2","sp_cozy_architect_lamp_frame-3","sp_desk-with-pc","sp_desk","sp_desk_lamp","sp_desk_phone","sp_display_sunset","sp_dual_monitor_pc_frame-0","sp_dual_monitor_pc_frame-1","sp_dual_monitor_pc_frame-2","sp_dual_monitor_pc_frame-3","sp_dual_monitor_pc_frame-4","sp_dual_monitor_pc_frame-5","sp_fan","sp_keyboard","sp_lab_workstation_desk_frame-0","sp_lab_workstation_desk_frame-1","sp_lab_workstation_desk_frame-2","sp_lab_workstation_desk_frame-3","sp_mouse","sp_mug_teal","sp_oak_desk","sp_office-partitions-1","sp_office-partitions-2","sp_PC1","sp_PC2","sp_pencil_cup","sp_plant","sp_planter","sp_printer","sp_sink","sp_sleeping_lab_cat_frame-0","sp_sleeping_lab_cat_frame-1","sp_sleeping_lab_cat_frame-2","sp_sleeping_lab_cat_frame-3","sp_stamping-table","sp_steaming_coffee_mug_frame-0","sp_steaming_coffee_mug_frame-1","sp_steaming_coffee_mug_frame-2","sp_steaming_coffee_mug_frame-3","sp_studio_cat","sp_teal_chair_back","sp_teal_chair_front","sp_Trash","sp_water-cooler","sp_writing-table","trash_bin","water_dispenser","whiteboard","window"];
  for (const n of extraNames) { const im = new Image(); im.onload = () => { im.ready = true; }; im.src = 'assets/office/extra/' + encodeURIComponent(n + '.png'); img['ex:' + n] = im; }
  // kantin/kahve objeleri (yeni eklenen sprite'lar)
  const drinkSprites = ['Shaker','Cup 1','Cup 2','Glass 1','Glass 2','Glass 3','Glass 4','Drink 1','Drink 2','Drink 3','Beer 1','Beer 2','Beer 3','Beer 4','Liquor Bottle 1','Liquor Bottle 2','Liquor Bottle 3','Liquor Bottle 4','Liquor Bottle 5','Liquor Bottle 6','Liquor Bottle 7','Liquor Bottle 8','Liquor Bottle 9','Liquor Bottle 10','Liquor Bottle 11','Liquor Bottle 12','Liquor Bottle 13','Liquor Bottle 14','Liquor Bottle 15','Blender 1','Blender 2','Coffe Pot Machine 1','Coffe Pot Machine 2','Coffe Pot Machine 3','Coffe Pot Machine 4','Coffe Pot','Espresso Machine 1','Espresso Machine 2','Espresso Machine 3','Espresso Machine 4'];
  for (const n of drinkSprites) { const im = new Image(); im.onload = () => { im.ready = true; }; im.src = 'assets/office/sprites/' + encodeURIComponent(n + '.png'); img['ex:' + n] = im; }

  // ---- Desktop/oyun assetleri (odalara isimlerine gore) ----
  const OYUN_EX = ["bath_bin","bath_sign","bath_sink1","bath_sink2","bath_wc1","bath_wc2","bath_wc3","csk_candy_stand","csk_cardboard","csk_cooler","csk_counter","csk_dish_soap","csk_drink_banana_milk","csk_drink_coffee_can","csk_drink_cola_bottle","csk_drink_energy_can","csk_drink_hot_coffee","csk_drink_ice_cup","csk_drink_juice_bottle","csk_drink_juice_box","csk_drink_milk_carton","csk_drink_soda_can","csk_drink_strawberry_milk","csk_drink_tea_bottle","csk_drink_water_bottle","csk_drink_yogurt_pack","csk_food_boiled_eggs","csk_food_candy_jar","csk_food_chips_blue","csk_food_chips_can","csk_food_chips_coral","csk_food_chips_leaf","csk_food_chocolate_bar","csk_food_cookie_box","csk_food_corn_dog","csk_food_cream_roll","csk_food_cup_noodles","csk_food_cup_noodles_open","csk_food_fishcake_cup","csk_food_fried_chicken","csk_food_gum_pack","csk_food_ice_bar","csk_food_ice_cone","csk_food_kimbap_roll","csk_food_lollipops","csk_food_lunch_box","csk_food_melon_bread","csk_food_noodle_bowl","csk_food_noodle_pack","csk_food_onigiri","csk_food_sandwich_pack","csk_food_sausage_stick","csk_food_steamed_bun","csk_gondola","csk_magazine","csk_magazine_stack","csk_microwave","csk_milk_fridge","csk_notebook","csk_paper_bag","csk_price_gun","csk_register","csk_shampoo","csk_shopping_bag","csk_slush","csk_snackcase","csk_tissue","csk_toilet_rolls","csk_toothbrush","csk_urn","desk_chart","desk_desk_wood","desk_extinguisher","desk_keyboard","desk_monitor","desk_mouse","desk_mug","desk_paper","desk_paper_ball","desk_pencil","desk_pencil_cup","desk_sticky"];
  for (const n of OYUN_EX) { const im = new Image(); im.onload = () => { im.ready = true; }; im.src = 'assets/oyun/' + n + '.png'; img['ex:' + n] = im; }
  load('sprite:chairBlueFront', 'assets/oyun/chair_blue_front.png');
  load('sprite:chairBlueBack', 'assets/oyun/chair_blue_back.png');
  load('sprite:chairOrangeFront', 'assets/oyun/chair_orange_front.png');
  load('sprite:chairOrangeBack', 'assets/oyun/chair_orange_back.png');
  load('sprite:chairPinkFront', 'assets/oyun/chair_pink_front.png');
  load('sprite:chairPinkBack', 'assets/oyun/chair_pink_back.png');
  load('sprite:chairRedFront', 'assets/oyun/chair_red_front.png');
  load('sprite:chairRedBack', 'assets/oyun/chair_red_back.png');

  const p16Chars = ['kadin_doktor','erkek_doktor','hemsire','guvenlik','danisman','yonetici','cocuk','temizlik'];
  for (const n of p16Chars) img['p16:'+n] = load('assets/pixel16/characters/'+n+'_thumb.png');
  function drawExtra(name,x,y,scale=1){ const im=img['ex:'+name]; if(im&&im.ready){ const w=im.naturalWidth*scale,h=im.naturalHeight*scale; ctx.drawImage(im,Math.round(x),Math.round(y),Math.round(w),Math.round(h)); } }
  const animTime = () => performance.now() / 1000;
  function drawSeq(key, x, y) {
    const s = seq[key]; if (!s) return;
    const f = s.frames[Math.floor(animTime() * s.fps) % s.frames.length];
    if (f && f.complete && f.naturalWidth) ctx.drawImage(f, Math.round(x), Math.round(y));
  }
  const customImgs = new Map();
  function drawCustom(src, x, y) {
    if (!src) return;
    let im = customImgs.get(src);
    if (!im) { im = new Image(); im.src = src; customImgs.set(src, im); }
    if (im.complete && im.naturalWidth) ctx.drawImage(im, Math.round(x), Math.round(y));
  }
  function drawSprite(key, x, y) {
    const im = img['sprite:' + key];
    if (im && im.ready) ctx.drawImage(im, Math.round(x), Math.round(y));
  }
  function drawRedChar(x, y, moving) {
    const im = img[moving ? 'sprite:redWalk' : 'sprite:redIdle'];
    if (!im || !im.ready) return;
    const cell = im.naturalWidth / 4, f = Math.floor(animTime() * 6) % 4;
    ctx.drawImage(im, f * cell, 0, cell, cell, Math.round(x), Math.round(y), 32, 32);
  }
  function drawJulia(x, y) {
    const im = img['sprite:julia'];
    if (!im || !im.ready) return;
    const f = Math.floor(animTime() * 4) % 4;
    ctx.drawImage(im, f * 32, 0, 32, 32, Math.round(x), Math.round(y), 32, 32);
  }
  const floorMap = { wood: 'wood', tile: 'vinyl_grey', carpet: 'carpet_grey' };
  function floorTile(tx, ty, kind) {
    const x = tx * TILE, y = ty * TILE;
    const key = kind === 'wood' ? 'tile:floorWood' : kind === 'carpet' ? 'tile:floorCarpet' : 'tile:floorTile';
    const tim = img[key];
    if (tim && tim.ready) { ctx.drawImage(tim, x, y, TILE, TILE); return; }
    const im = img.floors;
    if (im && im.ready && META.floors && META.floors[floorMap[kind] || 'vinyl_grey'] != null) {
      const fx = META.floors[floorMap[kind] || 'vinyl_grey'];
      ctx.drawImage(im, fx, 0, 32, 32, x, y, 32, 32);
      return;
    }
    box(x, y, TILE, TILE, kind === 'wood' ? '#776a52' : kind === 'grass' ? '#6f9074' : '#8f8e95');
  }
  function fillTiles(x, y, w, h, kind) { for (let ty = y; ty < y + h; ty++) for (let tx = x; tx < x + w; tx++) floorTile(tx, ty, kind); }
  function plantAt(tx, ty) {
    const x = tx * TILE, y = ty * TILE;
    box(x + 9, y + 18, 14, 10, '#8798a7'); box(x + 11, y + 20, 10, 7, '#c2c7d0');
    box(x + 15, y + 7, 3, 13, '#4f805d'); box(x + 8, y + 9, 8, 5, '#559067'); box(x + 17, y + 6, 8, 5, '#6da173'); box(x + 12, y + 3, 6, 7, '#77ad7c');
  }
  function smallTable(tx, ty) {
    const x = tx * TILE + 5, y = ty * TILE + 9;
    box(x + 2, y + 4, 20, 12, '#8d7657'); box(x, y, 20, 12, '#b79b74'); box(x + 2, y + 2, 16, 8, '#c8ad86');
    box(x + 3, y + 12, 3, 8, '#6d5b46'); box(x + 15, y + 12, 3, 8, '#6d5b46');
  }
  function armchair(tx, ty, flip = 1) {
    const x = tx * TILE + 4, y = ty * TILE + 8;
    box(x, y, 24, 18, '#4d586e'); box(x + 2, y - 6, 20, 12, '#6b7689');
    box(x + (flip > 0 ? 2 : 14), y + 4, 8, 11, flip > 0 ? '#8d989f' : '#a5aeb4'); box(x + (flip > 0 ? 14 : 2), y + 4, 8, 11, '#b8c0c4');
    box(x + 1, y + 15, 3, 6, '#3c4556'); box(x + 20, y + 15, 3, 6, '#3c4556');
  }

  // ---------- staff routines ----------
  const voiceLines = window.VOICE_LINES || { chat: [], single: {} };
  const chatLines = voiceLines.chat || [];
  // Güncel hastalık haberleri / hastane diyalogları (tek tek, sırayla)
  // Güncel hastalık haberleri / hastane diyalogları (tek tek, sırayla)
  const baseDialogues = [
    [
      {who:'a', id:'chat_00', text:'Duydun mu? Bu hafta grip vakaları artmış.'},
      {who:'b', id:'chat_01', text:'Evet, acile başvurular yükselmiş. Maske uyarısı geldi.'},
      {who:'a', id:'chat_02', text:'Dinlenme odasında hava temiz kalsın, pencereyi aralayalım.'}
    ],
    [
      {who:'a', id:'chat_03', text:'Norovirüs haberi var; el hijyeni çok önemli diyorlar.'},
      {who:'b', id:'chat_04', text:'Haklısın. istasyonlarda dezenfektanı yeniledim.'},
      {who:'a', id:'chat_05', text:'iyi olmuş, yemek öncesi herkes dikkat etsin.'}
    ],
    [
      {who:'a', id:'chat_06', text:'Mevsimsel alerji şikayetleri çoğalmış, poliklinik dolu.'},
      {who:'b', id:'chat_07', text:'Sabah saatleri daha yoğun. Randevuları yayalım.'},
      {who:'a', id:'chat_08', text:'Tamam, bilgilendirmeyi panoya asarım.'}
    ],
    [
      {who:'a', id:'chat_09', text:'Yeni solunum virüsü dalgası konuşuluyor.'},
      {who:'b', id:'chat_00', text:'Ekibe hatırlatalım: semptomu olan dinlensin, maske taksın.'},
      {who:'a', id:'chat_01', text:'Aynen, hasta bakarken korunma öncelik.'}
    ],
    [
      {who:'a', id:'chat_02', text:'Bugün nöroloji konsültasyonu çoktu, ekip iyi yetişti.'},
      {who:'b', id:'chat_03', text:'Koordinasyon güzeldi. Mola iyi geldi.'},
      {who:'a', id:'chat_04', text:'Bir çay daha alıp deneyim.'}
    ]
  ];
  // Manifest'ten gelen senaryolar (hastane_diyaloglari). Iki kaynak desteklenir:
  // 1) manifest_files.json / window.HOSPITAL_DIALOGUE_FILES = [{ id, files:[...] }]
  // 2) dialogue_manifest.js / window.HOSPITAL_DIALOGUES = [{ id, lines:[...], files?:[...] }]
  let manifestFiles = Array.isArray(window.HOSPITAL_DIALOGUE_FILES) ? window.HOSPITAL_DIALOGUE_FILES : null;
  let dialogueWavs = [];
  function manifestSource(){
    if (Array.isArray(manifestFiles) && manifestFiles.length) return manifestFiles;
    if (Array.isArray(window.HOSPITAL_DIALOGUE_FILES) && window.HOSPITAL_DIALOGUE_FILES.length) return window.HOSPITAL_DIALOGUE_FILES;
    return [];
  }
  // Tüm diyalog senaryolarını (manifest_files.json + dialogue_manifest.js birleşik) sırayla listeler.
  // Aynı id iki kaynakta varsa tek senaryoda birleştirilir; dosyalar id'ye göre tekilleştirilir (eksik/tekrar yok).
  function scenarioFilesList(){
    const order = [], byId = new Map();
    const addScenario = (sc) => {
      if (!sc || !sc.id) return;
      const id = String(sc.id);
      let ent = byId.get(id);
      if (!ent) { ent = { id, files: [] }; byId.set(id, ent); order.push(ent); }
      const files = Array.isArray(sc.files) ? sc.files : [];
      for (const f of files) {
        if (!f || !/\.wav$/i.test(f)) continue;
        const s = String(f).replace(/\\/g, '/');
        const norm = /^hastane_diyaloglari\//.test(s) ? s : ('hastane_diyaloglari/' + s.replace(/^\.?\//, ''));
        if (!ent.files.includes(norm)) ent.files.push(norm);
      }
    };
    for (const sc of manifestSource()) addScenario(sc);
    for (const sc of (window.HOSPITAL_DIALOGUES || [])) addScenario(sc);
    return order.filter(e => e.files.length).map(e => e.files);
  }
  function collectDialogueWavs(data){
    const out = [];
    const src = Array.isArray(data) ? data : manifestSource();
    for (const sc of src) for (const f of ((sc && sc.files) || [])) if (f && /\.wav$/i.test(f) && !out.includes(f)) out.push(f);
    if (!out.length) for (const list of scenarioFilesList()) for (const f of list) if (!out.includes(f)) out.push(f);
    dialogueWavs = out;
    return out;
  }
  function loadManifestFiles(){
    try {
      fetch('hastane_diyaloglari/manifest_files.json').then(r=>r.ok?r.json():null).then(data=>{ if(Array.isArray(data)){ manifestFiles = data; window.HOSPITAL_DIALOGUE_FILES = data; collectDialogueWavs(data); refreshDialogues(); } }).catch(()=>{});
    } catch {}
  }
  collectDialogueWavs();
  function filesForScenario(id){
    const hit = manifestSource().find(x=>x && x.id===id);
    if (hit && Array.isArray(hit.files) && hit.files.length) return hit.files;
    const sc = (window.HOSPITAL_DIALOGUES || []).find(x=>x && x.id===id);
    return (sc && Array.isArray(sc.files) && sc.files.length) ? sc.files : null;
  }
  function buildDialoguesFromManifest(){
    const M = window.HOSPITAL_DIALOGUES || [];
    const out = [];
    for (const sc of M) {
      const files = filesForScenario(sc.id);
      const lines = (sc.lines || []).slice(0, 12).map((l, i) => ({
        who: i % 2 === 0 ? 'a' : 'b',
        id: 'chat_' + String((i % 10)).padStart(2,'0'),
        text: l.text,
        role: l.who,
        sc: sc.id,
        audio: files && files[i] ? files[i] : null
      }));
      if (lines.length >= 2) out.push(lines);
    }
    return out;
  }
  loadManifestFiles();
  let newsDialogues = baseDialogues.slice();
  let cashierDialogues = [];
  function refreshDialogues(){
    const M = window.HOSPITAL_DIALOGUES || [];
    const extra = buildDialoguesFromManifest();
    newsDialogues = baseDialogues.concat(extra);
    // vezne için uygun senaryolar (hasta + merve)
    cashierDialogues = (M.filter(sc => /fatura|sigorta|recete|saglik_raporu|tartisma_fatura_itiraz|kaydi|randevu|sikayet|odeme|muayene|vezne/.test(sc.id)) || []).map(sc => {
      const files = filesForScenario(sc.id);
      return (sc.lines||[]).map((l,i)=>({
        who: i % 2 === 0 ? 'a' : 'b',
        id: 'chat_' + String((i % 10)).padStart(2,'0'),
        text: l.text,
        role: l.who,
        sc: sc.id,
        audio: files && files[i] ? files[i] : null
      }));
    });
    if (!cashierDialogues.length) cashierDialogues = extra;
  }
  // manifest yüklendiyse yenile (script sonradan gelebilir)
  refreshDialogues();
  setTimeout(refreshDialogues, 500);

  let activeSpeech = { who: null, until: 0 };
  function speechFree(now){ return (!activeSpeech.who || now >= activeSpeech.until) && !(window.__speechBusyUntil && now < window.__speechBusyUntil); }
  // Kantin/bekleme oturakları odanın konumuna göre kayar.
  const seatBase = { lx: (rooms.lounge ? rooms.lounge.x : 4) - 4, ly: (rooms.lounge ? rooms.lounge.y : 2) - 2 };
  const canteenSeats = [[4.8, 3.8], [6.2, 3.8], [7.6, 3.8], [9.8, 3.8], [4.8, 5.6], [6.8, 5.6], [8.8, 5.6], [10.8, 5.6]].map(([x, y]) => [x + seatBase.lx, y + seatBase.ly]);
  const breakSeats = [[5.2, 3.6], [6.8, 3.6], [8.6, 3.6], [10.4, 3.6], [5.2, 5.9], [6.8, 5.9], [8.6, 5.9], [10.4, 5.9]].map(([x, y]) => [x + seatBase.lx, y + seatBase.ly]);
  const wcSeats = rooms.toilet ? [[rooms.toilet.x + 0.6, rooms.toilet.y + 1.5]] : [[16.0, 10.0]];
  // Koltuk rezervasyonu: koltuk kimin seat alanindaysa dolu sayilir (yururken/mikro gezinirken de rezerve kalir).
  function takeSeat(seats) { for (const s of seats) if (!staff.some(p => p.seat === s)) return s; return null; }
  // Kantin oturma alani (lounge) veya mola odasinda bos bir koltuk; yoksa null.
  function pickSeatSpot(roomKey) {
    const lists = roomKey === 'mola' ? [MOLA_SEATS] : [canteenSeats, breakSeats];
    for (const list of lists) { const s = takeSeat(list); if (s) return s; }
    return null;
  }
  function releaseSeat(seat) { if (!seat) return; for (const s of staff) if (s.seat === seat) s.seat = null; }

  function doorPoint(r){
    // Returns the in-room doorway point (used for drawing/placement).
    return roomAccess(r).inside;
  }
  // Özel düzende (editör haritası) oda kapıları map.d bitmask'inden okunur: odanın çevresindeki
  // kapı kenarlarından koridora (x = 13.5 karo) en yakın olanı seçilir. Kapı bulunamazsa eski
  // sezgisel kurallar (byId / duvar tarafı) devreye girer.
  function layoutDoorAccess(r, id) {
    const dm = LAYOUT && LAYOUT.map && LAYOUT.map.d; if (!r || !dm) return null;
    const T = TILE, x0 = r.x, y0 = r.y, x1 = r.x + r.w, y1 = r.y + r.h;
    const inRoom = (x, y, grow) => x >= x0 - grow && x <= x1 + grow && y >= y0 - grow && y <= y1 + grow;
    const cands = [];
    const test = (ex, ey, nx, ny) => {
      const ax = ex + nx * 0.45 * T, ay = ey + ny * 0.45 * T, bx = ex - nx * 0.45 * T, by = ey - ny * 0.45 * T;
      let inside, outside;
      if (inRoom(ax, ay, 0.55) && !inRoom(bx, by, 0.2)) { inside = [ax, ay]; outside = [bx, by]; }
      else if (inRoom(bx, by, 0.55) && !inRoom(ax, ay, 0.2)) { inside = [bx, by]; outside = [ax, ay]; }
      else return;
      if (cands.some(c => Math.abs(c.ex - ex) < 1 && Math.abs(c.ey - ey) < 1)) return;
      cands.push({ inside, outside, ex, ey });
    };
    for (let ty = 0; ty < ROWS; ty++) for (let tx = 0; tx < COLS; tx++) {
      const b = dm[ty * COLS + tx]; if (!b) continue;
      if (b & 1) test((tx + 0.5) * T, ty * T, 0, 1);
      if (b & 4) test((tx + 0.5) * T, (ty + 1) * T, 0, 1);
      if (b & 8) test(tx * T, (ty + 0.5) * T, 1, 0);
      if (b & 2) test((tx + 1) * T, (ty + 0.5) * T, 1, 0);
    }
    if (!cands.length) return null;
    cands.sort((a, b) => Math.abs(a.ex - 13.5 * T) - Math.abs(b.ex - 13.5 * T));
    const best = cands[0];
    return {
      inside: { x: best.inside[0], y: best.inside[1] },
      outside: { x: best.outside[0], y: best.outside[1] },
      hallPt: { x: 13.5 * T, y: best.outside[1] }
    };
  }
  // Plan yerleşimine göre oda kapıları (px). inside: oda içi eşik, outside: dış eşik, hallPt: koridor/ana hol noktası.
  function planAccess(id) {
    const midY = (a, b) => (PGY(a) + PGY(b)) / 2, midX = (a, b) => (PGX(a) + PGX(b)) / 2;
    const cxCor = (PGX(247.62) + PGX(292.26)) / 2;
    const left = (cy) => ({ inside: { x: PGX(247.62) - 16, y: cy }, outside: { x: PGX(247.62) + 14, y: cy }, hallPt: { x: cxCor, y: cy } });
    const right = (cy) => ({ inside: { x: PGX(292.26) + 16, y: cy }, outside: { x: PGX(292.26) - 14, y: cy }, hallPt: { x: cxCor, y: cy } });
    switch (id) {
      case 'lounge': { const cy = midY(618.78, 658.38); return { inside: { x: PGX(247.62) - 16, y: cy }, outside: { x: PGX(247.62) + 14, y: cy }, hallPt: { x: cxCor, y: cy } }; }
      case 'psychiatry': return left(midY(579.18, 618.78));
      case 'toilet': return left(midY(539.58, 579.18));
      case 'lifts': return left(midY(499.98, 539.58));
      case 'admin': return left(midY(420.78, 460.38));
      case 'support': return left(midY(356.5, 420.78));
      case 'kantin': { const cx = midX(128.58, 173.22), cyN = PGY(658.38); return { inside: { x: cx, y: cyN + 16 }, outside: { x: cx, y: cyN - 14 }, via: [{ x: 300, y: 186 }, { x: 300, y: 241 }, { x: 393, y: 241 }], hallPt: { x: cxCor, y: 241 } }; }
      case 'buffet': { const cx = midX(247.62, 292.26), cyN = PGY(658.38); return { inside: { x: cx, y: cyN - 16 }, outside: { x: cx, y: cyN + 14 }, hallPt: { x: cxCor, y: cyN + 14 } }; }
      case 'mola': { const cy = midY(618.78, 671.58); return { inside: { x: PGX(345.06) + 16, y: cy }, outside: { x: PGX(345.06) - 14, y: cy }, via: [{ x: 472, y: cy }], hallPt: { x: cxCor, y: cy } }; }
      case 'consult': return right(midY(579.18, 618.78));
      case 'neurology': return right(midY(486.78, 539.58));
      case 'muayene2': return right(midY(433.98, 486.78));
      case 'cashier': return right(midY(381.18, 433.98));
      case 'account': { const cx = PGX(384.66), cy = midY(381.18, 433.98); return { inside: { x: cx + 16, y: cy }, outside: { x: cx - 14, y: cy }, via: [{ x: 481, y: cy }, { x: 442, y: cy }], hallPt: { x: cxCor, y: cy } }; }
      case 'reception': { const cx = midX(305.46, 384.66), cy = PGY(341.58); return { inside: { x: cx, y: cy - 16 }, outside: { x: cx, y: cy + 14 }, via: [{ x: 540, y: 930 }, { x: 498, y: 930 }], hallPt: { x: cxCor, y: 930 } }; }
      case 'stairs-wait': return null;
      case 'waiting': case 'hall': { const cx = PGX(318.66); return { inside: { x: cx + 16, y: 930 }, outside: { x: cx - 14, y: 930 }, hallPt: { x: cxCor, y: 930 } }; }
      case 'foyer': return { inside: { x: 330, y: 900 }, outside: { x: 398, y: 900 }, hallPt: { x: cxCor, y: 900 } };
      default: return null;
    }
  }
  function roomAccess(r, key){
    const T=32;
    if (CUSTOM) { const ld = layoutDoorAccess(r, key || (r && r.id) || Object.keys(rooms).find(k => rooms[k] === r)); if (ld) return ld; }
    if (!CUSTOM) { const pa = planAccess(key || (r && r.id) || Object.keys(rooms).find(k => rooms[k] === r)); if (pa) return pa; }
    // Explicit access points for rooms not cleanly adjacent to the central spine.
    // inside = just inside the room at the doorway; outside = just outside the room (safe connector);
    // hallPt = point on the central corridor used to travel vertically.
    // via = optional safe connector points between outside and hallPt.
    const byId = {
      // account is east of cashier: use west wall door, then walk through cashier interior to cashier's own west door, then spine.
      account:   { inside:{x:(r.x+0.3)*T, y:(r.y+1.6)*T}, outside:{x:(r.x-0.3)*T, y:(r.y+1.6)*T}, via:[{x:15.45*T, y:(r.y+1.6)*T}, {x:15.45*T, y:24.95*T}, {x:14.55*T, y:24.95*T}], hallPt:{x:13.5*T, y:24.95*T} },
      // reception: west wall faces the gap between spine and reception (x=15..16 gap is open at this y).
      reception: { inside:{x:(r.x+0.3)*T, y:(r.y+1.2)*T}, outside:{x:15.5*T, y:(r.y+1.2)*T}, hallPt:{x:13.5*T, y:(r.y+1.2)*T} },
      // hall is east of reception: exit west wall into reception, cross reception to west gap, then spine.
      hall:      { inside:{x:(r.x+0.3)*T, y:(r.y+1.2)*T}, outside:{x:(r.x-0.3)*T, y:(r.y+1.2)*T}, via:[{x:16.3*T, y:(r.y+1.2)*T}, {x:15.5*T, y:(r.y+1.2)*T}], hallPt:{x:13.5*T, y:(r.y+1.2)*T} },
      // waiting touches spine on west but west wall is drawn; use west door as doorway threshold.
      waiting:   { inside:{x:(r.x+0.45)*T, y:(r.y+0.8)*T}, outside:{x:(r.x-0.45)*T, y:(r.y+0.8)*T}, hallPt:{x:13.5*T, y:(r.y+0.8)*T} }
    };
    const id = key || (r && r.id) || Object.keys(rooms).find(k => rooms[k] === r);
    if (id && byId[id]) return byId[id];
    const y = (r.y + r.h / 2) * T; // centered door height
    if (r.x + r.w <= 12.1) { // left-side room: door on east wall into spine
      const wallX = (r.x + r.w) * T;
      return { inside:{x:wallX - 0.45*T, y}, outside:{x:wallX + 0.45*T, y}, hallPt:{x:13.5*T, y} };
    }
    if (r.x >= 14.9 && r.x <= 15.6) { // right-side room touching spine: door on west wall
      const wallX = r.x * T;
      return { inside:{x:wallX + 0.45*T, y}, outside:{x:wallX - 0.45*T, y}, hallPt:{x:13.5*T, y} };
    }
    // fallback: door on west wall, route via corridor y
    const wallX = r.x * T;
    return { inside:{x:wallX + 0.45*T, y}, outside:{x:wallX - 0.45*T, y}, hallPt:{x:13.5*T, y} };
  }
  function pathToRoom(fromKey, dest, spot){
    const T=32;
    const from = (fromKey && typeof fromKey === 'object') ? fromKey : (rooms[fromKey] || rooms.cashier || rooms.reception || Object.values(rooms)[0]);
    const to = (typeof dest === 'string') ? (rooms[dest] || from) : (dest || from);
    const toKey = (typeof dest === 'string') ? dest : (Object.keys(rooms).find(k=>rooms[k]===to) || null);
    const fromKeyResolved = (typeof fromKey === 'string') ? fromKey : (Object.keys(rooms).find(k => rooms[k] === from) || null);
    const fromD = roomAccess(from, fromKeyResolved);
    const toD = roomAccess(to, toKey);
    const spotPx = Array.isArray(spot) ? {x: spot[0]*T, y: spot[1]*T} : {x:(to.x+to.w/2)*T, y:(to.y+to.h/2)*T};
    if(from === to){
      // Same room: move directly to spot (no wall crossing inside a rectangular room).
      return [{x: spotPx.x, y: spotPx.y}];
    }
    // Exit source room through its doorway, travel along central corridor, enter dest through its doorway.
    const path = [];
    path.push({x: fromD.inside.x, y: fromD.inside.y});
    path.push({x: fromD.outside.x, y: fromD.outside.y});
    if (fromD.via) for (const v of fromD.via) path.push({x:v.x, y:v.y});
    path.push({x: fromD.hallPt.x, y: (fromD.via && fromD.via.length ? fromD.via[fromD.via.length-1].y : fromD.outside.y)});
    path.push({x: toD.hallPt.x, y: (toD.via && toD.via.length ? toD.via[toD.via.length-1].y : toD.outside.y)});
    if (toD.via) for (let i = toD.via.length - 1; i >= 0; i--) path.push({x:toD.via[i].x, y:toD.via[i].y});
    path.push({x: toD.outside.x, y: toD.outside.y});
    path.push({x: toD.inside.x, y: toD.inside.y});
    path.push({x: spotPx.x, y: spotPx.y});
    return path;
  }
  // ---------- duvar/kapi navigasyonu: izgara + A* (karakterler sadece kapilardan gecer) ----------
  const NAV = { cell: 8, pad: 6, blocked: null, cw: Math.ceil(W / 8), ch: Math.ceil(H / 8) };
  function cutParts(parts, g0, g1) {
    const next = [];
    for (const [a, b] of parts) { if (g1 <= a || g0 >= b) { next.push([a, b]); continue; } if (g0 > a) next.push([a, g0]); if (g1 < b) next.push([g1, b]); }
    return next;
  }
  function buildNavMask() {
    if (NAV.blocked !== null) return NAV.blocked || null;
    if (CUSTOM) { NAV.blocked = 0; return null; }
    if (!doorList.length) { try { buildDoors(); } catch (e) {} }
    const C = NAV.cell, cw = NAV.cw, ch = NAV.ch, pad = NAV.pad;
    const blk = new Uint8Array(cw * ch);
    const markV = (x, y0, y1) => {
      if (y1 < y0) { const t = y0; y0 = y1; y1 = t; }
      const ca = Math.max(0, Math.floor((y0 - pad) / C)), cb = Math.min(ch - 1, Math.floor((y1 + pad) / C));
      const cc = Math.max(0, Math.floor((x - pad) / C)), cd = Math.min(cw - 1, Math.floor((x + pad) / C));
      for (let cy = ca; cy <= cb; cy++) for (let cx = cc; cx <= cd; cx++) blk[cy * cw + cx] = 1;
    };
    const markH = (y, x0, x1) => {
      if (x1 < x0) { const t = x0; x0 = x1; x1 = t; }
      const ca = Math.max(0, Math.floor((x0 - pad) / C)), cb = Math.min(cw - 1, Math.floor((x1 + pad) / C));
      const cc = Math.max(0, Math.floor((y - pad) / C)), cd = Math.min(ch - 1, Math.floor((y + pad) / C));
      for (let cy = cc; cy <= cd; cy++) for (let cx = ca; cx <= cb; cx++) blk[cy * cw + cx] = 1;
    };
    const entA = 12.15 * TILE, entB = 14.45 * TILE, entY = PGY(262.38);
    for (const [x, y, w, h] of PLAN_WALLS) {
      const gx0 = PGX(x), gx1 = PGX(x + w), gy0 = PGY(y + h), gy1 = PGY(y);
      if (w < h) {
        const sx = (gx0 + gx1) / 2;
        let ya = Math.min(gy0, gy1), yb = Math.max(gy0, gy1);
        // Bina ön cephesinin (entY) güneyine taşan iç bölme duvarı (x≈25.15T) ön bahçede kesilir:
        // sağ bariyer kapısı (25..28T) ön bahçeden ulaşılabilir olsun, commuter'lar duvardan geçmesin.
        if (yb > entY + 2 && ya < entY && sx > 4.5 * TILE && sx < 27.4 * TILE) yb = entY;
        let parts = [[ya, yb]];
        for (const d of doorList) if (!d.horiz && Math.abs(d.cx - sx) <= 6) parts = cutParts(parts, d.cy - 16, d.cy + 16);
        for (const [a, b] of parts) markV(sx, a, b);
      } else {
        const sy = (gy0 + gy1) / 2; let parts = [[Math.min(gx0, gx1), Math.max(gx0, gx1)]];
        for (const d of doorList) if (d.horiz && Math.abs(d.cy - sy) <= 6) parts = cutParts(parts, d.cx - 16, d.cx + 16);
        if (Math.abs(sy - entY) < 8) parts = cutParts(parts, entA, entB);
        for (const [a, b] of parts) markH(sy, a, b);
      }
    }
    // Bina giris kapisi (entranceDoors) on duvardaki bosluk zaten entA..entB ile acik.
    NAV.blocked = blk;
    return blk;
  }
  function navCellOf(x, y) { return [clamp(Math.floor(x / NAV.cell), 0, NAV.cw - 1), clamp(Math.floor(y / NAV.cell), 0, NAV.ch - 1)]; }
  function navFree(x, y) { const b = NAV.blocked; if (!b) return true; const [cx, cy] = navCellOf(x, y); return !b[cy * NAV.cw + cx]; }
  function navNearest(cx, cy) {
    const b = NAV.blocked, cw = NAV.cw, ch = NAV.ch;
    if (!b[cy * cw + cx]) return cy * cw + cx;
    for (let r = 1; r < 16; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const nx = cx + dx, ny = cy + dy; if (nx < 0 || ny < 0 || nx >= cw || ny >= ch) continue;
      if (!b[ny * cw + nx]) return ny * cw + nx;
    }
    return -1;
  }
  function navLineClear(x0, y0, x1, y1) {
    if (!NAV.blocked) return true;
    const d = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(d / 3));
    for (let i = 0; i <= n; i++) { const t = i / n; if (!navFree(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t)) return false; }
    return true;
  }
  function navFindPath(sx, sy, tx, ty) {
    const blk = NAV.blocked; if (!blk) return [{ x: tx, y: ty }];
    const cw = NAV.cw, ch = NAV.ch, C = NAV.cell;
    const [scx, scy] = navCellOf(sx, sy), [gcx, gcy] = navCellOf(tx, ty);
    const sFree = !blk[scy * cw + scx], gFree = !blk[gcy * cw + gcx];
    const start = navNearest(scx, scy), goal = navNearest(gcx, gcy);
    if (start < 0 || goal < 0) return [{ x: tx, y: ty }];
    if (start === goal) {
      const out = [];
      if (sFree) out.push({ x: sx, y: sy });
      if (gFree && (sx !== tx || sy !== ty)) out.push({ x: tx, y: ty });
      if (!out.length) out.push({ x: (goal % cw + 0.5) * C, y: (Math.floor(goal / cw) + 0.5) * C });
      return out;
    }
    const N = cw * ch;
    const g = new Float32Array(N).fill(Infinity), came = new Int32Array(N).fill(-1), closed = new Uint8Array(N);
    const heap = [];
    const push = (f, i) => { heap.push([f, i]); let k = heap.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; const t = heap[p]; heap[p] = heap[k]; heap[k] = t; k = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (;;) { const l = k * 2 + 1, r = l + 1; let m = k; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === k) break; const t = heap[m]; heap[m] = heap[k]; heap[k] = t; k = m; } } return top; };
    const gx = goal % cw, gy = Math.floor(goal / cw);
    const hfun = (i) => { const dx = Math.abs(i % cw - gx), dy = Math.abs(Math.floor(i / cw) - gy); return Math.max(dx, dy) + 0.4142 * Math.min(dx, dy); };
    g[start] = 0; push(hfun(start), start);
    const DIRS = [[1,0,1],[-1,0,1],[0,1,1],[0,-1,1],[1,1,1.4142],[1,-1,1.4142],[-1,1,1.4142],[-1,-1,1.4142]];
    while (heap.length) {
      const cur = pop()[1]; if (closed[cur]) continue; closed[cur] = 1;
      if (cur === goal) break;
      const cx = cur % cw, cy = Math.floor(cur / cw);
      for (const [dx, dy, cost] of DIRS) {
        const nx = cx + dx, ny = cy + dy; if (nx < 0 || ny < 0 || nx >= cw || ny >= ch) continue;
        const ni = ny * cw + nx; if (blk[ni] || closed[ni]) continue;
        if (dx && dy && (blk[cy * cw + nx] || blk[ny * cw + cx])) continue;
        const ng = g[cur] + cost;
        if (ng < g[ni]) { g[ni] = ng; came[ni] = cur; push(ng + hfun(ni), ni); }
      }
    }
    const cells = []; for (let i = goal; i !== -1; i = came[i]) { cells.push(i); if (i === start) break; }
    if (cells[cells.length - 1] !== start) return [{ x: tx, y: ty }];
    cells.reverse();
    const pts = cells.map(i => ({ x: (i % cw + 0.5) * C, y: (Math.floor(i / cw) + 0.5) * C }));
    if (sFree) pts.unshift({ x: sx, y: sy });
    if (gFree) pts.push({ x: tx, y: ty });
    const sm = [pts[0]];
    let i = 0;
    while (i < pts.length - 1) {
      let j = pts.length - 1;
      while (j > i + 1 && !navLineClear(pts[i].x, pts[i].y, pts[j].x, pts[j].y)) j--;
      sm.push(pts[j]); i = j;
    }
    return sm;
  }
  function routeWaypoints(sx, sy, wps) {
    const list = (wps || []).filter(Boolean).map(p => Array.isArray(p) ? { x: p[0] * TILE, y: p[1] * TILE } : { x: p.x, y: p.y });
    if (CUSTOM || !buildNavMask()) return list;
    const out = [];
    let cx = sx, cy = sy;
    for (const w of list) {
      if (Math.hypot(w.x - cx, w.y - cy) < 1) continue;
      if (navLineClear(cx, cy, w.x, w.y)) { out.push({ x: w.x, y: w.y }); cx = w.x; cy = w.y; continue; }
      const seg = navFindPath(cx, cy, w.x, w.y);
      for (const p of seg) {
        const last = out.length ? out[out.length - 1] : { x: sx, y: sy };
        if (Math.hypot(p.x - last.x, p.y - last.y) > 0.5) out.push(p);
      }
      const lastP = out.length ? out[out.length - 1] : { x: sx, y: sy };
      cx = lastP.x; cy = lastP.y;
      if (navFree(w.x, w.y) && Math.hypot(lastP.x - w.x, lastP.y - w.y) > 0.5 && navLineClear(cx, cy, w.x, w.y)) { out.push({ x: w.x, y: w.y }); cx = w.x; cy = w.y; }
    }
    return out;
  }
  function routeNow(s, wps) { s.path = routeWaypoints(s.x, s.y, wps); }
  // Rastgele, birbirine yakın olmayan nokta seçimi: aynı kişi sürekli aynı yere gitmesin.
  function randomSpotInRoom(roomKey, fromX, fromY, minDist, padMulX, padMulY) {
    const r = rooms[roomKey]; if (!r) return null;
    const padX = Math.min(0.6, r.w * (padMulX || 0.24)), padY = Math.min(0.55, r.h * (padMulY || 0.25));
    let best = null, bestD = -1;
    for (let k = 0; k < 12; k++) {
      const tx = rand(r.x + padX, r.x + r.w - padX), ty = rand(r.y + padY, r.y + r.h - padY);
      const px2 = tx * TILE, py2 = ty * TILE;
      if (buildNavMask() && !navFree(px2, py2)) continue;
      const d = (fromX == null) ? minDist + 1 : Math.hypot(px2 - fromX, py2 - fromY);
      if (d > bestD) { bestD = d; best = [tx, ty]; }
      if (d >= (minDist || 0)) break;
    }
    return best;
  }
  function startRoutine(s, now) {
    if (s.pinned || s.pooled || s.poolExit || s.chatBusy) { s.nextDecision = now + (s.chatBusy ? 500 : 60000); return; }
    s.nextDecision = now + 3000 + Math.random() * 4000;
    if (s.leaving || s.boarded || s.pending || s.doing || s.returning) return;
    const isPatient = /^hasta/.test(s.id);
    // STAY_MIN (10 oyun dakikası) SABİT KALMA: hedefe varan karakter (personel + hasta) en az 10 oyun dakikası
    // orada kalır; bu süre içinde yakındakilerle sohbet eder (proximityChats). Süre dolmadan yeni yürüyüş yok.
    if (gameMinutes < (s.stayUntilMin || 0)) { s.nextDecision = now + 350 + Math.random() * 400; return; }
    if (isPatient) {
      // HASTA YOLCULUĞU: danışma -> doktor -> kantin/mola -> vezne -> çıkış (updatePatientJourney yönetir).
      // Kantin/mola koltuğunda oturan veya danışma/vezne gibi bir yerde bekleyen hasta yerinden kalkmaz;
      // yalnızca doktor odasındaki hasta odanın içinde yavaşça dolanır.
      if (s.seat) { s.nextDecision = now + 900; return; }
      if (s.pStage && s.pStage !== 'doctor') { s.nextDecision = now + 900 + Math.random() * 600; return; }
      const homeRoom = (s.patientSlot != null && PATIENT_SLOTS[s.patientSlot] && PATIENT_SLOTS[s.patientSlot].kind === 'doctor') ? PATIENT_SLOTS[s.patientSlot].room : s.room;
      const pr = rooms[homeRoom]; if (!pr || s.atRoom !== homeRoom) { s.nextDecision = now + 500; return; }
      s.walkMul = rand(0.46, 0.64);
      const pt = randomSpotInRoom(homeRoom, s.x, s.y, 42, 0.24, 0.26);
      if (!pt) { s.nextDecision = now + 800; return; }
      routeNow(s, [{ x: pt[0] * TILE, y: pt[1] * TILE }]);
      s.nextDecision = now + 1400 + Math.random() * 2800;
      return;
    }
    // ODA PERSONELİ (15 aktif personelin tamamı odalarında): rastgele noktalar arasında yavaşça dolaşır.
    const home = s.dutyRoom || s.room; const r = rooms[home]; if (!r) return;
    if (s.atRoom !== home) { sendStaffToRoom(s, home, s.dutyRole || 'staff', 1.1, now); return; }
    // MERVE (vezne / cashier): hasta vezneye geldiyse tezgahın arkasında hastanın tam karşısında durur (cashierBusy);
    // boş zamanında odasında dolaşır, ~3 saatte bir kantine kahveye gider ve vezneye döner. Rotasyona girmez.
    // MERVE ara sıra kocası Kürşat'a (Başhekim, admin odası) gider: karşı karşıya gelip birbirlerine "Seni seviyorum" derler.
    // Hasta vezne diyaloğunun ortasında değilse (cashierService yoksa) gider; hasta gelirse Merve dönene kadar bekler.
    if (s.id === 'merve' && s.dutyRole === 'cashier' && (!cashierService || cashierService.phase === 'done') && gameMinutes >= (merveLoveAt || 0)) {
      merveLoveAt = gameMinutes + 70 + Math.floor(Math.random() * 45); // ~70-115 oyun dk'da bir
      const lp0 = loveMeetingSpots();
      if (lp0) {
        s.pending = 'love'; s.destRoom = (rooms.support ? 'support' : 'admin'); s.seat = null; s.needAction = null; s.cashierBusy = false;
        s.walkMul = rand(0.78, 0.92);
        s.bubble = { text: "Kürşat'a gidiyorum... ❤", until: now + 3000 };
        s.nextDecision = now + 60000;
        routeNow(s, pathToRoom(s.atRoom, s.destRoom, [lp0.mx / TILE, lp0.my / TILE]));
        return;
      }
    }
    if (s.id === 'merve' && s.cashierBusy) { s.nextDecision = now + 350; return; }
    if (s.id === 'merve' && s.dutyRole === 'cashier' && gameMinutes >= (merveCoffeeAt || 0)) {
      merveCoffeeAt = gameMinutes + 180 + Math.floor(Math.random() * 40); // ~3-3.5 oyun saati (sık sık çıkmasın)
      s.pending = 'coffee'; s.destRoom = 'lounge'; s.seat = null; s.needAction = null;
      s.walkMul = rand(0.72, 0.86);
      s.bubble = { text: 'Kahve molası...', until: now + 3000 };
      s.nextDecision = now + 60000;
      routeNow(s, pathToRoom(s.atRoom, 'lounge', [rooms.lounge.x + 2.0, rooms.lounge.y + 3.5]));
      return;
    }
    s.walkMul = rand(0.36, 0.52);
    const pt = randomSpotInRoom(home, s.x, s.y, 44, 0.22, 0.24);
    if (!pt) { s.nextDecision = now + 800; return; }
    routeNow(s, [{ x: pt[0] * TILE, y: pt[1] * TILE }]);
    s.doing = null; s.pending = null;
    s.nextDecision = now + 250 + Math.random() * 700;
  }
  function arriveRoutine(s, now) {
    s.atRoom = s.destRoom;
    if (s.pending === 'duty') {
      // Görevli olduğu odaya vardı (rotasyonla gelen personel veya lounge/mola'ya geçen sosyal hasta):
      // odada en az STAY_MIN oyun dakikası kalır, sonra dolanmaya/sohbete devam eder.
      s.pending = null; s.doing = null; s.moving = false;
      if (s.isPatientJourney) { s.walkMul = 0.55; s.state = rooms[s.room] ? rooms[s.room].name : s.state; onPatientStageArrive(s, now); return; }
      s.walkMul = 0.42;
      s.state = rooms[s.room] ? rooms[s.room].name : s.state;
      s.stayUntilMin = gameMinutes + STAY_MIN;
      s.nextDecision = now + 150;
      return;
    }
    s.doing = s.pending; s.pending = null;
    // MERVE / herhangi bir karakter kahve içtiğinde Kahve barı %50 dolar (en fazla 100)
    if (s.doing === 'coffee' && s.needs) s.needs.coffee = clampNeed((s.needs.coffee || 0) + 50);
    s.actUntil = now + (s.doing === 'work' ? rand(22000, 38000) : s.doing === 'coffee' ? rand(4000, 6000) : s.doing === 'phone' ? rand(14000, 22000) : s.doing==='sleep' ? 20000 : rand(16000, 28000));
    if(s.doing==='sleep'){ s.sleepUntilMin = gameMinutes + 10; s.actUntil = now + 10*60*1000; s.bubble={text:'Uyuyor... (10 dk)', until: now+10000}; }
    if(s.doing==='coffee' && s.needAction==='hunger'){ s.bubble={text:'Yemek yiyor...', until: now+4000}; }
    s.nextTalk = now + 1200;
    if (s.doing === 'coffee') { playEffect('kahve_makinesi', 0.055); speakLine(s, { id: 'coffee', text: voiceLines.single?.coffee || 'Bir kahve lütfen.' }, now); }
    if (s.doing === 'love') { startLoveEncounter(s, now); s.actUntil = now + 14500; return; }
    // Dinlenmede sohbeti updateChats sırayla yönetir (tek konuşmacı)
    if (s.doing === 'phone') playEffect('telefon_zili', 0.045);
  }
  function speakLine(s, line, now, duration = 3200, force=false) {
    if (!line) return Promise.resolve(false);
    if (!force && !speechFree(now)) return Promise.resolve(false);
    s.bubble = { text: line.text, until: now + duration };
    activeSpeech = { who: s, until: now + duration };
    window.__speechBusyUntil = now + duration;
    const gender = s.gender === 'f' ? 'f' : 'm';
    // Hazır diyalog wav dosyası varsa sırayla çal (bitince sonraki)
    if (line.audio) {
      const p = playFileQueued(line.audio, 0.9);
      return p.then(() => { activeSpeech = { who: null, until: 0 }; window.__speechBusyUntil = 0; return true; }).catch(() => { activeSpeech = { who: null, until: 0 }; window.__speechBusyUntil = 0; return true; });
    }
    // Gemini TTS dene; kota/bağlantı hatasında yerel wav fallback
    let usedGemini = false;
    if (window.__kngSpeak) {
      try {
        const p = window.__kngSpeak(line.text, s);
        usedGemini = true;
        if (p && typeof p.catch === 'function') p.catch(() => { try { playFileQueued(`assets/office/voices/${gender}_${line.id}.wav`, 0.82); } catch {} });
      } catch {}
    }
    if (!usedGemini) {
      try { return playFileQueued(`assets/office/voices/${gender}_${line.id}.wav`, 0.82).then(()=>{ activeSpeech={who:null,until:0}; window.__speechBusyUntil=0; return true; }); } catch {}
    }
    return Promise.resolve(true);
  }
  function finishRoutine(s, now) {
    if (s.seat && s.doing !== 'work') releaseSeat(s.seat);
    if(s.needAction==='coffee') s.needs.coffee = clampNeed((s.needs.coffee||0) + 50);
    if(s.needAction==='hunger' || s.needAction==='eat') s.needs.hunger = clampNeed((s.needs.hunger||0) + 50);
    if(s.needAction==='energy' || s.doing==='sleep') s.needs.energy = clampNeed((s.needs.energy||0) + 50);
    s.needAction = null;
    s.doing = null; s.seat = null; s.bubble = null;
    routeNow(s, pathToRoom(s.atRoom, s.room, [rooms[s.room].x + 1.4, rooms[s.room].y + rooms[s.room].h - 1.1]));
    s.destRoom = s.room; s.returning = true;
    s.nextDecision = now + 12000 + Math.random() * 12000;
  }
  let conversations = [];
  let nextConvoAt = 0;
  // Bir karakterin aktif sohbetini nazikçe sonlandırır (rotasyon / oda değişimi sırasında).
  function stopChat(s) {
    if (!s || !s.chatBusy) return;
    for (const c of conversations) {
      if (c.a === s || c.b === s) {
        const o = c.a === s ? c.b : c.a;
        if (o) { o.chatBusy = false; if (o.bubble && activeSpeech.who !== o) o.bubble = null; }
      }
    }
    conversations = conversations.filter(c => c.a !== s && c.b !== s);
    s.chatBusy = false; if (s.bubble && activeSpeech.who !== s) s.bubble = null;
  }

  const cashierLines = [
    {id:'chat_05', text:'Buyurun, muayene ücreti 250 lira.'},
    {id:'chat_06', text:'Fişinizi kestim, iyi günler dilerim.'},
    {id:'chat_07', text:'Ödeme nakit mi, kart mı?'},
    {id:'chat_08', text:'SGK provizyonu onaylandı, fark ücreti kaldı.'},
    {id:'chat_09', text:'Sıradaki hasta lütfen, vezneye yaklaşın.'}
  ];
  const cashierAngryLines = [
    {id:'chat_00', text:'Ya yeter! Burada bağırmayın, sıra var!'},
    {id:'chat_01', text:'Fişiniz yoksa işlem yapamam, kavga etmeyin!'},
    {id:'chat_02', text:'Parayı eksik getirmişsiniz, böyle olmaz!'},
    {id:'chat_03', text:'Lütfen sakin olun, herkese tek tek bakıyorum!'}
  ];
  // ==========================================================================
  //  VEZNE SERVİSİ (Merve Yılmaz <-> hasta):
  //   • Hasta vezneye gelince tezgahın önündeki müşteri noktasında durur; Merve vezne odasında
  //     değilse (ör. kahve molasında) Merve gelene kadar orada bekler.
  //   • Merve tezgahın arkasında hastanın TAM KARŞISINA gelir (aynı x, hasta yukarı / Merve aşağı bakar).
  //   • Diyalog: Hasta "Ne kadar ücret çıktı?" sorar → Merve her seferinde FARKLI bir fiyat söyler
  //     → hasta "Parayı ödedim." deyip (en az 1 saat kuralı da tamamsa) hastaneden çıkar.
  // ==========================================================================
  // Vezne diyaloğu (tam metin): Merve (vezne görevlisi) <-> hasta, sırayla balonlarda gösterilir.
  // Veznede söylenecek muayene / tetkik çeşitleri (her işlemde bir öncekinden farklı seçilir)
  const CASHIER_EXAMS = [
    "Tam Kan Sayımı (Hemogram)", "Biyokimya Testleri", "Hormon Testleri", "İdrar Tahlili", "Gaita (Dışkı) Tahlili", "Kan Gazı Analizi", "Koagülasyon (Pıhtılaşma) Testleri", "Sedimantasyon ve CRP", "Alerji Testleri", "Genetik ve DNA Testleri", "Kültür ve Antibiyogram Testleri", "Seroloji ve ELISA Testleri", "Biyopsi ve Patoloji İncelemeleri", "Röntgen (Direkt Grafi)", "Ultrasonografi (USG)", "Renkli Doppler Ultrasonografi", "Bilgisayarlı Tomografi (BT)", "Manyetik Rezonans Görüntüleme (MR / Emar)", "Mamografi", "Kemik Dansitometrisi (Kemik Yoğunluğu Ölçümü)", "Sintigrafi", "PET-CT", "Anjiyografi", "Elektrokardiyografi (EKG)", "Ekokardiyografi (EKO)", "Efor Testi (Treadmill)", "Tansiyon Holter", "Ritim Holter", "Elektroensefalografi (EEG)", "Elektromiyografi (EMG)", "Uyku Testi (Polisomnografi)", "Solunum Fonksiyon Testi (SFT)", "Endoskopi (Gastroskopi)", "Kolonoskopi", "Bronkoskopi", "Sistoskopi", "Odyometri (İşitme Testi)", "Timpanometri", "Görme Alanı Testi", "Göz Anjiyosu (FFA)", "OCT (Göz Tomografisi)", "Ürodinami", "Smear Testi", "NST (Non-Stres Test)", "HSG (İlaçlı Rahim Filmi)"
  ];
  let cashierLastExam = '';
  function cashierNewExam() {
    let v = cashierLastExam, tries = 0;
    while (v === cashierLastExam && tries++ < 80) v = CASHIER_EXAMS[Math.floor(Math.random() * CASHIER_EXAMS.length)];
    cashierLastExam = v; return v;
  }
  const CASHIER_SCRIPT = [
    { who: 'merve',   text: 'Hoş geldiniz. Nasıl yardımcı olabilirim?', ms: 2600 },
    { who: 'patient', dyn: 'exam2', ms: 4200 }, // "Merhaba. <Muayene/Tetkik> ücretini ödemek için gelmiştim." (her seferinde farkli)
    { who: 'merve',   text: 'T.C. kimlik numaranız?', ms: 2200 },
    { who: 'patient', dyn: 'tc', ms: 2200 },   // her seferinde farkli T.C. kimlik numarasi
    { who: 'merve',   dyn: 'fee', ms: 2600 },  // her seferinde farkli ucret
    { who: 'patient', text: 'Kart, temassız.', ms: 2200 },
    { who: 'merve',   dyn: 'exam7', ms: 3400 } // "Tamam, <Muayene/Tetkik> makbuzunuz burada. Geçmiş olsun."
  ];
  const CASHIER_PRICES = [180, 225, 260, 310, 340, 395, 420, 460, 500, 540, 575, 610, 650, 700, 740, 790, 825, 870, 910, 950];
  let cashierLastPrice = 0, cashierService = null;
  // Her vezne isleminde farkli 11 haneli T.C. kimlik numarasi (ilk hane 0 olmaz)
  function cashierNewTC() {
    let t = String(1 + Math.floor(Math.random() * 9));
    for (let i = 0; i < 10; i++) t += String(Math.floor(Math.random() * 10));
    return t;
  }
  // Ücret her seferinde farklı (bir önceki fiyatla aynı olmaz)
  function cashierNewFee() {
    let v = cashierLastPrice, tries = 0;
    while (v === cashierLastPrice && tries++ < 60) v = CASHIER_PRICES[Math.floor(Math.random() * CASHIER_PRICES.length)];
    cashierLastPrice = v; return v;
  }
  function cashierSpotPatient() { return [rooms.cashier.x + 1.35, rooms.cashier.y + 2.62]; }
  function cashierSpotMerve() { return [rooms.cashier.x + 1.35, rooms.cashier.y + 1.78]; }
  function cashierNextPrice() {
    let v = cashierLastPrice, tries = 0;
    while (v === cashierLastPrice && tries++ < 40) v = CASHIER_PRICES[Math.floor(Math.random() * CASHIER_PRICES.length)];
    cashierLastPrice = v; return v;
  }
  function updateCashierService(now) {
    const merve = staff.find(s => s.id === 'merve'); if (!merve) return;
    const ps = cashierSpotPatient(), ms = cashierSpotMerve();
    const px = ps[0] * TILE, py = ps[1] * TILE, mx = ms[0] * TILE, my = ms[1] * TILE;
    if (cashierService) { const p = cashierService.p; if (!p || p.pooled || p.poolExit || p.pStage !== 'cashier') cashierService = null; }
    // Veznede odemeyi bekleyen ilk hasta
    let waiting = null;
    for (let i = 5; i < 10; i++) { const p = slotPatient[i]; if (p && !p.pooled && !p.poolExit && p.pStage === 'cashier' && !p.cashierPaid) { waiting = p; break; } }
    const merveHere = merve.atRoom === 'cashier';
    if (waiting || cashierService) {
      merve.cashierBusy = true;
      if (!merveHere) {
        // Merve vezneye gelene kadar hasta orada bekler (kahve molasindaysa bitince doner)
        if (!merve.pending && !merve.returning && !merve.path.length && !merve.doing) {
          merve.nextDecision = now + 200;
          sendStaffToRoom(merve, 'cashier', 'cashier', 1.0, now);
        }
      } else if (!merve.pending && !merve.doing && !merve.path.length && Math.hypot(merve.x - mx, merve.y - my) > 5) {
        // Vezne odasindaysa tezgahin arkasindaki yerine gec
        merve.walkMul = 0.55; merve.dir = 'down';
        routeNow(merve, [{ x: mx, y: my }]);
      }
    } else {
      merve.cashierBusy = false;
    }
    if (waiting) {
      if (!cashierService) {
        const merveReady = merveHere && !merve.pending && !merve.path.length && Math.hypot(merve.x - mx, merve.y - my) < 14;
        const patReady = !waiting.path.length && !waiting.pending && Math.hypot(waiting.x - px, waiting.y - py) < 22;
        if (merveReady && patReady) cashierService = { p: waiting, phase: 'lines', idx: 0, nextAt: now + 140, tc: cashierNewTC(), fee: cashierNewFee(), exam: cashierNewExam() };
      }
      if (cashierService) {
        const p = cashierService.p;
        if (cashierService.phase === 'lines') {
          if (now >= cashierService.nextAt) {
            const line = CASHIER_SCRIPT[cashierService.idx];
            if (line) {
              cashierService.idx++;
              let text = line.text;
              if (line.dyn === 'tc') text = cashierService.tc + '.';
              else if (line.dyn === 'fee') text = cashierService.fee + ' TL, kart mı nakit mi?';
              else if (line.dyn === 'exam2') text = 'Merhaba. ' + cashierService.exam + ' ücretini ödemek için gelmiştim.';
              else if (line.dyn === 'exam7') text = 'Tamam, ' + cashierService.exam + ' makbuzunuz burada. Geçmiş olsun.';
              // Tam karsilikli bakis: hasta yukari (Merve'ye), Merve asagi (hastaya)
              p.dir = 'up'; merve.dir = 'down';
              if (line.who === 'merve') merve.bubble = { text, until: now + line.ms };
              else p.bubble = { text, until: now + line.ms };
              cashierService.nextAt = now + line.ms + 260;
            } else {
              // Son satir (Merve: "Tamam, makbuzunuz burada. Geçmiş olsun.") gosterildi: hasta odedi ve HEMEN cikar (beklemez)
              p.cashierPaid = true;
              p.stageUntil = gameMinutes; // bekleme yok: odeme biter bitmez cikisa yonelir
              cashierService.phase = 'done'; cashierService.nextAt = now + 300;
            }
          }
        } else if (cashierService.phase === 'done') {
          if (now >= cashierService.nextAt || !p || p.pStage !== 'cashier' || p.pooled) cashierService = null;
        }
      }
    }
  }
  // ==========================================================================
  //  KÜRŞAT & MERVE AŞK BULUŞMASI:
  //   • Merve ara sıra kahve molası dışında kocası Başhekim Kürşat'a (admin odası) gider.
  //   • Kürşat odada onun tam karşısına geçer: Merve altta yukarı bakar, Kürşat üstte aşağı bakar.
  //   • Merve: "Seni seviyorum. ❤" → Kürşat: "Ben de seni seviyorum. ❤" (balonlarda sırayla).
  //   • Sonra Merve veznesine (cashier) döner; hasta bekliyorsa gelince ilgilenir.
  // ==========================================================================
  let loveEnc = null;
  function loveMeetingSpots() {
    const r = rooms.support || rooms.admin; if (!r) return null; // BAŞHEKİM ODASI
    const cands = [[0.5,0.56],[0.46,0.52],[0.54,0.6],[0.4,0.58],[0.6,0.54],[0.35,0.52],[0.65,0.58],[0.5,0.66],[0.5,0.46]];
    const ok = (p) => p[0] > r.x + 0.35 && p[0] < r.x + r.w - 0.35 && p[1] > r.y + 0.35 && p[1] < r.y + r.h - 0.35 && (!buildNavMask() || navFree(p[0] * TILE, p[1] * TILE));
    for (const c of cands) {
      const bx = r.x + r.w * c[0], by = r.y + r.h * c[1];
      const m = [bx, by + 0.66], k = [bx, by - 0.66];
      if (ok(m) && ok(k)) return { mx: m[0] * TILE, my: m[1] * TILE, kx: k[0] * TILE, ky: k[1] * TILE };
    }
    const fp = freePosInRoom(rooms.support ? 'support' : 'admin');
    return { mx: fp[0], my: fp[1], kx: fp[0], ky: fp[1] - 21 };
  }
  function startLoveEncounter(merve, now) {
    const ks = staff.find(x => x.id === 'kursat');
    const lp = loveMeetingSpots();
    merve.bubble = null;
    if (!ks || !lp || ks.pooled) { merve.doing = null; finishRoutine(merve, now); return; }
    merve.x = lp.mx; merve.y = lp.my; merve.path = []; merve.moving = false; merve.dir = 'up'; merve.pinned = true; merve.chatBusy = true;
    stopChat(ks); clearStaffAction(ks);
    ks.pinned = true; ks.chatBusy = true; ks.dir = 'down';
    routeNow(ks, [{ x: lp.kx, y: lp.ky }]);
    ks.nextDecision = now + 60000;
    loveEnc = { merve, kursat: ks, phase: 'walk', nextAt: now + 2800, mx: lp.mx, my: lp.my, kx: lp.kx, ky: lp.ky };
  }
  function endLoveEncounter(now) {
    if (!loveEnc) return;
    const { merve, kursat } = loveEnc;
    loveEnc = null;
    merve.bubble = null; kursat.bubble = null;
    merve.pinned = false; merve.chatBusy = false; kursat.pinned = false; kursat.chatBusy = false;
    if (!merve.pooled && merve.doing === 'love') finishRoutine(merve, now);
    kursat.dir = 'down'; kursat.nextDecision = now + 900 + Math.random() * 1600;
  }
  function updateLoveEncounter(now) {
    if (!loveEnc) return;
    const { merve, kursat } = loveEnc;
    if (!merve || !kursat || merve.pooled || kursat.pooled || !merve.pinned) { endLoveEncounter(now); return; }
    if (loveEnc.phase === 'walk') {
      if (Math.hypot(kursat.x - loveEnc.kx, kursat.y - loveEnc.ky) < 6 || !kursat.path.length || now >= loveEnc.nextAt) {
        kursat.x = loveEnc.kx; kursat.y = loveEnc.ky; kursat.path = []; kursat.moving = false; kursat.dir = 'down';
        merve.dir = 'up'; merve.path = []; merve.moving = false;
        loveEnc.phase = 'say1'; loveEnc.nextAt = now + 250; loveEnc.sayUntil = now + 3000;
      }
      return;
    }
    if (loveEnc.phase === 'say1') {
      if (now >= loveEnc.nextAt) {
        merve.dir = 'up'; kursat.dir = 'down';
        merve.bubble = { text: 'Seni seviyorum. ❤', until: loveEnc.sayUntil };
        loveEnc.nextAt = now + 3050; loveEnc.phase = 'say2';
      }
      return;
    }
    if (loveEnc.phase === 'say2') {
      if (now >= loveEnc.nextAt) {
        merve.bubble = null;
        kursat.bubble = { text: 'Ben de seni seviyorum. ❤', until: now + 3000 };
        loveEnc.nextAt = now + 3100; loveEnc.phase = 'done';
      }
      return;
    }
    if (loveEnc.phase === 'done' && now >= loveEnc.nextAt) endLoveEncounter(now);
  }
  function updateCashier(now){
    updateCashierService(now);
    updateLoveEncounter(now);
  }
  const MAX_CONVERSATIONS = 3; // aynı anda en fazla 3 sohbet çifti (ses tek sırada akar)
  function proximityChats(now) {
    if (conversations.length >= MAX_CONVERSATIONS || now < nextConvoAt) return;
    for (const [key, r] of Object.entries(rooms)) {
      if (key === 'hall' || key === 'cashier') continue; // vezne diyalogu asagida ozel yonetilir
      const list = staff.filter(s => !s.pooled && !s.shuttleCommuter && !s.leaving && !s.boarded && !s.pinned && !s.poolExit && s.room === key && s.atRoom === key && !s.pending && !s.doing && !s.returning && !s.chatBusy);
      if (list.length < 2) continue;
      for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
        const a = list[i], b = list[j];
        if (Math.hypot(a.x - b.x, a.y - b.y) > 44) continue;
        const script = newsDialogues[Math.floor(Math.random() * newsDialogues.length)];
        if (!script || script.length < 2) continue;
        a.chatBusy = true; b.chatBusy = true; a.path = []; b.path = [];
        a.dir = b.x >= a.x ? 'right' : 'left'; b.dir = a.x >= b.x ? 'right' : 'left';
        conversations.push({ a, b, script, idx: 0, next: now + 350 });
        nextConvoAt = now + 1100 + Math.random() * 900;
        return;
      }
    }
  }
  function updateChats(now) {
    conversations = conversations.filter(c => {
      const ok = c.a && c.b && !c.a.leaving && !c.b.leaving && !c.a.boarded && !c.b.boarded && !c.a.pooled && !c.b.pooled && !c.a.shuttleCommuter && !c.b.shuttleCommuter && !c.a.poolExit && !c.b.poolExit;
      if (!ok) { if(c.a && c.a.bubble && activeSpeech.who!==c.a) c.a.bubble=null; if(c.b && c.b.bubble && activeSpeech.who!==c.b) c.b.bubble=null; if (c.a) c.a.chatBusy = false; if (c.b) c.b.chatBusy = false; return false; }
      return true;
    });
    proximityChats(now);
    for (const c of conversations.slice()) {
      if (c.busy) continue;
      if (now < c.next) continue;
      if (!speechFree(now)) { c.next = now + 300; continue; }
      const line = c.script[c.idx];
      if (!line) { conversations = conversations.filter(x=>x!==c); c.a.chatBusy=false; c.b.chatBusy=false; nextConvoAt = now + 1500 + Math.random()*1200; continue; }
      const speaker = line.who === 'a' ? c.a : c.b;
      c.busy = true;
      Promise.resolve(speakLine(speaker, line, now, 6000, true)).then((ok) => {
        c.busy = false;
        if (ok) {
          c.idx++;
          c.next = performance.now() + 350; // bir sonraki satıra kısa ara
          if (c.idx >= c.script.length) { conversations = conversations.filter(x=>x!==c); c.a.chatBusy=false; c.b.chatBusy=false; nextConvoAt = performance.now() + 1500 + Math.random()*1200; }
        } else {
          c.next = performance.now() + 400;
        }
      }).catch(() => { c.busy = false; c.next = performance.now() + 500; });
    }
  }
  function wrapText(text, maxW, size, maxLines = 2) {
    ctx.font = 'bold ' + size + 'px monospace';
    const words = String(text).split(' '), lines = [];
    let line = '';
    for (const w of words) {
      const test = line ? line + ' ' + w : w;
      if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = w; } else line = test;
    }
    if (line) lines.push(line);
    return lines.slice(0, maxLines || 2);
  }
  function speechBubble(cx, cy, text) {
    const size = 7, lines = wrapText(text, 156, size, 4); // uzun vezne diyaloglari tam gorunsun (en fazla 4 satir)
    if (!lines.length) return;
    ctx.font = 'bold ' + size + 'px monospace';
    const w = Math.max(...lines.map(l => ctx.measureText(l).width)) + 12, h = lines.length * 10 + 8;
    ctx.save();
    ctx.translate(Math.round(cx), Math.round(cy));
    const x = -w / 2, y = -h / 2;
    ctx.fillStyle = '#2c343b44'; ctx.fillRect(x + 2, y + 2, w, h);
    ctx.fillStyle = '#f7f4e8'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#dcd6c3'; ctx.fillRect(x, y, w, 2);
    ctx.fillStyle = '#f7f4e8'; ctx.fillRect(-3, y + h - 1, 6, 4);
    ctx.fillStyle = '#33403f'; ctx.font = 'bold ' + size + 'px monospace'; ctx.textAlign='left';
    lines.forEach((l, i) => ctx.fillText(l, x + 6, y + 10 + i * 10));
    ctx.restore();
  }

  // ---------- world ----------
  // ---------- world (Kantan tarzı görünüm) ----------
  // Her odanın kendi zemin deseni; beyaz çerçeveli duvarlar; otomatik kayar çift kanat kapılar.
  const WALL_FILL = '#eef1f4', WALL_HI = '#ffffff', WALL_LOW = '#ccd4dd', WALL_LINE = '#2c3447';
  const CORRIDOR_STYLE = { kind: 'tile', a: '#c2c9cf', b: '#bcc4ca', line: '#9fa8b0', hi: '#dde3e7' };
  const FLOOR_STYLES = {
    lounge:     { kind: 'plank',  a: '#8a8551', b: '#7f7a48', line: '#6a663a', hi: '#9c965f' },
    kantin:     { kind: 'plank',  a: '#7d7a49', b: '#737040', line: '#605d34', hi: '#8f8b58' },
    buffet:     { kind: 'tile',   a: '#b9c2c7', b: '#afb9be', line: '#939ea4', hi: '#d3dadd' },
    psychiatry: { kind: 'carpet', a: '#5c7268', b: '#556a60', line: '#4a5d54' },
    toilet:     { kind: 'tile',   a: '#bcc9d1', b: '#b1bfc8', line: '#93a3ad', hi: '#d5e0e6' },
    lifts:      { kind: 'tile',   a: '#9aa6b0', b: '#909ca6', line: '#76828d', hi: '#b6c1ca' },
    archive:    { kind: 'carpet', a: '#6b6255', b: '#635b4f', line: '#544d43' },
    admin:      { kind: 'plank',  a: '#7f4f59', b: '#754751', line: '#603840', hi: '#91606a' },
    support:    { kind: 'carpet', a: '#566c79', b: '#4f6470', line: '#445660' },
    foyer:      { kind: 'tile',   a: '#c2c9cf', b: '#bcc4ca', line: '#9fa8b0', hi: '#dde3e7' },
    mola:       { kind: 'plank',  a: '#8d915b', b: '#828652', line: '#6c7043', hi: '#9ea267' },
    bahce:      { kind: 'tile',   a: '#7d9a70', b: '#76916a', line: '#5d7854', hi: '#93ad86' },
    consult:    { kind: 'plank',  a: '#8a6a4c', b: '#7f6044', line: '#6a4f38', hi: '#9c7a5a' },
    stairs:     { kind: 'tile',   a: '#c7ced5', b: '#bdc5cd', line: '#a1abb4', hi: '#dee4e9' },
    neurology:  { kind: 'tile',   a: '#b7c6c4', b: '#adbdbb', line: '#91a3a1', hi: '#d0dddb' },
    muayene2:   { kind: 'tile',   a: '#bfc9c2', b: '#b5c0b9', line: '#98a69e', hi: '#d6dfd8' },
    cashier:    { kind: 'plank',  a: '#9a744b', b: '#8e6a43', line: '#775736', hi: '#ad8659' },
    account:    { kind: 'carpet', a: '#535f7a', b: '#4c5871', line: '#414b61' },
    reception:  { kind: 'tile',   a: '#cfc9b6', b: '#c4bea9', line: '#aaa48f', hi: '#e4dfcf' },
    waiting:    { kind: 'carpet', a: '#7b6068', b: '#725860', line: '#614a52' }
  };
  function floorFill(x0, y0, w, h, st) {
    box(x0, y0, w, h, st.a);
    const x1 = x0 + w, y1 = y0 + h;
    if (st.kind === 'tile') {
      const ts = 16;
      for (let ty = y0; ty < y1; ty += ts) for (let tx = x0; tx < x1; tx += ts) {
        const cw = Math.min(ts, x1 - tx), ch = Math.min(ts, y1 - ty);
        const alt = (((tx - x0) / ts + (ty - y0) / ts) & 1) === 1;
        box(tx, ty, cw, ch, alt ? st.b : st.a);
        box(tx, ty, cw, 1, st.hi);
        box(tx, ty, 1, ch, st.hi);
        box(tx, ty + ch - 1, cw, 1, st.line);
        box(tx + cw - 1, ty, 1, ch, st.line);
      }
    } else if (st.kind === 'plank') {
      const ph = 10; let row = 0;
      for (let ty = y0; ty < y1; ty += ph, row++) {
        const hh = Math.min(ph, y1 - ty);
        box(x0, ty, w, hh, (row % 2) ? st.b : st.a);
        box(x0, ty, w, 1, st.hi);
        box(x0, ty + hh - 1, w, 1, st.line);
        const off = (row % 2) ? 21 : 0;
        for (let sx = x0 - off + 24; sx < x1 - 2; sx += 42) if (sx > x0 + 2) box(sx, ty + 1, 1, hh - 2, st.line);
      }
    } else { // carpet (ditherli)
      for (let ty = y0; ty < y1; ty += 4) for (let tx = x0; tx < x1; tx += 4) {
        const odd = ((((tx - x0) >> 2) + ((ty - y0) >> 2)) & 1) === 1;
        box(tx, ty, Math.min(4, x1 - tx), Math.min(4, y1 - ty), odd ? st.b : st.a);
        box(tx + (odd ? 2 : 0), ty + 1, 1, 1, st.line);
        box(tx + (odd ? 0 : 2), ty + 3, 1, 1, st.hi || st.b);
      }
    }
  }
  function wallH(xa, xb, y) {
    const x = Math.min(xa, xb), w = Math.abs(xb - xa);
    if (w <= 0) return;
    box(x, y - 4, w, 8, WALL_LINE);
    box(x + 1, y - 3, Math.max(0, w - 2), 6, WALL_FILL);
    box(x + 1, y - 3, Math.max(0, w - 2), 1, WALL_HI);
    box(x + 1, y + 2, Math.max(0, w - 2), 1, WALL_LOW);
  }
  function wallV(x, ya, yb) {
    const y = Math.min(ya, yb), h = Math.abs(yb - ya);
    if (h <= 0) return;
    box(x - 4, y, 8, h, WALL_LINE);
    box(x - 3, y + 1, 6, Math.max(0, h - 2), WALL_FILL);
    box(x - 3, y + 1, 1, Math.max(0, h - 2), WALL_HI);
    box(x + 2, y + 1, 1, Math.max(0, h - 2), WALL_LOW);
  }
  const doorList = [];
  function buildDoors() {
    doorList.length = 0;
    if (CUSTOM) {
      // Kapılar map.d bitmask'inden: N=1, E=2, S=4, W=8 (kenar ortası kapı merkezidir)
      const dm = LAYOUT.map.d;
      const add = (cx, cy, horiz) => {
        // ana giriş kapısı entranceDoors() tarafından çizilir
        if (horiz && Math.abs(cy - 32 * TILE) < 1 && cx > 12 * TILE + 6 && cx < 15 * TILE - 6) return;
        if (doorList.some(d => d.horiz === horiz && Math.abs(d.cx - cx) < 1 && Math.abs(d.cy - cy) < 1)) return;
        doorList.push({ cx, cy, horiz, open: 0 });
      };
      for (let ty = 0; ty < ROWS; ty++) for (let tx = 0; tx < COLS; tx++) {
        const b = dm[ty * COLS + tx]; if (!b) continue;
        if (b & 1) add((tx + 0.5) * TILE, ty * TILE, true);
        if (b & 4) add((tx + 0.5) * TILE, (ty + 1) * TILE, true);
        if (b & 8) add(tx * TILE, (ty + 0.5) * TILE, false);
        if (b & 2) add((tx + 1) * TILE, (ty + 0.5) * TILE, false);
      }
      return;
    }
    // PLAN kapıları (plan-referans.pdf)
    const midY = (a, b) => (PGY(a) + PGY(b)) / 2, midX = (a, b) => (PGX(a) + PGX(b)) / 2;
    const add = (room, cx, cy, horiz) => doorList.push({ room, cx, cy, horiz: !!horiz, open: 0 });
    const RL = PGX(247.62), RC = PGX(292.26), RH = PGX(345.06), RV = PGX(384.66);
    add('lounge', RL, midY(618.78, 658.38), false);
    add('buffet', midX(247.62, 292.26), PGY(658.38), true);
    add('psychiatry', RL, midY(579.18, 618.78), false);
    add('toilet', RL, midY(539.58, 579.18), false);
    add('lifts', RL, midY(499.98, 539.58), false);
    add('admin', RL, midY(420.78, 460.38), false);
    add('support', RL, midY(356.5, 420.78), false);
    add('mola', RH, midY(618.78, 671.58), false);
    add('consult', RC, midY(579.18, 618.78), false);
    add('neurology', RC, midY(486.78, 539.58), false);
    add('muayene2', RC, midY(433.98, 486.78), false);
    add('cashier', RC, midY(381.18, 433.98), false);
    add('account', RV, midY(381.18, 433.98), false);
  }
  // Harita kenarında kapı var mı? (iki komşu karonun zıt bitleri birlikte kontrol edilir)
  function mapEdgeHasDoor(tx, ty, bit) {
    if (tx < 0 || ty < 0 || tx >= COLS || ty >= ROWS) return false;
    const dm = LAYOUT.map.d, i = ty * COLS + tx;
    if (dm[i] & bit) return true;
    const opp = bit === 1 ? 4 : bit === 4 ? 1 : bit === 8 ? 2 : 8;
    const nx = tx + (bit === 2 ? 1 : bit === 8 ? -1 : 0), ny = ty + (bit === 4 ? 1 : bit === 1 ? -1 : 0);
    if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) return false;
    return !!(dm[ny * COLS + nx] & opp);
  }
  function drawMapWalls() {
    const wm = LAYOUT.map.w;
    for (let ty = 0; ty < ROWS; ty++) for (let tx = 0; tx < COLS; tx++) {
      const w = wm[ty * COLS + tx]; if (!w) continue;
      const x = tx * TILE, y = ty * TILE;
      if ((w & 1) && !mapEdgeHasDoor(tx, ty, 1)) wallH(x, x + TILE, y);
      if ((w & 4) && !mapEdgeHasDoor(tx, ty, 4)) wallH(x, x + TILE, y + TILE);
      if ((w & 8) && !mapEdgeHasDoor(tx, ty, 8)) wallV(x, y, y + TILE);
      if ((w & 2) && !mapEdgeHasDoor(tx, ty, 2)) wallV(x + TILE, y, y + TILE);
    }
  }
  // plan-referans.pdf duvarları [x, y, w, h] (PDF pt)
  const PLAN_WALLS = [
    // (kantin oturma alanı birleştirildi; danışma etrafı ve giriş yanındaki serbest duvarlar kaldırıldı)
    // psikiyatri / tuvalet / asansör / destek birimi / vezne / muhasebe: 4 tarafı kapalı duvarlar
    [129,618.36,119.04,0.84],[129,578.76,119.04,0.84],[129,539.16,119.04,0.84],[129,356.08,119.04,0.84],
    [247.2,657.96,0.84,66.0],[291.84,657.96,0.84,66.0],[292.68,380.76,171.6,0.84],
    [128.16,140.04,0.84,584.76],[247.2,356.08,0.84,262.28],[291.84,380.76,0.84,238.44],[463.44,179.64,0.84,544.32],
    [508.08,140.04,0.84,583.92],[344.64,618.36,0.84,52.8],[384.24,380.76,0.84,52.8],
    
    [129,723.96,379.92,0.84],[292.68,671.16,171.6,0.84],[248.04,657.96,44.64,0.84],[292.68,618.36,171.6,0.84],
    [292.68,539.16,171.6,0.84],[129,499.56,119.04,0.84],[292.68,486.36,171.6,0.84],
    [292.68,433.56,171.6,0.84],[129,420.36,119.04,0.84],
    [129,261.96,335.28,0.84],
    [129,179.64,379.92,0.84],[129,140.04,379.92,0.84]
  ];
  function drawWalls() {
    if (CUSTOM) { drawMapWalls(); return; }
    const vSegs = [], hSegs = [];
    const entA = 12.15 * TILE, entB = 14.45 * TILE, entY = PGY(262.38);
    for (const [x, y, w, h] of PLAN_WALLS) {
      const gx0 = PGX(x), gx1 = PGX(x + w), gy0 = PGY(y + h), gy1 = PGY(y);
      if (w < h) {
        const sx = (gx0 + gx1) / 2;
        let ya = Math.min(gy0, gy1), yb = Math.max(gy0, gy1);
        // Bina ön cephesinin güneyine taşan iç bölme duvarı ön bahçede çizilmez (sağ bariyer kapısı yolu açık kalsın).
        if (yb > entY + 2 && ya < entY && sx > 4.5 * TILE && sx < 27.4 * TILE) yb = entY;
        vSegs.push({ x: sx, y0: ya, y1: yb });
      } else hSegs.push({ y: (gy0 + gy1) / 2, x0: gx0, x1: gx1 });
    }
    for (const s of vSegs) {
      let parts = [[Math.min(s.y0, s.y1), Math.max(s.y0, s.y1)]];
      for (const d of doorList) {
        if (d.horiz || Math.abs(d.cx - s.x) > 6) continue;
        const g0 = d.cy - 16, g1 = d.cy + 16, next = [];
        for (const [a, b] of parts) { if (g1 <= a || g0 >= b) { next.push([a, b]); continue; } if (g0 > a) next.push([a, g0]); if (g1 < b) next.push([g1, b]); }
        parts = next;
      }
      for (const [a, b] of parts) wallV(s.x, a, b);
    }
    for (const s of hSegs) {
      let parts = [[Math.min(s.x0, s.x1), Math.max(s.x0, s.x1)]];
      for (const d of doorList) {
        if (!d.horiz || Math.abs(d.cy - s.y) > 6) continue;
        const g0 = d.cx - 16, g1 = d.cx + 16, next = [];
        for (const [a, b] of parts) { if (g1 <= a || g0 >= b) { next.push([a, b]); continue; } if (g0 > a) next.push([a, g0]); if (g1 < b) next.push([g1, b]); }
        parts = next;
      }
      if (Math.abs(s.y - entY) < 8) {
        const next = [];
        for (const [a, b] of parts) { if (entB <= a || entA >= b) { next.push([a, b]); continue; } if (entA > a) next.push([a, entA]); if (entB < b) next.push([entB, b]); }
        parts = next;
      }
      for (const [a, b] of parts) wallH(a, b, s.y);
    }
  }
  function drawDoor(d) {
    const half = 16, slide = Math.round(d.open * 15);
    if (d.horiz) { // yatay duvardaki (N/S kenarı) kayar çift kanat kapı
      const cx = d.cx, cy = d.cy, top = cy - 4, bot = cy + 4;
      box(cx - half, cy - 5, 32, 1, WALL_LINE); box(cx - half, cy + 4, 32, 1, WALL_LINE);
      ctx.save();
      ctx.beginPath(); ctx.rect(cx - half, cy - 4, 32, 8); ctx.clip();
      const lx = cx - half - slide;
      box(lx, top, 16, 9, '#2e384c'); box(lx + 1, top + 1, 14, 7, '#b9c7d3');
      box(lx + 1, top + 1, 14, 1, '#dde6ec'); box(lx + 1, bot - 2, 14, 2, '#93a5b3');
      box(lx + 11, cy - 1, 4, 2, '#3c4a63');
      const rx = cx + half + slide - 16;
      box(rx, top, 16, 9, '#2e384c'); box(rx, top + 1, 14, 7, '#b9c7d3');
      box(rx, top + 1, 14, 1, '#dde6ec'); box(rx, bot - 2, 14, 2, '#93a5b3');
      box(rx + 1, cy - 1, 4, 2, '#3c4a63');
      ctx.restore();
      return;
    }
    const cx = d.cx, cy = d.cy;
    // kapı boşluğu zemini görünür; koyu söve çizgileri
    box(cx - 5, cy - half, 1, 32, WALL_LINE); box(cx + 4, cy - half, 1, 32, WALL_LINE);
    ctx.save();
    ctx.beginPath(); ctx.rect(cx - 4, cy - half, 8, 32); ctx.clip();
    // üst kanat
    let ty = cy - half - slide;
    box(cx - 4, ty, 9, 16, '#2e384c'); box(cx - 3, ty + 1, 7, 14, '#b9c7d3');
    box(cx - 3, ty + 1, 1, 14, '#dde6ec'); box(cx + 1, ty + 1, 2, 14, '#93a5b3');
    box(cx - 1, ty + 11, 2, 4, '#3c4a63');
    // alt kanat
    let by = cy + slide;
    box(cx - 4, by, 9, 16, '#2e384c'); box(cx - 3, by + 1, 7, 14, '#b9c7d3');
    box(cx - 3, by + 1, 1, 14, '#dde6ec'); box(cx + 1, by + 1, 2, 14, '#93a5b3');
    box(cx - 1, by + 1, 2, 4, '#3c4a63');
    ctx.restore();
  }
  let lastDoorSfx = 0;
  function drawDoors() {
    if (!doorList.length) buildDoors();
    const tnow = performance.now();
    for (const d of doorList) {
      const near = staff.some(s => !s.pooled && !s.boarded && Math.hypot(s.x - d.cx, s.y - d.cy) < 34);
      if (near && !d.wasNear && d.open < 0.15 && tnow > lastDoorSfx + 1100) {
        lastDoorSfx = tnow; try { playEffect('kapi_zili', 0.12); } catch (e) {}
      }
      d.wasNear = near;
      d.open += ((near ? 1 : 0) - d.open) * 0.22;
      if (d.open < 0.01) d.open = 0; else if (d.open > 0.99) d.open = 1;
      drawDoor(d);
    }
  }
  function ground() {
    // dış alan: düz zemin — çevrede yeşillik yok; sadece kat planı + yol görünür
    const MX0 = -256, MY0 = -256, MX1 = W + 256, MY1 = H + 256;
    box(MX0, MY0, MX1 - MX0, MY1 - MY0, '#5b5f63');
    // bina tabanı (duvar dışı koyu gölge)
    box(4 * TILE - 6, 2 * TILE - 6, 24 * TILE + 12, 30 * TILE + 12, '#343c4d');
    if (CUSTOM) {
      // Özel düzen: dış alan (otopark/yol/bahçe) yerleşik çizimle kalır; iç zeminler ve duvarlar
      // düzen haritasından (map.f / map.w / map.d) gelir.
      exteriorArt();
      if (!layoutLayer) buildLayoutLayer();
      ctx.drawImage(layoutLayer, 0, 0);
      return;
    }
    // PLAN iç yerleşimi: taban koridor + oda zeminleri + uzantılar
    const px0 = PGX(128.58), px1 = PGX(463.86), py0 = PGY(724.38), py1 = PGY(262.38);
    floorFill(px0, py0, px1 - px0, py1 - py0, CORRIDOR_STYLE);
    for (const [key, r] of Object.entries(rooms)) {
      if (key === 'hall') continue;
      floorFill(r.x * TILE, r.y * TILE, r.w * TILE, r.h * TILE, FLOOR_STYLES[key] || CORRIDOR_STYLE);
    }
    // kantin oturma alanı uzantısı (kantin yanı)
    floorFill(PGX(173.22), PGY(658.38), PGX(247.62) - PGX(173.22), PGY(618.78) - PGY(658.38), FLOOR_STYLES.lounge);
    // foyer iç çekirdeği (koyu karo)
    floorFill(PGX(173.22), PGY(354.78), PGX(232.32) - PGX(173.22), PGY(262.38) - PGY(354.78), { kind: 'tile', a: '#9aa4ab', b: '#929ca3', line: '#7b858c', hi: '#b3bcc2' });
    exteriorArt();
    // duvarlar en son (zeminlerin üstüne)
    drawWalls();
  }
  // Ön bahçe, rampa, otopark, yol ve kapılar (iki modda da aynı yerleşik çizim)
  function exteriorArt() {
    // iç rampa / otopark şeridi (x25..28)
    for (let ty = 2; ty < 36; ty++) for (let tx = 25; tx < 28; tx++) {
      const x = tx * TILE, y = ty * TILE;
      box(x, y, TILE, TILE, ['#62686b', '#6d7273', '#656b6d'][(tx + ty) % 3]);
      box(x, y + 30, TILE, 2, '#858a89');
    }
    // sağ şeritteki sarı kesik çizgi (otopark girişi) — kullanıcı isteğiyle geri konuldu
    for (let ty = 3; ty < 31; ty += 3) box(26 * TILE + 15, ty * TILE + 5, 3, 14, '#d9c982');
    // ---- ön bahçe: girişten itibaren kesintisiz gri zemin (otoparkla birleşik, yeşillik yok) ----
    box(0, 32 * TILE, W, 7 * TILE, '#5b5f63');
    box(0, 32 * TILE, W, 1 * TILE, '#62666b');
    box(12.2 * TILE, 32 * TILE + 6, 2.9 * TILE, 1.3 * TILE, '#b9c0bd');
    box(12.4 * TILE, 33.05 * TILE, 2.4 * TILE, 2, '#d9dfdc');
    // indir-bindir cebi (otopark alani sikistirildi)
    box(8.2 * TILE, 34.25 * TILE, 10.4 * TILE, 2, '#e6e3d8');
    txt('İNDİR-BİNDİR', 13.4 * TILE, 34.92 * TILE, '#d8dcd9', 5, 'center');
    // Alt otopark: beyaz çizgiler ve araçlar aşağıdaki duvara (barikat duvarına) doğru yanaştırıldı
    box(16.3 * TILE, 33.42 * TILE, 8.5 * TILE, 2, '#e6e3d8');
    box(16.3 * TILE, 35.06 * TILE, 8.5 * TILE, 2, '#e6e3d8');
    for (let i = 0; i <= 4; i++) box((16.3 + i * 2.125) * TILE, 33.42 * TILE, 2, 1.66 * TILE, '#e6e3d8');
    // Alt otoparkta da sarı kesik çizgiler (park sıraları arasında, şeritteki sarı çizgiler gibi)
    for (let i = 0; i <= 4; i++) { const x = (16.3 + i * 2.125) * TILE + 1; for (let yy = 0; yy < 3; yy++) box(x, (33.62 + yy * 0.48) * TILE, 3, 0.28 * TILE, '#e8c95a'); }
    box(3 * TILE, 35.08 * TILE, 22 * TILE, 2, '#6f7377');
    box(25 * TILE, 32 * TILE, 3 * TILE, 3.2 * TILE, '#4c4f53');
    box(25 * TILE + 2, 32 * TILE, 2, 3.2 * TILE, '#d9c982');
    const wallY = 35.15 * TILE;
    // bariyer kapılarının üstünde duvar YOK (kapı boşlukları açık)
    for (const [wx0, wx1] of [[1 * TILE, 5 * TILE], [8 * TILE, 25 * TILE], [28 * TILE, 30 * TILE]]) {
      box(wx0, wallY, wx1 - wx0, 10, '#2b3342');
      box(wx0, wallY, wx1 - wx0, 3, '#d8d3e6');
    }
    box(1 * TILE, 1 * TILE, 8, wallY, '#2b3342'); box(1 * TILE, 1 * TILE, 3, wallY, '#d8d3e6');
    box(30 * TILE, 1 * TILE, 8, wallY, '#2b3342'); box(30 * TILE, 1 * TILE, 3, wallY, '#d8d3e6');
    box(25 * TILE, wallY - 3, 3 * TILE, 16, '#4c4f53');
    box(5 * TILE, wallY - 3, 3 * TILE, 16, '#4c4f53');
    drawGate(25.15, wallY + 2, gates.right.open);
    drawGate(4.85, wallY + 2, gates.left.open);
    box(0, 35.45 * TILE, W, 0.68 * TILE, '#c8c5b8');
    for (let x = 0; x < W; x += 32) box(x, 35.45 * TILE, 1, 0.68 * TILE, '#b3b0a3');
    box(0, 36.13 * TILE, W, 1.75 * TILE, '#424c54');
    box(0, 36.13 * TILE, W, 2, '#222936');
    for (let x = 2; x < COLS - 2; x += 4) box(x * TILE + 4, 36.13 * TILE + 34, 64, 3, '#d6c77f');
    txt('ANA CADDE · SERVİS BEKLEME', W / 2, 37.62 * TILE, '#d8dee2', 7, 'center');
    txt('SERVİS', 10.7 * TILE, 37.05 * TILE, '#e8dfc0', 6, 'center');
    box(11.5 * TILE, 35.95 * TILE, 4 * TILE, 10, '#3f4a5a');
    box(11.7 * TILE, 35.95 * TILE, 3.6 * TILE, 6, '#7f8ea0');
  }
  // ---- özel düzen zeminleri (Kantan tarzı, map.f kodları) ----
  const MAP_FLOOR_STYLES = {
    1: { kind: 'tile', a: '#b7c1c8', b: '#aeb9c1', line: '#919ea7', hi: '#d3dce2' },      // vinil / fayans
    2: { kind: 'plank', a: '#8a8551', b: '#7f7a48', line: '#6a663a', hi: '#9c965f' },      // ahşap
    3: { kind: 'carpet', a: '#5c7268', b: '#556a60', line: '#4a5d54', hi: '#5f766c' },     // halı
    4: { kind: 'grass', a: '#62805f', b: '#5d7a5a', line: '#516d50', hi: '#6f8f6b' },      // çim
    5: { kind: 'asphalt', a: '#55585c', b: '#4f5256', line: '#45484b', hi: '#616468' },    // asfalt
    6: { kind: 'concrete', a: '#b9c0bd', b: '#b1b8b5', line: '#9ba3a0', hi: '#cfd5d2' }    // beton
  };
  // Küresel koordinatlara hizalı zemin deseni (parça parça çizimde dikiş oluşmaz)
  function patternFillG(gb, x0, y0, w, h, st) {
    if (w <= 0 || h <= 0) return;
    gb(x0, y0, w, h, st.a);
    const x1 = x0 + w, y1 = y0 + h;
    if (st.kind === 'tile' || st.kind === 'asphalt') {
      const gs = 16;
      for (let gy = Math.floor(y0 / gs); gy * gs < y1; gy++) for (let gx = Math.floor(x0 / gs); gx * gs < x1; gx++) {
        const tx = gx * gs, ty = gy * gs, cx0 = Math.max(tx, x0), cy0 = Math.max(ty, y0), cx1 = Math.min(tx + gs, x1), cy1 = Math.min(ty + gs, y1);
        if (cx1 <= cx0 || cy1 <= cy0) continue;
        if (((gx + gy) & 1) === 1) gb(cx0, cy0, cx1 - cx0, cy1 - cy0, st.b);
        if (ty >= y0) gb(cx0, ty, cx1 - cx0, 1, st.hi);
        if (tx >= x0) gb(tx, cy0, 1, cy1 - cy0, st.hi);
        if (ty + gs <= y1) gb(cx0, ty + gs - 1, cx1 - cx0, 1, st.line);
        if (tx + gs <= x1) gb(tx + gs - 1, cy0, 1, cy1 - cy0, st.line);
      }
    } else if (st.kind === 'plank') {
      const ph = 10;
      for (let gy = Math.floor(y0 / ph); gy * ph < y1; gy++) {
        const ty = gy * ph, cy0 = Math.max(ty, y0), cy1 = Math.min(ty + ph, y1); if (cy1 <= cy0) continue;
        gb(x0, cy0, w, cy1 - cy0, (gy & 1) ? st.b : st.a);
        if (ty >= y0) gb(x0, ty, w, 1, st.hi);
        if (ty + ph <= y1) gb(x0, ty + ph - 1, w, 1, st.line);
        const off = (gy & 1) ? 21 : 0, topIn = ty >= y0 ? 1 : 0, botIn = ty + ph <= y1 ? 1 : 0;
        for (let sx = off + 24; sx < x1; sx += 42) if (sx > x0 + 2) gb(sx, cy0 + topIn, 1, Math.max(0, cy1 - cy0 - topIn - botIn), st.line);
      }
    } else if (st.kind === 'concrete') {
      const gs = 32;
      for (let gy = Math.floor(y0 / gs); gy * gs < y1; gy++) for (let gx = Math.floor(x0 / gs); gx * gs < x1; gx++) {
        const tx = gx * gs, ty = gy * gs, cx0 = Math.max(tx, x0), cy0 = Math.max(ty, y0), cx1 = Math.min(tx + gs, x1), cy1 = Math.min(ty + gs, y1);
        if (cx1 <= cx0 || cy1 <= cy0) continue;
        if (((gx + gy) & 1) === 1) gb(cx0, cy0, cx1 - cx0, cy1 - cy0, st.b);
        if (ty >= y0) gb(cx0, ty, cx1 - cx0, 1, st.hi);
        if (tx >= x0) gb(tx, cy0, 1, cy1 - cy0, st.hi);
        if (ty + gs <= y1) gb(cx0, ty + gs - 1, cx1 - cx0, 1, st.line);
        if (tx + gs <= x1) gb(tx + gs - 1, cy0, 1, cy1 - cy0, st.line);
      }
    } else if (st.kind === 'grass') {
      const gs = 16;
      for (let gy = Math.floor(y0 / gs); gy * gs < y1; gy++) for (let gx = Math.floor(x0 / gs); gx * gs < x1; gx++) {
        const tx = gx * gs, ty = gy * gs, cx0 = Math.max(tx, x0), cy0 = Math.max(ty, y0), cx1 = Math.min(tx + gs, x1), cy1 = Math.min(ty + gs, y1);
        if (cx1 <= cx0 || cy1 <= cy0) continue;
        gb(cx0, cy0, cx1 - cx0, cy1 - cy0, ((gx + gy) & 1) ? st.b : st.a);
        if (tx >= x0 && ty >= y0) gb(tx + 4 + ((gx * 7 + gy * 3) & 7), ty + 5 + ((gx * 3 + gy * 5) & 7), 2, 2, st.hi);
        if (tx >= x0 && ty + gs <= y1) gb(tx + 9, ty + 11, 2, 1, st.line);
      }
    } else { // carpet (4px dither)
      const gs = 4;
      for (let gy = Math.floor(y0 / gs); gy * gs < y1; gy++) for (let gx = Math.floor(x0 / gs); gx * gs < x1; gx++) {
        const tx = gx * gs, ty = gy * gs, cx0 = Math.max(tx, x0), cy0 = Math.max(ty, y0), cx1 = Math.min(tx + gs, x1), cy1 = Math.min(ty + gs, y1);
        if (cx1 <= cx0 || cy1 <= cy0) continue;
        const odd = ((gx + gy) & 1) === 1;
        gb(cx0, cy0, cx1 - cx0, cy1 - cy0, odd ? st.b : st.a);
        const dx1 = tx + (odd ? 2 : 0), dx2 = tx + (odd ? 0 : 2);
        if (dx1 >= x0 && ty + 1 >= y0 && ty + 2 <= y1) gb(dx1, ty + 1, 1, 1, st.line);
        if (dx2 >= x0 && tx + gs <= x1 && ty + 3 >= y0 && ty + 4 <= y1) gb(dx2, ty + 3, 1, 1, st.hi);
      }
    }
  }
  // Özel düzenin zemin + duvar katmanı bir kez çizilip önbelleğe alınır (her karede tek drawImage).
  let layoutLayer = null;
  function buildLayoutLayer() {
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const g = cv.getContext('2d');
    const gb = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
    const pf = (x, y, w, h, st) => patternFillG(gb, x, y, w, h, st);
    // bina içi taban (x4..25, y2..32) koridor döşemesi; f=0 olan karolar burada görünür
    pf(4 * TILE, 2 * TILE, 21 * TILE, 30 * TILE, CORRIDOR_STYLE);
    // map.f: satır bazında aynı kodlu koşular halinde çiz
    const fm = LAYOUT.map.f;
    for (let ty = 0; ty < ROWS; ty++) {
      let tx = 0;
      while (tx < COLS) {
        const st = MAP_FLOOR_STYLES[fm[ty * COLS + tx]];
        if (!st) { tx++; continue; }
        let end = tx + 1;
        while (end < COLS && fm[ty * COLS + end] === fm[ty * COLS + tx]) end++;
        pf(tx * TILE, ty * TILE, (end - tx) * TILE, TILE, st);
        tx = end;
      }
    }
    // map.w: beyaz çerçeveli duvarlar (kapı kenarları boş bırakılır)
    const wh = (xa, xb, y) => { const x = Math.min(xa, xb), w = Math.abs(xb - xa); if (w <= 0) return; gb(x, y - 4, w, 8, WALL_LINE); gb(x + 1, y - 3, Math.max(0, w - 2), 6, WALL_FILL); gb(x + 1, y - 3, Math.max(0, w - 2), 1, WALL_HI); gb(x + 1, y + 2, Math.max(0, w - 2), 1, WALL_LOW); };
    const wv = (x, ya, yb) => { const y = Math.min(ya, yb), h = Math.abs(yb - ya); if (h <= 0) return; gb(x - 4, y, 8, h, WALL_LINE); gb(x - 3, y + 1, 6, Math.max(0, h - 2), WALL_FILL); gb(x - 3, y + 1, 1, Math.max(0, h - 2), WALL_HI); gb(x + 2, y + 1, 1, Math.max(0, h - 2), WALL_LOW); };
    const wm = LAYOUT.map.w;
    for (let ty = 0; ty < ROWS; ty++) for (let tx = 0; tx < COLS; tx++) {
      const w = wm[ty * COLS + tx]; if (!w) continue;
      const x = tx * TILE, y = ty * TILE;
      if ((w & 1) && !mapEdgeHasDoor(tx, ty, 1)) wh(x, x + TILE, y);
      if ((w & 4) && !mapEdgeHasDoor(tx, ty, 4)) wh(x, x + TILE, y + TILE);
      if ((w & 8) && !mapEdgeHasDoor(tx, ty, 8)) wv(x, y, y + TILE);
      if ((w & 2) && !mapEdgeHasDoor(tx, ty, 2)) wv(x + TILE, y, y + TILE);
    }
    layoutLayer = cv;
  }
  function entranceDoors() {
    const x0 = 12 * TILE + 10, x1 = 15 * TILE - 10, y = 32 * TILE;
    const mid = (x0 + x1) / 2, lw = (x1 - x0) / 2;
    box(x0 - 2, y - 5, (x1 - x0) + 4, 10, WALL_LINE);
    box(x0, y - 3, x1 - x0, 6, '#556270');
    const slide = entrance.open * (lw - 4);
    ctx.save();
    ctx.beginPath(); ctx.rect(x0, y - 4, x1 - x0, 8); ctx.clip();
    let lx = x0 - slide;
    box(lx, y - 4, lw + 1, 8, '#2e384c'); box(lx + 1, y - 3, lw - 1, 6, '#b7d6da');
    box(lx + 1, y - 3, 1, 6, '#e3f3f4'); box(lx + lw - 4, y - 2, 2, 4, '#5d7580');
    let rx = x0 + lw + slide;
    box(rx - 1, y - 4, lw + 1, 8, '#2e384c'); box(rx, y - 3, lw - 1, 6, '#b7d6da');
    box(rx, y - 3, 1, 6, '#e3f3f4'); box(rx + 2, y - 2, 2, 4, '#5d7580');
    ctx.restore();
    txt('AÇILIR KAPI', mid, y + 17, '#e8eef0', 6, 'center');
  }
  // ---- eşyalar: sadece kendi odalarının içinde ----
  function rf(r, items) {
    if (!r) return;
    for (const it of items) {
      const px = (r.x + it.dx) * TILE, py = (r.y + it.dy) * TILE;
      if (it.s) drawSprite(it.s, px, py);
      else if (it.e) drawExtra(it.e, px, py, it.sc || 1);
    }
  }
  function drawFurniture() {
    drawDoors();
    if (CUSTOM) {
      // ---- sabit mimari (özel düzende odaların konumuna göre) ----
      const isRealRoom = k => Object.prototype.propertyIsEnumerable.call(rooms, k);
      if (isRealRoom('toilet')) {
        const r = rooms.toilet, n = Math.max(1, Math.min(3, Math.floor((r.w - 0.5) / 2)));
        for (let i = 0; i < n; i++) { const x = (r.x + i * 2) * TILE + 8, y = r.y * TILE + 14; box(x, y, 44, 46, '#c5d5d4'); box(x + 5, y + 6, 34, 34, '#e5eeee'); box(x + 17, y + 12, 10, 26, '#b7c4c7'); }
      }
      if (isRealRoom('lifts')) {
        const r = rooms.lifts, n = Math.max(1, Math.min(3, Math.floor((r.w - 0.5) / 2)));
        for (let i = 0; i < n; i++) { const x = (r.x + i * 2) * TILE + 8, y = r.y * TILE + 14; box(x, y, 46, 42, '#485064'); box(x + 4, y + 4, 38, 34, '#858899'); box(x + 9, y + 9, 28, 24, '#596376'); box(x + 18, y + 12, 7, 18, '#b6bfd0'); }
      }
      if (isRealRoom('stairs')) {
        const r = rooms.stairs, sx = (r.x + 1) * TILE + 4, sw = Math.max(TILE, (r.w - 2) * TILE);
        for (let i = 0; i < 6; i++) box(sx, r.y * TILE + 14 + i * 12, sw, 6, i % 2 ? '#9aa6ad' : '#b3bcc2');
      }
      drawLayoutItems(); return;
    }
    // ---- PLAN sabit mimarisi ----
    // tuvalet kabinleri + Public_Bathroom klozet/ lavaboları
    { const y0 = Math.round(PGY(579.18)) + 3;
      for (let i = 0; i < 3; i++) {
        const x = 142 + i * 74;
        box(x, y0, 56, 74, '#b9c6cc'); box(x + 3, y0 + 3, 50, 68, '#e3eef0');
        drawExtra('bath_wc' + (i + 1), x + 15, y0 + 15, 1);
      }
      drawExtra('bath_sink1', 330, y0 + 6, 1); drawExtra('bath_sink2', 330, y0 + 42, 1);
      drawExtra('bath_bin', 356, y0 + 58, 1);
    }
    // asansörler
    { const y0 = Math.round(PGY(539.58)) + 3;
      for (let i = 0; i < 3; i++) { const x = 142 + i * 74; box(x, y0, 56, 74, '#485064'); box(x + 4, y0 + 4, 48, 66, '#858899'); box(x + 12, y0 + 10, 32, 46, '#596376'); box(x + 24, y0 + 20, 8, 26, '#b6bfd0'); } }
    // üst kat merdivenleri (sadece basamaklar)
    { const sx = Math.round(PGX(292.26)) + 4, sw = Math.round(PGX(463.86) - PGX(292.26)) - 8;
      for (let i = 0; i < 6; i++) { const yy = Math.round(PGY(579.18)) + 8 + i * 12; box(sx, yy, sw, 7, i % 2 ? '#9aa6ad' : '#b3bcc2'); box(sx, yy, sw, 1, '#d5dde2'); } }

    // ---- odalar (plan-referans.pdf) ----
    rf(rooms.lounge, [
      { e: 'sp_oak_desk', dx: 0.4, dy: 1.2 }, { e: 'sp_teal_chair_front', dx: 0.5, dy: 2.1 }, { e: 'sp_teal_chair_front', dx: 1.45, dy: 2.1 },
      { e: 'sp_oak_desk', dx: 3.6, dy: 1.2 }, { e: 'sp_teal_chair_front', dx: 3.7, dy: 2.1 }, { e: 'sp_teal_chair_front', dx: 4.65, dy: 2.1 },
      { s: 'sofa', dx: 5.55, dy: 0.5 }, { s: 'coffee_table', dx: 5.5, dy: 2.25 },
      { s: 'plant_small', dx: 6.95, dy: 0.25 }, { s: 'clock', dx: 3.2, dy: 0.1 }, { s: 'plant_big', dx: 6.45, dy: 3.1 }
    ]);
    rf(rooms.kantin, [
      { e: 'sp_coffee-maker', dx: 0.2, dy: 0.25 }, { e: 'Coffe Pot', dx: 0.35, dy: 0.5 }, { e: 'Espresso Machine 1', dx: 1.2, dy: 0.4 },
      { e: 'Cup 1', dx: 1.95, dy: 1.3 }, { e: 'Cup 2', dx: 2.15, dy: 1.35 }, { e: 'Glass 1', dx: 1.9, dy: 1.55 }, { e: 'Shaker', dx: 2.35, dy: 1.45 }, { e: 'Drink 1', dx: 2.5, dy: 1.3 }
    ]);
    rf(rooms.buffet, [
      { e: 'sp_cabinet', dx: 0.2, dy: 0.25 }, { e: 'sp_bookshelf', dx: 0.25, dy: 2.55 }, { s: 'water_dispenser', dx: 1.95, dy: 2.6 },
      { s: 'plant_small', dx: 2.2, dy: 0.2 }, { e: 'Beer 1', dx: 1.4, dy: 0.9 }, { e: 'Beer 2', dx: 1.62, dy: 0.95 }, { e: 'Glass 2', dx: 1.8, dy: 1.0 }, { e: 'Glass 3', dx: 0.4, dy: 2.3 }, { e: 'Glass 4', dx: 0.62, dy: 2.25 }
    ]);
    rf(rooms.psychiatry, [
      { s: 'desk', dx: 0.4, dy: 0.45 }, { s: 'chair_office_down', dx: 0.55, dy: 1.3 }, { e: 'sp_PC1', dx: 0.45, dy: 0.4 },
      { s: 'bookshelf', dx: 3.1, dy: 0.15 }, { s: 'whiteboard', dx: 4.9, dy: 0.15 }, { s: 'clock', dx: 6.6, dy: 0.12 },
      { s: 'filing_cabinet', dx: 6.2, dy: 0.25 }, { s: 'plant_small', dx: 6.95, dy: 0.2 }
    ]);
    rf(rooms.admin, [
      { s: 'filing_cabinet', dx: 0.4, dy: 0.3 }, { s: 'filing_cabinet', dx: 1.0, dy: 0.3 }, { s: 'filing_cabinet', dx: 1.6, dy: 0.3 },
      { s: 'bookshelf', dx: 2.6, dy: 0.15 }, { s: 'bookshelf', dx: 3.6, dy: 0.15 }, { s: 'box_stack', dx: 5.0, dy: 0.4 }, { s: 'box_stack', dx: 5.6, dy: 0.4 },
      { s: 'plant_small', dx: 6.95, dy: 0.2 }, { s: 'clock', dx: 4.4, dy: 0.1 }
    ]);
    rf(rooms.admin, [
      { e: 'sp_desk-with-pc', dx: 0.3, dy: 2.72 }, { e: 'sp_teal_chair_back', dx: 0.8, dy: 4.35 },
      { e: 'sp_desk-with-pc', dx: 3.2, dy: 2.72 }, { e: 'sp_teal_chair_back', dx: 3.7, dy: 4.35 },
      { s: 'filing_cabinet', dx: 6.1, dy: 2.82 }, { s: 'plant_small', dx: 6.95, dy: 2.77 }, { s: 'clock', dx: 5.4, dy: 2.67 }
    ]);
    rf(rooms.support, [
      { s: 'desk', dx: 0.4, dy: 0.45 }, { s: 'chair_office_down', dx: 0.55, dy: 1.3 }, { e: 'sp_PC1', dx: 0.45, dy: 0.4 },
      { e: 'sp_printer', dx: 2.4, dy: 0.35 }, { s: 'filing_cabinet', dx: 4.7, dy: 0.3 }, { s: 'bookshelf', dx: 5.6, dy: 0.15 }, { s: 'plant_small', dx: 6.95, dy: 0.2 },
      { s: 'plant_big', dx: 0.2, dy: 2.95 } // saksı: Başhekim Odası aşağı uzatıldığı için artık odanın içinde
    ]);
    rf(rooms.foyer, [
      // Başhekim Odası aşağı uzatıldığı için foyer üst şeridi yeniden düzenlendi (plant_big artık Başhekim Odası'nda)
      { s: 'sofa', dx: 0.25, dy: 0.35 }, { s: 'coffee_table', dx: 0.3, dy: 1.65 },
      { e: 'icon_030-waiting-chair', dx: 0.4, dy: 2.6 }, { s: 'plant_big', dx: 0.2, dy: 3.5 },
      { s: 'clock', dx: 6.55, dy: 0.16 }, { s: 'chair_office_down', dx: 6.7, dy: 0.95 },
      { s: 'plant_small', dx: 6.75, dy: 2.2 }, { s: 'plant_small', dx: 6.75, dy: 3.8 }
    ]);
    rf(rooms.mola, [
      { s: 'sofa', dx: 0.4, dy: 0.35 }, { s: 'coffee_table', dx: 2.1, dy: 0.5 }, { s: 'sofa', dx: 3.7, dy: 0.35 },
      { s: 'coffee_table', dx: 2.2, dy: 2.2 }, { s: 'bookshelf', dx: 6.45, dy: 0.2 }, { s: 'plant_big', dx: 6.4, dy: 2.1 },
      { s: 'water_dispenser', dx: 0.3, dy: 2.2 }, { s: 'clock', dx: 4.4, dy: 0.12 }
    ]);
    rf(rooms.bahce, [
      // Bahçedeki süs bitkileri kaldırıldı; yerlerine extraSprites() içinde Xmas_Decorations.png'deki KÜÇÜK çam ağaçları dikilir.
      { s: 'sofa', dx: 4.4, dy: 2.0 }, { s: 'coffee_table', dx: 6.1, dy: 2.1 }, { s: 'sofa', dx: 7.3, dy: 2.0 }
    ]);
    rf(rooms.consult, [
      { s: 'desk', dx: 0.5, dy: 0.45 }, { s: 'chair_office_down', dx: 0.65, dy: 1.3 }, { e: 'sp_PC1', dx: 0.55, dy: 0.4 },
      { s: 'sofa', dx: 2.6, dy: 0.75 }, { s: 'coffee_table', dx: 4.3, dy: 0.9 }, { s: 'sofa', dx: 5.4, dy: 0.75 },
      { s: 'bookshelf', dx: 7.3, dy: 0.15 }, { s: 'whiteboard', dx: 8.7, dy: 0.15 }, { s: 'plant_big', dx: 9.4, dy: 1.3 }, { s: 'clock', dx: 6.5, dy: 0.1 }
    ]);
    rf(rooms.neurology, [
      { e: 'sp_desk-with-pc', dx: 0.35, dy: 0.2 }, { e: 'sp_teal_chair_back', dx: 0.85, dy: 1.95 },
      { e: 'sp_desk-with-pc', dx: 3.2, dy: 0.2 }, { e: 'sp_teal_chair_back', dx: 3.7, dy: 1.95 },
      { e: 'sp_oak_desk', dx: 5.9, dy: 0.5 }, { s: 'chair_office_up', dx: 6.05, dy: 1.35 }, { s: 'whiteboard', dx: 5.9, dy: 2.15 },
      { s: 'filing_cabinet', dx: 10.2, dy: 0.25 }, { s: 'plant_big', dx: 9.7, dy: 2.3 }, { s: 'clock', dx: 6.6, dy: 0.1 }
    ]);
    rf(rooms.muayene2, [
      { s: 'desk', dx: 0.5, dy: 0.5 }, { s: 'chair_office_down', dx: 0.65, dy: 1.35 }, { e: 'sp_PC1', dx: 0.55, dy: 0.45 },
      { e: 'icon_022-hospital-bed', dx: 2.7, dy: 1.1 }, { s: 'coffee_table', dx: 3.1, dy: 2.3 }, { s: 'whiteboard', dx: 4.3, dy: 0.2 },
      { s: 'bookshelf', dx: 5.8, dy: 0.15 }, { s: 'filing_cabinet', dx: 7.3, dy: 0.3 }, { s: 'water_dispenser', dx: 10.2, dy: 0.3 },
      { s: 'plant_big', dx: 9.7, dy: 2.3 }, { s: 'clock', dx: 7.0, dy: 0.1 }
    ]);
    rf(rooms.cashier, [
      { s: 'desk', dx: 0.6, dy: 0.5 }, { s: 'chair_office_down', dx: 0.9, dy: 1.35 }, { e: 'sp_PC1', dx: 0.7, dy: 0.45 },
      { s: 'filing_cabinet', dx: 4.9, dy: 1.9 }, { s: 'plant_small', dx: 5.2, dy: 0.25 }
    ]);
    rf(rooms.account, [
      { s: 'desk', dx: 0.5, dy: 0.5 }, { s: 'chair_office_down', dx: 0.65, dy: 1.35 }, { e: 'sp_PC2', dx: 0.55, dy: 0.45 },
      { s: 'filing_cabinet', dx: 3.9, dy: 0.3 }, { s: 'plant_small', dx: 4.4, dy: 2.2 }
    ]);
    rf(rooms.reception, [
      { s: 'desk', dx: 0.7, dy: 0.4 }, { s: 'chair_office_down', dx: 0.85, dy: 1.2 }, { e: 'sp_PC1', dx: 0.8, dy: 0.35 },
      { s: 'plant_small', dx: 4.4, dy: 0.2 }, { s: 'clock', dx: 2.8, dy: 0.1 }
    ]);
    rf(rooms.waiting, [
      { s: 'sofa', dx: 0.6, dy: 0.6 }, { s: 'coffee_table', dx: 2.3, dy: 0.75 }, { s: 'sofa', dx: 4.0, dy: 0.6 }, { s: 'sofa', dx: 5.7, dy: 0.6 },
      { s: 'plant_big', dx: 8.1, dy: 0.35 }, { s: 'plant_small', dx: 0.25, dy: 0.2 }, { s: 'water_dispenser', dx: 8.5, dy: 2.2 }, { e: 'icon_021-wheelchair', dx: 0.4, dy: 2.6 },
      { s: 'sofa', dx: 1.2, dy: 3.0 }, { s: 'coffee_table', dx: 2.9, dy: 3.1 }, { s: 'sofa', dx: 4.6, dy: 3.0 },
      { s: 'plant_big', dx: 0.2, dy: 4.0 }, { s: 'plant_big', dx: 8.1, dy: 4.0 }, { e: 'icon_030-waiting-chair', dx: 7.0, dy: 4.2 }
    ]);
    // ---- Desktop/oyun assetleri: isimlerine gore odalara ----
    rf(rooms.lounge, [
      { e: 'csk_food_sandwich_pack', dx: 0.6, dy: 1.32 }, { e: 'csk_drink_hot_coffee', dx: 1.3, dy: 1.3 }, { e: 'csk_food_kimbap_roll', dx: 0.45, dy: 1.72 },
      { e: 'csk_food_corn_dog', dx: 3.72, dy: 1.35 }, { e: 'csk_drink_cola_bottle', dx: 4.95, dy: 1.28 }, { e: 'csk_food_cup_noodles', dx: 4.3, dy: 1.5 },
      { e: 'csk_drink_tea_bottle', dx: 5.55, dy: 2.15 }, { e: 'csk_food_cookie_box', dx: 5.95, dy: 2.2 },
      { e: 'csk_food_fried_chicken', dx: 3.72, dy: 1.72 }, { e: 'csk_food_chips_coral', dx: 0.95, dy: 1.55 }
    ]);
    rf(rooms.kantin, [
      { e: 'csk_urn', sc: 0.8, dx: 1.82, dy: 0.12 }, { e: 'csk_drink_coffee_can', dx: 2.12, dy: 1.0 }, { e: 'csk_drink_hot_coffee', dx: 2.05, dy: 1.2 },
      { e: 'csk_food_steamed_bun', dx: 2.12, dy: 1.75 }, { e: 'csk_food_onigiri', dx: 1.85, dy: 1.5 }, { e: 'csk_food_boiled_eggs', dx: 1.86, dy: 1.92 }
    ]);
    rf(rooms.buffet, [
      { e: 'csk_cooler', sc: 0.45, dx: 1.65, dy: 0.15 }, { e: 'csk_microwave', sc: 0.75, dx: 0.3, dy: 1.35 },
      { e: 'csk_candy_stand', sc: 0.7, dx: 1.95, dy: 1.9 }, { e: 'csk_shopping_bag', dx: 1.35, dy: 2.95 },
      { e: 'csk_food_chips_blue', dx: 0.45, dy: 2.35 }, { e: 'csk_food_chips_leaf', dx: 0.9, dy: 2.35 }, { e: 'csk_food_candy_jar', dx: 0.45, dy: 2.75 },
      { e: 'csk_drink_water_bottle', dx: 1.1, dy: 3.5 }, { e: 'csk_drink_energy_can', dx: 1.4, dy: 3.35 }, { e: 'csk_food_chocolate_bar', dx: 0.45, dy: 3.1 }
    ]);
    rf(rooms.mola, [
      { e: 'csk_tissue', dx: 2.35, dy: 0.55 }, { e: 'csk_food_steamed_bun', dx: 2.8, dy: 0.5 }, { e: 'csk_drink_hot_coffee', dx: 2.55, dy: 0.72 },
      { e: 'csk_food_cookie_box', dx: 2.7, dy: 2.25 }, { e: 'csk_drink_tea_bottle', dx: 2.2, dy: 2.3 }, { e: 'csk_magazine', dx: 4.1, dy: 0.5 },
      { s: 'chairOrangeBack', dx: 2.5, dy: 1.25 }, { s: 'chairPinkBack', dx: 4.4, dy: 1.25 }
    ]);
    rf(rooms.psychiatry, [
      { e: 'desk_monitor', dx: 0.52, dy: 0.5 }, { e: 'desk_keyboard', dx: 0.55, dy: 1.08 }, { e: 'desk_mug', dx: 0.95, dy: 0.52 }, { e: 'desk_paper', dx: 1.05, dy: 0.85 },
      { e: 'desk_sticky', dx: 0.45, dy: 0.55 }
    ]);
    rf(rooms.support, [
      { e: 'desk_chart', dx: 1.05, dy: 0.62 }, { e: 'desk_mug', dx: 0.5, dy: 1.0 }, { s: 'chairBlueFront', dx: 1.45, dy: 1.25 }
    ]);
    rf(rooms.admin, [
      { s: 'chairRedBack', dx: 5.5, dy: 4.29 }, { e: 'desk_chart', dx: 2.35, dy: 3.07 }, { e: 'desk_mug', dx: 3.05, dy: 3.12 }, { e: 'desk_pencil_cup', dx: 2.1, dy: 2.92 },
      { e: 'csk_drink_coffee_can', dx: 5.0, dy: 3.07 }
    ]);
    rf(rooms.consult, [
      { e: 'desk_monitor', dx: 0.66, dy: 0.55 }, { e: 'desk_keyboard', dx: 0.68, dy: 1.1 }, { e: 'desk_mug', dx: 1.08, dy: 0.55 },
      { e: 'desk_chart', dx: 4.05, dy: 0.92 }, { s: 'chairPinkFront', dx: 6.4, dy: 1.3 }
    ]);
    rf(rooms.neurology, [
      { e: 'desk_chart', dx: 6.35, dy: 0.6 }, { e: 'desk_mug', dx: 6.05, dy: 0.85 }, { e: 'desk_paper', dx: 7.2, dy: 0.7 },
      { s: 'chairRedFront', dx: 4.9, dy: 2.75 }, { s: 'chairBlueFront', dx: 1.6, dy: 2.75 }
    ]);
    rf(rooms.muayene2, [
      { e: 'desk_monitor', dx: 0.62, dy: 0.55 }, { e: 'desk_keyboard', dx: 0.65, dy: 1.12 }, { e: 'desk_mug', dx: 1.05, dy: 0.58 },
      { e: 'desk_chart', dx: 3.25, dy: 2.3 }, { e: 'desk_paper', dx: 3.25, dy: 2.05 }, { s: 'chairPinkFront', dx: 1.85, dy: 1.4 }
    ]);
    rf(rooms.cashier, [
      { e: 'csk_register', sc: 0.7, dx: 1.75, dy: 0.75 }, { e: 'desk_monitor', dx: 0.75, dy: 0.55 }, { e: 'desk_keyboard', dx: 0.8, dy: 1.1 }, { e: 'desk_mug', dx: 1.2, dy: 0.55 },
      { e: 'csk_price_gun', dx: 4.55, dy: 0.4 }, { e: 'csk_notebook', dx: 4.5, dy: 2.2 }, { e: 'csk_tissue', dx: 3.3, dy: 0.45 },
      { s: 'chairRedFront', dx: 2.35, dy: 1.25 }
    ]);
    rf(rooms.account, [
      { e: 'desk_monitor', dx: 0.55, dy: 0.55 }, { e: 'desk_keyboard', dx: 0.6, dy: 1.1 }, { e: 'desk_paper', dx: 1.1, dy: 0.78 }, { e: 'csk_notebook', dx: 2.2, dy: 0.6 },
      { s: 'chairBlueFront', dx: 2.1, dy: 1.2 }
    ]);
    rf(rooms.reception, [
      { e: 'desk_monitor', dx: 0.8, dy: 0.45 }, { e: 'desk_keyboard', dx: 0.85, dy: 1.0 }, { e: 'csk_tissue', dx: 1.35, dy: 0.6 },
      { e: 'csk_magazine_stack', dx: 2.8, dy: 0.35 }, { e: 'csk_paper_bag', dx: 3.0, dy: 1.3 }, { e: 'csk_shopping_bag', dx: 3.9, dy: 1.15 },
      { s: 'chairPinkFront', dx: 2.0, dy: 1.15 }
    ]);
    rf(rooms.waiting, [
      { e: 'csk_magazine', dx: 2.55, dy: 0.8 }, { e: 'csk_tissue', dx: 2.75, dy: 0.8 }, { e: 'csk_toilet_rolls', dx: 8.3, dy: 2.6 },
      { e: 'desk_paper_ball', dx: 1.5, dy: 1.6 }, { s: 'chairBlueFront', dx: 6.2, dy: 3.0 }
    ]);
    rf(rooms.foyer, [
      { e: 'csk_shopping_bag', dx: 1.9, dy: 0.24 }, { e: 'csk_cardboard', dx: 1.55, dy: 4.7 }, { e: 'desk_mug', dx: 2.55, dy: 0.32 }
    ]);
    // İç avlu (foyer çekirdeği): duvarları kaldırıldı; koltuklar, sehpa ve sandalyeler kondu (aynı 'sofa' koltukları)
    rf(rooms.foyer, [
      { s: 'sofa', dx: 2.95, dy: 0.34 }, { s: 'sofa', dx: 4.49, dy: 0.34 },
      { s: 'coffee_table', dx: 3.87, dy: 1.84 },
      { s: 'chairBlueFront', dx: 3.07, dy: 2.64 }, { s: 'chairOrangeFront', dx: 4.32, dy: 2.64 }, { s: 'chairPinkBack', dx: 5.37, dy: 2.69 }, { s: 'chairRedBack', dx: 5.92, dy: 2.69 },
      { s: 'chairBlueFront', dx: 3.02, dy: 4.39 }, { s: 'sofa', dx: 4.17, dy: 4.34 }, { s: 'chairOrangeFront', dx: 5.77, dy: 4.39 }
    ]);
    rf(rooms.admin, [
      { e: 'csk_cardboard', dx: 6.15, dy: 0.35 }, { e: 'csk_toilet_rolls', dx: 6.1, dy: 1.9 }, { e: 'desk_paper_ball', dx: 6.9, dy: 1.2 }
    ]);
    // ---- Ek mobilya: koltuk, masa, sandalye, dolap ----
    rf(rooms.psychiatry, [
      { s: 'sofa', dx: 2.9, dy: 1.45 }, { s: 'coffee_table', dx: 4.95, dy: 1.72 }, { s: 'chairBlueFront', dx: 5.9, dy: 1.55 },
      { s: 'chairRedBack', dx: 1.45, dy: 1.6 }, { s: 'filing_cabinet', dx: 6.35, dy: 1.35 }
    ]);
    rf(rooms.neurology, [
      { s: 'coffee_table', dx: 2.55, dy: 2.68 }, { s: 'chairOrangeFront', dx: 3.45, dy: 2.58 },
      { s: 'chairPinkBack', dx: 4.35, dy: 2.55 }, { s: 'filing_cabinet', dx: 8.45, dy: 2.4 }
    ]);
    rf(rooms.muayene2, [
      { s: 'chairOrangeFront', dx: 4.2, dy: 2.5 },
      { s: 'chairPinkBack', dx: 8.35, dy: 2.5 }, { s: 'filing_cabinet', dx: 8.55, dy: 0.3 }
    ]);
    rf(rooms.consult, [
      { s: 'sofa', dx: 1.95, dy: 1.8 }, { s: 'coffee_table', dx: 4.05, dy: 1.95 }, { s: 'chairOrangeBack', dx: 5.05, dy: 1.85 },
      { s: 'filing_cabinet', dx: 7.45, dy: 1.45 }, { s: 'chairBlueFront', dx: 8.55, dy: 1.9 }, { s: 'chairRedBack', dx: 9.6, dy: 1.95 }
    ]);
    rf(rooms.support, [
      { s: 'coffee_table', dx: 4.85, dy: 1.68 }, { s: 'chairOrangeFront', dx: 5.8, dy: 1.55 },
      { s: 'filing_cabinet', dx: 6.3, dy: 1.35 }
    ]);
    rf(rooms.account, [
      { s: 'coffee_table', dx: 2.0, dy: 2.3 }, { s: 'chairPinkBack', dx: 2.85, dy: 2.5 }, { s: 'chairBlueFront', dx: 3.65, dy: 2.5 },
      { s: 'filing_cabinet', dx: 4.0, dy: 1.55 }
    ]);
    rf(rooms.admin, [
      { s: 'coffee_table', dx: 4.0, dy: 1.72 }, { s: 'chairRedBack', dx: 5.8, dy: 1.55 },
      { s: 'coffee_table', dx: 6.45, dy: 4.35 }, { s: 'chairOrangeBack', dx: 2.55, dy: 4.45 }, { s: 'chairPinkBack', dx: 1.85, dy: 4.45 },
      { s: 'filing_cabinet', dx: 6.9, dy: 3.5 }
    ]);
    rf(rooms.waiting, [
      { s: 'chairRedBack', dx: 6.7, dy: 0.95 }, { s: 'chairBlueFront', dx: 7.6, dy: 0.95 }, { s: 'sofa', dx: 3.25, dy: 4.05 },
      { s: 'coffee_table', dx: 5.35, dy: 4.25 }
    ]);
    rf(rooms.reception, [
      { s: 'chairRedBack', dx: 3.2, dy: 1.6 }, { s: 'filing_cabinet', dx: 3.85, dy: 1.35 }, { s: 'coffee_table', dx: 4.05, dy: 1.78 },
      // Danışma sağ duvara kadar uzatıldı: yeni sağ bölüme ikinci danışma masası, sandalyeler, dolaplar, sehpa, bitki ve su sebili
      { s: 'desk', dx: 5.25, dy: 0.45 }, { s: 'chair_office_down', dx: 5.4, dy: 1.35 }, { e: 'sp_PC1', dx: 5.3, dy: 0.4 },
      { e: 'desk_monitor', dx: 5.35, dy: 0.4 }, { e: 'desk_keyboard', dx: 5.4, dy: 0.95 }, { e: 'csk_tissue', dx: 6.1, dy: 0.55 },
      { s: 'plant_small', dx: 6.75, dy: 0.15 }, { s: 'filing_cabinet', dx: 7.45, dy: 0.3 }, { s: 'filing_cabinet', dx: 8.2, dy: 0.3 },
      { s: 'chairRedBack', dx: 6.55, dy: 1.65 }, { s: 'chairOrangeFront', dx: 7.3, dy: 1.65 }, { s: 'coffee_table', dx: 7.95, dy: 1.82 },
      { s: 'water_dispenser', dx: 9.1, dy: 1.45 }, { s: 'plant_small', dx: 9.5, dy: 0.25 }, { s: 'clock', dx: 8.95, dy: 0.1 }
    ]);
    rf(rooms.cashier, [
      // (mavi koltuklar kaldırıldı)
    ]);
    // (Sol taraftaki dikey yol/koridor üzerindeki eşyalar kaldırıldı; yerine aşağıda 5 sıra park halinde araç konuldu.)
  }
  // Xmas_Decorations.png içindeki KÜÇÜK ağaç kırpmaları: [sx, sy, sw, sh]
  const BAHCE_TREES = [
    [309, 120, 25, 52], // duz yesil kucuk cam
    [342, 114, 30, 58], // yildizli, isikli kucuk cam
    [377, 114, 30, 58], // yildizli, isikli kucuk cam
    [36, 330, 27, 52],  // sirimli, yildizli kucuk cam (saksili)
    [71, 330, 27, 52]   // sirimli, yildizli kucuk cam (saksili)
  ];
  function extraSprites() {
    if (CUSTOM || !xmasDecor.ready || !rooms.bahce) return;
    const r = rooms.bahce;
    // Bahçenin üst sırasına eşit aralıklarla küçük çam ağaçları (çeşitli türler)
    const spots = [
      { tx: 0.35, ty: 0.16, c: 2 }, { tx: 1.65, ty: 0.10, c: 1 }, { tx: 3.05, ty: 0.22, c: 0 }, { tx: 4.45, ty: 0.14, c: 3 },
      { tx: 5.85, ty: 0.20, c: 2 }, { tx: 7.2, ty: 0.10, c: 0 }, { tx: 8.6, ty: 0.18, c: 4 }, { tx: 9.85, ty: 0.12, c: 1 }
    ];
    for (const sp of spots) {
      const c = BAHCE_TREES[sp.c];
      ctx.drawImage(xmasDecor, c[0], c[1], c[2], c[3], Math.round((r.x + sp.tx) * TILE), Math.round((r.y + sp.ty) * TILE), c[2], c[3]);
    }
  }
  // Özel düzende kayıtlı eşyalar (editör sırası = çizim sırası). Desteklenen türler:
  // sprite (objects/sprites), extra (extra + içecek sprite'ları), seq (animasyon), prop (atlas), custom (yüklenen görsel).
  function drawLayoutItems() {
    const items = (LAYOUT && Array.isArray(LAYOUT.items)) ? LAYOUT.items : [];
    for (const it of items) {
      if (!it || typeof it !== 'object') continue;
      const type = it.type || '', x = Number(it.x) || 0, y = Number(it.y) || 0;
      if (type === 'sprite') drawSprite(it.name, x, y);
      else if (type === 'extra') drawExtra(it.name, x, y, Number(it.sc != null ? it.sc : it.scale) || 1);
      else if (type === 'seq') drawSeq(it.name, x, y);
      else if (type === 'prop') propRot(it.atlas, it.name, Number(it.tx) || 0, Number(it.ty) || 0, Number(it.rot) || 0);
      else if (type === 'custom') drawCustom(it.src, x, y);
      else if (it.e) drawExtra(it.e, x, y, Number(it.sc) || 1);
      else if (it.s) drawSprite(it.s, x, y);
    }
  }
  function drawLabels() {
    const seenLbl = new Set();
    for (const r of Object.values(rooms)) {
      if (!r.name) continue;
      const lblKey = r.name + '@' + Math.round(r.x * 16) + ',' + Math.round(r.y * 16);
      if (seenLbl.has(lblKey)) continue;
      seenLbl.add(lblKey);
      // Oda adi: daha buyuk (9px) beyaz yazi + koyu yari saydam zemin (net okunur)
      // Odaların altındaki küçük açıklama yazıları (r.sub) kaldırıldı: sadece büyük oda adı gösterilir.
      const size = 9;
      ctx.font = 'bold ' + size + 'px monospace';
      const tw = ctx.measureText(r.name).width;
      const bw = tw + 12, bh = 18;
      const bx = Math.round(r.x * TILE + 4), by = Math.round((r.y + r.h) * TILE - bh - 4);
      ctx.save();
      ctx.fillStyle = 'rgba(9,14,22,0.86)';
      if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 5); ctx.fill(); }
      else ctx.fillRect(bx, by, bw, bh);
      ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 1;
      if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(bx + 0.5, by + 0.5, bw - 1, bh - 1, 5); ctx.stroke(); }
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      ctx.font = 'bold ' + size + 'px monospace';
      ctx.fillStyle = '#05090f'; ctx.fillText(r.name, bx + 7, by + 15);
      ctx.fillStyle = '#ffffff'; ctx.fillText(r.name, bx + 6, by + 14);
      ctx.restore();
    }
    if (CUSTOM) return;
    txt('OTOPARK GİRİŞİ', 26.5 * TILE, 14 * TILE, '#e1e1e6', 6, 'center');
  }
  // ---------- vehicles ----------
  // Modern arac gorselleri (assets/oyun/veh_cars.png = cars.png)
  const CAR_TILES = { '#5b7fa8': [32, 10, 25, 47], '#6fa06a': [263, 101, 27, 46], '#c9b06a': [232, 56, 24, 41], '#b9503f': [234, 101, 27, 46] };
  function drawCar(x, y, vertical, color) {
    const w = vertical ? 25 : 48, h = vertical ? 48 : 25;
    ctx.fillStyle = 'rgba(18,24,30,0.30)';
    if (vertical) ctx.fillRect(x + 3, y + 3, w - 6, h - 7); else ctx.fillRect(x + 4, y + 4, w - 8, h - 8);
    if (vehCars.ready) {
      const t = CAR_TILES[color] || CAR_TILES['#5b7fa8'];
      ctx.save(); ctx.translate(Math.round(x + w / 2), Math.round(y + h / 2));
      if (!vertical) ctx.rotate(Math.PI / 2);
      ctx.drawImage(vehCars, t[0], t[1], t[2], t[3], -t[2] / 2, -t[3] / 2, t[2], t[3]);
      ctx.restore();
      return;
    }
    box(x + 2, y + h - 4, w - 4, 4, '#2c343b'); box(x, y, w, h, color); box(x + 3, y + 3, w - 6, h - 8, shade(color));
  }
  function shade(c) {
    if (c === '#b9503f') return '#973d30'; if (c === '#5b7fa8') return '#46668b';
    if (c === '#6fa06a') return '#567f52'; if (c === '#c9b06a') return '#a78f4f';
    return '#3f4348';
  }
  const parked = [['#5b7fa8', 16.6], ['#6fa06a', 18.7], ['#c9b06a', 20.8], ['#b9503f', 22.9]];
  // Sağ taraftaki "OTOPARK GİRİŞİ" şeridi (x 25..28T): YUKARIDAN AŞAĞI UZUNLAMASINA 5 park yeri.
  // SIRASI GELEN ARAÇ aşağı doğru hareket edip şeritten çıkar; yerine başka renkte yeni bir araç gelip park eder.
  const stripSpots = [];
  for (let i = 0; i < 5; i++) stripSpots.push({ x: 26.5 * TILE, y: (3.4 + (27.0 - 3.4) * i / 4) * TILE });
  const STRIP_PALETTE = ['#5b7fa8', '#6fa06a', '#c9b06a', '#b9503f'];
  const stripCars = stripSpots.map((sp, i) => ({ x: sp.x, y: sp.y, color: (i === 4 ? '#5b7fa8' : STRIP_PALETTE[i]), state: 'parked', slot: i }));
  let stripNextSlot = 0, stripNextAt = 0, stripColorCursor = 1, stripGateNear = false, stripBusy = false;
  function updateStripCars(dt, nowMs) {
    if (stripNextAt === 0) stripNextAt = gameMinutes + 14 + Math.floor(Math.random() * 10);
    let near = false;
    for (const c of stripCars) {
      if (c.state === 'parked' || c.state === 'gone') continue;
      const step = dt * speed * 0.05 * 2.4; // akıcı sürüş
      if (c.state === 'leaving') {
        c.y += step; // aşağı (sağ bariyer kapısından dışarı) gider
        if (c.y > 38.6 * TILE) { c.state = 'gone'; stripBusy = false; }
      } else if (c.state === 'arriving') {
        c.y -= step; // aşağıdan gelip boşalan yere park eder
        if (c.y <= c.targetY) { c.y = c.targetY; c.state = 'parked'; stripBusy = false; stripNextAt = gameMinutes + 18 + Math.floor(Math.random() * 12); }
      }
      if (c.y > 33.9 * TILE && c.y < 36.4 * TILE) near = true; // sağ bariyer kapısı açılsın
    }
    stripGateNear = near;
    // Sıradaki araç: aşağı inip çıkar, hemen ardından yeni renk araç aynı yere gelir
    for (const c of stripCars) {
      if (c.state === 'gone' && !c._refilled) { c._refilled = true; c.color = STRIP_PALETTE[stripColorCursor++ % STRIP_PALETTE.length]; c.y = 38.6 * TILE; c.targetY = stripSpots[c.slot].y; c.state = 'arriving'; stripBusy = true; }
    }
    if (!stripBusy && gameMinutes >= stripNextAt) {
      const c = stripCars[stripNextSlot % 5]; stripNextSlot++;
      if (c && c.state === 'parked') { c._refilled = false; c.state = 'leaving'; stripBusy = true; }
    }
  }
  // Sokak lambaları: ANA CADDE kenarında (yaya kaldırımı hizası) eşit aralıklarla; otobüs durağı ve kapı boşlukları boş bırakılır.
  const streetLampXs = [268, 345, 575, 640]; // sağdaki 2 lamba kaldırıldı (önceden: 268,345,575,640,705,765)
  function streetLamps() {
    if (!vehLamp.ready) return;
    const lw = 45, lh = 93, baseY = Math.round(36.13 * TILE); // lamba tabanı kaldırım/cadde sınırında
    for (const lx of streetLampXs) {
      ctx.fillStyle = 'rgba(18,24,30,0.25)'; ctx.fillRect(lx + 16, baseY - 3, 14, 4);
      ctx.drawImage(vehLamp, lx, baseY - lh, lw, lh);
    }
  }
  function vehicles() {
    for (const [color, tx] of parked) drawCar(tx * TILE, 33.62 * TILE, false, color); // duvara yanaştırıldı
    for (const c of stripCars) { if (c.state !== 'gone') drawCar(c.x - 12.5, c.y - 24, true, c.color); } // otopark girişi şeridi: 5 araç (sırası gelen gider, yenisi gelir)
    streetLamps(); // sokak lambaları
    if (car.active) {
      const w = car.vertical ? 25 : 48, h = car.vertical ? 48 : 25;
      drawCar(car.x - w / 2, car.y - h / 2, car.vertical, car.color);
    }
    walkers.forEach(drawWalker);
  }
  // ---------- people ----------
  const customCharImgs = new Map();
  function dirRow(dir) { return dir === 'left' ? 1 : dir === 'right' ? 2 : dir === 'up' ? 3 : 0; }
  function p16ForStaff(s){
    const id=s.id||''; const role=(s.role||'').toLowerCase();
    if(s.cashier || id==='merve') return 'kadin_doktor';
    if(id==='merve') return 'danisman';
    if(role.includes('güvenlik')) return 'guvenlik';
    if(role.includes('temizlik')) return 'temizlik';
    if(role.includes('danışman') || role.includes('danisman')) return 'danisman';
    if(role.includes('sekreter') || role.includes('yönet') || role.includes('teknik')) return 'yonetici';
    if(role.includes('hemşire') || role.includes('hemsire') || role.includes('fizyoterap')) return s.gender === 'f' ? 'hemsire' : 'erkek_doktor';
    if(role.includes('psikolog')) return 'kadin_doktor';
    if(role.includes('doktor') || role.includes('nörolog') || role.includes('norolog') || role.includes('psikiyat') || role.includes('dahiliye') || role.includes('acil')) {
      return (s.gender==='f' || ['aylin','deniz','melis','dilara','ceren','gizem','buse','selin','elif','ipek','zeynep','merve'].includes(id)) ? 'kadin_doktor' : 'erkek_doktor';
    }
    return (s.gender==='f') ? 'kadin_doktor' : 'erkek_doktor';
  }
  function drawPerson(s) {
    if (s.boarded || s.pooled) return;
    const im = img.char, moving = !!s.moving;
    const row = (moving ? 4 : 0) + dirRow(s.dir || 'down'), fps = moving ? 8 : 4;
    const frame = Math.floor((s.animT || 0) * fps) % 4;
    const p16 = img['p16:' + p16ForStaff(s)];
    ctx.save();
    ctx.translate(Math.round(s.x), Math.round(s.y - 14));
    const dx = -16, dy = -16;
    if (s.image) {
      let cim = customCharImgs.get(s.image);
      if (!cim) { cim = new Image(); cim.src = s.image; customCharImgs.set(s.image, cim); }
      if (cim.complete && cim.naturalWidth) {
        const cw = cim.naturalWidth, ch = cim.naturalHeight;
        if (cw >= 128 && ch >= 128) {
          const cell = Math.floor(ch / 4);
          const cols = Math.max(1, Math.round(cw / cell));
          const rows = 4;
          const rrow = (dirRow(s.dir || 'down')) % rows;
          let fr = 0;
          if (cols >= 8) {
            if (moving) {
              if (s._walkPhase == null) s._walkPhase = ((s.id ? s.id.charCodeAt(0) : 0) * 7) % cols;
              fr = Math.floor((s.animT || 0) * 10 + s._walkPhase) % cols;
            }
          } else {
            fr = cols > 1 ? (Math.floor((s.animT || 0) * (moving ? 8 : 3)) % cols) : 0;
          }
          // TÜM karakterler aynı büyüklükte ve daha büyük: 32px hücre 38px'e çizilir (ayaklar aynı yerde kalır).
          const CH_SZ = 38, cdx2 = -CH_SZ / 2, cdy2 = 16 - CH_SZ;
          ctx.drawImage(cim, fr * cell, rrow * cell, cell, cell, cdx2, cdy2, CH_SZ, CH_SZ);
        } else {
          ctx.drawImage(cim, dx, dy, 32, 32);
        }
      }
    } else if (p16 && p16.ready) {
      const bob = moving ? (Math.floor((s.animT||0)*8)%2)*1 : 0;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(p16, dx, dy - bob, 32, 32);
    } else if (s.sheet === 'red') {
      const rim = img[moving ? 'sprite:redWalk' : 'sprite:redIdle'];
      if (rim && rim.ready) {
        const cell = rim.naturalWidth / 4;
        const rrow = s.dir === 'left' ? 2 : s.dir === 'right' ? 1 : s.dir === 'up' ? 3 : 0;
        ctx.drawImage(rim, frame * cell, rrow * cell, cell, cell, dx, dy, 32, 32);
      }
    } else if (im && im.ready) {
      ctx.drawImage(im, frame * 32, row * 32, 32, 32, dx, dy, 32, 32);
      ctx.fillStyle = s.color; ctx.fillRect(dx+13, dy+18, 6, 3);
    } else { ctx.fillStyle = s.color; ctx.fillRect(dx+10, dy+8, 12, 14); }
    ctx.restore();
    if (s.leaving) { box(s.x + 12, s.y - 30, 17, 12, '#f2e5bc'); txt('↗', s.x + 20, s.y - 20, '#a46942', 8, 'center'); }
    if (selected === s) {
      ctx.save();
      ctx.translate(Math.round(s.x), Math.round(s.y - 14));
      ctx.strokeStyle = '#7fdac5'; ctx.lineWidth = 2; ctx.strokeRect(-16, -16, 32, 32);
      ctx.restore();
      const g = s.gender === 'f' ? 'Kad\u0131n' : 'Erkek';
      const age = s.age ? (s.age + ' ya\u015f') : '';
      const line1 = s.name || '';
      const line2 = (g + (age ? ' \u2022 ' + age : '')).trim();
      const line3 = s.role || '';
      ctx.save(); ctx.translate(Math.round(s.x), Math.round(s.y - 14));
      ctx.textAlign='left';
      ctx.font='bold 9px monospace'; const f1='bold 9px monospace', f2='bold 7px monospace', f3='7px monospace'; const w1=ctx.measureText(line1).width;
      ctx.font=f2; const w2=ctx.measureText(line2).width;
      ctx.font=f3; const w3=ctx.measureText(line3).width;
      const lw = Math.min(240, Math.max(150, Math.max(w1, w2, w3) + 14));
      const fitTxt = (t, f) => { ctx.font = f; if (ctx.measureText(t).width <= lw - 14) return t; let x = String(t); while (x.length > 1 && ctx.measureText(x + '\u2026').width > lw - 14) x = x.slice(0, -1); return x + '\u2026'; };
      const ch = 72, cy0 = -24 - ch;
      ctx.fillStyle='rgba(24,30,40,0.96)'; ctx.fillRect(-lw/2, cy0, lw, ch);
      ctx.strokeStyle='#6bbfae'; ctx.lineWidth=1; ctx.strokeRect(-lw/2, cy0, lw, ch);
      ctx.fillStyle='#f4e7b2'; ctx.font=f1; ctx.fillText(fitTxt(line1, f1), -lw/2+7, cy0+12);
      ctx.fillStyle='#9fd8ff'; ctx.font=f2; ctx.fillText(fitTxt(line2, f2), -lw/2+7, cy0+23);
      ctx.fillStyle='#b9f0c2'; ctx.font=f3; ctx.fillText(fitTxt(line3, f3), -lw/2+7, cy0+33);
      const barX = -lw/2 + 42, barW = 68, barH = 4;
      const bars=[['Kahve', s.needs?.coffee??100,'#e3b46a'],['Tokluk', s.needs?.hunger??100,'#7fd08a'],['Enerji', s.needs?.energy??100,'#7fc4ff']];
      bars.forEach((b,i)=>{
        const y=cy0+45 + i*9; const pct=Math.round(b[1]);
        ctx.fillStyle='#d7dbe7'; ctx.font='6px monospace'; ctx.textAlign='left'; ctx.fillText(b[0], -lw/2+7, y);
        ctx.fillStyle='#4d5968'; ctx.fillRect(barX, y-4, barW, barH);
        ctx.fillStyle=b[2]; ctx.fillRect(barX, y-4, Math.max(0,Math.min(100,pct))*barW/100, barH);
        ctx.fillStyle='#ffffff'; ctx.textAlign='right'; ctx.fillText(pct+'%', lw/2-7, y);
      });
      ctx.restore();
    }
    if (s.leaving) txt(s.name.split(' ')[0], s.x, s.y - 36, '#fff0c7', 6, 'center');
    const showBubble = selected !== s && s.bubble && s.bubble.until > performance.now();
    if (showBubble) speechBubble(s.x, s.y - 52, s.bubble.text);
    // MERVE'nin kalbi: her zaman görünür (yürürken/dururken/kahveye giderken, seçili olsa da olmasa da).
    // Konuşma balonunun veya seçim kartının ÜSTÜNDE durur; diğer karakterlerde kalp yoktur.
    if (s.id === 'merve') {
      let hy = s.y - 47;
      if (selected === s) hy = s.y - 119; // seçim kartı s.y-110..s.y-38 arasında; kalp onun üstünde
      else if (showBubble) { const bl = Math.max(1, Math.min(4, wrapText(s.bubble.text, 156, 7, 4).length)); hy = (s.y - 52) - (bl * 10 + 8) / 2 - 9; }
      drawHeart(s.x, hy, 1.28, animTime()); // olcek: 1.28 -> ~17px genislik (biraz daha buyuk kalp)
    }
    // Kürşat'a buluşma sırasında kalp (Merve ile karşı karşıya "Seni seviyorum" derken)
    if (s.id === 'kursat' && loveEnc && loveEnc.phase !== 'walk') {
      let hy = s.y - 47;
      if (selected === s) hy = s.y - 119;
      else if (showBubble) { const bl = Math.max(1, Math.min(4, wrapText(s.bubble.text, 156, 7, 4).length)); hy = (s.y - 52) - (bl * 10 + 8) / 2 - 9; }
      drawHeart(s.x, hy, 1.15, animTime());
    }
  }
  // Canvas path ile pembe kalp: iki üst lob + alt sivri uç, koyu dış hat, #e8436f dolgu, hafif nabız.
  function drawHeart(cx, cy, r, t) {
    const sc = r * (1 + 0.10 * Math.sin(t * 5));
    ctx.save();
    ctx.translate(Math.round(cx), Math.round(cy));
    ctx.scale(sc, sc);
    ctx.beginPath();
    ctx.moveTo(0, 5);
    ctx.bezierCurveTo(-7, 0, -7, -5, -3.5, -5);
    ctx.bezierCurveTo(-1, -5, 0, -3, 0, -1.5);
    ctx.bezierCurveTo(0, -3, 1, -5, 3.5, -5);
    ctx.bezierCurveTo(7, -5, 7, 0, 0, 5);
    ctx.closePath();
    ctx.fillStyle = '#e8436f'; ctx.fill();
    ctx.lineWidth = 1.6; ctx.strokeStyle = '#3a1420'; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.78)'; ctx.fillRect(-3.3, -3.7, 1.7, 1.7);
    ctx.restore();
  }
  // Servis aracı renk paleti: her turda başka renk servis gelir (yeşil varsayılan → kırmızı → mavi → turuncu → mor).
  const busTintCache = new Map();
  function busShade(hex, f) {
    const n = parseInt(String(hex).replace('#', ''), 16);
    const r = Math.max(0, Math.min(255, Math.round(((n >> 16) & 255) * f)));
    const g = Math.max(0, Math.min(255, Math.round(((n >> 8) & 255) * f)));
    const b = Math.max(0, Math.min(255, Math.round((n & 255) * f)));
    return `rgb(${r},${g},${b})`;
  }
  // vehBus görselinin renk tonlu (tinted) kopyası: offscreen canvas + source-atop, renk başına önbellek.
  function busTinted(col) {
    if (!vehBus.ready) return null;
    let cv = busTintCache.get(col);
    if (cv) return cv;
    try {
      cv = document.createElement('canvas');
      cv.width = vehBus.naturalWidth; cv.height = vehBus.naturalHeight;
      const g = cv.getContext('2d');
      g.drawImage(vehBus, 0, 0);
      g.globalCompositeOperation = 'source-atop'; // sadece görselin dolu piksellerini renklendir (beyaz gövde hafif tonlanır)
      g.globalAlpha = 0.55;
      g.fillStyle = col; g.fillRect(0, 0, cv.width, cv.height);
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
      busTintCache.set(col, cv);
      return cv;
    } catch (e) { return null; }
  }
  function busSprite() {
    if (bus.state === 'departed') return;
    const x = bus.px * TILE, y = bus.y * TILE;
    const col = BUS_PALETTE[((bus.color % BUS_PALETTE.length) + BUS_PALETTE.length) % BUS_PALETTE.length];
    // Servis otobüsü çeşitleri: Bus5 (yeşil/beyaz) -> Bus1 (sarı) -> Bus2 (kırmızı) -> Bus3 (mavi) -> tekrar
    const busIm = busImgs.length ? busImgs[((bus.color % busImgs.length) + busImgs.length) % busImgs.length] : null;
    if (busIm && busIm.ready) {
      const w = 172, h = Math.round(w * busIm.naturalHeight / busIm.naturalWidth);
      const topY = Math.round(y + 59 - h); // tekerler/alt kenar hep aynı hizada dursun
      ctx.fillStyle = 'rgba(18,24,30,0.34)';
      ctx.fillRect(Math.round(x - 16), Math.round(y + 46), w - 12, 12);
      ctx.drawImage(busIm, Math.round(x - 16), topY, w, h);
    } else if (vehBus.ready) {
      const w = 172, h = Math.round(w * vehBus.naturalHeight / vehBus.naturalWidth);
      ctx.fillStyle = 'rgba(18,24,30,0.34)';
      ctx.fillRect(Math.round(x - 16), Math.round(y + 46), w - 12, 12);
      ctx.drawImage(busTinted(col) || vehBus, Math.round(x - 16), Math.round(y - 10), w, h);
    } else {
      // Görsel hazır değilse renkli vektör çizim fallback'i
      box(x + 3, y + 28, 117, 8, '#2b3539');
      box(x, y + 8, 120, 27, busShade(col, 0.72)); box(x + 4, y + 3, 112, 28, col);
      for (let i = 0; i < 4; i++) { box(x + 9 + i * 24, y + 7, 19, 11, '#597e91'); box(x + 11 + i * 24, y + 8, 15, 7, '#a9d0ce'); }
      box(x + 105, y + 12, 9, 12, '#6d92a0'); box(x + 16, y + 30, 17, 12, '#252e3e'); box(x + 88, y + 30, 17, 12, '#252e3e');
      box(x + 20, y + 33, 9, 6, '#a7acb7'); box(x + 92, y + 33, 9, 6, '#a7acb7');
      txt('SERVİS', x + 60, y + 26, '#fff0d4', 6, 'center');
    }
  }
  // Gercek Istanbul gun/tarih bilgisi (ust bar tarih rozeti) icin; oyun saati (gameMinutes) ayri ilerler.
  const TZ = 'Europe/Istanbul';
  const tzClock = new Intl.DateTimeFormat('tr-TR', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false });
  const tzDay = new Intl.DateTimeFormat('tr-TR', { timeZone: TZ, weekday: 'long' });
  const tzDate = new Intl.DateTimeFormat('tr-TR', { timeZone: TZ, day: 'numeric', month: 'long' });
  const tzYear = new Intl.DateTimeFormat('tr-TR', { timeZone: TZ, year: 'numeric' });
  let clockCache = { key: -1, time: '--:--', day: '', date: '' };
  function istanbulClock() {
    const key = Math.floor(Date.now() / 5000);
    if (clockCache.key !== key) {
      const d = new Date();
      clockCache = {
        key,
        time: tzClock.format(d).replace('.', ':'),
        day: tzDay.format(d).toLocaleUpperCase('tr-TR'),
        date: tzDate.format(d).toLocaleUpperCase('tr-TR') + ' ' + tzYear.format(d)
      };
    }
    return clockCache;
  }
  // Oyun saati: gameMinutes -> 24 saatlik HH:MM (asla 08:00'e sifirlanmaz, hizla ilerler).
  function clockText() {
    const total = ((Math.floor(gameMinutes) % 1440) + 1440) % 1440;
    return String(Math.floor(total / 60)).padStart(2, '0') + ':' + String(total % 60).padStart(2, '0');
  }
  function render() {
    applyCam();
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#5b5f63'; ctx.fillRect(0, 0, canvas.width, canvas.height); ctx.restore();
    ground(); drawFurniture(); extraSprites(); entranceDoors(); drawLabels();
    vehicles(); staff.forEach(drawPerson); busSprite();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const k = canvas.width / 1000;
    ctx.save(); ctx.scale(k, k);
    // sol üst: hastane adı + simge
    box(12, 10, 176, 30, '#171b29ee'); box(14, 12, 172, 26, '#2f3f43');
    box(20, 16, 16, 16, '#1f8a70'); txt('+', 28, 28, '#f3fbf8', 12, 'center');
    txt('CANLI SİMÜLASYON  ' + clockText(), 42, 28, '#9fd8c8', 7);
    ctx.restore();
  }
  // ---------- simulation ----------
  function roomPos(key) { const r = rooms[key]; return [rand((r.x + 0.8) * TILE, (r.x + r.w - 0.8) * TILE), rand((r.y + 1.3) * TILE, (r.y + r.h - 0.5) * TILE)]; }
  staff.forEach(s => {
    [s.x, s.y] = roomPos(s.room);
    s.leaving = false; s.boarded = false; s.path = []; s.dir = 'down'; s.moving = false; s.animT = 0;
    s.state = rooms[s.room].name;
    s.atRoom = s.room; s.doing = null; s.pending = null; s.seat = null; s.bubble = null;
    s.needs = { coffee: 100, hunger: 100, energy: 100 }; s.needAction = null; s.sleepUntilMin = 0;
    s.nextDecision = performance.now() + rand(15000, 45000);
  });
  // ---- İçerideki aktif kadro: HER ZAMAN 15 personel (tamamı odalarda) + 10 hasta = 25 kişi (MAX_PEOPLE) ----
  // Servis yolcuları yedek (pooled) personeldir; yürürken geçici olarak görünürler, bu 25'e / panele sayılmazlar.
  // ==========================================================================
  //  ODA GÖREV DÜZENİ  (ÖNEMLİ — ASLA UNUTMA!)
  //  --------------------------------------------------------------------------
  //  HER ODADA HER ZAMAN AŞAĞIDAKİ KADRO BULUNUR (toplam 15 oda slotu; flex / mola sitter / gezici yedek YOK):
  //   • PSİKİYATRİ     : 1 doktor (aylin) + 1 hasta
  //   • NÖROLOJİ       : 1 doktor (murat) + 1 hasta
  //   • MUAYENE 02     : 1 doktor (dok_1) + 1 hasta        (hemşire yok)
  //   • GÖRÜŞME ODASI  : 1 doktor (dok_2) + 2 hasta          (hemşire yok; elif yedek/commuter havuzunda)
  //   • MUHASEBE       : 2 danışman (okan, pers_2) — yalnız bu odada
  //   • BAŞHEKİM ODASI : 1 kişi — Başhekim Kürşat Türkoğlu (arada Merve ziyarete gelir)
  //   • DANIŞMA         : 2 kişi — Zeynep Aksoy + Gizem Arslan (danışma görevlileri; her zaman danışmada)
  //   • PERSONEL/İDARİ : 5 idari personel (yon_1..yon_4 + Başhekim Kürşat Türkoğlu, rol 'admin'); Kürşat rotasyona girmez
  //   • VEZNE (cashier): 1 vezne görevlisi — Merve Yılmaz TÜRKOĞLU (merve) — rotasyona girmez, odasında kalır;
  //       odasında rastgele dolaşır/10 dk bekler, ~60-90 oyun dk'da bir kantin oturma alanına kahveye gidip döner
  //   • DANIŞMA (reception): bu kadroda görevli yok (oda boş kalır)
  //   • ANA HOL/BEKLEME: 5 SOSYAL hasta — ANA HOL / kapı önünde beklemez! KANTİN OTURMA ALANI (lounge) ↔
  //       MOLA ODASI arasında dönüşümlü takılır, koltukta 10-20 oyun dk kalıp sohbet eder (mola'da her zaman 1-5 kişi)
  //   • DİĞER HASTALAR : GÖRÜŞME 2, PSİKİYATRİ 1, NÖROLOJİ 1, MUAYENE 1 (toplam 10 hasta; kendi odalarında dolaşır)
  //  HER 30 OYUN DAKİKASINDA (yedek personel yok; sadece karşılıklı yer değiştirme):
  //   • 1 admin personeli ↔ 1 support personeli yer değiştirir (admin 5, support 3 korunur).
  //   • Doktorlar (4) dönüşümlü: 1. tur psychiatry ↔ neurology; 2. tur muayene2 ↔ consult (sonra başa döner).
  //     İkisi de karşı odanın içine hızlıca yürür; varınca atRoom güncellenir ve odada dolanmaya devam eder.
  //   • Muhasebe (2 danışman) kendi arasında oda içi yer değiştirir (2 kişi odada kalır).
  //   • VEZNE (merve, cashier) rotasyona DAHİL DEĞİL; odasında kalır (yalnız kendi kahve molasına gider).
  //   • Her hasta odasına yeni hasta yürüyerek girer, varınca eski hasta çıkıp gider (slot sayıları korunur).
  // ==========================================================================
  const STAFF_ROTATE_MIN = 30;            // 30 oyun dakikasında bir personel rotasyonu
  const MOLA_SEATS = rooms.mola ? [
    [rooms.mola.x + 1.15, rooms.mola.y + 1.50], [rooms.mola.x + 3.10, rooms.mola.y + 1.55],
    [rooms.mola.x + 4.75, rooms.mola.y + 1.50], [rooms.mola.x + 2.20, rooms.mola.y + 2.55],
    [rooms.mola.x + 5.60, rooms.mola.y + 2.50]
  ] : [[18, 7], [20, 7], [22, 7], [19, 8], [23, 8]];
  // Aktif 15 personelin başlangıç rolü — aynı zamanda aktif kadro listesi (15 personel + 10 hasta = 25 = MAX_PEOPLE).
  // 15 id: aylin, murat, dok_1, dok_2 (doktor) · okan, pers_2 (danışman) · pers_1, pers_4, pers_5 (destek) ·
  //        yon_1..yon_5 (idari) · merve (vezne/cashier — rotasyona girmez)
  // Dışarıda kalanlar (kaan, ipek, emre, elif, hems_1, pers_3, zeynep, gizem, pers_6, dok_3, pers_7, ...) yedek/commuter havuzundadır.
  const DUTY_ROLE = {
    aylin:'doctor', murat:'doctor', dok_1:'doctor', dok_2:'doctor',
    okan:'consultant', pers_2:'consultant',
    pers_5:'admin', // PERSONEL / İDARİ: yon_1..4 + pers_5 (5 kisi)
    yon_1:'admin', yon_2:'admin', yon_3:'admin', yon_4:'admin',
    kursat:'support', // BAŞHEKİM ODASI: TEK kişi — Başhekim Kürşat Türkoğlu (arada Merve gelir)
    zeynep:'reception', gizem:'reception', // DANIŞMA: her zaman 2 danışma görevlisi (Zeynep Aksoy + Gizem Arslan)
    merve:'cashier'
  };
  // Rol -> oda slotları (hangi odada kaç kişi) — toplam 15 oda slotu (flex/mola/gezici yok)
  const STAFF_SLOTS = [
    { room:'psychiatry', role:'doctor' },
    { room:'neurology',  role:'doctor' },
    { room:'muayene2',   role:'doctor' },
    { room:'consult',    role:'doctor' },
    { room:'account',    role:'consultant' },
    { room:'account',    role:'consultant' },
    { room:'support',    role:'support' }, // BAŞHEKİM ODASI: yalnızca Başhekim Kürşat Türkoğlu (arada Merve gelir)
    { room:'admin',      role:'admin' },
    { room:'admin',      role:'admin' },
    { room:'admin',      role:'admin' },
    { room:'admin',      role:'admin' },
    { room:'admin',      role:'admin' }, // admin odasi 5 kisi (yon_1..4 + pers_5)
    { room:'reception',  role:'reception' }, // DANIŞMA: 1. danışma görevlisi
    { room:'reception',  role:'reception' }, // DANIŞMA: 2. danışma görevlisi (her zaman 2)
    { room:'cashier',    role:'cashier' }
  ];
  const ROLE_MEMBERS = {};
  for (const id of Object.keys(DUTY_ROLE)) { const r = DUTY_ROLE[id]; (ROLE_MEMBERS[r] = ROLE_MEMBERS[r] || []).push(id); }
  const activeWorkerIds = new Set(Object.keys(DUTY_ROLE));
  staff.forEach(p => { p.pooled = true; p.shift = 99999; p.poolExit = false; p.chatBusy = false; p.walkMul = /^hasta/.test(p.id) ? 1 : 0.42; p.duty = null; p.dutyRoom = null; p.dutyRole = null; p.stayUntilMin = 0; p.social = false; p.patientSlot = null; p.patientIncoming = null; });

  function clearStaffAction(p) {
    stopChat(p);
    if (p.seat) { releaseSeat(p.seat); p.seat = null; }
    p.pending = null; p.doing = null; p.returning = false; p.needAction = null; p.sleepUntilMin = 0; p.bubble = null; p.path = []; p.chatBusy = false; p.moving = false;
  }
  // Odanın içinde duvara değmeyen (navigasyon ızgarasında serbest) rastgele nokta seçer.
  function freePosInRoom(key) {
    for (let i = 0; i < 16; i++) { const pt = roomPos(key); if (!buildNavMask() || navFree(pt[0], pt[1])) return pt; }
    return roomPos(key);
  }
  // Personeli (rotasyonla) yeni odasına yürütür: rol/oda bilgisi yürüyüş başında güncellenir; pending='duty' ile
  // varınca arriveRoutine atRoom'u günceller, odada dolanmaya devam eder. Oda sayısı karşılıklı takasla korunur.
  function sendStaffToRoom(p, roomKey, role, speed, now) {
    // 25 kişi sınırı nedeniyle yedek personel yok: oda değişimi ANINDA yapılır (karşılıklı yer değiştirme).
    // Böylece "her odada her zaman X kişi" kuralı rotasyon anında bile bozulmaz (oda asla boş kalmaz).
    if (!rooms[roomKey]) return;
    if (p.chatBusy) stopChat(p);
    clearStaffAction(p);
    const spot = freePosInRoom(roomKey);
    p.duty = 'room'; p.dutyRole = role; p.dutyRoom = roomKey; p.room = roomKey; p.destRoom = roomKey; p.atRoom = roomKey;
    p.x = spot[0]; p.y = spot[1]; p.path = []; p.moving = false; p.pending = null; p.doing = null; p.returning = false;
    p.walkMul = 0.42; p.stayUntilMin = gameMinutes + STAY_MIN; p.nextDecision = now + 900; p.animT = 0;
    p.state = rooms[roomKey] ? rooms[roomKey].name : p.state;
  }
  // ---- ROTASYON (30 oyun dakikasında bir; yedek personel YOK, sadece karşılıklı yer değiştirme) ----
  let nextStaffRotateMin = 0, staffRotateCount = 0, doctorRotCount = 0, merveCoffeeAt = 0, merveLoveAt = 0;
  const rotBags = {};
  // Karıştırılmış torbadan sıradaki kişiyi seçer (aynı kişiler sürekli aynı yere gitmesin: rastgele + karıştırılmış sıra).
  function rotNext(bagKey, items) {
    if (!items.length) return null;
    const ids = items.map(p => p.id);
    let bag = (rotBags[bagKey] || []).filter(id => ids.includes(id));
    if (!bag.length) {
      bag = ids.slice();
      for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = bag[i]; bag[i] = bag[j]; bag[j] = t; }
    }
    const id = bag.pop(); rotBags[bagKey] = bag;
    return items.find(p => p.id === id) || null;
  }
  // Vezne (cashier / merve) rotasyon DIŞI: başka odaya gönderilmez, yalnız kendi kahve molasına gider.
  const rotReady = p => !!(p && !p.pooled && !p.shuttleCommuter && !/^hasta/.test(p.id) && p.duty === 'room' && p.dutyRoom && p.atRoom === p.dutyRoom && !p.pending && !p.returning && !p.doing && p.dutyRole !== 'cashier' && p.dutyRoom !== 'cashier' && p.id !== 'merve');
  function rotateStaffDuties() {
    const now = performance.now();
    staffRotateCount++;
    const workers = staff.filter(p => !p.pooled && !p.shuttleCommuter && !/^hasta/.test(p.id));
    // 1) ADMIN ↔ SUPPORT: 1 admin personeli ile 1 support personeli odalarını karşılıklı değiştirir (admin 5, support 3 korunur).
    const admins = workers.filter(p => rotReady(p) && p.dutyRoom === 'admin' && p.dutyRole === 'admin' && p.id !== 'kursat'); // Başhekim Kürşat odasında kalır
    const supports = workers.filter(p => rotReady(p) && p.dutyRoom === 'support' && p.dutyRole === 'support' && p.id !== 'kursat'); // Başhekim rotasyona girmez
    let swapped = false;
    if (admins.length && supports.length) {
      const a = rotNext('admin', admins), b = rotNext('support', supports);
      if (a && b) { sendStaffToRoom(a, 'support', 'support', 1.2, now); sendStaffToRoom(b, 'admin', 'admin', 1.2, now); swapped = true; }
    }
    // 2) DOKTORLAR (4): dönüşümlü çiftler — 1. tur psychiatry ↔ neurology, 2. tur muayene2 ↔ consult (sonra başa döner).
    const docPairs = [['psychiatry', 'neurology'], ['muayene2', 'consult']];
    const pair = docPairs[doctorRotCount % docPairs.length]; doctorRotCount++;
    const dA = workers.find(p => rotReady(p) && p.dutyRoom === pair[0] && p.dutyRole === 'doctor');
    const dB = workers.find(p => rotReady(p) && p.dutyRoom === pair[1] && p.dutyRole === 'doctor');
    if (dA && dB) { sendStaffToRoom(dA, pair[1], 'doctor', 1.2, now); sendStaffToRoom(dB, pair[0], 'doctor', 1.2, now); swapped = true; }
    // 3) MUHASEBE (2 danışman): kendi aralarında oda içi yer değiştirir (2 kişi odada kalır).
    const accs = workers.filter(p => rotReady(p) && p.dutyRoom === 'account' && p.dutyRole === 'consultant');
    if (accs.length >= 2) {
      const x = accs[0], y = accs[1];
      const ax = x.x, ay = x.y, bx = y.x, by = y.y;
      stopChat(x); stopChat(y);
      x.walkMul = 1.1; y.walkMul = 1.1; x.stayUntilMin = 0; y.stayUntilMin = 0;
      routeNow(x, [{ x: bx, y: by }]); routeNow(y, [{ x: ax, y: ay }]);
      x.nextDecision = now + 600; y.nextDecision = now + 600;
    }
    // 4) Consult hemşiresi tek: doktor takasına karışmaz, odasında kalır.
    nextStaffRotateMin = gameMinutes + STAFF_ROTATE_MIN;
    if (swapped) toast('30 dakika doldu: odalarda personel değişimi yapıldı.');
  }

  // --- Başlangıç atamaları: 15 personel STAFF_SLOTS'a sırayla yerleşir (flex / mola / gezici yedek yok) ---
  const usedIds = new Set();
  for (const slot of STAFF_SLOTS) {
    const members = ROLE_MEMBERS[slot.role] || [];
    const id = members.find(x => !usedIds.has(x)); if (!id) continue;
    usedIds.add(id);
    const p = staff.find(x => x.id === id); if (!p) continue;
    activeWorkerIds.add(id); p.pooled = false; p.duty = 'room'; p.dutyRole = slot.role; p.dutyRoom = slot.room; p.room = slot.room; p.atRoom = slot.room;
    // Eski sabit-vezne bayrakları (pinned/cashier) temizlenir: Merve artık normal oda personeli gibi dolaşır (rotasyona girmez).
    p.pinned = false; p.cashier = false; p.social = false;
    [p.x, p.y] = freePosInRoom(slot.room); p.dir = 'down'; p.path = []; p.pending = null; p.doing = null; p.stayUntilMin = 0;
    p.state = rooms[slot.room].name; p.nextDecision = performance.now() + rand(600, 3200);
  }
  // Danışman rol adı personel listesinde görünsün (aktif 2 danışman)
  for (const id of ['okan', 'pers_2']) { const p = staff.find(x => x.id === id); if (p) p.role = 'Danışman'; }
  nextStaffRotateMin = gameMinutes + STAFF_ROTATE_MIN;
  // Merve'nin kahve molası zamanlayıcısı (oyun dakikası): sık sık çıkmasın; ilk kahve ~2-2.5 saat sonra, sonra ~3 saatte bir.
  merveCoffeeAt = gameMinutes + 110 + Math.floor(Math.random() * 60);
  merveLoveAt = gameMinutes + 35 + Math.floor(Math.random() * 25); // ilk aşk buluşması ~35-60 oyun dk sonra

  // ==========================================================================
  //  HASTA YOLCULUĞU (ÖNEMLİ — ASLA UNUTMA!)
  //  --------------------------------------------------------------------------
  //  Hastaneye gelen hasta EN AZ 1 SAATTEN FAZLA (> 60 oyun dakikası) kalır ve şu sırayı izler:
  //    1) DANIŞMA (reception)  : danışmaya uğrar, birkaç dakika bekler
  //    2) DOKTOR               : psikiyatri / nöroloji / muayene2 / görüşme odası (2) — birinde muayene olur
  //    3) KANTİN               : kantin oturma alanı veya mola odasında oturur, yemek yer + kahve içer
  //                              (Tokluk +50, Kahve +50 — barlar %50 dolar)
  //    4) VEZNE (cashier)      : ödeme için vezneye uğrar
  //    5) ÇIKIŞ                : ana kapıdan çıkıp hastaneden ayrılır
  //  HER ZAMAN 10 hasta içeridedir: 5'i doktor odalarında (psikiyatri 1, nöroloji 1, muayene 1, görüşme 2),
  //  5'i de bu yolculuğun diğer aşamalarındadır (danışma / kantin-mola / vezne / giriş-çıkış).
  //  Doktor odasındaki hastanın muayenesi bitince yerine danışmadan yeni bir hasta girer (eski hasta
  //  kantine geçer); odalardaki hasta sayısı hiçbir zaman eksilmez. Vezne bitince hasta çıkar, yerine
  //  dışarıdan yeni hasta girer. Böylece toplam hasta sayısı hep 10 (personel 15 + hasta 10 = 25 kişi).
  // ==========================================================================
  const patientPool = staff.filter(s => /^hasta/.test(s.id));
  // Cinsiyet dengeli hasta havuzu: aktif 10 hastada her zaman 5 erkek + 5 kadın olur.
  // Çıkan hastanın yerine aynı cinsiyetten yeni hasta girer (enterPatient(slotIdx, gender)).
  const patientPoolM = patientPool.filter(s => s.gender === 'm');
  const patientPoolF = patientPool.filter(s => s.gender === 'f');
  const patientCursorByG = { m: 0, f: 0 };
  const PATIENT_SLOTS = [];
  for (const roomKey of ['psychiatry', 'neurology', 'muayene2', 'consult', 'consult']) PATIENT_SLOTS.push({ kind: 'doctor', room: roomKey });
  for (let i = 5; i < 10; i++) PATIENT_SLOTS.push({ kind: 'pipeline', room: null });
  const P_RECEPTION_MIN = 4;     // danışmada ilk kayıt (oyun dk) — sonra doktor sırası bekler
  const P_CANTEEN_MIN = 20;      // kantin/mola oturma, yemek + kahve, sohbet (oyun dk)
  const P_CASHIER_MIN = 2;       // vezne işlemi (oyun dk) — toplam süre 1 saati geçene kadar bekler
  const P_MIN_STAY = 62;         // hastanede en az 1 saatten fazla kalma (oyun dk > 60)
  const activePatients = new Set();
  const slotPatient = new Array(PATIENT_SLOTS.length).fill(null); // 0..4 doktor odaları, 5..9 yolculuk slotları
  const slotNeedsReplacement = [false, false, false, false, false];
  const slotIncoming = [null, null, null, null, null];
  let patientCursor = 0;
  function pickNextPatient(gender) {
    if (gender === 'm' || gender === 'f') {
      const list = gender === 'm' ? patientPoolM : patientPoolF;
      const n = list.length;
      for (let k = 0; k < n; k++) { const p = list[patientCursorByG[gender] % n]; patientCursorByG[gender]++; if (!activePatients.has(p.id) && p.pooled) return p; }
      return null;
    }
    const n = patientPool.length;
    for (let k = 0; k < n; k++) { const p = patientPool[patientCursor % n]; patientCursor++; if (!activePatients.has(p.id) && p.pooled) return p; }
    return null;
  }
  function resetPatient(p) {
    p.pooled = false; p.poolExit = false; p.leaving = false; p.boarded = false; p.returning = false;
    p.duty = null; p.dutyRole = null; p.doing = null; p.pending = null; p.seat = null; p.bubble = null; p.needAction = null; p.sleepUntilMin = 0;
    p.holding = false; p.relieves = null; p.patientIncoming = null; p.social = false;
    p.chatBusy = false; p.dir = 'down'; p.moving = false; p.molaHold = false; p.cashierPaid = false; p.cashierPhase = null;
    if (!p.needs) p.needs = { coffee: 100, hunger: 100, energy: 100 };
    p.walkMul = 0.55;
  }
  // Dışarıdan ana kapıdan girip hedefe (danışma vb.) yürür
  function walkInTo(p, destRoom, spot, stage) {
    p.room = destRoom; p.destRoom = destRoom; p.dutyRoom = destRoom; p.pStage = stage; p.pending = 'duty'; p.atRoom = 'hall';
    p.walkMul = rand(1.1, 1.3);
    p.x = 13.5 * TILE + rand(-16, 16); p.y = 34.05 * TILE + rand(0, 8);
    const toSpot = pathToRoom('waiting', destRoom, [spot[0] / TILE, spot[1] / TILE]);
    routeNow(p, [{ x: 13.5 * TILE, y: 33.2 * TILE }, { x: 13.5 * TILE, y: 31.4 * TILE }, ...toSpot]);
    activePatients.add(p.id);
  }
  // Yeni hasta: yolculuk slotuna (5..9) yerleşir, önce DANIŞMA'ya uğrar
  function enterPatient(slotIdx, gender) {
    const p = pickNextPatient(gender); if (!p) return false;
    resetPatient(p);
    p.pipelineSlot = slotIdx; p.patientSlot = slotIdx; p.arrivedAtMin = gameMinutes; p.isPatientJourney = true;
    p.pStage = 'enter'; p.stageUntil = gameMinutes;
    const spot = freePosInRoom('reception');
    walkInTo(p, 'reception', spot, 'enter');
    slotPatient[slotIdx] = p;
    return true;
  }
  // Doktor odası slotuna doğrudan yerleşik hasta (başlangıç)
  function placeDoctorPatient(slotIdx, p, waitMin) {
    resetPatient(p);
    const roomKey = PATIENT_SLOTS[slotIdx].room;
    p.pipelineSlot = null; p.patientSlot = slotIdx; p.arrivedAtMin = gameMinutes - 30; p.isPatientJourney = true;
    p.pStage = 'doctor'; p.stageUntil = gameMinutes + waitMin; p.room = roomKey; p.dutyRoom = roomKey; p.destRoom = roomKey;
    const pos = freePosInRoom(roomKey); p.x = pos[0]; p.y = pos[1]; p.atRoom = roomKey; p.path = []; p.walkMul = rand(0.46, 0.6);
    p.stayUntilMin = gameMinutes + STAY_MIN; p.nextDecision = performance.now() + rand(700, 2400);
    activePatients.add(p.id); slotPatient[slotIdx] = p;
  }
  // Kantin/mola için koltuk seç: mola odasında HER ZAMAN en az 1 (en fazla 5) oturan hasta olsun
  function pickCanteenSeat(oldP) {
    const canteenFolks = staff.filter(x => x !== oldP && x.isPatientJourney && !x.pooled && !x.patientIncoming && (x.pStage === 'canteen' || x.pStage === 'toCanteen') && (x.room === 'mola' || x.atRoom === 'mola'));
    const nearMola = canteenFolks.length;
    const holdNeeded = staff.some(x => x.molaHold && x.pStage === 'canteen'); // mola'da tek kalan hasta çıkmak için yerine birini bekliyor
    let dest;
    if (nearMola < 1 || (holdNeeded && nearMola < 2)) dest = 'mola'; // mola odası HER ZAMAN dolu (en az 1, en fazla 5)
    else if (nearMola >= 4) dest = 'lounge';
    else dest = Math.random() < 0.5 ? 'mola' : 'lounge';
    let spot = pickSeatSpot(dest);
    if (!spot) { dest = dest === 'mola' ? 'lounge' : 'mola'; spot = pickSeatSpot(dest); }
    if (!spot) { dest = 'lounge'; spot = [rooms.lounge.x + rand(1.2, 5.5), rooms.lounge.y + rand(1.5, 3.6)]; }
    return { dest, spot };
  }
  // Doktor odasındaki hastanın muayenesi bitti -> kantin/mola'ya gönder (koltuk ayır)
  function sendPatientToCanteen(old) {
    clearPatientTravel(old);
    const cs = pickCanteenSeat(old);
    old.pStage = 'toCanteen'; old.room = cs.dest; old.destRoom = cs.dest; old.seat = cs.spot; old.pending = 'duty';
    old.walkMul = rand(1.1, 1.3);
    routeNow(old, pathToRoom(old.atRoom || old.room, cs.dest, cs.spot));
  }
  function clearPatientTravel(p) {
    if (p.chatBusy) { try { stopChat(p); } catch (e) {} }
    p.pending = null; p.doing = null; p.returning = false; p.path = []; p.moving = false; p.chatBusy = false; p.relieves = null; p.patientIncoming = null;
  }
  // Yolculuk aşaması varışları (pending 'duty' -> arriveRoutine duty dalından çağrılır)
  function onPatientStageArrive(p, now) {
    p.stayUntilMin = gameMinutes + STAY_MIN; p.nextDecision = now + 300;
    if (p.pStage === 'enter') { p.pStage = 'reception'; p.stageUntil = gameMinutes + P_RECEPTION_MIN + Math.floor(Math.random() * 4); p.bubble = { text: 'Danışmaya uğradı...', until: now + 2500 }; }
    else if (p.pStage === 'toCanteen') {
      p.pStage = 'canteen'; p.stageUntil = gameMinutes + P_CANTEEN_MIN + Math.floor(Math.random() * 5);
      // Yemek yedi + kahve içti -> Tokluk ve Kahve barları %50 dolar (en fazla 100)
      p.needs.hunger = clampNeed((p.needs.hunger || 0) + 50);
      p.needs.coffee = clampNeed((p.needs.coffee || 0) + 50);
      p.needs.energy = clampNeed((p.needs.energy || 0) + 50);
      p.bubble = { text: 'Yemek yiyor, kahve içiyor...', until: now + 4000 };
      playEffect('kahve_makinesi', 0.045);
    }
    else if (p.pStage === 'toCashier') {
      p.pStage = 'cashier'; p.seat = null; p.cashierPaid = false; p.cashierPhase = 'waitMerve'; p.dir = 'up';
      p.stageUntil = Math.max(gameMinutes + P_CASHIER_MIN + Math.floor(Math.random() * 3), (p.arrivedAtMin || gameMinutes) + P_MIN_STAY);
      p.bubble = { text: "Vezneye geldi, Merve'yi bekliyor...", until: now + 2500 };
    }
  }
  // Danışmada işi biten hastayı, muayenesi bitip yeni hasta bekleyen doktor odasına gönderir.
  // Yeni hasta odaya varınca eski hasta kantine geçer (oda hastasız kalmaz).
  function tryAssignDoctor(p, now) {
    if (p.pStage !== 'waitDoctor' || p.pending || p.path.length) return;
    for (let i = 0; i < 5; i++) {
      if (!slotNeedsReplacement[i] || slotIncoming[i]) continue;
      const old = slotPatient[i]; if (!old) continue;
      const roomKey = PATIENT_SLOTS[i].room;
      slotNeedsReplacement[i] = false; slotIncoming[i] = p;
      p.pStage = 'toDoctor'; p.doctorSlot = i; p.relieves = old; p.patientIncoming = i;
      p.room = roomKey; p.destRoom = roomKey; p.dutyRoom = roomKey; p.pending = null; p.walkMul = rand(1.12, 1.32);
      const pos = freePosInRoom(roomKey);
      routeNow(p, pathToRoom(p.atRoom || 'reception', roomKey, [pos[0] / TILE, pos[1] / TILE]));
      return;
    }
  }
  // Yeni hasta doktor odasına vardı: slot takası (yeni hasta doktor slotu, eski hasta kantin yolculuğu)
  function finalizePatientArrival(p) {
    const idx = p.patientIncoming; if (idx == null) return;
    const old = p.relieves; const pipeSlot = p.pipelineSlot;
    p.patientIncoming = null; p.relieves = null; p.walkMul = rand(0.46, 0.6);
    p.patientSlot = idx; p.pipelineSlot = null; p.pStage = 'doctor';
    p.stageUntil = gameMinutes + 30 + Math.floor(Math.random() * 7);
    slotIncoming[idx] = null; slotPatient[idx] = p;
    if (old && old !== p) {
      if (pipeSlot != null) { old.patientSlot = pipeSlot; old.pipelineSlot = pipeSlot; slotPatient[pipeSlot] = old; }
      activePatients.add(old.id);
      sendPatientToCanteen(old);
    } else if (pipeSlot != null) { slotPatient[pipeSlot] = null; enterPatient(pipeSlot); }
  }
  // Vezne işlemi biten hasta hastaneden çıkar; boşalan yolculuk slotuna yeni hasta girer.
  function exitPatient(p) {
    const slotIdx = p.patientSlot;
    clearPatientTravel(p);
    activePatients.delete(p.id);
    p.patientSlot = null; p.pipelineSlot = null; p.pStage = 'exit'; p.poolExit = true; p.walkMul = 1.1; p.state = 'Çıkışta';
    if (slotIdx != null) slotPatient[slotIdx] = null;
    const from = (p.atRoom && rooms[p.atRoom]) ? p.atRoom : 'cashier';
    const toExit = pathToRoom(from, 'waiting', [13.5, 31.2]);
    routeNow(p, [...toExit, { x: 13.5 * TILE, y: 33.4 * TILE }, { x: 13.5 * TILE, y: 34.05 * TILE }]);
    if (slotIdx != null) enterPatient(slotIdx, p.gender); // aynı cinsiyetten yeni hasta girer (5 erkek + 5 kadın dengesi korunur)
  }
  // Her karede çağrılır: hasta yolculuğu zamanlayıcıları (danışma -> doktor -> kantin -> vezne -> çıkış)
  function updatePatientJourney(now) {
    for (let i = 5; i < 10; i++) {
      const p = slotPatient[i]; if (!p || p.pooled || p.poolExit) continue;
      if (p.pending || p.path.length) continue;
      if (p.pStage === 'reception') {
        if (gameMinutes >= p.stageUntil) { p.pStage = 'waitDoctor'; tryAssignDoctor(p, now); }
      } else if (p.pStage === 'waitDoctor') {
        tryAssignDoctor(p, now);
      } else if (p.pStage === 'canteen') {
        if (gameMinutes >= p.stageUntil) {
          // MOLA ODASI asla boş kalmaz: mola'da tek kalan hasta, yerine yeni bir hasta gelene kadar bekler.
          if (p.room === 'mola' && p.atRoom === 'mola') {
            const otherMola = staff.some(x => x !== p && x.isPatientJourney && !x.pooled && !x.patientIncoming && (x.pStage === 'canteen' || x.pStage === 'toCanteen') && (x.room === 'mola' || x.atRoom === 'mola'));
            if (!otherMola) { p.molaHold = true; p.stageUntil = gameMinutes + 2; p.bubble = { text: 'Molada sohbet ediyor...', until: now + 3000 }; continue; }
          }
          p.molaHold = false;
          clearPatientTravel(p);
          p.seat = null; // koltuk serbest (takeSeat seat alanına bakar)
          p.pStage = 'toCashier'; p.room = 'cashier'; p.destRoom = 'cashier';
          p.pending = 'duty'; p.walkMul = rand(1.1, 1.28);
          const cp = cashierSpotPatient();
          routeNow(p, pathToRoom(p.atRoom || 'lounge', 'cashier', [cp[0], cp[1]]));
          p.bubble = { text: 'Vezneye gidiyor...', until: now + 2500 };
        }
      } else if (p.pStage === 'cashier') {
        if (p.cashierPaid) exitPatient(p); // odeme tamamlanir tamamlanmaz hemen cikar (vezne yakininda beklemez)
      }
    }
    // Doktor odalarındaki hastaların muayene bitişi
    for (let i = 0; i < 5; i++) {
      const p = slotPatient[i]; const sl = PATIENT_SLOTS[i]; if (!sl || sl.kind !== 'doctor' || !p) continue;
      if (p.pStage === 'doctor' && !p.pending && !p.path.length && gameMinutes >= p.stageUntil && !slotIncoming[i]) {
        p.pStage = 'waitReplacement'; slotNeedsReplacement[i] = true;
      }
    }
    // Bekleyen (danışmada işi bitmiş) hasta varsa boşalan doktor slotlarına yerleştir
    for (let i = 5; i < 10; i++) { const p = slotPatient[i]; if (p && p.pStage === 'waitDoctor') tryAssignDoctor(p, now); }
  }
  // Başlangıç: doktor odalarına 5 hasta (muayene bitişleri kademeli), yolculuk slotlarına 5 hasta
  (function initPatientJourney() {
    // Başlangıç 10 hasta = 5 erkek + 5 kadın. Yeni erkek hastalar (hasta36 Ege Yaman, hasta37 Mert Tekin, hasta38 Kerem Aslan)
    // ilk anda doktor odalarında görünür: psikiyatri, nöroloji, muayene 02.
    const initDocIds = ['hasta36', 'hasta37', 'hasta38', 'hasta5', 'hasta2']; // 3 erkek + 2 kadın
    const initPipeIds = ['hasta4', 'hasta1', 'hasta7', 'hasta9', 'hasta11']; // 2 erkek + 3 kadın
    for (let i = 0; i < 5; i++) { const p = staff.find(x => x.id === initDocIds[i]) || pickNextPatient(i < 3 ? 'm' : 'f'); if (p) placeDoctorPatient(i, p, [5, 11, 17, 23, 29][i] + Math.floor(Math.random() * 3)); }
    const stages = ['reception', 'reception', 'canteen', 'canteen', 'cashier'];
    for (let k = 0; k < 5; k++) {
      const slotIdx = 5 + k; const p = staff.find(x => x.id === initPipeIds[k]) || pickNextPatient(k < 2 ? 'm' : 'f'); if (!p) continue;
      resetPatient(p);
      p.pipelineSlot = slotIdx; p.patientSlot = slotIdx; p.isPatientJourney = true; p.arrivedAtMin = gameMinutes - 20;
      const st = stages[k];
      if (st === 'reception') {
        p.pStage = 'reception'; p.stageUntil = gameMinutes + 2 + k * 2; p.room = 'reception'; p.dutyRoom = 'reception';
        const pos = freePosInRoom('reception'); p.x = pos[0]; p.y = pos[1]; p.atRoom = 'reception'; p.path = []; p.walkMul = 0.55;
      } else if (st === 'canteen') {
        const cs = pickCanteenSeat(p); p.pStage = 'canteen'; p.stageUntil = gameMinutes + 3 + k * 2;
        p.room = cs.dest; p.destRoom = cs.dest; p.seat = cs.spot; p.x = cs.spot[0] * TILE; p.y = cs.spot[1] * TILE; p.atRoom = cs.dest; p.path = [];
      } else {
        p.pStage = 'cashier'; p.cashierPaid = false; p.cashierPhase = 'waitMerve'; p.stageUntil = gameMinutes + 3 + k * 2; p.room = 'cashier'; p.dutyRoom = 'cashier';
        const cp0 = cashierSpotPatient(); p.x = cp0[0] * TILE; p.y = cp0[1] * TILE; p.atRoom = 'cashier'; p.path = []; p.walkMul = 0.55; p.dir = 'up';
      }
      p.stayUntilMin = gameMinutes + STAY_MIN; p.nextDecision = performance.now() + rand(700, 2400);
      activePatients.add(p.id); slotPatient[slotIdx] = p;
    }
  })();
  let nextPatientSwapMin = Infinity; // (eski 30 dk'lık zorunlu değişim kaldırıldı; hasta akışı artık yolculukla yürür)
  function rotatePatients() { /* hasta değişimi yolculuk akışıyla (updatePatientJourney) yapılır */ }
  function toast(text) { const t = el('toast'); t.textContent = text; t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2200); }
  function beginLeaving(s) {
    if (s.leaving || s.boarded) return;
    s.leaving = true;
    const from = rooms[s.atRoom] || rooms[s.room];
    const fromKey = Object.keys(rooms).find(k => rooms[k] === from) || s.atRoom || s.room;
    const d = roomAccess(from, fromKey);
    routeNow(s, [
      { x: d.inside.x, y: d.inside.y },
      { x: d.outside.x, y: d.outside.y },
      { x: d.hallPt.x, y: d.outside.y },
      { x: 13.5 * TILE, y: 31.4 * TILE },
      { x: 13.5 * TILE, y: 33.7 * TILE },
      { x: 7.2 * TILE, y: 34.55 * TILE },
      { x: 6.5 * TILE, y: 35.45 * TILE },
      { x: 6.5 * TILE, y: 36.65 * TILE },
      { x: 12.7 * TILE, y: 36.72 * TILE }
    ]);
    toast(`${s.name} vardiyasını bitirdi, servise yöneldi.`);
    playEffect(pickSound(soundBank.door), 0.09);
  }
  function clampNeed(v){ return Math.max(0, Math.min(100, v)); }
  function updateNeeds(s, dt){
    // Yeni kadroda personel oda dışına (kahve/yemek/uyku) GÖNDERİLMEZ: oda kadroları bozulmasın.
    // İhtiyaç barları yalnızca tick'teki 30 oyun dakikalık düşüşle azalmaya devam eder (UI'da görünür).
  }
  // Görünür karakterler (aktif personel, hastalar, shuttleCommuter'lar) birbirinin üstüne binmesin.
  // Koltukta sabit oturan (seat'i olan ve yürümeyen) kişiler, sabit (pinned/cashier), görünmeyen (pooled/boarded/poolExit) hariç.
  // İtme sonrası konum navigasyonda duvara giriyorsa o itme uygulanmaz (x/y ayrı ayrı denenir).
  function separatePeople(){
    const minD = 20;
    const seated = s => s.seat && !s.path.length && !s.pending && !s.returning && !s.shuttleCommuter;
    const people = staff.filter(s => !s.pooled && !s.boarded && !s.poolExit && !s.pinned && !s.cashier && s.doing !== 'mola' && !seated(s));
    const tryMove = (s, nx, ny) => {
      if (navFree(nx, ny)) { s.x = nx; s.y = ny; return; }
      if (navFree(nx, s.y)) { s.x = nx; return; }
      if (navFree(s.x, ny)) s.y = ny;
    };
    for (let i = 0; i < people.length; i++) {
      const a = people[i];
      for (let j = i + 1; j < people.length; j++) {
        const b = people[j];
        // İki yürüyen (yolu olan) karakter karşılıklı itilmez: dar koridorde/geçişte kilitlenme olmasın.
        // Bekleyen/sabit duran karakterler ise yürüyenlere de yer açar (minD ~20px).
        if (a.path.length && b.path.length) continue;
        let dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
        if (d >= minD) continue;
        if (d === 0) { dx = Math.random() - 0.5; dy = Math.random() - 0.5; d = Math.hypot(dx, dy) || 1; }
        const push = (minD - d) / 2, ux = dx / d, uy = dy / d;
        if (!a.pinned) tryMove(a, a.x - ux * push, a.y - uy * push);
        if (!b.pinned) tryMove(b, b.x + ux * push, b.y + uy * push);
      }
    }
  }
  function stepPerson(s, dt) {
    s.animT += dt / 1000;
    if (!s.path.length) { s.moving = false; return; }
    const target = s.path[0], dx = target.x - s.x, dy = target.y - s.y, d = Math.hypot(dx, dy);
    // pending/returning yürüyüşlerinde taban hız 0.9; walkMul daha yüksekse (rotasyon doktorları ~1.2) o kullanılır.
    const wm = (s.duty && (s.pending || s.returning)) ? Math.max(0.9, s.walkMul || 0) : (s.walkMul || 1);
    const step = dt * 0.05 * wm;
    s.moving = true;
    if (Math.abs(dx) > Math.abs(dy)) s.dir = dx > 0 ? 'right' : 'left'; else s.dir = dy > 0 ? 'down' : 'up';
    if (d <= step + 1) {
      s.x = target.x; s.y = target.y; s.path.shift();
      if (!s.path.length) onPathEnd(s);
    } else { s.x += dx / d * step; s.y += dy / d * step; }
  }
  function onPathEnd(s) {
    const now = performance.now();
    s.moving = false;
    // ---- SERVİS YOLCUSU (mevcut yedek personelden, ekstra karakter değil) servise bindi ----
    if (s.shuttleCommuter) {
      s.path = []; s.moving = false; s.pending = null; s.doing = null; s.returning = false; s.chatBusy = false;
      s.boarded = true; s.pooled = true; s.shuttleCommuter = false; s.state = 'Serviste';
      bus.riders = Math.min(BUS_CAP, bus.riders + 1);
      playEffect(pickSound(soundBank.ping), 0.05);
      return;
    }
    if (s.poolExit) { s.poolExit = false; s.pooled = true; s.path = []; s.doing = null; s.pending = null; s.returning = false; return; }
    if (s.leaving) {
      s.boarded = true; s.state = 'Serviste';
      toast(`${s.name} servise bindi.`);
      playEffect(pickSound(soundBank.ping), 0.07);
    } else if (s.returning) {
      s.returning = false; s.atRoom = s.room;
    } else if (s.pending) {
      arriveRoutine(s, now);
    } else if (!s.pooled) {
      s.atRoom = s.room;
      s.state = rooms[s.room] ? rooms[s.room].name : s.state;
      s.stayUntilMin = gameMinutes + STAY_MIN; // hedefe varış: en az STAY_MIN (10) oyun dakikası burada kalır + sohbet
      // Yeni gelen hasta odasina vardi: artik eski hasta taburcu olabilir
      if (s.patientIncoming != null) finalizePatientArrival(s);
    }
  }
  // ---- SERVİS (10 kişilik) + YEDEK PERSONELDEN YOLCU SEÇİMİ ----
  // Yeni personel/hasta kaydı eklenmez; mevcut staff listesindeki yedek (pooled) personel
  // (hasta olmayan, aktif 15 kadro dışındaki dok_*/hems_*/pers_*/guv_*/yon_* vb.) kullanılır.
  // Görev sırasında: shuttleCommuter=true, pooled=false -> haritada yürür, içeride personel sayılmaz (25'e dahil değil).
  // Servise binince: boarded=true, pooled=true, shuttleCommuter=false -> görünmez, içeride sayılmaz.
  const SHUTTLE_WALK_MUL = 1.45; // yürüme hızı 1.35-1.5 aralığı
  let shuttleCursor = 0;
  function shuttleEnRouteCount() { return staff.filter(s => s.shuttleCommuter && !s.pooled && !s.boarded).length; }
  // 25 kişilik çekirdek kadro: aktif personel (15, dutyRole'lü) + slotlardaki hastalar (10, patientSlot'lu).
  // Panelde/listede yalnız bu 25 görünür; servis yolcuları (yolda veya otobüste), gelen/giden yedek hastalar sayılmaz.
  // Böylece panel "Personel" sayısı her an 15 + 10 = 25 kalır (yolcular yolda/otobüste iken de).
  function corePeopleList() {
    return staff.filter(s =>
      (!!s.dutyRole && !s.pooled && !s.shuttleCommuter && !s.boarded) ||
      (/^hasta/.test(s.id) && s.patientSlot != null && !s.poolExit && !s.pooled)
    );
  }
  function corePeopleCount() { return corePeopleList().length; }
  // Ana giriş / yan kapı ağızlarındaki servis yolcusu yoğunluğu (kapı önünde 3-4'ten fazla kümelenme olmasın).
  function shuttleDoorCrowd() {
    let n = 0;
    for (const s of staff) {
      if (s.pooled || s.boarded || !s.shuttleCommuter) continue;
      if (s.y > 30.6 * TILE && s.y < 34.3 * TILE && Math.abs(s.x - 13.5 * TILE) < 70) { n++; continue; }
      if (s.y >= 33.9 * TILE && s.y <= 36.2 * TILE && (Math.abs(s.x - 6.5 * TILE) < 60 || Math.abs(s.x - 26.5 * TILE) < 60)) n++;
    }
    return n;
  }
  function pickShuttleStaff() {
    const pool = staff.filter(s => !/^hasta/.test(s.id) && !activeWorkerIds.has(s.id) && s.pooled === true && !s.boarded && !s.shuttleCommuter && !s.leaving && !s.poolExit);
    if (!pool.length) return null;
    const start = shuttleCursor % pool.length;
    shuttleCursor = (shuttleCursor + 1) % Math.max(1, pool.length);
    return pool[start];
  }
  // Yolcu başlangıcı: ana girişin hemen içindeki lobi/koridor (foyer'in kapalı iç çekirdeği DIŞINDA,
  // ana girişe doğrudan bağlı, navigasyonda serbest ve ulaşılabilir bölge). Duvardan/çekirdekten geçilmez.
  function shuttleSpawnPos() {
    for (let i = 0; i < 24; i++) {
      const p = [13.5 * TILE + rand(-26, 20), rand(26.6, 30.4) * TILE];
      if (!buildNavMask() || navFree(p[0], p[1])) return p;
    }
    return [13.5 * TILE, 29.5 * TILE];
  }
  function spawnShuttleCommuter() {
    if (bus.state !== 'waiting') return false;
    if (ENFORCE_MAX_PEOPLE && corePeopleCount() > MAX_PEOPLE) return false; // 25 kişilik çekirdek sınırı (15 personel + 10 hasta)
    if (bus.riders + shuttleEnRouteCount() >= BUS_CAP) return false;
    if (shuttleEnRouteCount() >= SHUTTLE_MAX_ENROUTE) return false;
    if (shuttleDoorCrowd() >= 3) return false; // kapı önünde 3-4'ten fazla toplanma yok
    const s = pickShuttleStaff(); if (!s) return false;
    // geçici yürüyüş durumu (yedek personel; çekirdek kadro/panel dışı)
    stopChat(s);
    s.shuttleCommuter = true; s.pooled = false; s.boarded = false; s.leaving = false; s.poolExit = false; s.pinned = false;
    s.path = []; s.moving = false; s.pending = null; s.doing = null; s.returning = false; s.seat = null; s.bubble = null;
    s.chatBusy = false; s.relieves = null; s.needAction = null; s.sleepUntilMin = 0; s.social = false;
    s.duty = null; s.dutyRoom = null; s.dutyRole = null; s.patientSlot = null; s.patientIncoming = null;
    s.room = 'foyer'; s.atRoom = 'foyer'; s.destRoom = 'foyer';
    s.walkMul = SHUTTLE_WALK_MUL; s.dir = 'down'; s.stayUntilMin = 0;
    s.state = 'Servise yürüyor';
    [s.x, s.y] = shuttleSpawnPos();
    // sırayla SOL / SAĞ yandaki bariyerli açılır kapıdan çıkış
    bus.gateToggle = !bus.gateToggle;
    const left = bus.gateToggle;
    const wps = [
      { x: 13.5 * TILE, y: 31.4 * TILE },  // bina ana giriş kapısı (iç)
      { x: 13.5 * TILE, y: 33.3 * TILE }   // ana giriş dışı
    ];
    if (left) {
      wps.push(
        { x: 6.5 * TILE, y: 34.15 * TILE },  // sol kapı önü (duvar hattı üstü)
        { x: 6.5 * TILE, y: 35.5 * TILE },   // kapıdan dışarı
        { x: 7.5 * TILE, y: 36.55 * TILE },  // ön yol
        { x: 11.2 * TILE, y: 36.62 * TILE },
        { x: 12.35 * TILE, y: 36.5 * TILE }  // servis kapısı
      );
    } else {
      wps.push(
        { x: 26.5 * TILE, y: 34.15 * TILE }, // sağ kapı önü
        { x: 26.5 * TILE, y: 35.5 * TILE },  // kapıdan dışarı
        { x: 25.2 * TILE, y: 36.55 * TILE }, // ön yol
        { x: 15.6 * TILE, y: 36.62 * TILE },
        { x: 13.5 * TILE, y: 36.5 * TILE }   // servis kapısı
      );
    }
    routeNow(s, wps);
    return true;
  }
  function releaseShuttleRiders() {
    staff.forEach(s => {
      if (!s.boarded) return;
      s.boarded = false; s.pooled = true; s.shuttleCommuter = false; s.leaving = false; s.path = []; s.moving = false;
      s.state = rooms[s.room] ? rooms[s.room].name : 'Personel';
    });
  }
  // Servis durum makinesi (gerçek zamanlı dt; hız butonundan bağımsız akıcı animasyon)
  function updateBus(dt, nowMs) {
    const now = nowMs == null ? performance.now() : nowMs;
    if (bus.state === 'waiting') {
      const enRoute = shuttleEnRouteCount();
      // Yolcular aralıklı ve az sayıda çıkar: aynı anda yolda en fazla SHUTTLE_MAX_ENROUTE (3), kapı ağzında < 3 kişi.
      if (bus.riders + enRoute < BUS_CAP && enRoute < SHUTTLE_MAX_ENROUTE && now >= (bus.nextCommuterAt || 0)) {
        if (spawnShuttleCommuter()) bus.nextCommuterAt = now + 1700 + Math.random() * 900; // ~1.7-2.6 sn arayla
        else bus.nextCommuterAt = now + 900;
      }
      if (bus.riders >= BUS_CAP) {
        bus.state = 'departing'; bus.phaseStart = now; bus.px = BUS_STOP_X;
        toast(`Servis ${bus.riders} çalışanla hareket etti.`);
        playEffect('kapi_zili', 0.07);
      }
    } else if (bus.state === 'departing') {
      const t = clamp((now - bus.phaseStart) / BUS_DRIVE_MS, 0, 1);
      bus.px = BUS_STOP_X + (BUS_OFF_RIGHT - BUS_STOP_X) * t;
      if (t >= 1) { bus.state = 'departed'; bus.phaseStart = now; toast('Servis kampüsten ayrıldı.'); }
    } else if (bus.state === 'departed') {
      if (now - bus.phaseStart >= 800) {
        releaseShuttleRiders(); // binenler havuza döner (bir kişi sonraki turda tekrar binebilir)
        bus.state = 'arriving'; bus.color = (bus.color + 1) % BUS_PALETTE.length; bus.px = BUS_OFF_LEFT;
        bus.riders = 0; bus.phaseStart = now;
        toast('Yeni servis durağa geliyor.');
      }
    } else if (bus.state === 'arriving') {
      const t = clamp((now - bus.phaseStart) / BUS_DRIVE_MS, 0, 1);
      bus.px = BUS_OFF_LEFT + (BUS_STOP_X - BUS_OFF_LEFT) * t;
      if (t >= 1) {
        bus.px = BUS_STOP_X; bus.state = 'waiting'; bus.riders = 0;
        bus.nextCommuterAt = now + 350; bus.phaseStart = now;
      }
    }
    bus.x = bus.px;
  }
  // ShuttleCommuter'lar: sadece yürüme (stepPerson) + bariyer kapılarının açılması. Diğer sistemlere karışmazlar.
  function updateCommuters(dt, nowMs) {
    const simDt = dt * speed;
    for (const s of staff) {
      if (!s.shuttleCommuter || s.pooled || s.boarded) continue;
      stepPerson(s, simDt);
    }
    const nearY = 33.9 * TILE, farY = 36.2 * TILE, R = 58;
    commuterGateNear.left = staff.some(s => s.shuttleCommuter && !s.pooled && !s.boarded && Math.abs(s.x - 6.5 * TILE) < R && s.y > nearY && s.y < farY);
    commuterGateNear.right = staff.some(s => s.shuttleCommuter && !s.pooled && !s.boarded && Math.abs(s.x - 26.5 * TILE) < R && s.y > nearY && s.y < farY);
  }
  function drawGate(tx, gy, open) {
    const gx = tx * TILE;
    box(gx, gy - 4, 9, 12, '#3d4652'); box(gx + 2, gy - 2, 5, 5, '#e8b84e');
    ctx.save(); ctx.translate(gx + 4, gy + 2); ctx.rotate(-open * Math.PI / 2);
    box(0, -2, 3 * TILE - 14, 4, '#e8b84e');
    for (let i = 0; i < 4; i++) box(10 + i * 20, -2, 10, 4, '#c8503e');
    ctx.restore();
  }
  function updateCar(dt) {
    const simDt = dt * speed;
    for (const g of Object.values(gates)) g.open = clamp(g.open + Math.sign(g.target - g.open) * simDt / 650, 0, 1);
    // Bariyer kapıları: araç kapıya yaklaşıyorsa VEYA servise yürüyen commuter kapıya ~58px yaklaştıysa açılır.
    const carGate = { right: false, left: false };
    const applyGateTargets = () => { for (const key of ['right', 'left']) gates[key].target = (carGate[key] || commuterGateNear[key] || (key === 'right' && stripGateNear)) ? 1 : 0; };
    if (!car.active) {
      car.next -= simDt;
      if (car.next <= 0) {
        car.active = true; car.wp = 0;
        car.x = carRoute[0].x * TILE; car.y = carRoute[0].y * TILE;
        car.color = ['#b9503f', '#5b7fa8', '#6fa06a', '#c9b06a'][Math.floor(Math.random() * 4)];
        car.vertical = false;
      }
      applyGateTargets();
      return;
    }
    if (car.waitUntil > performance.now()) { applyGateTargets(); return; }
    const here = carRoute[car.wp], target = carRoute[car.wp + 1];
    if (!target) { car.active = false; car.next = rand(14000, 32000); applyGateTargets(); return; }
    // arms open while the car is at or approaching a gate
    carGate.right = here.gate === 'right' || target.gate === 'right';
    carGate.left = here.gate === 'left' || target.gate === 'left';
    applyGateTargets();
    car.vertical = Math.abs(target.y - here.y) > Math.abs(target.x - here.x);
    const dx = target.x * TILE - car.x, dy = target.y * TILE - car.y, d = Math.hypot(dx, dy), step = simDt * 0.05;
    if (d <= step) {
      car.x = target.x * TILE; car.y = target.y * TILE; car.wp++;
      if (carRoute[car.wp].stop) { car.waitUntil = performance.now() + 4200; exchangePassengers(); }
    } else { car.x += dx / d * step; car.y += dy / d * step; }
  }
  function exchangePassengers() {
    // one passenger gets off and walks in, one patient walks out and boards
    walkers.push({ x: car.x, y: car.y + 12, tx: 13.5 * TILE, ty: 33.4 * TILE, color: '#7d95d4' });
    walkers.push({ x: 13.5 * TILE, y: 33.4 * TILE, tx: car.x, ty: car.y + 12, color: '#e49a6d' });
    playEffect('kapi_zili', 0.07);
  }
  function updateWalkers(dt) {
    const step = dt * speed * 0.045;
    for (const w of walkers) {
      const dx = w.tx - w.x, dy = w.ty - w.y, d = Math.hypot(dx, dy);
      if (d <= step) { w.done = true; continue; }
      w.x += dx / d * step; w.y += dy / d * step;
    }
    for (let i = walkers.length - 1; i >= 0; i--) if (walkers[i].done) walkers.splice(i, 1);
  }
  function drawWalker(w) {
    const im = img.char;
    if (im && im.ready) ctx.drawImage(im, 0, 0, 32, 32, Math.round(w.x - 16), Math.round(w.y - 30), 32, 32);
    else box(w.x - 5, w.y - 14, 10, 14, w.color);
  }
  function updateEntrance(dt) {
    const near = staff.some(s => ((s.leaving && !s.boarded) || s.poolExit || (s.shuttleCommuter && !s.boarded) || (!s.pooled && /^hasta/.test(s.id) && s.moving && s.y > 30.5 * TILE && s.y < 34.4 * TILE && Math.abs(s.x - 13.5 * TILE) < 60)) && !s.pooled && Math.hypot(s.x - 13.5 * TILE, s.y - 32.6 * TILE) < 60);
    entrance.open = clamp(entrance.open + (near ? 1 : -1) * dt * speed / 350, 0, 1);
  }
  // Karakterin kafa resmi (avatar): sprite sayfasının ilk karesinin üst-orta dilimi PNG dataURL olarak (önbellekli).
  const staffHeadCache = new Map();
  function staffHeadSrc(s) {
    const key = s.id + '|' + (s.image || '') + '|' + p16ForStaff(s);
    if (staffHeadCache.has(key)) return staffHeadCache.get(key);
    let src = null;
    try {
      let im = null, cw = 0, ch = 0, sx = 0, sy = 0, sw = 0, sh = 0;
      if (s.image) {
        let cim = customCharImgs.get(s.image);
        if (!cim) { cim = new Image(); cim.src = s.image; customCharImgs.set(s.image, cim); }
        if (cim.complete && cim.naturalWidth) {
          cw = cim.naturalWidth; ch = cim.naturalHeight;
          if (cw >= 128 && ch >= 128) { const cell = Math.floor(ch / 4); im = cim; sw = cell; sh = cell; sx = 0; sy = 0; }
          else { im = cim; sw = cw; sh = ch; sx = 0; sy = 0; }
        }
      }
      if (!im) { const p16 = img['p16:' + p16ForStaff(s)]; if (p16 && p16.ready) { im = p16; sw = p16.naturalWidth || 32; sh = p16.naturalHeight || 32; sx = 0; sy = 0; } }
      if (!im && img.char && img.char.ready) { im = img.char; sw = 32; sh = 32; sx = 0; sy = 0; }
      if (im && sw > 0 && sh > 0) {
        const cv = document.createElement('canvas'); cv.width = 96; cv.height = 96;
        const c2 = cv.getContext('2d'); c2.imageSmoothingEnabled = false;
        c2.drawImage(im, sx + sw * 0.20, sy + sh * 0.01, sw * 0.60, sh * 0.58, 0, 0, 96, 96);
        src = cv.toDataURL('image/png');
      }
    } catch (e) { src = null; }
    if (src) staffHeadCache.set(key, src);
    return src;
  }
  function updateUI() {
    const ic = istanbulClock();
    el('clock').textContent = clockText(); // oyun saati (gameMinutes, 24 saatlik HH:MM, hızla ilerler)
    const cday = el('clock-day'); if (cday) cday.textContent = ic.day;
    const dpill = el('date-pill'); if (dpill) dpill.textContent = ic.day + ' · ' + ic.date; // gerçek İstanbul günü + tarihi
    // Panel/liste: her an 25 çekirdek kişi (15 aktif personel + 10 slot hastası).
    // Servis yolcuları (yolda veya otobüste), gelen/giden yedek hastalar içeride sayılmaz, listede görünmez.
    const insideList = corePeopleList();
    const staffTotal = el('staff-total'); if (staffTotal) staffTotal.textContent = insideList.length;
    const aboard = bus.riders; // servisteki yolcu sayısı (yeni servis akışı: busRiders)
    const leaving = insideList.filter(s => s.leaving && !s.boarded).length;
    const working = Math.max(0, insideList.length - leaving);
    el('aboard-count').textContent = aboard; el('working-count').textContent = working; el('leaving-count').textContent = leaving;
    const onRoad = bus.state === 'departing' || bus.state === 'departed' || bus.state === 'arriving';
    const busRiders = shuttleEnRouteCount();
    el('shift-label').textContent = onRoad ? 'Servis yolda' : `Serviste ${aboard} / ${BUS_CAP} kişi`;
    el('shift-progress').style.width = `${clamp(onRoad ? 100 : (aboard / BUS_CAP) * 100, 0, 100)}%`;
    el('bus-status').textContent = onRoad ? 'Servis yolda' : (aboard > 0 || busRiders > 0) ? 'Çalışanlar biniyor' : 'Durakta bekliyor';
    el('bus-detail').textContent = 'Ana cadde önü · 10 kişilik';
    el('bus-dot').classList.toggle('moving', onRoad);
    const seats = el('seat-track'); seats.innerHTML = '';
    for (let i = 0; i < BUS_CAP; i++) { const seat = document.createElement('i'); if (i < aboard) seat.className = 'filled'; seats.append(seat); }
    insideList.forEach(s => { if (s.boarded) s.state = 'Serviste'; else if (s.leaving) s.state = 'Servise yürüyor'; else if (s.poolExit) s.state = 'Çıkışta'; else if (gameMinutes >= s.shift) s.state = 'Çıkışta'; else s.state = rooms[s.room].name; });
    const list = el('staff-list');
    list.innerHTML = insideList.map(s => {
      const head = staffHeadSrc(s);
      const av = head ? '<img src="' + head + '" alt="">' : s.initials;
      return '<div class="staff-row ' + (selected === s ? 'selected' : '') + '" data-id="' + s.id + '">'
        + '<span class="avatar" style="background:' + s.color + '20;color:' + s.color + '">' + av + '</span>'
        + '<span class="staff-copy"><b>' + s.name + '</b><small>' + s.role + (s.spouseName ? ' · Eşi: ' + s.spouseName : '') + '</small></span>'
        + '<span class="staff-state ' + (s.leaving ? 'leaving' : '') + ' ' + (s.boarded ? 'boarded' : '') + '">' + s.state + '</span></div>';
    }).join('');
    list.querySelectorAll('.staff-row').forEach(row => row.addEventListener('click', () => select(staff.find(s => s.id === row.dataset.id))));
    const cnt = el('inside-count'); if (cnt) cnt.textContent = insideList.length;
  }
  function select(s) { selected = s; if (s) s.bubble = null; updateUI(); playEffect(pickSound(soundBank.mouse), 0.07); if (s) { const g=s.gender==='f'?'Kadın':'Erkek'; const age=s.age?(', '+s.age+' yaş'):''; const msg=s.name+' | '+s.role+' | '+g+age+(s.spouseName?' | Eşi: '+s.spouseName:''); toast(msg); } }
  function normalizeRoomRefs(){
    for(const s of staff){
      if(s.atRoom && typeof s.atRoom!=='string'){ const k=Object.keys(rooms).find(x=>rooms[x]===s.atRoom); if(k) s.atRoom=k; }
      if(s.destRoom && typeof s.destRoom!=='string'){ const k=Object.keys(rooms).find(x=>rooms[x]===s.destRoom); if(k) s.destRoom=k; }
    }
  }
  function tick(now) {
    const dt = Math.min(50, now - last); last = now;
    if (!paused) {
      normalizeRoomRefs();
      acc += dt * speed;
      while (acc >= 1000) {
        acc -= 1000; gameMinutes += GAME_MIN_PER_SEC; // 1x: 1 gercek sn = +2 oyun dk; 2x: +4; 4x: +8
        while (gameMinutes - lastNeedDecayAt >= 180) {
          lastNeedDecayAt += 180; // HER 3 OYUN SAATİNDE (180 dk) bir Kahve/Tokluk/Enerji barları %50 düşer
          staff.forEach(s => {
            if (s.boarded || s.pooled || s.poolExit || s.shuttleCommuter) return;
            if (!s.needs) s.needs = { coffee:100, hunger:100, energy:100 };
            s.needs.coffee = clampNeed(s.needs.coffee - 50);
            s.needs.hunger = clampNeed(s.needs.hunger - 50);
            s.needs.energy = clampNeed(s.needs.energy - 50);
          });
        }
        if (gameMinutes >= nextStaffRotateMin) rotateStaffDuties();
      }
      // Ana personel + hasta döngüsü (servis yolcuları hariç; onlar updateCommuters ile yürür)
      staff.forEach(s => { if (s.pooled || s.shuttleCommuter) return; updateNeeds(s, dt * speed); stepPerson(s, dt * speed); });
      const nowMs = performance.now();
      staff.forEach(s => {
        if (s.leaving || s.boarded || s.pooled || s.poolExit || s.shuttleCommuter) return;
        if (s.doing && nowMs >= s.actUntil) finishRoutine(s, nowMs);
        else if (s.doing === 'phone' && nowMs >= (s.nextTalk || 0)) {
          s.nextTalk = nowMs + 4600;
          const id = ['p1', 'p2', 'p3', 'p4'][Math.floor(Math.random() * 4)];
          speakLine(s, { id, text: voiceLines.single?.[id] || '' }, nowMs, 3600);
        }
        else if (!s.doing && !s.path.length && nowMs >= (s.nextDecision || 0)) startRoutine(s, nowMs);
      });
      updatePatientJourney(nowMs); // hasta yolculuğu: danışma -> doktor -> kantin -> vezne -> çıkış
      updateCommuters(dt, nowMs); // servise yürüyen yedek personel + bariyer kapıları
      updateStripCars(dt, nowMs); // sağ otopark girişi şeridi: sırası gelen araç gider, yenisi park eder
      separatePeople();           // görünür karakterler üst üste binmesin (mola/sabit/hasta dahil)
      updateChats(nowMs);
      ensureAudioLoops(nowMs);
      updateCashier(nowMs);
      updateBus(dt, nowMs); updateCar(dt); updateWalkers(dt); updateEntrance(dt);
    } else { staff.forEach(s => { s.animT += dt / 1000; }); }
    updateUI(); render(); requestAnimationFrame(tick);
  }
  // ---------- sound ----------
  const audio = { on: true, started: false, unlocked: false, ambient: null, clock: null };
  // Mobil (iOS Safari / Chrome) icin kanal basina tek, yeniden kullanilan HTMLAudioElement.
  // Ilk kullanici hareketinde sessiz kisa bir wav ile unlock edilir; sonra sadece src/volume degisir.
  const SILENT_WAV = 'data:audio/wav;base64,UklGRnQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YVAAAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgA==';
  const audioUnlocked = new WeakSet();
  const mainAudioEl = new Audio();
  const bgAudioEl = new Audio();
  const ambientEl = new Audio();
  [mainAudioEl, bgAudioEl, ambientEl].forEach(a => { try { a.preload = 'auto'; } catch (e) {} });
  ambientEl.loop = true;
  audio.ambient = ambientEl;
  const soundBank = {
    typing: ['klavye_tiklama', 'keyboard_key_presses', 'single_key_type', 'mechanical_keyboard_tap', 'hard_laptop_keyboard_typing', 'laptop_keyboard_typing_sequence', 'slow_typing_on_a_keyboard', 'typing_on_a_laptop_keyboard', 'writing_on_a_laptop_keyboard', 'hard_single_key_press_in_a_laptop', 'single_key_press_in_a_laptop', 'laptop_backspace_typing_sequence'],
    paper: ['kagit_hisirtisi', 'paper_quick_movement', 'pages_of_paper_moving', 'crumpled_paper', 'paper_crinkle', 'paper_crumble', 'paper_crumpled_up', 'paper_debris_pour_in_office', 'papers_being_moved_or_wrinkling', 'paper_quick_slice', 'paper_scroll_in_an_office', 'pile_of_paper_trash', 'quick_paper_crumple_sound', 'stapling_paper', 'scissors_cutting_paper'],
    pen: ['short_pencil_writing', 'pen_clicking_twice', 'fast_signing_with_a_pen', 'pen_marker_line'],
    mouse: ['fare_tiklama', 'clear_mouse_clicks'],
    chat: ['sohbet_mesaji', 'chatting_with_a_laptop'],
    mail: ['e_posta_geldi'],
    ping: ['bildirim_ping'],
    door: ['kapi_zili'],
    lift: ['asansor_zili'],
    coffee: ['kahve_makinesi', 'flask_bubble_loop'],
    printer: ['yazici_calisiyor'],
    phone: ['telefon_zili', 'office_telephone_ring', 'phone_keyboard_bit'],
    chair: ['sandalye_gicirtisi'],
    error: ['hata_bipi'],
    chalk: ['chalk_line_sound'],
    alarm: ['yangin_alarmi']
  };
  function playEffect(name, volume = 0.1) { return playFile(`assets/office/audio/${name}.wav`, volume); }
  const allVoiceWavs = ["f_coffee.wav","f_hello.wav","f_l01.wav","f_l02.wav","f_l03.wav","f_l04.wav","f_l05.wav","f_l06.wav","f_l07.wav","f_l08.wav","f_l09.wav","f_l10.wav","f_l11.wav","f_l12.wav","f_l13.wav","f_l14.wav","f_l15.wav","f_l16.wav","f_l17.wav","f_l18.wav","f_l19.wav","f_l20.wav","f_l21.wav","f_l22.wav","f_l23.wav","f_l24.wav","f_l25.wav","f_l26.wav","f_l27.wav","f_l28.wav","f_p1.wav","f_p2.wav","f_p3.wav","f_p4.wav","m_coffee.wav","m_hello.wav","m_l01.wav","m_l02.wav","m_l03.wav","m_l04.wav","m_l05.wav","m_l06.wav","m_l07.wav","m_l08.wav","m_l09.wav","m_l10.wav","m_l11.wav","m_l12.wav","m_l13.wav","m_l14.wav","m_l15.wav","m_l16.wav","m_l17.wav","m_l18.wav","m_l19.wav","m_l20.wav","m_l21.wav","m_l22.wav","m_l23.wav","m_l24.wav","m_l25.wav","m_l26.wav","m_l27.wav","m_l28.wav","m_p1.wav","m_p2.wav","m_p3.wav","m_p4.wav"];
  const allOfficeAudio = ["asansor_zili.wav","bildirim_ping.wav","chalk_line_sound.wav","chatting_with_a_laptop.wav","clear_mouse_clicks.wav","crumpled_paper.wav","e_posta_geldi.wav","fare_tiklama.wav","fast_signing_with_a_pen.wav","flask_bubble_loop.wav","hard_laptop_keyboard_typing.wav","hard_single_key_press_in_a_laptop.wav","hata_bipi.wav","kagit_hisirtisi.wav","kahve_makinesi.wav","kapi_zili.wav","keyboard_key_presses.wav","klavye_tiklama.wav","laptop_backspace_typing_sequence.wav","laptop_keyboard_typing_sequence.wav","mechanical_keyboard_tap.wav","office_ambience.wav","office_telephone_ring.wav","pages_of_paper_moving.wav","papers_being_moved_or_wrinkling.wav","paper_crinkle.wav","paper_crumble.wav","paper_crumpled_up.wav","paper_debris_pour_in_office.wav","paper_quick_movement.wav","paper_quick_slice.wav","paper_scroll_in_an_office.wav","pc_boot_chime.wav","pen_clicking_twice.wav","pen_marker_line.wav","phone_keyboard_bit.wav","pile_of_paper_trash.wav","quick_paper_crumple_sound.wav","sandalye_gicirtisi.wav","scissors_cutting_paper.wav","short_pencil_writing.wav","single_key_press_in_a_laptop.wav","single_key_type.wav","slow_typing_on_a_keyboard.wav","sohbet_mesaji.wav","stapling_paper.wav","telefon_zili.wav","typing_on_a_laptop_keyboard.wav","writing_on_a_laptop_keyboard.wav","yangin_alarmi.wav","yazici_calisiyor.wav"];
  const allRecordedSounds = [];
  function collectRecordedSounds(){
    const bank = (typeof soundBank!=='undefined' && soundBank) ? soundBank : {};
    Object.values(bank).forEach(arr=>{ if(Array.isArray(arr)) arr.forEach(n=>{ if(n && !allRecordedSounds.includes(n)) allRecordedSounds.push(n); }); });
    ['kahve_makinesi','telefon_zili','kapama_sesi'].forEach(n=>{ if(!allRecordedSounds.includes(n)) allRecordedSounds.push(n); });
  }
  let nextRecordedAt = 0;
  let nextBgAudioAt = 0;
  function playRandomRecordedSound(now){
    if(!audio.on) return;
    if(now < nextRecordedAt) return;
    if(!allRecordedSounds.length) collectRecordedSounds();
    if(!allRecordedSounds.length) return;
    const name = allRecordedSounds[Math.floor(Math.random()*allRecordedSounds.length)];
    playEffect(name, 0.08);
    nextRecordedAt = now + 8000 + Math.random()*12000;
  }
  let nextVoiceWavAt = 0;
  function playBackgroundAudioMix(now){
    if(!audio.on || !audio.started) return;
    if(now < nextBgAudioAt) return;
    // Tek arka plan kanali (bgAudioLoop) kullanilir; ust uste yeni Audio acilmaz.
    nextBgAudioAt = now + 2500 + Math.random()*4500;
    if(!bgRunning) bgAudioLoop();
  }
  function playRandomVoiceWav(now){
    if(!audio.on || !audio.started) return;
    if(now < nextVoiceWavAt) return;
    if(!speechFree(now)) return;
    const name = allVoiceWavs[Math.floor(Math.random()*allVoiceWavs.length)];
    if(!name) return;
    playMainFile('hastane_anonslari/' + name, 0.78, true);
    nextVoiceWavAt = now + 10000 + Math.random()*15000;
  }
  // Efektler (playFile/playEffect) de ana kuyruga girer; varsayilan olarak oncelikli degildir.
  function playFile(path, volume) {
    return enqueueMain(path, volume, false);
  }
  // ---- Ana ses kanali (anonslar + diyaloglar + karakter konusmalari + efektler): tek sirada, ust uste binmez ----
  const ANONS_WAVS = ['01_ziyaret_saatleri.wav','02_takilma_male_2.wav','03_sigara_yasagi.wav','04_mavi_kod.wav','05_randevu_hatirlatma.wav','06_sessizlik_uyarisi.wav','07_kayip_esya.wav','08_kan_bagisi_cagrisi.wav','09_acil_cikis.wav','10_eczane_calisma.wav','11_megafon_danisma_cagri.wav','12_megafon_arac_cagri.wav','01_duyuru_female_1.wav'];
  const VOICE_WAVS = (() => { const out = []; for (const g of ['f', 'm']) { out.push(g + '_coffee.wav', g + '_hello.wav'); for (let i = 1; i <= 28; i++) out.push(g + '_l' + String(i).padStart(2, '0') + '.wav'); for (let i = 1; i <= 4; i++) out.push(g + '_p' + i + '.wav'); } return out; })();
  // Iki oncelik kuyrugu: priority = anons / diyalog / karakter konusmasi, effects = playFile / playEffect.
  // Ayni anda tek dosya mainAudioEl uzerinde calar; dosya bitince (ended/error/timeout) siradaki baslar.
  const mainQueue = { priority: [], effects: [] };
  let mainBusy = false, mainCurrent = null, mainRunning = false, bgRunning = false, bgCurrentCleanup = null;
  function sleepMs(ms) { return new Promise(r => setTimeout(r, ms)); }
  function pendingMainJobs() { return mainQueue.priority.length + mainQueue.effects.length; }
  // Dosya bazlı ek ses kısma çarpanı: klavye_tiklama.wav çok yüksek geldiği için İYİCE kısılır (hem arka plan hem efekt).
  const FILE_VOL_FACTOR = { 'klavye_tiklama.wav': 0.22 };
  function fileVolFactor(path) { const nm = String(path || '').split('/').pop(); return FILE_VOL_FACTOR[nm] || 1; }
  function enqueueMain(path, volume, priority, gapMs) {
    if (!audio.on || !path) return Promise.resolve(false);
    // Kuyruk uzunsa (bekleyen is > 6) yeni efektleri atla; anons/diyalog/konusma her zaman girer.
    if (!priority && pendingMainJobs() > 6) return Promise.resolve(false);
    return new Promise((resolve) => {
      const v = Number(volume), gap = Number(gapMs);
      const baseVol = isFinite(v) ? Math.max(0, Math.min(1, v)) : 0.6;
      const job = { path, volume: Math.max(0, Math.min(1, baseVol * fileVolFactor(path))), gap: isFinite(gap) && gap > 0 ? gap : 0, resolve };
      (priority ? mainQueue.priority : mainQueue.effects).push(job);
      pumpMainQueue();
    });
  }
  function playMainFile(path, volume = 0.6, priority = true, gapMs = 0) { return enqueueMain(path, volume, priority !== false, gapMs); }
  function playFileQueued(path, volume = 0.6) { return enqueueMain(path, volume, true); }
  function clearMainQueue() {
    const rest = mainQueue.priority.splice(0).concat(mainQueue.effects.splice(0));
    for (const j of rest) { try { j.resolve(false); } catch (e) {} }
  }
  function stopMainPlayback() {
    clearMainQueue();
    if (mainCurrent && mainCurrent.cleanup) mainCurrent.cleanup();
    try { mainAudioEl.pause(); } catch (e) {}
  }
  function safePlay(el) {
    try { const p = el.play(); return (p && typeof p.then === 'function') ? p : Promise.resolve(); }
    catch (e) { return Promise.reject(e); }
  }
  function pumpMainQueue() {
    if (mainBusy) return;
    if (!audio.on) { clearMainQueue(); return; }
    const job = mainQueue.priority.shift() || mainQueue.effects.shift();
    if (!job) return;
    mainBusy = true;
    playMainJob(job);
  }
  function playMainJob(job) {
    const el = mainAudioEl;
    let done = false, tries = 0, retryTimer = null, metaTimer = null, limitTimer = null;
    const onEnded = () => fin();
    const onError = () => fin();
    const onMeta = () => {
      clearTimeout(metaTimer);
      let d = 0; try { d = el.duration; } catch (e) {}
      clearTimeout(limitTimer);
      // Dosyalar kesilmez: dogal bitis (ended) esastir; guvenlik zaman asimi = sure + 2 sn.
      limitTimer = setTimeout(() => fin(), (isFinite(d) && d > 0 ? d * 1000 + 2000 : 20000));
    };
    const fin = () => {
      if (done) return; done = true;
      clearTimeout(retryTimer); clearTimeout(metaTimer); clearTimeout(limitTimer);
      el.removeEventListener('ended', onEnded); el.removeEventListener('error', onError); el.removeEventListener('loadedmetadata', onMeta);
      try { el.pause(); } catch (e) {}
      if (mainCurrent && mainCurrent.cleanup === fin) mainCurrent = null;
      mainBusy = false;
      try { job.resolve(true); } catch (e) {}
      Promise.resolve().then(pumpMainQueue);
    };
    mainCurrent = { path: job.path, volume: job.volume, cleanup: fin };
    el.addEventListener('ended', onEnded);
    el.addEventListener('error', onError);
    el.addEventListener('loadedmetadata', onMeta);
    metaTimer = setTimeout(() => fin(), 20000); // metadata hic gelmezse emniyet (dosyalar kesilmesin)
    try { el.pause(); } catch (e) {}
    el.src = job.path;
    el.loop = false;
    el.volume = job.volume;
    el.muted = false;
    const attempt = () => {
      if (done) return;
      if (!audio.on) { fin(); return; }
      safePlay(el).catch((err) => {
        if (done) return;
        const name = (err && err.name) || '';
        // NotAllowedError: kisa araliklarla 1-2 kez yeniden dene; yine olmazsa siradakine gec.
        if ((name === 'NotAllowedError' || name === 'AbortError') && tries < 2) { tries++; retryTimer = setTimeout(attempt, 320); }
        else fin();
      });
    };
    if (job.gap > 0) retryTimer = setTimeout(() => { retryTimer = null; if (!done) attempt(); }, job.gap); // dosyalar arasi 250-400 ms nefes
    else attempt();
  }
  // Shuffle-bag (karıştırılmış torba): torbadaki her dosya bir kez çalmadan tekrar etmez;
  // torba bitince yeniden karıştırılır ve tur geçişinde aynı dosya art arda gelmez.
  function makeShuffleBag(list) {
    const bag = { src: (list || []).slice(), pool: [], last: null };
    bag.next = () => {
      if (!bag.src.length) return null;
      if (!bag.pool.length) {
        bag.pool = bag.src.slice();
        for (let i = bag.pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = bag.pool[i]; bag.pool[i] = bag.pool[j]; bag.pool[j] = t; }
        if (bag.pool.length > 1 && bag.last != null && bag.pool[bag.pool.length - 1] === bag.last) {
          const t = bag.pool[0]; bag.pool[0] = bag.pool[bag.pool.length - 1]; bag.pool[bag.pool.length - 1] = t;
        }
      }
      const item = bag.pool.pop(); bag.last = item; return item;
    };
    return bag;
  }
  // ---- ANA SIRA (mainAudioLoop): tek kanal mainAudioEl; anons / diyalog / f_ m_ sesleri / sohbet / efektler sirayla ----
  // Seçim payları: ~%29 anons (13'lük shuffle-bag), ~%58 diyalog senaryosu (78'lik shuffle-bag), ~%13 f_/m_ (68'lik shuffle-bag).
  // Dosyalar kesilmez; bir dosya bitmeden (ended) sonraki başlamaz; üst üste binme yoktur.
  async function mainAudioLoop() {
    if (mainRunning) return; mainRunning = true;
    const anonsBag = makeShuffleBag(ANONS_WAVS);
    const voiceBag = makeShuffleBag(VOICE_WAVS);
    let scenarioBag = null;
    const nextScenario = () => {
      const list = scenarioFilesList();
      if (!list.length) return null;
      if (!scenarioBag || scenarioBag.src.length !== list.length) scenarioBag = makeShuffleBag(list); // tüm senaryolar bir turda bir kez
      return scenarioBag.next();
    };
    while (audio.started) {
      if (!audio.on) { await sleepMs(400); continue; }
      // NOT: Burada konuşma balonu / sohbet beklenmez; tüm sesler aynı tek ana sıradan (mainQueue) FIFO geçer.
      // Ana sıra anons/diyalog/ses dosyalarını arka arkaya oynatır; sohbet/efektler aradaki 250-400 ms boşluklarda
      // veya dosya aralarında sıraya girerek çalar. Böylece üst üste binme olmaz, dosya atlanmaz, sessizlik uzamaz.
      const r = Math.random();
      try {
        if (r < 0.29) {
          // ~%29 anons: hastane_anonslari 13 dosyanın tamamı shuffle-bag ile sırayla (her biri tam çalar)
          const name = anonsBag.next();
          if (name) { await playMainFile('hastane_anonslari/' + name, 0.82, true); if (audio.on) await sleepMs(500 + Math.random() * 700); }
        } else if (r < 0.87) {
          // ~%58 diyalog senaryosu: seçilen senaryonun TÜM wav dosyaları listedeki sırayla, aralarda 250-400 ms
          const files = nextScenario();
          if (files && files.length) {
            // Senaryonun TÜM dosyaları sırayla, aralarda 250-400 ms ile tek seferde kuyruğa girer:
            // dosyalar arka arkaya çalar; sohbet/efekt ancak senaryo bitince araya girer (dosya atlanmaz, kesilmez).
            while (audio.started && !audio.on) await sleepMs(300);
            const jobs = [];
            if (audio.on) for (let i = 0; i < files.length; i++) {
              const gap = i === 0 ? 0 : (250 + Math.random() * 150);
              jobs.push(playMainFile(files[i], 0.9, true, gap)); // diyaloglar net duyulsun (biraz yükseltildi); tek dosya başarısız olsa da kalanlar atlanmaz
            }
            if (jobs.length) await Promise.all(jobs);
            // Bir diyalog klasörü bitti: sonraki diyalog HEMEN başlamasın, 10 saniye bekle (arka arkaya anlamsız olmasın)
            if (audio.on && audio.started) await sleepMs(10000);
          } else {
            // manifest henüz yüklenmediyse kısa seslerden devam et
            const name = voiceBag.next();
            if (name) { await playMainFile('hastane_anonslari/' + name, 0.78, true); if (audio.on) await sleepMs(500 + Math.random() * 700); }
          }
        } else {
          // ~%13 hastane_anonslari/f_*.wav, m_*.wav (68 dosya) shuffle-bag ile sırayla
          const name = voiceBag.next();
          if (name) { await playMainFile('hastane_anonslari/' + name, 0.78, true); if (audio.on) await sleepMs(500 + Math.random() * 800); }
        }
      } catch (e) {}
    }
    mainRunning = false;
  }
  // ---- ARKA PLAN KANALI (bgAudioLoop): tek kanal bgAudioEl; 52 ofis wav'ı shuffle-bag ile, kısık sesle, tam olarak çalar ----
  function playBgTrack(name) {
    return new Promise((resolve) => {
      const el = bgAudioEl; let done = false, limitTimer = null, metaTimer = null, limitSet = false;
      const clear = () => { clearTimeout(limitTimer); clearTimeout(metaTimer); };
      const onMeta = () => {
        if (done || limitSet) return;
        let d = 0; try { d = el.duration; } catch (e) {}
        if (!(isFinite(d) && d > 0)) return; // süre henüz yoksa bekle (ended yine de bitirir)
        limitSet = true; clearTimeout(metaTimer);
        // Dosya doğal bitişiyle (ended) biter; güvenlik zaman aşımı = süre + 2 sn (kesme yok)
        limitTimer = setTimeout(fin, d * 1000 + 2000);
      };
      const fin = () => {
        if (done) return; done = true; clear();
        el.removeEventListener('ended', fin); el.removeEventListener('error', fin); el.removeEventListener('loadedmetadata', onMeta);
        try { el.pause(); } catch (e) {}
        if (bgCurrentCleanup === fin) bgCurrentCleanup = null;
        resolve();
      };
      bgCurrentCleanup = fin;
      el.addEventListener('ended', fin);
      el.addEventListener('error', fin);
      el.addEventListener('loadedmetadata', onMeta);
      const base = (0.006 + Math.random() * 0.006) * fileVolFactor(name); // 0.006 - 0.012 çok çok kısık arka plan (klavye_tiklama x0.22)
      try { el.pause(); } catch (e) {}
      el.src = 'assets/office/audio/' + name;
      el.loop = false; el.volume = base; el.muted = false;
      const attempt = (n) => {
        if (done) return;
        if (!audio.on) { fin(); return; }
        safePlay(el).catch((err) => {
          if (done) return;
          const nm = (err && err.name) || '';
          if ((nm === 'NotAllowedError' || nm === 'AbortError') && n < 2) setTimeout(() => attempt(n + 1), 320);
          else fin();
        });
      };
      attempt(0);
      // metadata hiç gelmezse uzun dosyalar için emniyet zaman aşımı (240 sn); ended yine de bitirir
      metaTimer = setTimeout(() => { if (!done) { if (!limitSet) { limitSet = true; limitTimer = setTimeout(fin, 240000); } } }, 3000);
    });
  }
  async function bgAudioLoop() {
    if (bgRunning) return; bgRunning = true;
    const bag = makeShuffleBag(allOfficeAudio); // 52 dosyanın TAMAMI; tüm dosyalar bitmeden tekrar yok
    while (audio.started) {
      if (!audio.on) { await sleepMs(350); continue; }
      const name = bag.next();
      if (!name) { await sleepMs(400); continue; }
      await playBgTrack(name);
      await sleepMs(60 + Math.random() * 120);
    }
    bgRunning = false;
  }
  function ensureAudioLoops() {
    if (!audio.started || !audio.on) return;
    ensureAmbientPlaying();
    if (!bgRunning) bgAudioLoop();
    if (!mainRunning) mainAudioLoop();
  }
  const pickSound = list => list[Math.floor(Math.random() * list.length)];
  // Ortam dongusu: yalnizca office_ambience (duvar saati sesi kaldirildi), cok kisik sesle surekli calar.
  function ensureAmbientPlaying() {
    if (!audio.started || !audio.on) return;
    const tracks = [[ambientEl, 'assets/office/audio/office_ambience.wav', 0.006]]; // ortam sesi çok kısık; duvar saati sesi tamamen kaldırıldı
    for (const [el, src, vol] of tracks) {
      try {
        if (el.dataset.kngSrc !== src) { el.dataset.kngSrc = src; el.src = src; el.loop = true; }
        el.muted = false; el.volume = vol;
        if (el.paused) {
          const now = performance.now();
          if (el._kngRetryAt && now < el._kngRetryAt) continue;
          safePlay(el).catch(() => { el._kngRetryAt = performance.now() + 1200; });
        }
      } catch (e) {}
    }
  }
  // Bir elemani ilk kullanici hareketi icinde sessiz kisa wav ile senkron unlock eder.
  // Muted kullanilmaz (Chrome muted autoplay'i jest olmadan da izin verebilir); dosya zaten sessizdir.
  function unlockElement(el) {
    if (!el) return Promise.resolve(false);
    if (audioUnlocked.has(el)) return Promise.resolve(true);
    return new Promise((resolve) => {
      let settled = false;
      const finish = (ok) => {
        if (settled) return; settled = true;
        try { el.pause(); } catch (e) {}
        if (ok) { audioUnlocked.add(el); el._kngRetryAt = 0; }
        resolve(ok);
      };
      try {
        el.muted = false; el.volume = 1; el.loop = false;
        el.src = SILENT_WAV;
        safePlay(el).then(() => finish(true)).catch(() => finish(false));
        setTimeout(() => finish(false), 900);
      } catch (e) { finish(false); }
    });
  }
  function allAudioElements() { return [ambientEl, bgAudioEl, mainAudioEl]; }
  let audioStarting = false, audioStartPromise = null;
  function startAudio() {
    if (audio.started) {
      if (audio.on) {
        // Ilk unlock'ta basarisiz olan (nadir) bos elemanlari sonraki jestte tekrar dene
        for (const el of allAudioElements()) {
          if (audioUnlocked.has(el) || !el.paused) continue;
          if (el === mainAudioEl && mainBusy) continue;
          if (el === bgAudioEl && bgCurrentCleanup) continue;
          unlockElement(el).then((ok) => {
            if (!ok || !audio.on) return;
            if (el === ambientEl) delete el.dataset.kngSrc;
            ensureAudioLoops();
          });
        }
        ensureAudioLoops();
        if (mainCurrent && mainAudioEl.paused) safePlay(mainAudioEl).catch(() => {});
        if (bgRunning && bgCurrentCleanup && bgAudioEl.paused) safePlay(bgAudioEl).catch(() => {});
      }
      return Promise.resolve(true);
    }
    if (audioStarting) return audioStartPromise || Promise.resolve(false);
    audioStarting = true;
    audioStartPromise = Promise.all(allAudioElements().map(unlockElement)).then((results) => {
      audioStarting = false; audioStartPromise = null;
      if (!results.some(Boolean)) return false; // autoplay engelli: sonraki kullanici hareketini bekle
      if (!audio.started) {
        audio.started = true; audio.unlocked = true;
        if (audio.on) ensureAudioLoops();
      }
      return true;
    }).catch(() => { audioStarting = false; audioStartPromise = null; return false; });
    return audioStartPromise;
  }
  // Ilk ve sonraki hareketlerde unlock + startAudio (ses kapaliyken de unlock edilir)
  const audioGestureOpts = { passive: true };
  function onAudioGesture() { try { startAudio(); } catch (e) {} }
  for (const evName of ['pointerdown', 'touchstart', 'click', 'keydown']) document.addEventListener(evName, onAudioGesture, audioGestureOpts);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && audio.started && audio.on) {
      ensureAudioLoops();
      if (mainCurrent && mainAudioEl.paused) safePlay(mainAudioEl).catch(() => {});
    }
  });
  // autoplay aciksa otomatik baslat; engellenirse ilk kullanici hareketinde unlock edilir
  try { startAudio(); } catch (e) {}
  setTimeout(() => { try { startAudio(); } catch (e) {} }, 1000);
  let nextActionSound = 0;
  // sounds that follow what the staff are doing
  function actionSounds(now) {
    if (now < nextActionSound) return;
    nextActionSound = now + rand(1600, 3800);
    const working = staff.filter(s => !s.leaving && !s.boarded);
    if (!working.length) return;
    const s = working[Math.floor(Math.random() * working.length)];
    const r = Math.random();
    if (s.doing === 'coffee') { if (r < 0.5) playEffect('kahve_makinesi', 0.05); else playEffect(pickSound(soundBank.typing), 0.04); }
    else if (s.doing === 'break') { if (r < 0.5) playEffect(pickSound(soundBank.chat), 0.05); else if (r < 0.8) playEffect(pickSound(soundBank.typing), 0.035); else playEffect(pickSound(soundBank.chair), 0.04); }
    else if (r < 0.48) playEffect(pickSound(soundBank.typing), 0.05);
    else if (r < 0.63) playEffect(pickSound(soundBank.paper), 0.05);
    else if (r < 0.72) playEffect(pickSound(soundBank.pen), 0.05);
    else if (r < 0.79) playEffect(pickSound(soundBank.mouse), 0.055);
    else if (r < 0.85) playEffect(pickSound(soundBank.chair), 0.05);
    else if (r < 0.9) playEffect(pickSound(soundBank.printer), 0.045);
    else if (r < 0.93) playEffect(pickSound(soundBank.phone), 0.04);
    else if (r < 0.955) playEffect(pickSound(soundBank.lift), 0.04);
    else if (r < 0.97) playEffect(pickSound(soundBank.mail), 0.04);
    else if (r < 0.985) playEffect(pickSound(soundBank.chalk), 0.035);
    else if (r < 0.995) playEffect(pickSound(soundBank.error), 0.03);
    else playEffect(pickSound(soundBank.alarm), 0.025);
  }
  // ---------- edit mode (oyun içi) ----------
  let editMode = false, edTool = 'move', edAsset = null, edDragItem = null, edDragOff = null;
  function ensureLayout(){
    if (!window.HOSPITAL_LAYOUT) window.HOSPITAL_LAYOUT = { version:1, items:[], map:null };
    if (!Array.isArray(window.HOSPITAL_LAYOUT.items)) window.HOSPITAL_LAYOUT.items = [];
    return window.HOSPITAL_LAYOUT;
  }
  function loadLayoutFromStorage(){
    try {
      const raw = localStorage.getItem('hospital_layout_v1');
      if (raw) { const p = JSON.parse(raw); if (p && typeof p==='object') window.HOSPITAL_LAYOUT = p; }
    } catch {}
  }
  // (editör localStorage kayıtları yoksayılır)
  function layoutItems(){ return ensureLayout().items; }
  function saveLayout(){
    try { localStorage.setItem('hospital_layout_v1', JSON.stringify(ensureLayout())); const st=el('ed-status'); if(st) st.textContent='Kaydedildi (localStorage).'; toast('Düzen kaydedildi.'); }
    catch(e){ const st=el('ed-status'); if(st) st.textContent='Kaydetme hatas?.'; }
  }
  function itemBounds(it){
    if (it.type==='sprite') {
      const im = img['sprite:'+it.name];
      const w = (im && im.naturalWidth) || 32, h = (im && im.naturalHeight) || 32;
      return {x:it.x||0, y:it.y||0, w, h};
    }
    if (it.type==='custom') {
      const im2 = (typeof customImgs!=='undefined' && customImgs.get(it.src)) || null;
      const w=(im2&&im2.naturalWidth)||32, h=(im2&&im2.naturalHeight)||32;
      return {x:it.x||0,y:it.y||0,w,h};
    }
    if (it.type==='prop') {
      const A=META.atlases[it.atlas], f=A&&A.frames&&A.frames[it.name];
      if(!f) return {x:(it.tx||0)*TILE,y:(it.ty||0)*TILE,w:32,h:32};
      const ax=f.anchor?f.anchor.x:0, ay=f.anchor?f.anchor.y:0;
      return {x:(it.tx||0)*TILE-ax, y:(it.ty||0)*TILE-ay, w:f.w, h:f.h};
    }
    if (it.type==='seq') return {x:it.x||0,y:it.y||0,w:32,h:32};
    return {x:(it.x||0),y:(it.y||0),w:32,h:32};
  }
  function pickLayoutItem(wx,wy){
    const items = layoutItems();
    for(let i=items.length-1;i>=0;i--){
      const b=itemBounds(items[i]);
      if(wx>=b.x && wx<=b.x+b.w && wy>=b.y && wy<=b.y+b.h) return items[i];
    }
    return null;
  }
  function setEdTool(t){
    edTool=t; edAsset=null;
    document.querySelectorAll('[data-edtool]').forEach(b=>b.classList.toggle('active', b.dataset.edtool===t));
    const st=el('ed-status'); if(st) st.textContent = 'Araç: '+t + (t==='move'?' (sürükle)': t==='wall'?' (kenara tıkla)': t==='door'?' (kapı yerleştir/sürükle)': t==='window'?' (pencere yerleştir/sürükle)': ' (silmeye tıkla)');
  }
  function addAssetButton(container, label, asset){
    const b=document.createElement('button');
    b.className='speed-btn'; b.style.fontSize='10px'; b.style.padding='4px 6px'; b.textContent=label;
    b.title=label;
    b.addEventListener('click', ()=>{ edAsset=asset; edTool='place'; document.querySelectorAll('[data-edtool]').forEach(x=>x.classList.remove('active')); container.querySelectorAll('button').forEach(x=>x.style.outline=''); b.style.outline='2px solid #7fdac5'; const st=el('ed-status'); if(st) st.textContent='Yerleştir: '+label; });
    container.appendChild(b);
  }
  function buildEditPalette(){
    const c=el('ed-assets'); if(!c) return; c.innerHTML='';
    const basics = [
      ['Kap?','sprite','door_wood'], ['Pencere','sprite','window'], ['Duvar üst','sprite','wall_cap_top'], ['Duvar alt','sprite','wall_lower'],
      ['Duvar sol','sprite','wall_cap_left'], ['Duvar sağ','sprite','wall_cap_right'], ['Masa','sprite','desk'], ['Sandalye ?','sprite','chair_office_down'],
      ['Sandalye ?','sprite','chair_office_up'], ['PC Monitör','sprite','desk_monitor'], ['Laptop','sprite','laptop_open'], ['Koltuk','sprite','sofa'],
      ['Dolap','sprite','filing_cabinet'], ['Kitaplık','sprite','bookshelf'], ['Yazıcı','sprite','printer'], ['çöp','sprite','trash_bin'],
      ['Su','sprite','water_dispenser'], ['Bitki','sprite','plant_big'], ['Küçük bitki','sprite','plant_small'], ['Saat','sprite','clock'],
      ['Tahta','sprite','whiteboard'], ['Sehpa','sprite','coffee_table'], ['Kupa','sprite','mug']
    ];
    basics.forEach(([label,type,name])=> addAssetButton(c,label,{type,name}));
    const extra = (typeof extraNames!=='undefined'?extraNames:[]);
    extra.forEach(name=> addAssetButton(c, name.replace(/^a_/,'').replace(/_/g,' '), {type:'sprite', name}));
    // props from META atlases
    try {
      for(const [atlas, A] of Object.entries(META.atlases||{})){
        Object.keys(A.frames||{}).slice(0,120).forEach(fname=> addAssetButton(c, fname.replace(/_/g,' '), {type:'prop', atlas, name:fname}));
      }
    } catch {}
    // p16 chars as custom? skip
  }
  function toggleEditMode(){
    editMode=!editMode;
    const p=el('edit-panel'); if(p) p.style.display = editMode ? 'block':'none';
    const b=el('edit-mode'); if(b) b.classList.toggle('active', editMode);
    if(editMode){ ensureLayout(); buildEditPalette(); setEdTool('move'); toast('Düzenleme modu açık.'); }
    else { edDragItem=null; saveLayout(); toast('Düzenleme modu kapand?.'); }
  }
  function ensureLayoutMap(){
    const L=ensureLayout();
    if(!L.map){
      const f=new Array(COLS*ROWS).fill(0); const w=new Array(COLS*ROWS).fill(0); const d=new Array(COLS*ROWS).fill(0);
      for(let y=0;y<ROWS;y++) for(let x=0;x<COLS;x++){ const i=y*COLS+x; if(x>=3&&x<=28&&y>=1&&y<=32) f[i]=1; else f[i]=4; }
      for(const r of Object.values(rooms)){ for(let yy=Math.floor(r.y); yy<r.y+r.h; yy++) for(let xx=Math.floor(r.x); xx<r.x+r.w; xx++){ if(xx>=0&&yy>=0&&xx<COLS&&yy<ROWS) f[yy*COLS+xx]=(r.floor==='wood'?2:1); } }
      L.map={cols:COLS,rows:ROWS,f,w,d,rooms:Object.entries(rooms).map(([id,r])=>({id,...r}))};
    }
    return L.map;
  }
  function toggleMapEdge(wx,wy,kind){
    const lm=ensureLayoutMap();
    const tx=Math.floor(wx/TILE), ty=Math.floor(wy/TILE);
    if(tx<0||ty<0||tx>=COLS||ty>=ROWS) return;
    const i=ty*COLS+tx; const lx=wx-tx*TILE, ry=wy-ty*TILE;
    const dists=[{bit:1,dist:ry},{bit:4,dist:TILE-ry},{bit:8,dist:lx},{bit:2,dist:TILE-lx}].sort((a,b)=>a.dist-b.dist)[0];
    const bit=dists.bit;
    if(kind==='wall'){ lm.w[i]=lm.w[i]^bit; lm.d[i]=lm.d[i]&~bit; }
    if(kind==='door'){ lm.d[i]=lm.d[i]^bit; lm.w[i]=lm.w[i]&~bit; }
    if(kind==='eraseEdge'){ lm.w[i]=lm.w[i]&~bit; lm.d[i]=lm.d[i]&~bit; }
    window.HOSPITAL_LAYOUT = ensureLayout(); window.HOSPITAL_LAYOUT.map = lm;
  }
  // expose for console/debug
  window.__editSave = saveLayout;

  // ---------- input ----------
  function worldToScreen(wx, wy){
    return [view.ox + view.scale * wx, view.oy + view.scale * wy];
  }
  function pickAt(clientX, clientY){
    const r = canvas.getBoundingClientRect();
    const devX = (clientX - r.left) / r.width * canvas.width, devY = (clientY - r.top) / r.height * canvas.height;
    let best = 1e9, hit = null;
    staff.forEach(s => { if (s.boarded) return; const [sx,sy]=worldToScreen(s.x, s.y-14); const d = Math.hypot(sx - devX, sy - devY); if (d < best) { best = d; hit = s; } });
    return {hit,best, devX, devY};
  }
  canvas.addEventListener('click', e => {
    startAudio();
    if (editMode) return; // handled in pointerup
    const {hit,best}=pickAt(e.clientX,e.clientY);
    if (hit && best < 40) { select(hit); }
    else { selected = null; updateUI(); }
  });
  function applyZoomAt(mx, my, f) {
    const s0 = view.scale;
    const wx = (mx - view.ox) / s0, wy = (my - view.oy) / s0;
    cam.zoom = clamp(cam.zoom * f, 1, 4);
    const s1 = fit.scale * cam.zoom;
    const [b1x, b1y] = baseOffsets(s1);
    cam.px = mx - b1x - wx * s1;
    cam.py = my - b1y - wy * s1;
    clampCam();
  }
  canvas.addEventListener('wheel', e => {
    e.preventDefault();
    const r = canvas.getBoundingClientRect();
    const mx = (e.clientX - r.left) / r.width * canvas.width, my = (e.clientY - r.top) / r.height * canvas.height;
    applyZoomAt(mx, my, e.deltaY < 0 ? 1.15 : 1 / 1.15);
  }, { passive: false });
  let drag = null;
  // Coklu dokunma (pinch-zoom) destegi: fare tekerlegi gibi oyunu zoomlar, sayfayi degil
  const activePointers = new Map();
  let pinch = null, pinchUsed = false;
  function pinchInfo() {
    const pts = [...activePointers.values()];
    if (pts.length < 2) return null;
    const a = pts[0], b = pts[1];
    const dist = Math.hypot(a.x - b.x, a.y - b.y) || 1;
    return { dist, cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 };
  }
  function startPinch() {
    const info = pinchInfo(); if (!info) return;
    const r = canvas.getBoundingClientRect();
    const mx = (info.cx - r.left) / r.width * canvas.width, my = (info.cy - r.top) / r.height * canvas.height;
    pinch = { dist: info.dist, zoom: cam.zoom, wx: (mx - view.ox) / view.scale, wy: (my - view.oy) / view.scale };
    drag = null; pinchUsed = true;
  }
  canvas.addEventListener('pointerdown', e => {
    startAudio();
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (activePointers.size === 2) { startPinch(); try { canvas.setPointerCapture(e.pointerId); } catch {} return; }
    if (activePointers.size > 2 || pinch) return;
    const rect = canvas.getBoundingClientRect();
    const devX = (e.clientX - rect.left) / rect.width * canvas.width;
    const devY = (e.clientY - rect.top) / rect.height * canvas.height;
    const [wx,wy] = screenToWorld(devX, devY);
    if (editMode) {
      if (edTool === 'wall') { toggleMapEdge(wx,wy,'wall'); return; }
      if (edTool === 'door') {
        if (edAsset && edAsset.name) { ensureLayout().items.push({type:'sprite', name:edAsset.name, x:Math.round(wx), y:Math.round(wy)}); saveLayout(); }
        else { ensureLayout().items.push({type:'sprite', name:'door_wood', x:Math.round(wx-8), y:Math.round(wy-16)}); saveLayout(); }
        return;
      }
      if (edTool === 'window') {
        ensureLayout().items.push({type:'sprite', name:(edAsset&&edAsset.name)||'window', x:Math.round(wx-16), y:Math.round(wy-16)}); saveLayout();
        return;
      }
      if (edTool === 'erase') {
        const it = pickLayoutItem(wx,wy);
        if (it) { const arr=layoutItems(); const i=arr.indexOf(it); if(i>=0) arr.splice(i,1); saveLayout(); }
        else { toggleMapEdge(wx,wy,'eraseEdge'); }
        return;
      }
      if (edTool === 'place' && edAsset) {
        const it = { ...edAsset };
        if (it.type==='prop') { it.tx = wx/TILE; it.ty = wy/TILE; }
        else { it.x = Math.round(wx); it.y = Math.round(wy); }
        ensureLayout().items.push(it); saveLayout();
        return;
      }
      const it = pickLayoutItem(wx,wy);
      if (it) {
        const b=itemBounds(it);
        edDragItem = it; edDragOff = {dx:wx-b.x, dy:wy-b.y, mode:(it.type==='prop'?'prop':'xy')};
        try { canvas.setPointerCapture(e.pointerId); } catch {}
        return;
      }
      // bo? alanda edit modunda pan
    }
    drag = { x: e.clientX, y: e.clientY, px: cam.px, py: cam.py, moved:false };
    try { canvas.setPointerCapture(e.pointerId); } catch {}
  });
  canvas.addEventListener('pointermove', e => {
    if (activePointers.has(e.pointerId)) activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && activePointers.size >= 2) {
      const info = pinchInfo(); if (!info) return;
      const r = canvas.getBoundingClientRect();
      const mx = (info.cx - r.left) / r.width * canvas.width, my = (info.cy - r.top) / r.height * canvas.height;
      cam.zoom = clamp(pinch.zoom * (info.dist / pinch.dist), 1, 4);
      const s1 = fit.scale * cam.zoom; const [b1x, b1y] = baseOffsets(s1);
      cam.px = mx - b1x - pinch.wx * s1; cam.py = my - b1y - pinch.wy * s1;
      clampCam();
      return;
    }
    if (edDragItem) {
      const rect = canvas.getBoundingClientRect();
      const devX = (e.clientX - rect.left) / rect.width * canvas.width;
      const devY = (e.clientY - rect.top) / rect.height * canvas.height;
      const [wx,wy] = screenToWorld(devX, devY);
      if (edDragItem.type==='prop') {
        const A=META.atlases[edDragItem.atlas], f=A&&A.frames&&A.frames[edDragItem.name];
        const ax=f&&f.anchor?f.anchor.x:0, ay=f&&f.anchor?f.anchor.y:0;
        edDragItem.tx = (wx - edDragOff.dx + ax) / TILE; edDragItem.ty = (wy - edDragOff.dy + ay) / TILE;
      } else { edDragItem.x = Math.round(wx - edDragOff.dx); edDragItem.y = Math.round(wy - edDragOff.dy); }
      return;
    }
    if (!drag) return;
    const r = canvas.getBoundingClientRect(), k = canvas.width / r.width;
    const dx = (e.clientX - drag.x) * k, dy = (e.clientY - drag.y) * k;
    if (Math.abs(dx)+Math.abs(dy) > 2) drag.moved = true;
    cam.px = drag.px + dx; cam.py = drag.py + dy;
    clampCam();
  });
  function endPointer(e) {
    activePointers.delete(e.pointerId);
    if (activePointers.size < 2) pinch = null;
    if (edDragItem) { edDragItem = null; edDragOff = null; saveLayout(); return; }
    if (drag && activePointers.size === 0 && !pinchUsed) {
      const moved = Math.hypot(e.clientX - drag.x, e.clientY - drag.y);
      if (moved < 6 && !editMode) {
        const {hit,best}=pickAt(e.clientX,e.clientY);
        if(best<40 && hit) select(hit); else { selected=null; updateUI(); }
      }
    }
    if (activePointers.size === 0) { drag = null; pinchUsed = false; }
  }
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);
  el('pause').addEventListener('click', () => { paused = !paused; el('pause').textContent = paused ? '▶' : 'Ⅱ'; el('pause').title = paused ? 'Devam et' : 'Duraklat'; });
  const em = el('edit-mode'); if(em) em.addEventListener('click', toggleEditMode);
  document.querySelectorAll('[data-edtool]').forEach(b=> b.addEventListener('click', ()=>{ edAsset=null; buildEditPalette(); setEdTool(b.dataset.edtool); }));
  const es = el('ed-save'); if(es) es.addEventListener('click', saveLayout);
  document.querySelectorAll('.speed-btn[data-speed]').forEach(b => b.addEventListener('click', () => { speed = Number(b.dataset.speed); document.querySelectorAll('.speed-btn[data-speed]').forEach(x => x.classList.toggle('active', x === b)); }));
  const zoom = (f) => { cam.zoom = clamp(cam.zoom * f, 1, 4); clampCam(); };
  el('zoom-in').addEventListener('click', () => zoom(1.25));
  el('zoom-out').addEventListener('click', () => zoom(0.8));
  el('zoom-reset').addEventListener('click', () => { cam = { zoom: 1, px: 0, py: 0 }; clampCam(); });
  function updateSoundButton() {
    const b = el('sound'); if (!b) return;
    b.textContent = audio.on ? 'Ses' : 'Sessiz';
    b.title = audio.on ? 'Sesi kapat' : 'Sesi aç';
    b.setAttribute('aria-label', audio.on ? 'Ses açık, sesi kapat' : 'Ses kapalı, sesi aç');
    b.setAttribute('aria-pressed', audio.on ? 'true' : 'false');
    b.classList.toggle('off', !audio.on);
  }
  updateSoundButton();
  el('sound').addEventListener('click', () => {
    audio.on = !audio.on;
    updateSoundButton();
    if (!audio.on) {
      // çalan her şeyi duraklat, ana kuyruğu boşalt
      stopMainPlayback();
      if (bgCurrentCleanup) bgCurrentCleanup();
      for (const a of [ambientEl, bgAudioEl, mainAudioEl]) { try { a.pause(); } catch (e) {} }
    } else {
      // aynı tıklama jesti içinde unlock/start; açıldıysa döngüleri sürdür ve kısa ping çal
      startAudio().then((ok) => {
        if (!ok || !audio.on) return;
        ensureAudioLoops();
        playEffect(pickSound(soundBank.ping), 0.1);
      });
    }
  });
  el('call-bus').addEventListener('click', () => {
    if (bus.state !== 'waiting') { toast('Servis yolda; dönünce yeni yolcular binecek.'); return; }
    const capLeft = BUS_CAP - bus.riders - shuttleEnRouteCount();
    if (capLeft <= 0) { toast('Servis doldu, hareket etmek üzere.'); return; }
    if (spawnShuttleCommuter()) { toast('Servise ek yolcu yönlendirildi.'); playEffect(pickSound(soundBank.ping), 0.06); }
    else toast('Servise yönelecek yedek personel kalmadı.');
  });
  el('sort-staff').addEventListener('click', () => { staff.sort((a, b) => Number(a.leaving) - Number(b.leaving) || a.name.localeCompare(b.name, 'tr')); updateUI(); toast('Personel listesi ada göre sıralandı.'); });
  window.addEventListener('resize', setup);
  setup();
  if (CUSTOM) { try { buildDoors(); } catch (err) { console.warn('Kapılar kurulamadı:', err); } }
  window.__kng = { staff, rooms, gates, car, walkers, bus, cam, fit, layout: { custom: CUSTOM, source: LAYOUT_SRC, data: LAYOUT }, nav: { free: (x, y) => navFree(x, y), ready: () => !!buildNavMask(), NAV, findPath: (sx, sy, tx, ty) => navFindPath(sx, sy, tx, ty), route: (sx, sy, wps) => routeWaypoints(sx, sy, wps) }, clockText: () => clockText(), gameMinutes: () => gameMinutes, dbgLove: () => ({ gameMinutes, merveLoveAt, merveCoffeeAt, lovePhase: loveEnc && loveEnc.phase, cashierPhase: cashierService && cashierService.phase, cashierIdx: cashierService && cashierService.idx, merve: (()=>{ const m=staff.find(x=>x.id==='merve'); return m ? { atRoom:m.atRoom, dutyRole:m.dutyRole, cashierBusy:!!m.cashierBusy, pending:m.pending, doing:m.doing, path:m.path.length, nextIn:Math.round((m.nextDecision||0)-performance.now()) } : null; })() }), mainAudioEl, bgAudioEl, scenarioFilesList, audioDbg: () => ({ bg: bgAudioEl && bgAudioEl.src, main: mainAudioEl && mainAudioEl.src, bgRunning, mainRunning, mainChainBusy: !!(mainCurrent || mainBusy), mainBusy, mainCurrent: mainCurrent && mainCurrent.path, pendingMain: pendingMainJobs(), mainPaused: mainAudioEl.paused, bgPaused: bgAudioEl.paused, ambientPaused: ambientEl.paused, clockPaused: null, started: audio.started, unlocked: audio.unlocked, on: audio.on, scenarios: scenarioFilesList().length }) };
  updateUI();
  if (CUSTOM) setTimeout(() => { try { toast(LAYOUT_SRC === 'preview' ? 'Editör önizlemesi uygulandı (tarayıcı kaydı).' : 'layout.js düzeni uygulandı.'); } catch (e) {} }, 900);
  requestAnimationFrame(tick);
})();


