// Moderatör ve oyuncu sayfalarının ortak ayarları.
'use strict';

const QUIZ = {
  // Moderatör ve telefon aynı sürümü çalıştırmalı (eski önbellekli dosyalar karışmasın)
  VERSION: '2026.11.28k',

  // PeerJS kimliklerinin başına eklenir; başka uygulamalarla çakışmayı önler.
  ROOM_PREFIX: 'sidar-quiz-',
  ROOM_CHARS: 'ABCDEFGHJKMNPQRSTUVWXYZ23456789',
  ROOM_LEN: 5,
  MAX_PLAYERS: 15,

  // 16 renkli retro palet (Sweetie 16). Sahnedeki bütün renkler buradan gelir.
  PAL: {
    ink: '#1a1c2c', plum: '#5d275d', red: '#b13e53', orange: '#ef7d57',
    yellow: '#ffcd75', lime: '#a7f070', green: '#38b764', teal: '#257179',
    navy: '#29366f', blue: '#3b5dc9', sky: '#41a6f6', cyan: '#73eff7',
    white: '#f4f4f4', silver: '#94b0c2', slate: '#566c86', steel: '#333c57',
  },

  // Cevap renkleri ve şekilleri (Kahoot düzeni, retro renkler)
  ANSWERS: [
    { letter: 'A', color: '#b13e53', light: '#ef7d57', dark: '#5d275d', text: '#f4f4f4', shape: 'triangle' },
    { letter: 'B', color: '#3b5dc9', light: '#41a6f6', dark: '#29366f', text: '#f4f4f4', shape: 'diamond' },
    { letter: 'C', color: '#ffcd75', light: '#f4f4f4', dark: '#ef7d57', text: '#1a1c2c', shape: 'circle' },
    { letter: 'D', color: '#38b764', light: '#a7f070', dark: '#257179', text: '#1a1c2c', shape: 'square' },
  ],

  // Oyuncu renkleri (isim etiketleri ve telefon ekranı), aynı paletten
  PLAYER_COLORS: [
    '#b13e53', '#3b5dc9', '#ffcd75', '#38b764', '#ef7d57',
    '#73eff7', '#5d275d', '#a7f070', '#41a6f6', '#f4f4f4',
    '#257179', '#94b0c2', '#29366f', '#566c86', '#333c57',
  ],

  // Seçilebilir karakterler (assets/sprites/<id>/ klasörleri)
  CHARACTERS: [
    { id: 'kahve', name: 'KAHVE' },
    { id: 'subay', name: 'SUBAY' },
    { id: 'aydin', name: 'AYDIN' },
    { id: 'eylemci', name: 'EYLEMCI' },
    { id: 'yetmisler', name: "70'LER" },
    { id: 'uykucu', name: 'UYKUCU' },
    { id: 'basketbolcu', name: 'BASKETBOLCU' },
    { id: 'asci', name: 'AŞÇI' },
    { id: 'doktor', name: 'DOKTOR' },
    { id: 'kovboy', name: 'KOVBOY' },
    { id: 'astronot', name: 'ASTRONOT' },
    { id: 'korsan', name: 'KORSAN' },
    { id: 'rockci', name: 'ROCKÇI' },
    { id: 'itfaiyeci', name: 'ITFAIYECI' },
    { id: 'ressam', name: 'RESSAM' },
    { id: 'dedektif', name: 'DEDEKTIF' },
    { id: 'lacivert', name: 'LACIVERT' },
    { id: 'gri', name: 'GRI' },
    { id: 'bordo', name: 'BORDO' },
    { id: 'yesil', name: 'YEŞİL' },
    { id: 'mor', name: 'MOR' },
  ],

  FONT_TITLE: '"Press Start 2P", monospace',
  FONT_BODY: '"Jersey 10", monospace',

  makeRoomCode() {
    let s = '';
    for (let i = 0; i < this.ROOM_LEN; i++) {
      s += this.ROOM_CHARS[Math.floor(Math.random() * this.ROOM_CHARS.length)];
    }
    return s;
  },

  // PeerJS bağlantı ayarları. Varsayılan: PeerJS'in ücretsiz genel sunucusu.
  // Kendi sunucunu kullanmak için adrese ?peerhost=...&peerport=...&peerpath=... ekle.
  peerOptions() {
    const p = new URLSearchParams(location.search);
    const opts = { debug: 1 };
    // Kendi PeerJS sunucun varsa (js/config.js → peerServer) ücretsiz bulut sunucusu yerine o kullanılır
    const own = window.SIDAR_CONFIG && window.SIDAR_CONFIG.peerServer;
    if (own && own.host) {
      opts.host = own.host;
      opts.port = Number(own.port || 443);
      opts.path = own.path || '/';
      opts.secure = own.secure !== false;
    }
    if (p.get('peerhost')) {
      opts.host = p.get('peerhost');
      opts.port = Number(p.get('peerport') || 443);
      opts.path = p.get('peerpath') || '/';
      opts.secure = p.get('peersecure') === '1';
    }
    // ICE sunucuları: PeerJS'in varsayılanları + js/config.js'te tanımlıysa kendi TURN sunucun.
    // Dikkat: config verilince PeerJS varsayılanları silinir; bu yüzden hepsi açıkça yazılır.
    opts.config = { iceServers: QUIZ.iceServers() };
    // Test: ?relay=1 → bütün trafik TURN'den geçer (TURN'ün uçtan uca çalıştığını görmek için)
    if (p.get('relay') === '1') opts.config.iceTransportPolicy = 'relay';
    return opts;
  },

  // STUN: telefonun dış adresini öğrenmesi için (ücretsiz, kayıtsız).
  // TURN: doğrudan bağlanamayanlar için aracı sunucu. PeerJS'in eski ücretsiz TURN sunucuları
  // (eu-0/us-0.turn.peerjs.com) artık yok; TURN sadece js/config.js'te tanımlıysa kullanılır.
  turnServers() {
    const cfg = window.SIDAR_CONFIG || {};
    const list = [];
    const et = cfg.expressTurn;
    if (et && et.username && et.credential) {
      // Ücretsiz hesap: free.expressturn.com, sadece 3478 portu (UDP + TCP). Ücretli: panelde yazan sunucu + 443/TLS.
      const host = et.server || 'free.expressturn.com';
      const urls = [`turn:${host}:3478?transport=udp`, `turn:${host}:3478?transport=tcp`];
      if (host !== 'free.expressturn.com') urls.push(`turns:${host}:443?transport=tcp`);
      list.push({ urls, username: et.username, credential: et.credential });
    }
    for (const s of cfg.iceServers || []) if (s && s.urls) list.push(s);
    return list;
  },
  iceServers() {
    return [
      { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
      { urls: 'stun:stun.cloudflare.com:3478' },
      ...QUIZ.turnServers(),
    ];
  },
  // TURN sunucusu gerçekten çalışıyor mu? Aracı sunucudan adres alınabiliyorsa çalışıyordur.
  // Sonuç: 'yok' (tanımlı değil) | 'ok' | 'hata'
  async probeTurn(timeoutMs = 8000) {
    const turn = QUIZ.turnServers();
    if (!turn.length) return 'yok';
    try {
      const pc = new RTCPeerConnection({ iceServers: turn, iceTransportPolicy: 'relay' });
      pc.createDataChannel('t');
      let ok = false;
      pc.onicecandidate = (e) => { if (e.candidate && / typ relay/.test(e.candidate.candidate)) ok = true; };
      await pc.setLocalDescription(await pc.createOffer());
      const t0 = Date.now();
      while (!ok && Date.now() - t0 < timeoutMs && pc.iceGatheringState !== 'complete') await new Promise((r) => setTimeout(r, 200));
      pc.close();
      return ok ? 'ok' : 'hata';
    } catch (e) { return 'hata'; }
  },

  // Test parametrelerini moderatörden oyuncu bağlantısına taşımak için
  passthroughParams() {
    const p = new URLSearchParams(location.search);
    const out = new URLSearchParams();
    for (const k of ['peerhost', 'peerport', 'peerpath', 'peersecure', 'relay']) {
      if (p.get(k)) out.set(k, p.get(k));
    }
    return out;
  },

  textColorFor(hex) {
    const n = parseInt(hex.slice(1), 16);
    const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    return (0.299 * r + 0.587 * g + 0.114 * b) > 140 ? '#1a1c2c' : '#f4f4f4';
  },

  // Cevap şekillerinin 11x11 piksel maskeleri
  _masks: {},
  shapeMask(shape) {
    if (this._masks[shape]) return this._masks[shape];
    const n = 11, c = 5, m = [];
    for (let y = 0; y < n; y++) {
      const row = [];
      for (let x = 0; x < n; x++) {
        let on;
        if (shape === 'square') on = x >= 1 && x <= 9 && y >= 1 && y <= 9;
        else if (shape === 'circle') on = (x - c) ** 2 + (y - c) ** 2 <= 5.3 ** 2;
        else if (shape === 'diamond') on = Math.abs(x - c) + Math.abs(y - c) <= 5;
        else on = y >= 1 && y <= 9 && Math.abs(x - c) <= (y - 1) * 0.6 + 0.5;
        row.push(on);
      }
      m.push(row);
    }
    return (this._masks[shape] = m);
  },

  // Piksel şekli çizer; px = bir pikselin ekrandaki boyutu. outline verilirse 1 piksel kontur ekler.
  drawShape(g, shape, cx, cy, px, color, outline) {
    const m = this.shapeMask(shape);
    const n = m.length;
    const x0 = Math.round(cx - (n * px) / 2), y0 = Math.round(cy - (n * px) / 2);
    if (outline) {
      g.fillStyle = outline;
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        if (!m[y][x]) continue;
        g.fillRect(x0 + (x - 1) * px, y0 + y * px, px * 3, px);
        g.fillRect(x0 + x * px, y0 + (y - 1) * px, px, px * 3);
      }
    }
    g.fillStyle = color;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (m[y][x]) g.fillRect(x0 + x * px, y0 + y * px, px, px);
  },
};
