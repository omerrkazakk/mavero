# Mavero

Restoranlar için 3D salon tasarımı, masa seçerek rezervasyon, dijital menü, masadan sipariş, mutfak, servis ve kasa. Birden çok işletme, restoran ve şube aynı kurulumda birbirinden ayrı çalışır.

## Başlatma (Windows)

`MAVERO_BASLAT.bat` dosyasına çift tıklayın. İlk açılışta bağımlılıkları kurar, bu klasöre özel bir PostgreSQL kümesi ve rastgele parola oluşturur, şemayı günceller, arayüzü derler ve tarayıcıyı açar. Sonraki açılışlarda yalnızca eksik olanı yapar; kayıtları sıfırlamaz. Zaten çalışıyorsa ikinci kopya açmaz.

Durdurmak için `MAVERO_DURDUR.bat`. Yalnızca Mavero'nun kendi başlattığı süreçleri kapatır, kayıtlar kalır.

Gerekenler: Python 3.11 veya üstü, Node.js 20.19 veya üstü, PostgreSQL 15 veya üstü (yalnızca programları kullanılır; var olan PostgreSQL hizmetinize dokunulmaz).

Varsayılan adres `http://127.0.0.1:5173`. Port doluysa Mavero o programı kapatmaz, sıradaki boş porta geçer ve adresi pencereye yazar. Sorun olursa günlükler `.run` klasöründedir.

## İlk kullanım

1. **Hesap aç** sayfasından hesabınızı oluşturun.
2. **Yeni işletme oluştur** ile boş başlayın ya da **Örnek işletmeyi yükle** ile Vento'yu deneyin. Örnek işletme panelde açıkça belirtilir, kendi işletmenize karışmaz.
3. Tasarım stüdyosunda salonu kurun, **Kaydet** ve **Yayınla** deyin. Misafirler yalnızca yayınlanmış planı görür.

Sayfaların tamamı, rolleri ve bilinen eksikleri: [docs/PAGES.md](docs/PAGES.md).

## Geliştirme

```powershell
cd backend
.venv\Scripts\python -m uvicorn app.main:app --port 8000 --reload
```

```powershell
cd frontend
npm.cmd run dev
```

`MAVERO_API_PORT` arayüzün bağlanacağı API portunu değiştirir. Veritabanı adresi `.env` içindeki `DATABASE_URL` değeridir; örnek için `.env.example`. SQLite de çalışır, ancak çakışma kısıtını veritabanı seviyesinde vermez ve üretimde kullanılmamalıdır.

Testler:

```powershell
cd backend; python -m pytest
```

```powershell
cd frontend; npm.cmd run build; npm.cmd run lint; node scripts/pages.mjs --check
```

Uçtan uca senaryo, çalışan uygulamaya karşı `frontend` klasöründen sırayla `node tests/e2e.mjs kur`, `servis`, `dogrula` ile çalışır. Gerçek kayıt oluşturduğu için `MAVERO_DATABASE=mavero_e2e` ile açılmış ayrı bir veritabanında kullanın.

## Belgeler

[Mimari](docs/ARCHITECTURE.md), [Güvenlik](docs/SECURITY.md), [Tasarım sistemi](docs/DESIGN_SYSTEM.md), [İlerleme ve eksikler](docs/PROGRESS.md), [Test raporu](docs/TEST_REPORT.md), [Yol haritası](docs/ROADMAP.md), [Kaynaklar ve lisanslar](docs/THIRD_PARTY.md)
