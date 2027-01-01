# Mavero sayfaları

Bu dosya `frontend/src/pages/catalog.json` dosyasından `npm run pages` komutuyla üretilir. Adresler varsayılan `http://127.0.0.1:5173` içindir; MAVERO_BASLAT.bat başka bir port seçerse pencerede yazan adresi kullanın. Geliştirme ortamında aynı liste `/dev/pages` adresindedir.

`:slug` restoranın sayfa adresi, `:qr` masanın QR kodu, `:token` rezervasyon bağlantısıdır. Yetkiler ayrıca her API çağrısında sunucuda denetlenir.

## Herkese açık

| Sayfa | Adres | Roller | Amaç | Kullandığı API | Durum | Bilinen eksik |
|---|---|---|---|---|---|---|
| Tanıtım | `http://127.0.0.1:5173/` | Herkes | Kaydırmayla ilerleyen tek 3D sahnede ürün anlatımı | Yok | Çalışıyor | Sahnedeki masa, hesap ve durumlar anlatım amaçlı örnektir |
| Giriş | `http://127.0.0.1:5173/giris` | Herkes | E-posta ve parolayla oturum açma | POST /api/auth/login | Çalışıyor | E-posta gönderimi olmadığı için parola sıfırlama yok |
| Hesap aç | `http://127.0.0.1:5173/kayit` | Herkes | İşletme sahibi hesabı | POST /api/auth/register | Çalışıyor | E-posta doğrulaması yok |
| Restoranlar | `http://127.0.0.1:5173/restoranlar` | Herkes | Planını yayınlamış ve listelenmeyi seçmiş restoranlar | GET /api/public/restaurants | Çalışıyor | Yok |

## İşletme yönetimi

| Sayfa | Adres | Roller | Amaç | Kullandığı API | Durum | Bilinen eksik |
|---|---|---|---|---|---|---|
| Kurulum | `http://127.0.0.1:5173/kurulum` | Oturum açmış herkes | Yeni işletme oluşturma veya örnek işletmeyi yükleme | POST /api/businesses, POST /api/businesses/sample | Çalışıyor | Yok |
| Genel bakış | `http://127.0.0.1:5173/studio` | Salon yetkisi olan roller | Günün özeti, kurulum adımları, istekler ve siparişler | GET live, reservations, orders, reports | Çalışıyor | Yok |
| Canlı restoran | `http://127.0.0.1:5173/studio/canli` | Sahip, yönetici, karşılama, garson | Canlı 3D ve 2D plan, masa ayrıntısı, zaman çizelgesi | GET live, layout, reservations; POST open, seat | Çalışıyor | Anlık yenileme düzenli sorguyla yapılır, WebSocket yok |
| Rezervasyonlar | `http://127.0.0.1:5173/studio/rezervasyonlar` | Sahip, yönetici, karşılama | Oluşturma, düzenleme, iptal, gelmedi, masaya alma, geçmiş | GET/POST/PUT reservations, cancel, no-show, seat, events | Çalışıyor | Misafire SMS, WhatsApp veya e-posta gitmez |
| Bekleme listesi | `http://127.0.0.1:5173/studio/bekleme` | Sahip, yönetici, karşılama | Sıradaki gruplar ve uygun masa önerisi | GET/POST waitlist, seat, cancel | Çalışıyor | Yok |
| Siparişler | `http://127.0.0.1:5173/studio/siparisler` | Sipariş yetkisi olan roller | Açık ve günlük siparişler | GET orders, POST status | Çalışıyor | Yok |
| Tasarım stüdyosu | `http://127.0.0.1:5173/studio/tasarim` | Sahip, yönetici | Salon, masa ve mobilyaları 3D yerleştirme, taslak ve yayın | GET/PUT layout/draft, POST layout/publish | Çalışıyor | Dışarıdan 3D mobilya modeli yüklenemez |
| Salon ve katlar | `http://127.0.0.1:5173/studio/salonlar` | Sahip, yönetici | Kat ve salonların adı, ölçüsü, türü, zemini | floors, halls | Çalışıyor | Yok |
| Masalar | `http://127.0.0.1:5173/studio/masalar` | Sahip, yönetici | Yayındaki masalar ve QR kodları | GET tables | Çalışıyor | Yerel adreste üretilen QR kodu telefondan açılmaz |
| Menü | `http://127.0.0.1:5173/studio/menu` | Sahip, yönetici | Kategori, ürün, fiyat, fotoğraf ve 3D model | menu, categories, items, media | Çalışıyor | Yok |
| Müşteriler | `http://127.0.0.1:5173/studio/musteriler` | Sahip, yönetici, karşılama | Misafir kayıtları ve notları | GET/PUT customers | Çalışıyor | Yok |
| Raporlar | `http://127.0.0.1:5173/studio/raporlar` | Sahip, yönetici | Tahsilat, rezervasyon ve ürün raporları | GET reports | Çalışıyor | Dışa aktarma yok |
| Personel | `http://127.0.0.1:5173/studio/personel` | Sahip, yönetici | Kişi ekleme, rol ve şube yetkisi | GET/POST/PUT staff | Çalışıyor | Davet e-postası gitmez; geçici parola elden iletilir |
| Ayarlar | `http://127.0.0.1:5173/studio/ayarlar` | Sahip, yönetici | Marka, iletişim, saatler, rezervasyon kuralları, şubeler, parola | GET/PUT settings, branches, restaurants, auth/password | Çalışıyor | Yok |

