import { useEffect, useMemo, useRef, type RefObject } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { CameraControls } from "@react-three/drei";
import * as T from "three";
import type { Hall, SceneObject, TableState } from "../lib/types";
import { no } from "../lib/format";
import { HallScene, TableGlow } from "./HallScene";
import { seats } from "./catalog";
import type { Command, VenueProps } from "./Venue";

export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
export const lowPower = () => matchMedia("(max-width: 700px)").matches || (navigator.hardwareConcurrency ?? 8) < 4;

/** Salonun tamamını kadraja sığdıran uzaklık */
export function fitDistance(hall: Hall, aspect: number, fov: number) {
	const v = Math.tan((fov * Math.PI) / 360);
	const wide = (hall.width / 2 + 0.3) / (v * aspect) + hall.depth * 0.34;
	const tall = (hall.depth * 0.43 + 0.9) / v + hall.depth * 0.16;
	return Math.max(wide, tall);
}
function Camera({ hall, table, seat, command }: { hall: Hall; table?: SceneObject; seat: boolean; command: Command }) {
	const controls = useRef<CameraControls>(null);
	const { size } = useThree();
	const first = useRef(true);
	const done = useRef(0);
	const aspect = size.width / size.height;
	const id = table?.table_id;
	// biome-ignore lint/correctness/useExhaustiveDependencies: kamera yalnızca seçim, salon veya kadraj değişince hareket eder
	useEffect(() => {
		const c = controls.current;
		if (!c) return;
		const move = !calm() && !first.current;
		first.current = false;
		if (table && seat) {
			const s = seats(table)[0] ?? { x: 0, z: table.depth / 2 + 0.2, angle: 0 };
			const a = (table.rotation * Math.PI) / 180;
			const dir = new T.Vector3(Math.sin(s.angle), 0, Math.cos(s.angle)).applyAxisAngle(new T.Vector3(0, 1, 0), a);
			const at = new T.Vector3(s.x, 0, s.z).applyAxisAngle(new T.Vector3(0, 1, 0), a);
			c.setLookAt(table.x + at.x + dir.x * 0.12, 1.3, table.z + at.z + dir.z * 0.12, table.x - dir.x * 1.2, 0.86, table.z - dir.z * 1.2, move);
		} else if (table) {
			const back = Math.max(1, 1.25 / aspect) * Math.max(1, Math.max(table.width, table.depth) / 1.4);
			c.setLookAt(table.x + 1.5 * back, 2.7 * back, table.z + 3.5 * back, table.x, 0.6, table.z, move);
		} else {
			const d = fitDistance(hall, aspect, 32);
			c.setLookAt(0, d * 0.77, d * 0.7, 0, 0, hall.depth * 0.02, move);
		}
	}, [hall.id, hall.width, hall.depth, id, seat, aspect, command.type === "reset" ? command.n : 0]);
	useEffect(() => {
		const c = controls.current;
		if (!c || command.n === done.current) return;
		done.current = command.n;
		if (command.type === "turn") c.rotate(Math.PI / 4, 0, !calm());
		if (command.type === "in") c.dolly(c.distance * 0.22, !calm());
		if (command.type === "out") c.dolly(-c.distance * 0.28, !calm());
	}, [command]);
	return <CameraControls ref={controls} makeDefault smoothTime={0.32} minDistance={0.6} maxDistance={70} maxPolarAngle={Math.PI * 0.48} />;
}
/** 3D noktaları HTML düğmelerine taşır; düğmeler klavye ve ekran okuyucuyla çalışır. */
export function Labels({ tables, nodes }: { tables: SceneObject[]; nodes: RefObject<Map<string, HTMLElement>> }) {
	const p = useMemo(() => new T.Vector3(), []);
	useFrame(({ camera, size }) => {
		for (const o of tables) {
			const el = nodes.current.get(o.id);
			if (!el) continue;
			p.set(o.x, o.y + o.height + 0.42, o.z).project(camera);
			const show = p.z < 1 && Math.abs(p.x) < 1.02 && Math.abs(p.y) < 1.02;
			el.style.visibility = show ? "visible" : "hidden";
			if (show) el.style.transform = `translate(-50%,-50%) translate(${((p.x + 1) * size.width) / 2}px,${((1 - p.y) * size.height) / 2}px)`;
		}
	});
	return null;
}
const WORDS: Record<TableState["state"], string> = { free: "müsait", reserved: "rezervasyon yaklaşıyor", occupied: "dolu", closed: "kullanım dışı", merged: "birleştirilmiş" };

export default function Stage({ hall, objects, selected, onSelect, states, available, command, seat }: VenueProps & { command: Command; seat: boolean }) {
	const nodes = useRef(new Map<string, HTMLElement>());
	const low = useMemo(lowPower, []);
	const tables = useMemo(() => objects.filter((o) => o.kind === "table"), [objects]);
	const current = tables.find((o) => selected && o.table_id === selected);
	const usable = (o: SceneObject) => (available ? available.has(o.table_id as string) : true);
	return (
		<>
			<Canvas
				frameloop="demand"
				shadows={low ? false : "soft"}
				dpr={low ? [1, 1.5] : [1, 1.75]}
				camera={{ fov: 32, near: 0.1, far: 160, position: [0, 15, 14] }}
				gl={{ toneMapping: T.ACESFilmicToneMapping, toneMappingExposure: 1.05 }}
				onPointerMissed={(e) => e.type === "click" && onSelect?.(null)}
			>
				<HallScene hall={hall} objects={objects} low={low} onPick={onSelect && ((o) => o.table_id && usable(o) && onSelect(o.table_id))}>
					{current && <TableGlow object={current} />}
				</HallScene>
				<Camera hall={hall} table={current} seat={seat} command={command} />
				<Labels tables={tables} nodes={nodes} />
			</Canvas>
			{!seat &&
				tables.map((o) => {
					const state = states?.[o.table_id as string]?.state;
					const chosen = o.table_id === selected;
					return (
						<button
							key={o.id}
							type="button"
							ref={(el) => {
								if (el) nodes.current.set(o.id, el);
								else nodes.current.delete(o.id);
							}}
							className={`pin ${chosen ? "chosen" : ""} ${state ?? ""}`}
							aria-pressed={chosen}
							aria-label={`Masa ${no(o.props.number)}, ${o.props.capacity} kişi${state ? `, ${WORDS[state]}` : ""}`}
							disabled={!onSelect || !usable(o)}
							onClick={() => onSelect?.(chosen ? null : o.table_id)}
						>
							{no(o.props.number)}
						</button>
					);
				})}
		</>
	);
}
