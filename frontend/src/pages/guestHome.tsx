import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { ArrowRight, MapPin, Minus, Phone, Plus } from "lucide-react";
import { useApi } from "../lib/api";
import { addDays, clock, fromDay, longDay, no, shortDay } from "../lib/format";
import { fill, forgetBooking, mapLink, openState, savedBookings, useGuest, weekdayOf } from "../lib/guest";
import type { Layout, MenuCategory, Portal } from "../lib/types";
import { Venue } from "../scene/Venue";
import { Brand, Button, Empty } from "../ui/kit";
import { BlockLoader, Loaded } from "../ui/loading";
import { type Receipt, useSession } from "./guest";

/* --- Restoranın ana sayfası --- */
export function Home() {
	const { portal, t, locale } = useGuest();
	const session = useSession();
	const root = `/r/${portal.slug}`;
	const state = openState(portal, t);
	const branch = portal.branches.find((b) => b.bookable);
	const [next] = useState(() => savedBookings().filter((b) => b.slug === portal.slug && Date.parse(b.starts_at) > Date.now()).sort((a, b) => a.starts_at.localeCompare(b.starts_at))[0]);
	const booking = useApi<Receipt>(next ? `/public/reservations/${next.token}` : null, { retry: false });
	return (
		<main className="home">
			<section className={portal.cover_url ? "front" : "front plain"}>
				{portal.cover_url && <img src={portal.cover_url} alt="" fetchPriority="high" />}
				<div><h1>{portal.name}</h1><p>{portal.tagline}</p><p className={state.open ? "now open" : "now"}>{state.text}</p></div>
			</section>
			{session.data?.slug === portal.slug ? <Link className="slip single" to={`${root}/masa`}><b>{fill(t.tableNo, no(session.data.table_number))}</b><span>{t.backToTable}</span><ArrowRight /></Link>
				: branch ? <Slip branchId={branch.id} />
					: <div className="slip single"><b>{portal.rules.online_enabled ? t.noPlan : t.noOnline}</b>{portal.branches[0].phone && <a className="btn primary big" href={`tel:${portal.branches[0].phone}`}><Phone size={18} />{portal.branches[0].phone}</a>}</div>}
			{booking.data?.status === "confirmed" && next && <Link className="upcoming" to={`/rezervasyon/${next.token}`}><span>{t.upcoming}</span><b>{shortDay(booking.data.starts_at, portal.timezone, locale)} {clock(booking.data.starts_at, portal.timezone)}, {fill(t.tableNo, no(booking.data.table_number))}</b><ArrowRight size={19} /></Link>}
			{portal.description && <p className="story-text">{portal.description}</p>}
			{branch && <Room branchId={branch.id} />}
			<Plates />
			<Visit />
		</main>
	);
}

/** Gün, kişi ve saat seçimi; saatler sunucudaki gerçek uygunluktan gelir. */
function Slip({ branchId }: { branchId: string }) {
	const { portal, t, locale } = useGuest();
	const navigate = useNavigate();
	const [day, setDay] = useState(portal.today);
	const [guests, setGuests] = useState(2);
	const [wanted, want] = useState("19:00");
	const times = useApi<{ closed: boolean; times: { time: string; free: number }[] }>(`/public/r/${portal.slug}/${branchId}/times?day=${day}&guests=${guests}`, { placeholderData: (o) => o });
	const free = times.data?.times.filter((x) => x.free) ?? [];
	const time = (free.find((x) => x.time >= wanted) ?? free.at(-1))?.time ?? "";
	const days = Array.from({ length: Math.min(30, portal.rules.max_days_ahead + 1) }, (_, i) => addDays(portal.today, i));
	return (
		<form className="slip" onSubmit={(e) => { e.preventDefault(); navigate(`/r/${portal.slug}/rezervasyon?${new URLSearchParams({ sube: branchId, gun: day, kisi: String(guests), ...(time && { saat: time }) })}`); }}>
			<label><span>{t.date}</span><select value={day} onChange={(e) => setDay(e.target.value)}>{days.map((d, i) => <option key={d} value={d}>{i ? shortDay(fromDay(d), "UTC", locale) : t.today}</option>)}</select></label>
			<div className="party"><span id="kac-kisi">{t.guests}</span><fieldset aria-labelledby="kac-kisi"><button type="button" aria-label={t.minus} disabled={guests < 2} onClick={() => setGuests(guests - 1)}><Minus size={18} /></button><b className="num" aria-live="polite">{guests}</b><button type="button" aria-label={t.plus} disabled={guests >= portal.rules.max_guests} onClick={() => setGuests(guests + 1)}><Plus size={18} /></button></fieldset></div>
			<label><span>{t.time}</span><select value={time} disabled={!free.length} onChange={(e) => want(e.target.value)}>{free.length ? free.map((x) => <option key={x.time}>{x.time}</option>) : <option value="">{times.isPending ? "…" : times.data?.closed ? t.closedShort : t.noTimes}</option>}</select></label>
			<Button type="submit" tone="primary" className="big">{t.showTables}</Button>
		</form>
	);
}

