import { lazy, Suspense, useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { useBlocker } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Box, Copy, Eye, Grid3X3, Maximize, MousePointer2, Move, Plus, Redo2, RotateCw, Save, Scaling, Send, Square, Trash2, TriangleAlert, Undo2, X } from "lucide-react";
import { api, ApiError, useApi } from "../../lib/api";
import { clock, no, shortDay } from "../../lib/format";
import { useWorkspace } from "../../lib/session";
import type { Hall, SceneObject } from "../../lib/types";
import { create, type Entry, extent, FABRICS, HALL_KINDS, KIND_NAMES, LIBRARY, WALLS, ZONES } from "../../scene/catalog";
import type { FloorPoint, Tool } from "../../scene/EditorStage";
import { Plan2D } from "../../scene/Plan2D";
import { Venue, webgl } from "../../scene/Venue";
import { Button, Dialog, Empty, Field, Select, Toggle, useAction, useToast } from "../../ui/kit";
import { BlockLoader, Guard, Loaded } from "../../ui/loading";
import { HallDialog } from "./Halls";
import "../../styles/designer.css";

const EditorStage = lazy(() => import("../../scene/EditorStage"));
export type Draft = { revision: number; updated_at: string; published_at: string | null; changed: boolean; halls: Hall[]; objects: SceneObject[]; locked: Record<string, number> };

type History = { past: SceneObject[][]; now: SceneObject[]; future: SceneObject[][]; saved: SceneObject[] };
type Action = { type: "set"; objects: SceneObject[] } | { type: "undo" | "redo" } | { type: "saved"; objects: SceneObject[] } | { type: "load"; objects: SceneObject[] } | { type: "dropHall"; id: string };
function history(s: History, a: Action): History {
	switch (a.type) {
		case "set":
			return a.objects === s.now ? s : { ...s, past: [...s.past.slice(-79), s.now], now: a.objects, future: [] };
		case "undo":
			return s.past.length ? { ...s, past: s.past.slice(0, -1), now: s.past[s.past.length - 1], future: [s.now, ...s.future] } : s;
		case "redo":
			return s.future.length ? { ...s, past: [...s.past, s.now], now: s.future[0], future: s.future.slice(1) } : s;
		case "saved":
			return { ...s, saved: a.objects };
		case "dropHall": {
			const keep = (l: SceneObject[]) => l.filter((o) => o.hall_id !== a.id);
			const now = keep(s.now);
			return { past: s.past.map(keep), future: s.future.map(keep), now, saved: s.now === s.saved ? now : keep(s.saved) };
		}
		default:
			return { past: [], future: [], now: a.objects, saved: a.objects };
	}
}
const payload = (objects: SceneObject[]) => objects.map(({ id, ...o }) => o);

/** Arka ve yan duvarlar; ön cephe planın görünmesi için açık kalır. */
function walls(hall: Hall) {
	const entry = LIBRARY.find((e) => e.kind === "wall") as Entry;
	const place = (x: number, z: number, width: number, rotation: number) => ({ ...create(entry, hall, x, z, ""), width, rotation });
	return [place(0, -hall.depth / 2 + 0.08, hall.width, 0), place(-hall.width / 2 + 0.08, 0, hall.depth, 90), place(hall.width / 2 - 0.08, 0, hall.depth, 90)];
}
function problems(objects: SceneObject[], halls: Hall[]) {
	const list: { id: string; text: string; stops: boolean }[] = [];
	const tables = objects.filter((o) => o.kind === "table");
	const seen = new Map<string, string>();
	for (const t of tables) {
		const key = String(t.props.number).toLowerCase();
		if (seen.has(key)) list.push({ id: t.id, text: `Masa ${no(t.props.number)} numarası iki kez kullanılmış`, stops: true });
		seen.set(key, t.id);
		const h = halls.find((x) => x.id === t.hall_id);
		if (h && (Math.abs(t.x) > h.width / 2 || Math.abs(t.z) > h.depth / 2)) list.push({ id: t.id, text: `Masa ${no(t.props.number)} salonun dışında`, stops: true });
	}
	for (let i = 0; i < tables.length; i++)
		for (let j = i + 1; j < tables.length; j++) {
			const [a, b] = [tables[i], tables[j]];
			if (a.hall_id !== b.hall_id || a.props.merged_into === b.table_id || b.props.merged_into === a.table_id) continue;
			const [p, q] = [extent(a), extent(b)];
			if (Math.abs(a.x - b.x) < p.x + q.x - 0.02 && Math.abs(a.z - b.z) < p.z + q.z - 0.02) list.push({ id: a.id, text: `Masa ${no(a.props.number)} ve ${no(b.props.number)} üst üste`, stops: false });
		}
	return list;
}

