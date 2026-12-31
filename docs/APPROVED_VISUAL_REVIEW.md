# MAVERO görsel onay önizlemesi

[Karşılama](http://127.0.0.1:5173/welcome) · [İşletme paneli](http://127.0.0.1:5173/) · [Rezervasyon](http://127.0.0.1:5173/reserve) · [Menü](http://127.0.0.1:5173/guest/menu) · [Demo masa](http://127.0.0.1:5173/guest/table)

## Referans karşılaştırması

| Görünüm | Tarayıcıda gözlenen sonuç |
| --- | --- |
| [Sinematik açılış](screenshots/approved/compare-landing.jpg) | Sol başlık ve sağdaki kesit, referanstaki dengeyi izliyor. Pencere hattı metne daha yakın. İlk kadraj WebP. **3D gezin** ayrı canlı sahneyi açıyor. |
| [İşletme paneli](screenshots/approved/compare-control.jpg) | Kompakt navigasyon, bir satırlık KPI, büyük plan, sağ panel ve alttaki zaman çizelgesi aynı ekranda. Doluluk ve rezervasyon blokları yerel API kayıtlarına göre değişiyor. Tarih farklı olduğunda sonraki rezervasyonun günü de gösteriliyor. |
| [Masa incelemesi](screenshots/approved/final/inspection-1440.jpg) | Numaralı bir masaya dokununca canlı kamera ve sağ panel birlikte güncelleniyor. Tarama sandalyeler, vazo, bitki, ahşap ve sofra görülebiliyor. Paneldeki ikinci açı aynı masadan render ediliyor. Canlı görüntünün ışık, kumaş ve cam ayrıntıları onaylı mimari görselin gerisinde. |
| [Mobil rezervasyon](screenshots/approved/final/reserve-390.jpg) | Üstte restoran, altında tarih, saat, kişi ve masa seçimi bulunuyor. Dar ekranda plan yatay kaydırılabiliyor. Aynı masalar düz listeden seçilebiliyor. |
| [Mobil menü](screenshots/approved/final/menu-390.jpg) | İlk görüntü fotoğraf. 360° düğmesi yerel glTF taramasını açıyor. Üç tarama döndürme testinden geçti. Model ile ürün fotoğrafının sunumu ve üzerindeki malzemeler farklılık gösteriyor. [Üç modelin tarayıcı görüntüsü](screenshots/approved/models.jpg) |
| [Dijital masa](screenshots/approved/final/table-390.jpg) | Testte menüden eklenen pizza, miktar, hazırlık adımı ve toplam görüntüleniyor. Boş oturum menüye yönlendiriyor. Üst açıklama ve durum ilerletme düğmesi demo kapsamını belirtiyor. |

[Üç mobil ekranın referansla karşılaştırması](screenshots/approved/compare-guest.jpg) · [Beş genişlikte altı görünüm](screenshots/approved/responsive-review.jpg) · [Tam çözünürlüklü son ekranlar](screenshots/approved/final)

## Dış referanslar

[Poservo](https://3dqrmenu.com/) bir siparişi salon, mutfak ve servis arasında kaydırma ile izletiyor. [Menu 3D](https://www.menu-3d.com/tr) tek bir yemeği önce büyük ölçekte, ardından telefondaki menü içinde gösteriyor. MAVERO’da kaydırma anlatımı ve 360° ürün incelemesi bu iki etkileşimi karşılıyor. Görsel kompozisyon, renkler ve boşluklar kullanıcı tarafından sağlanan üç MAVERO görseline göre değerlendirildi. [Tarayıcı incelemesi](screenshots/approved/reference-inspection.jpg)

## İyileştirme turları

1. İlk turda altı görünüm Chromium’da açıldı. Masaya yaklaşıldığında yüzey ve sandalye ayrıntısı kayboluyordu. PBR ahşap, HDR ışık, kadehler, tabaklar ve döşeme eklendi. Rezervasyon planındaki küçük dokunma hedefleri ve sıkışan mobil görüntü genişletildi. Menüde ürün alanı büyütüldü. Dijital masada sipariş satırı ve eylemlerin aralığı artırıldı. [İlk ekranlar](screenshots/approved/round-1)
2. İkinci turda masa yakınındaki mobilyalar tarama modelleriyle değiştirildi. Model çoğaltma, fiziksel ölçek, seçili masadan ikinci kamera açısı ve düşük kalite seçeneği uygulandı. Ürün taramaları çevrimdışı ölçeklendirildi. Böylece ürün değişiminde görüntüleyicide oluşan JavaScript hatası giderildi. Genel görünüm ve tek masa için kadrajlar yeniden kontrol edildi. [İkinci tur](screenshots/approved/round-2)

## Doğrulama ve sınırlar

- Boyutlar 1920×1080, 1440×900, 1280×800, 768×1024 ve 390×844. Yeni ekranların ana akışları masaüstü Chromium ve yazılımsal WebGL ile çalıştırıldı. Görüntüler gerçek telefondan alınmadı.
- Backend testleri kapasite, kalıcılık, çakışma, bekleme süresi, eşzamanlı yazma ve yeni misafir uç noktasını kapsıyor. Dokuz test geçti.
- Playwright misafir rezervasyonu oluşturup aynı zaman aralığında masanın listeden çıkarıldığını ve operasyon ekranından iptal edildiğini kontrol ediyor. İptal edilen rezervasyon ayrıca çizelgenin durum filtresinde doğrulanıyor. Menüde her modelin kamera açısı sürüklemeden önce ve sonra ölçülüyor. Sepet, demo sipariş durumu, servis talebi, arka arkaya masa seçimi, panel kapatma, görünüm değiştirme, kaydırmalı anlatım ve WebGL kapalı mobil alternatif de test ediliyor.
- TypeScript ve Vite üretim derlemesi geçti. Yeni ekran bileşenlerinde Biome lint hata vermedi. 3D ortak paketi yaklaşık 890 kB, gzip ile 241 kB. Üretim derlemesi bu parça için boyut uyarısı veriyor.
- Mimari genel görünüm ve canlı 3D model iki ayrı varlıktır. Tarama ayrıca gerçek restoranın ölçülmüş planını temsil etmez.
- Gerçek mobil AR, farklı GPU'larda kare hızı ve tüm serbest kamera yollarında çarpışmasız hareket doğrulanmadı. Menüdeki porsiyon ölçüleri ve tarifler örnektir.
- Sipariş, mutfak durumu, su, peçete, garson ve hesap talepleri tek sekmede canlandırılır. QR sipariş yetkisi sağlamaz. FastAPI yönetim uç noktaları yerel geliştirme içindir. Gerçek müşteri verisi için kimlik doğrulama, rol ve işletme izolasyonu ile PostgreSQL planı geçerliliğini koruyor.

[Varlıklar ve lisanslar](THIRD_PARTY.md) · [Güvenlik kapsamı](SECURITY.md)
