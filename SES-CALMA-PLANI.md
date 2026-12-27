# SES ÇALMA PLANI — MT Beyin Hastanesi Simülasyonu

> **Diyalog arası bekleme:** Bir diyalog klasörünün tüm dosyaları çalıp bitince, sonraki diyalog hemen başlamaz; ana sıra **10 saniye** bekler, sonra sıradaki diyalog/öğe çalar.

> **Güncelleme (son):** Duvar saati sesi (`duvar_saati.wav`) hem oyundan hem klasörden TAMAMEN silindi (dosya yok; artık çalınmıyor). Arka plan sesleri iyice kısıldı: ofis arka plan torbası ses seviyesi **0.006–0.012**, ortam döngüsü (`office_ambience.wav`) **0.006**. `klavye_tiklama.wav` aşırı yüksek geldiği için dosya bazlı **×0.22** çarpanıyla ayrıca kısıldı (hem arka planda hem efektte). Diyaloglar yükseltildi: senaryo diyalogları **0.90**, anonslar **0.82**, f_/m_ sesleri **0.78**, konuşma balonu sesleri **0.90**. Ofis arka planı torbası **51** dosyadır.

Bu dosya `HastaneSim/app.js` içindeki ses sistemiyle **birebir uyumlu** olacak şekilde, klasörlerdeki gerçek dosyalar ve `hastane_diyaloglari/manifest_files.json` okunarak üretilmiştir.

## 1. Doğrulanan sayılar

| Klasör / kaynak | Dosya sayısı | Toplam süre | Kodda karşılığı |
|---|---:|---:|---|
| `assets/office/audio` (ofis arka plan + efektler) | 51 wav (duvar_saati.wav kaldırıldı) | — | `allOfficeAudio` (51 dosya), `soundBank` |
| `hastane_anonslari` — anonslar | 13 wav | 1 dk 41.3 sn | `ANONS_WAVS` (13) |
| `hastane_anonslari` — f_/m_ sesleri | 68 wav | 2 dk 21.7 sn | `VOICE_WAVS` / `allVoiceWavs` (68 / 68) |
| `hastane_diyaloglari` — diyalog senaryoları | 78 senaryo / 435 wav | 27 dk 39.3 sn | `scenarioFilesList()`, `manifest_files.json` + `dialogue_manifest.js` |

> Not: `hastane_diyaloglari` klasöründeki 78 senaryo klasörünün tamamı `manifest_files.json` içindedir (78 senaryo / 435 tekil wav; diskte eksik/fazla yok). `dialogue_manifest.js` 76 senaryonun metnini içerir; `47_ozel_merve` ve `48_sert_diyalog_cift` için metin yoktur, yalnız wav dosyaları vardır ve ikisi de çalma listesindedir. `assets/office/audio` içinde wav olmayan dosyalar (varsa) listeye alınmaz.

## 1b. Shuffle-bag tur kuralı (kesin garanti — dört ayrı torba)

Kodda **dört ayrı shuffle-bag** vardır (`makeShuffleBag`): anons **13**, diyalog senaryosu **78**, f_/m_ sesi **68**, ofis arka planı **51**. Her torba kendi listesinin tamamıyla doldurulup karıştırılır; torbadaki her öğe bir kez çıkmadan yeniden dolmaz. Tur bitince torba yeniden doldurulur ve tur geçişinde son çalan öğe ilk sıraya gelmeyecek şekilde takas edilir (art arda aynı öğe gelmez).

