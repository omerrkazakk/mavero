# Mavero

Restoranınızın her anı, tek bir yerde. Sprint 01 yerel geliştirme demosu: React, FastAPI, SQLite ve WebGL restoran planı. **Üretime hazır değildir; kimlik doğrulama ve kiracı izolasyonu yoktur. Gerçek müşteri verisi kullanmayın.**

## Başlatma

İki PowerShell terminali açın:

```powershell
cd C:\Users\EXCALIBUR\mavero\backend
pip install -r requirements.txt
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

```powershell
cd C:\Users\EXCALIBUR\mavero\frontend
npm.cmd ci
npm.cmd run dev
```

`http://127.0.0.1:5173/welcome` tanıtım, `/login` demo giriş, `/` çalışma alanıdır. `http://127.0.0.1:8000/docs` API belgeleridir. SQLite dosyası ilk açılışta `backend/mavero-dev.sqlite3` konumunda oluşturulur, Git'e eklenmez. Test: `cd backend; python -m pytest -q`.

[İlerleme ve eksikler](docs/PROGRESS.md) · [Test raporu](docs/TEST_REPORT.md)

## Immersive Experience önizlemesi

Sunucular çalışırken `http://127.0.0.1:5173/immersive` adresini açın. Restoran, menü ve Studio önizlemeleri buradan birbirine bağlıdır. Üç gerçek 3D tarama ve örnek sepet yereldir; sipariş veya ödeme göndermez. [Görsel inceleme ve eksikler](docs/IMMERSIVE_REVIEW.md).

## Görsel onay önizlemesi

| Ekran | Yerel adres |
| --- | --- |
| Sinematik açılış ve kaydırmalı anlatım | http://127.0.0.1:5173/welcome |
| İşletme paneli ve masa yakın görünümü | http://127.0.0.1:5173/ |
| Misafir rezervasyonu | http://127.0.0.1:5173/reserve |
| Yemek menüsü | http://127.0.0.1:5173/guest/menu |
| Yerel demo masa ve adisyon | http://127.0.0.1:5173/guest/table |

Panelde numaralı masaya dokunmak canlı 3D incelemeyi başlatır. Menüde **360° incele** ürün taramasını açar. **Masada gör** destek bildiren cihazlarda görünür. Adisyon ve servis talepleri sekmenin demo oturumunda tutulur. Geliştirme API’si loopback üzerinde örnek verilerle kullanılmalıdır.

Frontend doğrulamaları `npm run build` ve `npm run lint` ile çalışır. İki sunucu açıkken `node approved-flow.mjs` etkileşimleri, `node approved-review.mjs final` beş çözünürlüğü kontrol eder. Kurulu Chromium farklı konumdaysa `CHROME_PATH` ile belirtilebilir. Akış testi örnek rezervasyon oluşturup iptal eder. [Ekran görüntüleri ve değerlendirme](docs/APPROVED_VISUAL_REVIEW.md).
