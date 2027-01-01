# Güvenlik

## Uygulananlar

- Parolalar scrypt ile saklanır. Oturum çerezi HttpOnly'dir, veritabanında yalnızca özeti durur. Üretimde Secure zorunludur.
- Her yönetim isteğinde üyelik, şube ve rol sunucuda denetlenir. Başka işletmenin kaydı 404 döner.
- GET dışındaki isteklerde `X-Mavero` başlığı aranır; CORS kapalıdır.
- Masa oturumu QR adresi ve masaya özel dört haneli kod ister; kod denemeleri sınırlıdır, adisyon kapanınca oturum biter.
- Giriş, kayıt, rezervasyon ve kod denemelerinde hız sınırı vardır.
- `.env` Git'e eklenmez. Veritabanı parolası her kurulumda rastgele üretilir ve yalnızca yerel adresten erişilir.
- `/docs` ve `/dev/pages` üretimde kapalıdır. Sayfa kataloğu yetki vermez; her sayfa kendi denetiminden geçer.

## İnternete açmadan önce gerekenler

- HTTPS ve ters vekil arkasında `MAVERO_ENV=production`
- Gerçek istemci adresini doğru aktaran vekil ayarı; hız sınırı istemci adresine bakar
- Birden çok API süreci kullanılacaksa hız sınırı için ortak depo (şu an süreç belleğinde)
- E-posta doğrulama ve parola sıfırlama
- Düzenli yedek ve geri yükleme denemesi
- KVKK aydınlatma metni, saklama süresi ve silme talepleri
- Bağımsız güvenlik testi ve Python bağımlılıkları için açık taraması; ikisi de yapılmadı
