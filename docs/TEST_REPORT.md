# Test raporu

- `python -m pytest -q -p no:cacheprovider --disable-warnings`: 8 başarılı, 0 başarısız. Dört mevcut test ve SQLite kalıcılık, kapasite, çakışma, iptal, eşzamanlılık ve öneri senaryoları. Ortamın pytest-asyncio eklentisinden 281 uyarı ve Windows geçici dizin temizliğinde izin uyarısı görüldü.
- `npm run build`: başarılı; yaklaşık 1,2 MB JS paketi için Vite boyut uyarısı var.
- Chromium/Playwright: 1440 ve 390 piksel; 3D masa tıklama ve detay paneli, kamera yakınlaşmasının ekran görüntüsü, rezervasyon formu ve kayıt, 2D seçim, mobil taşma kontrolü. Son kontrollerde konsol hatası yok. Kameranın kesin konumu otomatik sayısal testle doğrulanmadı.
- PostgreSQL bağlantı ve eşzamanlılık testleri çalıştırılmadı. Çok kiracılı güvenlik, kimlik doğrulama ve WebSocket testleri yok.

## Tasarım revizyonu 2.0

Backend: 8 test başarılı. Frontend TypeScript/Vite derlemesi başarılı; ana paket ~290 KB ve lazy 3D paket ~915 KB, 3D paket için boyut uyarısı sürüyor. Playwright/Chromium 1920, 1440, 1280 ve 390 px: yatay taşma yok, son kontrolde konsol hatası yok. 2D seçimi, 3D odak/perspektif, sahne genişletme, koyu tema ve rezervasyon kaydı denendi. Görseller dizinde saklandı. WebGL kapalı Chromium simülasyonunda 2D alternatif ve doğrudan 3D masa tıklaması doğrulandı; kamera çarpışması, erişilebilirlik ve PostgreSQL testleri henüz tamamlanmadı.

## Immersive Experience 3.0

- Backend pytest: 8 başarılı. Ortamın pytest-asyncio sürümünden 281 uyarı ve Windows geçici dizin temizliğinde izin uyarısı görüldü.
- Frontend TypeScript/Vite derlemesi başarılı; lazy ortak 3D parçası yaklaşık 908 KB ve boyut uyarısı sürüyor.
- Chromium 1440×900 ve 390×844: dört ekran açıldı; son testte yatay taşma ve konsol hatası yok.
- Gerçek 3D masa tıklaması, üstten kamera görüntüsü değişimi, misafir perspektifi, API'ye demo rezervasyon kaydı ve iptali, WebGL kapalıyken 2D plan doğrulandı. Kaydırma hikâyesinin ikinci ve üçüncü adımları değişti.
- Üç Poly Haven modelinde sürükleme sonrası canvas görüntüsünün değiştiği ve WebGL kapalıyken menünün görsel alternatife geçtiği doğrulandı. Gerçek mobil cihaz, AR, kamera çarpışması, erişilebilirlik denetimi ve PostgreSQL test edilmedi.

## Onaylı görsel deneyim dalı

- Dokuz FastAPI/SQLite testi başarılı. Misafir yanıtında özel alanların bulunmaması, aynı zaman aralığına ikinci kaydın reddedilmesi ve geçmiş tarih kontrolü test edildi.
- TypeScript ve Vite derlemesi başarılı. Yeni ekranların Biome denetiminde hata veya uyarı yok. Stil düzeyinde şablon dizesi önerileri var.
- Chromium testleri karşılama, masa, kamera, rezervasyon, üç ürün taraması, demo sepet ve servis akışlarını kapsıyor. Mobil WebGL alternatifi ve azaltılmış hareket tercihi ayrıca deneniyor.
- Önceki panel testleri eski operasyon ekranını artık `/operations` rotasında açıyor. Eski smoke, scene-test, overhaul-check, immersive-flow-test, immersive-test ve food-test çalışmaları geçti. Yeni `/` rotası için etkileşimler `approved-flow.mjs` içindedir.

[Görsel inceleme](APPROVED_VISUAL_REVIEW.md)
