# Learning Journal

## Adım 0 — Kurulum ve Git

### Öğrendiklerim
- Git ile GitHub farkı: Git yerel sürüm kontrolü, GitHub uzak depo barındırma.
- Git boş klasörleri takip etmez.
- `.gitignore` ile gizli bilgiler ve gereksiz dosyalar repodan uzak tutulur.
- Git'in 3 nesne türü(blob,tree,commit)
- HEAD'in ne olduğu
- -u parametresinin ne işe yaradığı

## Adım 1 — Konsept değişikliği ve backend kurulumu

### Öğrendiklerim
- GitHub'da repo yeniden adlandırılınca eski adres yeni adrese yönlendirilir,
  ama yerel bağlantıyı `git remote set-url` ile güncellemek gerekir.
- Klasör adı değişse de Git geçmişi `.git` klasöründe durduğu için kaybolmaz.
- `package-lock.json` elle değil, `npm install` ile güncellenir.

### Karşılaştığım hatalar
| Hata | Sebep | Çözüm |
|------|-------|-------|
| `npm install expres` | Paket adı yanlış yazıldı. Saldırganlar popüler paketlere benzeyen adlarla zararlı paket yayınlayabilir (typosquatting) | `npm uninstall expres`, adı npmjs.com'dan doğrulayıp `npm install express` |
| Bir anda home klasörüne düşmek | Tek başına `cd`, home klasörüne götürür | `cd ~/kickoff/backend`; emin değilsen `pwd` |
| Home'da boş bir `package.json` oluşması | `npm uninstall` yanlış klasörde çalıştı | `ls -l` ile bulup `rm` ile silmek; `npm`'den önce `pwd` |

## Adım 2 — Uygulamanın ilk hali (üyelikli)

Üyelik, maç daveti ve maç sonu puanlama vardı.

### Karşılaşılan hatalar
| Hata | Sebep | Çözüm |
|------|-------|-------|
| Girişten sonra sayfanın bembeyaz kalması (`destroy is not a function`) | `useEffect(() => window.scrollTo(0, 0))` Promise döndürüyor, React onu temizlik fonksiyonu sanıyor | Süslü parantez kullanıp hiçbir şey döndürmemek |
| Alttaki kalecinin adının sahadan taşması | Koordinat yalnızca dairenin merkezini hesaba katıyordu | Kaleciyi biraz öne almak ve telefonda kontrol etmek |
| `npm audit`: Prisma'nın alt paketlerinde açık | Prisma 7, `effect` ve `mysql2` paketlerinin eski sürümlerini istiyor | `package.json` içinde `overrides` ile düzeltilmiş sürümleri zorlamak |

## Adım 3 — Sahaya dönüş

İlk hal çalışıyordu ama kafamdaki uygulama bu değildi: herkesin üye olup davet kabul etmesi, her hafta
değişen bir halı saha kadrosu için fazla zahmetliydi. Üyelik kalktı, her şey sahanın üzerinde yapılıyor.
Kararların nedenleri [ARCHITECTURE.md](ARCHITECTURE.md) dosyasında.

### Karşılaşılan hatalar
| Hata | Sebep | Çözüm |
|------|-------|-------|
| `npm run dev` yazınca hiçbir şey olmaması | Aynı sekmede `npm run db` çalışıyordu; sunucu çalışan sekme yeni komut almaz | Her sunucu için ayrı sekme (`Cmd + T`) |
| Şema değişince API'nin 500 vermesi | Çalışan sunucu, Prisma'nın eski istemcisini bellekte tutuyordu | `npm run db:migrate` sonrası API'yi yeniden başlatmak |
| Sürüklemeden sonraki ilk tıklamanın çalışmaması | "Sonraki tıklamayı yut" bayrağı, tıklama hiç gelmeyince açık kalıyordu | Bayrağı sürükleme biter bitmez sıfırlamak |
| Paylaşım görselinin 2,5 saniyede hazırlanması | Chrome `canvas.toBlob` işini boş zamana erteliyor | Hemen kodlayan `toDataURL` kullanmak (60 ms) |
| Yayındaki sitenin "Application loading"de kalması, günlükte hata olmaması | Uygulama çalışıyordu ama Render istekleri ona iletmiyordu (`x-render-routing: hibernate-pending-wake`); kesin sebep doğrulanmadı | Günlüğü yanıt başlıklarıyla karşılaştırmak, `0.0.0.0` dinlemek ve yeni sürüm göndermek |
