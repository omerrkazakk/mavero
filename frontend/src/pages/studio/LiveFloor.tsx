import { useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { Armchair, CalendarDays, type Clock3, Expand, Hourglass, Shrink, UserRound, Users, ArrowRight, X } from "lucide-react";
import { api, useApi } from "../../lib/api";
import { clock, dayKey, minutes, no, since, STATUS } from "../../lib/format";
import { useWorkspace } from "../../lib/session";
import type { Layout, Live, Reservation, TableState } from "../../lib/types";
import { Venue } from "../../scene/Venue";
import { Button, Empty, Toggle, useAction } from "../../ui/kit";
import { BlockLoader, Loaded, LoadError, Skeleton } from "../../ui/loading";
import { BookingDialog } from "./BookingDialog";
import { useLive } from "./Shell";

export const STATE: Record<TableState["state"], string> = { free: "Müsait", reserved: "Rezervasyon yaklaşıyor", occupied: "Dolu", closed: "Kullanım dışı", merged: "Birleştirildi" };

export function Kpis({ live }: { live?: Live }) {
	const k = live?.kpis;
	return (
		<dl className="kpis">
			{([[CalendarDays, "Bugünkü rezervasyon", k?.reservations], [Users, "Doluluk", k && `%${k.occupancy}`], [Armchair, "Boş masa", k && `${k.free}`], [Hourglass, "Bekleyen grup", k?.waiting]] as const).map(([I, label, value]) => (
				<div key={label}><I size={21} strokeWidth={1.6} /><dt>{label}</dt><dd className="num">{value ?? "–"}</dd></div>
			))}
		</dl>
	);
}
export default function LiveFloor() {
	const { base, place, can } = useWorkspace();
	const live = useLive();
	const layout = useApi<Layout>(`${base}/layout`, { staleTime: 30_000 });
	const [query, setQuery] = useSearchParams();
	const [hallId, setHall] = useState("");
	const [view, setView] = useState<"3d" | "2d">("3d");
	const [full, expand] = useState(false);
	const [booking, book] = useState(false);
	const selected = query.get("masa");
	const select = (id: string | null) => setQuery(id ? { masa: id } : {}, { replace: true, preventScrollReset: true });
	const halls = layout.data?.halls ?? [];
	const object = layout.data?.objects.find((o) => selected && o.table_id === selected);
	const hall = halls.find((h) => h.id === (object?.hall_id ?? hallId)) ?? halls[0];
	const today = live.data?.today;
	const [day, setDay] = useState("");
	const shown = day || today;
	return (
		<div className="live">
			<Kpis live={live.data} />
			<div className={`floor ${full ? "full" : ""} ${object ? "with-panel" : ""}`}>
				<section>
					<div className="bar">
						<h1>Restoran planı</h1>
						<div className="segment" role="group" aria-label="Görünüm">
							<button type="button" aria-pressed={view === "3d"} onClick={() => setView("3d")}>3D</button>
							<button type="button" aria-pressed={view === "2d"} onClick={() => setView("2d")}>2D</button>
						</div>
						{halls.length > 1 && (
							<select className="control" aria-label="Salon" value={hall?.id} onChange={(e) => { setHall(e.target.value); select(null); }}>
								{halls.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
							</select>
						)}
						<button type="button" className="icon framed" aria-label={full ? "Küçült" : "Tam ekran"} onClick={() => expand(!full)}>{full ? <Shrink size={18} /> : <Expand size={18} />}</button>
					</div>
					<div className="plan">
						{hall ? (
							<Venue hall={hall} objects={layout.data?.objects ?? []} view={view} selected={selected} onSelect={select} states={live.data?.tables} />
						) : layout.isPending ? <BlockLoader text="Restoran planı yükleniyor" /> : layout.error ? <LoadError error={layout.error} retry={() => layout.refetch()} /> : (
							<Empty title="Henüz yayınlanmış bir plan yok" text="Salonunuzu tasarlayıp yayınladığınızda masalar burada canlı görünür.">
								{can("design") && <Link className="btn primary" to="/studio/tasarim">Tasarım stüdyosunu aç</Link>}
							</Empty>
						)}
					</div>
				</section>
				{object && <Inspector key={object.id} id={object.table_id as string} number={object.props.number} place={`${hall?.name ?? ""}`} accessible={object.props.accessible} state={live.data?.tables[object.table_id as string]} tz={place.timezone} onClose={() => select(null)} onBook={() => book(true)} />}
			</div>
			{can("reservations") && halls.length > 0 && shown && (
				<Timeline layout={layout.data as Layout} day={shown} isToday={shown === today} setDay={setDay} tz={place.timezone} base={base} selected={selected} select={select} />
			)}
			{booking && selected && <BookingDialog tableId={selected} day={shown} onClose={() => book(false)} />}
		</div>
	);
}
function Inspector({ id, number, place, accessible, state, tz, onClose, onBook }: { id: string; number: string; place: string; accessible: boolean; state?: TableState; tz: string; onClose: () => void; onBook: () => void }) {
	const { base, can } = useWorkspace();
	const navigate = useNavigate();
	const [guests, setGuests] = useState(2);
	const open = useAction(() => api<{ join_code: string }>(`${base}/tables/${id}/open`, { body: { guests } }), { done: (r) => `Masa ${no(number)} açıldı. Misafir kodu ${r.join_code}` });
	const seat = useAction(() => api<{ join_code: string }>(`${base}/reservations/${state?.next?.id}/seat`, { method: "POST" }), { done: (r) => `Misafir masaya alındı. Masa kodu ${r.join_code}` });
	if (!state) return <aside className="inspector"><Skeleton rows={6} /></aside>;
	const soon = state.next && Date.parse(state.next.starts_at) - Date.now() < 7_200_000;
	const rows: [typeof Clock3, string, string, string?][] = [
		[UserRound, "Şu anda", state.session ? state.session.name || "Rezervasyonsuz misafir" : "Boş", state.session ? `${state.session.guests} kişi, ${since(state.session.opened_at)} önce oturdu` : undefined],
		[ArrowRight, "Sonraki rezervasyon", state.next ? `${clock(state.next.starts_at, tz)} – ${clock(state.next.ends_at, tz)}` : "Planlanmadı", state.next ? `${state.next.name}, ${state.next.guests} kişi${dayKey(state.next.starts_at, tz) !== dayKey(new Date(), tz) ? `, ${new Date(state.next.starts_at).toLocaleDateString("tr-TR", { day: "numeric", month: "long", timeZone: tz })}` : ""}` : undefined],
		[Hourglass, "Bekleme listesi", state.waiting ? `${state.waiting} uygun grup` : "Uygun grup yok"],
	];
	return (
		<aside className="inspector enter">
			<button type="button" className="icon" aria-label="Ayrıntıyı kapat" onClick={onClose}><X size={19} /></button>
			<h2>Masa {no(number)}</h2>
			<p className="muted">{place}{state.capacity ? `, ${state.capacity} kişilik` : ""}{accessible ? ", erişilebilir" : ""}</p>
			<span className={`status s-${state.state}`}>{STATE[state.state]}</span>
			{can("reservations") && state.capacity && <Button tone="primary" onClick={onBook}><CalendarDays size={18} />Yeni rezervasyon oluştur</Button>}
			{!state.session && state.capacity && soon && <Button busy={seat.isPending} onClick={() => seat.mutate()}>{state.next?.name} geldi, masaya al</Button>}
			{!state.session && state.capacity && !soon && (can("service") || can("reservations")) && (
				<div className="walkin">
					<label>Kişi<input type="number" min={1} max={60} value={guests} onChange={(e) => setGuests(Math.max(1, Number(e.target.value)))} /></label>
					<Button className="grow" busy={open.isPending} onClick={() => open.mutate()}>Masayı şimdi aç</Button>
				</div>
			)}
			{state.session && (can("service") || can("cash")) && <Button onClick={() => navigate(`${can("service") ? "/servis" : "/kasa"}?masa=${id}`)}>Adisyonu aç</Button>}
			<dl>{rows.map(([I, k, v, more]) => <div key={k}><I size={18} strokeWidth={1.7} /><dt>{k}</dt><dd>{v}{more && <small>{more}</small>}</dd></div>)}</dl>
		</aside>
	);
}
function Timeline({ layout, day, isToday, setDay, tz, base, selected, select }: { layout: Layout; day: string; isToday: boolean; setDay: (d: string) => void; tz: string; base: string; selected: string | null; select: (id: string) => void }) {
	const query = useApi<Reservation[]>(`${base}/reservations?day=${day}`, { refetchInterval: 15_000, placeholderData: (old) => old });
	const [busy, onlyBusy] = useState(false);
	const rows = (query.data ?? []).filter((r) => !["cancelled", "no_show"].includes(r.status));
	const at = (v: string) => (dayKey(v, tz) < day ? 0 : dayKey(v, tz) > day ? 1440 : minutes(v, tz));
	const nowAt = minutes(new Date(), tz);
	const first = Math.floor(Math.min(17 * 60, ...rows.map((r) => at(r.starts_at)), isToday ? Math.max(0, nowAt - 30) : 1440) / 60) * 60;
	const last = Math.ceil(Math.max(23 * 60, ...rows.map((r) => at(r.ends_at))) / 60) * 60;
	const pct = (m: number) => `${((m - first) / (last - first)) * 100}%`;
	const tables = useMemo(() => layout.objects.filter((o) => o.kind === "table" && o.props.active && !o.props.merged_into).sort((a, b) => a.props.number.localeCompare(b.props.number, "tr", { numeric: true })), [layout]);
	const hours = Array.from({ length: (last - first) / 60 + 1 }, (_, i) => first / 60 + i);
	return (
		<section className="timeline">
			<div className="bar">
				<h2>Rezervasyon zaman çizelgesi</h2>
				<input className="control" type="date" aria-label="Gün" value={day} onChange={(e) => e.target.value && setDay(e.target.value)} />
				<span className="legend"><i className="confirmed" />Onaylı<i className="seated" />Masada<i className="completed" />Tamamlandı</span>
				<Toggle label="Sadece dolu masalar" checked={busy} onChange={onlyBusy} />
			</div>
			<Loaded query={query} rows={5} height={34}>
				{() => (
					<div className="grid-scroll" tabIndex={0} role="region" aria-label="Zaman çizelgesi">
						<div className="grid" style={{ "--n": hours.length - 1 } as React.CSSProperties}>
							<div className="head"><b>Masa</b><div>{hours.map((h) => <span key={h} style={{ left: pct(h * 60) }}>{String(h % 24).padStart(2, "0")}:00</span>)}{isToday && nowAt >= first && nowAt <= last && <em style={{ left: pct(nowAt) }}>{clock(new Date(), tz)}</em>}</div></div>
							{tables.filter((t) => !busy || rows.some((r) => r.table_id === t.table_id)).map((t) => (
								<div key={t.id} className={t.table_id === selected ? "on" : ""}>
									<button type="button" onClick={() => select(t.table_id as string)}>Masa {no(t.props.number)}</button>
									<div>
										{isToday && nowAt >= first && nowAt <= last && <i style={{ left: pct(nowAt) }} />}
										{rows.filter((r) => r.table_id === t.table_id).map((r) => (
											<button type="button" key={r.id} className={r.status} style={{ left: pct(at(r.starts_at)), width: `calc(${pct(at(r.ends_at))} - ${pct(at(r.starts_at))})` }} title={`${r.name}, ${r.guests} kişi, ${clock(r.starts_at, tz)} – ${clock(r.ends_at, tz)}, ${STATUS[r.status]}`} onClick={() => select(r.table_id)}>
												<b>{r.name}</b><span>{r.guests} kişi</span><small>{clock(r.starts_at, tz)} – {clock(r.ends_at, tz)}</small>
											</button>
										))}
									</div>
								</div>
							))}
						</div>
					</div>
				)}
			</Loaded>
		</section>
	);
}
