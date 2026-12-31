import { NodeIO, getBounds } from "@gltf-transform/core";
import { dedup, prune, weld, simplify } from "@gltf-transform/functions";
import { MeshoptSimplifier } from "meshoptimizer";
import sharp from "sharp";
const [source, destination, width] = process.argv.slice(2);
if (!source || !destination || !(Number(width) > 0))
	throw Error("Expected input.glb output.glb width-in-metres");
const io = new NodeIO(),
	doc = await io.read(source);
await MeshoptSimplifier.ready;
await doc.transform(
	weld(),
	simplify({ simplifier: MeshoptSimplifier, ratio: 0.65, error: 0.001 }),
	dedup(),
	prune(),
);
for (const texture of doc.getRoot().listTextures()) {
	const input = texture.getImage();
	if (!input) continue;
	const image = sharp(input).resize({
		width: 1024,
		height: 1024,
		fit: "inside",
		withoutEnlargement: true,
	});
	const alpha = (await image.metadata()).hasAlpha;
	texture
		.setImage(
			await (alpha ? image.png() : image.jpeg({ quality: 86 })).toBuffer(),
		)
		.setMimeType(alpha ? "image/png" : "image/jpeg");
}
const scene = doc.getRoot().listScenes()[0],
	bounds = getBounds(scene);
const scale =
	Number(width) /
	Math.max(bounds.max[0] - bounds.min[0], bounds.max[2] - bounds.min[2]);
const group = doc
	.createNode("Real-world scale")
	.setScale([scale, scale, scale])
	.setTranslation([
		(-(bounds.min[0] + bounds.max[0]) * scale) / 2,
		-bounds.min[1] * scale,
		(-(bounds.min[2] + bounds.max[2]) * scale) / 2,
	]);
for (const child of scene.listChildren()) group.addChild(child);
scene.addChild(group);
await io.write(destination, doc);
console.log(destination, getBounds(scene));
