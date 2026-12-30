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
