# Mimari

Modüler monolit: tek FastAPI uygulaması, tek PostgreSQL veritabanı, tek React istemcisi.

| Katman | Yer | Görev |
|---|---|---|
| HTTP | `backend/app/routers` | Doğrulama, yetki, yanıt |
| İş kuralları | `backend/app/services` | Rezervasyon, plan, örnek veri |
| Veri | `backend/app/models.py`, `backend/migrations` | SQLAlchemy 2 modelleri, Alembic |
| Arayüz | `frontend/src/pages` | Yönetim, misafir, operasyon, tanıtım |
| 3D | `frontend/src/scene` | Aynı plan verisinden 3D sahne, 2D plan ve düzenleyici |

## Veri hiyerarşisi

İşletme → restoran → şube → kat → salon → bölge, masa ve mobilya. Üyelik işletmeye, istenirse tek bir şubeye bağlıdır. Marka ve menü restorana, plan ve operasyon şubeye aittir.

## Plan: taslak ve yayın

Düzenleyici taslağa yazar. Yayınlama tek işlemde masaları eşitler. Canlı ekran ve misafir sayfası yalnızca yayını okur. Açık oturumu veya gelecek rezervasyonu olan masa silinemez.

## Rezervasyon çakışması

Uygunluk denetimi ve kayıt aynı veritabanı işlemindedir. PostgreSQL'de `ex_reservation_overlap` dışlama kısıtı, eşzamanlı isteklerde bile aynı masaya iki kayıt yazılmasını engeller. SQLite geliştirme seçeneğinde bu kısıt yoktur.

## Para ve zaman

Para `Decimal` ve veritabanında `NUMERIC`; tarihler saat dilimli saklanır, restoranın saat diliminde gösterilir.

## Canlı güncelleme

Ekranlar 4 ile 15 saniye arasında düzenli sorgu yapar. WebSocket yoktur.

## Eski kod

`backend/legacy` ve `frontend/legacy` derlenmez ve çalıştırılmaz; geçmiş sürümler silinmemesi için tutulur.
