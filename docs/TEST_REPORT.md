# Test raporu, 1 Ocak 2027

| Denetim | Sonuç |
|---|---|
| Arka uç, PostgreSQL | 24 geçti |
| Arka uç, SQLite | 23 geçti, 1 atlandı (yalnızca PostgreSQL'de bulunan kısıt) |
| TypeScript ve üretim derlemesi | Geçti |
| Lint | Hata yok, 7 uyarı |
| Sayfa kataloğu ile rotalar | 29 sayfa eşleşiyor |
| Uçtan uca senaryo | 13 kurulum ve rezervasyon, 4 servis adımı, yeniden başlatma sonrası doğrulama geçti |
| 26 sayfa, 5 genişlik (1920, 1440, 1280, 768, 390) | 130 görünümde konsol hatası, başarısız istek veya yatay taşma yok |
| Yeni müşteri sayfaları, 5 genişlik | 40 görünüm; yalnızca bilerek açılan geçersiz QR adresi 404 verdi, taşma yok |
| Açılış kaydırması, ileri ve geri | 1440, 390 ve azaltılmış hareket: ortanca 16,7 ms kare, hata yok |
| `npm audit`, üretim bağımlılıkları | Bilinen açık yok |
| BAT: ilk açılış, ikinci tıklama, durdurma, yeniden açma, çöken arayüzü toparlama | Geçti, kayıtlar korundu |

Kaydırma ölçümü RTX 4050 ekran kartlı bilgisayarda, telefon ölçümü aynı bilgisayarda küçültülmüş pencerede yapıldı; gerçek telefon denenmedi.

Bir koşuda arayüz süreci hata yazmadan kapandı. Aynı yük sonraki koşularda sorun çıkarmadı ve kök neden kanıtlanamadı. Süreçler artık açan pencerenin girdisine bağlı değil; kapanırsa `MAVERO_BASLAT.bat` yeniden başlatır.

Yapılmadı: Safari ve Firefox, ekran okuyucu, yük testi, bağımsız güvenlik testi, Python bağımlılıkları için açık taraması.
