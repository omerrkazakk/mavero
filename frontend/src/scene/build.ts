import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { SceneObject, TableProps } from "../lib/types";
import { FABRICS, seats, WALLS } from "./catalog";

export type Assets = { maps: T.Texture[]; classic: T.Object3D; lounge: T.Object3D; monstera: T.Object3D };
type Std = T.MeshStandardMaterialParameters;

/** Tekrarlanabilir rastgelelik: aynı obje her açılışta aynı görünür. */
function random(seed: number) {
	let s = seed;
	return () => {
		s = (s * 16807 + 11) % 2147483647;
		return s / 2147483647;
	};
}
function gardenTexture() {
	const c = document.createElement("canvas");
	c.width = 512;
	c.height = 256;
	const g = c.getContext("2d") as CanvasRenderingContext2D;
	const sky = g.createLinearGradient(0, 0, 0, 256);
	sky.addColorStop(0, "#93a394");
	sky.addColorStop(0.45, "#6f8267");
	sky.addColorStop(1, "#2c3d2b");
	g.fillStyle = sky;
	g.fillRect(0, 0, 512, 256);
	const r = random(7);
	g.filter = "blur(5px)";
	for (let i = 0; i < 260; i++) {
		const y = 40 + r() * 216;
		g.fillStyle = `hsla(${78 + r() * 45}, ${22 + r() * 26}%, ${16 + r() * 34 - y / 16}%, .55)`;
		g.beginPath();
		g.ellipse(r() * 512, y, 9 + r() * 28, 6 + r() * 17, r() * 3, 0, 7);
		g.fill();
	}
	g.filter = "blur(3px)";
	for (let i = 0; i < 24; i++) {
		g.fillStyle = `rgba(255,${190 + r() * 40},120,.55)`;
		g.beginPath();
		g.arc(r() * 512, 70 + r() * 160, 2 + r() * 4, 0, 7);
		g.fill();
	}
	const t = new T.CanvasTexture(c);
	t.colorSpace = T.SRGBColorSpace;
	return t;
}

export class Workshop {
	private materials = new Map<string, T.Material>();
	private cache = new Map<string, { group: T.Group; refs: number }>();
	private garden = gardenTexture();
	constructor(private assets: Assets) {}

	mat(key: string, make: () => Std | T.Material): T.Material {
		let m = this.materials.get(key);
		if (!m) {
			const made = make();
			m = made instanceof T.Material ? made : new T.MeshStandardMaterial(made);
			this.materials.set(key, m);
		}
		return m;
	}
	private tex(i: number, x = 1, y = 1, color = false) {
		const t = i === 0 ? faded(this.assets.maps[0], 0.62, 1.18) : i === 3 ? faded(this.assets.maps[3], 0.55, 1.1) : this.assets.maps[i].clone();
		t.wrapS = t.wrapT = T.RepeatWrapping;
		t.repeat.set(x, y);
		t.anisotropy = 8;
		if (color) t.colorSpace = T.SRGBColorSpace;
		t.needsUpdate = true;
		return t;
	}
	walnut = () =>
		this.mat("walnut", () => ({ map: this.tex(3, 1, 1, true), normalMap: this.tex(4), roughnessMap: this.tex(5), color: new T.Color(1.5, 1.52, 1.34), roughness: 0.7, envMapIntensity: 0.7 }));
	darkwood = () => this.mat("darkwood", () => ({ color: "#4a3022", roughness: 0.55 }));
	iron = () => this.mat("iron", () => ({ color: "#232825", metalness: 0.55, roughness: 0.5 }));
	brass = () => this.mat("brass", () => ({ color: "#c79a5b", metalness: 0.85, roughness: 0.32 }));
	ceramic = () => this.mat("ceramic", () => ({ color: "#f3ebdd", roughness: 0.3 }));
	linen = () => this.mat("linen", () => ({ color: "#c9bb9c", roughness: 0.95 }));
	marble = () => this.mat("marble", () => ({ color: "#d9d0c1", roughness: 0.24 }));
	clay = () => this.mat("clay", () => ({ color: "#b3a087", roughness: 0.95 }));
	leaf = () => this.mat("leaf", () => ({ color: "#6f8358", roughness: 0.85, side: T.DoubleSide }));
	sage = () => this.mat("sage", () => ({ color: "#8b9a76", roughness: 0.85, side: T.DoubleSide }));
	flower = () => this.mat("flower", () => ({ color: "#efe7d6", roughness: 0.9, side: T.DoubleSide }));
	glow = () => this.mat("glow", () => ({ color: "#ffdcaa", emissive: "#ffb75c", emissiveIntensity: 2.4 }));
	glass = () =>
		this.mat("glass", () => ({ color: "#eef0e8", transparent: true, opacity: 0.22, roughness: 0.06, metalness: 0.1, side: T.DoubleSide, depthWrite: false }));
	view = () => this.mat("view", () => new T.MeshBasicMaterial({ map: this.garden, color: "#c9cdb8", side: T.DoubleSide }));
	fabric = (color: string) =>
		this.mat(`fabric-${color}`, () => ({
			color: (FABRICS[color] ?? FABRICS.ivory)[1],
			normalMap: this.tex(6, 2.4, 2.4),
			normalScale: new T.Vector2(0.35, 0.35),
			roughness: 0.92,
		}));
	wall = (color: string) =>
		this.mat(`wall-${color}`, () => ({
			color: (WALLS[color] ?? WALLS.plaster)[1],
			roughness: 0.95,
			...(color === "stone" ? { normalMap: this.tex(6, 1, 1), normalScale: new T.Vector2(1.3, 1.3) } : {}),
		}));
	floor(surface: string, w: number, d: number) {
		return this.mat(`floor-${surface}-${w}-${d}`, () => {
			if (surface === "parquet")
				return { map: this.tex(0, w / 2.6, d / 2.6, true), normalMap: this.tex(1, w / 2.6, d / 2.6), color: "#c9b7a2", roughness: 0.88, normalScale: new T.Vector2(0.35, 0.35), envMapIntensity: 0.6 };
			if (surface === "oak")
				return { map: this.tex(3, w / 1.5, d / 1.5, true), normalMap: this.tex(4, w / 1.5, d / 1.5), color: new T.Color(2, 1.8, 1.55), roughness: 0.72 };
			return { map: paving(surface, w, d), roughness: surface === "tile" ? 0.45 : 0.92 };
		});
	}

