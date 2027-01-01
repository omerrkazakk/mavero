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

## Onaylı görsel deneyim dalında eklenen varlıklar

| Yerel varlık | Kaynak ve lisans | Projedeki işlem |
| --- | --- | --- |
| `public/models/vento-pizza.glb` | [Pizza Photogrammetry, alexpremiumgame](https://sketchfab.com/3d-models/7639f6843cf54925a9a5037385ddfeae), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | Objaverse dağıtımı, sadeleştirme, doku optimizasyonu, demo genişliği 32 cm |
| `public/models/vento-burger.glb` | [Hamburger photogrammetry low poly, vicente betoret ferrero](https://sketchfab.com/3d-models/252c13cb58b440f29189a51dbf847fec), CC BY 4.0 | Objaverse dağıtımı, aynı işlemler, demo genişliği 13 cm |
| `public/models/vento-cake.glb` | [Carrot Cake](https://polyhaven.com/a/carrot_cake), CC0 | glTF'den optimize GLB, demo genişliği 12 cm |
| Sandalyeler | [Dining Chair 02](https://polyhaven.com/a/dining_chair_02), [Modern Arm Chair 01](https://polyhaven.com/a/modern_arm_chair_01), CC0 | Geometri sadeleştirme, 512 px dokular, örnekleme ve kumaş renk ayarı |
| Sofra ve bitkiler | [Brass Vase 02](https://polyhaven.com/a/brass_vase_02), [Flower Heliophila](https://polyhaven.com/a/flower_heliophila), [Potted Plant 04](https://polyhaven.com/a/potted_plant_04), CC0 | Ölçekleme ve örnekleme |
| `public/materials/` | [Herringbone Parquet](https://polyhaven.com/a/herringbone_parquet), [Wood Table 001](https://polyhaven.com/a/wood_table_001), [Fabric Pattern 07](https://polyhaven.com/a/fabric_pattern_07), [Brown Photostudio 02](https://polyhaven.com/a/brown_photostudio_02), CC0 | 1K ahşap ve kumaş haritaları, HDR ortam aydınlatması |
| `public/images/welcome.webp`, `floor.webp`, `table-window.webp` | Bu proje için OpenAI ImageGen ile üretilen restoran görselleri | Karşılama kompozisyonu, etiketli mimari genel görünüm ve ilk masa görseli. Serbest kameranın geometrisi R3F ile ayrıca oluşturuldu. |
| Inter değişken yazı tipi | [Inter](https://rsms.me/inter/), SIL Open Font License 1.1 | Latin ve Latin Extended WOFF2 ile lisans `public/fonts/` içinde |
| `public/viewer/model-viewer.min.js` | [Google model-viewer 4.3.0](https://github.com/google/model-viewer), Apache-2.0 | Resmî tarayıcı dağıtımı ve lisans proje içinde. Ayrı modül olarak yalnızca ürün incelemesinde yüklenir. |

Yemek taramalarının yazarları menünün içerik ayrıntılarındaki kaynak bağlantısında da belirtilir. Gerçek porsiyon ölçüleri restoran tarafından teyit edilmelidir.

### Araç ve uyumluluk incelemesi

React 19, Three.js 0.180.0, Fiber 9.8.2 ve Drei 10.7.9 birlikte derlendi. Kamera için Drei'nin kullandığı [camera-controls 3.1.2](https://github.com/yomotsu/camera-controls) kullanıldı. Three.js, Fiber, Drei, Camera Controls, Motion ve glTF Transform MIT lisanslıdır. GSAP 3.15.1 ve ScrollTrigger, [GSAP Standard License](https://gsap.com/standard-license/) kapsamındadır. Model-viewer 4.3'ün npm eş bağımlılığı Three.js 0.183 ister. Tarayıcı dağıtımı ayrı yüklendiği için R3F'nin Three.js sürümü korunur. Tarayıcı doğrulaması Apache-2.0 lisanslı Playwright ile yapıldı.

Anthropic ve OpenAI skill katalogları, UI UX Pro Max, pmndrs/postprocessing, glTF Transform, GSAP, Motion, model-viewer ve Playwright depoları değerlendirildi. Yeni bir tasarım skill'i veya Blender eklentisi kurulmadı. Bu dalda mobilya taramaları, instancing, HDR, doku haritaları ve Three.js tone mapping kullanıldı. Blender ile modellenmiş özel bir restoran dosyası üretilmedi. Yemek hazırlama ve mobilya dönüştürme işlemleri `frontend/prepare-dish.mjs` ve `frontend/prepare-furniture.mjs` içinde bulunur.

## Sürüm 1.0.0 eklemeleri

- Yazı tipleri: Figtree ve Source Serif 4, SIL Open Font License 1.1 (`@fontsource-variable`).
- React Router, TanStack Query: MIT. uqr (QR kodu): MIT. GSAP: Standard License.
- `public/images/scenes/`: Mavero'nun kendi 3D sahnesinden alınan görüntüler.
- 3dqrmenu.com ve menu-3d.com yalnızca incelendi; kod, görsel veya metin alınmadı.
