import { useEffect, useMemo, useRef, type RefObject } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as T from "three";
import vento from "../../../../shared/vento.json";
import type { Hall, SceneObject } from "../../lib/types";
import { no } from "../../lib/format";
import { HallScene, TableGlow } from "../../scene/HallScene";
import { lowPower } from "../../lib/device";
import { Labels } from "../../scene/Stage";

const source = vento.halls[0];
const hall = { ...source, id: "vento" } as unknown as Hall;
const objects = (source.objects as unknown as SceneObject[])
	.map((o, i) => ({ ...o, id: `o${i}`, hall_id: "vento", props: o.props.number === "06" || o.props.number === "6" ? { ...o.props, bare: true } : o.props }));
const tables = objects.filter((o) => o.kind === "table");
const star = tables.find((o) => o.props.bare) as SceneObject;
/** Son sahnedeki plan örneği */
const STATES: Record<string, string> = { "2": "occupied", "4": "reserved", "6": "occupied", "8": "occupied", "9": "reserved", "11": "occupied", "12": "occupied" };

type Key = { look: [number, number, number]; r: number; az: number; el: number; wide?: boolean; shift: number };
const t = [star.x, star.height, star.z] as const;
/** Sahne başına kamera: bakılan nokta, uzaklık, yatay ve dikey açı */
const KEYS: Key[] = [
	{ look: [0, 0.2, 0], r: 23, az: 31, el: 35, wide: true, shift: 0.2 },
	{ look: [-1.6, 0.9, -1.4], r: 12.4, az: -17, el: 24, wide: true, shift: 0.13 },
	{ look: [t[0], 0.4, t[2]], r: 9, az: 14, el: 40, wide: true, shift: 0.19 },
	{ look: [t[0], t[1] - 0.1, t[2]], r: 5, az: 33, el: 24, shift: 0.2 },
	{ look: [t[0], t[1] + 0.06, t[2]], r: 1.75, az: 12, el: 36, shift: 0.21 },
	{ look: [4.2, 1.2, -3.3], r: 3.4, az: -15, el: 15, shift: 0.18 },
	{ look: [t[0], t[1], t[2]], r: 3.1, az: -27, el: 27, shift: 0.2 },
	{ look: [0, 0, 0.2], r: 28, az: 0, el: 80, wide: true, shift: 0.17 },
];
const smooth = (x: number) => { const v = Math.min(1, Math.max(0, x)); return v * v * v * (v * (v * 6 - 15) + 10); };
const mix = T.MathUtils.lerp;
/** Duraklarda yavaşlayan ama hiç donmayan geçiş */
const ease = (f: number) => smooth((f - 0.14) / 0.72) * 0.9 + f * 0.1;