	/** Aynı ölçü ve özellikteki objeler geometriyi paylaşır. */
	acquire(o: SceneObject): [T.Group, () => void] {
		const key = JSON.stringify([o.kind, o.width, o.depth, o.height, o.kind === "table" ? { ...o.props, number: 0, accessible: 0 } : o.props]);
		let entry = this.cache.get(key);
		if (!entry) {
			const parts = new Parts();
			this.model(o, parts);
			entry = { group: parts.finish(), refs: 0 };
			this.cache.set(key, entry);
		}
		entry.refs++;
		const used = entry;
		return [
			used.group.clone(),
			() => {
				used.refs--;
				if (this.cache.size < 120) return;
				for (const [k, e] of this.cache) {
					if (e.refs > 0) continue;
					e.group.traverse((m) => m instanceof T.Mesh && m.geometry.dispose());
					this.cache.delete(k);
				}
			},
		];
	}

	private model(o: SceneObject, p: Parts) {
		const { width: w, depth: d, height: h } = o;
		const color = String(o.props.color ?? "");
		const variant = String(o.props.variant ?? "");
		switch (o.kind) {
			case "table":
				return this.table(o, p);
			case "chair":
				return this.chair(p, variant, color, new T.Matrix4().makeScale(w / 0.62, h / 0.82, d / 0.62), true);
			case "sofa":
				return variant === "booth" ? this.booth(p, w, d, h, color) : this.sofa(p, w, d, h, color);
			case "banquette":
				return this.banquette(p, w, d, h, color);
			case "bar":
				return this.bar(p, w, d, h, color);
			case "counter":
				return variant === "shelf" ? this.shelf(p, w, d, h) : this.station(p, w, d, h);
			case "wall": {
				p.add(this.wall(color), box(w, h, d), 0, h / 2, 0);
				if (h < 1.5) p.add(this.marble(), box(w + 0.05, 0.05, d + 0.06), 0, h + 0.02, 0);
				else p.add(this.darkwood(), box(w, 0.11, d + 0.03), 0, 0.055, 0);
				return;
			}
			case "window":
				return this.window(p, w, d, h);
			case "door":
				return this.door(p, w, d, h, variant);
			case "partition":
				return this.partition(p, w, d, h, variant);
			case "plant":
				return this.plant(p, w, d, h, variant);
			case "decor":
				if (variant === "frame") {
					p.add(this.brass(), box(w, h, d), 0, h / 2, 0);
					p.add(this.view(), new T.PlaneGeometry(w - 0.12, h - 0.12), 0, h / 2, d / 2 + 0.004);
				} else {
					p.add(this.fabric(color || "sand"), box(w, h, d), 0, h / 2 + 0.004, 0);
					p.add(this.fabric("cognac"), box(w - 0.24, h, d - 0.24), 0, h / 2 + 0.006, 0);
					p.add(this.fabric(color || "sand"), box(w - 0.34, h, d - 0.34), 0, h / 2 + 0.008, 0);
				}
				return;
			case "light":
				return this.light(p, w, h, variant);
		}
	}

