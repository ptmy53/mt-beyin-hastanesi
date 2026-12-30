<div align="center">

  <img src="assets/merkur-logo.png" alt="Merkür Beyin Hastanesi" width="420">

  # Merkür Beyin Hastanesi

  **Tek katlı bir hastaneyi, vardiya ekibini, personel servisini ve canlı diyalogları canlandıran tarayıcı tabanlı simülasyon.**  
  **A browser-based simulation of a single-floor hospital, its shift staff, shuttle bus and live dialogues.**

  <img src="https://img.shields.io/github/stars/ptmy53/mt-beyin-hastanesi?style=flat&label=stars&labelColor=555555&color=dfb317&logo=github&logoColor=white" alt="stars">
  <img src="https://img.shields.io/github/v/release/ptmy53/mt-beyin-hastanesi?style=flat&label=latest&labelColor=555555&color=007ec6" alt="latest release">
  <img src="https://img.shields.io/github/forks/ptmy53/mt-beyin-hastanesi?style=flat&label=forks&labelColor=555555&color=007ec6&logo=github&logoColor=white" alt="forks">
  <img src="https://img.shields.io/badge/licence-MIT-007ec6?style=flat&labelColor=555555" alt="licence MIT">
  <img src="https://img.shields.io/badge/platform-Web%20%C2%B7%20HTML5%20Canvas%20%C2%B7%20Node.js-2eb851?style=flat&labelColor=555555" alt="platform Web · HTML5 Canvas · Node.js">

  <img src="https://img.shields.io/badge/made%20by-ptmy53-ff69b4?style=flat&labelColor=555555" alt="made by ptmy53">
  <a href="https://github.com/ptmy53"><img src="https://img.shields.io/github/followers/ptmy53?label=Follow%20@ptmy53&style=social" alt="Follow @ptmy53 on GitHub"></a>

</div>

---

## 🇹🇷 Türkçe

### Proje nedir?

**Merkür Beyin Hastanesi**, vardiya değişimine hazırlanan tek katlı bir hastaneyi izleyen tarayıcı tabanlı bir simülasyon / oyundur. Hastane haritası HTML5 Canvas üzerinde çizilir; 25 kişilik vardiya ekibi odalarda ve koridorlarda dolaşır, akşam vardiyası ilerledikçe çalışanlar ana girişten çıkıp personel servisi durağına yürür ve servis aracıyla evlerine gider. Hastane anonsları, karakter diyalogları, ofis ortam sesleri ve isteğe bağlı Gemini destekli canlı diyaloglar simülasyona eşlik eder.

Proje bağımlılık gerektirmeyen saf HTML, CSS, JavaScript ve canvas oyun motoru kullanır; harita ve görsel varlıklar Tiled (`.tmj` / `.tsj`) dosyalarından üretilmiştir.

### Özellikler

- **Canlı hastane haritası:** Tek katlı hastane, odalar, koridorlar, giriş ve servis durağı; yakınlaştırma, sıfırlama, duraklatma ve 1x / 2x / 4x hız kontrolü.
- **Vardiya ekibi:** 25 kişilik çekirdek kadro; personel listesi, görevde / servise gidiyor sayaçları, sıralama ve haritada seçilebilir karakterler.
- **Personel servisi:** 10 kişilik servis aracı durağa gelir, çalışanlar binip iner; "Servisi çağır" ile araç yönlendirilir, farklı servis araçları görünür.
- **Sesli dünya:** Hastane anonsları, f_/m_ sesleri, 78 diyalog senaryosu ve ofis ortam sesleri karıştırılmış (shuffle-bag) sırayla çalar; sesler üst üste binmez.
- **Canlı Diyalog (Gemini):** İsteğe bağlı Gemini API anahtarıyla karakterler karşılıklı konuşur; mikrofon kullanılmaz.
- **Gelişmiş ses yönetimi:** Tek kanallı ana sıra (anons → diyalog → konuşma balonları), kısık arka plan döngüleri, efekt kuyruğu.
- **Seviye düzenleyici:** `editor.html` ile harita araçları, bölgeler ve yerleşim tarayıcıda düzenlenip oyunda denenebilir.
- **Tiled entegrasyonu:** Harita, tileset ve varlıklar `tiled/` klasöründeki dosyalardan üretilir.

### Çalıştırma

