# Test raporu

- `python -m pytest -q -p no:cacheprovider --disable-warnings`: 8 başarılı, 0 başarısız. Dört mevcut test ve SQLite kalıcılık, kapasite, çakışma, iptal, eşzamanlılık ve öneri senaryoları. Ortamın pytest-asyncio eklentisinden 281 uyarı ve Windows geçici dizin temizliğinde izin uyarısı görüldü.
- `npm run build`: başarılı; yaklaşık 1,2 MB JS paketi için Vite boyut uyarısı var.
- Chromium/Playwright: 1440 ve 390 piksel; 3D masa tıklama ve detay paneli, kamera yakınlaşmasının ekran görüntüsü, rezervasyon formu ve kayıt, 2D seçim, mobil taşma kontrolü. Son kontrollerde konsol hatası yok. Kameranın kesin konumu otomatik sayısal testle doğrulanmadı.
- PostgreSQL bağlantı ve eşzamanlılık testleri çalıştırılmadı. Çok kiracılı güvenlik, kimlik doğrulama ve WebSocket testleri yok.