	private chair(p: Parts, variant: string, color: string, at: T.Matrix4, solo = false) {
		if (variant === "classic" || variant === "lounge") {
			const source = variant === "classic" ? this.assets.classic : this.assets.lounge;
			p.model(source, at.clone().multiply(new T.Matrix4().makeRotationY(Math.PI)), solo ? 0.82 : variant === "classic" ? 0.95 : 0.84);
			return;
		}
		const cloth = this.fabric(color || "ivory");
		p.put(cloth, lathe([[0, 0.33], [0.2, 0.33], [0.255, 0.35], [0.265, 0.4], [0.25, 0.45], [0.19, 0.472], [0, 0.478]], 28), at);
		p.put(cloth, shell(0.245, 0.3, 0.3, 0.82, 0.62, Math.PI * 0.64), at);
		for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
			const leg = new T.CylinderGeometry(0.019, 0.012, 0.35, 8);
			leg.rotateX(-z * 0.1).rotateZ(x * 0.1);
			leg.translate(x * 0.175, 0.17, z * 0.175);
			p.put(this.darkwood(), leg, at);
		}
	}

	private table(o: SceneObject, p: Parts) {
		const t = o.props as TableProps;
		const { width: w, depth: d, height: h } = o;
		const top = h - 0.045;
		if (t.shape === "round") {
			p.put(this.walnut(), planarUV(lathe([[0, 0], [0.485, 0], [0.5, 0.012], [0.5, 0.034], [0.49, 0.045], [0, 0.045]], 56)), new T.Matrix4().compose(new T.Vector3(0, top, 0), new T.Quaternion(), new T.Vector3(w, 1, d)));
		} else p.add(this.walnut(), planarUV(new RoundedBoxGeometry(w, 0.045, d, 2, 0.016)), 0, top + 0.0225, 0);
		const long = Math.max(w, d) > 1.6;
		for (const k of long ? [-0.3, 0.3] : [0]) {
			const x = w >= d ? k * w : 0;
			const z = w >= d ? 0 : k * d;
			p.add(this.iron(), lathe([[0, 0], [0.25, 0], [0.25, 0.016], [0.06, 0.035], [0.036, 0.06], [0.036, top - 0.05], [0.16, top - 0.012], [0.16, top], [0, top]], 24), x, 0, z);
		}
		for (const s of seats(o, t.chair === "barrel" ? 0.2 : 0.24)) {
			const at = new T.Matrix4().compose(new T.Vector3(s.x, 0, s.z), new T.Quaternion().setFromAxisAngle(UP, s.angle), ONE);
			this.chair(p, t.chair, t.color, at);
			// Servis, sandalyenin önünde masa kenarından 20 cm içeride
			const reach = 0.2 + (t.chair === "barrel" ? 0.2 : 0.24);
			const x = s.x - Math.sin(s.angle) * reach;
			const z = s.z - Math.cos(s.angle) * reach;
			const set = new T.Matrix4().compose(new T.Vector3(x, h, z), new T.Quaternion().setFromAxisAngle(UP, s.angle), ONE);
			p.put(this.ceramic(), lathe([[0, 0.001], [0.08, 0.001], [0.125, 0.014], [0.127, 0.018], [0.08, 0.007], [0, 0.007]], 28), set);
			p.put(this.linen(), box(0.07, 0.014, 0.13).translate(0, 0.016, 0), set);
			for (const k of [-0.16, 0.16]) p.put(this.brass(), box(0.012, 0.005, 0.17).translate(k, 0.003, 0.01), set);
			p.put(this.glass(), lathe([[0, 0], [0.032, 0.002], [0.005, 0.008], [0.004, 0.085], [0.034, 0.115], [0.039, 0.15], [0.033, 0.19]], 16).translate(0.13, 0, -0.14), set);
		}
		if (o.props.bare) return;
		p.add(this.ceramic(), lathe([[0, 0], [0.035, 0], [0.05, 0.05], [0.042, 0.1], [0.022, 0.13], [0.027, 0.15]], 20), -0.07, h, 0.02);
		leaves(p, this.sage(), 26, 0.1, 0.17, -0.07, h + 0.13, 0.02, 0.055, 5);
		leaves(p, this.flower(), 9, 0.07, 0.1, -0.07, h + 0.2, 0.02, 0.05, 9);
		p.add(this.glow(), new T.CylinderGeometry(0.026, 0.026, 0.05, 16), 0.1, h + 0.032, -0.03);
		p.add(this.glass(), new T.CylinderGeometry(0.038, 0.034, 0.085, 18, 1, true), 0.1, h + 0.043, -0.03);
	}

	private sofa(p: Parts, w: number, d: number, h: number, color: string) {
		const m = this.fabric(color || "forest");
		p.add(m, soft(w, 0.24, d * 0.94), 0, 0.26, 0);
		const n = Math.max(1, Math.round(w / 0.85));
		const inner = w - 0.3;
		for (let i = 0; i < n; i++) {
			const x = ((i + 0.5) / n - 0.5) * inner;
			p.add(m, soft(inner / n - 0.015, 0.17, d * 0.68), x, 0.44, -d * 0.1);
			p.add(m, soft(inner / n - 0.015, h - 0.42, 0.19), x, (h + 0.5) / 2, d * 0.26);
		}
		p.add(m, soft(w, h - 0.2, 0.16), 0, (h + 0.14) / 2, d / 2 - 0.09);
		for (const s of [-1, 1]) {
			p.add(m, soft(0.15, 0.48, d * 0.92), s * (w / 2 - 0.075), 0.4, 0);
			for (const z of [-1, 1]) p.add(this.darkwood(), new T.CylinderGeometry(0.022, 0.015, 0.15, 8), s * (w / 2 - 0.1), 0.075, z * (d / 2 - 0.1));
		}
	}
	private banquette(p: Parts, w: number, d: number, h: number, color: string) {
		const m = this.fabric(color || "forest");
		p.add(this.darkwood(), box(w, 0.3, d * 0.9), 0, 0.15, 0.02);
		p.add(m, soft(w, 0.17, d * 0.84), 0, 0.385, -d * 0.06);
		const n = Math.max(2, Math.round(w / 0.17));
		for (let i = 0; i < n; i++) {
			const rib = new T.CapsuleGeometry(w / n / 2, h - 0.5 - w / n, 4, 12);
			rib.scale(1.03, 1, 0.8);
			p.add(m, rib, ((i + 0.5) / n - 0.5) * w, (h + 0.44) / 2, d / 2 - 0.14);
		}
		p.add(this.darkwood(), box(w, h - 0.03, 0.07), 0, (h - 0.03) / 2, d / 2 - 0.035);
		p.add(this.brass(), box(w, 0.02, 0.09), 0, h - 0.02, d / 2 - 0.045);
	}
	private booth(p: Parts, w: number, d: number, h: number, color: string) {
		const m = this.fabric(color || "forest");
		const at = new T.Matrix4().compose(new T.Vector3(0, 0, -d / 2), new T.Quaternion(), new T.Vector3(w / 2, 1, d));
		p.put(m, shell(0.52, 0.94, 0.16, 0.47, 0.47, Math.PI / 2), at);
		p.put(m, shell(0.86, 0.97, 0.4, h, h, Math.PI / 2), at);
		p.put(this.darkwood(), shell(0.97, 1, 0, h - 0.03, h - 0.03, Math.PI / 2), at);
	}
	private bar(p: Parts, w: number, d: number, h: number, color: string) {
		p.add(this.fabric(color || "forest"), box(w, h - 0.06, d * 0.82), 0, (h - 0.06) / 2, 0);
		const n = Math.round(w / 0.085);
		for (let i = 0; i < n; i++) p.add(this.fabric(color || "forest"), new T.CylinderGeometry(0.036, 0.036, h - 0.2, 8, 1, false), ((i + 0.5) / n - 0.5) * w, h / 2 + 0.02, d * 0.41);
		p.add(this.marble(), new RoundedBoxGeometry(w + 0.14, 0.065, d + 0.08, 2, 0.02), 0, h - 0.03, 0);
		p.add(this.glow(), box(w - 0.1, 0.015, 0.02), 0, h - 0.085, d * 0.44);
		p.add(this.brass(), new T.CylinderGeometry(0.018, 0.018, w - 0.1, 10).rotateZ(Math.PI / 2), 0, 0.17, d / 2 + 0.07);
		const stools = Math.max(1, Math.floor(w / 0.85));
		for (let i = 0; i < stools; i++) {
			const x = ((i + 0.5) / stools - 0.5) * w;
			const z = d / 2 + 0.42;
			p.add(this.brass(), lathe([[0, 0], [0.2, 0], [0.2, 0.015], [0.028, 0.035], [0.022, 0.05], [0.022, 0.69], [0.1, 0.71], [0, 0.71]], 20), x, 0, z);
			p.add(this.fabric("cognac"), lathe([[0, 0.7], [0.17, 0.7], [0.195, 0.73], [0.185, 0.775], [0, 0.785]], 24), x, 0, z);
			p.put(this.fabric("cognac"), shell(0.165, 0.2, 0.74, 0.98, 0.9, Math.PI * 0.42), new T.Matrix4().makeTranslation(x, 0, z));
		}
		for (let i = 0; i < 3; i++) p.add(this.glass(), lathe([[0, 0], [0.032, 0.002], [0.005, 0.01], [0.005, 0.08], [0.04, 0.13], [0.03, 0.19]], 14), w * 0.32 + i * 0.1, h, 0.05);
	}
	private shelf(p: Parts, w: number, d: number, h: number) {
		const r = random(Math.round(w * 100));
		p.add(this.darkwood(), box(w, h, 0.05), 0, h / 2, -d / 2 + 0.025);
		p.add(this.darkwood(), box(w, 0.85, d), 0, 0.425, 0);
		p.add(this.marble(), box(w + 0.02, 0.04, d + 0.02), 0, 0.87, 0);
		const tones = ["#6b3a1c", "#2f4a33", "#b98345", "#7c8b72", "#3a2a22"];
		const bottle = () => lathe([[0, 0], [0.036, 0], [0.038, 0.01], [0.038, 0.15], [0.014, 0.2], [0.013, 0.27], [0, 0.27]], 12);
		for (let y = 1.02; y < h - 0.25; y += 0.44) {
			p.add(this.walnut(), box(w, 0.035, d * 0.7), 0, y, -d * 0.12);
			p.add(this.glow(), box(w - 0.06, 0.012, 0.014), 0, y - 0.024, d * 0.16);
			for (let x = -w / 2 + 0.1; x < w / 2 - 0.05; x += 0.11 + r() * 0.05) {
				const tone = tones[Math.floor(r() * tones.length)];
				p.add(this.mat(`bottle-${tone}`, () => ({ color: tone, roughness: 0.18, metalness: 0.1 })), bottle().scale(1, 0.85 + r() * 0.3, 1), x, y + 0.018, -d * 0.1 + r() * 0.06);
			}
		}
		for (const s of [-1, 0, 1]) p.add(this.darkwood(), box(0.05, h, d * 0.72), s * (w / 2 - 0.025), h / 2, -d * 0.12);
	}
	private station(p: Parts, w: number, d: number, h: number) {
		p.add(this.darkwood(), box(w, h - 0.05, d), 0, (h - 0.05) / 2, 0);
		const n = Math.max(1, Math.round(w / 0.6));
		for (let i = 0; i < n; i++) {
			const x = ((i + 0.5) / n - 0.5) * w;
			p.add(this.walnut(), box(w / n - 0.035, h - 0.16, 0.02), x, h / 2 - 0.01, d / 2 + 0.008);
			p.add(this.brass(), box(0.14, 0.014, 0.025), x, h - 0.17, d / 2 + 0.03);
		}
		p.add(this.marble(), box(w + 0.04, 0.045, d + 0.04), 0, h - 0.022, 0);
		for (let i = 0; i < 5; i++) p.add(this.ceramic(), lathe([[0, 0], [0.08, 0], [0.13, 0.016], [0, 0.01]], 24), -w * 0.28, h + i * 0.014, 0);
	}
	private window(p: Parts, w: number, d: number, h: number) {
		p.add(this.view(), new T.PlaneGeometry(w - 0.06, h - 0.1), 0, h / 2, 0);
		p.add(this.glass(), new T.PlaneGeometry(w - 0.06, h - 0.1), 0, h / 2, 0.025);
		const columns = Math.max(1, Math.round(w / 0.75));
		for (let i = 0; i <= columns; i++) {
			const edge = i === 0 || i === columns;
			p.add(this.iron(), box(edge ? 0.07 : 0.035, h, edge ? d : d * 0.6), (i / columns - 0.5) * (w - 0.07), h / 2, 0);
		}
		for (const k of [0, 0.32, 0.72, 1]) p.add(this.iron(), box(w, k === 0 || k === 1 ? 0.1 : 0.035, k === 0 || k === 1 ? d : d * 0.6), 0, 0.05 + k * (h - 0.1), 0);
	}
	private door(p: Parts, w: number, d: number, h: number, variant: string) {
		p.add(this.iron(), box(0.07, h, d), -w / 2 + 0.035, h / 2, 0);
		p.add(this.iron(), box(0.07, h, d), w / 2 - 0.035, h / 2, 0);
		p.add(this.iron(), box(w, 0.07, d), 0, h - 0.035, 0);
		if (variant === "wood") {
			p.add(this.walnut(), box(w - 0.14, h - 0.08, d * 0.5), 0, h / 2 - 0.03, 0);
			p.add(this.brass(), new T.SphereGeometry(0.035, 14, 10), w / 2 - 0.16, 1, d * 0.45);
			return;
		}
		for (const s of [-1, 1]) {
			const x = s * (w / 4 - 0.02);
			p.add(this.glass(), new T.PlaneGeometry(w / 2 - 0.1, h - 0.12), x, h / 2, 0);
			p.add(this.iron(), box(0.045, h - 0.08, d * 0.5), s * 0.03, h / 2, 0);
			for (const y of [0.05, h * 0.36, h - 0.1]) p.add(this.iron(), box(w / 2 - 0.06, 0.04, d * 0.5), x, y, 0);
			p.add(this.brass(), box(0.02, 0.5, 0.03), s * 0.085, 1.05, d * 0.4);
		}
	}
	private partition(p: Parts, w: number, d: number, h: number, variant: string) {
		if (variant === "rail") {
			const n = Math.round(w / 0.13);
			for (let i = 0; i <= n; i++) p.add(this.iron(), box(0.016, h - 0.05, 0.016), (i / n - 0.5) * w, h / 2, 0);
			p.add(this.darkwood(), box(w, 0.05, d), 0, h - 0.025, 0);
			p.add(this.iron(), box(w, 0.025, 0.03), 0, 0.08, 0);
		} else if (variant === "glass") {
			p.add(this.glass(), new T.PlaneGeometry(w - 0.05, h - 0.08), 0, h / 2, 0);
			const n = Math.max(1, Math.round(w / 1));
			for (let i = 0; i <= n; i++) p.add(this.iron(), box(0.045, h, d), (i / n - 0.5) * (w - 0.045), h / 2, 0);
			for (const y of [0.03, h * 0.62, h - 0.03]) p.add(this.iron(), box(w, 0.05, d * 0.8), 0, y, 0);
		} else {
			const n = Math.round(w / 0.11);
			for (let i = 0; i < n; i++) p.add(this.walnut(), box(0.045, h - 0.1, d * 0.7), ((i + 0.5) / n - 0.5) * w, h / 2, 0);
			for (const y of [0.03, h - 0.03]) p.add(this.darkwood(), box(w, 0.06, d), 0, y, 0);
		}
	}
	private plant(p: Parts, w: number, d: number, h: number, variant: string) {
		if (variant === "monstera") {
			p.model(this.assets.monstera, new T.Matrix4(), h);
			return;
		}
		if (variant === "hedge") {
			const pot = h * 0.52;
			p.add(this.wall("stone"), new RoundedBoxGeometry(w, pot, d, 2, 0.03), 0, pot / 2, 0);
			const n = Math.round(w * 190);
			leaves(p, this.leaf(), n, w * 0.48, h - pot, 0, pot - 0.02, 0, 0.1, 21, d * 0.46);
			leaves(p, this.flower(), Math.round(w * 26), w * 0.46, 0.1, 0, h - 0.1, 0, 0.075, 33, d * 0.4);
			return;
		}
		const pot = h * 0.24;
		const k = w * 0.3;
		p.add(this.clay(), lathe([[0, 0], [k * 0.66, 0], [k * 0.98, pot * 0.45], [k, pot * 0.72], [k * 0.84, pot], [k * 0.74, pot], [k * 0.72, pot * 0.9], [0, pot * 0.9]], 32), 0, 0, 0);
		const r = random(17);
		for (let i = 0; i < 5; i++) {
			const a = i * 1.27;
			const trunk = new T.CylinderGeometry(0.012, 0.027, h * 0.42, 7);
			trunk.translate(0, h * 0.21, 0);
			trunk.rotateZ(Math.cos(a) * (i ? 0.38 : 0.08)).rotateX(Math.sin(a) * (i ? 0.38 : 0.08));
			p.add(this.darkwood(), trunk, 0, pot * 0.85 + (i ? h * 0.14 : 0), 0);
		}
		for (let i = 0; i < 9; i++) {
			const a = i * 2.4;
			const reach = i ? w * (0.16 + r() * 0.14) : 0;
			leaves(p, i % 3 ? this.sage() : this.leaf(), 95, w * 0.21, h * 0.25, Math.cos(a) * reach, h * (0.5 + r() * 0.24), Math.sin(a) * reach, 0.085, 40 + i);
		}
	}
	private light(p: Parts, w: number, h: number, variant: string) {
		if (variant === "floor") {
			p.add(this.brass(), lathe([[0, 0], [0.14, 0], [0.14, 0.02], [0.012, 0.03], [0.01, h - 0.3], [0, h - 0.3]], 24), 0, 0, 0);
			p.add(this.glow(), new T.CylinderGeometry(w * 0.3, w * 0.46, 0.28, 28, 1, true), 0, h - 0.16, 0);
		} else if (variant === "sconce") {
			p.add(this.brass(), box(w * 0.55, h, 0.03), 0, h / 2, -0.03);
			p.add(this.glow(), new T.CylinderGeometry(w * 0.3, w * 0.3, h * 0.72, 18), 0, h / 2, 0.05);
		} else {
			p.add(this.brass(), lathe([[w * 0.5, 0], [w * 0.49, 0.05], [w * 0.38, h * 0.48], [w * 0.16, h * 0.7], [0.035, h * 0.74], [0.03, h]], 36), 0, 0, 0);
			p.add(this.glow(), new T.CylinderGeometry(w * 0.45, w * 0.45, 0.01, 32), 0, 0.02, 0);
			p.add(this.iron(), new T.CylinderGeometry(0.007, 0.007, 1, 6), 0, h + 0.5, 0);
		}
	}
}

