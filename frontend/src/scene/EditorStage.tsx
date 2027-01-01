import { useEffect, useMemo, useRef, type RefObject } from "react";
import { Canvas, useThree, type ThreeEvent } from "@react-three/fiber";
import { CameraControls, Grid } from "@react-three/drei";
import * as T from "three";
import type { Hall, SceneObject } from "../lib/types";
import { no } from "../lib/format";
import { extent } from "./catalog";
import { HallScene, TableGlow, ZoneNode } from "./HallScene";
import { calm, lowPower } from "../lib/device";
import { fitDistance, Labels } from "./Stage";

export type Tool = "select" | "move" | "rotate" | "scale";
export type FloorPoint = (clientX: number, clientY: number) => { x: number; z: number; inside: boolean } | null;
type Props = {
	hall: Hall;
	objects: SceneObject[];
	selected: string | null;
	tool: Tool;
	snap: boolean;
	top: boolean;
	reset: number;
	pointer: RefObject<FloorPoint | null>;
	onSelect: (id: string | null) => void;
	/** Sürükleme sırasında geçici, bırakınca kalıcı */
	onChange: (o: SceneObject, commit: boolean) => void;
};
const MOUSE = { rotate: 1, truck: 2, dolly: 16 } as const; // camera-controls eylem numaraları
const LINEAR = ["wall", "window", "partition", "bar", "counter", "banquette", "door"];
const round = (v: number, step: number) => Math.round(Math.round(v / step) * step * 1000) / 1000;

export function keepInside(o: SceneObject, hall: Hall): SceneObject {
	const e = extent(o);
	const edge = o.kind === "wall" || o.kind === "window" || o.kind === "door" ? 0.1 : 0;
	const limit = (v: number, half: number, size: number) => {
		const max = Math.max(0, half - size + edge);
		return Math.min(max, Math.max(-max, v));
	};
	return { ...o, x: limit(o.x, hall.width / 2, e.x), z: limit(o.z, hall.depth / 2, e.z) };
}
function transform(tool: Tool, o: SceneObject, hall: Hall, from: T.Vector3, to: T.Vector3, snap: boolean): SceneObject {
	if (tool === "move")
		return keepInside({ ...o, x: round(o.x + to.x - from.x, snap ? 0.25 : 0.01), z: round(o.z + to.z - from.z, snap ? 0.25 : 0.01) }, hall);
	if (tool === "rotate") {
		if (o.kind === "zone") return o;
		const angle = (p: T.Vector3) => Math.atan2(p.x - o.x, p.z - o.z);
		const turned = o.rotation + ((angle(to) - angle(from)) * 180) / Math.PI;
		return { ...o, rotation: ((round(turned, snap ? 15 : 1) % 360) + 360) % 360 };
	}
	const a = (o.rotation * Math.PI) / 180;
	const local = (p: T.Vector3) => {
		const x = p.x - o.x;
		const z = p.z - o.z;
		return [Math.abs(x * Math.cos(a) - z * Math.sin(a)), Math.abs(x * Math.sin(a) + z * Math.cos(a))];
	};
	const [ax, az] = local(from);
	const [bx, bz] = local(to);
	const step = snap ? 0.1 : 0.01;
	const size = (v: number, delta: number) => Math.max(0.1, Math.min(60, round(v + delta * 2, step)));
	if (LINEAR.includes(o.kind)) return { ...o, width: size(o.width, bx - ax) };
	if (o.kind === "zone" || o.props.variant === "rug" || o.props.variant === "hedge" || o.props.shape === "rect")
		return { ...o, width: size(o.width, bx - ax), depth: size(o.depth, bz - az) };
	const grow = Math.hypot(bx, bz) - Math.hypot(ax, az);
	const width = Math.max(0.3, size(o.width, grow));
	const k = width / o.width;
	return { ...o, width, depth: round(o.depth * k, 0.01), height: o.kind === "table" ? o.height : Math.min(8, round(o.height * k, 0.01)) };
}