/** Yayındaki salon. 3D sahne yalnızca yaklaşınca yüklenir. */
function Room({ branchId }: { branchId: string }) {
	const { portal, t } = useGuest();
	const box = useRef<HTMLElement>(null);
	const [near, come] = useState(false);
	const [id, setHall] = useState("");
	const layout = useApi<Layout>(near ? `/public/r/${portal.slug}/${branchId}/layout` : null, { staleTime: 60_000 });
	useEffect(() => {
		const watch = new IntersectionObserver(([e]) => { if (e.isIntersecting) { come(true); watch.disconnect(); } }, { rootMargin: "500px" });
		if (box.current) watch.observe(box.current);
		return () => watch.disconnect();
	}, []);
	const halls = layout.data?.halls ?? [];
	const hall = halls.find((h) => h.id === id) ?? halls[0];
	const tables = (layout.data?.objects ?? []).filter((o) => o.table_id && o.hall_id === hall?.id);
	if (layout.error || (layout.data && !hall)) return null;
	return (
		<section className="room" ref={box}>
			<div>
				<h2>{t.room}</h2>
				{hall && <p>{fill(t.roomText, tables.length).replace("{m}", String(tables.reduce((s, o) => s + o.props.capacity, 0)))}</p>}
				{halls.length > 1 && <div className="halls">{halls.map((h) => <button type="button" key={h.id} aria-pressed={h.id === hall?.id} onClick={() => setHall(h.id)}>{h.name}</button>)}</div>}
				<Link className="btn primary big" to={`/r/${portal.slug}/rezervasyon`}>{t.book}</Link>
			</div>
			{hall && layout.data ? <Venue hall={hall} objects={layout.data.objects} view="3d" /> : <div className="venue"><BlockLoader text={t.loading} /></div>}
		</section>
	);
}

/** Yemek adı üzerine gelindiğinde tabağı gösteren kart */
function Plates() {
	const { portal, t, price } = useGuest();
	const menu = useApi<MenuCategory[]>(`/public/r/${portal.slug}/menu`, { staleTime: 60_000 });
	const items = (menu.data ?? []).flatMap((c) => c.items).filter((i) => i.available).sort((a, b) => Number(!!b.image_url) - Number(!!a.image_url)).slice(0, 7);
	const [id, show] = useState("");
	const on = items.find((i) => i.id === id) ?? items[0];
	if (!on) return null;
	const to = (i: string) => `/r/${portal.slug}/menu?urun=${i}`;
	return (
		<section className="plates">
			{on.image_url && <Link className="plate" to={to(on.id)} tabIndex={-1} aria-hidden="true">{items.filter((i) => i.image_url).map((i) => <img key={i.id} src={i.image_url} alt="" loading="lazy" className={i.id === on.id ? "on" : ""} />)}</Link>}
			<div>
				<h2>{t.fromMenu}</h2>
				<ul>{items.map((i) => <li key={i.id}><Link to={to(i.id)} className={i.id === on.id ? "on" : ""} onMouseEnter={() => show(i.id)} onFocus={() => show(i.id)}>{i.image_url && <img src={i.image_url} alt="" loading="lazy" />}<b>{i.name}</b><span className="num">{price(i.price)}</span></Link></li>)}</ul>
				<Link className="btn" to={`/r/${portal.slug}/menu`}>{t.allMenu}</Link>
			</div>
		</section>
	);
}

function Visit() {
	const { portal, t, locale } = useGuest();
	const today = weekdayOf(portal.today);
	// 4 Ocak 2027 pazartesidir; yalnızca gün adı yazmak için kullanılır.
	const name = (i: number) => new Intl.DateTimeFormat(locale, { weekday: "long", timeZone: "UTC" }).format(fromDay(addDays("2027-01-04", i)));
	return (
		<section className="visit">
			<h2>{t.visit}</h2>
			<dl>{portal.hours.map((h, i) => <div key={name(i)} className={i === today ? "today" : ""}><dt>{name(i)}</dt><dd className="num">{h.closed ? t.closedShort : `${h.open} – ${h.close}`}</dd></div>)}</dl>
			<div className="places">{portal.branches.map((b) => (
				<address key={b.id}><b>{b.name}</b>{b.address && <p>{b.address}</p>}<div className="row">{b.address && <a className="btn" href={mapLink(portal.name, b.address)} target="_blank" rel="noreferrer"><MapPin size={17} />{t.directions}</a>}{b.phone && <a className="btn" href={`tel:${b.phone}`}><Phone size={17} />{t.call}</a>}</div></address>
			))}{portal.email && <a className="mail" href={`mailto:${portal.email}`}>{portal.email}</a>}</div>
		</section>
	);
}