const UP = new T.Vector3(0, 1, 0);
const ONE = new T.Vector3(1, 1, 1);
const box = (w: number, h: number, d: number) => new T.BoxGeometry(w, h, d);
const soft = (w: number, h: number, d: number) => new RoundedBoxGeometry(w, h, d, 4, Math.min(0.07, w / 2.1, h / 2.1, d / 2.1));
const lathe = (points: number[][], segments: number) => new T.LatheGeometry(points.map(([x, y]) => new T.Vector2(x, y)), segments);

/** Ahşap taramalarının doygunluğunu düşürür; salonun diğer renkleriyle dengeler. */
function faded(source: T.Texture, saturation: number, light: number) {
	const image = source.image as HTMLImageElement;
	const c = document.createElement("canvas");
	c.width = image.width;
	c.height = image.height;
	const g = c.getContext("2d") as CanvasRenderingContext2D;
	g.filter = `saturate(${saturation}) brightness(${light})`;
	g.drawImage(image, 0, 0);
	return new T.CanvasTexture(c);
}
function planarUV(g: T.BufferGeometry) {
	const pos = g.getAttribute("position");
	const uv = new Float32Array(pos.count * 2);
	for (let i = 0; i < pos.count; i++) {
		uv[i * 2] = pos.getX(i) * 0.9 + 0.5;
		uv[i * 2 + 1] = pos.getZ(i) * 0.9 + 0.5;
	}
	g.setAttribute("uv", new T.BufferAttribute(uv, 2));
	return g;
}
/** +z tarafını saran döşemeli kabuk; uçlara doğru alçalır. */
function shell(inner: number, outer: number, bottom: number, high: number, low: number, half: number) {
	const steps = 36;
	const mid = (inner + outer) / 2;
	const pos: number[] = [];
	const uv: number[] = [];
	const index: number[] = [];
	const ring = 8;
	for (let i = 0; i <= steps; i++) {
		const k = (i / steps) * 2 - 1;
		const a = k * half;
		const top = low + (high - low) * (1 - T.MathUtils.smoothstep(Math.abs(k), 0.3, 1));
		const lean = (top - bottom) * 0.07;
		const profile = [
			[inner, bottom],
			[inner + lean * 0.5, top - 0.05],
			[inner + lean + (mid - inner) * 0.35, top - 0.012],
			[mid + lean, top],
			[outer + lean - (outer - mid) * 0.35, top - 0.012],
			[outer + lean, top - 0.05],
			[outer, bottom],
			[mid, bottom - 0.012],
		];
		profile.forEach(([r, y], j) => {
			pos.push(Math.sin(a) * r, y, Math.cos(a) * r);
			uv.push((i / steps) * 2, j / ring);
		});
		if (i < steps)
			for (let j = 0; j < ring; j++) {
				const n = (j + 1) % ring;
				const c = i * ring;
				index.push(c + j, c + ring + j, c + n, c + n, c + ring + j, c + ring + n);
			}
	}
	for (const [base, flip] of [[0, true], [steps * ring, false]] as const)
		for (let j = 1; j < ring - 1; j++) index.push(base, base + (flip ? j : j + 1), base + (flip ? j + 1 : j));
	const g = new T.BufferGeometry();
	g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
	g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
	g.setIndex(index);
	g.computeVertexNormals();
	return g;
}
function leaves(p: Parts, m: T.Material, count: number, rx: number, ry: number, x: number, y: number, z: number, size: number, seed: number, rz = rx) {
	const r = random(seed * 97 + 3);
	const pos: number[] = [];
	const uv: number[] = [];
	const v = new T.Vector3();
	const q = new T.Quaternion();
	const e = new T.Euler();
	for (let i = 0; i < count; i++) {
		const a = r() * Math.PI * 2;
		const radius = Math.sqrt(r());
		const cx = x + Math.cos(a) * radius * rx;
		const cz = z + Math.sin(a) * radius * rz;
		const cy = y + r() * ry * (1 - radius * radius * 0.45);
		q.setFromEuler(e.set(r() * 3, r() * 6.3, r() * 3));
		const s = size * (0.65 + r() * 0.6);
		const shape = [[0, -0.5, 0], [0.19, 0, 0.06], [0, 0.5, 0], [0, 0.5, 0], [-0.19, 0, 0.06], [0, -0.5, 0]];
		for (const [lx, ly, lz] of shape) {
			v.set(lx * s, ly * s, lz * s).applyQuaternion(q);
			pos.push(cx + v.x, cy + v.y, cz + v.z);
			uv.push(lx + 0.5, ly + 0.5);
		}
	}
	const g = new T.BufferGeometry();
	g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
	g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
	g.computeVertexNormals();
	p.add(m, g, 0, 0, 0);
}
function paving(surface: string, w: number, d: number) {
	const c = document.createElement("canvas");
	c.width = c.height = 1024;
	const g = c.getContext("2d") as CanvasRenderingContext2D;
	const r = random(surface.length * 31);
	const base = { stone: [38, 14, 62], tile: [95, 9, 74], concrete: [40, 5, 62] }[surface] ?? [38, 14, 62];
	g.fillStyle = `hsl(${base[0]} ${base[1]}% ${base[2] - 16}%)`;
	g.fillRect(0, 0, 1024, 1024);
	const tile = surface === "tile" ? 128 : surface === "stone" ? 146.3 : 1024;
	for (let y = 0; y < 1024; y += tile) {
		let x = surface === "stone" ? -r() * 150 : 0;
		while (x < 1024) {
			const width = surface === "stone" ? 110 + r() * 170 : tile;
			g.fillStyle = `hsl(${base[0] + r() * 6} ${base[1] + r() * 4}% ${base[2] - 5 + r() * 9}%)`;
			g.fillRect(x + 2.5, y + 2.5, width - 5, tile - 5);
			x += width;
		}
	}
	for (let i = 0; i < 9000; i++) {
		g.fillStyle = `rgba(${r() > 0.5 ? "255,250,235" : "40,34,26"},${r() * 0.07})`;
		g.fillRect(r() * 1024, r() * 1024, 2 + r() * 5, 2 + r() * 5);
	}
	const t = new T.CanvasTexture(c);
	t.colorSpace = T.SRGBColorSpace;
	t.wrapS = t.wrapT = T.RepeatWrapping;
	t.repeat.set(w / 4, d / 4);
	t.anisotropy = 8;
	return t;
}

