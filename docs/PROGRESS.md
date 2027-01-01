# İlerleme

## 1 Ocak 2027, sürüm 1.0.0 (`feat/productization`)

- **Veri ve güvenlik:** PostgreSQL, Alembic, çok işletmeli yapı, altı rol, sunucuda kiracı denetimi, veritabanı seviyesinde rezervasyon çakışma kısıtı.
- **Tasarım stüdyosu:** 3D sürükle bırak, taşıma, döndürme, ölçekleme, geri alma, taslak ve yayın ayrımı.
- **Yönetim:** canlı plan, rezervasyon, bekleme, sipariş, salon, masa, menü, müşteri, rapor, personel, ayarlar tek tasarımda.
- **Misafir:** restoran ana sayfası, plandan masa seçimi, menünün tamamı ve ürün ayrıntısı, rezervasyon fişi (plandaki yer, takvim, yol tarifi), bu cihazdaki rezervasyonlar, QR ile masa oturumu, sipariş, istekler.
- **Operasyon:** servis, mutfak, kasa kaydı.
- **Tanıtım:** sekiz sahneli, geri alınabilir 3D kaydırma; azaltılmış hareket ve WebGL olmayan cihazlar için görselli sürüm.
- **Başlatma:** `MAVERO_BASLAT.bat`, `MAVERO_DURDUR.bat`.

## Yok veya sınırlı

- İnternetten ödeme ve POS bağlantısı yok; kasa yalnızca kayıt tutar.
- E-posta, SMS ve WhatsApp gönderimi yok. Parola sıfırlama da bu nedenle yok.
- Müşteri hesabı yok; Rezervasyonlarım listesi yalnızca rezervasyonun yapıldığı cihazda durur.
- AR yalnızca destekleyen telefonda ve HTTPS adresinde açılır; gerçek telefonda denenmedi.
- Anlık güncelleme düzenli sorguyla yapılır.
- Hız sınırı tek API süreci içindir.
- Yerel adreste üretilen QR kodu başka cihazdan açılmaz.
- İnternete açılmadan önce yapılacaklar: [SECURITY.md](SECURITY.md).

Önceki sprint notları Git geçmişindedir.
