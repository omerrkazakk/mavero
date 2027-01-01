import { lazy, Suspense, useState } from "react";
import { Eye, Maximize, Minus, Plus, RotateCw } from "lucide-react";
import type { Hall, SceneObject, TableState } from "../lib/types";
import { BlockLoader, Guard } from "../ui/loading";
import { Plan2D } from "./Plan2D";

const Stage = lazy(() => import("./Stage"));
let supported: boolean | undefined;
export function webgl() {
	if (supported === undefined) {
		try {
			const gl = document.createElement("canvas").getContext("webgl2");
			supported = !!gl;
			gl?.getExtension("WEBGL_lose_context")?.loseContext();
		} catch {
			supported = false;
		}
	}
	return supported;
}
export type Command = { type: "turn" | "in" | "out" | "reset"; n: number };
export type VenueProps = {
	hall: Hall;
	objects: SceneObject[];
	selected?: string | null;
	onSelect?: (tableId: string | null) => void;
	states?: Record<string, TableState>;
	available?: Set<string>;
	view: "3d" | "2d";
	poster?: string;
};
/** Salt okunur salon görünümü: panel, rezervasyon portalı ve önizleme aynı yerleşimi çizer. */
export function Venue(props: VenueProps) {
	const { hall, selected, onSelect, view } = props;
	const objects = props.objects.filter((o) => o.hall_id === hall.id);
	const [command, send] = useState<Command>({ type: "reset", n: 0 });
	const [seat, sit] = useState(false);
	const go = (type: Command["type"]) => {
		if (type === "reset") sit(false);
		send((c) => ({ type, n: c.n + 1 }));
	};
	const flat = <Plan2D {...props} objects={objects} onSelect={onSelect && ((o) => onSelect(o.table_id))} />;
	if (view === "2d" || !webgl()) return <div className="venue flat">{flat}</div>;
	const inHall = !!selected && objects.some((o) => o.table_id === selected);
	return (
		<div className="venue">
			<Guard
				fallback={(retry) => (
					<>
						{flat}
						<p className="venue-note">
							3D görünüm açılamadı, 2D plan gösteriliyor.
							<button type="button" onClick={retry}>
								Tekrar dene
							</button>
						</p>
					</>
				)}
			>
				<Suspense fallback={<BlockLoader text="Restoran planı yükleniyor" />}>
					<Stage {...props} objects={objects} command={command} seat={seat && inHall} />
				</Suspense>
			</Guard>
			<div className="venue-tools">
				<button type="button" onClick={() => go("turn")}>
					<RotateCw size={17} /> Döndür
				</button>
				<i />
				<button type="button" aria-label="Uzaklaştır" onClick={() => go("out")}>
					<Minus size={17} />
				</button>
				<button type="button" aria-label="Yakınlaştır" onClick={() => go("in")}>
					<Plus size={17} />
				</button>
				<button type="button" aria-label="Salonun tamamını göster" title="Salonun tamamını göster" onClick={() => go("reset")}>
					<Maximize size={16} />
				</button>
				{inHall && (
					<button type="button" aria-pressed={seat} onClick={() => sit(!seat)} title="Masadan görünüm">
						<Eye size={17} /> Masadan bak
					</button>
				)}
			</div>
		</div>
	);
}