/** Aynı malzemeli parçaları tek çizim çağrısında birleştirir. */
class Parts {
	private list = new Map<T.Material, T.BufferGeometry[]>();
	put(m: T.Material, g: T.BufferGeometry, at: T.Matrix4) {
		const copy = new T.BufferGeometry();
		for (const name of ["position", "normal", "uv"]) copy.setAttribute(name, g.getAttribute(name).clone());
		const count = g.getAttribute("position").count;
		copy.setIndex(g.index ? Array.from(g.index.array) : Array.from({ length: count }, (_, i) => i));
		copy.applyMatrix4(at);
		const row = this.list.get(m);
		if (row) row.push(copy);
		else this.list.set(m, [copy]);
	}
	add(m: T.Material, g: T.BufferGeometry, x: number, y: number, z: number) {
		this.put(m, g, new T.Matrix4().makeTranslation(x, y, z));
	}
	/** Taranmış modeli tabanı yerde, verilen yükseklikte ekler. */
	model(source: T.Object3D, at: T.Matrix4, height: number) {
		source.updateMatrixWorld(true);
		const b = new T.Box3().setFromObject(source);
		const c = b.getCenter(new T.Vector3());
		const k = height / (b.max.y - b.min.y);
		const fit = at.clone().multiply(new T.Matrix4().makeScale(k, k, k)).multiply(new T.Matrix4().makeTranslation(-c.x, -b.min.y, -c.z));
		source.traverse((m) => {
			if (m instanceof T.Mesh) this.put(m.material as T.Material, m.geometry, fit.clone().multiply(m.matrixWorld));
		});
	}
	finish() {
		const group = new T.Group();
		for (const [m, list] of this.list) {
			const merged = mergeGeometries(list);
			for (const g of list) g.dispose();
			if (!merged) continue;
			const mesh = new T.Mesh(merged, m);
			const flat = m.transparent || m instanceof T.MeshBasicMaterial;
			mesh.castShadow = !flat;
			mesh.receiveShadow = !flat;
			group.add(mesh);
		}
		return group;
	}
}
