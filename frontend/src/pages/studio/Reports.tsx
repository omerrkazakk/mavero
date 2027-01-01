import { useState } from "react";
import { useApi } from "../../lib/api";
import { addDays, dayKey, fromDay, METHOD, money, shortDay, STATUS } from "../../lib/format";
import { useWorkspace } from "../../lib/session";
import { Empty, PageHead } from "../../ui/kit";
import { Loaded } from "../../ui/loading";

type Report = {
	days: { date: string; reservations: number; guests: number; revenue: string }[];
	statuses: Record<string, number>;
	hours: { hour: number; count: number }[];
	revenue: string;
	methods: Record<string, string>;
	closed_tabs: number;
	average_tab: string | null;
	top_items: { name: string; quantity: number; total: string }[];
};
function Bars({ title, data, show }: { title: string; data: { label: string; value: number }[]; show: (v: number) => string }) {
	const max = Math.max(...data.map((d) => d.value));
	const every = Math.ceil(data.length / (window.innerWidth < 600 ? 4 : 8));
	return (
		<section className="panel bars">
			<h2>{title}</h2>
			{max > 0 ? <div className="plot"><span className="max num">{show(max)}</span>{data.map((d, i) => (
				<div key={d.label} role="img" tabIndex={0} aria-label={`${d.label}: ${show(d.value)}`}><i style={{ height: `${(d.value / max) * 100}%` }} /><em>{d.label}<b>{show(d.value)}</b></em>{i % every === 0 && <small>{d.label}</small>}</div>
			))}</div> : <Empty title="Bu aralıkta kayıt yok" />}
		</section>
	);
}
const Rows = ({ title, rows }: { title: string; rows: [string, string][] }) => <section className="panel"><h2>{title}</h2>{rows.length ? <dl className="facts">{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd className="num">{v}</dd></div>)}</dl> : <p className="muted">Bu aralıkta kayıt yok.</p>}</section>;
export default function Reports() {
	const { base, place } = useWorkspace();
	const today = dayKey(new Date(), place.timezone);
	const [range, set] = useState({ start: addDays(today, -13), end: today });
	const report = useApi<Report>(range.start <= range.end ? `${base}/reports?start=${range.start}&end=${range.end}` : null, { placeholderData: (o) => o });
	const cash = (v: number | string) => money(v, place.currency);
	const label = (d: string) => shortDay(fromDay(d), "UTC").replace(/ \S+$/, "");
	return (
		<>
			<PageHead title="Raporlar" text="Tüm rakamlar kayıtlı rezervasyon, sipariş ve ödemelerden hesaplanır.">
				{[[7, "7 gün"], [30, "30 gün"]].map(([n, l]) => <button type="button" className="btn" key={n} onClick={() => set({ start: addDays(today, 1 - Number(n)), end: today })}>{l}</button>)}
				<input className="control" type="date" aria-label="Başlangıç" value={range.start} max={range.end} onChange={(e) => e.target.value && set({ ...range, start: e.target.value })} />
				<input className="control" type="date" aria-label="Bitiş" value={range.end} min={range.start} onChange={(e) => e.target.value && set({ ...range, end: e.target.value })} />
			</PageHead>
			<Loaded query={report} rows={4} height={140}>{(r) => (
				<div className="reports">
					<dl className="totals">{[["Tahsilat", cash(r.revenue)], ["Ortalama adisyon", r.average_tab ? cash(r.average_tab) : "–"], ["Rezervasyon", String(r.days.reduce((s, d) => s + d.reservations, 0))], ["Ağırlanan misafir", String(r.days.reduce((s, d) => s + d.guests, 0))]].map(([k, v]) => <div key={k}><dt>{k}</dt><dd className="num">{v}</dd></div>)}</dl>
					<Bars title="Günlük tahsilat" data={r.days.map((d) => ({ label: label(d.date), value: Number(d.revenue) }))} show={cash} />
					<Bars title="Günlük rezervasyon" data={r.days.map((d) => ({ label: label(d.date), value: d.reservations }))} show={(v) => `${v}`} />
					<Rows title="En çok sipariş edilenler" rows={r.top_items.map((t) => [t.name, `${t.quantity} adet, ${cash(t.total)}`])} />
					<Rows title="Ödeme türleri" rows={Object.entries(r.methods).map(([k, v]) => [METHOD[k], cash(v)])} />
					<Rows title="Rezervasyon sonuçları" rows={Object.entries(r.statuses).map(([k, v]) => [STATUS[k], String(v)])} />
					<Rows title="Yoğun saatler" rows={r.hours.map((h) => [`${String(h.hour).padStart(2, "0")}:00`, `${h.count} rezervasyon`])} />
				</div>
			)}</Loaded>
		</>
	);
}
