# Mavero tasarım sistemi

| Renk | Değer | Kullanım |
|---|---|---|
| Orman | `#14201B`, `#101A15` | Gezinme, operasyon ekranları, 3D zemin |
| Kağıt | `#F4F0E7`, `#F5F3ED` | Yönetim ve misafir zemini |
| Bakır | `#B87546` | Vurgu; yazı taşıyan düğmelerde okunaklılık için koyu tonu |
| Altın | `#D6A66D` | Koyu zeminde vurgu |

Yazı: platformda Figtree, misafir ekranlarında başlık ve içerik için Source Serif 4.

- Ortak değişkenler ve bileşenler: `frontend/src/styles/base.css`, `frontend/src/ui`.
- Yönetim sayfaları tek kabuğu (`pages/studio/Shell.tsx`) paylaşır. Operasyon ve misafir ekranlarının düzeni ayrı, dili aynıdır.
- Restoran markası yalnızca misafir ekranlarını etkiler. Seçilen rengin yazı karşıtlığı yetersizse otomatik koyulaştırılır veya açılır.
- Durumlar renkle birlikte metinle de verilir. Klavye odağı görünür, azaltılmış hareket tercihi uygulanır.
- Yükleme: ilk açılışta markalı ekran, sayfa geçişinde mevcut ekran korunur, veri gelirken iskelet görünür, hata olursa yeniden deneme sunulur. Yapay bekleme ve sahte yüzde yoktur.