function Interaction({ hall, objects, selected, tool, snap, top, reset, pointer, onSelect, onChange }: Props) {
	const controls = useRef<CameraControls>(null);
	const { camera, gl, size } = useThree();
	const first = useRef(true);
	const aspect = size.width / size.height;
	const plane = useMemo(() => new T.Plane(new T.Vector3(0, 1, 0), 0), []);
	const ray = useMemo(() => new T.Raycaster(), []);
	const hit = (x: number, y: number) => {
		const r = gl.domElement.getBoundingClientRect();
		ray.setFromCamera(new T.Vector2(((x - r.left) / r.width) * 2 - 1, 1 - ((y - r.top) / r.height) * 2), camera);
		return ray.ray.intersectPlane(plane, new T.Vector3());
	};
	useEffect(() => {
		pointer.current = (x, y) => {
			const r = gl.domElement.getBoundingClientRect();
			const p = hit(x, y);
			return p && { x: p.x, z: p.z, inside: x > r.left && x < r.right && y > r.top && y < r.bottom };
		};
	});
	// biome-ignore lint/correctness/useExhaustiveDependencies: kadraj yalnızca salon veya görünüm değişince yenilenir
	useEffect(() => {
		const c = controls.current;
		if (!c) return;
		const move = !calm() && !first.current;
		first.current = false;
		const d = fitDistance(hall, aspect, 32) * 1.06;
		if (top) c.setLookAt(0, Math.max((hall.depth / 2 + 0.7) / Math.tan(0.279), (hall.width / 2 + 0.7) / (Math.tan(0.279) * aspect)), 0.001, 0, 0, 0, move);
		else c.setLookAt(0, d * 0.77, d * 0.7, 0, 0, hall.depth * 0.02, move);
	}, [hall.id, hall.width, hall.depth, top, aspect, reset]);
	const down = (o: SceneObject, e: ThreeEvent<PointerEvent>) => {
		if (e.button !== 0) return;
		const click = [e.clientX, e.clientY];
		if (tool === "select") {
			e.stopPropagation();
			const up = (u: PointerEvent) => Math.hypot(u.clientX - click[0], u.clientY - click[1]) < 5 && onSelect(o.id);
			addEventListener("pointerup", up, { once: true });
			return;
		}
		// Bölge, üzerindeki objelerin seçilmesini engellemez; seçiliyken sürüklenir.
		if (o.kind === "zone" && selected !== o.id) {
			const up = (u: PointerEvent) => Math.hypot(u.clientX - click[0], u.clientY - click[1]) < 5 && onSelect(o.id);
			addEventListener("pointerup", up, { once: true });
			e.stopPropagation();
			return;
		}
		e.stopPropagation();
		onSelect(o.id);
		const from = hit(e.clientX, e.clientY);
		const c = controls.current;
		if (!from || !c) return;
		c.enabled = false;
		let last = o;
		const drag = (m: PointerEvent) => {
			const to = hit(m.clientX, m.clientY);
			if (!to) return;
			last = transform(tool, o, hall, from, to, snap && !m.altKey);
			onChange(last, false);
		};
		const end = () => {
			removeEventListener("pointermove", drag);
			removeEventListener("pointerup", end);
			removeEventListener("pointercancel", end);
			c.enabled = true;
			onChange(last, true);
		};
		addEventListener("pointermove", drag);
		addEventListener("pointerup", end);
		addEventListener("pointercancel", end);
	};
	const current = objects.find((o) => o.id === selected);
	return (
		<>
			<HallScene hall={hall} objects={objects} low={lowPower()} onDown={down}>
				{objects.filter((o) => o.kind === "zone").map((o) => <ZoneNode key={o.id} object={o} strong={o.id === selected} onDown={down} />)}
				{current?.kind === "table" && <TableGlow object={current} />}
				{current && current.kind !== "zone" && <Outline object={current} />}
				{snap && selected && <Grid position={[0, 0.012, 0]} args={[hall.width, hall.depth]} cellSize={0.5} sectionSize={1} cellThickness={0} sectionThickness={0.55} cellColor="#8a6d50" sectionColor="#d9bf9d" fadeDistance={60} fadeStrength={0} />}
			</HallScene>
			<CameraControls
				ref={controls}
				makeDefault
				smoothTime={0.28}
				minDistance={1.5}
				maxDistance={90}
				maxPolarAngle={top ? 0.001 : Math.PI * 0.48}
				mouseButtons={{ left: top ? MOUSE.truck : MOUSE.rotate, right: MOUSE.truck, middle: MOUSE.truck, wheel: MOUSE.dolly }}
			/>
		</>
	);
}
function Outline({ object: o }: { object: SceneObject }) {
	const geometry = useMemo(() => new T.EdgesGeometry(new T.BoxGeometry(o.width + 0.06, o.height + 0.04, o.depth + 0.06)), [o.width, o.height, o.depth]);
	useEffect(() => () => geometry.dispose(), [geometry]);
	return (
		<lineSegments geometry={geometry} position={[o.x, o.y + o.height / 2, o.z]} rotation-y={(o.rotation * Math.PI) / 180}>
			<lineBasicMaterial color="#ffd79d" toneMapped={false} />
		</lineSegments>
	);
}
export default function EditorStage(props: Props) {
	const nodes = useRef(new Map<string, HTMLElement>());
	const tables = props.objects.filter((o) => o.kind === "table");
	return (
		<>
			<Canvas
				frameloop="demand"
				shadows={lowPower() ? false : "soft"}
				dpr={[1, 1.5]}
				camera={{ fov: 32, near: 0.1, far: 220, position: [0, 15, 14] }}
				gl={{ toneMapping: T.ACESFilmicToneMapping, toneMappingExposure: 1.05 }}
				onPointerMissed={(e) => e.type === "click" && props.onSelect(null)}
			>
				<Interaction {...props} />
				<Labels tables={tables} nodes={nodes} />
			</Canvas>
			{tables.map((o) => (
				<button
					key={o.id}
					type="button"
					ref={(el) => {
						if (el) nodes.current.set(o.id, el);
						else nodes.current.delete(o.id);
					}}
					className={`pin ${o.id === props.selected ? "chosen" : ""} ${o.props.active ? "" : "closed"}`}
					aria-pressed={o.id === props.selected}
					aria-label={`Masa ${no(o.props.number)}, ${o.props.capacity} kişi`}
					onClick={() => props.onSelect(o.id)}
				>
					{no(o.props.number)}
				</button>
			))}
		</>
	);
}
