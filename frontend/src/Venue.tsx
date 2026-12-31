import {
	Component,
	Suspense,
	lazy,
	useEffect,
	useState,
	type ReactNode,
} from "react";
import { Armchair, Box, Layers, RotateCcw, Eye } from "lucide-react";
import type { Table } from "./main";
const DiningScene = lazy(() => import("./DiningScene"));
const positions = [
	[25, 25],
	[36, 25],
	[48, 25],
	[24, 41],
	[38, 41],
	[51, 41],
	[63, 41],
	[23, 62],
	[38, 62],
	[51, 62],
	[66, 62],
	[89, 55],
];
let webglAvailable: boolean | undefined;
export function supportsVenue3D() {
	if (webglAvailable !== undefined) return webglAvailable;
	try {
		const gl = document.createElement("canvas").getContext("webgl2");
		webglAvailable = Boolean(gl);
		gl?.getExtension("WEBGL_lose_context")?.loseContext();
	} catch {
		webglAvailable = false;
	}
	return webglAvailable;
}
export const number = (id: number) => String(id).padStart(2, "0");
export function Brand() {
	return (
		<a className="mv-brand" href="/welcome" aria-label="Mavero ana sayfa">
			<svg viewBox="0 0 56 30" aria-hidden="true">
				<path d="m3 25 10-18q3-5 6 0l10 18m-1-13 3-5q3-5 6 0l11 18" />
			</svg>
			mavero.
		</a>
	);
}
export class SceneGuard extends Component<
	{ children: ReactNode; fallback: ReactNode },
	{ failed: boolean }
> {
	state = { failed: false };
	static getDerivedStateFromError() {
		return { failed: true };
	}
	render() {
		return this.state.failed ? this.props.fallback : this.props.children;
	}
}
export function Venue({
	tables,
	selected,
	onSelect,
	busy = [],
	available,
	initial = "architecture",
	low = false,
	labels = true,
	guest = false,
	onPreview,
}: {
	tables: Table[];
	selected: number | null;
	onSelect: (id: number | null) => void;
	busy?: number[];
	available?: number[];
	initial?: "architecture" | "live" | "plan";
	low?: boolean;
	labels?: boolean;
	guest?: boolean;
	onPreview?: (view: { id: number; image: string }) => void;
}) {
	const [webgl] = useState(supportsVenue3D);
	const [view, setView] = useState(
			initial === "live" && !webgl ? "plan" : initial,
		),
		[mode, setMode] = useState<"overview" | "table" | "top" | "guest">(
			"overview",
		);
	useEffect(() => {
		if (selected && view === "live")
			setMode((m) => (m === "overview" ? "table" : m));
	}, [selected, view]);
	const [economy, setEconomy] = useState(
		() => matchMedia("(max-width: 600px)").matches,
	);
	function choose(id: number) {
		onSelect(id);
		setMode("table");
		if (view === "architecture") setView(webgl ? "live" : "plan");
	}
	const pins = (
		<div className={"mv-map " + (view === "plan" ? "schematic" : "")}>
			<div className="mv-map-inner">
				{tables.map((t) => {
					const p = positions[t.id - 1];
					if (!p) return null;
					return (
						<button
							type="button"
							key={t.id}
							disabled={available !== undefined && !available.includes(t.id)}
							className={
								"mv-pin " +
								(selected === t.id ? "chosen " : "") +
								(busy.includes(t.id) ? "busy" : "")
							}
							style={{ left: p[0] + "%", top: p[1] + "%" }}
							aria-label={
								"Masa " +
								number(t.id) +
								" · " +
								t.area +
								" · " +
								t.capacity +
								" kişi"
							}
							onClick={() => choose(t.id)}
						>
							{number(t.id)}
						</button>
					);
				})}
			</div>
		</div>
	);
	return (
		<div className="mv-venue">
			{view === "live" ? (
				<SceneGuard fallback={pins}>
					<Suspense fallback={pins}>
						<DiningScene
							tables={tables}
							selected={selected}
							occupied={busy}
							onSelect={choose}
							mode={
								mode === "top"
									? "top"
									: guest && selected
										? "guest"
										: selected
											? mode
											: "overview"
							}
							low={low || economy}
							labels={labels}
							onPreview={onPreview}
							available={available}
						/>
					</Suspense>
				</SceneGuard>
			) : (
				pins
			)}
			<div className="mv-camera">
				<button
					type="button"
					title="Mimari genel görünüm"
					aria-label="Genel görünüme dön"
					onClick={() => {
						onSelect(null);
						if (view !== "live" || !selected) setView("architecture");
						setMode("overview");
					}}
				>
					<RotateCcw size={15} />
				</button>
				<button
					type="button"
					disabled={!webgl}
					title={
						webgl
							? "Serbest 3D görünüm"
							: "WebGL kullanılamıyor · 2D planı kullanın"
					}
					aria-pressed={view === "live"}
					onClick={() => {
						setView("live");
						setMode("overview");
					}}
				>
					<Box size={15} />
					3D
				</button>
				<button
					type="button"
					aria-pressed={view === "plan"}
					onClick={() => setView("plan")}
				>
					<Layers size={15} />
					2D
				</button>
				{view === "live" && (
					<>
						<button
							type="button"
							aria-pressed={mode === "top"}
							onClick={() => setMode(mode === "top" ? "overview" : "top")}
						>
							Üstten
						</button>
						<button
							type="button"
							aria-pressed={low || economy}
							disabled={low}
							onClick={() => setEconomy(!economy)}
						>
							Düşük kalite
						</button>
					</>
				)}
				{view === "live" && selected && (
					<button
						type="button"
						title="Oturan misafir perspektifi"
						onClick={() => setMode(mode === "guest" ? "table" : "guest")}
					>
						<Eye size={16} />
					</button>
				)}
			</div>
		</div>
	);
}
export function Vento() {
	return (
		<div className="mv-vento">
			<Armchair size={22} />
			<strong>Vento</strong>
			<small>KITCHEN &amp; BISTRO</small>
		</div>
	);
}
