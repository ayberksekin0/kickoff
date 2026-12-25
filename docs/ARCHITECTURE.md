# Kickoff nasıl çalışıyor?

Her parça için: neden var, alternatifi ne, nerede bozulur.

## Bir isteğin yolu

"Defansa Ahmet'i koy" dediğinde:

```
Tarayıcı (React): PUT /api/squads/<id>/players/A/2   + çerez
   │
   ▼
middleware/owner.js   bu kadroyu kuran tarayıcı sen misin?
routes/squads.js      ad, puan ve yer geçerli mi?
lib/images.js         fotoğraf varsa yeniden üret
services/squads.js    kadroyu kilitle, oyuncuyu yaz
   │
   ▼
PostgreSQL ──► yanıt: kadronun son hali
           └─► realtime.js: linki açık tutanlara "değişti"
```

## Tablolar

| Tablo | Ne tutar |
|---|---|
| `Squad` | Bir maçın kadrosu ve oyuncu sayısı |
| `Team` | Kadronun iki takımı: ad, diziliş ve forma |
| `Player` | Kaptanın oyuncu listesi: ad, fotoğraf, son puan, lakap, kart özellikleri |
| `Placement` | Hangi oyuncu, hangi kadroda, hangi yerde, kaç puanla |
| `Photo` | Fotoğrafın baytları |

`Placement`, kadro ile oyuncu arasındaki **çoka-çok** ilişkidir. Puan burada durduğu için bu hafta verdiğin puan
geçen haftanın kadrosunu değiştirmez.

## Kararlar

### Üyelik yok, ama başkası kadronu bozamıyor
İlk kadronu kurunca sunucu tarayıcına uzun, rastgele bir anahtar verir (HttpOnly çerez). Kadroyu yalnızca o anahtar
değiştirebilir. Veritabanında anahtarın kendisi değil, SHA-256 özeti durur; veritabanı sızsa bile anahtar elde edilemez.
**Alternatif:** e-posta ve şifreyle üyelik. Bu projenin ilk hali öyleydi ve haftalık bir maç için fazla zahmetliydi.
**Bedeli:** çerez silinirse düzenleme hakkı gider. Linkten kopya çıkarmak bu yüzden de var.

### Şifre için bcrypt, burada neden SHA-256?
bcrypt bilerek yavaştır, çünkü insanların şifreleri tahmin edilebilir. Buradaki anahtar 256 bit rastgele; tahmin
edilemeyeceği için hızlı bir özet yeterli.

### Dizilişler
Dizilişler elle yazılmadı, üretiliyor: saha oyuncularının 2 veya 3 hatta, her hatta 1-5 kişi olacak şekilde bütün
dağılımları (`lib/formations.js`). Veritabanında koordinat değil, yer numarası durur. Diziliş değişince numara aynı
kalır, koordinat değişir.

### Saha her ekranda dikey
Uygulama en çok telefonda, tek elle kullanılacak; dikey saha ekranı doldurur ve oyuncular dokunulacak kadar büyük kalır.
Bilgisayarda da saha dikeydir, takım bilgileri iki yanına geçer. Sunucu her yer için kaleden ve kenardan uzaklığı verir;
`Pitch.jsx` A takımını üst yarıya, B takımını alt yarıya yerleştirir.

### Formalar
Veritabanında renk değil, formanın kimliği durur (`siyah-beyaz` gibi); renkler `lib/kits.js` içindedir. Bir tonu
değiştirmek için veritabanına dokunmak gerekmez. Forma bir resim dosyası değil, iki renk alan tek bir SVG çizimidir.
**Nerede bozulur:** listeden silinen bir formayı giyen eski kadro açılamaz. Silmeden önce o takımları başka formaya geçiren
bir migration gerekir.

### Dolu tabloya zorunlu sütun eklemek
Forma sonradan eklendi ve veritabanında kadrolar vardı. Migration bu yüzden üç adımlı: sütunu boş ekle, eski satırları
doldur, sonra zorunlu yap. Tek adımda yapılsaydı PostgreSQL eski satırlara ne yazacağını bilemez ve hata verirdi.