- **13 anons:** Bir anons tekrar çalmadan önce **13 anonsun TAMAMI** bir kez çalmış olur (13'lük torba; aynı ses torbada tekrar etmez).
- **78 diyalog senaryosu:** Bir senaryo tekrar çalmadan önce **78 senaryonun TAMAMI** birer kez oynanmış olur (78'lik torba; 47 ve 48 de torbadadır). Seçilen senaryonun **435 wav'ın tamamı** kendi senaryosu içinde listedeki sırayla, atlanmadan çalar (senaryo başına dosyalar `files` sırasıyla, aralarda 250-400 ms).
- **68 f_/m sesi:** Aynı ses tekrar etmeden önce **68 dosyanın TAMAMI** bir kez çalar (68'lik torba).
- **51 ofis arka plan sesi:** Her zaman karışık; **51 dosyanın TAMAMI** bir turda bir kez, tam ve kesilmeden, çok çok kısık sesle (**0.006–0.012**; `klavye_tiklama.wav` ×0.22 → ~0.0013–0.0026), arka arkaya/kesintisiz çalar (51'lik torba).
- **Karışım oranı korunur:** Ana sıra döngüsü her turda `r = Math.random()` ile kategori seçer: ~%29 anons, ~%58 diyalog senaryosu, ~%13 f_/m_ sesi; seçilen kategori **kendi torbasından sıradaki öğeyi** alır. Shuffle-bag kuralı bu seçim oranlarını değiştirmez.

## 2. Ses mimarisi

```
ANA SIRA (tek kanal)                         ARKA PLAN (tek kanal)
mainAudioEl  <-- mainQueue (FIFO)            bgAudioEl  <-- bgAudioLoop (shuffle-bag)
  ├─ priority: anons / diyalog / f_-m_ ses / konuşma balonları (speakLine)
  └─ effects : playEffect / playFile (kuyruk > 6 ise atlanır)

ORTAM DÖNGÜLERİ (kısık, sürekli)
ambientEl (office_ambience.wav, loop, 0.006)
```

- **Tek ana sıra:** Tüm anonslar, diyalog senaryoları, f_/m_ sesleri, konuşma balonları (`speakLine` → `playFileQueued`) ve efektler (`playEffect`/`playFile` → `enqueueMain`, önceliksiz) **tek bir `mainAudioEl`** üzerinden sırayla çalar. Aynı anda iki ses asla üst üste binmez.
- **Tek arka plan kanalı:** `bgAudioLoop` yalnızca `bgAudioEl` kullanır; her seferinde yeni `Audio` nesnesi açılmaz.
- **Ortam döngüsü:** Yalnızca `ambientEl` (`office_ambience.wav`) sabit ve çok kısık sesle (0.006) döngüde çalar (`ensureAmbientPlaying`). Duvar saati sesi (`duvar_saati.wav`) oyundan ve klasörden tamamen silindi (dosya yok; `clockEl` yok).
- **Mobil unlock:** `unlockElement` ilk kullanıcı hareketinde (`pointerdown`, `touchstart`, `click`, `keydown`) her kanalı sessiz kısa `SILENT_WAV` ile açar (`audioUnlocked`), ardından gerçek kaynak/volume atanır. `audio.started` true olunca `ensureAudioLoops()` üç kanalı da başlatır.
- **Ses düğmesi:** `Ses` / `Sessiz`. Kapatınca `stopMainPlayback()` (ana kuyruk boşaltılır, çalan durdurulur) + bg/ambient/clock duraklatılır; açınca `startAudio()` → `ensureAudioLoops()` ve kısa `bildirim_ping` efekti (`soundBank.ping`, 0.1).

## 3. Kanallar, ses seviyeleri ve çalma kuralları

| Kanal / içerik | Kaynak | Ses seviyesi | Seçim kuralı | Seçim payı |
|---|---|---|---|---|
| Anonslar (13) | `hastane_anonslari/` `ANONS_WAVS` | 0.82 | **13'lük shuffle-bag**: bir anons tekrar çalmadan önce 13 anonsun tamamı bir kez çalar; tur bitince yeniden karışır, tur geçişinde aynı dosya art arda gelmez. Her dosya `ended` olana kadar tam çalar. | ~%29 (`r < 0.29`) |
| Diyalog senaryoları (78 senaryo / 435 wav) | `hastane_diyaloglari/` `scenarioFilesList()` | 0.90 (her dosya) | **78'lik shuffle-bag** senaryo listesi: bir senaryo tekrar çalmadan önce 78 senaryonun tamamı birer kez oynanır (47 ve 48 dahil). Seçilen senaryonun **tüm wav dosyaları listedeki sırayla** tek seferde kuyruğa girer; aralarda **250-400 ms** (`job.gap`). Dosyalar bir senaryo içinde arka arkaya çalar (atlanmaz, kesilmez). **Bir diyalog klasörü (senaryo) bittiğinde ana sıra 10 saniye (10000 ms) bekler; sonraki diyalog/öğe ancak ondan sonra başlar** (arka arkaya diyaloglar anlamsız olmasın diye). | ~%58 (`r < 0.87`) |
| f_/m_ sesleri (68) | `hastane_anonslari/f_*.wav`, `m_*.wav` (`VOICE_WAVS` = `allVoiceWavs`) | 0.50 | **68'lik shuffle-bag**: aynı ses tekrar etmeden önce 68 dosyanın tamamı bir kez çalar. | ~%13 (kalan) |
| Konuşma balonları (`speakLine`) | `line.audio` (manifest senaryo wav'ı) veya Gemini TTS / `assets/office/voices/*.wav` | 0.90 (audio) / 0.82 (fallback) | Ana sıraya **priority** olarak girer (`playFileQueued`). `speechFree` / `activeSpeech` / `window.__speechBusyUntil` balon süresini yönetir. `proximityChats` aynı anda en fazla **3** sohbet çifti açar (mesafe ≤ 44 px, `nextConvoAt` 1100-2000 ms). | — |
| Efektler (`playEffect`, `playFile`, `soundBank`) | `assets/office/audio/*.wav` | 0.025 - 0.12 (klavye_tiklama.wav ×0.22 → ~0.007-0.011) | Ana sıraya **effects** (önceliksiz) olarak girer; `pendingMainJobs() > 6` ise yeni efekt atlanır. Anons/diyalog/ses/konuşma daima önce çalar. | — |
| Ofis arka planı (51) | `assets/office/audio/` `allOfficeAudio` | `0.006 + rand*0.006` (çok çok kısık; `klavye_tiklama.wav` ×0.22) | **51'lik shuffle-bag** (`bgAudioLoop`): 51 dosyanın tamamı bir turda bir kez, tam ve kesilmeden çalar; her zaman karışık/kesintisiz (12 sn kesme kaldırıldı, güvenlik zaman aşımı `süre + 2 sn`, dosyalar arası 60-180 ms). | Arka plan kanalı |
| Ortam döngüsü `office_ambience.wav` | `ambientEl`, `loop=true` | 0.006 | Sürekli döngü (`ensureAmbientPlaying`); ayrıca 51'lik arka plan torbasında da tam olarak bir kez çalar. | — |

### Çalma kuralları (özet)

- **Kesme yok:** `playMainJob` ve `playBgTrack` doğal bitişi (`ended`) bekler. Güvenlik zaman aşımı yalnızca `süre + 2000 ms` (metadata hiç gelmezse ana sıra 20 sn, arka plan 240 sn).
- **Öncelik:** `pumpMainQueue()` önce `mainQueue.priority`, o boşsa `mainQueue.effects` başlatır. Ana sıra döngüsü (`mainAudioLoop`) ile efektler aynı `mainAudioEl` üzerinde sıraya girer; çakışma olmaz.
- **Kuyruk taşması:** `enqueueMain`: önceliksiz (efekt) iş yalnızca `pendingMainJobs() <= 6` iken kuyruğa girer; öncelikli işler (anons/diyalog/f_/m_/konuşma) her zaman girer.
- **Senaryo bütünlüğü:** Senaryo seçilince tüm dosyaları `gap` (ilk dosya 0, sonrakiler 250-400 ms) ile art arda kuyruğa eklenir; tek dosya hata verse bile kalanlar oynatılır.
- **Ses kapalıyken:** Ana sıra döngüsü bekler; senaryo yarıda kaldıysa açılınca kaldığı dosyadan devam eder. Arka plan döngüsü de bekler ve açılınca torbadaki sıradaki dosyadan sürer.
- **Shuffle-bag garantisi:** `makeShuffleBag(list)`: torba boşalınca kaynak listenin tümü karıştırılır; tur geçişinde son çalan dosya ilk sıraya gelmeyecek şekilde takas edilir. Böylece **tüm dosyalar bitmeden tekrar yok** ve art arda aynı dosya gelmez. Dört ayrı torba: anons 13, senaryo 78, voice 68, ofis arka planı 51 (bkz. bölüm 1b).

## 4. Efekt kategorileri (`soundBank`) ve çağrı noktaları

| Kategori | Dosyalar (assets/office/audio/) |
|---|---|
| `typing` | `klavye_tiklama.wav`, `keyboard_key_presses.wav`, `single_key_type.wav`, `mechanical_keyboard_tap.wav`, `hard_laptop_keyboard_typing.wav`, `laptop_keyboard_typing_sequence.wav`, `slow_typing_on_a_keyboard.wav`, `typing_on_a_laptop_keyboard.wav`, `writing_on_a_laptop_keyboard.wav`, `hard_single_key_press_in_a_laptop.wav`, `single_key_press_in_a_laptop.wav`, `laptop_backspace_typing_sequence.wav` |
| `paper` | `kagit_hisirtisi.wav`, `paper_quick_movement.wav`, `pages_of_paper_moving.wav`, `crumpled_paper.wav`, `paper_crinkle.wav`, `paper_crumble.wav`, `paper_crumpled_up.wav`, `paper_debris_pour_in_office.wav`, `papers_being_moved_or_wrinkling.wav`, `paper_quick_slice.wav`, `paper_scroll_in_an_office.wav`, `pile_of_paper_trash.wav`, `quick_paper_crumple_sound.wav`, `stapling_paper.wav`, `scissors_cutting_paper.wav` |
| `pen` | `short_pencil_writing.wav`, `pen_clicking_twice.wav`, `fast_signing_with_a_pen.wav`, `pen_marker_line.wav` |
| `mouse` | `fare_tiklama.wav`, `clear_mouse_clicks.wav` |
| `chat` | `sohbet_mesaji.wav`, `chatting_with_a_laptop.wav` |
| `mail` | `e_posta_geldi.wav` |
| `ping` | `bildirim_ping.wav` |
| `door` | `kapi_zili.wav` |
| `lift` | `asansor_zili.wav` |
| `coffee` | `kahve_makinesi.wav`, `flask_bubble_loop.wav` |
| `printer` | `yazici_calisiyor.wav` |
| `phone` | `telefon_zili.wav`, `office_telephone_ring.wav`, `phone_keyboard_bit.wav` |
| `chair` | `sandalye_gicirtisi.wav` |
| `error` | `hata_bipi.wav` |
| `chalk` | `chalk_line_sound.wav` |
| `alarm` | `yangin_alarmi.wav` |

Doğrudan `playEffect(...)` çağrıları:

- `kahve_makinesi.wav` — app.js satır 875, 3112
- `kapi_zili.wav` — app.js satır 1255, 2550, 2627
- `telefon_zili.wav` — app.js satır 877

## 5. `assets/office/audio` — 51 dosyanın tamamı (arka plan torbası + efekt kullanımı; `duvar_saati.wav` kaldırıldı)

| # | Dosya | Süre | Arka plan torbası | Efekt kullanımı (`soundBank` / `playEffect`) |
|---:|---|---:|---|---|
| 1 | `asansor_zili.wav` | 1.2 sn | ✓ (1/51) | soundBank.lift |
| 2 | `bildirim_ping.wav` | 0.5 sn | ✓ (1/51) | soundBank.ping |
| 3 | `chalk_line_sound.wav` | 1.1 sn | ✓ (1/51) | soundBank.chalk |
| 4 | `chatting_with_a_laptop.wav` | 17.0 sn | ✓ (1/51) | soundBank.chat |
| 5 | `clear_mouse_clicks.wav` | 1.0 sn | ✓ (1/51) | soundBank.mouse |
| 6 | `crumpled_paper.wav` | 1.1 sn | ✓ (1/51) | soundBank.paper |
| 8 | `e_posta_geldi.wav` | 0.7 sn | ✓ (1/51) | soundBank.mail |
| 9 | `fare_tiklama.wav` | 0.1 sn | ✓ (1/51) | soundBank.mouse |
| 10 | `fast_signing_with_a_pen.wav` | 2.8 sn | ✓ (1/51) | soundBank.pen |
| 11 | `flask_bubble_loop.wav` | 1.2 sn | ✓ (1/51) | soundBank.coffee |
| 12 | `hard_laptop_keyboard_typing.wav` | 10.5 sn | ✓ (1/51) | soundBank.typing |
| 13 | `hard_single_key_press_in_a_laptop.wav` | 0.3 sn | ✓ (1/51) | soundBank.typing |
| 14 | `hata_bipi.wav` | 0.5 sn | ✓ (1/51) | soundBank.error |
| 15 | `kagit_hisirtisi.wav` | 0.8 sn | ✓ (1/51) | soundBank.paper |
| 16 | `kahve_makinesi.wav` | 3.0 sn | ✓ (1/51) | soundBank.coffee, doğrudan playEffect |
| 17 | `kapi_zili.wav` | 1.2 sn | ✓ (1/51) | soundBank.door, doğrudan playEffect |
| 18 | `keyboard_key_presses.wav` | 1.6 sn | ✓ (1/51) | soundBank.typing |
| 19 | `klavye_tiklama.wav` | 1.6 sn | ✓ (1/51) | soundBank.typing — **eks ×0.22 ses çarpanı** (çok kısık) |
| 20 | `laptop_backspace_typing_sequence.wav` | 10.9 sn | ✓ (1/51) | soundBank.typing |
| 21 | `laptop_keyboard_typing_sequence.wav` | 13.4 sn | ✓ (1/51) | soundBank.typing |
| 22 | `mechanical_keyboard_tap.wav` | 0.1 sn | ✓ (1/51) | soundBank.typing |
| 23 | `office_ambience.wav` | 42.1 sn | ✓ (1/51) | — (yalnızca arka plan) |
| 24 | `office_telephone_ring.wav` | 1.1 sn | ✓ (1/51) | soundBank.phone |
| 25 | `pages_of_paper_moving.wav` | 1.5 sn | ✓ (1/51) | soundBank.paper |
| 26 | `paper_crinkle.wav` | 3.1 sn | ✓ (1/51) | soundBank.paper |
| 27 | `paper_crumble.wav` | 1.7 sn | ✓ (1/51) | soundBank.paper |
| 28 | `paper_crumpled_up.wav` | 4.1 sn | ✓ (1/51) | soundBank.paper |
| 29 | `paper_debris_pour_in_office.wav` | 4.7 sn | ✓ (1/51) | soundBank.paper |
| 30 | `paper_quick_movement.wav` | 0.9 sn | ✓ (1/51) | soundBank.paper |
| 31 | `paper_quick_slice.wav` | 0.3 sn | ✓ (1/51) | soundBank.paper |
| 32 | `paper_scroll_in_an_office.wav` | 1.5 sn | ✓ (1/51) | soundBank.paper |
| 33 | `papers_being_moved_or_wrinkling.wav` | 6.5 sn | ✓ (1/51) | soundBank.paper |
| 34 | `pc_boot_chime.wav` | 1.8 sn | ✓ (1/51) | — (yalnızca arka plan) |
| 35 | `pen_clicking_twice.wav` | 1.6 sn | ✓ (1/51) | soundBank.pen |
| 36 | `pen_marker_line.wav` | 1.2 sn | ✓ (1/51) | soundBank.pen |
| 37 | `phone_keyboard_bit.wav` | 8.4 sn | ✓ (1/51) | soundBank.phone |
| 38 | `pile_of_paper_trash.wav` | 1.3 sn | ✓ (1/51) | soundBank.paper |
| 39 | `quick_paper_crumple_sound.wav` | 1.3 sn | ✓ (1/51) | soundBank.paper |
| 40 | `sandalye_gicirtisi.wav` | 0.7 sn | ✓ (1/51) | soundBank.chair |
| 41 | `scissors_cutting_paper.wav` | 2.9 sn | ✓ (1/51) | soundBank.paper |
| 42 | `short_pencil_writing.wav` | 0.9 sn | ✓ (1/51) | soundBank.pen |
| 43 | `single_key_press_in_a_laptop.wav` | 0.3 sn | ✓ (1/51) | soundBank.typing |
| 44 | `single_key_type.wav` | 1.2 sn | ✓ (1/51) | soundBank.typing |
| 45 | `slow_typing_on_a_keyboard.wav` | 23.8 sn | ✓ (1/51) | soundBank.typing |
| 46 | `sohbet_mesaji.wav` | 0.1 sn | ✓ (1/51) | soundBank.chat |
| 47 | `stapling_paper.wav` | 1.2 sn | ✓ (1/51) | soundBank.paper |
| 48 | `telefon_zili.wav` | 2.7 sn | ✓ (1/51) | soundBank.phone, doğrudan playEffect |
| 49 | `typing_on_a_laptop_keyboard.wav` | 19.6 sn | ✓ (1/51) | soundBank.typing |
| 50 | `writing_on_a_laptop_keyboard.wav` | 9.3 sn | ✓ (1/51) | soundBank.typing |
| 51 | `yangin_alarmi.wav` | 3.0 sn | ✓ (1/51) | soundBank.alarm |
| 52 | `yazici_calisiyor.wav` | 2.4 sn | ✓ (1/51) | soundBank.printer |

## 6. `hastane_anonslari` — 13 anons

Ana sıra anons torbasında (`ANONS_WAVS`) shuffle-bag ile çalar (ses seviyesi 0.82, tam süre):

| # | Dosya | Süre |
|---:|---|---:|
| 1 | `01_ziyaret_saatleri.wav` | 8.5 sn |
| 2 | `02_takilma_male_2.wav` | 5.3 sn |
| 3 | `03_sigara_yasagi.wav` | 6.9 sn |
| 4 | `04_mavi_kod.wav` | 7.6 sn |
| 5 | `05_randevu_hatirlatma.wav` | 9.0 sn |
| 6 | `06_sessizlik_uyarisi.wav` | 7.6 sn |
| 7 | `07_kayip_esya.wav` | 8.3 sn |
| 8 | `08_kan_bagisi_cagrisi.wav` | 7.1 sn |
| 9 | `09_acil_cikis.wav` | 9.1 sn |
| 10 | `10_eczane_calisma.wav` | 8.6 sn |
| 11 | `11_megafon_danisma_cagri.wav` | 6.1 sn |
| 12 | `12_megafon_arac_cagri.wav` | 10.4 sn |
| 13 | `01_duyuru_female_1.wav` | 7.0 sn |

## 7. `hastane_anonslari` — 68 kısa ses (f_ / m_)

Ana sıra ses torbasında (`VOICE_WAVS` / `allVoiceWavs`) shuffle-bag ile çalar (ses seviyesi 0.50, tam süre):

| # | Dosya | Süre | | # | Dosya | Süre |
|---:|---|---:|---|---:|---|---:|
| 1 | `f_coffee.wav` | 1.8 sn | | 35 | `m_coffee.wav` | 1.5 sn |
| 2 | `f_hello.wav` | 1.2 sn | | 36 | `m_hello.wav` | 1.0 sn |
| 3 | `f_l01.wav` | 2.4 sn | | 37 | `m_l01.wav` | 1.9 sn |
| 4 | `f_l02.wav` | 2.4 sn | | 38 | `m_l02.wav` | 2.1 sn |
| 5 | `f_l03.wav` | 2.2 sn | | 39 | `m_l03.wav` | 1.9 sn |
| 6 | `f_l04.wav` | 2.3 sn | | 40 | `m_l04.wav` | 2.0 sn |
| 7 | `f_l05.wav` | 2.3 sn | | 41 | `m_l05.wav` | 2.0 sn |
| 8 | `f_l06.wav` | 2.0 sn | | 42 | `m_l06.wav` | 1.8 sn |
| 9 | `f_l07.wav` | 2.2 sn | | 43 | `m_l07.wav` | 2.0 sn |
| 10 | `f_l08.wav` | 1.9 sn | | 44 | `m_l08.wav` | 1.7 sn |
| 11 | `f_l09.wav` | 2.5 sn | | 45 | `m_l09.wav` | 2.2 sn |
| 12 | `f_l10.wav` | 2.2 sn | | 46 | `m_l10.wav` | 1.8 sn |
| 13 | `f_l11.wav` | 1.9 sn | | 47 | `m_l11.wav` | 1.8 sn |
| 14 | `f_l12.wav` | 2.0 sn | | 48 | `m_l12.wav` | 1.8 sn |
| 15 | `f_l13.wav` | 2.2 sn | | 49 | `m_l13.wav` | 1.8 sn |
| 16 | `f_l14.wav` | 2.1 sn | | 50 | `m_l14.wav` | 1.8 sn |
| 17 | `f_l15.wav` | 2.2 sn | | 51 | `m_l15.wav` | 1.9 sn |
| 18 | `f_l16.wav` | 2.5 sn | | 52 | `m_l16.wav` | 2.2 sn |
| 19 | `f_l17.wav` | 2.2 sn | | 53 | `m_l17.wav` | 1.8 sn |
| 20 | `f_l18.wav` | 2.7 sn | | 54 | `m_l18.wav` | 2.2 sn |
| 21 | `f_l19.wav` | 2.2 sn | | 55 | `m_l19.wav` | 2.0 sn |
| 22 | `f_l20.wav` | 2.4 sn | | 56 | `m_l20.wav` | 2.1 sn |
| 23 | `f_l21.wav` | 2.3 sn | | 57 | `m_l21.wav` | 1.9 sn |
| 24 | `f_l22.wav` | 2.0 sn | | 58 | `m_l22.wav` | 1.8 sn |
| 25 | `f_l23.wav` | 2.4 sn | | 59 | `m_l23.wav` | 2.1 sn |
| 26 | `f_l24.wav` | 2.1 sn | | 60 | `m_l24.wav` | 1.7 sn |
| 27 | `f_l25.wav` | 2.5 sn | | 61 | `m_l25.wav` | 2.2 sn |
| 28 | `f_l26.wav` | 2.3 sn | | 62 | `m_l26.wav` | 2.0 sn |
| 29 | `f_l27.wav` | 2.4 sn | | 63 | `m_l27.wav` | 2.1 sn |
| 30 | `f_l28.wav` | 2.6 sn | | 64 | `m_l28.wav` | 2.3 sn |
| 31 | `f_p1.wav` | 3.0 sn | | 65 | `m_p1.wav` | 2.4 sn |
| 32 | `f_p2.wav` | 2.2 sn | | 66 | `m_p2.wav` | 2.0 sn |
| 33 | `f_p3.wav` | 2.4 sn | | 67 | `m_p3.wav` | 2.2 sn |
| 34 | `f_p4.wav` | 1.8 sn | | 68 | `m_p4.wav` | 1.8 sn |

## 8. `hastane_diyaloglari` — 78 senaryo / 435 wav

Ana sıra diyalog torbasında **senaryo** bazında 78'lik shuffle-bag ile seçilir: bir senaryo tekrar çalmadan önce 78 senaryonun tamamı birer kez oynanır (47 ve 48 dahil). Seçilen senaryonun aşağıdaki dosyaları **listelendiği sırayla**, aralarında 250-400 ms ile, ses seviyesi 0.90 ile çalar; hiçbir dosya atlanmaz. **Senaryo (klasör) tamamlandıktan sonra ana sıra 10 saniye bekler**, sonra sıradaki diyalog/öğe çalar. Ayrıca metni olan 76 senaryonun satırları `newsDialogues` / `cashierDialogues` üzerinden konuşma balonlarında (`speakLine`, `line.audio`, ses seviyesi 0.72) da kullanılabilir.

| # | Senaryo | Wav sayısı | Toplam süre |
|---:|---|---:|---:|
| 1 | `01_resepsiyon_hasta_kaydi` | 7 | 29.2 sn |
| 2 | `02_hemsire_doktor_nobet_devir` | 7 | 32.6 sn |
| 3 | `03_laboratuvar_sonuclari` | 7 | 29.6 sn |
| 4 | `04_randevu_planlama` | 9 | 42.2 sn |
| 5 | `05_taburcu_talimatlari` | 7 | 36.4 sn |
| 6 | `06_fatura_sigorta_islemleri` | 8 | 34.2 sn |
| 7 | `07_acil_triage` | 5 | 23.4 sn |
| 8 | `08_kan_alma` | 7 | 24.6 sn |
| 9 | `09_rontgen_cekimi` | 7 | 25.7 sn |
| 10 | `10_ameliyat_oncesi_bilgilendirme` | 6 | 23.2 sn |
| 11 | `11_ameliyat_sonrasi_bilgi` | 5 | 21.1 sn |
| 12 | `12_eczane_ilac_teslim` | 6 | 27.5 sn |
| 13 | `13_fizik_tedavi_randevu` | 6 | 21.7 sn |
| 14 | `14_diyetisyen_danismanlik` | 6 | 24.1 sn |
| 15 | `15_psikoloji_gorusme` | 6 | 25.5 sn |
| 16 | `16_dogum_hizmeti_kayit` | 5 | 21.5 sn |
| 17 | `17_pediatri_asi` | 6 | 22.8 sn |
| 18 | `18_goz_muayenesi` | 5 | 18.6 sn |
| 19 | `19_dis_randevusu` | 5 | 19.5 sn |
| 20 | `20_ambulans_koordinasyon` | 5 | 24.1 sn |
| 21 | `21_temizlik_personeli_oda_hazirligi` | 5 | 21.3 sn |
| 22 | `22_guvenlik_ziyaretci_kurali` | 5 | 19.4 sn |
| 23 | `23_hasta_nakil` | 5 | 23.1 sn |
| 24 | `24_yogun_bakim_ziyaret` | 5 | 22.0 sn |
| 25 | `25_kan_bagisi` | 5 | 22.0 sn |
| 26 | `26_recete_yenileme` | 5 | 20.0 sn |
| 27 | `27_saglik_raporu` | 5 | 21.6 sn |
| 28 | `28_evde_bakim_talimat` | 6 | 21.0 sn |
| 29 | `29_tibbi_malzeme_talebi` | 6 | 19.8 sn |
| 30 | `30_personel_vardiya_degisimi` | 6 | 21.3 sn |
| 31 | `31_stajyer_hemsire_egitim` | 6 | 22.4 sn |
| 32 | `32_doktor_konsultasyon` | 6 | 21.1 sn |
| 33 | `33_radyoloji_sonuc` | 5 | 18.1 sn |
| 34 | `34_hasta_sikayet_kaydi` | 6 | 22.7 sn |
| 35 | `35_taburcu_planlama_toplanti` | 5 | 23.2 sn |
| 36 | `36_sosyal_hizmet_destek` | 6 | 21.0 sn |
| 37 | `37_tartisma_randevu_gecikme` | 6 | 29.0 sn |
| 38 | `38_tartisma_ilac_hatasi` | 6 | 25.7 sn |
| 39 | `39_tartisma_ziyaret_saati` | 6 | 20.6 sn |
| 40 | `40_tartisma_fatura_itiraz` | 6 | 22.9 sn |
| 41 | `41_tartisma_oncelik_sirasi` | 6 | 24.1 sn |
| 42 | `42_tartisma_temizlik_gecikme` | 6 | 22.8 sn |
| 43 | `43_tartisma_vardiya_sorumlulugu` | 6 | 23.8 sn |
| 44 | `44_tartisma_hasta_yakini_bilgi` | 6 | 25.7 sn |
| 45 | `45_tartisma_malzeme_eksigi` | 6 | 23.9 sn |
| 46 | `46_tartisma_izin_vardiya` | 6 | 23.0 sn |
| 47 | `47_ozel_merve` | 1 | 5.0 sn |
| 48 | `48_sert_diyalog_cift` | 11 | 32.4 sn |
| 49 | `49_muayene_kabul` | 5 | 17.0 sn |
| 50 | `50_serum_takma` | 5 | 18.7 sn |
| 51 | `51_ameliyat_onam_formu` | 6 | 23.3 sn |
| 52 | `52_doktor_hemsire_ilac` | 5 | 17.0 sn |
| 53 | `53_taburcu_odeme` | 5 | 18.1 sn |
| 54 | `54_fizyo_seans` | 5 | 17.1 sn |
| 55 | `55_mr_bilgilendirme` | 5 | 20.0 sn |
| 56 | `56_yenidogan_bilgisi` | 5 | 18.9 sn |
| 57 | `57_diyabet_egitimi` | 5 | 18.2 sn |
| 58 | `58_tansiyon_olcumu` | 5 | 18.2 sn |
| 59 | `59_acil_kayit` | 5 | 14.9 sn |
| 60 | `60_poliklinik_yonlendirme` | 5 | 16.5 sn |
| 61 | `61_hasta_yakini_bekleme` | 5 | 17.0 sn |
| 62 | `62_yemek_servisi` | 5 | 13.3 sn |
| 63 | `63_enabiz_kaydi` | 5 | 19.6 sn |
| 64 | `64_doktor_mesai_devri` | 5 | 17.3 sn |
| 65 | `65_stajyer_oryantasyon` | 5 | 17.6 sn |
| 66 | `66_laboratuvar_ornek` | 5 | 16.3 sn |
| 67 | `67_psikiyatri_randevu` | 5 | 17.4 sn |
| 68 | `68_ortopedi_alci` | 5 | 14.7 sn |
| 69 | `69_kbb_muayene` | 5 | 15.8 sn |
| 70 | `70_eczane_stok` | 5 | 17.4 sn |
| 71 | `71_hasta_nakli_sedye` | 5 | 15.0 sn |
| 72 | `72_nobet_cizelgesi` | 5 | 17.7 sn |
| 73 | `73_ameliyathane_hazirlik` | 5 | 12.9 sn |
| 74 | `74_kan_transfuzyonu_onayi` | 5 | 17.3 sn |
| 75 | `75_dis_protez_randevu` | 5 | 15.0 sn |
| 76 | `76_hasta_memnuniyet_anketi` | 5 | 17.8 sn |
| 77 | `77_recete_kontrol` | 5 | 16.5 sn |
| 78 | `78_oda_degisikligi` | 5 | 16.9 sn |
| | **Toplam** | **435** | **27 dk 39.3 sn** |

### 1. `01_resepsiyon_hasta_kaydi` — 7 dosya (29.2 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/01_resepsiyon_hasta_kaydi/01_female_1.wav` | 4.4 sn |
| 2 | `hastane_diyaloglari/01_resepsiyon_hasta_kaydi/02_female_2.wav` | 3.9 sn |
| 3 | `hastane_diyaloglari/01_resepsiyon_hasta_kaydi/03_female_1.wav` | 3.4 sn |
| 4 | `hastane_diyaloglari/01_resepsiyon_hasta_kaydi/04_female_2.wav` | 1.4 sn |
| 5 | `hastane_diyaloglari/01_resepsiyon_hasta_kaydi/05_female_1.wav` | 12.1 sn |
| 6 | `hastane_diyaloglari/01_resepsiyon_hasta_kaydi/06_female_2.wav` | 1.8 sn |
| 7 | `hastane_diyaloglari/01_resepsiyon_hasta_kaydi/07_female_1.wav` | 2.1 sn |

### 2. `02_hemsire_doktor_nobet_devir` — 7 dosya (32.6 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/02_hemsire_doktor_nobet_devir/01_female_1.wav` | 4.5 sn |
| 2 | `hastane_diyaloglari/02_hemsire_doktor_nobet_devir/02_male_1.wav` | 1.6 sn |
| 3 | `hastane_diyaloglari/02_hemsire_doktor_nobet_devir/03_female_1.wav` | 9.0 sn |
| 4 | `hastane_diyaloglari/02_hemsire_doktor_nobet_devir/04_male_1.wav` | 2.4 sn |
| 5 | `hastane_diyaloglari/02_hemsire_doktor_nobet_devir/05_female_1.wav` | 7.2 sn |
| 6 | `hastane_diyaloglari/02_hemsire_doktor_nobet_devir/06_male_1.wav` | 4.6 sn |
| 7 | `hastane_diyaloglari/02_hemsire_doktor_nobet_devir/07_female_1.wav` | 3.4 sn |

### 3. `03_laboratuvar_sonuclari` — 7 dosya (29.6 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/03_laboratuvar_sonuclari/01_male_2.wav` | 5.4 sn |
| 2 | `hastane_diyaloglari/03_laboratuvar_sonuclari/02_female_2.wav` | 1.6 sn |
| 3 | `hastane_diyaloglari/03_laboratuvar_sonuclari/03_male_2.wav` | 8.4 sn |
| 4 | `hastane_diyaloglari/03_laboratuvar_sonuclari/04_female_2.wav` | 1.6 sn |
| 5 | `hastane_diyaloglari/03_laboratuvar_sonuclari/05_male_2.wav` | 5.8 sn |
| 6 | `hastane_diyaloglari/03_laboratuvar_sonuclari/06_female_2.wav` | 4.6 sn |
| 7 | `hastane_diyaloglari/03_laboratuvar_sonuclari/07_male_2.wav` | 2.3 sn |

### 4. `04_randevu_planlama` — 9 dosya (42.2 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/04_randevu_planlama/01_female_3.wav` | 5.9 sn |
| 2 | `hastane_diyaloglari/04_randevu_planlama/02_male_2.wav` | 4.2 sn |
| 3 | `hastane_diyaloglari/04_randevu_planlama/03_female_3.wav` | 4.5 sn |
| 4 | `hastane_diyaloglari/04_randevu_planlama/04_male_2.wav` | 2.8 sn |
| 5 | `hastane_diyaloglari/04_randevu_planlama/05_female_3.wav` | 4.6 sn |
| 6 | `hastane_diyaloglari/04_randevu_planlama/06_male_2.wav` | 3.1 sn |
| 7 | `hastane_diyaloglari/04_randevu_planlama/07_female_3.wav` | 6.2 sn |
| 8 | `hastane_diyaloglari/04_randevu_planlama/08_male_2.wav` | 2.4 sn |
| 9 | `hastane_diyaloglari/04_randevu_planlama/09_female_3.wav` | 8.6 sn |

### 5. `05_taburcu_talimatlari` — 7 dosya (36.4 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/05_taburcu_talimatlari/01_male_1.wav` | 5.1 sn |
| 2 | `hastane_diyaloglari/05_taburcu_talimatlari/02_male_3.wav` | 2.6 sn |
| 3 | `hastane_diyaloglari/05_taburcu_talimatlari/03_male_1.wav` | 7.4 sn |
| 4 | `hastane_diyaloglari/05_taburcu_talimatlari/04_male_3.wav` | 1.9 sn |
| 5 | `hastane_diyaloglari/05_taburcu_talimatlari/05_male_1.wav` | 8.8 sn |
| 6 | `hastane_diyaloglari/05_taburcu_talimatlari/06_female_3.wav` | 8.2 sn |
| 7 | `hastane_diyaloglari/05_taburcu_talimatlari/07_male_3.wav` | 2.3 sn |

### 6. `06_fatura_sigorta_islemleri` — 8 dosya (34.2 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/06_fatura_sigorta_islemleri/01_male_3.wav` | 5.4 sn |
| 2 | `hastane_diyaloglari/06_fatura_sigorta_islemleri/02_female_1.wav` | 3.1 sn |
| 3 | `hastane_diyaloglari/06_fatura_sigorta_islemleri/03_male_3.wav` | 2.2 sn |
| 4 | `hastane_diyaloglari/06_fatura_sigorta_islemleri/04_female_1.wav` | 10.2 sn |
| 5 | `hastane_diyaloglari/06_fatura_sigorta_islemleri/05_male_3.wav` | 1.7 sn |
| 6 | `hastane_diyaloglari/06_fatura_sigorta_islemleri/06_female_1.wav` | 7.7 sn |
| 7 | `hastane_diyaloglari/06_fatura_sigorta_islemleri/07_male_3.wav` | 1.8 sn |
| 8 | `hastane_diyaloglari/06_fatura_sigorta_islemleri/08_female_1.wav` | 2.2 sn |

### 7. `07_acil_triage` — 5 dosya (23.4 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/07_acil_triage/01_female_1.wav` | 5.4 sn |
| 2 | `hastane_diyaloglari/07_acil_triage/02_male_1.wav` | 3.0 sn |
| 3 | `hastane_diyaloglari/07_acil_triage/03_female_1.wav` | 5.8 sn |
| 4 | `hastane_diyaloglari/07_acil_triage/04_male_1.wav` | 2.3 sn |
| 5 | `hastane_diyaloglari/07_acil_triage/05_female_1.wav` | 7.0 sn |

### 8. `08_kan_alma` — 7 dosya (24.6 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/08_kan_alma/01_female_2.wav` | 4.5 sn |
| 2 | `hastane_diyaloglari/08_kan_alma/02_male_2.wav` | 1.8 sn |
| 3 | `hastane_diyaloglari/08_kan_alma/03_female_2.wav` | 3.6 sn |
| 4 | `hastane_diyaloglari/08_kan_alma/04_male_2.wav` | 2.5 sn |
| 5 | `hastane_diyaloglari/08_kan_alma/05_female_2.wav` | 5.0 sn |
| 6 | `hastane_diyaloglari/08_kan_alma/06_male_2.wav` | 1.7 sn |
| 7 | `hastane_diyaloglari/08_kan_alma/07_female_2.wav` | 5.7 sn |

### 9. `09_rontgen_cekimi` — 7 dosya (25.7 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/09_rontgen_cekimi/01_male_1.wav` | 4.3 sn |
| 2 | `hastane_diyaloglari/09_rontgen_cekimi/02_female_3.wav` | 2.8 sn |
| 3 | `hastane_diyaloglari/09_rontgen_cekimi/03_male_1.wav` | 3.4 sn |
| 4 | `hastane_diyaloglari/09_rontgen_cekimi/04_female_3.wav` | 2.1 sn |
| 5 | `hastane_diyaloglari/09_rontgen_cekimi/05_male_1.wav` | 6.1 sn |
| 6 | `hastane_diyaloglari/09_rontgen_cekimi/06_female_3.wav` | 1.6 sn |
| 7 | `hastane_diyaloglari/09_rontgen_cekimi/07_male_1.wav` | 5.4 sn |

### 10. `10_ameliyat_oncesi_bilgilendirme` — 6 dosya (23.2 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/10_ameliyat_oncesi_bilgilendirme/01_male_1.wav` | 3.4 sn |
| 2 | `hastane_diyaloglari/10_ameliyat_oncesi_bilgilendirme/02_female_2.wav` | 1.6 sn |
| 3 | `hastane_diyaloglari/10_ameliyat_oncesi_bilgilendirme/03_male_1.wav` | 6.6 sn |
| 4 | `hastane_diyaloglari/10_ameliyat_oncesi_bilgilendirme/04_female_2.wav` | 1.7 sn |
| 5 | `hastane_diyaloglari/10_ameliyat_oncesi_bilgilendirme/05_male_1.wav` | 6.1 sn |
| 6 | `hastane_diyaloglari/10_ameliyat_oncesi_bilgilendirme/06_female_2.wav` | 3.8 sn |

### 11. `11_ameliyat_sonrasi_bilgi` — 5 dosya (21.1 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/11_ameliyat_sonrasi_bilgi/01_male_1.wav` | 4.3 sn |
| 2 | `hastane_diyaloglari/11_ameliyat_sonrasi_bilgi/02_male_3.wav` | 2.9 sn |
| 3 | `hastane_diyaloglari/11_ameliyat_sonrasi_bilgi/03_male_1.wav` | 6.5 sn |
| 4 | `hastane_diyaloglari/11_ameliyat_sonrasi_bilgi/04_female_1.wav` | 5.4 sn |
| 5 | `hastane_diyaloglari/11_ameliyat_sonrasi_bilgi/05_male_3.wav` | 2.0 sn |

### 12. `12_eczane_ilac_teslim` — 6 dosya (27.5 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/12_eczane_ilac_teslim/01_female_3.wav` | 5.4 sn |
| 2 | `hastane_diyaloglari/12_eczane_ilac_teslim/02_male_2.wav` | 2.6 sn |
| 3 | `hastane_diyaloglari/12_eczane_ilac_teslim/03_female_3.wav` | 6.5 sn |
| 4 | `hastane_diyaloglari/12_eczane_ilac_teslim/04_male_2.wav` | 2.1 sn |
| 5 | `hastane_diyaloglari/12_eczane_ilac_teslim/05_female_3.wav` | 8.8 sn |
| 6 | `hastane_diyaloglari/12_eczane_ilac_teslim/06_male_2.wav` | 2.1 sn |

### 13. `13_fizik_tedavi_randevu` — 6 dosya (21.7 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/13_fizik_tedavi_randevu/01_female_2.wav` | 4.6 sn |
| 2 | `hastane_diyaloglari/13_fizik_tedavi_randevu/02_male_3.wav` | 2.6 sn |
| 3 | `hastane_diyaloglari/13_fizik_tedavi_randevu/03_female_2.wav` | 4.7 sn |
| 4 | `hastane_diyaloglari/13_fizik_tedavi_randevu/04_male_3.wav` | 2.0 sn |
| 5 | `hastane_diyaloglari/13_fizik_tedavi_randevu/05_female_2.wav` | 5.2 sn |
| 6 | `hastane_diyaloglari/13_fizik_tedavi_randevu/06_male_3.wav` | 2.6 sn |

### 14. `14_diyetisyen_danismanlik` — 6 dosya (24.1 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/14_diyetisyen_danismanlik/01_female_1.wav` | 4.3 sn |
| 2 | `hastane_diyaloglari/14_diyetisyen_danismanlik/02_female_2.wav` | 3.4 sn |
| 3 | `hastane_diyaloglari/14_diyetisyen_danismanlik/03_female_1.wav` | 6.2 sn |
| 4 | `hastane_diyaloglari/14_diyetisyen_danismanlik/04_female_2.wav` | 1.7 sn |
| 5 | `hastane_diyaloglari/14_diyetisyen_danismanlik/05_female_1.wav` | 6.3 sn |
| 6 | `hastane_diyaloglari/14_diyetisyen_danismanlik/06_female_2.wav` | 2.2 sn |

### 15. `15_psikoloji_gorusme` — 6 dosya (25.5 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/15_psikoloji_gorusme/01_female_3.wav` | 5.0 sn |
| 2 | `hastane_diyaloglari/15_psikoloji_gorusme/02_male_2.wav` | 2.9 sn |
| 3 | `hastane_diyaloglari/15_psikoloji_gorusme/03_female_3.wav` | 2.4 sn |
| 4 | `hastane_diyaloglari/15_psikoloji_gorusme/04_male_2.wav` | 3.8 sn |
| 5 | `hastane_diyaloglari/15_psikoloji_gorusme/05_female_3.wav` | 8.5 sn |
| 6 | `hastane_diyaloglari/15_psikoloji_gorusme/06_male_2.wav` | 2.9 sn |

### 16. `16_dogum_hizmeti_kayit` — 5 dosya (21.5 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/16_dogum_hizmeti_kayit/01_female_1.wav` | 5.2 sn |
| 2 | `hastane_diyaloglari/16_dogum_hizmeti_kayit/02_female_2.wav` | 3.9 sn |
| 3 | `hastane_diyaloglari/16_dogum_hizmeti_kayit/03_female_1.wav` | 4.6 sn |
| 4 | `hastane_diyaloglari/16_dogum_hizmeti_kayit/04_female_2.wav` | 2.2 sn |
| 5 | `hastane_diyaloglari/16_dogum_hizmeti_kayit/05_female_1.wav` | 5.7 sn |

### 17. `17_pediatri_asi` — 6 dosya (22.8 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/17_pediatri_asi/01_female_2.wav` | 4.9 sn |
| 2 | `hastane_diyaloglari/17_pediatri_asi/02_male_3.wav` | 2.5 sn |
| 3 | `hastane_diyaloglari/17_pediatri_asi/03_female_2.wav` | 4.6 sn |
| 4 | `hastane_diyaloglari/17_pediatri_asi/04_male_3.wav` | 1.4 sn |
| 5 | `hastane_diyaloglari/17_pediatri_asi/05_female_2.wav` | 7.8 sn |
| 6 | `hastane_diyaloglari/17_pediatri_asi/06_male_3.wav` | 1.8 sn |

### 18. `18_goz_muayenesi` — 5 dosya (18.6 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/18_goz_muayenesi/01_male_1.wav` | 5.0 sn |
| 2 | `hastane_diyaloglari/18_goz_muayenesi/02_female_3.wav` | 3.1 sn |
| 3 | `hastane_diyaloglari/18_goz_muayenesi/03_male_1.wav` | 3.8 sn |
| 4 | `hastane_diyaloglari/18_goz_muayenesi/04_female_3.wav` | 1.8 sn |
| 5 | `hastane_diyaloglari/18_goz_muayenesi/05_male_1.wav` | 4.9 sn |

### 19. `19_dis_randevusu` — 5 dosya (19.5 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/19_dis_randevusu/01_female_1.wav` | 5.0 sn |
| 2 | `hastane_diyaloglari/19_dis_randevusu/02_male_2.wav` | 2.2 sn |
| 3 | `hastane_diyaloglari/19_dis_randevusu/03_female_1.wav` | 5.9 sn |
| 4 | `hastane_diyaloglari/19_dis_randevusu/04_male_2.wav` | 1.8 sn |
| 5 | `hastane_diyaloglari/19_dis_randevusu/05_female_1.wav` | 4.6 sn |

### 20. `20_ambulans_koordinasyon` — 5 dosya (24.1 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/20_ambulans_koordinasyon/01_female_3.wav` | 3.9 sn |
| 2 | `hastane_diyaloglari/20_ambulans_koordinasyon/02_male_1.wav` | 5.8 sn |
| 3 | `hastane_diyaloglari/20_ambulans_koordinasyon/03_female_3.wav` | 7.7 sn |
| 4 | `hastane_diyaloglari/20_ambulans_koordinasyon/04_male_1.wav` | 1.8 sn |
| 5 | `hastane_diyaloglari/20_ambulans_koordinasyon/05_female_3.wav` | 5.0 sn |

### 21. `21_temizlik_personeli_oda_hazirligi` — 5 dosya (21.3 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/21_temizlik_personeli_oda_hazirligi/01_female_2.wav` | 5.4 sn |
| 2 | `hastane_diyaloglari/21_temizlik_personeli_oda_hazirligi/02_male_3.wav` | 5.5 sn |
| 3 | `hastane_diyaloglari/21_temizlik_personeli_oda_hazirligi/03_female_2.wav` | 3.2 sn |
| 4 | `hastane_diyaloglari/21_temizlik_personeli_oda_hazirligi/04_male_3.wav` | 5.1 sn |
| 5 | `hastane_diyaloglari/21_temizlik_personeli_oda_hazirligi/05_female_2.wav` | 2.2 sn |

### 22. `22_guvenlik_ziyaretci_kurali` — 5 dosya (19.4 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/22_guvenlik_ziyaretci_kurali/01_male_1.wav` | 3.0 sn |
| 2 | `hastane_diyaloglari/22_guvenlik_ziyaretci_kurali/02_female_3.wav` | 2.6 sn |
| 3 | `hastane_diyaloglari/22_guvenlik_ziyaretci_kurali/03_male_1.wav` | 6.1 sn |
| 4 | `hastane_diyaloglari/22_guvenlik_ziyaretci_kurali/04_female_3.wav` | 3.0 sn |
| 5 | `hastane_diyaloglari/22_guvenlik_ziyaretci_kurali/05_male_1.wav` | 4.8 sn |

### 23. `23_hasta_nakil` — 5 dosya (23.1 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/23_hasta_nakil/01_male_2.wav` | 5.8 sn |
| 2 | `hastane_diyaloglari/23_hasta_nakil/02_female_1.wav` | 4.9 sn |
| 3 | `hastane_diyaloglari/23_hasta_nakil/03_male_2.wav` | 4.2 sn |
| 4 | `hastane_diyaloglari/23_hasta_nakil/04_female_1.wav` | 3.4 sn |
| 5 | `hastane_diyaloglari/23_hasta_nakil/05_male_2.wav` | 5.0 sn |

### 24. `24_yogun_bakim_ziyaret` — 5 dosya (22.0 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/24_yogun_bakim_ziyaret/01_female_1.wav` | 5.1 sn |
| 2 | `hastane_diyaloglari/24_yogun_bakim_ziyaret/02_male_3.wav` | 3.0 sn |
| 3 | `hastane_diyaloglari/24_yogun_bakim_ziyaret/03_female_1.wav` | 6.2 sn |
| 4 | `hastane_diyaloglari/24_yogun_bakim_ziyaret/04_male_3.wav` | 1.5 sn |
| 5 | `hastane_diyaloglari/24_yogun_bakim_ziyaret/05_female_1.wav` | 6.2 sn |

### 25. `25_kan_bagisi` — 5 dosya (22.0 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/25_kan_bagisi/01_female_2.wav` | 4.6 sn |
| 2 | `hastane_diyaloglari/25_kan_bagisi/02_male_2.wav` | 2.2 sn |
| 3 | `hastane_diyaloglari/25_kan_bagisi/03_female_2.wav` | 7.3 sn |
| 4 | `hastane_diyaloglari/25_kan_bagisi/04_male_2.wav` | 1.8 sn |
| 5 | `hastane_diyaloglari/25_kan_bagisi/05_female_2.wav` | 6.2 sn |

### 26. `26_recete_yenileme` — 5 dosya (20.0 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/26_recete_yenileme/01_male_2.wav` | 5.4 sn |
| 2 | `hastane_diyaloglari/26_recete_yenileme/02_female_1.wav` | 4.7 sn |
| 3 | `hastane_diyaloglari/26_recete_yenileme/03_male_2.wav` | 2.1 sn |
| 4 | `hastane_diyaloglari/26_recete_yenileme/04_female_1.wav` | 6.2 sn |
| 5 | `hastane_diyaloglari/26_recete_yenileme/05_male_2.wav` | 1.7 sn |

### 27. `27_saglik_raporu` — 5 dosya (21.6 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/27_saglik_raporu/01_female_3.wav` | 4.4 sn |
| 2 | `hastane_diyaloglari/27_saglik_raporu/02_male_1.wav` | 5.8 sn |
| 3 | `hastane_diyaloglari/27_saglik_raporu/03_female_3.wav` | 2.5 sn |
| 4 | `hastane_diyaloglari/27_saglik_raporu/04_male_1.wav` | 5.8 sn |
| 5 | `hastane_diyaloglari/27_saglik_raporu/05_female_3.wav` | 3.1 sn |

### 28. `28_evde_bakim_talimat` — 6 dosya (21.0 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/28_evde_bakim_talimat/01_female_1.wav` | 4.6 sn |
| 2 | `hastane_diyaloglari/28_evde_bakim_talimat/02_male_3.wav` | 3.5 sn |
| 3 | `hastane_diyaloglari/28_evde_bakim_talimat/03_female_1.wav` | 4.5 sn |
| 4 | `hastane_diyaloglari/28_evde_bakim_talimat/04_male_3.wav` | 2.3 sn |
| 5 | `hastane_diyaloglari/28_evde_bakim_talimat/05_female_1.wav` | 4.3 sn |
| 6 | `hastane_diyaloglari/28_evde_bakim_talimat/06_male_3.wav` | 1.8 sn |

### 29. `29_tibbi_malzeme_talebi` — 6 dosya (19.8 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/29_tibbi_malzeme_talebi/01_female_2.wav` | 4.0 sn |
| 2 | `hastane_diyaloglari/29_tibbi_malzeme_talebi/02_male_1.wav` | 3.0 sn |
| 3 | `hastane_diyaloglari/29_tibbi_malzeme_talebi/03_female_2.wav` | 2.6 sn |
| 4 | `hastane_diyaloglari/29_tibbi_malzeme_talebi/04_male_1.wav` | 3.3 sn |
| 5 | `hastane_diyaloglari/29_tibbi_malzeme_talebi/05_female_2.wav` | 5.2 sn |
| 6 | `hastane_diyaloglari/29_tibbi_malzeme_talebi/06_male_1.wav` | 1.8 sn |

### 30. `30_personel_vardiya_degisimi` — 6 dosya (21.3 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/30_personel_vardiya_degisimi/01_male_2.wav` | 3.9 sn |
| 2 | `hastane_diyaloglari/30_personel_vardiya_degisimi/02_female_3.wav` | 2.2 sn |
| 3 | `hastane_diyaloglari/30_personel_vardiya_degisimi/03_male_2.wav` | 3.4 sn |
| 4 | `hastane_diyaloglari/30_personel_vardiya_degisimi/04_female_3.wav` | 5.0 sn |
| 5 | `hastane_diyaloglari/30_personel_vardiya_degisimi/05_male_2.wav` | 2.5 sn |
| 6 | `hastane_diyaloglari/30_personel_vardiya_degisimi/06_female_3.wav` | 4.2 sn |

### 31. `31_stajyer_hemsire_egitim` — 6 dosya (22.4 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/31_stajyer_hemsire_egitim/01_female_1.wav` | 5.6 sn |
| 2 | `hastane_diyaloglari/31_stajyer_hemsire_egitim/02_female_2.wav` | 2.2 sn |
| 3 | `hastane_diyaloglari/31_stajyer_hemsire_egitim/03_female_1.wav` | 5.4 sn |
| 4 | `hastane_diyaloglari/31_stajyer_hemsire_egitim/04_female_2.wav` | 2.5 sn |
| 5 | `hastane_diyaloglari/31_stajyer_hemsire_egitim/05_female_1.wav` | 5.3 sn |
| 6 | `hastane_diyaloglari/31_stajyer_hemsire_egitim/06_female_2.wav` | 1.4 sn |

### 32. `32_doktor_konsultasyon` — 6 dosya (21.1 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/32_doktor_konsultasyon/01_male_1.wav` | 4.1 sn |
| 2 | `hastane_diyaloglari/32_doktor_konsultasyon/02_female_2.wav` | 3.3 sn |
| 3 | `hastane_diyaloglari/32_doktor_konsultasyon/03_male_1.wav` | 2.1 sn |
| 4 | `hastane_diyaloglari/32_doktor_konsultasyon/04_female_2.wav` | 4.5 sn |
| 5 | `hastane_diyaloglari/32_doktor_konsultasyon/05_male_1.wav` | 4.5 sn |
| 6 | `hastane_diyaloglari/32_doktor_konsultasyon/06_female_2.wav` | 2.7 sn |

### 33. `33_radyoloji_sonuc` — 5 dosya (18.1 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/33_radyoloji_sonuc/01_male_2.wav` | 4.5 sn |
| 2 | `hastane_diyaloglari/33_radyoloji_sonuc/02_male_1.wav` | 2.3 sn |
| 3 | `hastane_diyaloglari/33_radyoloji_sonuc/03_male_2.wav` | 3.9 sn |
| 4 | `hastane_diyaloglari/33_radyoloji_sonuc/04_male_1.wav` | 3.4 sn |
| 5 | `hastane_diyaloglari/33_radyoloji_sonuc/05_male_2.wav` | 4.0 sn |

### 34. `34_hasta_sikayet_kaydi` — 6 dosya (22.7 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/34_hasta_sikayet_kaydi/01_female_3.wav` | 4.7 sn |
| 2 | `hastane_diyaloglari/34_hasta_sikayet_kaydi/02_male_3.wav` | 3.1 sn |
| 3 | `hastane_diyaloglari/34_hasta_sikayet_kaydi/03_female_3.wav` | 5.7 sn |
| 4 | `hastane_diyaloglari/34_hasta_sikayet_kaydi/04_male_3.wav` | 2.6 sn |
| 5 | `hastane_diyaloglari/34_hasta_sikayet_kaydi/05_female_3.wav` | 5.4 sn |
| 6 | `hastane_diyaloglari/34_hasta_sikayet_kaydi/06_male_3.wav` | 1.3 sn |

### 35. `35_taburcu_planlama_toplanti` — 5 dosya (23.2 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/35_taburcu_planlama_toplanti/01_male_1.wav` | 5.5 sn |
| 2 | `hastane_diyaloglari/35_taburcu_planlama_toplanti/02_female_1.wav` | 4.5 sn |
| 3 | `hastane_diyaloglari/35_taburcu_planlama_toplanti/03_male_2.wav` | 4.9 sn |
| 4 | `hastane_diyaloglari/35_taburcu_planlama_toplanti/04_male_1.wav` | 5.2 sn |
| 5 | `hastane_diyaloglari/35_taburcu_planlama_toplanti/05_female_1.wav` | 3.1 sn |

### 36. `36_sosyal_hizmet_destek` — 6 dosya (21.0 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/36_sosyal_hizmet_destek/01_female_2.wav` | 4.2 sn |
| 2 | `hastane_diyaloglari/36_sosyal_hizmet_destek/02_male_3.wav` | 2.4 sn |
| 3 | `hastane_diyaloglari/36_sosyal_hizmet_destek/03_female_2.wav` | 6.2 sn |
| 4 | `hastane_diyaloglari/36_sosyal_hizmet_destek/04_male_3.wav` | 2.6 sn |
| 5 | `hastane_diyaloglari/36_sosyal_hizmet_destek/05_female_2.wav` | 4.3 sn |
| 6 | `hastane_diyaloglari/36_sosyal_hizmet_destek/06_male_3.wav` | 1.4 sn |

### 37. `37_tartisma_randevu_gecikme` — 6 dosya (29.0 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/37_tartisma_randevu_gecikme/01_male_2.wav` | 4.9 sn |
| 2 | `hastane_diyaloglari/37_tartisma_randevu_gecikme/02_female_1.wav` | 5.4 sn |
| 3 | `hastane_diyaloglari/37_tartisma_randevu_gecikme/03_male_2.wav` | 4.2 sn |
| 4 | `hastane_diyaloglari/37_tartisma_randevu_gecikme/04_female_1.wav` | 5.0 sn |
| 5 | `hastane_diyaloglari/37_tartisma_randevu_gecikme/05_male_2.wav` | 4.3 sn |
| 6 | `hastane_diyaloglari/37_tartisma_randevu_gecikme/06_female_1.wav` | 5.1 sn |

### 38. `38_tartisma_ilac_hatasi` — 6 dosya (25.7 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/38_tartisma_ilac_hatasi/01_male_1.wav` | 3.9 sn |
| 2 | `hastane_diyaloglari/38_tartisma_ilac_hatasi/02_female_1.wav` | 4.9 sn |
| 3 | `hastane_diyaloglari/38_tartisma_ilac_hatasi/03_male_1.wav` | 3.3 sn |
| 4 | `hastane_diyaloglari/38_tartisma_ilac_hatasi/04_female_1.wav` | 5.4 sn |
| 5 | `hastane_diyaloglari/38_tartisma_ilac_hatasi/05_male_1.wav` | 4.5 sn |
| 6 | `hastane_diyaloglari/38_tartisma_ilac_hatasi/06_female_1.wav` | 3.8 sn |

### 39. `39_tartisma_ziyaret_saati` — 6 dosya (20.6 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/39_tartisma_ziyaret_saati/01_female_2.wav` | 3.4 sn |
| 2 | `hastane_diyaloglari/39_tartisma_ziyaret_saati/02_male_1.wav` | 3.5 sn |
| 3 | `hastane_diyaloglari/39_tartisma_ziyaret_saati/03_female_2.wav` | 3.0 sn |
| 4 | `hastane_diyaloglari/39_tartisma_ziyaret_saati/04_male_1.wav` | 3.8 sn |
| 5 | `hastane_diyaloglari/39_tartisma_ziyaret_saati/05_female_2.wav` | 1.8 sn |
| 6 | `hastane_diyaloglari/39_tartisma_ziyaret_saati/06_male_1.wav` | 5.0 sn |

### 40. `40_tartisma_fatura_itiraz` — 6 dosya (22.9 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/40_tartisma_fatura_itiraz/01_male_3.wav` | 3.5 sn |
| 2 | `hastane_diyaloglari/40_tartisma_fatura_itiraz/02_female_3.wav` | 4.6 sn |
| 3 | `hastane_diyaloglari/40_tartisma_fatura_itiraz/03_male_3.wav` | 2.9 sn |
| 4 | `hastane_diyaloglari/40_tartisma_fatura_itiraz/04_female_3.wav` | 5.1 sn |
| 5 | `hastane_diyaloglari/40_tartisma_fatura_itiraz/05_male_3.wav` | 2.3 sn |
| 6 | `hastane_diyaloglari/40_tartisma_fatura_itiraz/06_female_3.wav` | 4.4 sn |

### 41. `41_tartisma_oncelik_sirasi` — 6 dosya (24.1 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/41_tartisma_oncelik_sirasi/01_female_2.wav` | 3.8 sn |
| 2 | `hastane_diyaloglari/41_tartisma_oncelik_sirasi/02_female_1.wav` | 5.3 sn |
| 3 | `hastane_diyaloglari/41_tartisma_oncelik_sirasi/03_female_2.wav` | 3.0 sn |
| 4 | `hastane_diyaloglari/41_tartisma_oncelik_sirasi/04_female_1.wav` | 5.2 sn |
| 5 | `hastane_diyaloglari/41_tartisma_oncelik_sirasi/05_female_2.wav` | 3.4 sn |
| 6 | `hastane_diyaloglari/41_tartisma_oncelik_sirasi/06_female_1.wav` | 3.5 sn |

### 42. `42_tartisma_temizlik_gecikme` — 6 dosya (22.8 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/42_tartisma_temizlik_gecikme/01_male_1.wav` | 4.6 sn |
| 2 | `hastane_diyaloglari/42_tartisma_temizlik_gecikme/02_male_3.wav` | 3.4 sn |
| 3 | `hastane_diyaloglari/42_tartisma_temizlik_gecikme/03_male_1.wav` | 3.2 sn |
| 4 | `hastane_diyaloglari/42_tartisma_temizlik_gecikme/04_male_3.wav` | 4.4 sn |
| 5 | `hastane_diyaloglari/42_tartisma_temizlik_gecikme/05_male_1.wav` | 3.8 sn |
| 6 | `hastane_diyaloglari/42_tartisma_temizlik_gecikme/06_male_3.wav` | 3.4 sn |

### 43. `43_tartisma_vardiya_sorumlulugu` — 6 dosya (23.8 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/43_tartisma_vardiya_sorumlulugu/01_female_1.wav` | 4.2 sn |
| 2 | `hastane_diyaloglari/43_tartisma_vardiya_sorumlulugu/02_male_2.wav` | 3.4 sn |
| 3 | `hastane_diyaloglari/43_tartisma_vardiya_sorumlulugu/03_female_1.wav` | 3.4 sn |
| 4 | `hastane_diyaloglari/43_tartisma_vardiya_sorumlulugu/04_male_2.wav` | 4.5 sn |
| 5 | `hastane_diyaloglari/43_tartisma_vardiya_sorumlulugu/05_female_1.wav` | 4.1 sn |
| 6 | `hastane_diyaloglari/43_tartisma_vardiya_sorumlulugu/06_male_2.wav` | 4.2 sn |

### 44. `44_tartisma_hasta_yakini_bilgi` — 6 dosya (25.7 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/44_tartisma_hasta_yakini_bilgi/01_female_3.wav` | 4.6 sn |
| 2 | `hastane_diyaloglari/44_tartisma_hasta_yakini_bilgi/02_male_1.wav` | 4.5 sn |
| 3 | `hastane_diyaloglari/44_tartisma_hasta_yakini_bilgi/03_female_3.wav` | 4.9 sn |
| 4 | `hastane_diyaloglari/44_tartisma_hasta_yakini_bilgi/04_male_1.wav` | 5.4 sn |
| 5 | `hastane_diyaloglari/44_tartisma_hasta_yakini_bilgi/05_female_3.wav` | 3.4 sn |
| 6 | `hastane_diyaloglari/44_tartisma_hasta_yakini_bilgi/06_male_1.wav` | 3.0 sn |

### 45. `45_tartisma_malzeme_eksigi` — 6 dosya (23.9 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/45_tartisma_malzeme_eksigi/01_female_2.wav` | 3.2 sn |
| 2 | `hastane_diyaloglari/45_tartisma_malzeme_eksigi/02_male_2.wav` | 3.8 sn |
| 3 | `hastane_diyaloglari/45_tartisma_malzeme_eksigi/03_female_2.wav` | 2.9 sn |
| 4 | `hastane_diyaloglari/45_tartisma_malzeme_eksigi/04_male_2.wav` | 5.0 sn |
| 5 | `hastane_diyaloglari/45_tartisma_malzeme_eksigi/05_female_2.wav` | 3.0 sn |
| 6 | `hastane_diyaloglari/45_tartisma_malzeme_eksigi/06_male_2.wav` | 5.9 sn |

### 46. `46_tartisma_izin_vardiya` — 6 dosya (23.0 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/46_tartisma_izin_vardiya/01_male_3.wav` | 3.4 sn |
| 2 | `hastane_diyaloglari/46_tartisma_izin_vardiya/02_female_3.wav` | 3.7 sn |
| 3 | `hastane_diyaloglari/46_tartisma_izin_vardiya/03_male_3.wav` | 2.6 sn |
| 4 | `hastane_diyaloglari/46_tartisma_izin_vardiya/04_female_3.wav` | 5.8 sn |
| 5 | `hastane_diyaloglari/46_tartisma_izin_vardiya/05_male_3.wav` | 2.4 sn |
| 6 | `hastane_diyaloglari/46_tartisma_izin_vardiya/06_female_3.wav` | 5.2 sn |

### 47. `47_ozel_merve` — 1 dosya (5.0 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/47_ozel_merve/03_cevap_female_2.wav` | 5.0 sn |

### 48. `48_sert_diyalog_cift` — 11 dosya (32.4 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/48_sert_diyalog_cift/01_male_1.wav` | 1.9 sn |
| 2 | `hastane_diyaloglari/48_sert_diyalog_cift/02_female_2.wav` | 4.5 sn |
| 3 | `hastane_diyaloglari/48_sert_diyalog_cift/03_male_1.wav` | 3.0 sn |
| 4 | `hastane_diyaloglari/48_sert_diyalog_cift/04_female_2.wav` | 4.3 sn |
| 5 | `hastane_diyaloglari/48_sert_diyalog_cift/05_male_1.wav` | 2.6 sn |
| 6 | `hastane_diyaloglari/48_sert_diyalog_cift/06_female_2.wav` | 4.0 sn |
| 7 | `hastane_diyaloglari/48_sert_diyalog_cift/07_male_1.wav` | 1.8 sn |
| 8 | `hastane_diyaloglari/48_sert_diyalog_cift/08_female_2.wav` | 5.1 sn |
| 9 | `hastane_diyaloglari/48_sert_diyalog_cift/09_male_1.wav` | 3.0 sn |
| 10 | `hastane_diyaloglari/48_sert_diyalog_cift/10_female_2.wav` | 0.9 sn |
| 11 | `hastane_diyaloglari/48_sert_diyalog_cift/11_male_1.wav` | 1.3 sn |

### 49. `49_muayene_kabul` — 5 dosya (17.0 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/49_muayene_kabul/01_female_1.wav` | 2.4 sn |
| 2 | `hastane_diyaloglari/49_muayene_kabul/02_male_2.wav` | 3.4 sn |
| 3 | `hastane_diyaloglari/49_muayene_kabul/03_female_1.wav` | 3.0 sn |
| 4 | `hastane_diyaloglari/49_muayene_kabul/04_male_2.wav` | 3.0 sn |
| 5 | `hastane_diyaloglari/49_muayene_kabul/05_female_1.wav` | 5.3 sn |

### 50. `50_serum_takma` — 5 dosya (18.7 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/50_serum_takma/01_female_2.wav` | 4.7 sn |
| 2 | `hastane_diyaloglari/50_serum_takma/02_male_3.wav` | 2.6 sn |
| 3 | `hastane_diyaloglari/50_serum_takma/03_female_2.wav` | 4.9 sn |
| 4 | `hastane_diyaloglari/50_serum_takma/04_male_3.wav` | 1.4 sn |
| 5 | `hastane_diyaloglari/50_serum_takma/05_female_2.wav` | 5.1 sn |

### 51. `51_ameliyat_onam_formu` — 6 dosya (23.3 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/51_ameliyat_onam_formu/01_male_1.wav` | 3.1 sn |
| 2 | `hastane_diyaloglari/51_ameliyat_onam_formu/02_female_3.wav` | 4.0 sn |
| 3 | `hastane_diyaloglari/51_ameliyat_onam_formu/03_male_1.wav` | 4.7 sn |
| 4 | `hastane_diyaloglari/51_ameliyat_onam_formu/04_female_3.wav` | 3.6 sn |
| 5 | `hastane_diyaloglari/51_ameliyat_onam_formu/05_male_1.wav` | 5.0 sn |
| 6 | `hastane_diyaloglari/51_ameliyat_onam_formu/06_female_3.wav` | 2.8 sn |

### 52. `52_doktor_hemsire_ilac` — 5 dosya (17.0 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/52_doktor_hemsire_ilac/01_male_1.wav` | 3.6 sn |
| 2 | `hastane_diyaloglari/52_doktor_hemsire_ilac/02_female_1.wav` | 2.2 sn |
| 3 | `hastane_diyaloglari/52_doktor_hemsire_ilac/03_male_1.wav` | 4.2 sn |
| 4 | `hastane_diyaloglari/52_doktor_hemsire_ilac/04_female_1.wav` | 4.0 sn |
| 5 | `hastane_diyaloglari/52_doktor_hemsire_ilac/05_male_1.wav` | 3.0 sn |

### 53. `53_taburcu_odeme` — 5 dosya (18.1 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/53_taburcu_odeme/01_female_3.wav` | 4.7 sn |
| 2 | `hastane_diyaloglari/53_taburcu_odeme/02_male_2.wav` | 1.9 sn |
| 3 | `hastane_diyaloglari/53_taburcu_odeme/03_female_3.wav` | 3.5 sn |
| 4 | `hastane_diyaloglari/53_taburcu_odeme/04_male_2.wav` | 2.6 sn |
| 5 | `hastane_diyaloglari/53_taburcu_odeme/05_female_3.wav` | 5.4 sn |

### 54. `54_fizyo_seans` — 5 dosya (17.1 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/54_fizyo_seans/01_female_2.wav` | 4.6 sn |
| 2 | `hastane_diyaloglari/54_fizyo_seans/02_male_3.wav` | 3.0 sn |
| 3 | `hastane_diyaloglari/54_fizyo_seans/03_female_2.wav` | 3.8 sn |
| 4 | `hastane_diyaloglari/54_fizyo_seans/04_male_3.wav` | 1.8 sn |
| 5 | `hastane_diyaloglari/54_fizyo_seans/05_female_2.wav` | 3.8 sn |

### 55. `55_mr_bilgilendirme` — 5 dosya (20.0 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/55_mr_bilgilendirme/01_male_1.wav` | 3.0 sn |
| 2 | `hastane_diyaloglari/55_mr_bilgilendirme/02_female_3.wav` | 3.4 sn |
| 3 | `hastane_diyaloglari/55_mr_bilgilendirme/03_male_1.wav` | 5.8 sn |
| 4 | `hastane_diyaloglari/55_mr_bilgilendirme/04_female_3.wav` | 2.8 sn |
| 5 | `hastane_diyaloglari/55_mr_bilgilendirme/05_male_1.wav` | 5.1 sn |

### 56. `56_yenidogan_bilgisi` — 5 dosya (18.9 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/56_yenidogan_bilgisi/01_female_1.wav` | 5.3 sn |
| 2 | `hastane_diyaloglari/56_yenidogan_bilgisi/02_female_2.wav` | 2.5 sn |
| 3 | `hastane_diyaloglari/56_yenidogan_bilgisi/03_female_1.wav` | 4.5 sn |
| 4 | `hastane_diyaloglari/56_yenidogan_bilgisi/04_female_2.wav` | 2.0 sn |
| 5 | `hastane_diyaloglari/56_yenidogan_bilgisi/05_female_1.wav` | 4.7 sn |

### 57. `57_diyabet_egitimi` — 5 dosya (18.2 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/57_diyabet_egitimi/01_female_2.wav` | 4.2 sn |
| 2 | `hastane_diyaloglari/57_diyabet_egitimi/02_male_3.wav` | 2.9 sn |
| 3 | `hastane_diyaloglari/57_diyabet_egitimi/03_female_2.wav` | 4.6 sn |
| 4 | `hastane_diyaloglari/57_diyabet_egitimi/04_male_3.wav` | 2.4 sn |
| 5 | `hastane_diyaloglari/57_diyabet_egitimi/05_female_2.wav` | 4.1 sn |

### 58. `58_tansiyon_olcumu` — 5 dosya (18.2 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/58_tansiyon_olcumu/01_female_1.wav` | 3.0 sn |
| 2 | `hastane_diyaloglari/58_tansiyon_olcumu/02_male_2.wav` | 2.8 sn |
| 3 | `hastane_diyaloglari/58_tansiyon_olcumu/03_female_1.wav` | 4.8 sn |
| 4 | `hastane_diyaloglari/58_tansiyon_olcumu/04_male_2.wav` | 1.5 sn |
| 5 | `hastane_diyaloglari/58_tansiyon_olcumu/05_female_1.wav` | 6.1 sn |

### 59. `59_acil_kayit` — 5 dosya (14.9 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/59_acil_kayit/01_male_1.wav` | 3.1 sn |
| 2 | `hastane_diyaloglari/59_acil_kayit/02_female_3.wav` | 3.1 sn |
| 3 | `hastane_diyaloglari/59_acil_kayit/03_male_1.wav` | 2.2 sn |
| 4 | `hastane_diyaloglari/59_acil_kayit/04_female_3.wav` | 3.0 sn |
| 5 | `hastane_diyaloglari/59_acil_kayit/05_male_1.wav` | 3.5 sn |

### 60. `60_poliklinik_yonlendirme` — 5 dosya (16.5 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/60_poliklinik_yonlendirme/01_female_3.wav` | 3.8 sn |
| 2 | `hastane_diyaloglari/60_poliklinik_yonlendirme/02_male_3.wav` | 2.5 sn |
| 3 | `hastane_diyaloglari/60_poliklinik_yonlendirme/03_female_3.wav` | 4.8 sn |
| 4 | `hastane_diyaloglari/60_poliklinik_yonlendirme/04_male_3.wav` | 1.8 sn |
| 5 | `hastane_diyaloglari/60_poliklinik_yonlendirme/05_female_3.wav` | 3.7 sn |

### 61. `61_hasta_yakini_bekleme` — 5 dosya (17.0 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/61_hasta_yakini_bekleme/01_male_2.wav` | 3.4 sn |
| 2 | `hastane_diyaloglari/61_hasta_yakini_bekleme/02_female_1.wav` | 3.1 sn |
| 3 | `hastane_diyaloglari/61_hasta_yakini_bekleme/03_male_2.wav` | 2.3 sn |
| 4 | `hastane_diyaloglari/61_hasta_yakini_bekleme/04_female_1.wav` | 5.8 sn |
| 5 | `hastane_diyaloglari/61_hasta_yakini_bekleme/05_male_2.wav` | 2.4 sn |

### 62. `62_yemek_servisi` — 5 dosya (13.3 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/62_yemek_servisi/01_female_2.wav` | 2.4 sn |
| 2 | `hastane_diyaloglari/62_yemek_servisi/02_male_3.wav` | 2.6 sn |
| 3 | `hastane_diyaloglari/62_yemek_servisi/03_female_2.wav` | 3.5 sn |
| 4 | `hastane_diyaloglari/62_yemek_servisi/04_male_3.wav` | 1.6 sn |
| 5 | `hastane_diyaloglari/62_yemek_servisi/05_female_2.wav` | 3.1 sn |

### 63. `63_enabiz_kaydi` — 5 dosya (19.6 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/63_enabiz_kaydi/01_female_3.wav` | 4.2 sn |
| 2 | `hastane_diyaloglari/63_enabiz_kaydi/02_male_2.wav` | 3.0 sn |
| 3 | `hastane_diyaloglari/63_enabiz_kaydi/03_female_3.wav` | 4.3 sn |
| 4 | `hastane_diyaloglari/63_enabiz_kaydi/04_male_2.wav` | 2.4 sn |
| 5 | `hastane_diyaloglari/63_enabiz_kaydi/05_female_3.wav` | 5.7 sn |

### 64. `64_doktor_mesai_devri` — 5 dosya (17.3 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/64_doktor_mesai_devri/01_male_1.wav` | 3.6 sn |
| 2 | `hastane_diyaloglari/64_doktor_mesai_devri/02_male_2.wav` | 2.4 sn |
| 3 | `hastane_diyaloglari/64_doktor_mesai_devri/03_male_1.wav` | 4.9 sn |
| 4 | `hastane_diyaloglari/64_doktor_mesai_devri/04_male_2.wav` | 3.0 sn |
| 5 | `hastane_diyaloglari/64_doktor_mesai_devri/05_male_1.wav` | 3.4 sn |

### 65. `65_stajyer_oryantasyon` — 5 dosya (17.6 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/65_stajyer_oryantasyon/01_female_1.wav` | 3.8 sn |
| 2 | `hastane_diyaloglari/65_stajyer_oryantasyon/02_male_3.wav` | 2.8 sn |
| 3 | `hastane_diyaloglari/65_stajyer_oryantasyon/03_female_1.wav` | 4.6 sn |
| 4 | `hastane_diyaloglari/65_stajyer_oryantasyon/04_male_3.wav` | 2.1 sn |
| 5 | `hastane_diyaloglari/65_stajyer_oryantasyon/05_female_1.wav` | 4.3 sn |

### 66. `66_laboratuvar_ornek` — 5 dosya (16.3 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/66_laboratuvar_ornek/01_female_2.wav` | 3.5 sn |
| 2 | `hastane_diyaloglari/66_laboratuvar_ornek/02_male_1.wav` | 3.7 sn |
| 3 | `hastane_diyaloglari/66_laboratuvar_ornek/03_female_2.wav` | 1.8 sn |
| 4 | `hastane_diyaloglari/66_laboratuvar_ornek/04_male_1.wav` | 3.1 sn |
| 5 | `hastane_diyaloglari/66_laboratuvar_ornek/05_female_2.wav` | 4.2 sn |

### 67. `67_psikiyatri_randevu` — 5 dosya (17.4 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/67_psikiyatri_randevu/01_female_3.wav` | 3.6 sn |
| 2 | `hastane_diyaloglari/67_psikiyatri_randevu/02_male_2.wav` | 2.5 sn |
| 3 | `hastane_diyaloglari/67_psikiyatri_randevu/03_female_3.wav` | 5.4 sn |
| 4 | `hastane_diyaloglari/67_psikiyatri_randevu/04_male_2.wav` | 1.8 sn |
| 5 | `hastane_diyaloglari/67_psikiyatri_randevu/05_female_3.wav` | 4.1 sn |

### 68. `68_ortopedi_alci` — 5 dosya (14.7 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/68_ortopedi_alci/01_male_1.wav` | 3.1 sn |
| 2 | `hastane_diyaloglari/68_ortopedi_alci/02_female_2.wav` | 1.8 sn |
| 3 | `hastane_diyaloglari/68_ortopedi_alci/03_male_1.wav` | 4.6 sn |
| 4 | `hastane_diyaloglari/68_ortopedi_alci/04_female_2.wav` | 1.7 sn |
| 5 | `hastane_diyaloglari/68_ortopedi_alci/05_male_1.wav` | 3.4 sn |

### 69. `69_kbb_muayene` — 5 dosya (15.8 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/69_kbb_muayene/01_male_2.wav` | 2.6 sn |
| 2 | `hastane_diyaloglari/69_kbb_muayene/02_female_3.wav` | 3.0 sn |
| 3 | `hastane_diyaloglari/69_kbb_muayene/03_male_2.wav` | 1.4 sn |
| 4 | `hastane_diyaloglari/69_kbb_muayene/04_female_3.wav` | 2.2 sn |
| 5 | `hastane_diyaloglari/69_kbb_muayene/05_male_2.wav` | 6.5 sn |

### 70. `70_eczane_stok` — 5 dosya (17.4 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/70_eczane_stok/01_female_1.wav` | 3.8 sn |
| 2 | `hastane_diyaloglari/70_eczane_stok/02_male_3.wav` | 2.2 sn |
| 3 | `hastane_diyaloglari/70_eczane_stok/03_female_1.wav` | 4.0 sn |
| 4 | `hastane_diyaloglari/70_eczane_stok/04_male_3.wav` | 2.8 sn |
| 5 | `hastane_diyaloglari/70_eczane_stok/05_female_1.wav` | 4.6 sn |

### 71. `71_hasta_nakli_sedye` — 5 dosya (15.0 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/71_hasta_nakli_sedye/01_male_2.wav` | 3.8 sn |
| 2 | `hastane_diyaloglari/71_hasta_nakli_sedye/02_female_1.wav` | 3.1 sn |
| 3 | `hastane_diyaloglari/71_hasta_nakli_sedye/03_male_2.wav` | 2.1 sn |
| 4 | `hastane_diyaloglari/71_hasta_nakli_sedye/04_female_1.wav` | 2.7 sn |
| 5 | `hastane_diyaloglari/71_hasta_nakli_sedye/05_male_2.wav` | 3.4 sn |

### 72. `72_nobet_cizelgesi` — 5 dosya (17.7 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/72_nobet_cizelgesi/01_female_3.wav` | 3.8 sn |
| 2 | `hastane_diyaloglari/72_nobet_cizelgesi/02_male_2.wav` | 3.3 sn |
| 3 | `hastane_diyaloglari/72_nobet_cizelgesi/03_female_3.wav` | 5.1 sn |
| 4 | `hastane_diyaloglari/72_nobet_cizelgesi/04_male_2.wav` | 2.8 sn |
| 5 | `hastane_diyaloglari/72_nobet_cizelgesi/05_female_3.wav` | 2.7 sn |

### 73. `73_ameliyathane_hazirlik` — 5 dosya (12.9 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/73_ameliyathane_hazirlik/01_female_1.wav` | 2.2 sn |
| 2 | `hastane_diyaloglari/73_ameliyathane_hazirlik/02_male_1.wav` | 3.3 sn |
| 3 | `hastane_diyaloglari/73_ameliyathane_hazirlik/03_female_1.wav` | 2.3 sn |
| 4 | `hastane_diyaloglari/73_ameliyathane_hazirlik/04_male_1.wav` | 2.8 sn |
| 5 | `hastane_diyaloglari/73_ameliyathane_hazirlik/05_female_1.wav` | 2.2 sn |

### 74. `74_kan_transfuzyonu_onayi` — 5 dosya (17.3 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/74_kan_transfuzyonu_onayi/01_male_1.wav` | 3.3 sn |
| 2 | `hastane_diyaloglari/74_kan_transfuzyonu_onayi/02_female_2.wav` | 2.2 sn |
| 3 | `hastane_diyaloglari/74_kan_transfuzyonu_onayi/03_male_1.wav` | 5.8 sn |
| 4 | `hastane_diyaloglari/74_kan_transfuzyonu_onayi/04_female_2.wav` | 1.4 sn |
| 5 | `hastane_diyaloglari/74_kan_transfuzyonu_onayi/05_male_1.wav` | 4.6 sn |

### 75. `75_dis_protez_randevu` — 5 dosya (15.0 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/75_dis_protez_randevu/01_female_3.wav` | 3.3 sn |
| 2 | `hastane_diyaloglari/75_dis_protez_randevu/02_male_3.wav` | 2.2 sn |
| 3 | `hastane_diyaloglari/75_dis_protez_randevu/03_female_3.wav` | 3.7 sn |
| 4 | `hastane_diyaloglari/75_dis_protez_randevu/04_male_3.wav` | 2.0 sn |
| 5 | `hastane_diyaloglari/75_dis_protez_randevu/05_female_3.wav` | 3.8 sn |

### 76. `76_hasta_memnuniyet_anketi` — 5 dosya (17.8 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/76_hasta_memnuniyet_anketi/01_female_1.wav` | 3.8 sn |
| 2 | `hastane_diyaloglari/76_hasta_memnuniyet_anketi/02_male_2.wav` | 2.6 sn |
| 3 | `hastane_diyaloglari/76_hasta_memnuniyet_anketi/03_female_1.wav` | 3.0 sn |
| 4 | `hastane_diyaloglari/76_hasta_memnuniyet_anketi/04_male_2.wav` | 4.9 sn |
| 5 | `hastane_diyaloglari/76_hasta_memnuniyet_anketi/05_female_1.wav` | 3.5 sn |

### 77. `77_recete_kontrol` — 5 dosya (16.5 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/77_recete_kontrol/01_female_2.wav` | 3.4 sn |
| 2 | `hastane_diyaloglari/77_recete_kontrol/02_male_1.wav` | 1.7 sn |
| 3 | `hastane_diyaloglari/77_recete_kontrol/03_female_2.wav` | 3.4 sn |
| 4 | `hastane_diyaloglari/77_recete_kontrol/04_male_1.wav` | 4.6 sn |
| 5 | `hastane_diyaloglari/77_recete_kontrol/05_female_2.wav` | 3.4 sn |

### 78. `78_oda_degisikligi` — 5 dosya (16.9 sn)

| Sıra | Dosya yolu | Süre |
|---:|---|---:|
| 1 | `hastane_diyaloglari/78_oda_degisikligi/01_female_1.wav` | 5.0 sn |
| 2 | `hastane_diyaloglari/78_oda_degisikligi/02_male_3.wav` | 2.0 sn |
| 3 | `hastane_diyaloglari/78_oda_degisikligi/03_female_1.wav` | 4.6 sn |
| 4 | `hastane_diyaloglari/78_oda_degisikligi/04_male_3.wav` | 2.2 sn |
| 5 | `hastane_diyaloglari/78_oda_degisikligi/05_female_1.wav` | 3.1 sn |

## 9. Kod doğrulaması

- `allOfficeAudio` = 51 dosya (klasördeki wav'lardan `duvar_saati.wav` kaldırıldı; kalan tüm wav'lar tam).
- `ANONS_WAVS` = 13 dosya; `VOICE_WAVS` = `allVoiceWavs` = 68 dosya.
- `scenarioFilesList()` = 78 senaryo / 435 wav (manifest_files.json + dialogue_manifest.js birleşik, id ve dosya bazında tekilleştirilmiş; 47_ozel_merve ve 48_sert_diyalog_cift dahil).
- `makeShuffleBag` dört ayrı torba için kullanılır: anons (13), diyalog senaryosu (78), f_/m_ (68), arka plan (51; `duvar_saati.wav` kaldırıldı).
- `node --check app.js` temizdir.
