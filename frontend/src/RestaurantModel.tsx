import { useMemo, useEffect } from "react";
import { useGLTF, useTexture } from "@react-three/drei";
import * as T from "three";
import type { Table } from "./main";
export const places: [number, number][] = [
	[-3.65, -2.65],
	[-0.95, -2.65],
	[1.65, -2.65],
	[-3.65, -0.05],
	[-0.95, -0.05],
	[1.65, -0.05],
	[4.45, -0.05],
	[-3.65, 2.85],
	[-0.95, 2.85],
	[1.65, 2.85],
	[4.45, 2.85],
	[7.6, 1.55],
];
const vec = (list: number[][]) => list.map(([x, y]) => new T.Vector2(x, y));
const lathe = (list: number[][]) => new T.LatheGeometry(vec(list), 32);
type Placement = { p: number[]; r: number; s: number[] };
export function RestaurantModel({
	tables,
	onSelect,
}: {
	tables: Table[];
	onSelect: (id: number) => void;
}) {
	const furniture = useGLTF([
		"/models/dining_chair_02.glb",
		"/models/modern_arm_chair_01.glb",
		"/models/brass_vase_02.glb",
		"/models/flower_heliophila.glb",
		"/models/potted_plant_04.glb",
	]);
	const textures = useTexture(
		[
			"herringbone_parquet-Diffuse",
			"herringbone_parquet-nor_gl",
			"herringbone_parquet-Rough",
			"wood_table_001-Diffuse",
			"wood_table_001-nor_gl",
			"wood_table_001-Rough",
			"fabric_pattern_07-nor_gl",
		].map((n) => "/materials/" + n + ".jpg"),
	);
	const room = useMemo(() => {
		const world = new T.Group(),
			mats: T.Material[] = [],
			geos: T.BufferGeometry[] = [],
			maps = textures.map((t) => t.clone());
		maps.forEach((t, i) => {
			t.wrapS = t.wrapT = T.RepeatWrapping;
			t.repeat.set(i < 3 ? 6 : 1, i < 3 ? 4 : 1);
			if (i === 0 || i === 3) t.colorSpace = T.SRGBColorSpace;
			t.needsUpdate = true;
		});
		const mat = (p: T.MeshStandardMaterialParameters) => {
			const m = new T.MeshStandardMaterial(p);
			mats.push(m);
			return m;
		};
		const walnut = mat({
			map: maps[3],
			normalMap: maps[4],
			roughnessMap: maps[5],
			color: "#b99977",
			roughness: 0.6,
		});
		const green = mat({
			color: "#324937",
			normalMap: maps[6],
			normalScale: new T.Vector2(0.12, 0.12),
			roughness: 0.84,
		});
		const brass = mat({ color: "#c59c60", metalness: 0.85, roughness: 0.3 }),
			ceramic = mat({ color: "#f4ead9", roughness: 0.25 }),
			iron = mat({ color: "#242b25", metalness: 0.65, roughness: 0.45 }),
			linen = mat({ color: "#cec2a5", roughness: 0.9 }),
			light = mat({
				color: "#ffc775",
				emissive: "#ffb655",
				emissiveIntensity: 1.8,
			});
		const glass = mat({
			color: "#f5eee1",
			transparent: true,
			opacity: 0.34,
			metalness: 0.25,
			roughness: 0.1,
			side: T.DoubleSide,
			depthWrite: false,
		});
		const floorMat = mat({
			map: maps[0],
			normalMap: maps[1],
			roughnessMap: maps[2],
			roughness: 0.74,
			color: "#af9279",
		});
		const stone = mat({ color: "#bfb296", roughness: 0.6 }),
			wall = mat({ color: "#45503d", roughness: 0.88 });
		const batches = new Map<
			string,
			{
				geo: T.BufferGeometry;
				material: T.Material;
				poses: Placement[];
				ids: number[];
			}
		>();
		function part(
			name: string,
			geo: () => T.BufferGeometry,
			material: T.Material,
			p: number[],
			s = [1, 1, 1],
			r = 0,
			id = 0,
		) {
			let batch = batches.get(name);
			if (!batch) {
				const g = geo();
				geos.push(g);
				batch = { geo: g, material, poses: [], ids: [] };
				batches.set(name, batch);
			}
			batch.poses.push({ p, r, s });
			batch.ids.push(id);
		}
		const box = () => new T.BoxGeometry(),
			orb = () => new T.SphereGeometry(1, 20, 14);
		function block(
			n: string,
			m: T.Material,
			x: number,
			y: number,
			z: number,
			w: number,
			h: number,
			d: number,
			r = 0,
			id = 0,
		) {
			part(n, box, m, [x, y, z], [w, h, d], r, id);
		}
		block("parquet", floorMat, 1, -0.17, 0, 18, 0.32, 10.7);
		block("rear wall", wall, 1, 1.65, -5.2, 18, 3.3, 0.14);
		block("terrace", stone, -6.85, 0.018, 0, 2.15, 0.07, 10.5);
		for (const x of [-7.9, -5.8])
			for (let z = -4.8; z < 5; z += 1.2) {
				block("rail", iron, x, 0.53, z, 0.044, 1.06, 0.044);
			}
		for (const x of [-7.9, -5.8])
			block("rail", iron, x, 1.05, 0, 0.05, 0.06, 10.4);
		block("bar", green, 4.15, 0.54, -3.95, 6.6, 1.08, 0.84);
		block("marble", stone, 4.15, 1.11, -3.95, 6.8, 0.09, 0.98);
		for (let x = 0.93; x < 7.45; x += 0.115)
			block("bar ribs", walnut, x, 0.54, -3.51, 0.044, 1.05, 0.05);
		for (let y = 1.28; y < 3.16; y += 0.56) {
			block("shelf", walnut, 4.15, y, -4.9, 6.8, 0.06, 0.43);
			block("strip", light, 4.15, y - 0.038, -4.73, 6.64, 0.012, 0.018);
			for (let k = 0; k < 23; k++) {
				const x = 0.94 + k * 0.276;
				part(
					"bottle",
					() =>
						lathe([
							[0.044, 0],
							[0.047, 0.14],
							[0.029, 0.177],
							[0.019, 0.19],
							[0.019, 0.255],
							[0, 0.255],
						]),
					k % 2 ? green : brass,
					[x, y + 0.031, -4.86],
					[1, 0.75 + (k % 4) * 0.12, 1],
				);
			}
		}
		for (const x of [1.7, 3.9, 6.1]) {
			part(
				"brass dome",
				() =>
					lathe([
						[0.39, 0],
						[0.38, 0.07],
						[0.29, 0.2],
						[0.12, 0.28],
						[0.06, 0.29],
						[0.04, 0.37],
					]),
				brass,
				[x, 2.05, -3.88],
			);
			block("flex", iron, x, 2.81, -3.88, 0.012, 0.92, 0.012);
			part(
				"lamp glow",
				() => new T.CylinderGeometry(0.365, 0.365, 0.012, 32),
				light,
				[x, 2.055, -3.88],
			);
		}
		for (const x of [1.7, 2.8, 3.9, 5, 6.1]) {
			part(
				"stool",
				() =>
					lathe([
						[0.27, 0],
						[0.26, 0.055],
						[0.045, 0.095],
						[0.04, 0.68],
						[0.24, 0.69],
						[0.26, 0.74],
					]),
				brass,
				[x, 0, -3.12],
			);
			part("stool cushion", orb, green, [x, 0.76, -3.12], [0.26, 0.065, 0.26]);
		}
		block("VIP wall", wall, 9.7, 1.45, 0.7, 0.15, 2.9, 8.5);
		block("banquette", green, 8.92, 0.45, 0.95, 0.72, 0.28, 6.7);
		for (let z = -2.28; z < 4.3; z += 0.19)
			part("velvet channels", orb, green, [9.24, 0.83, z], [0.16, 0.47, 0.125]);
		const plate = () =>
			lathe([
				[0, 0],
				[0.092, 0],
				[0.146, 0.012],
				[0.162, 0.024],
				[0.161, 0.03],
				[0.137, 0.022],
				[0.104, 0.011],
				[0, 0.011],
			]);
		const stem = () =>
			lathe([
				[0, 0],
				[0.038, 0],
				[0.04, 0.003],
				[0.007, 0.008],
				[0.005, 0.085],
				[0.014, 0.091],
				[0.043, 0.115],
				[0.049, 0.151],
				[0.044, 0.185],
				[0.041, 0.185],
				[0.046, 0.151],
				[0.04, 0.118],
				[0.012, 0.095],
				[0, 0.093],
			]);
		const furnitureBatches = new Map<
			string,
			{ source: T.Mesh; matrices: T.Matrix4[]; ids: number[] }
		>();
		function furnish(
			index: number,
			x: number,
			y: number,
			z: number,
			height: number,
			angle: number,
			id: number,
		) {
			const original = furniture[index].scene;
			original.updateMatrixWorld(true);
			const model =
				index === 3
					? original.getObjectByName("flower_heliophila_small") || original
					: original;
			const bounds = new T.Box3().setFromObject(model),
				mid = bounds.getCenter(new T.Vector3()),
				k = height / (bounds.max.y - bounds.min.y);
			const transform = new T.Matrix4()
				.makeTranslation(x, y, z)
				.multiply(new T.Matrix4().makeRotationY(angle))
				.multiply(new T.Matrix4().makeScale(k, k, k))
				.multiply(
					new T.Matrix4().makeTranslation(-mid.x, -bounds.min.y, -mid.z),
				);
			model.traverse((obj) => {
				if (!(obj instanceof T.Mesh)) return;
				let group = furnitureBatches.get(obj.uuid);
				if (!group) {
					group = { source: obj, matrices: [], ids: [] };
					furnitureBatches.set(obj.uuid, group);
				}
				group.matrices.push(transform.clone().multiply(obj.matrixWorld));
				group.ids.push(id);
			});
		}
		for (const table of tables) {
			const [x, z] = places[table.id - 1] || [table.x, table.z],
				id = table.id;
			const radius = table.capacity > 4 ? 0.78 : 0.59;
			part(
				"pedestal",
				() =>
					lathe([
						[0.32, 0],
						[0.34, 0.018],
						[0.31, 0.04],
						[0.12, 0.06],
						[0.073, 0.09],
						[0.074, 0.68],
						[0.24, 0.72],
					]),
				iron,
				[x, 0.016, z],
				undefined,
				0,
				id,
			);
			if (id <= 3 || id === 8 || id === 10)
				part(
					"round top",
					() =>
						lathe([
							[0, 0],
							[0.97, 0],
							[1, 0.013],
							[1, 0.047],
							[0.986, 0.055],
							[0, 0.055],
						]),
					walnut,
					[x, 0.735, z],
					[radius, 1, radius],
					0,
					id,
				);
			else
				block(
					"walnut top",
					walnut,
					x,
					0.762,
					z,
					radius * 2,
					0.063,
					radius * 1.84,
					0,
					id,
				);
			part(
				"candle base",
				() =>
					lathe([
						[0.048, 0],
						[0.05, 0.006],
						[0.012, 0.016],
						[0.009, 0.134],
						[0.03, 0.145],
					]),
				brass,
				[x, 0.795, z],
				undefined,
				0,
				id,
			);
			part(
				"candle shade",
				() =>
					lathe([
						[0.069, 0],
						[0.068, 0.012],
						[0.042, 0.079],
						[0.038, 0.081],
					]),
				light,
				[x, 0.934, z],
				undefined,
				0,
				id,
			);
			if (id % 3 === 2) furnish(4, x - 0.12, 0.8, z + 0.09, 0.21, 0, id);
			else {
				furnish(2, x - 0.13, 0.8, z + 0.06, 0.14, id, id);
				furnish(3, x - 0.13, 0.92, z + 0.06, 0.16, id, id);
			}
			for (let j = 0; j < table.capacity; j++) {
				const a =
						(j * 2 * Math.PI) / table.capacity +
						(table.capacity === 4 ? Math.PI / 4 : 0),
					sin = Math.sin(a),
					cos = Math.cos(a),
					cx = x + sin * (radius + 0.33),
					cz = z + cos * (radius + 0.33);
				furnish(
					id % 3 === 0 || id === 12 ? 1 : 0,
					cx,
					0,
					cz,
					0.85,
					a + Math.PI,
					id,
				);
				const px = x + sin * radius * 0.64,
					pz = z + cos * radius * 0.64;
				part("plate", plate, ceramic, [px, 0.798, pz], undefined, 0, id);
				block("napkin", linen, px, 0.816, pz, 0.155, 0.022, 0.107, a, id);
				part(
					"stemware",
					stem,
					glass,
					[px + cos * 0.11 - sin * 0.15, 0.797, pz - sin * 0.11 - cos * 0.15],
					undefined,
					0,
					id,
				);
				for (const offset of [-0.183, 0.182])
					block(
						"cutlery",
						brass,
						px + cos * offset,
						0.805,
						pz - sin * offset,
						0.017,
						0.009,
						0.19,
						a,
						id,
					);
			}
		}
		for (const { source, matrices, ids } of furnitureBatches.values()) {
			let material = source.material;
			if (!Array.isArray(material) && material.name.includes("pillow")) {
				const cloth = material.clone() as T.MeshStandardMaterial;
				cloth.map = null;
				cloth.roughness = 0.94;
				cloth.metalness = 0;
				cloth.color.set("#445c43");
				mats.push(cloth);
				material = cloth;
			}
			const mesh = new T.InstancedMesh(
				source.geometry,
				material,
				matrices.length,
			);
			matrices.forEach((matrix, i) => {
				mesh.setMatrixAt(i, matrix);
			});
			mesh.castShadow = true;
			mesh.receiveShadow = true;
			mesh.userData.tableIds = ids;
			world.add(mesh);
		}
		const node = new T.Object3D();
		for (const batch of batches.values()) {
			const mesh = new T.InstancedMesh(
				batch.geo,
				batch.material,
				batch.poses.length,
			);
			mesh.castShadow = batch.material !== glass;
			mesh.receiveShadow = true;
			mesh.userData.tableIds = batch.ids;
			batch.poses.forEach(({ p, s, r }, i) => {
				node.position.fromArray(p);
				node.scale.fromArray(s);
				node.rotation.set(0, r, 0);
				node.updateMatrix();
				mesh.setMatrixAt(i, node.matrix);
			});
			world.add(mesh);
		}
		return {
			world,
			dispose: () => {
				world.children.forEach((o) => {
					(o as T.InstancedMesh).dispose();
				});
				geos.forEach((g) => {
					g.dispose();
				});
				mats.forEach((m) => {
					m.dispose();
				});
				maps.forEach((t) => {
					t.dispose();
				});
			},
		};
	}, [textures, furniture, tables]);
	useEffect(() => room.dispose, [room]);
	return (
		// biome-ignore lint/a11y/noStaticElementInteractions: R3F handles mesh picking. Every table also has an HTML selection button.
		<primitive
			object={room.world}
			onClick={(event: {
				object: T.Object3D;
				instanceId?: number;
				stopPropagation: () => void;
			}) => {
				const id = event.object.userData.tableIds?.[event.instanceId ?? -1];
				if (id) {
					event.stopPropagation();
					onSelect(id);
				}
			}}
		/>
	);
}
