import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
	Armchair,
	BarChart3,
	Bell,
	CalendarDays,
	Check,
	ChevronDown,
	Expand,
	HandPlatter,
	Hourglass,
	Layers,
	Menu,
	Plus,
	Receipt,
	Search,
	Settings,
	Store,
	Users,
	X,
} from "lucide-react";
import { Brand, Venue, number } from "./Venue";
import type { Table } from "./main";
import "./approved.css";
type Booking = {
	id: number;
	table_id: number;
	customer: string;
	guests: number;
	status: string;
	start: string;
	end: string;
};
type Wait = { id: number; guests: number };
async function get<T>(path: string): Promise<T> {
	const r = await fetch("/api/" + path);
	if (!r.ok) throw Error();
	return r.json();
}
const dateKey = (d: Date) =>
	[d.getFullYear(), number(d.getMonth() + 1), number(d.getDate())].join("-");
const clock = (s: string | Date) =>
	new Date(s).toLocaleTimeString("tr-TR", {
		hour: "2-digit",
		minute: "2-digit",
	});
function serviceTime(value: string, now: Date, offsetMinutes = 0) {
	const time = new Date(Date.parse(value) + offsetMinutes * 60_000);
	return dateKey(time) === dateKey(now)
		? clock(time)
		: time.toLocaleString("tr-TR", { dateStyle: "short", timeStyle: "short" });
}
const nav = [
	[HandPlatter, "Canlı restoran"],
	[CalendarDays, "Rezervasyonlar"],
	[Armchair, "Masalar"],
	[Users, "Bekleme listesi"],
	[Layers, "Bölümler"],
	[Receipt, "Siparişler"],
	[BarChart3, "Raporlar"],
	[Settings, "Ayarlar"],
] as const;
export default function Control() {
	const tables = useQuery({
			queryKey: ["tables"],
			queryFn: () => get<Table[]>("tables"),
		}),
		res = useQuery({
			queryKey: ["reservations"],
			queryFn: () => get<Booking[]>("reservations"),
		}),
		wait = useQuery({
			queryKey: ["waiting"],
			queryFn: () => get<Wait[]>("waitlist"),
		});
	const [preview, setPreview] = useState<{ id: number; image: string } | null>(
		null,
	);
	const [now, tick] = useState(new Date()),
		[day, date] = useState(dateKey(new Date())),
		[id, select] = useState<number | null>(6),
		[area, zone] = useState(""),
		[query, search] = useState(""),
		[open, panel] = useState(""),
		[full, expand] = useState(false),
		[mobile, rail] = useState(false),
		[dark, theme] = useState(localStorage.getItem("mv-theme") === "dark"),
		[low, quality] = useState(false),
		[busyOnly, filter] = useState(false),
		[scheduleFilter, setScheduleFilter] = useState("confirmed");
	useEffect(() => {
		const t = setInterval(() => tick(new Date()), 30000);
		return () => clearInterval(t);
	}, []);
	useEffect(() => {
		const f = (e: KeyboardEvent) => {
			if (e.key === "Escape") {
				expand(false);
				panel("");
				rail(false);
			}
		};
		window.addEventListener("keydown", f);
		return () => window.removeEventListener("keydown", f);
	}, []);
	const all = tables.data || [],
		bookings = (res.data || []).filter((b) => b.status === "confirmed"),
		daily = bookings.filter((b) => dateKey(new Date(b.start)) === day),
		current = bookings.filter(
			(b) => new Date(b.start) <= now && new Date(b.end) > now,
		),
		busy = [...new Set(current.map((b) => b.table_id))],
		t = all.find((t) => t.id === id),
		next = bookings.find((b) => b.table_id === id && new Date(b.start) > now),
		seated = current.find((b) => b.table_id === id),
		areas = [...new Set(all.map((t) => t.area))],
		visible = all.filter((t) => !area || t.area === area),
		ok = tables.isSuccess && res.isSuccess && wait.isSuccess;
	function action(label: string) {
		rail(false);
		if (label === "Rezervasyonlar" || label === "Bekleme listesi") {
			location.href = "/operations?page=" + encodeURIComponent(label);
			return;
		}
		if (label === "Canlı restoran") {
			panel("");
			return;
		}
		panel(label);
	}
	const dayStart = new Date(day + "T00:00:00");
	const dayEnd = new Date(dayStart);
	dayEnd.setDate(dayStart.getDate() + 1);
	const schedule = (res.data ?? []).filter(
		(b) =>
			new Date(b.start) < dayEnd &&
			new Date(b.end) > dayStart &&
			(scheduleFilter === "all" || b.status === scheduleFilter),
	);
	const newBooking = "/operations?new=1&table=" + (id ?? "") + "&day=" + day;
	const results = all.filter(
		(t) =>
			("Masa " + number(t.id) + " " + t.area)
				.toLocaleLowerCase("tr")
				.includes(query.toLocaleLowerCase("tr")) ||
			bookings.some(
				(b) =>
					b.table_id === t.id &&
					b.customer
						.toLocaleLowerCase("tr")
						.includes(query.toLocaleLowerCase("tr")),
			),
	);
	const kpis = [
		[CalendarDays, "Rezervasyon", daily.length],
		[
			Users,
			"Doluluk",
			"%" + (all.length ? Math.round((busy.length / all.length) * 100) : 0),
		],
		[Armchair, "Boş masa", all.length - busy.length],
		[Hourglass, "Bekleyen", wait.data?.length ?? 0],
	] as const;
	return (
		<div className={"mv-control " + (dark ? "night" : "")}>
			<aside className={"mv-rail " + (mobile ? "show" : "")}>
				<Brand />
				{nav.map(([I, label]) => (
					<button
						type="button"
						key={label}
						className={(open || "Canlı restoran") === label ? "active" : ""}
						onClick={() => action(label)}
					>
						<I />
						{label}
					</button>
				))}
			</aside>
			<main>
				<header className="mv-tools">
					<button
						type="button"
						className="mv-mobile"
						aria-label="Gezinme"
						onClick={() => rail(!mobile)}
					>
						<Menu />
					</button>
					<button type="button" onClick={() => panel("Şube")}>
						<Store /> Vento Kitchen &amp; Bistro <ChevronDown size={14} />
					</button>
					<strong>
						<i />
						Canlı restoran
					</strong>
					<input
						type="date"
						aria-label="Rezervasyon tarihi"
						value={day}
						onChange={(e) => date(e.target.value)}
					/>
					<label htmlFor="workspace-search" aria-label="Global arama">
						<Search size={16} />
						<input
							id="workspace-search"
							aria-label="Global arama"
							placeholder="Rezervasyon, müşteri, masa ara…"
							value={query}
							onChange={(e) => search(e.target.value)}
						/>
					</label>
					<small>
						<i />
						{ok
							? "Yerel API çevrimiçi"
							: tables.isError || res.isError || wait.isError
								? "Bağlantı yok"
								: "Bağlanıyor"}
					</small>
					<button
						type="button"
						aria-label="Bildirimler"
						onClick={() => panel("Bildirimler")}
					>
						<Bell />
					</button>
					<a href={newBooking} className="mv-copper">
						<Plus />
						Rezervasyon
					</a>
				</header>
				{query && (
					<div className="mv-results">
						{results.length
							? results.map((t) => (
									<button
										type="button"
										key={t.id}
										onClick={() => {
											zone("");
											select(t.id);
											search("");
										}}
									>
										Masa {number(t.id)} · {t.area}
									</button>
								))
							: "Sonuç bulunamadı"}
					</div>
				)}
				<div className="mv-kpis">
					<small>Demo</small>
					{kpis.map(([I, label, val]) => (
						<div key={label}>
							<I />
							<span>{label}</span>
							<b>{ok ? val : "—"}</b>
						</div>
					))}
				</div>
				<div className={"mv-work " + (full ? "expanded" : "")}>
					<section>
						<div className="mv-planbar">
							<h1>Restoran planı</h1>
							<select
								aria-label="Bölüm filtresi"
								value={area}
								onChange={(e) => {
									zone(e.target.value);
									select(null);
								}}
							>
								<option value="">Tüm bölümler</option>
								{areas.map((a) => (
									<option key={a}>{a}</option>
								))}
							</select>
							<button
								type="button"
								onClick={() => expand(!full)}
								aria-label={full ? "Küçült" : "Tam ekran"}
							>
								<Expand size={17} />
							</button>
						</div>
						<Venue
							onPreview={setPreview}
							tables={visible}
							selected={id}
							onSelect={select}
							busy={busy}
							low={low}
						/>
					</section>
					{t && (
						<aside key={t.id} className="mv-inspector">
							<button
								type="button"
								className="mv-close"
								aria-label="Detayı kapat"
								onClick={() => select(null)}
							>
								<X size={17} />
							</button>
							<h2>Masa {number(t.id)}</h2>
							<p>
								{t.area} · {t.capacity} kişilik
							</p>
							<span className="mv-status">
								{res.isSuccess
									? seated
										? "● Dolu"
										: "● Müsait"
									: "Durum alınamadı"}
							</span>
							<img
								src={
									preview?.id === t.id
										? preview.image
										: "/images/table-window.webp"
								}
								alt={
									preview?.id === t.id
										? "Seçili masanın yakın perspektifi"
										: "Vento masa düzeni örneği"
								}
							/>
							<a className="mv-copper" href={newBooking}>
								<CalendarDays size={18} />
								Yeni rezervasyon oluştur
							</a>
							<dl>
								{[
									["Mevcut rezervasyon", seated?.customer || "Yok"],
									[
										"Sonraki rezervasyon",
										next
											? serviceTime(next.start, now) + " · " + next.customer
											: "Planlanmadı",
									],
									[
										"Masa uygunluğu",
										seated
											? serviceTime(seated.end, now, 15) + " sonrası"
											: next
												? serviceTime(next.start, now, -15) + " öncesi"
												: "Açık",
									],
									[
										"Bekleme listesi",
										(wait.data || []).filter((w) => w.guests <= t.capacity)
											.length + " uygun grup",
									],
								].map(([k, v]) => (
									<div key={k}>
										<dt>{k}</dt>
										<dd>{ok ? v : "—"}</dd>
									</div>
								))}
							</dl>
						</aside>
					)}
				</div>
				<section className="mv-time">
					<div>
						<h2>Rezervasyon zaman çizelgesi</h2>
						<select
							className="mv-schedule-filter"
							aria-label="Rezervasyon durumu"
							value={scheduleFilter}
							onChange={(e) => setScheduleFilter(e.target.value)}
						>
							<option value="confirmed">Onaylanan</option>
							<option value="cancelled">İptal edilen</option>
							<option value="all">Tüm durumlar</option>
						</select>
						<label>
							<input
								type="checkbox"
								checked={busyOnly}
								onChange={(e) => filter(e.target.checked)}
							/>
							Rezervasyonlu masalar
						</label>
					</div>
					<Timeline
						tables={visible}
						rows={schedule}
						day={day}
						now={now}
						only={busyOnly}
						select={select}
					/>
				</section>
			</main>
			{open && (
				<div className="mv-dialog" role="dialog" aria-modal="true">
					<section>
						<button type="button" aria-label="Kapat" onClick={() => panel("")}>
							<X />
						</button>
						<h2>{open}</h2>
						{open === "Masalar" || open === "Bölümler" ? (
							areas.map((a) => (
								<button
									type="button"
									key={a}
									onClick={() => {
										zone(a);
										select(null);
										panel("");
									}}
								>
									{a} · {all.filter((t) => t.area === a).length} masa
								</button>
							))
						) : open === "Ayarlar" ? (
							<>
								<button
									type="button"
									onClick={() => {
										theme(!dark);
										localStorage.setItem("mv-theme", dark ? "light" : "dark");
									}}
								>
									{dark ? "Açık" : "Koyu"} temaya geç
								</button>
								<button type="button" onClick={() => quality(!low)}>
									3D kalite · {low ? "Düşük" : "Yüksek"}
								</button>
							</>
						) : open === "Siparişler" ? (
							<>
								<p>Yerel sipariş deneyimi demo masa oturumunda çalışır.</p>
								<a href="/guest/table">Demo masayı aç →</a>
							</>
						) : open === "Raporlar" ? (
							kpis.map(([, label, val]) => (
								<p key={label}>
									{label} · {ok ? val : "—"}
								</p>
							))
						) : open === "Şube" ? (
							<p>
								<Check size={16} /> Vento Kitchen &amp; Bistro · Ana şube
							</p>
						) : (
							<p>Bildirim bulunmuyor.</p>
						)}
					</section>
				</div>
			)}
		</div>
	);
}
function Timeline({
	tables,
	rows,
	day,
	now,
	only,
	select,
}: {
	tables: Table[];
	rows: Booking[];
	day: string;
	now: Date;
	only: boolean;
	select: (n: number) => void;
}) {
	const minute = (d: Date) => d.getHours() * 60 + d.getMinutes(),
		today = day === dateKey(now),
		startMinute = (r: Booking) =>
			dateKey(new Date(r.start)) === day ? minute(new Date(r.start)) : 0,
		starts = rows.map(startMinute),
		ends = rows.map((r) =>
			dateKey(new Date(r.end)) === day ? minute(new Date(r.end)) : 1440,
		);
	const first =
			Math.floor(
				Math.min(17 * 60, ...starts, ...(today ? [minute(now)] : [])) / 60,
			) * 60,
		last = Math.min(
			1440,
			Math.ceil(
				Math.max(22 * 60, ...ends, ...(today ? [minute(now) + 1] : [])) / 60,
			) * 60,
		),
		pct = (m: number) => ((m - first) / (last - first)) * 100;
	return (
		<div className="mv-time-scroll">
			<div className="mv-time-grid">
				<div>
					<b>Masa</b>
					<div className="mv-hours">
						{Array.from(
							{ length: last / 60 - first / 60 + 1 },
							(_, i) => first / 60 + i,
						).map((hour) => (
							<span key={hour}>{number(hour)}:00</span>
						))}
					</div>
				</div>
				{tables
					.filter((t) => !only || rows.some((r) => r.table_id === t.id))
					.map((t) => (
						<div key={t.id}>
							<button type="button" onClick={() => select(t.id)}>
								Masa {number(t.id)}
							</button>
							<div className="mv-track">
								{today && <i style={{ left: pct(minute(now)) + "%" }} />}
								{rows
									.filter((r) => r.table_id === t.id)
									.map((r) => (
										<button
											type="button"
											key={r.id}
											data-status={r.status}
											onClick={() => select(t.id)}
											style={{
												left: pct(startMinute(r)) + "%",
												width:
													pct(
														dateKey(new Date(r.end)) === day
															? minute(new Date(r.end))
															: 1440,
													) -
													pct(startMinute(r)) +
													"%",
											}}
											title={clock(r.start) + "–" + clock(r.end)}
										>
											{r.customer} · {r.guests} kişi
										</button>
									))}
							</div>
						</div>
					))}
			</div>
		</div>
	);
}
