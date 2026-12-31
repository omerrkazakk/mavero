import { NodeIO, getBounds } from "@gltf-transform/core";
import {
	dedup,
	prune,
	weld,
	simplify,
	textureCompress,
} from "@gltf-transform/functions";
import { MeshoptSimplifier } from "meshoptimizer";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import sharp from "sharp";
const assets = [
	"dining_chair_02",
	"modern_arm_chair_01",
	"brass_vase_02",
	"flower_heliophila",
	"potted_plant_04",
];
const work = await mkdtemp(path.join(tmpdir(), "vento-assets-"));
for (const name of assets) {
	const response = await fetch("https://api.polyhaven.com/files/" + name);
	if (!response.ok) throw Error("Metadata " + response.status);
	const entry = (await response.json()).gltf["1k"].gltf;
	const folder = path.join(work, name);
	for (const [file, asset] of Object.entries({
		...entry.include,
		[name + ".gltf"]: entry,
	})) {
		if (
			!/^(textures\/)?[\w.-]+$/.test(file) ||
			new URL(asset.url).hostname !== "dl.polyhaven.org"
		)
			throw Error("Invalid asset path");
		const r = await fetch(asset.url);
		if (!r.ok) throw Error(asset.url);
		const data = Buffer.from(await r.arrayBuffer());
		if (
			data.length !== asset.size ||
			createHash("md5").update(data).digest("hex") !== asset.md5
		)
			throw Error("Asset integrity " + file);
		const target = path.join(folder, file);
		await mkdir(path.dirname(target), { recursive: true });
		await writeFile(target, data);
	}
	const io = new NodeIO(),
		doc = await io.read(path.join(folder, name + ".gltf"));
	await MeshoptSimplifier.ready;
	await doc.transform(
		weld(),
		simplify({ simplifier: MeshoptSimplifier, ratio: 0.55, error: 0.001 }),
		dedup(),
		prune(),
		textureCompress({ encoder: sharp, resize: [512, 512], quality: 85 }),
	);
	await io.write("public/models/" + name + ".glb", doc);
	console.log(name, getBounds(doc.getRoot().listScenes()[0]));
}