### Oyuncu sayısı ve yedekler
Yedekler ayrı bir tabloda değil; onların da yer numarası var (11-15). Böylece taşıma, yer değiştirme ve "aynı yere iki
oyuncu konamaz" kuralı yedekler için de ek kod yazmadan çalışıyor. Oyuncu sayısı değişince kimin nereye gideceğine
`lib/lineup.js` karar verir: azalırsa açıkta kalan önce boş yere, sonra yedeğe geçer; artarsa yedekler sahaya girer.
**Alternatifi:** `Placement` tablosuna "yedek mi?" sütunu. O zaman her işlemde iki ayrı durum düşünmek gerekirdi.

### Paylaşılan görseller tarayıcıda çiziliyor
Kadro resmi ve oyuncu kartı `lib/draw.js` içinde canvas ile çizilir; sunucuya iş düşmez. **Alternatifi:** sayfanın ekran
görüntüsünü alan hazır paketler (html2canvas gibi). Kurulumu kolaydır ama yazı tipi ve Safari sorunları çıkarırlar.
**Bedeli:** saha iki kez tarif ediliyor, biri CSS'te biri canvas'ta. Ortak kısımlar (forma çizimi, oyuncu konumları)
bu yüzden `lib/jersey.js` ve `lib/pitch.js` dosyalarına ayrıldı.

### Kart özellikleri saklanmıyor, hesaplanıyor
Elle değiştirilmedikçe altı özellik puandan ve mevkiden hesaplanır (`lib/card.js`); puan değişince kart da değişir.
Hesaplanabilen veriyi saklamak, iki kopyanın birbirinden farklı kalması riskini getirir.

### Dengeleme
Sahadakiler için bütün bölünmeler denenir. 16 oyuncuda yalnızca 12.870 ihtimal var, yani "yaklaşık" bir yönteme gerek yok.
**Nerede bozulur:** ihtimaller üstel büyür; 40 oyuncuda bu yöntem kullanılamazdı.

### Aynı anda gelen istekler (race condition)
Kadro iki sekmede açıkken aynı yere iki oyuncu birden konabilir. `changeSquad`, kadronun satırını
`SELECT ... FOR UPDATE` ile kilitler: ikinci istek sırasını bekler ve güncel hali görür. `test/api.test.js` bunu
sekiz eşzamanlı istekle sınar.

### Fotoğraflar
Yüklenen dosyaya güvenilmez: Sharp ile baştan üretilir. Boyut küçülür, gizlenmiş içerik atılır ve telefonun eklediği
**konum bilgisi silinir**. Fotoğraflar veritabanında durur, çünkü ücretsiz sunucuların diski her yayında sıfırlanır.
**Alternatif:** S3 gibi nesne depolama; ölçek büyüyünce doğru tercih odur.

### Canlı güncelleme
WebSocket kadronun kendisini değil, yalnızca "değişti" bilgisini taşır; sayfa veriyi API'den ister. Böylece kuralların
tek bir yeri olur. **Nerede bozulur:** iki sunucu çalışırsa birine bağlı kişi diğerindeki değişikliği duymaz (çözüm: Redis).

### CORS neden yok?
Yayında arayüzü de Express verir, geliştirmede ise Vite `/api` isteklerini 3000'e taşır. Tarayıcı iki durumda da tek
adres görür ve CORS hiç devreye girmez.

### Site ve veritabanı neden ayrı yerlerde?
Sunucu Render'da, veritabanı Neon'da. Render'ın ücretsiz veritabanı 30 gün sonra kapanıyor, Neon'unki kapanmıyor.
İkisi de Frankfurt'ta, çünkü her sorgu aradaki yolu gidip gelir. **Bedeli:** iki hesap ve internet üzerinden geçen,
şifreli bir bağlantı. Bağlantı adresi şifre içerdiği için depoda değil, yalnızca Render'ın ayarlarında durur.

## İncelerken nereye bakmalı?

- **Gizli bilgi:** `git status` çıktısında `backend/.env` görürsen dur.
- **Yetki:** `routes/squads.js` içinde kadroyu değiştiren her adres `changeSquad` ya da `placePlayer` üzerinden geçiyor mu?
  Sahiplik kontrolü orada.
- **Kullanıcı girdisi:** Gövdeyi okuyan her adres `parseBody` kullanıyor mu? `$queryRaw` içindeki `${...}` değerleri
  metne yapıştırılmaz, parametre olarak gider; SQL injection'ı bu engeller.
- **Sızıntı:** Yanıtlarda `ownerId` var mı? Olmamalı.
