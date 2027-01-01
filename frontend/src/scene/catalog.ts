import type { Hall, Kind, SceneObject, TableProps } from "../lib/types";

export const FABRICS: Record<string, [string, string]> = {
	ivory: ["Fildişi", "#ddd0b8"],
	forest: ["Orman yeşili", "#34503f"],
	cognac: ["Konyak", "#a2623a"],
	sand: ["Kum", "#bfa682"],
	charcoal: ["Antrasit", "#3d423e"],
};
export const WALLS: Record<string, [string, string]> = {
	plaster: ["Sıcak sıva", "#cbbda4"],
	forest: ["Orman yeşili", "#33493c"],
	stone: ["Doğal taş", "#b3a58c"],
	white: ["Kırık beyaz", "#e9e2d3"],
	brick: ["Kiremit", "#96583e"],
};
export const ZONES: Record<string, [string, string]> = {
	gold: ["Altın", "#d6a66d"],
	green: ["Yeşil", "#6c9a77"],
	copper: ["Bakır", "#b87546"],
	blue: ["Mavi", "#7394a8"],
};
export const SURFACES: Record<string, string> = {
	parquet: "Balıksırtı parke",
	oak: "Düz ahşap",
	stone: "Doğal taş",
	tile: "Karo",
	concrete: "Beton",
};
export const HALL_KINDS: Record<string, string> = { indoor: "İç salon", terrace: "Teras", vip: "VIP alan" };

export type Entry = {
	id: string;
	label: string;
	group: string;
	kind: Kind;
	size: [number, number, number];
	y?: number;
	props?: Record<string, unknown>;
};
const table = (shape: string, capacity: number): Record<string, unknown> => ({
	shape,
	capacity,
	seating: shape === "rect" ? "sides" : "around",
	chair: "barrel",
	color: "ivory",
	accessible: false,
	active: true,
	merged_into: null,
});
export const LIBRARY: Entry[] = [
	{ id: "round2", label: "Yuvarlak, 2 kişi", group: "Masalar", kind: "table", size: [0.9, 0.9, 0.76], props: table("round", 2) },
	{ id: "round4", label: "Yuvarlak, 4 kişi", group: "Masalar", kind: "table", size: [1.15, 1.15, 0.76], props: table("round", 4) },
	{ id: "square4", label: "Kare, 4 kişi", group: "Masalar", kind: "table", size: [1.1, 1.1, 0.76], props: table("square", 4) },
	{ id: "rect6", label: "Dikdörtgen, 6 kişi", group: "Masalar", kind: "table", size: [1.9, 1, 0.76], props: table("rect", 6) },
	{ id: "rect8", label: "Uzun masa, 8 kişi", group: "Masalar", kind: "table", size: [2.6, 1.05, 0.76], props: { ...table("rect", 8), seating: "around" } },
	{ id: "zone", label: "Bölge sınırı", group: "Bölge", kind: "zone", size: [5, 4, 0.01] },
	{ id: "chair", label: "Kollu sandalye", group: "Oturma", kind: "chair", size: [0.62, 0.62, 0.82], props: { variant: "barrel", color: "ivory" } },
	{ id: "classic", label: "Klasik sandalye", group: "Oturma", kind: "chair", size: [0.5, 0.56, 0.95], props: { variant: "classic", color: "" } },
	{ id: "lounge", label: "Dinlenme koltuğu", group: "Oturma", kind: "chair", size: [0.72, 0.76, 0.85], props: { variant: "lounge", color: "" } },
	{ id: "sofa", label: "Kanepe", group: "Oturma", kind: "sofa", size: [1.8, 0.85, 0.82], props: { color: "forest" } },
	{ id: "booth", label: "Yarım ay koltuk", group: "Oturma", kind: "sofa", size: [2.4, 1.5, 1], props: { variant: "booth", color: "forest" } },
	{ id: "bench", label: "Duvar kenarı bank", group: "Oturma", kind: "banquette", size: [2.4, 0.7, 1], props: { color: "forest" } },
	{ id: "bar", label: "Bar tezgâhı", group: "Bar ve servis", kind: "bar", size: [3.6, 0.8, 1.1], props: { color: "forest" } },
	{ id: "counter", label: "Servis tezgâhı", group: "Bar ve servis", kind: "counter", size: [1.8, 0.6, 0.95], props: { variant: "station" } },
	{ id: "shelf", label: "Şişe rafı", group: "Bar ve servis", kind: "counter", size: [2.4, 0.45, 2.4], props: { variant: "shelf" } },
	{ id: "wall", label: "Duvar", group: "Yapı", kind: "wall", size: [3, 0.16, 3], props: { color: "plaster" } },
	{ id: "lowwall", label: "Alçak duvar", group: "Yapı", kind: "wall", size: [3, 0.24, 0.9], props: { color: "stone" } },
	{ id: "window", label: "Çelik doğrama pencere", group: "Yapı", kind: "window", size: [3, 0.12, 2.9] },
	{ id: "door", label: "Cam çift kapı", group: "Yapı", kind: "door", size: [1.8, 0.12, 2.3], props: { variant: "glass" } },
	{ id: "wooddoor", label: "Ahşap kapı", group: "Yapı", kind: "door", size: [1, 0.1, 2.2], props: { variant: "wood" } },
	{ id: "slat", label: "Ahşap bölme", group: "Yapı", kind: "partition", size: [2, 0.1, 2.1], props: { variant: "slat" } },
	{ id: "glass", label: "Cam bölme", group: "Yapı", kind: "partition", size: [2, 0.08, 2.1], props: { variant: "glass" } },
	{ id: "rail", label: "Teras korkuluğu", group: "Yapı", kind: "partition", size: [3, 0.08, 1], props: { variant: "rail" } },
	{ id: "olive", label: "Zeytin ağacı", group: "Bitki ve dekor", kind: "plant", size: [0.9, 0.9, 1.9], props: { variant: "olive" } },
	{ id: "monstera", label: "Deve tabanı", group: "Bitki ve dekor", kind: "plant", size: [0.9, 0.9, 1.4], props: { variant: "monstera" } },
	{ id: "hedge", label: "Çiçeklik", group: "Bitki ve dekor", kind: "plant", size: [2, 0.5, 0.9], props: { variant: "hedge" } },
	{ id: "rug", label: "Halı", group: "Bitki ve dekor", kind: "decor", size: [2.8, 2, 0.012], props: { variant: "rug", color: "sand" } },
	{ id: "frame", label: "Tablo", group: "Bitki ve dekor", kind: "decor", size: [1, 0.06, 0.75], y: 1.4, props: { variant: "frame" } },
	{ id: "pendant", label: "Sarkıt lamba", group: "Aydınlatma", kind: "light", size: [0.55, 0.55, 0.4], y: 1.95, props: { variant: "pendant" } },
	{ id: "floor", label: "Lambader", group: "Aydınlatma", kind: "light", size: [0.45, 0.45, 1.6], props: { variant: "floor" } },
	{ id: "sconce", label: "Duvar lambası", group: "Aydınlatma", kind: "light", size: [0.2, 0.16, 0.5], y: 1.6, props: { variant: "sconce" } },
];
export const KIND_NAMES: Record<Kind, string> = {
	table: "Masa",
	chair: "Sandalye",
	sofa: "Koltuk",
	banquette: "Bank",
	bar: "Bar",
	counter: "Tezgâh",
	partition: "Bölme",
	plant: "Bitki",
	decor: "Dekor",
	wall: "Duvar",
	window: "Pencere",
	door: "Kapı",
	light: "Aydınlatma",
	zone: "Bölge",
};