export default function Designer() {
	const { base } = useWorkspace();
	const draft = useApi<Draft>(`${base}/layout/draft`, { staleTime: Number.POSITIVE_INFINITY, gcTime: 0 });
	return <div className="designer-page"><Loaded query={draft} rows={8} height={70}>{(d) => <Editor key={`${base}`} draft={d} reload={() => draft.refetch()} />}</Loaded></div>;
}
function Editor({ draft, reload }: { draft: Draft; reload: () => Promise<{ data?: Draft }> }) {
	const { base, place } = useWorkspace();
	const toast = useToast();
	const client = useQueryClient();
	const [state, dispatch] = useReducer(history, { past: [], future: [], now: draft.objects, saved: draft.objects });
	const [revision, setRevision] = useState(draft.revision);
	const [meta, setMeta] = useState(draft);
	const [hallId, setHall] = useState(draft.halls[0]?.id);
	const [selected, select] = useState<string | null>(null);
	const [tool, setTool] = useState<Tool>("move");
	const [snap, setSnap] = useState(true);
	const [top, setTop] = useState(false);
	const [reset, setReset] = useState(0);
	const [live, setLive] = useState<SceneObject | null>(null);
	const [hallDialog, openHall] = useState<Hall | "new" | null>(null);
	const [preview, setPreview] = useState(false);
	const [conflict, setConflict] = useState(false);
	const [tab, setTab] = useState<"library" | "canvas" | "props">("canvas");
	const pointer = useRef<FloorPoint | null>(null);
	const halls = meta.halls;
	const hall = halls.find((h) => h.id === hallId) ?? halls[0];
	const dirty = state.now !== state.saved;
	const objects = useMemo(() => {
		if (!live) return state.now;
		return state.now.some((o) => o.id === live.id) ? state.now.map((o) => (o.id === live.id ? live : o)) : [...state.now, live];
	}, [state.now, live]);
	const here = useMemo(() => objects.filter((o) => o.hall_id === hall?.id), [objects, hall?.id]);
	const current = objects.find((o) => o.id === selected) ?? null;
	const issues = useMemo(() => problems(state.now, halls), [state.now, halls]);

	const commit = useCallback((next: SceneObject[]) => dispatch({ type: "set", objects: next }), []);
	const update = (o: SceneObject) => commit(state.now.map((x) => (x.id === o.id ? o : x)));
	const nextNumber = () => {
		const used = state.now.filter((o) => o.kind === "table").map((o) => Number.parseInt(o.props.number, 10) || 0);
		return String(Math.max(0, ...used) + 1);
	};
	const freeSpot = (w: number, d: number) => {
		if (!hall) return [0, 0];
		for (let z = 0; z < hall.depth / 2; z += 0.75)
			for (const sz of z ? [z, -z] : [0])
				for (let x = 0; x < hall.width / 2; x += 0.75)
					for (const sx of x ? [x, -x] : [0]) {
						if (Math.abs(sx) + w / 2 + 0.4 > hall.width / 2 || Math.abs(sz) + d / 2 + 0.4 > hall.depth / 2) continue;
						if (here.every((o) => o.kind === "zone" || o.kind === "light" || o.props.variant === "rug" || Math.abs(o.x - sx) > extent(o).x + w / 2 + 0.7 || Math.abs(o.z - sz) > extent(o).z + d / 2 + 0.7)) return [sx, sz];
					}
		return [0, 0];
	};
	const add = (entry: Entry, at?: { x: number; z: number }) => {
		if (!hall) return;
		const [x, z] = at ? [at.x, at.z] : freeSpot(entry.size[0], entry.size[1]);
		const o = create(entry, hall, x, z, nextNumber());
		commit([...state.now, o]);
		select(o.id);
		setTab("canvas");
	};
	const dragIn = (entry: Entry, e: React.PointerEvent) => {
		if (e.pointerType === "touch" || e.button !== 0 || !hall) return;
		const start = [e.clientX, e.clientY];
		const ghost = create(entry, hall, 0, 0, nextNumber());
		let moved = false;
		let at: { x: number; z: number } | null = null;
		const step = (v: number) => (snap ? Math.round(v * 4) / 4 : Math.round(v * 100) / 100);
		const move = (m: PointerEvent) => {
			moved ||= Math.hypot(m.clientX - start[0], m.clientY - start[1]) > 6;
			if (!moved) return;
			const p = pointer.current?.(m.clientX, m.clientY);
			at = p?.inside && Math.abs(p.x) < hall.width / 2 && Math.abs(p.z) < hall.depth / 2 ? { x: step(p.x), z: step(p.z) } : null;
			setLive(at && { ...ghost, ...at });
		};
		const up = () => {
			removeEventListener("pointermove", move);
			removeEventListener("pointerup", up);
			setLive(null);
			if (at) {
				commit([...state.now, { ...ghost, ...at }]);
				select(ghost.id);
			}
			if (moved) suppress.current = true;
			setTimeout(() => { suppress.current = false; }, 50);
		};
		addEventListener("pointermove", move);
		addEventListener("pointerup", up);
	};
	const suppress = useRef(false);
	const remove = (o: SceneObject) => {
		if (o.table_id && o.table_id in meta.locked) return toast(`Masa ${no(o.props.number)} silinemez: aktif veya gelecek rezervasyonu ya da açık adisyonu var.`, true);
		commit(state.now.filter((x) => x.id !== o.id).map((x) => (o.table_id && x.props.merged_into === o.table_id ? { ...x, props: { ...x.props, merged_into: null } } : x)));
		select(null);
	};
	const duplicate = (o: SceneObject) => {
		const copy: SceneObject = { ...o, id: crypto.randomUUID(), x: o.x + Math.min(1.5, o.width + 0.5), props: { ...o.props } };
		if (hall && copy.x + copy.width / 2 > hall.width / 2) copy.x = o.x - Math.min(1.5, o.width + 0.5);
		if (o.kind === "table") Object.assign(copy, { table_id: crypto.randomUUID(), props: { ...o.props, number: nextNumber(), merged_into: null } });
		if (o.kind === "zone") copy.props.zone_id = crypto.randomUUID();
		commit([...state.now, copy]);
		select(copy.id);
	};
	const adopt = (d: Draft) => {
		setRevision(d.revision);
		setMeta(d);
		client.setQueryData(["branches", place.branch_id, "layout", "draft"], d);
	};
	const failed = (e: Error) => e instanceof ApiError && e.status === 409 && e.message.startsWith("Taslak") && setConflict(true);
	const sent = useRef(state.now);
	const save = useAction(() => {
		sent.current = state.now;
		return api<Draft>(`${base}/layout/draft`, { method: "PUT", body: { revision, objects: payload(state.now) } });
	}, { refresh: [], done: "Taslak kaydedildi", after: (d) => { adopt(d); dispatch({ type: "saved", objects: sent.current }); } });
	const publish = useAction(async () => {
		let at = revision;
		if (dirty) {
			sent.current = state.now;
			const d = await api<Draft>(`${base}/layout/draft`, { method: "PUT", body: { revision, objects: payload(state.now) } });
			adopt(d);
			dispatch({ type: "saved", objects: sent.current });
			at = d.revision;
		}
		return api<Draft>(`${base}/layout/publish`, { body: { revision: at } });
	}, { refresh: [], done: "Plan yayınlandı. Panel ve rezervasyon sayfası güncellendi.", after: (d) => { adopt(d); for (const k of ["layout", "tables", "live"]) client.invalidateQueries({ queryKey: ["branches", place.branch_id, k], exact: true }); } });
	const reloadAll = async () => {
		const { data } = await reload();
		if (!data) return;
		adopt(data);
		dispatch({ type: "load", objects: data.objects });
		setConflict(false);
		select(null);
	};
	const hallsChanged = async (removed?: string, created?: string) => {
		openHall(null);
		const d = await api<Draft>(`${base}/layout/draft`);
		adopt(d);
		if (removed) dispatch({ type: "dropHall", id: removed });
		const fresh = d.halls.find((h) => h.id === created);
		if (!fresh) return;
		setHall(fresh.id);
		select(null);
		if (fresh.kind !== "terrace") commit([...state.now, ...walls(fresh)]);
	};

	const blocker = useBlocker(dirty);
	useEffect(() => {
		if (!dirty) return;
		const warn = (e: BeforeUnloadEvent) => e.preventDefault();
		addEventListener("beforeunload", warn);
		return () => removeEventListener("beforeunload", warn);
	}, [dirty]);
	useEffect(() => {
		const key = (e: KeyboardEvent) => {
			const el = e.target as HTMLElement;
			if (el.closest("input,select,textarea,dialog") || preview) return;
			const mod = e.ctrlKey || e.metaKey;
			const k = e.key.toLowerCase();
			const run = (f: () => void) => { e.preventDefault(); f(); };
			if (mod && k === "s") return run(() => dirty && save.mutate());
			if (mod && k === "z") return run(() => dispatch({ type: e.shiftKey ? "redo" : "undo" }));
			if (mod && k === "y") return run(() => dispatch({ type: "redo" }));
			if (!current) return;
			if (mod && k === "d") return run(() => duplicate(current));
			if (mod) return;
			if (k === "delete" || k === "backspace") return run(() => remove(current));
			if (k === "escape") return select(null);
			if (k === "r" && current.kind !== "zone") return run(() => update({ ...current, rotation: (current.rotation + (e.shiftKey ? 345 : 15)) % 360 }));
			const step = snap ? 0.25 : 0.05;
			const d = { arrowleft: [-step, 0], arrowright: [step, 0], arrowup: [0, -step], arrowdown: [0, step] }[k];
			if (d) run(() => update({ ...current, x: Math.round((current.x + d[0]) * 100) / 100, z: Math.round((current.z + d[1]) * 100) / 100 }));
		};
		addEventListener("keydown", key);
		return () => removeEventListener("keydown", key);
	});
	const busy = save.isPending || publish.isPending;
	const TOOLS = [["select", "Seç", MousePointer2], ["move", "Taşı", Move], ["rotate", "Döndür", RotateCw], ["scale", "Ölçekle", Scaling]] as const;
	const groups = [...new Set(LIBRARY.map((e) => e.group))];
	return (
		<div className="designer" data-tab={tab}>
			<h1 className="sr">Tasarım stüdyosu</h1>
			<div className="tools" role="toolbar" aria-label="Tasarım araçları">
				<div>{TOOLS.map(([id, label, I]) => <button type="button" key={id} aria-pressed={tool === id} onClick={() => setTool(id)}><I size={18} /><span>{label}</span></button>)}</div>
				<div>
					<button type="button" aria-pressed={snap} onClick={() => setSnap(!snap)}><Grid3X3 size={18} /><span>Izgara</span></button>
					<button type="button" disabled={!current} onClick={() => current && duplicate(current)}><Copy size={18} /><span>Kopyala</span></button>
					<button type="button" disabled={!current} onClick={() => current && remove(current)}><Trash2 size={18} /><span>Sil</span></button>
				</div>
				<div>
					<button type="button" disabled={!state.past.length} onClick={() => dispatch({ type: "undo" })}><Undo2 size={18} /><span>Geri al</span></button>
					<button type="button" disabled={!state.future.length} onClick={() => dispatch({ type: "redo" })}><Redo2 size={18} /><span>Yinele</span></button>
				</div>
				<div>
					<button type="button" aria-pressed={top} onClick={() => setTop(true)}><Square size={18} /><span>2D</span></button>
					<button type="button" aria-pressed={!top} onClick={() => setTop(false)}><Box size={18} /><span>3D</span></button>
				</div>
				<div className="final">
					<Button disabled={!hall} onClick={() => setPreview(true)}><Eye size={17} />Önizle</Button>
					<Button disabled={!dirty || busy} busy={save.isPending} onClick={() => save.mutate()}><Save size={17} />Kaydet</Button>
					<Button tone="primary" disabled={busy || !hall || issues.some((i) => i.stops) || (!dirty && !meta.changed)} busy={publish.isPending} onClick={() => publish.mutate(undefined, { onError: failed })}><Send size={17} />Yayınla</Button>
				</div>
			</div>
			{conflict && <p className="stale">Bu plan başka bir oturumda değişti. <button type="button" onClick={reloadAll}>Son sürümü yükle</button> Buradaki kaydedilmemiş değişiklikler kaybolur.</p>}
			<div className="mobile-tabs segment">{([["library", "Objeler"], ["canvas", "Plan"], ["props", "Özellikler"]] as const).map(([id, l]) => <button type="button" key={id} aria-pressed={tab === id} onClick={() => setTab(id)}>{l}</button>)}</div>
			<aside className="library" aria-label="Obje kütüphanesi">
				{groups.map((g) => (
					<section key={g}>
						<h2>{g}</h2>
						<div>{LIBRARY.filter((e) => e.group === g).map((e) => (
							<button type="button" key={e.id} disabled={!hall} title="Sürükleyip bırakın veya tıklayarak ekleyin" onPointerDown={(x) => dragIn(e, x)} onClick={() => !suppress.current && add(e)}>
								<Thumb entry={e} />{e.label}
							</button>
						))}</div>
					</section>
				))}
			</aside>
			<section className="work">
				<div className="halls" role="tablist" aria-label="Salonlar">
					{halls.map((h) => <button type="button" role="tab" key={h.id} aria-selected={h.id === hall?.id} onClick={() => { setHall(h.id); select(null); }}>{h.name}</button>)}
					<button type="button" onClick={() => openHall("new")}><Plus size={16} />Salon ekle</button>
					<span className="muted">{dirty ? "Kaydedilmemiş değişiklik var" : meta.changed ? "Taslak kayıtlı, henüz yayında değil" : meta.published_at ? `Yayında, ${shortDay(meta.published_at, place.timezone)} ${clock(meta.published_at, place.timezone)}` : ""}</span>
				</div>
				<div className="venue">
					{!hall ? (
						<Empty title="İlk salonunuzu ekleyin" text="Salonun ölçülerini girin, sonra masaları ve mobilyaları soldaki listeden sürükleyin."><Button tone="primary" onClick={() => openHall("new")}><Plus size={17} />Salon ekle</Button></Empty>
					) : webgl() ? (
						<Guard fallback={() => <Plan2D hall={hall} objects={here} selected={selected} onSelect={(o) => select(o.id)} />}>
							<Suspense fallback={<BlockLoader text="Stüdyo hazırlanıyor" />}>
								<EditorStage hall={hall} objects={here} selected={selected} tool={tool} snap={snap} top={top} reset={reset} pointer={pointer} onSelect={select} onChange={(o, done) => {
									if (!done) return setLive(o);
									setLive(null);
									const old = state.now.find((x) => x.id === o.id);
									if (old && JSON.stringify(old) !== JSON.stringify(o)) update(o);
								}} />
							</Suspense>
							<div className="venue-tools"><button type="button" onClick={() => setReset(reset + 1)}><Maximize size={16} />Ortala</button></div>
						</Guard>
					) : <Plan2D hall={hall} objects={here} selected={selected} onSelect={(o) => select(o.id)} />}
				</div>
			</section>
			<aside className="props" aria-label="Özellikler">
				{current ? <Inspector key={current.id} object={current} all={state.now} halls={halls} locked={meta.locked} update={update} remove={() => remove(current)} close={() => select(null)} /> : hall && (
					<>
						<h2>{hall.name}</h2>
						<p className="muted">{HALL_KINDS[hall.kind]}, {hall.width} × {hall.depth} m{hall.floor_name && `, ${hall.floor_name}`}</p>
						<div className="row top"><Button onClick={() => openHall(hall)}>Salonu düzenle</Button>{!here.some((o) => o.kind === "wall" || o.kind === "window") && <Button onClick={() => commit([...state.now, ...walls(hall)])}>Duvarları ekle</Button>}</div>
						{issues.length > 0 && <ul className="issues">{issues.map((i) => <li key={i.id + i.text}><button type="button" onClick={() => { const o = state.now.find((x) => x.id === i.id); if (o) setHall(o.hall_id); select(i.id); }}><TriangleAlert size={16} />{i.text}</button></li>)}</ul>}
						<h3>Salondaki objeler</h3>
						{here.length ? <ul className="objects">{[...here].sort((a, b) => (a.kind === "table" ? 0 : 1) - (b.kind === "table" ? 0 : 1)).map((o) => <li key={o.id}><button type="button" onClick={() => select(o.id)}>{nameOf(o)}<small>{o.kind === "table" ? `${o.props.capacity} kişi` : ""}</small></button></li>)}</ul> : <p className="muted">Salon boş. Soldaki listeden bir masa sürükleyin.</p>}
					</>
				)}
			</aside>
			{hallDialog && <HallDialog hall={hallDialog === "new" ? undefined : hallDialog} onClose={() => openHall(null)} onSaved={hallsChanged} />}
			{preview && hall && <Preview halls={halls} start={hall.id} objects={state.now} close={() => setPreview(false)} />}
			{blocker.state === "blocked" && (
				<Dialog title="Kaydedilmemiş değişiklikler var" onClose={() => blocker.reset()}>
					<p>Sayfadan çıkarsanız son kayıttan sonraki değişiklikler kaybolur.</p>
					<footer><Button onClick={() => blocker.reset()}>Düzenlemeye dön</Button><Button tone="danger" onClick={() => blocker.proceed()}>Kaydetmeden çık</Button></footer>
				</Dialog>
			)}
		</div>
	);
}
function nameOf(o: SceneObject) {
	if (o.kind === "table") return `Masa ${no(o.props.number)}`;
	if (o.kind === "zone") return `${o.props.name} (bölge)`;
	return LIBRARY.find((e) => e.kind === o.kind && (e.props?.variant ?? "") === (o.props.variant ?? ""))?.label ?? KIND_NAMES[o.kind];
}
/** Kütüphane simgesi: objenin üstten ölçekli görünümü */
function Thumb({ entry: e }: { entry: Entry }) {
	const o = create(e, { id: "x" } as Hall, 0, 0, "");
	const size = Math.max(e.size[0], e.size[1]) + (e.kind === "table" ? 1 : 0.3);
	if (["wall", "window", "door", "partition", "light", "decor", "counter"].includes(e.kind) && e.id !== "rug") {
		const [w, , h] = e.size;
		const s = Math.max(w, h) * 1.15;
		const fill = e.kind === "window" || e.props?.variant === "glass" ? "#8fa89c" : e.kind === "light" ? "#d6a66d" : e.kind === "wall" ? WALLS[String(e.props?.color)][1] : "#8a5d3d";
		return <svg viewBox={`${-s / 2} ${-s / 2} ${s} ${s}`} aria-hidden="true"><rect x={-w / 2} y={-h / 2} width={w} height={h} rx={e.kind === "light" ? w / 2.2 : 0.04} fill={fill} />{(e.kind === "window" || e.kind === "door" || e.kind === "partition") && [-0.25, 0, 0.25].map((k) => <path key={k} d={`M${k * w} ${-h / 2}V${h / 2}`} stroke="#26302a" strokeWidth={s * 0.02} />)}</svg>;
	}
	return <Plan2D hall={{ id: "x", name: e.label, kind: "indoor", surface: "", width: Math.max(0.01, size - 1), depth: Math.max(0.01, size - 1) }} objects={[{ ...o, props: { ...o.props, number: "", name: "" } }]} />;
}
function Num({ label, value, onChange, ...rest }: { label: string; value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number; disabled?: boolean }) {
	const [text, set] = useState(String(value));
	const [seen, see] = useState(value);
	if (seen !== value) { see(value); set(String(value)); }
	return <Field label={label} type="number" step={0.05} {...rest} value={text} onChange={(e) => {
		set(e.target.value);
		const v = Number(e.target.value);
		if (e.target.value !== "" && Number.isFinite(v) && v >= (rest.min ?? -60) && v <= (rest.max ?? 60)) { see(v); onChange(v); }
	}} onBlur={() => set(String(value))} />;
}
function Inspector({ object: o, all, halls, locked, update, remove, close }: { object: SceneObject; all: SceneObject[]; halls: Hall[]; locked: Record<string, number>; update: (o: SceneObject) => void; remove: () => void; close: () => void }) {
	const p = o.props;
	const set = (patch: Partial<SceneObject>) => update({ ...o, ...patch });
	const prop = (patch: Record<string, unknown>) => update({ ...o, props: { ...p, ...patch } });
	const table = o.kind === "table";
	const lock = !!o.table_id && o.table_id in locked;
	const zones = all.filter((x) => x.kind === "zone" && x.hall_id === o.hall_id);
	const zone = zones.find((z) => Math.abs(o.x - z.x) <= z.width / 2 && Math.abs(o.z - z.z) <= z.depth / 2);
	const colors = o.kind === "wall" ? WALLS : o.kind === "zone" ? ZONES : FABRICS;
	const hasColor = ["wall", "zone", "sofa", "banquette", "bar"].includes(o.kind) || (table && p.chair === "barrel") || (o.kind === "chair" && p.variant === "barrel") || p.variant === "rug";
	const partners = all.filter((x) => x.kind === "table" && x.id !== o.id && !x.props.merged_into && x.props.active);
	const children = all.filter((x) => x.kind === "table" && x.props.merged_into && x.props.merged_into === o.table_id);
	return (
		<div className="form">
			<div className="row"><h2 className="grow">{nameOf(o)}</h2><button type="button" className="icon" aria-label="Seçimi bırak" onClick={close}><X size={18} /></button></div>
			{lock && <p className="lock">{locked[o.table_id as string] ? `${locked[o.table_id as string]} aktif veya gelecek rezervasyonu var.` : "Açık adisyonu var."} Masa taşınabilir ama silinemez veya kapatılamaz.</p>}
			{table && (
				<>
					<div className="cols">
						<Field label="Masa numarası" value={p.number} maxLength={12} onChange={(e) => prop({ number: e.target.value.replace(/[^\p{L}\p{N}_-]/gu, "") })} />
						<Num label="Kapasite" value={p.capacity} min={1} max={30} step={1} onChange={(v) => prop({ capacity: Math.round(v) })} />
					</div>
					<Select label="Masa biçimi" value={p.shape} onChange={(e) => {
						const shape = e.target.value;
						update({ ...o, depth: shape === "rect" ? Math.min(o.depth, 1.05) : o.width, width: shape === "rect" ? Math.max(o.width, 1.6) : Math.min(o.width, 1.6), ...(shape !== "rect" ? { depth: Math.min(o.width, 1.6) } : {}), props: { ...p, shape } });
					}}><option value="round">Yuvarlak</option><option value="square">Kare</option><option value="rect">Dikdörtgen</option></Select>
					<Select label="Sandalye düzeni" value={p.seating} onChange={(e) => prop({ seating: e.target.value })}><option value="around">Çevresinde</option><option value="sides">Karşılıklı iki kenar</option><option value="one_side">Tek kenar</option><option value="none">Sandalyesiz</option></Select>
					<Select label="Sandalye modeli" value={p.chair} onChange={(e) => prop({ chair: e.target.value })}><option value="barrel">Kollu sandalye</option><option value="classic">Klasik</option><option value="lounge">Dinlenme koltuğu</option></Select>
				</>
			)}
			{o.kind === "zone" && <Field label="Bölge adı" value={p.name} maxLength={80} onChange={(e) => prop({ name: e.target.value })} />}
			{hasColor && <fieldset className="swatches"><legend>Renk</legend>{Object.entries(colors).map(([id, [label, hex]]) => <button type="button" key={id} title={label} aria-label={label} aria-pressed={p.color === id} style={{ background: hex }} onClick={() => prop({ color: id })} />)}</fieldset>}
			<div className="cols three">
				<Num label="En (m)" value={o.width} min={0.05} onChange={(width) => set(table && p.shape !== "rect" ? { width, depth: width } : { width })} />
				{!(table && p.shape !== "rect") && <Num label="Derinlik (m)" value={o.depth} min={0.05} onChange={(depth) => set({ depth })} />}
				{!table && o.kind !== "zone" && p.variant !== "rug" && <Num label="Yükseklik (m)" value={o.height} min={0.05} max={8} onChange={(height) => set({ height })} />}
			</div>
			<div className="cols three">
				<Num label="Yatay (m)" value={o.x} onChange={(x) => set({ x })} />
				<Num label="Dikey (m)" value={o.z} onChange={(z) => set({ z })} />
				{o.kind !== "zone" && <Num label="Açı (°)" value={o.rotation} min={0} max={360} step={5} onChange={(rotation) => set({ rotation })} />}
				{(o.kind === "light" || p.variant === "frame") && <Num label="Yerden (m)" value={o.y} min={0} max={6} onChange={(y) => set({ y })} />}
			</div>
			{table && zones.length > 0 && <Select label="Bölge" value={zone?.id ?? ""} onChange={(e) => { const z = zones.find((x) => x.id === e.target.value); if (z) set({ x: z.x, z: z.z }); }}><option value="" disabled>Bölge dışında</option>{zones.map((z) => <option key={z.id} value={z.id}>{z.props.name}</option>)}</Select>}
			{halls.length > 1 && <Select label="Salon" value={o.hall_id} onChange={(e) => { set({ hall_id: e.target.value, x: 0, z: 0 }); close(); }}>{halls.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}</Select>}
			{table && (
				<>
					{children.length > 0 ? <p className="lock">Masa {children.map((c) => no(c.props.number)).join(", ")} bu masayla birleşik. Toplam {p.capacity + children.reduce((s, c) => s + c.props.capacity, 0)} kişilik.</p> : (
						<Select label="Başka masayla birleştir" value={p.merged_into ?? ""} disabled={lock} onChange={(e) => prop({ merged_into: e.target.value || null })}><option value="">Ayrı masa</option>{partners.map((t) => <option key={t.id} value={t.table_id as string}>Masa {no(t.props.number)} ile birleşik</option>)}</Select>
					)}
					<Toggle label="Erişilebilir masa" checked={p.accessible} onChange={(accessible) => prop({ accessible })} />
					<Toggle label="Kullanıma açık" checked={p.active} disabled={lock || children.length > 0} onChange={(active) => prop({ active })} />
				</>
			)}
			<Button tone="danger" onClick={remove}><Trash2 size={16} />{KIND_NAMES[o.kind]} objesini sil</Button>
		</div>
	);
}
function Preview({ halls, start, objects, close }: { halls: Hall[]; start: string; objects: SceneObject[]; close: () => void }) {
	const [id, set] = useState(start);
	const [table, pick] = useState<string | null>(null);
	const hall = halls.find((h) => h.id === id) as Hall;
	const open = useMemo(() => new Set(objects.filter((o) => o.kind === "table" && o.props.active && !o.props.merged_into).map((o) => o.table_id as string)), [objects]);
	useEffect(() => {
		const esc = (e: KeyboardEvent) => e.key === "Escape" && close();
		addEventListener("keydown", esc);
		return () => removeEventListener("keydown", esc);
	}, [close]);
	return (
		<div className="preview" role="dialog" aria-modal="true" aria-label="Önizleme">
			<div className="bar"><h2>Misafirin göreceği plan</h2>{halls.length > 1 && <div className="segment">{halls.map((h) => <button type="button" key={h.id} aria-pressed={h.id === id} onClick={() => { set(h.id); pick(null); }}>{h.name}</button>)}</div>}<Button onClick={close}>Düzenlemeye dön</Button></div>
			<Venue hall={hall} objects={objects} view="3d" selected={table} onSelect={pick} available={open} />
		</div>
	);
}
