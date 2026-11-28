// Oyuncu telefonu: moderatöre bağlanır, tuş durumunu gönderir, durum mesajlarını gösterir.
(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const params = new URLSearchParams(location.search);

  const nameInput = $('name');
  const joinError = $('joinError');
  const joinBtn = $('joinBtn');

  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* gizli mod */ } },
  };

  // Oyuncular sadece QR ile katılır: oda kodu QR'daki adresten gelir
  const roomFromUrl = (params.get('room') || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  // Karakter seçimi
  const CHARS = QUIZ.CHARACTERS;
  let charIndex = Math.max(0, CHARS.findIndex((c) => c.id === store.get('quiz-char')));
  const spriteUrl = (id) => `assets/sprites/${id}/front_idle.png`;

  function buildGrid() {
    const grid = $('charGrid');
    grid.replaceChildren();
    CHARS.forEach((c, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'char-tile';
      b.setAttribute('role', 'option');
      b.setAttribute('aria-label', c.name);
      b.innerHTML = `<img src="${spriteUrl(c.id)}" alt="">`;
      b.addEventListener('click', () => { charIndex = i; updateSelection(); });
      grid.appendChild(b);
    });
    updateSelection();
  }
  function updateSelection() {
    document.querySelectorAll('.char-tile').forEach((t, i) => {
      t.classList.toggle('selected', i === charIndex);
      t.setAttribute('aria-selected', String(i === charIndex));
    });
    $('charName').textContent = CHARS[charIndex].name;
  }
  function showStep(id) {
    for (const sid of ['select', 'join']) $(sid).hidden = sid !== id;
  }
  $('pickBtn').addEventListener('click', () => {
    store.set('quiz-char', CHARS[charIndex].id);
    $('preview').src = spriteUrl(CHARS[charIndex].id);
    showStep('join');
    nameInput.focus();
  });
  $('backBtn').addEventListener('click', () => showStep('select'));

  // Bazı uygulama içi tarayıcılarda (QR okuyucu uygulamaları vb.) WebRTC yoktur
  const rtcOk = typeof window.RTCPeerConnection === 'function';
  if (!rtcOk) {
    joinError.textContent = 'Bu tarayıcı oyunu desteklemiyor. Bağlantıyı Chrome veya Safari\'de aç (sağ üst menü → "Tarayıcıda aç").';
    joinBtn.disabled = true;
  }

  if (roomFromUrl.length === QUIZ.ROOM_LEN) {
    nameInput.value = store.get('quiz-name') || '';
    buildGrid();
    showStep('select');
  } else {
    $('noroom').hidden = false;
  }

  // Aynı odaya yeniden bağlanınca puanın korunsun diye kalıcı bir kimlik
  let token = store.get('quiz-token');
  if (!token) {
    token = Math.random().toString(36).slice(2) + Date.now().toString(36);
    store.set('quiz-token', token);
  }

  let peer = null;
  let conn = null;
  let room = '';
  let myName = '';
  let lastStatusAt = 0;
  let joined = false;
  let reconnecting = false;
  let replaced = false;
  const input = { x: 0, j: false };   // x: analog çubuk -1..1, j: zıpla

  // ---------------------------------------------------------------------------
  // Bağlantı
  // ---------------------------------------------------------------------------
  $('joinForm').addEventListener('submit', (e) => {
    e.preventDefault();
    room = roomFromUrl;
    myName = nameInput.value.trim();
    if (!myName) { joinError.textContent = 'Adını yaz.'; return; }
    goLandscape();
    store.set('quiz-name', myName);
    joinError.textContent = '';
    joinBtn.disabled = true;
    joinBtn.textContent = 'BAĞLANIYOR...';
    // Sunucu ya da oda hiç cevap vermezse sonsuza kadar bekleme
    clearTimeout(joinTimer);
    joinTimer = setTimeout(() => {
      if (!joined) fail('Bağlanılamadı. İnternet bağlantını kontrol edip tekrar dene (okul/şirket ağı engelliyor olabilir).');
    }, 20000);
    connect();
  });
  let joinTimer = 0;

  // Bağlantı iki parçadan oluşur:
  //  1) PeerJS eşleştirme sunucusu (sadece bağlantıyı kurmak için gerekir, ara ara kopabilir)
  //  2) Moderatörle doğrudan oyun bağlantısı (asıl veri burada akar)
  // Sunucu koparsa oyun bağlantısına dokunmadan sunucuya sessizce yeniden bağlanılır.
  // Oyun bağlantısı koparsa artan aralıklarla yeniden denenir; bir deneme bitmeden yenisi başlamaz.
  // Bağlantı kaydı: kopmaların sebebini görmek için üstteki POWER şeridine dokun
  const netLog = [];
  try { netLog.push(...JSON.parse(sessionStorage.getItem('quiz-netlog') || '[]').slice(-20)); } catch (e) { /* yok */ }
  function note(msg) {
    netLog.push(new Date().toTimeString().slice(0, 8) + ' ' + msg);
    if (netLog.length > 40) netLog.shift();
    try { sessionStorage.setItem('quiz-netlog', JSON.stringify(netLog)); } catch (e) { /* yok */ }
    if (logBox && !logBox.hidden) drawLog();
    lastReason = msg;
  }
  let lastReason = '';
  let logBox = null;
  function drawLog() {
    logBox.textContent = 'BAĞLANTI KAYDI (kapatmak için dokun)\n' +
      `bağlantı: ${lastLink || '?'} · gecikme: ${lastPing == null ? '?' : lastPing + ' ms'} · hızlı kanal: ${fastOk ? 'açık' : 'yok'} · deneme: ${attempt}\n` +
      `${navigator.userAgent.replace(/\) .*/, ')').slice(0, 90)}\n\n` + netLog.slice(-18).join('\n');
  }
  let lastLink = null, lastPing = null;
  document.querySelector('.bezel-top').addEventListener('click', () => {
    if (!logBox) {
      logBox = document.createElement('pre');
      logBox.id = 'netlog';
      logBox.addEventListener('click', () => { logBox.hidden = true; });
      document.body.appendChild(logBox);
      logBox.hidden = true;
    }
    logBox.hidden = !logBox.hidden;
    if (!logBox.hidden) drawLog();
  });
  window.addEventListener('offline', () => note('telefonun interneti kesildi'));
  window.addEventListener('online', () => note('telefonun interneti geri geldi'));
  document.addEventListener('visibilitychange', () => { if (joined) note(document.visibilityState === 'visible' ? 'ekran geri geldi' : 'ekran arka plana gitti / kilitlendi'); });

  let pending = null;      // kurulmakta olan oyun bağlantısı
  let retryTimer = 0;
  let attempt = 0;         // art arda başarısız deneme
  let sigAttempt = 0;
  const live = () => !!(conn && conn.open);

  function connect() {
    if (peer && !peer.destroyed) {
      if (peer.open) openConn();
      else if (peer.disconnected) { try { peer.reconnect(); } catch (e) { /* bekle */ } }
      return;
    }
    const pr = new Peer(undefined, QUIZ.peerOptions());
    peer = pr;
    pr.on('open', () => {
      if (pr !== peer) return;
      sigAttempt = 0;
      // Sunucuya yeniden bağlanınca da 'open' gelir: çalışan oyun bağlantısını bozma
      if (!live() && !pending) openConn();
    });
    pr.on('error', (err) => {
      if (pr !== peer) return;
      if (!joined) {
        if (err.type === 'peer-unavailable') fail('Bu kodla açık bir oda bulunamadı.');
        else if (err.type !== 'network' && err.type !== 'disconnected') fail('Bağlantı hatası (' + err.type + ').');
        return;
      }
      // Oyun sırasında sunucu hataları oyun bağlantısını ilgilendirmez; sadece bağlantı yoksa yeniden dene
      if (err.type === 'peer-unavailable' && pending) { abandonPending(); }
      note('sunucu hatası: ' + err.type);
      if (!live() && !pending) scheduleReconnect();
    });
    pr.on('disconnected', () => {
      if (pr !== peer || pr.destroyed) return;
      if (joined) note('eşleştirme sunucusu koptu (oyun sürer)');
      const delay = Math.min(1000 * 2 ** sigAttempt, 10000);
      sigAttempt++;
      setTimeout(() => {
        if (pr !== peer || pr.destroyed || !pr.disconnected) return;
        try { pr.reconnect(); } catch (e) { /* tekrar denenir */ }
      }, delay);
    });
  }

  // PeerJS bazen sunucuya yeniden bağlanırken olay vermeden takılır: 20 sn'den uzun sürerse yeniden başlat
  let sigStuck = 0;
  setInterval(() => {
    if (!joined || !peer || peer.destroyed) return;
    if (!peer.open && !peer.disconnected) {
      sigStuck += 5;
      if (sigStuck >= 20) { sigStuck = 0; try { peer.disconnect(); } catch (e) { /* yok */ } }
    } else sigStuck = 0;
  }, 5000);

  function abandonPending() {
    const c = pending;
    pending = null;
    if (c) { try { c.close(); } catch (e) { /* yok */ } }
  }

  function openConn() {
    clearTimeout(retryTimer); retryTimer = 0;
    if (!peer || peer.destroyed) { peer = null; connect(); return; }
    if (!peer.open) {   // sunucuya bağlanınca 'open' olayı burayı yeniden çağırır
      if (peer.disconnected) { try { peer.reconnect(); } catch (e) { /* bekle */ } }
      return;
    }
    abandonPending();
    const c = peer.connect(QUIZ.ROOM_PREFIX + room, { reliable: true, serialization: 'json' });
    if (!c) return;
    pending = c;
    const timer = setTimeout(() => {
      if (pending !== c) return;
      abandonPending();
      note('yeniden bağlanma 15 sn içinde olmadı');
      if (joined) scheduleReconnect();
      else fail('Odaya bağlanılamadı. Kodu kontrol et ya da tekrar dene.');
    }, 15000);
    c.on('open', () => {
      clearTimeout(timer);
      if (pending !== c) { try { c.close(); } catch (e) { /* yok */ } return; }
      pending = null;
      const old = conn;
      conn = c;
      if (old && old !== c) { try { old.close(); } catch (e) { /* yok */ } }
      lastStatusAt = performance.now();
      const pc = c.peerConnection;
      if (pc) pc.addEventListener('iceconnectionstatechange', () => {
        const st = pc.iceConnectionState;
        if (c === conn && st !== 'connected' && st !== 'completed' && st !== 'checking') note('ICE durumu: ' + st);
        // Ağ değişti ya da yol koptu (Wi-Fi ↔ mobil veri vb.): 4 sn'de kendine gelmezse beklemeden yeniden bağlan
        if (st === 'disconnected') {
          setTimeout(() => {
            if (c === conn && pc.iceConnectionState === 'disconnected') { note('ICE 4 sn kopuk kaldı, yeniden bağlanılıyor'); try { c.close(); } catch (e) { /* yok */ } }
          }, 4000);
        }
      });
      setupFast(c);
      c.send({ t: 'join', name: myName, token, char: CHARS[charIndex].id, v: QUIZ.VERSION });
    });
    c.on('data', (m) => { if (c === conn) onMessage(m); });
    c.on('close', () => {
      clearTimeout(timer);
      const ice = c.peerConnection ? c.peerConnection.iceConnectionState : '?';
      if (pending === c) { pending = null; note('deneme kapandı (ICE ' + ice + ')'); if (joined) scheduleReconnect(); return; }
      if (c === conn && joined) { note('oyun bağlantısı kapandı (ICE ' + ice + ')'); scheduleReconnect(); }
    });
    c.on('error', () => { /* 'close' ile ele alınır */ });
  }

  // Girdi için sırasız ve kayıplı ayrı kanal (moderatördeki ile aynı id): kayıp bir paket sonrakileri bekletmez
  // Kanal "açık" görünse bile karşı taraf dinliyor olmayabilir (örn. moderatörde eski sürüm).
  // Bu yüzden moderatörden bu kanaldan ilk mesaj gelene kadar hareketler güvenilir yoldan gider.
  let fast = null;
  let fastOk = false;
  function setupFast(c) {
    fastOk = false;
    try {
      fast = c.peerConnection.createDataChannel('fast', { negotiated: true, id: 5, ordered: false, maxRetransmits: 0 });
      fast.onmessage = (e) => {
        let m;
        try { m = JSON.parse(e.data); } catch (err) { return; }
        fastOk = true;
        if (m.t === 'ping') sendFastRaw({ t: 'o', ts: m.ts });
      };
      fast.onclose = () => { fastOk = false; };
    } catch (e) { fast = null; }
  }
  function sendFastRaw(m) {
    if (fast && fastOk && fast.readyState === 'open' && fast.bufferedAmount < 1024) {
      try { fast.send(JSON.stringify(m)); return true; } catch (e) { /* yedek */ }
    }
    return false;
  }

  function fail(msg) {
    clearTimeout(joinTimer);
    if (joined) {
      try { sessionStorage.removeItem('quiz-in-room'); } catch (e) { /* yok */ }
      // Oyun sırasında bir daha denenmeyecek bir hata (örn. yeni sürüm, çıkarıldın)
      joined = false;
      clearTimeout(retryTimer); retryTimer = 0;
      abandonPending();
      showMessage(QUIZ.PAL.red, 'BAĞLANAMADI', msg);
      document.body.classList.add('locked');
      return;
    }
    joinError.textContent = msg;
    joinBtn.disabled = false;
    joinBtn.textContent = 'KATIL';
    abandonPending();
    if (peer) { peer.destroy(); peer = null; }
  }

  function scheduleReconnect(now) {
    if (!joined || retryTimer || pending) return;
    const delay = now ? 0 : Math.min(500 * 2 ** attempt, 5000);
    attempt++;
    showMessage(QUIZ.PAL.steel, 'BAĞLANTI KOPTU',
      (attempt > 6 ? 'Yeniden bağlanılıyor… Oda kapanmış olabilir.' : 'Yeniden bağlanılıyor…') +
      (lastReason ? ' (' + lastReason + ')' : ''));
    retryTimer = setTimeout(() => {
      retryTimer = 0;
      if (pending || live() && performance.now() - lastStatusAt < 4000) return;
      // Uzun süre olmuyorsa her şeyi sıfırdan kur
      if (attempt > 0 && attempt % 5 === 0 && peer) { try { peer.destroy(); } catch (e) { /* yok */ } peer = null; }
      openConn();
    }, delay);
  }

  // Kopmayı fark etmek için: moderatör her saniye durum gönderir, nabza da hemen cevap verir
  setInterval(() => {
    if (!joined) return;
    if (live()) {
      // Nabız her zaman güvenilir kanaldan da gider: hızlı kanal sessizce takılsa bile oyuncu kopmuş sayılmaz
      try { conn.send({ t: 'hb' }); } catch (e) { /* kapanıyor */ }
      sendInput(true);
    }
    const quiet = performance.now() - lastStatusAt;
    if (!retryTimer && !pending && live() && quiet > 9000) note(Math.round(quiet / 1000) + ' sn moderatörden veri gelmedi');
    if (!live() || quiet > 9000) scheduleReconnect();
  }, 2000);

  // Telefon uykudan / başka uygulamadan dönünce ya da internet geri gelince beklemeden kontrol et
  function wakeCheck() {
    if (!joined || document.visibilityState !== 'visible') return;
    if (live() && performance.now() - lastStatusAt < 3000) return;
    attempt = 0;
    clearTimeout(retryTimer); retryTimer = 0;
    if (!pending) scheduleReconnect(true);
  }
  window.addEventListener('online', wakeCheck);
  window.addEventListener('pageshow', wakeCheck);
  document.addEventListener('visibilitychange', () => setTimeout(wakeCheck, 300));

  function onMessage(msg) {
    if (!msg || typeof msg !== 'object') return;
    lastStatusAt = performance.now();
    if (msg.t === 'error') {
      // Sürüm farklıysa: telefon eski sayfayı önbellekten açmış olabilir, doğru sürümle bir kez yeniden yükle
      if (msg.code === 'version' && msg.v && params.get('v') !== msg.v) {
        try { sessionStorage.setItem('quiz-autojoin', '1'); } catch (e) { /* yok */ }
        const u = new URL(location.href);
        u.searchParams.set('v', msg.v);
        location.replace(u.toString());
        return;
      }
      fail(msg.msg);
      return;
    }
    if (msg.t === 'replaced') {
      // Aynı oyuncu başka bir sekmede/ekranda açıldı: birbirimizi düşürmeyelim
      replaced = true;
      joined = false;
      clearTimeout(retryTimer); retryTimer = 0;
      abandonPending();
      showMessage(QUIZ.PAL.steel, 'BAŞKA SEKMEDE AÇIK', 'Oyunun başka bir sekmede açık. Burada oynamak için A\'ya bas.');
      document.body.classList.add('locked');
      return;
    }
    if (msg.t === 'welcome') {
      note(attempt > 0 || netLog.length ? 'moderatöre bağlandı (yeniden)' : 'moderatöre bağlandı');
      clearTimeout(joinTimer);
      try { sessionStorage.setItem('quiz-in-room', room); } catch (e) { /* yok */ }
      joined = true;
      attempt = 0;
      myName = msg.name;
      $('join').hidden = true;
      $('pad').hidden = false;
      $('rotate').hidden = false;
      document.body.classList.add('joined');
      requestWakeLock();
      $('meName').textContent = msg.name;
      $('meChar').style.backgroundImage = `url(${spriteUrl(msg.char || CHARS[charIndex].id)})`;
      $('meDot').style.background = msg.color;
      document.documentElement.style.setProperty('--me', msg.color);
      return;
    }
    if (msg.t === 'ping') { if (conn && conn.open) conn.send({ t: 'pong', ts: msg.ts }); return; }
    if (msg.t === 'kicked') {
      try { sessionStorage.removeItem('quiz-in-room'); } catch (e) { /* yok */ }
      joined = false;
      document.body.classList.remove('joined');
      $('pad').hidden = true; $('rotate').hidden = true;
      $('noroom').hidden = false;
      $('noroom').querySelector('.window p').textContent = 'Moderatör seni bu oyundan çıkardı.';
      try { peer.destroy(); } catch (e) { /* yok */ }
      return;
    }
    if (msg.t === 'st') render(msg);
  }

  // ---------------------------------------------------------------------------
  // Ekran
  // ---------------------------------------------------------------------------
  const card = $('card');
  let lastPhase = '';
  let lastHadResult = false;
  let currentPhase = '';

  const badgeEl = $('badge');

  // color: kart arka planı; textColor: yazı rengi; letterIndex: gösterilecek cevap harfi
  function showMessage(color, big, small, letterIndex, textColor) {
    card.style.background = color || '';
    card.style.setProperty('--card-text', textColor || QUIZ.PAL.white);
    badgeEl.textContent = letterIndex >= 0 ? QUIZ.ANSWERS[letterIndex].letter : '';
    $('msgBig').textContent = String(big).replace(/İ/g, 'I');  // başlık fontu için
    $('msgSmall').textContent = small || '';
  }

  function render(s) {
    $('meScore').textContent = String(s.score).padStart(6, '0');
    const sig = $('signal');
    const bars = s.ping == null ? 0 : s.ping < 80 ? 3 : s.ping < 160 ? 2 : 1;
    sig.dataset.bars = bars;
    sig.title = s.ping == null ? 'Bağlantı ölçülüyor' : `Gecikme: ${s.ping} ms`;
    lastPing = s.ping; if (s.link) lastLink = s.link;
    const L = (i) => QUIZ.ANSWERS[i].letter;
    currentPhase = s.phase;
    const active = !s.paused && (s.phase === 'lobby' || s.phase === 'read' || s.phase === 'question');
    document.body.classList.toggle('locked', !active);

    if (navigator.vibrate) {
      if (s.phase !== lastPhase && s.phase === 'question') navigator.vibrate(60);
      if (s.phase !== lastPhase && s.phase === 'reveal') navigator.vibrate(30);
      if (s.phase === 'reveal' && s.last && !lastHadResult) navigator.vibrate(s.last.points > 0 ? [40, 40, 40] : 200);
    }
    lastHadResult = !!(s.phase === 'reveal' && s.last);
    lastPhase = s.phase;
    const streak = s.streak >= 2 ? ` · SERİ ${s.streak}` : '';

    if (s.paused) {
      showMessage(QUIZ.PAL.steel, 'DURAKLATILDI', 'Moderatör oyunu kısa bir süre durdurdu.');
      return;
    }

    switch (s.phase) {
      case 'lobby':
        showMessage(null, 'KATILDIN!', 'Oyunun başlamasını bekle. Bu arada karakterini büyük ekranda yürütebilirsin.');
        break;
      case 'read':
        showMessage(QUIZ.PAL.plum, `SORU ${s.q}/${s.n}${s.double ? ' · 2X' : ''}`, 'Soruyu büyük ekrandan oku. Cevaplar birazdan açılacak, şimdiden yerini alabilirsin.');
        break;
      case 'question':
        if (s.zone >= 0) {
          const a = QUIZ.ANSWERS[s.zone];
          showMessage(a.color, `${a.letter} CEVABI`, `Kalan süre: ${s.time} sn · Fikrini değiştirmek için platformdan in`, s.zone, a.text);
        } else {
          showMessage(null, 'ZIPLA!', `Doğru bildiğin cevabın platformuna çık · Kalan süre: ${s.time} sn`);
        }
        break;
      case 'reveal': {
        const r = s.last;
        if (!r) { showMessage(QUIZ.PAL.steel, 'KİLİTLENDİ!', 'Büyük ekrana bak…'); break; }
        if (r.points > 0) showMessage(QUIZ.PAL.green, `DOĞRU! +${r.points}`, `Sıralaman: ${s.rank} / ${s.total}${streak}`, r.correct, QUIZ.PAL.ink);
        else if (r.answer < 0) showMessage(QUIZ.PAL.steel, 'CEVAP YOK', `Doğru cevap: ${L(r.correct)}`, r.correct);
        else showMessage(QUIZ.PAL.red, 'YANLIŞ', `Sen ${L(r.answer)} dedin, doğru cevap ${L(r.correct)}`, r.correct);
        break;
      }
      case 'leaderboard':
        showMessage(QUIZ.PAL.navy, `${s.rank}. SIRA`, `${String(s.score).padStart(6, '0')} puan · ${s.total} oyuncu`);
        break;
      case 'final':
        showMessage(s.rank <= 3 ? QUIZ.PAL.yellow : QUIZ.PAL.navy, s.rank === 1 ? 'BİRİNCİ OLDUN!' : `OYUN BİTTİ: ${s.rank}.`, `${String(s.score).padStart(6, '0')} puan`, -1, s.rank <= 3 ? QUIZ.PAL.ink : QUIZ.PAL.white);
        break;
      default:
        break;
    }
  }

  // ---------------------------------------------------------------------------
  // Kontroller
  // ---------------------------------------------------------------------------
  // Girdinin üç kaynağı: analog çubuk, A düğmesi, klavye (bilgisayardan katılanlar için)
  const stickState = { x: 0, up: false };
  const keys = { l: false, r: false, j: false };
  let aHeld = false;

  // Gönderim: oyun aşamalarında (lobi, okuma, soru) değişmese de sabit 30 Hz — telefonun Wi-Fi'si uyuklamasın,
  // kaybolan paketin yerini hemen yenisi alsın. Diğer aşamalarda sadece değişince ve 2 sn'de bir nabız.
  let seq = 0;
  let jumpCount = 0;     // her zıplama basışında artar: kayıp pakette kısa dokunuş kaybolmaz
  let lastSent = { x: null, j: null };
  function sendInput(force) {
    const changed = input.x !== lastSent.x || input.j !== lastSent.j;
    if (!force && !changed) return;
    const m = { t: 'i', s: ++seq, x: input.x, j: input.j, jc: jumpCount };
    if (!sendFastRaw(m)) {
      if (conn && conn.open) conn.send({ t: 'in', x: input.x, j: input.j, jc: jumpCount });
      else return;
    }
    lastSent = { x: input.x, j: input.j };
  }
  setInterval(() => {
    if (joined && (currentPhase === 'lobby' || currentPhase === 'read' || currentPhase === 'question')) sendInput(true);
  }, 33);

  function updateInput() {
    const kx = (keys.r ? 1 : 0) - (keys.l ? 1 : 0);
    input.x = stickState.x !== 0 ? stickState.x : kx;
    const j = aHeld || stickState.up || keys.j;
    if (j && !input.j) jumpCount++;
    input.j = j;
    sendInput();
  }

  // --- Analog çubuk ---
  const stick = $('stick');
  const knob = $('knob');
  const DEAD = 0.18;        // ölü bölge: küçük titremeler karakteri yürütmesin
  const UP_ON = 0.6, UP_OFF = 0.3;   // yukarı itince zıpla; tekrar için önce 0,3'ün altına in
  const UP_CONE = 50 * Math.PI / 180;  // dikeyden en fazla ±50° sapma (çapraz yürürken zıplamasın)
  let stickPointer = null;

  function stickMove(e) {
    const r = stick.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const max = r.width * 0.32;
    let dx = e.clientX - cx, dy = e.clientY - cy;
    const len = Math.hypot(dx, dy);
    if (len > max) { dx = (dx / len) * max; dy = (dy / len) * max; }
    // Topuz 2 piksellik adımlarla hareket etsin (retro his)
    knob.style.transform = `translate(${Math.round(dx / 2) * 2}px, ${Math.round(dy / 2) * 2}px)`;
    let nx = dx / max;
    const ny = dy / max;
    nx = Math.abs(nx) < DEAD ? 0 : Math.sign(nx) * (Math.abs(nx) - DEAD) / (1 - DEAD);
    stickState.x = Math.round(nx * 10) / 10;   // 0.1'lik adımlar: gereksiz mesaj olmasın
    const ang = Math.abs(Math.atan2(dx / max, -ny));   // dikeyden sapma açısı
    if (stickState.up) { if (-ny < UP_OFF) stickState.up = false; }
    else if (-ny > UP_ON && ang < UP_CONE) stickState.up = true;
    stick.classList.toggle('up', stickState.up);
    updateInput();
  }
  function stickEnd() {
    stickPointer = null;
    stickState.x = 0; stickState.up = false;
    knob.style.transform = '';
    stick.classList.remove('active', 'up');
    updateInput();
  }
  // Sol tarafın tamamı dokunma alanı: parmak çubuğun tam üstüne gelmese de çalışır.
  // Telefonlarda klasik dokunma olayları (touch) kullanılır: iOS Safari dahil her tarayıcıda parmak
  // alandan çıksa bile takip edilir ve "pointer capture" farklılıklarından etkilenmez.
  const stickArea = document.querySelector('.side.left');
  const findTouch = (list, id) => { for (const t of list) if (t.identifier === id) return t; return null; };
  stickArea.addEventListener('touchstart', (e) => {
    e.preventDefault();
    // Önceki parmağın bırakılışı kaybolduysa (bildirim paneli, ekran görüntüsü, arama vb.) takılı kalma
    if (stickPointer !== null && stickPointer !== 'mouse' && !findTouch(e.touches, stickPointer)) stickEnd();
    if (stickPointer !== null) return;
    const t = e.changedTouches[0];
    stickPointer = t.identifier;
    stick.classList.add('active');
    stickMove(t);
  }, { passive: false });
  stickArea.addEventListener('touchmove', (e) => {
    e.preventDefault();
    const t = findTouch(e.changedTouches, stickPointer);
    if (t) stickMove(t);
  }, { passive: false });
  const touchEnd = (e) => { if (findTouch(e.changedTouches, stickPointer)) stickEnd(); };
  stickArea.addEventListener('touchend', touchEnd);
  stickArea.addEventListener('touchcancel', touchEnd);
  // Ekranın herhangi bir yerindeki dokunma olayında: çubuğu tutan parmak artık ekranda değilse bırak.
  // Ekranda hiç parmak kalmadıysa zıplama düğmesini de bırak.
  const touchSanity = (e) => {
    if (typeof stickPointer === 'number' && !findTouch(e.touches, stickPointer)) stickEnd();
    if (e.touches.length === 0 && aHeld) { aHeld = false; aBtn.classList.remove('down'); updateInput(); }
  };
  document.addEventListener('touchend', touchSanity, true);
  document.addEventListener('touchcancel', touchSanity, true);
  document.addEventListener('touchstart', (e) => {
    if (typeof stickPointer === 'number' && !findTouch(e.touches, stickPointer)) stickEnd();
  }, true);

  // Fare (bilgisayardan katılanlar ve test için)
  stickArea.addEventListener('mousedown', (e) => {
    e.preventDefault();
    stickPointer = 'mouse';
    stick.classList.add('active');
    stickMove(e);
    const move = (ev) => stickMove(ev);
    const up = () => { window.removeEventListener('mousemove', move); window.removeEventListener('mouseup', up); stickEnd(); };
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', up);
  });
  stickArea.addEventListener('contextmenu', (e) => e.preventDefault());

  // --- A (zıpla) düğmesi ---
  const aBtn = document.querySelector('.abtn');
  const aSet = (v) => (e) => {
    e.preventDefault();
    aHeld = v;
    aBtn.classList.toggle('down', v);
    updateInput();
  };
  aBtn.addEventListener('pointerdown', (e) => {
    requestWakeLock();
    if (replaced) {   // bu sekmede oynamaya devam et
      replaced = false; joined = true; attempt = 0;
      showMessage(QUIZ.PAL.steel, 'BAĞLANIYOR', 'Bir saniye…');
      scheduleReconnect(true);
      return;
    }
    aBtn.setPointerCapture(e.pointerId); aSet(true)(e);
  });
  aBtn.addEventListener('pointerup', aSet(false));
  aBtn.addEventListener('pointercancel', aSet(false));
  aBtn.addEventListener('lostpointercapture', aSet(false));
  aBtn.addEventListener('contextmenu', (e) => e.preventDefault());

  // Tam ekran + yatay kilit (Android'de çalışır; iPhone'da "yan çevir" uyarısı devreye girer)
  function goLandscape() {
    const el = document.documentElement;
    const req = el.requestFullscreen || el.webkitRequestFullscreen;
    if (!req) return;
    Promise.resolve(req.call(el, { navigationUI: 'hide' }))
      .then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape'))
      .catch(() => { /* desteklenmiyor */ });
  }

  // Ekran kararmasın (iOS 18.4+ ve diğer tarayıcılar)
  let wakeLock = null;
  async function requestWakeLock() {
    try { if (navigator.wakeLock && !wakeLock) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); } } catch (e) { /* desteklenmiyor */ }
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && joined) requestWakeLock();
    else releaseAll();
  });
  window.addEventListener('blur', () => releaseAll());
  function releaseAll() {
    stickEnd();
    aHeld = false; aBtn.classList.remove('down');
    keys.l = keys.r = keys.j = false;
    updateInput();
  }

  // Ekran dik/yatay değişince basılı kalmış her şeyi bırak
  window.addEventListener('orientationchange', () => {
    stickEnd();
    aHeld = false; aBtn.classList.remove('down');
    keys.l = keys.r = keys.j = false;
    updateInput();
  });

  // Bilgisayardan katılanlar için klavye
  const KEYS = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'j', KeyW: 'j', Space: 'j' };
  const onKey = (v) => (e) => {
    const k = KEYS[e.code];
    if (!k || !joined) return;
    e.preventDefault();
    if (keys[k] === v) return;
    keys[k] = v;
    updateInput();
  };
  window.addEventListener('keydown', onKey(true));
  window.addEventListener('keyup', onKey(false));

  // iPhone iki parmakla yakınlaştırmayı engelle (Safari "user-scalable=no"yu yok sayıyor)
  document.addEventListener('gesturestart', (e) => { if (joined) e.preventDefault(); });
  document.addEventListener('dblclick', (e) => { if (joined) e.preventDefault(); });

  // Döndürme kilidi açıksa dikey oyna
  if (store.get('quiz-portrait') === '1') document.body.classList.add('portrait-play');
  $('portraitBtn').addEventListener('click', () => {
    document.body.classList.add('portrait-play');
    store.set('quiz-portrait', '1');
  });
  // Ekran kilidi bazı tarayıcılarda sadece dokunuşla açılır
  $('stick').addEventListener('touchstart', () => requestWakeLock(), { passive: true });

  // Sürüm yüzünden sayfa kendini yenilediyse oyuncuyu tekrar uğraştırma: kaydedilen adla hemen katıl
  // Sayfa yanlışlıkla yenilendiyse (aşağı kaydırıp yenileme vb.) de aynı şekilde hemen geri katıl
  let autoJoin = false;
  try {
    autoJoin = sessionStorage.getItem('quiz-autojoin') === '1' || sessionStorage.getItem('quiz-in-room') === roomFromUrl;
    sessionStorage.removeItem('quiz-autojoin');
  } catch (e) { /* yok */ }
  if (autoJoin && rtcOk && roomFromUrl.length === QUIZ.ROOM_LEN && nameInput.value) {
    $('preview').src = spriteUrl(CHARS[charIndex].id);
    showStep('join');
    setTimeout(() => $('joinForm').requestSubmit(), 50);
  }

  // Testler için
  window.__play = { get joined() { return joined; }, get conn() { return conn; }, get peer() { return peer; }, get attempts() { return attempt; }, input, sendInput };
})();