/* --- Mavero'daki restoranlar --- */
const Top = () => <header><Brand /><nav><Link to="/restoranlar">Restoranlar</Link><Link to="/rezervasyonlarim">Rezervasyonlarım</Link><Link className="btn ghost-light" to="/giris">Giriş yap</Link></nav></header>;
export function Discover() {
	const list = useApi<(Pick<Portal, "name" | "slug" | "tagline" | "cover_url" | "is_sample"> & { address: string })[]>("/public/restaurants");
	const [find, search] = useState("");
	useEffect(() => { document.title = "Restoranlar | Mavero"; }, []);
	const word = find.trim().toLocaleLowerCase("tr");
	return (
		<main className="discover">
			<Top />
			<h1>Bir restoran seçin, masanızı görün</h1>
			<Loaded query={list} rows={2} height={260}>{(rows) => {
				const shown = rows.filter((r) => `${r.name} ${r.tagline} ${r.address}`.toLocaleLowerCase("tr").includes(word));
				return rows.length ? <>
					{rows.length > 3 && <input className="control" type="search" placeholder="Restoran veya semt ara" aria-label="Restoran ara" value={find} onChange={(e) => search(e.target.value)} />}
					{shown.length ? <ul>{shown.map((r) => (
						<li key={r.slug}>
							<Link to={`/r/${r.slug}`} tabIndex={-1} aria-hidden="true">{r.cover_url ? <img src={r.cover_url} alt="" /> : <span className="blank">{r.name[0]}</span>}</Link>
							<div><h2><Link to={`/r/${r.slug}`}>{r.name}</Link></h2><p>{r.tagline}</p><small>{[r.address, r.is_sample && "örnek restoran"].filter(Boolean).join(", ")}</small>
								<div className="row"><Link className="btn primary" to={`/r/${r.slug}/rezervasyon`}>Masa ayırt</Link><Link className="btn ghost-light" to={`/r/${r.slug}/menu`}>Menü</Link></div></div>
						</li>
					))}</ul> : <Empty title="Aramanıza uyan restoran yok" />}
				</> : <Empty title="Henüz listelenen restoran yok" text="Restoranlar masa planını yayınladığında burada görünür."><Link className="btn" to="/kayit">Restoranınızı ekleyin</Link></Empty>;
			}}</Loaded>
		</main>
	);
}

const LABELS: Record<string, string> = { confirmed: "Onaylı", seated: "Masadasınız", completed: "Tamamlandı", cancelled: "İptal edildi", no_show: "Gelinmedi" };
function Row({ token, forget }: { token: string; forget: () => void }) {
	const query = useApi<Receipt>(`/public/reservations/${token}`, { retry: false });
	const r = query.data;
	if (query.isPending) return <li className="wait" />;
	if (!r) return <li><div className="what"><h2>Rezervasyon açılamadı</h2><p>{query.error?.message}</p></div><div className="row"><Button onClick={() => query.refetch()}>Tekrar dene</Button><Button onClick={forget}>Listeden kaldır</Button></div></li>;
	const ahead = r.status === "confirmed" && Date.parse(r.ends_at) > Date.now();
	return (
		<li className={ahead ? "ahead" : ""}>
			<p className="hour"><b className="num">{clock(r.starts_at, r.timezone)}</b><span>{longDay(r.starts_at, r.timezone)}</span></p>
			<div className="what"><h2><Link to={`/rezervasyon/${token}`}>{r.restaurant}</Link></h2><p>Masa {no(r.table_number)}, {r.guests} kişi</p><small>{LABELS[r.status] ?? r.status}</small></div>
			<div className="row">{ahead ? <Link className="btn primary" to={`/rezervasyon/${token}`}>Ayrıntılar</Link> : <><Link className="btn ghost-light" to={`/r/${r.slug}/rezervasyon`}>Yeniden ayırt</Link><Button tone="quiet" onClick={forget}>Listeden kaldır</Button></>}</div>
		</li>
	);
}
export function Bookings() {
	const [rows, set] = useState(() => savedBookings().sort((a, b) => b.starts_at.localeCompare(a.starts_at)));
	useEffect(() => { document.title = "Rezervasyonlarım | Mavero"; }, []);
	return (
		<main className="discover bookings">
			<Top />
			<h1>Rezervasyonlarım</h1>
			{rows.length ? <><ul>{rows.map((r) => <Row key={r.token} token={r.token} forget={() => { forgetBooking(r.token); set(rows.filter((x) => x.token !== r.token)); }} />)}</ul><p className="note">Bu liste yalnızca bu cihazda tutulur. Listeden kaldırmak rezervasyonu iptal etmez.</p></>
				: <Empty title="Bu cihazda rezervasyon yok" text="Buradan yaptığınız rezervasyonlar bu sayfada görünür. Başka cihazda yaptıysanız size verilen bağlantıyı açın."><Link className="btn primary" to="/restoranlar">Restoranlara bak</Link></Empty>}
		</main>
	);
}