**Gereksinim:** [Node.js](https://nodejs.org) (yerel sunucu betiği için). Modern bir tarayıcı (Chrome / Edge / Firefox).

1. Depoyu indirin veya klonlayın.
2. Windows'ta `OYUNU-AC.cmd` dosyasına çift tıklayın. Bu betik basit bir yerel HTTP sunucusu başlatır ve `http://localhost:8765/index.html` adresini açar.
3. Alternatif olarak proje klasöründe `python -m http.server 8765` veya benzeri bir statik sunucu kullanıp `http://localhost:8765/index.html` adresine gidin.

> Oyun dosya:// üzerinden de açılabilir; ancak ses dosyaları ve bazı tarayıcı özellikleri için yerel HTTP sunucusu önerilir.

### Kontroller

| Öğe | İşlev |
|---|---|
| `-` / `+` / `⟲` | Haritayı uzaklaştır / yakınlaştır / sıfırla |
| `Ses` | Sesi aç / kapat |
| Duraklat düğmesi | Duraklat / devam et |
| `1x` · `2x` · `4x` | Simülasyon hızı |
| Haritada personel | Personelin durumunu gör |
| `Servisi çağır` | Servis aracını durağa çağır |
| `Canlı Diyalog` | Gemini destekli karşılıklı konuşmayı başlat |

### Seviye düzenleyici

`DUZENLEYICIYI-AC.cmd` dosyasına çift tıklayın; `http://localhost:8765/editor.html` açılır. Düzenleyicide yaptığınız değişiklikleri "Oyunda Dene / Uygula" ile tarayıcıya kaydedip deneyebilirsiniz.

### Proje yapısı

```text
index.html                  # Oyun ekranı (canvas, personel paneli, servis kartı)
app.js                      # Simülasyon motoru, ses sistemi, karakter ve servis mantığı
layout.js, style.css        # Yerleşim ve stiller
editor.html, editor.js, editor.css  # Seviye düzenleyici
gemini-live.js              # İsteğe bağlı Gemini canlı diyalog
assets/                     # Logo, sprite'lar, ofis, pixel16, sesler
hastane_anonslari/          # Hastane anonsları ve f_/m_ ses dosyaları
hastane_diyaloglari/        # 78 diyalog senaryosu ve manifest
tiled/                      # Tiled harita ve tileset dosyaları
tools/                      # Varlık üretim betikleri (Python / JS)
SES-CALMA-PLANI.md          # Ses sistemi tasarım ve doğrulama notları
backup/                     # Eski app.js yedekleri
```

### Teknolojiler

- Saf JavaScript (çerçeve yok), HTML5 Canvas, CSS
- Tiled harita / tileset varlıkları
- Node.js (yalnızca yerel sunucu başlatmak için)
- İsteğe bağlı Gemini API (canlı diyalog)

### Sürüm notları

Sürüm değişiklikleri **[Releases](https://github.com/ptmy53/mt-beyin-hastanesi/releases)** sayfasında yayınlanır.

### Lisans

MIT — ayrıntılar için [LICENSE](./LICENSE) dosyasına bakın.

---

## 🇬🇧 English

### What is this project?

**Merkür Beyin Hastanesi** (Merkur Brain Hospital) is a browser-based simulation/game that watches a single-floor hospital preparing for a shift change. The hospital map is drawn on HTML5 Canvas; a 25-person shift team walks through rooms and corridors, and as the evening shift progresses, staff leave through the main entrance, walk to the shuttle stop and ride the staff shuttle home. Hospital announcements, character dialogues, office ambience and optional Gemini-powered live dialogues accompany the simulation.

The project uses a dependency-free pure HTML, CSS, JavaScript and canvas game engine; maps and visual assets are generated from Tiled (`.tmj` / `.tsj`) files.

### Features

- **Live hospital map:** Single-floor hospital, rooms, corridors, entrance and shuttle stop; zoom, reset, pause and 1x / 2x / 4x speed controls.
- **Shift team:** 25 core staff; staff list, on-duty / leaving counters, sorting and selectable characters on the map.
- **Staff shuttle:** A 10-seat shuttle arrives at the stop while staff board and exit; "Servisi çağır" dispatches the vehicle, with different shuttle buses appearing.
- **Living soundscape:** Hospital announcements, f_/m_ voice clips, 78 dialogue scenarios and office ambience play in shuffled bags; sounds never overlap.
- **Live Dialogue (Gemini):** Optional Gemini API key lets characters talk to each other; no microphone is used.
- **Advanced audio management:** Single-channel main queue (announcements → dialogues → speech bubbles), quiet background loops, effect queue.
- **Level editor:** Edit map props, zones and placement in the browser with `editor.html` and try them in the game.
- **Tiled integration:** Map, tilesets and assets are produced from the files in `tiled/`.

### Running

**Requirement:** [Node.js](https://nodejs.org) (for the local server script). A modern browser (Chrome / Edge / Firefox).

1. Download or clone the repository.
2. On Windows, double-click `OYUNU-AC.cmd`. This script starts a simple local HTTP server and opens `http://localhost:8765/index.html`.
3. Alternatively, serve the project folder with `python -m http.server 8765` or any static server and open `http://localhost:8765/index.html`.

> The game can also open via file://; however, a local HTTP server is recommended for audio files and some browser features.

### Controls

| Item | Function |
|---|---|
| `-` / `+` / `⟲` | Zoom out / zoom in / reset the map |
| `Ses` | Sound on / off |
| Pause button | Pause / resume |
| `1x` · `2x` · `4x` | Simulation speed |
| Staff on the map | View a staff member's status |
| `Servisi çağır` | Call the shuttle to the stop |
| `Canlı Diyalog` | Start the Gemini-powered conversation |

### Level editor

Double-click `DUZENLEYICIYI-AC.cmd`; `http://localhost:8765/editor.html` opens. You can save changes from the editor into the browser and test them in the game with "Oyunda Dene / Uygula".

### Project structure

```text
index.html                  # Game screen (canvas, staff panel, shuttle card)
app.js                      # Simulation engine, audio system, character and shuttle logic
layout.js, style.css        # Layout and styles
editor.html, editor.js, editor.css  # Level editor
gemini-live.js              # Optional Gemini live dialogue
assets/                     # Logo, sprites, office, pixel16, sounds
hastane_anonslari/          # Hospital announcements and f_/m_ voice clips
hastane_diyaloglari/        # 78 dialogue scenarios and manifest
tiled/                      # Tiled map and tileset files
tools/                      # Asset generation scripts (Python / JS)
SES-CALMA-PLANI.md          # Audio system design and verification notes
backup/                     # Old app.js backups
```

### Technologies

- Pure JavaScript (no framework), HTML5 Canvas, CSS
- Tiled map / tileset assets
- Node.js (only to launch the local server)
- Optional Gemini API (live dialogue)

### Release notes

Version changes are published on the **[Releases](https://github.com/ptmy53/mt-beyin-hastanesi/releases)** page.

### License

MIT — see [LICENSE](./LICENSE) for details.
