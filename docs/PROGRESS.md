# İlerleme — Sprint 01

React/Vite arayüzü, tanıtım ve demo giriş sayfaları, gerçek R3F/WebGL sahnesi, 12 masa, kamera odağı, 2D alternatif, rezervasyon formu ve bekleme listesi geliştirildi. API kaynaklı özetler ve yerel SQLite kalıcı kayıtlar çalışır. API rezervasyon oluşturma, güncelleme, iptal ve öneriyi destekler.

SQLite geliştirme alternatifidir: kimlik doğrulama, rol ve kiracı izolasyonu yoktur. Yalnızca 127.0.0.1 üzerinde sentetik verilerle çalıştırılmalıdır. PostgreSQL servisi parola istedi; güvenli bağlantı, izole veritabanı, SQLAlchemy/Alembic ve exclusion constraint henüz yoktur. Docker CLI kullanıcı yapılandırmasına ve daemon'a erişemedi. GitHub oturumu geçersiz.

Kalanlar: PostgreSQL üzerinde eşzamanlılık testi, güvenlik, giriş, gerçek zamanlı WebSocket, zaman çizelgesi, rezervasyon düzenleme arayüzü, grafik kalite/erişilebilirlik ve tüm sprint kabul kriterleri. Bu sürüm üretime hazır değildir.

## Tasarım revizyonu 2.0

Yeni logo/favicon, kompakt operasyon çalışma alanı, açık/koyu tema, genişletilebilir sahne, seçili masa incelemesi, misafir perspektifi, durum etiketleri ve gerçek rezervasyonlarla masa zaman çizelgesi eklendi. WebGL sahnesi lazy-load edilir; model geometrisi özgün ve prosedüreldir. Detaylı GLB, HDRI, gerçekçi malzeme ve çarpışmasız kamera henüz yoktur. Müşteri portalı ve dijital masa deneyimi uygulanmadı. Giriş/güvenlik ve PostgreSQL sınırları sürer.

## Immersive Experience 3.0 — onay öncesi

Dört ayrı demo ekranı `/immersive` altında geliştirildi. Gerçek 3D yemek taramaları, yerel rezervasyon, 2D alternatif ve örnek sepet çalışır. Kullanıcı görsel onayı bekleniyor. Diğer modüllere tasarım uygulanmadı. Ayrıntı ve sınırlamalar: `IMMERSIVE_REVIEW.md`.

## İlk görsel onay sürümü

`redesign/approved-visual-experience` dalında karşılama, işletme, masa inceleme, rezervasyon, yemek ve dijital masa ekranları eklendi. Mevcut operasyon formları `/operations` üzerinden erişilebilir. Yeni misafir akışı yalnızca masa ve uygunluk verilerini okur. Rezervasyon yazma işlemi mevcut SQLite transaction'ını kullanır. QR sipariş yetkisi ve canlı mutfak entegrasyonu sonraki aşamadadır. [Görsel inceleme ve test kapsamı](APPROVED_VISUAL_REVIEW.md).
