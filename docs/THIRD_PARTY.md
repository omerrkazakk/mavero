# Kaynaklar ve lisanslar

- [React Three Fiber](https://github.com/pmndrs/react-three-fiber), [Drei](https://github.com/pmndrs/drei), [Three.js](https://github.com/mrdoob/three.js): MIT, npm bağımlılıkları.
- [Lucide](https://github.com/lucide-icons/lucide): ISC; ikon bağımlılığı.
- [Playwright](https://github.com/microsoft/playwright): Apache-2.0; tarayıcı test bağımlılığı.
- [Poly Haven lisansı](https://polyhaven.com/license): CC0; incelendi, varlık indirilmedi veya kullanılmadı. Harici GLB veya fotoğraf kullanılmadı.
- Yerel kurulu imagegen skill ve OpenAI yerleşik görüntü üretim aracı ile üç tasarım yönü için tek konsept panosu üretildi: `docs/design-directions.png`. Bu görüntü uygulama varlığı değildir; yalnızca tasarım araştırmasıdır.
- Anthropic ve OpenAI skills katalogları araştırıldı; ayrıca skill yüklenmedi. Linear, Stripe ve SevenRooms sayfaları bilgi hiyerarşisi açısından incelendi; Resy sayfasının erişilebilir çıktısı sınırlıydı.

Bağımlılıkların kesin sürümleri `frontend/package-lock.json` içindedir. Kapsamlı bağımlılık güvenliği denetimi yapılmadı.

## Immersive Experience 3.0 varlıkları

- [Poly Haven](https://polyhaven.com/license), CC0: [carrot_cake](https://polyhaven.com/a/carrot_cake), [strawberry_chocolate_cake](https://polyhaven.com/a/strawberry_chocolate_cake), [croissant](https://polyhaven.com/a/croissant) glTF modelleri, 1K dokular ve varlık küçük görselleri. Dosyalar resmî API metadata boyutlarıyla kontrol edildi.
- Mint, CC0: [wooden-dining-chair](https://mint.gg/free-3d-models/wooden-dining-chair), [potted-monstera-plant](https://mint.gg/free-3d-models/potted-monstera-plant), [classic-cheeseburger](https://mint.gg/free-3d-models/classic-cheeseburger), [margherita-pizza](https://mint.gg/free-3d-models/margherita-pizza), [apple-pie](https://mint.gg/free-3d-models/apple-pie), GLB ve model önizlemeleri. Pizza/burger/turta modelleri stilizedir.
- `frontend/public/images/vento-interior.png` ve `photo-*.png`: OpenAI yerleşik imagegen ile bu proje için üretildi; gerçek restoran ya da gerçek menü fotoğrafı değildir.
- Araştırıldı ancak kurulmadı: Google model-viewer (güncel 4.4.0, Three.js ^0.183 gerektiriyor; proje 0.180 kullanıyor), GSAP ve Motion. AR uygulanmadı.

### Görsel üretim istemleri

- İç mekân: “Photorealistic cinematic interior photograph of an original modern Mediterranean bistro at blue hour, dark forest green banquette seating, warm walnut, natural stone, amber candlelight, beautiful linen table settings, broad window light, authentic carefully composed space. No people, no logos, no text, no watermarks. Editorial hospitality photography with deep shadows and controlled highlights, sophisticated and inviting. Wide landscape composition with visual interest weighted to the right and subdued darker left space for white text.”
- Pizza: “Photorealistic editorial restaurant food photography: a wood-fired margherita pizza on a dark handmade ceramic plate, natural tomato, melted mozzarella and basil, warm directional restaurant light, charcoal olive backdrop, appetizing and premium, three-quarter overhead view, no text, no people, square image.”
- Burger: “Photorealistic editorial restaurant food photography: an artisanal cheeseburger with toasted bun, cheese, fresh lettuce and tomato on a dark ceramic plate, warm directional restaurant light, charcoal olive backdrop, appetizing and premium, three-quarter view, no text, no people, square image.”
- Turta: “Photorealistic editorial restaurant food photography: a rustic apple tart with delicate pastry and sliced apples on a dark handmade ceramic plate, warm directional restaurant light, charcoal olive backdrop, appetizing and premium, three-quarter overhead view, no text, no people, square image.”
