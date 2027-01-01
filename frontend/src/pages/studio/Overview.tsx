import { Link } from "react-router";
import { ArrowRight, Check } from "lucide-react";
import { api, useApi } from "../../lib/api";
import { clock, money, no, ORDER, REQUEST, since } from "../../lib/format";
import { useWorkspace } from "../../lib/session";
import type { Layout, MenuCategory, Order, Reservation } from "../../lib/types";
import { Plan2D } from "../../scene/Plan2D";
import { Button, Empty, PageHead, Status, useAction } from "../../ui/kit";
import { Loaded } from "../../ui/loading";
import type { Draft } from "./Designer";
import { Kpis } from "./LiveFloor";
import { useLive } from "./Shell";

/** Yeni işletmenin ilk kurulum adımları; tamamlanma durumu kayıtlardan okunur. */
function SetupSteps() {
	const { base, place } = useWorkspace();
	const draft = useApi<Draft>(`${base}/layout/draft`);
	const menu = useApi<MenuCategory[]>(`/restaurants/${place.restaurant_id}/menu`);
	if (!draft.data || !menu.data) return null;
	const steps = [
		["Salonunuzu ekleyin", "Ölçülerini ve zeminini belirleyin.", draft.data.halls.length > 0, "/studio/tasarim"],
		["Masaları yerleştirin", "Kütüphaneden sürükleyip 3D planda konumlandırın.", draft.data.objects.some((o) => o.kind === "table"), "/studio/tasarim"],
		["Planı yayınlayın", "Yayınlanan plan panelde ve rezervasyon sayfanızda görünür.", !!draft.data.published_at, "/studio/tasarim"],
		["Menünüzü girin", "Kategoriler, ürünler ve fiyatlar.", menu.data.some((c) => c.items.length), "/studio/menu"],
	] as const;
	if (steps.every((s) => s[2])) return null;
	const next = steps.findIndex((s) => !s[2]);
	return (
		<section className="panel setup">
			<h2>{place.restaurant_name} için kurulum</h2>
			<ol>{steps.map(([title, text, ok, to], i) => (
				<li key={title} className={ok ? "ok" : ""}>
					<i>{ok ? <Check size={16} /> : i + 1}</i>
					<div><b>{title}</b><p>{text}</p></div>
					{i === next && <Link className="btn primary small" to={to}>Başla</Link>}
				</li>
			))}</ol>
		</section>
	);
}
export default function Overview() {
	const { base, place, user, can } = useWorkspace();
	const live = useLive();
	const today = live.data?.today;
	const bookings = useApi<Reservation[]>(today ? `${base}/reservations?day=${today}` : null, { refetchInterval: 15_000 });
	const orders = useApi<Order[]>(can("orders") ? `${base}/orders?open_only=true` : null, { refetchInterval: 8000 });
	const layout = useApi<Layout>(`${base}/layout`, { staleTime: 30_000 });
	const report = useApi<{ revenue: string; closed_tabs: number }>(can("reports") && today ? `${base}/reports?start=${today}&end=${today}` : null, { refetchInterval: 30_000 });
	const done = useAction((id: string) => api(`${base}/requests/${id}/done`, { method: "POST" }));
	const next = bookings.data?.filter((r) => r.status === "confirmed") ?? [];
	const hall = layout.data?.halls[0];
	const requests = live.data?.alerts.filter((a) => a.kind !== "online_booking") ?? [];
	return (
		<>
			<PageHead title={`Merhaba ${user.name.split(" ")[0]}`} text={live.data?.opening ? `Bugün ${clock(live.data.opening[0], place.timezone)} – ${clock(live.data.opening[1], place.timezone)} arası açıksınız.` : live.data ? "Bugün kapalısınız." : undefined} />
			{can("design") && can("menu") && <SetupSteps />}
			<Kpis live={live.data} />
			<div className="overview">
				<section className="panel">
					<div className="bar"><h2>Sıradaki misafirler</h2>{can("reservations") && <Link className="more" to="/studio/rezervasyonlar">Tümü <ArrowRight size={16} /></Link>}</div>
					{today ? <Loaded query={bookings}>{() => next.length ? <ul className="lines">{next.slice(0, 8).map((r) => (
						<li key={r.id}><b className="num">{clock(r.starts_at, place.timezone)}</b><span>{r.name}<small>{r.guests} kişi{r.note && `, ${r.note}`}</small></span><Link to={`/studio/canli?masa=${r.table_id}`}>Masa {no(r.table_number)}</Link></li>
					))}</ul> : <Empty title="Bugün bekleyen rezervasyon yok" />}</Loaded> : null}
				</section>
				<section className="panel">
					<div className="bar"><h2>{hall?.name ?? "Salon"}</h2><Link className="more" to="/studio/canli">3D planı aç <ArrowRight size={16} /></Link></div>
					{hall ? <Link to="/studio/canli" aria-label="Canlı restoranı aç" className="mini-plan"><Plan2D hall={hall} objects={layout.data?.objects.filter((o) => o.hall_id === hall.id) ?? []} states={live.data?.tables} /></Link> : <Empty title="Yayınlanmış plan yok" />}
				</section>
				<section className="panel">
					<h2>Masalardan gelen istekler</h2>
					{requests.length ? <ul className="lines">{requests.slice(0, 6).map((a) => <li key={a.id}><b>Masa {no(a.table_number)}</b><span>{REQUEST[a.kind]}<small>{since(a.at)}</small></span>{can("service") && <Button className="small" onClick={() => done.mutate(a.id)}>Tamamlandı</Button>}</li>)}</ul> : <p className="muted">Bekleyen istek yok.</p>}
				</section>
				{can("orders") && <section className="panel">
					<div className="bar"><h2>Mutfaktaki siparişler</h2><Link className="more" to="/studio/siparisler">Tümü <ArrowRight size={16} /></Link></div>
					{orders.data?.length ? <ul className="lines">{orders.data.slice(0, 6).map((o) => <li key={o.id}><b>Masa {no(o.table_number)}</b><span>{o.lines.map((l) => `${l.quantity} ${l.name}`).join(", ")}<small>{since(o.created_at)}</small></span><Status value={o.status} label={ORDER[o.status]} /></li>)}</ul> : <p className="muted">Açık sipariş yok.</p>}
				</section>}
				{report.data && <section className="panel takings">
					<h2>Bugünkü tahsilat</h2>
					<p className="figure num">{money(report.data.revenue, place.currency)}</p>
					<p className="muted">{report.data.closed_tabs} adisyon kapatıldı</p>
				</section>}
			</div>
		</>
	);
}
