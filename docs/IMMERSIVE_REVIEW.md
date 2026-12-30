# Immersive Experience 3.0 — görsel inceleme

## Adresler

- `/immersive`: açılış ve kaydırmalı ürün yolculuğu.
- `/immersive/restaurant`: 3D/2D masa seçimi ve yerel rezervasyon.
- `/immersive/menu`: örnek menü, 3D taramalar, görsel alternatif ve örnek sepet.
- `/immersive/studio`: API verilerinden işletme özeti; mevcut çalışma paneline bağlantı.

## Referansların görsel araştırması

Her iki site Chromium'da 1440×900 ve 390×844 açıldı. `screenshots/references/` altında gözlem görüntüleri yer alır. 3dqrmenu.com (Poservo) ilk ekranda güçlü tipografiyi hareketli sipariş yolculuğu ve ardından mekân/kitchen kesitleriyle ilişkilendiriyor; adım göstergesi ve atlama kontrolü sunuyor. menu-3d.com/tr kısa marka açılışı ardından büyük yemek modeli ve telefon üzerinde ürün değiştirme kullanıyor. İlk menu-3d görüntüsü açılış animasyonu anına, kaydırılmış görüntü ürün ekranına aittir. Bu gözlemler, marka veya varlıklar kopyalanmadan kullanıldı. Halka açık ekranlar dışında giriş gerektiren alanlar incelenmedi; AR ve gerçek rol ekranları doğrulanmadı.

## İyileştirme turları

1. İlk tarayıcı turunda sahne ve fotoğraf/3D menü açıldı; indirilen Mint yemek modellerinin stilize olduğu görüldü. Üretilmiş örnek yemek görselleri ve ardından üç Poly Haven yemek taraması eklendi.
2. İkinci turda taramaların kamera kadrajında küçük kaldığı ve ekran dışındaki WebGL sahnelerinin gereksiz yüklendiği saptandı. Yakınlık sınırı düzeltildi, görünürlük gözlemcisi eklendi, WebGL kapalıyken 2D/görsel alternatifleri sağlandı. API hatasında sahte masa uygunluğu gösterimi önlendi.

Son 1440×900 ve 390×844 görüntüler `screenshots/immersive/` altındadır. Masa seçimi, üstten kamera, misafir perspektifi ve hikâye için ayrı görüntüler kaydedildi. Son turda yatay sayfa taşması ve konsol hatası görülmedi.

## Bilinen sınırlar

Mimari restoran sahnesi hâlâ kısmen prosedüreldir ve talep edilen fotogerçekçi mimari kaliteye ulaşmamıştır. Kamera çarpışması, AR, USDZ, gerçek cihaz testi, canlı mutfak/servis, ödeme, güvenli QR oturumu ve gerçek menü servisi yoktur. Sipariş sepeti ve 8 adımlı hikâyenin operasyon sahneleri yalnızca simülasyondur. Fiyatlar, içerik ve alerjenler örnektir; gerçek müşteri verisi kullanılmamalıdır. Kimlik doğrulama, kiracı izolasyonu ve PostgreSQL eksikliği sürer.
