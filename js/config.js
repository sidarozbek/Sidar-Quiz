// Sidar Quiz ayarları
//
// ---------------------------------------------------------------------------
// TURN SUNUCUSU (ÖNEMLİ: mobil veriyle bağlanan telefonlar için gerekli)
// ---------------------------------------------------------------------------
// Telefon moderatöre doğrudan bağlanamazsa (mobil veri, telefondan paylaşılan internet, okul/şirket
// Wi-Fi'si) bağlantı bir aracı sunucu (TURN) üzerinden kurulur. PeerJS'in eskiden verdiği ücretsiz
// TURN sunucuları artık kapalı; bu yüzden kendi ücretsiz hesabını eklemelisin:
//
//   1. https://www.expressturn.com/signup adresinden ücretsiz kayıt ol (ayda 1 TB ücretsiz).
//   2. Paneldeki kullanıcı adını (username) ve şifreyi (password) kopyala.
//   3. Aşağıdaki expressTurn satırına yapıştır, kaydet ve GitHub'a yükle.
//
// Moderatör ekranı açılınca TURN'ü kendisi test eder ve alttaki çubukta sonucu yazar.
// 15 oyunculu bir saatlik oyun en kötü durumda birkaç yüz MB harcar.

window.SIDAR_CONFIG = {
<<<<<<< HEAD
  // Ücretsiz hesapların sunucusu free.expressturn.com'dur (ücretli hesapta panelde yazan sunucuyu "server" olarak yaz)
  expressTurn: { username: '000000002111271973', credential: 'Xd7xrZ0+3WPJayJYFdF0JsnyQXI=', server: 'free.expressturn.com' },
=======
  expressTurn: { username: '000000002111271973', credential: 'Xd7xrZ0+3WPJayJYFdF0JsnyQXI=' },
>>>>>>> fc327ee5a127f7e43a6d7870378e764575f47197

  // Başka bir TURN sağlayıcısı kullanacaksan buraya ekle (Metered, Cloudflare vb.):
  iceServers: [
    // { urls: 'turn:ornek.sunucu.com:3478', username: 'KULLANICI', credential: 'SIFRE' },
  ],

  // Kendi PeerJS eşleştirme sunucun varsa (varsayılan: PeerJS'in ücretsiz bulut sunucusu):
  // peerServer: { host: 'sunucum.example.com', port: 443, path: '/myapp', secure: true },
};
