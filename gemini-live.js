(() => {
  const btn = document.getElementById('gemini-live-btn');
  if (!btn) return;
  let timer = null, busy = false;
  const status = (t) => { const s=btn.querySelector('span'); if(s) s.textContent=t; };
  const DEFAULT_GEMINI_KEY = '';
  function getKey() { return DEFAULT_GEMINI_KEY || localStorage.getItem('gemini_live_key') || ''; }
  function askKey(){ let k=prompt('Gemini API anahtarı gir:')||''; k=k.trim(); if(k) localStorage.setItem('gemini_live_key',k); return getKey(); }
  function clearKey(){ localStorage.removeItem('gemini_live_key'); }
  function pickTwo(){ const st=((window.__kng&&window.__kng.staff)||[]).filter(s=>!s.boarded); if(st.length<2) return null; let a=st[Math.floor(Math.random()*st.length)], b=st[Math.floor(Math.random()*st.length)]; if(b===a) b=st.find(x=>x!==a); return a&&b&&a!==b?[a,b]:null; }
  function showLine(s,text,ms=5000){ if(!s) return; s.bubble={text:String(text).slice(0,180), until:performance.now()+ms}; window.__speechBusyUntil=Math.max(window.__speechBusyUntil||0, performance.now()+ms); }

  function isFemaleSpeaker(speaker){ const id=(speaker&&(speaker.id||''))||''; return speaker?((speaker.gender==='f')||/aylin|selin|deniz|elif|ipek|zeynep|melis|merve|ceren|gizem|dilara|buse|hatice/i.test(id)):false; }
  function geminiVoiceName(speaker){ return isFemaleSpeaker(speaker) ? 'Kore' : 'Puck'; }
  function b64ToBytes(b64){ const bin=atob(b64); const out=new Uint8Array(bin.length); for(let i=0;i<bin.length;i++) out[i]=bin.charCodeAt(i); return out; }
  async function playPcmBase64(b64, mime){
    const m = /rate=(\d+)/.exec(mime||'');
    const sampleRate = m ? parseInt(m[1],10) : 24000;
    const bytes = b64ToBytes(b64);
    const pcm16 = new Int16Array(bytes.buffer, bytes.byteOffset, Math.floor(bytes.byteLength/2));
    const ctxA = new (window.AudioContext||window.webkitAudioContext)({sampleRate});
    const buf = ctxA.createBuffer(1, pcm16.length, sampleRate);
    const ch = buf.getChannelData(0);
    for(let i=0;i<pcm16.length;i++) ch[i]=pcm16[i]/32768;
    const src = ctxA.createBufferSource(); src.buffer=buf; src.connect(ctxA.destination); src.start();
    await new Promise(r=>{ src.onended=()=>{ ctxA.close().catch(()=>{}); r(); }; setTimeout(()=>{ try{ctxA.close();}catch{} r(); }, 15000); });
  }
  async function playInlineAudio(part){
    const mime = part.inlineData.mimeType || 'audio/wav';
    const b64 = part.inlineData.data;
    if(/audio\/L16|pcm/i.test(mime)){
      await playPcmBase64(b64, mime);
      return;
    }
    const src = 'data:' + mime + ';base64,' + b64;
    await new Promise((resolve)=>{ const a=new Audio(src); a.onended=resolve; a.onerror=resolve; a.play().catch(resolve); setTimeout(resolve,15000); });
  }
  async function speakTR(text,speaker){
    const key=getKey(); if(!key){ console.warn('Gemini TTS: API key yok'); return; }
    const voice=geminiVoiceName(speaker);
    const models = ['gemini-3.6-flash'];
    let lastErr = '';
    for(const model of models){
      try{
        const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+model+':generateContent?key='+encodeURIComponent(key),{
          method:'POST', headers:{'Content-Type':'application/json'},
          body: JSON.stringify({ contents:[{parts:[{text:String(text)}]}], generationConfig:{ responseModalities:['AUDIO'], speechConfig:{ voiceConfig:{ prebuiltVoiceConfig:{ voiceName: voice } } } } })
        });
        const data = await res.json().catch(()=>null);
        if(!res.ok){ lastErr = model+': '+(data?.error?.message || res.status); continue; }
        const part = (((data?.candidates||[])[0]||{}).content||{}).parts?.find(p=>p.inlineData && p.inlineData.data);
        if(!part){ lastErr = model+': ses verisi yok'; continue; }
        await playInlineAudio(part);
        return;
      }catch(e){ lastErr = model+': '+(e&&e.message||e); console.warn('Gemini TTS hata', model, e); }
    }
    if(lastErr) { console.warn('Gemini TTS başarısız:', lastErr); status('Ses hatası'); setTimeout(()=>status('Canlı Diyalog ●'),1500); }
  }

  const scripts = [
    {t:'Poliklinik',l:[['A','Günaydın, hoş geldiniz. Şikâyetiniz nedir?'],['B','Boğazım ağrıyor, hafif ateşim var.'],['A','Ateşiniz kaç dereceydi?'],['B','Dün akşam 37,8di.'],['A','Viral enfeksiyon olabilir, bol sıvı ve dinlenme öneriyorum.'],['B','Teşekkür ederim.']]},
    {t:'Kayıt',l:[['A','Günaydın, randevunuz var mı?'],['B','Yok, ilk kez geliyorum.'],['A','Kimlik ve SGK kartınızı alayım.'],['B','Buyurun.'],['A','Nöroloji için 14:30 uygun.'],['B','Teşekkür ederim.']]},
    {t:'Vezne',l:[['A','Muayene ücreti 250 lira.'],['B','Kartla ödeyebilir miyim?'],['A','Tabii, fişinizi kesiyorum.'],['B','Teşekkürler.']]},
    {t:'Triaj',l:[['A','Ateş ve tansiyon ölçüyorum.'],['B','Başım da dönüyor.'],['A','Tansiyon biraz düşük, doktor değerlendirecek.'],['B','Tamam.']]},
    {t:'Acil',l:[['A','Nefes darlığı ne zaman başladı?'],['B','Bir saat önce.'],['A','Hemen EKG çekiyoruz.'],['B','Tamam doktor bey.']]},
    {t:'Nöroloji',l:[['A','Baş ağrısı ne sıklıkla oluyor?'],['B','Haftada iki üç kez.'],['A','MR planlayalım.'],['B','Anladım.']]},
    {t:'Grip',l:[['A','Bu hafta grip vakaları artmış.'],['B','Evet acil kalabalık.'],['A','Maske ve hijyen hatırlatalım.'],['B','Tamam.']]},
    {t:'Kantin',l:[['A','Mola iyi geldi, çay da güzelmiş.'],['B','Evet, 15 dakika yetiyor.'],['A','Sonra tekrar nöbet.'],['B','Hadi kolay gelsin.']]},
    {t:'Vezne2',l:[['A','Fişinizi aldınız mı?'],['B','Henüz almadım.'],['A','Buyurun, makbuzunuz hazır.'],['B','Sağ olun.']]},
    {t:'Eczane',l:[['A','Bu ilacı tok karnına alın.'],['B','Günde kaç kere?'],['A','Günde iki kere, 12 saat arayla.'],['B','Tamam not aldım.']]},
    {t:'Randevu',l:[['A','Yarın için boş randevu var mı?'],['B','Sabah 09:30 uygun.'],['A','Onu ayıralım lütfen.'],['B','Ayırdım, SMS gelecek.']]},
    {t:'Laboratuvar',l:[['A','Kan tahlili sonuçları çıktı mı?'],['B','Evet, sisteme düştü.'],['A','Doktor bey bakacak şimdi.'],['B','Bekliyorum.']]},
    {t:'Radyoloji',l:[['A','MR için aç kalmanız gerekiyor mu?'],['B','Hayır, bu çekim için gerek yok.'],['A','Ne kadar sürer?'],['B','Yaklaşık 20 dakika.']]},
    {t:'Fizyoterapi',l:[['A','Bel ağrısı için egzersiz gösterdim.'],['B','Günde kaç tekrar yapayım?'],['A','Günde iki kez, 10 tekrar.'],['B','Tamam uygulayacağım.']]},
    {t:'Psikiyatri',l:[['A','Uyku düzeniniz nasıl?'],['B','Son günlerde geç uyuyorum.'],['A','Uyku hijyeni için öneriler vereceğim.'],['B','Dinliyorum.']]},
    {t:'Danışma',l:[['A','Nöroloji katı neresi?'],['B','Koridorun sonundaki odaya gidin.'],['A','Teşekkür ederim.'],['B','Rica ederim, geçmiş olsun.']]},
    {t:'Taburcu',l:[['A','Taburcu oldunuz, kontrole 1 hafta sonra gelin.'],['B','İlaçlarımı düzenli kullanayım mı?'],['A','Evet, reçetedeki saatlere uyun.'],['B','Tamam.']]},
    {t:'Hemşire',l:[['A','Serum bitti, çıkarıyorum.'],['B','Kolum biraz ağrıdı.'],['A','Normal, kısa sürede geçer.'],['B','Teşekkürler.']]},
    {t:'Güvenlik',l:[['A','Acil girişini açık tutalım.'],['B','Tamam, yönlendirme yapıyorum.'],['A','Ambulans geliyor.'],['B','Yolu açtım.']]},
    {t:'Yönetim',l:[['A','Bugünkü hasta sayısı yüksek.'],['B','Ek personel çağırabiliriz.'],['A','Nöbet listesini güncelle.'],['B','Hemen yapıyorum.']]},
    {t:'Temizlik',l:[['A','Bekleme alanı dezenfekte edildi.'],['B','Kantin de sıra bekliyor.'],['A','Mola bitince oraya geçeceğim.'],['B','Süper, teşekkürler.']]},
    {t:'Çocuk',l:[['A','Aşı sonrası 10 dakika bekleyelim.'],['B','Canım acıyacak mı?'],['A','Çok az sürecek, cesursun.'],['B','Tamam.']]},
    {t:'Kardiyoloji',l:[['A','Tansiyonunuzu evde ölçüyor musunuz?'],['B','Ara sıra ölçüyorum.'],['A','Günlük kayıt tutun lütfen.'],['B','Tamam doktorum.']]},
    {t:'Diyet',l:[['A','Tuz tüketimini azaltmalısınız.'],['B','Ekmekten de mi?'],['A','Mümkünse azaltın, bol su için.'],['B','Anladım.']]},
    {t:'Alerji',l:[['A','Mevsimsel alerjiniz tetiklenmiş.'],['B','Sürekli hapşırıyorum.'],['A','Antihistaminik başlayalım.'],['B','İyi olur.']]},
    {t:'CovidGrip',l:[['A','Son günlerde vakalar yükselişte.'],['B','Maske zorunlu mu?'],['A','Hastanede öneriyoruz.'],['B','Tamam takarım.']]},
    {t:'Rapor',l:[['A','Rapor için muayene gerekiyor.'],['B','Kaç gün istirahat yazılır?'],['A','Durumunuza göre karar vereceğim.'],['B','Bekliyorum.']]},
    {t:'Fatura',l:[['A','Faturada eksik kalem var mı?'],['B','Bir tetkik görünmüyor.'],['A','Sistemden kontrol ediyorum.'],['B','Teşekkür ederim.']]},
    {t:'GeceNobet',l:[['A','Gece nöbeti sakin geçiyor.'],['B','Acilde iki hasta var.'],['A','Gerekirse destek isterim.'],['B','Tamam buradayım.']]},
    {t:'Bekleme',l:[['A','Sıram ne zaman gelir?'],['B','Önünüzde iki hasta var.'],['A','Tahminen kaç dakika?'],['B','Yaklaşık 15 dakika.']]},
    {t:'Vezne3',l:[['A','Fark ücreti 80 lira çıktı.'],['B','Neden fark oluştu?'],['A','SGK kapsamı dışında bir tetkik var.'],['B','Anladım, ödüyorum.']]},
    {t:'MolaSohbet',l:[['A','Mola saati geldi mi?'],['B','Evet, 5 kişilik grup gidiyoruz.'],['A','Kantinde yer var.'],['B','Güzel, çay alalım.']]},
    {t:'Temizlik2',l:[['A','Koridorlar ıslak, dikkat edin.'],['B','Tamam, uyarı koydum.'],['A','Birazdan kurur.'],['B','Sağ ol.']]}
  ];

  async function playScript(script,a,b){
    for(const [who,text] of script.l){
      if(!timer) break;
      const speaker = who==='A'?a:b;
      showLine(speaker,text,6000);
      await speakTR(text,speaker);
      await new Promise(r=>setTimeout(r,300));
    }
  }

  async function geminiDialogue(){
    if(window.__speechBusyUntil && performance.now() < window.__speechBusyUntil) return;
    const key=getKey();
    const pair=pickTwo(); if(!pair) return;
    const [a,b]=pair;
    if(!key){ await playScript(scripts[Math.floor(Math.random()*scripts.length)],a,b); return; }
    try{
      busy=true; status('Diyalog Üretiliyor...');
      const prompt = 'MT Beyin Hastanesi için Türkçe kısa karşılıklı diyalog yaz (4-6 satır). Format: A: ... / B: ... Konu: ' + scripts[Math.floor(Math.random()*scripts.length)].t + '.';
      const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key='+encodeURIComponent(key),{
        method:'POST', headers:{'Content-Type':'application/json'},
        body: JSON.stringify({contents:[{parts:[{text:prompt}]}], generationConfig:{temperature:0.9,maxOutputTokens:220}})
      });
      const data = await res.json();
      const text = (((data.candidates||[])[0]||{}).content||{}).parts?.map(p=>p.text).join('\n') || '';
      const lines = text.split(/\n+/).map(x=>x.trim()).filter(Boolean).slice(0,6).map(line=>{ const m=line.match(/^(A|B)\s*[:\-]\s*(.*)$/i); return [m?m[1].toUpperCase():'A', m?m[2]:line]; });
      if(lines.length) await playScript({l:lines},a,b);
      else await playScript(scripts[Math.floor(Math.random()*scripts.length)],a,b);
      status('Canlı Diyalog ●');
    }catch(e){ console.warn(e); await playScript(scripts[Math.floor(Math.random()*scripts.length)],a,b); status('Canlı Diyalog ●'); }
    finally{ busy=false; }
  }

  function start(auto=false){ if(!auto) askKey(); status('Canlı Diyalog ●'); btn.classList.add('active'); geminiDialogue(); timer=setInterval(()=>{ if(!busy) geminiDialogue(); }, 12000); }
  function stop(){ if(timer) clearInterval(timer); timer=null; busy=false; status('Canlı Diyalog'); btn.classList.remove('active'); }
  btn.addEventListener('click', ()=>{ if(timer) stop(); else start(false); });
  btn.addEventListener('contextmenu', (e)=>{ e.preventDefault(); if(confirm('Gemini API anahtarı silinsin mi?')){ clearKey(); alert('Silindi.'); } });
  window.__kngSpeak = async (text, speaker) => { try { await speakTR(text, speaker); } catch(e){ console.warn(e); } };
  setTimeout(()=>{ if(!timer) start(true); }, 3000);
})();