function Director({ progress, onReady }: { progress: RefObject<{ s: number }>; onReady: () => void }) {
	const { camera, size } = useThree();
	const pizza = useGLTF("/models/vento-pizza.glb");
	const dish = useRef<T.Group>(null);
	const glow = useRef<T.Group>(null);
	const look = useMemo(() => new T.Vector3(), []);
	const frames = useRef(0);
	const model = useMemo(() => {
		const m = pizza.scene.clone(true);
		m.updateMatrixWorld(true);
		const box = new T.Box3().setFromObject(m, true);
		const s = 0.46 / Math.max(box.max.x - box.min.x, box.max.z - box.min.z);
		const c = box.getCenter(new T.Vector3());
		const holder = new T.Group();
		m.position.set(m.position.x - c.x, m.position.y - box.min.y, m.position.z - c.z);
		holder.add(m);
		holder.scale.setScalar(s);
		m.traverse((o) => { o.castShadow = true; });
		return holder;
	}, [pizza]);
	useFrame(({ clock, invalidate }) => {
		const s = progress.current.s;
		const i = Math.min(KEYS.length - 2, Math.floor(s));
		const k = ease(s - i);
		const [a, b] = [KEYS[i], KEYS[i + 1]];
		const aspect = size.width / size.height;
		const tall = aspect < 0.9;
		const reach = (key: Key) => key.r * (tall ? (key.wide ? 1.32 / aspect ** 0.55 : 1.22) : Math.max(1, 1.5 / aspect));
		// Uzaklık logaritmik, açılar doğrusal: kamera düz çizgi yerine yay çizer
		const r = Math.exp(mix(Math.log(reach(a)), Math.log(reach(b)), k));
		const az = T.MathUtils.degToRad(mix(a.az, b.az, k));
		const el = T.MathUtils.degToRad(mix(a.el, b.el, k));
		look.set(mix(a.look[0], b.look[0], k), mix(a.look[1], b.look[1], k), mix(a.look[2], b.look[2], k));
		camera.position.set(look.x + Math.sin(az) * Math.cos(el) * r, look.y + Math.sin(el) * r, look.z + Math.cos(az) * Math.cos(el) * r);
		camera.lookAt(look);
		const shift = mix(a.shift, b.shift, k);
		(camera as T.PerspectiveCamera).setViewOffset(size.width, size.height, tall ? 0 : -shift * size.width, tall ? size.height * 0.17 : 0, size.width, size.height);

		const d = dish.current;
		if (d) {
			const rise = smooth((s - 3.35) / 0.55);
			const order = smooth((s - 4.3) / 0.25);
			const cook = smooth((s - 4.72) / 0.25);
			const carry = smooth((s - 5.3) / 0.55);
			if (s < 4.64) {
				d.position.set(t[0], t[1] + 0.012 + rise * (1 - order) * 0.1, t[2]);
				d.scale.setScalar(Math.max(0.001, rise * (1 - order)));
			} else {
				d.position.set(mix(4.1, t[0], carry), mix(1.13, t[1] + 0.012, carry) + Math.sin(carry * Math.PI) * 0.32, mix(-3.25, t[2], carry));
				d.scale.setScalar(Math.max(0.001, cook));
			}
			d.rotation.y = s * 1.5;
			d.visible = s > 3.35;
		}
		if (glow.current) glow.current.visible = s > 1.45 && s < 3.7;
		if (frames.current < 3) {
			frames.current++;
			if (frames.current === 3) onReady();
			invalidate();
		}
		void clock;
	});
	return (
		<>
			<group ref={dish} visible={false}><primitive object={model} /></group>
			<group ref={glow} visible={false}><TableGlow object={star} /></group>
		</>
	);
}
function Wake({ progress }: { progress: RefObject<{ s: number; wake?: () => void }> }) {
	const invalidate = useThree((x) => x.invalidate);
	useEffect(() => { progress.current.wake = () => invalidate(); return () => { progress.current.wake = undefined; }; }, [invalidate, progress]);
	return null;
}
/** Tek sürekli sahne: kamerayı ve yemeği kaydırma ilerlemesi yönetir. */
export default function Story({ progress, onReady }: { progress: RefObject<{ s: number; wake?: () => void }>; onReady: () => void }) {
	const nodes = useRef(new Map<string, HTMLElement>());
	const low = useMemo(lowPower, []);
	return (
		<>
			<Canvas
				frameloop="demand"
				shadows={low ? false : "soft"}
				dpr={low ? [1, 1.5] : [1, 1.6]}
				camera={{ fov: 32, near: 0.1, far: 120 }}
				gl={{ toneMapping: T.ACESFilmicToneMapping, toneMappingExposure: 1.02 }}
			>
				<HallScene hall={hall} objects={objects} low={low} />
				<Director progress={progress} onReady={onReady} />
				<Labels tables={tables} nodes={nodes} />
				<Wake progress={progress} />
			</Canvas>
			<div className="story-pins" aria-hidden="true">
				{tables.map((o) => (
					<span key={o.id} ref={(el) => { if (el) nodes.current.set(o.id, el); else nodes.current.delete(o.id); }} className={`pin ${o === star ? "star" : ""} ${STATES[String(Number(o.props.number))] ?? ""}`}>{no(o.props.number)}</span>
				))}
			</div>
		</>
	);
}