## Müşteri deneyimi

| Sayfa | Adres | Roller | Amaç | Kullandığı API | Durum | Bilinen eksik |
|---|---|---|---|---|---|---|
| Restoran ana sayfası | `http://127.0.0.1:5173/r/:slug` | Herkes | Kapak, hızlı rezervasyon, 3D salon, menüden seçkiler, çalışma saatleri ve adres | public restaurant, times, layout, menu | Çalışıyor | Yok |
| Masa ayırt | `http://127.0.0.1:5173/r/:slug/rezervasyon` | Herkes | Tarih, kişi, saat ve 3D plandan masa seçimi | public layout, times, availability, reservations | Çalışıyor | Yok |
| Dijital menü | `http://127.0.0.1:5173/r/:slug/menu` | Herkes | Menünün tamamı, ürün ayrıntısı, 3D ürün, sepete ekleme | GET public menu | Çalışıyor | AR yalnızca destekleyen telefonlarda ve HTTPS adresinde açılır |
| Masam | `http://127.0.0.1:5173/r/:slug/masa` | Masa oturumundaki misafir | Sipariş, garson ve hesap isteği, adisyon | guest/session, guest/orders, guest/requests | Çalışıyor | İnternetten ödeme yok |
| Masaya katıl | `http://127.0.0.1:5173/t/:qr` | Masadaki misafir | QR ve dört haneli kodla güvenli masa oturumu | GET public/table, POST guest/join | Çalışıyor | Yok |
| Rezervasyonum | `http://127.0.0.1:5173/rezervasyon/:token` | Bağlantıya sahip misafir | Rezervasyon fişi, masanın plandaki yeri, takvim, yol tarifi, iptal | public/reservations | Çalışıyor | Bağlantı otomatik gönderilmez |
| Rezervasyonlarım | `http://127.0.0.1:5173/rezervasyonlarim` | Herkes | Bu cihazdan yapılan rezervasyonlar | GET public/reservations | Çalışıyor | Müşteri hesabı yok; liste başka cihaza taşınmaz |

## Operasyon

| Sayfa | Adres | Roller | Amaç | Kullandığı API | Durum | Bilinen eksik |
|---|---|---|---|---|---|---|
| Servis | `http://127.0.0.1:5173/servis` | Sahip, yönetici, garson | Masa açma, sipariş, istekler, servis | sessions, orders, requests, tables/open | Çalışıyor | Yok |
| Mutfak | `http://127.0.0.1:5173/mutfak` | Sahip, yönetici, mutfak | Sipariş fişleri ve hazırlama adımları | GET orders, POST status | Çalışıyor | Yok |
| Kasa | `http://127.0.0.1:5173/kasa` | Sahip, yönetici, kasa | Ödeme kaydı, hesabı bölme, adisyon kapatma | sessions, payments, close | Çalışıyor | POS veya ödeme sağlayıcı bağlantısı yok; tahsilat elle kaydedilir |
| Sayfa kataloğu | `http://127.0.0.1:5173/dev/pages` | Yalnızca geliştirme ortamı | Bu liste | GET /api/health | Çalışıyor | Üretimde 'bulunamadı' sayfası döner |

## Eski adresler

`/welcome`, `/login`, `/reserve`, `/guest/*`, `/operations` ve `/immersive` yeni karşılıklarına yönlendirir.
