import { useState } from "react";
import { Link } from "react-router";
import { Layers, Pencil, Plus } from "lucide-react";
import { api, useApi } from "../../lib/api";
import { useWorkspace } from "../../lib/session";
import type { Hall } from "../../lib/types";
import { HALL_KINDS, SURFACES } from "../../scene/catalog";
import { Plan2D } from "../../scene/Plan2D";
import { Button, Confirm, Dialog, Empty, Field, PageHead, Select, useAction } from "../../ui/kit";
import { Loaded } from "../../ui/loading";
import type { Draft } from "./Designer";
import "../../styles/designer.css";

type Floor = { id: string; name: string; level: number };
export function HallDialog({ hall, onClose, onSaved }: { hall?: Hall; onClose: () => void; onSaved: (removed?: string, created?: string) => void }) {
	const { base } = useWorkspace();
	const floors = useApi<Floor[]>(`${base}/floors`);
	const [sure, ask] = useState(false);
	const save = useAction((body: object) => api<{ id: string }>(`${base}/halls${hall ? `/${hall.id}` : ""}`, { method: hall ? "PUT" : "POST", body }), { refresh: [], done: hall ? "Salon güncellendi" : "Salon eklendi", after: (r) => onSaved(undefined, hall ? undefined : r.id) });
	const drop = useAction(() => api(`${base}/halls/${hall?.id}`, { method: "DELETE" }), { refresh: [], done: "Salon plandan kaldırıldı", after: () => onSaved(hall?.id) });
	if (sure) return <Confirm title={`${hall?.name} kaldırılsın mı?`} text="Salon ve içindeki objeler taslaktan çıkar. Geçmiş rezervasyon kayıtları korunur. Misafirler değişikliği planı yayınladığınızda görür." action="Salonu kaldır" busy={drop.isPending} onYes={() => drop.mutate()} onClose={() => ask(false)} />;
	return (
		<Dialog title={hall ? "Salonu düzenle" : "Salon ekle"} onClose={onClose}>
			<form className="form" onSubmit={(e) => {
				e.preventDefault();
				const f = Object.fromEntries(new FormData(e.currentTarget));
				save.mutate({ ...f, width: Number(f.width), depth: Number(f.depth) });
			}}>
				<Field label="Salon adı" name="name" defaultValue={hall?.name} required minLength={2} maxLength={80} autoFocus />
				<div className="cols">
					<Select label="Kat" name="floor_id" key={floors.data?.length} defaultValue={hall?.floor_id}>{floors.data?.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</Select>
					<Select label="Alan türü" name="kind" defaultValue={hall?.kind ?? "indoor"}>{Object.entries(HALL_KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
				</div>
				<div className="cols">
					<Field label="En (metre)" name="width" type="number" min={3} max={60} step={0.5} defaultValue={hall?.width ?? 12} required />
					<Field label="Derinlik (metre)" name="depth" type="number" min={3} max={60} step={0.5} defaultValue={hall?.depth ?? 8} required />
				</div>
				<Select label="Zemin" name="surface" defaultValue={hall?.surface ?? "parquet"}>{Object.entries(SURFACES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
				<div className="row end">
					{hall && <Button tone="danger" onClick={() => ask(true)}>Salonu kaldır</Button>}
					<Button type="submit" tone="primary" disabled={!floors.data} busy={save.isPending}>{hall ? "Değişiklikleri kaydet" : "Salonu ekle"}</Button>
				</div>
			</form>
		</Dialog>
	);
}
function FloorDialog({ floor, onClose }: { floor?: Floor; onClose: () => void }) {
	const { base } = useWorkspace();
	const save = useAction((body: object) => api(`${base}/floors${floor ? `/${floor.id}` : ""}`, { method: floor ? "PUT" : "POST", body }), { done: floor ? "Kat güncellendi" : "Kat eklendi", after: onClose });
	const drop = useAction(() => api(`${base}/floors/${floor?.id}`, { method: "DELETE" }), { done: "Kat kaldırıldı", after: onClose });
	return (
		<Dialog title={floor ? "Katı düzenle" : "Kat ekle"} onClose={onClose}>
			<form className="form" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); save.mutate({ name: f.get("name"), level: Number(f.get("level")) }); }}>
				<Field label="Kat adı" name="name" defaultValue={floor?.name} required minLength={2} maxLength={80} autoFocus />
				<Field label="Kat sırası" name="level" type="number" min={-5} max={50} defaultValue={floor?.level ?? 1} hint="Zemin kat 0, bodrum -1" required />
				<div className="row end">{floor && <Button tone="danger" busy={drop.isPending} onClick={() => drop.mutate()}>Katı kaldır</Button>}<Button type="submit" tone="primary" busy={save.isPending}>Kaydet</Button></div>
			</form>
		</Dialog>
	);
}
export default function Halls() {
	const { base } = useWorkspace();
	const floors = useApi<Floor[]>(`${base}/floors`);
	const draft = useApi<Draft>(`${base}/layout/draft`);
	const [hall, editHall] = useState<Hall | "new" | null>(null);
	const [floor, editFloor] = useState<Floor | "new" | null>(null);
	return (
		<>
			<PageHead title="Salon ve katlar" text="Buradaki değişiklikler taslağa işlenir; misafirler tasarım stüdyosundan yayınladığınızda görür.">
				<Button onClick={() => editFloor("new")}><Layers size={17} />Kat ekle</Button>
				<Button tone="primary" onClick={() => editHall("new")}><Plus size={17} />Salon ekle</Button>
			</PageHead>
			<Loaded query={floors}>{(list) => <Loaded query={draft} rows={3} height={180}>{(d) => <>{list.map((f) => (
				<section className="panel floor-block" key={f.id}>
					<div className="bar"><h2>{f.name}</h2><Button className="small" onClick={() => editFloor(f)}><Pencil size={15} />Katı düzenle</Button></div>
					<div className="hall-cards">{d.halls.filter((h) => h.floor_id === f.id).map((h) => {
						const tables = d.objects.filter((o) => o.hall_id === h.id && o.kind === "table");
						return <article key={h.id}><Plan2D hall={h} objects={d.objects.filter((o) => o.hall_id === h.id)} /><div className="row"><div className="grow"><h3>{h.name}</h3><p className="muted">{HALL_KINDS[h.kind]}, {h.width} × {h.depth} m, {tables.length} masa, {tables.reduce((s, t) => s + t.props.capacity, 0)} kişi</p></div><Button className="small" onClick={() => editHall(h)}>Düzenle</Button></div></article>;
					})}</div>
					{!d.halls.some((h) => h.floor_id === f.id) && <Empty title="Bu katta salon yok" text="Salon ekledikten sonra masalarını tasarım stüdyosunda yerleştirin." />}
				</section>
			))}{d.halls.length > 0 && <p><Link className="btn" to="/studio/tasarim">Tasarım stüdyosunu aç</Link></p>}</>}</Loaded>}</Loaded>
			{hall && <HallDialog hall={hall === "new" ? undefined : hall} onClose={() => editHall(null)} onSaved={() => { editHall(null); draft.refetch(); }} />}
			{floor && <FloorDialog floor={floor === "new" ? undefined : floor} onClose={() => editFloor(null)} />}
		</>
	);
}