export function create(entry: Entry, hall: Hall, x: number, z: number, number: string): SceneObject {
	const isTable = entry.kind === "table";
	return {
		id: crypto.randomUUID(),
		hall_id: hall.id,
		table_id: isTable ? crypto.randomUUID() : null,
		kind: entry.kind,
		x,
		y: entry.y ?? 0,
		z,
		rotation: 0,
		width: entry.size[0],
		depth: entry.size[1],
		height: entry.size[2],
		props: entry.kind === "zone"
			? { zone_id: crypto.randomUUID(), name: "Yeni bölge", color: "gold" }
			: { ...(isTable ? { number } : { variant: "", color: "" }), ...entry.props },
	};
}

export type Seat = { x: number; z: number; angle: number };
/** Sandalye yerleri, masanın kendi koordinatında. angle: masadan dışarı bakan yön. */
export function seats(o: SceneObject, gap = 0.2): Seat[] {
	const p = o.props as TableProps;
	const n = Math.min(p.capacity, 20);
	if (p.seating === "none") return [];
	if (p.shape === "round") {
		const spread = p.seating === "one_side" ? Math.PI : Math.PI * 2;
		return Array.from({ length: n }, (_, i) => {
			const angle =
				p.seating === "one_side"
					? -spread / 2 + (spread * (i + 0.5)) / n
					: (spread * i) / n + (n === 4 ? Math.PI / 4 : 0);
			return { x: Math.sin(angle) * (o.width / 2 + gap), z: Math.cos(angle) * (o.depth / 2 + gap), angle };
		});
	}
	const wide = o.width >= o.depth;
	const long = wide ? o.width : o.depth;
	const sides = [0, 0, 0, 0]; // uzun+, uzun−, uç+, uç−
	if (p.seating === "one_side") sides[0] = n;
	else if (p.seating === "sides" || n <= 2) {
		sides[0] = Math.ceil(n / 2);
		sides[1] = Math.floor(n / 2);
	} else if (Math.abs(o.width - o.depth) < 0.25) for (let i = 0; i < n; i++) sides[i % 4]++;
	else {
		const ends = n % 2 ? 1 : n >= 6 ? 2 : 0;
		sides[2] = ends ? 1 : 0;
		sides[3] = ends === 2 ? 1 : 0;
		sides[0] = sides[1] = (n - ends) / 2;
	}
	const result: Seat[] = [];
	sides.forEach((count, side) => {
		const end = side > 1;
		const sign = side % 2 ? -1 : 1;
		const length = end ? Math.min(o.width, o.depth) : long;
		const reach = (end ? long : Math.min(o.width, o.depth)) / 2 + gap;
		for (let i = 0; i < count; i++) {
			const along = ((i + 0.5) / count - 0.5) * length;
			const alongX = wide !== end;
			result.push({
				x: alongX ? along : sign * reach,
				z: alongX ? sign * reach : along,
				angle: alongX ? (sign > 0 ? 0 : Math.PI) : (sign * Math.PI) / 2,
			});
		}
	});
	return result;
}
/** Çakışma ve sınır denetimi için dönmüş kutunun yarı ölçüleri */
export function extent(o: SceneObject) {
	const a = (o.rotation * Math.PI) / 180;
	const c = Math.abs(Math.cos(a));
	const s = Math.abs(Math.sin(a));
	return { x: (o.width * c + o.depth * s) / 2, z: (o.width * s + o.depth * c) / 2 };
}
