import type { Hall, SceneObject, TableState } from "../lib/types";
import { no } from "../lib/format";
import { FABRICS, seats, WALLS, ZONES } from "./catalog";

const PLAIN: Record<string, string> = { bar: "#6b4a33", counter: "#7c5a40", partition: "#59635b", window: "#7f9a94", door: "#b87546", decor: "#d6c6a8", light: "#e2b56f" };

/** WebGL gerektirmeyen ölçekli plan. Masalar klavyeyle seçilebilir. */
export function Plan2D({
	hall,
	objects,
	selected,
	states,
	available,
	onSelect,
}: {
	hall: Hall;
	objects: SceneObject[];
	selected?: string | null;
	states?: Record<string, TableState>;
	available?: Set<string>;
	onSelect?: (o: SceneObject) => void;
}) {
	const order = ["zone", "decor", "wall", "window", "door", "partition", "bar", "counter", "banquette", "sofa", "chair", "plant", "table", "light"];
	const sorted = [...objects].sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind));
	return (
		<svg className="plan2d" viewBox={`${-hall.width / 2 - 0.5} ${-hall.depth / 2 - 0.5} ${hall.width + 1} ${hall.depth + 1}`} role="group" aria-label={`${hall.name} planı`}>
			<rect className="ground" x={-hall.width / 2} y={-hall.depth / 2} width={hall.width} height={hall.depth} rx={0.12} />
			{sorted.map((o) => {
				const color = String(o.props.color ?? "");
				if (o.kind === "zone")
					return (
						<g key={o.id}>
							<rect x={o.x - o.width / 2} y={o.z - o.depth / 2} width={o.width} height={o.depth} rx={0.15} fill={(ZONES[color] ?? ZONES.gold)[1]} opacity={0.16} />
							<text className="zone" x={o.x - o.width / 2 + 0.2} y={o.z - o.depth / 2 + 0.42}>
								{o.props.name}
							</text>
						</g>
					);
				if (o.kind === "table") {
					const id = o.table_id as string;
					const state = states?.[id]?.state;
					const off = available ? !available.has(id) : o.props.active === false || !!o.props.merged_into;
					const pick = onSelect && !(available && off) ? () => onSelect(o) : undefined;
					return (
						// biome-ignore lint/a11y/useSemanticElements: SVG içinde button öğesi kullanılamaz
						<g
							key={o.id}
							role="button"
							tabIndex={pick ? 0 : -1}
							aria-disabled={!pick}
							aria-pressed={selected === id || selected === o.id}
							aria-label={`Masa ${no(o.props.number)}, ${o.props.capacity} kişi`}
							className={`t ${selected === id || selected === o.id ? "chosen" : ""} ${off ? "off" : ""} ${state ?? ""}`}
							transform={`translate(${o.x} ${o.z}) rotate(${-o.rotation})`}
							onClick={pick}
							onKeyDown={(e) => {
								if (pick && (e.key === "Enter" || e.key === " ")) {
									e.preventDefault();
									pick();
								}
							}}
						>
							{seats(o).map((s) => (
								<rect key={`${s.x}${s.z}`} className="seat" x={-0.22} y={-0.2} width={0.44} height={0.4} rx={0.13} transform={`translate(${s.x} ${s.z}) rotate(${(-s.angle * 180) / Math.PI})`} fill={(FABRICS[color] ?? FABRICS.ivory)[1]} />
							))}
							{o.props.shape === "round" ? <ellipse className="top" rx={o.width / 2} ry={o.depth / 2} /> : <rect className="top" x={-o.width / 2} y={-o.depth / 2} width={o.width} height={o.depth} rx={0.07} />}
							<text transform={`rotate(${o.rotation})`} dy={0.14}>
								{no(o.props.number)}
							</text>
						</g>
					);
				}
				const fill = o.kind === "wall" ? (WALLS[color] ?? WALLS.plaster)[1] : o.kind === "plant" ? "#6f8a63" : ["sofa", "banquette", "chair"].includes(o.kind) ? (FABRICS[color] ?? FABRICS.forest)[1] : PLAIN[o.kind];
				const pick = onSelect && !available && !states ? () => onSelect(o) : undefined;
				return (
					// biome-ignore lint/a11y/noStaticElementInteractions: klavye seçimi sağ paneldeki listeden yapılır
					// biome-ignore lint/a11y/useKeyWithClickEvents: klavye seçimi sağ paneldeki listeden yapılır
					<g key={o.id} transform={`translate(${o.x} ${o.z}) rotate(${-o.rotation})`} className={selected === o.id ? "chosen thing" : "thing"} onClick={pick}>
						{["plant", "light"].includes(o.kind) && o.props.variant !== "hedge" ? <ellipse rx={o.width / 2} ry={o.depth / 2} fill={fill} opacity={o.kind === "light" ? 0.55 : 0.9} /> : <rect x={-o.width / 2} y={-o.depth / 2} width={o.width} height={o.depth} rx={0.05} fill={fill} opacity={o.kind === "decor" ? 0.5 : 1} />}
					</g>
				);
			})}
		</svg>
	);
}
