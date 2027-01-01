import { createElement, useEffect, useMemo, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate, useParams, useSearchParams } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Bell, Box, CalendarDays, Check, ChevronLeft, ChevronRight, ConciergeBell, Droplets, House, Image, MapPin, Minus, Phone, Plus, Receipt as Bill, ScanLine, ShoppingBag, Utensils } from "lucide-react";
import { api, ApiError, useApi } from "../lib/api";
import { addDays, clock, fromDay, longDay, no, shortDay } from "../lib/format";
import { brandStyle, calendarFile, fill, GuestContext, localeOf, mapLink, openState, pricer, saveBooking, useCart, useGuest, words } from "../lib/guest";
import type { Bill as BillData, Layout, MenuCategory, MenuItem, Portal } from "../lib/types";
import { Venue } from "../scene/Venue";
import { Area, Button, Confirm, Empty, Field, useAction, useToast } from "../ui/kit";
import { BlockLoader, LoadError, Loaded, SplashScreen } from "../ui/loading";
import "../styles/guest.css";
export { Bookings, Discover, Home } from "./guestHome";

type Session = BillData & { slug: string; table_number: string; requests: { id: string; kind: string }[] };
export const useSession = () => useApi<Session | null>("/guest/session", { retry: false, refetchInterval: (q) => (q.state.data ? 5000 : false) });

export function GuestShell() {
	const { slug = "" } = useParams();
	const portal = useApi<Portal>(`/public/r/${slug}`, { staleTime: 60_000 });
	if (portal.isPending) return <SplashScreen text="Restoran hazırlanıyor" />;
	if (portal.error) return <LoadError full error={portal.error} retry={() => portal.refetch()} />;
	return <Shell key={slug} portal={portal.data} />;
}
function Shell({ portal }: { portal: Portal }) {
	const basket = useCart(portal.slug);
	const t = words(portal.language);
	const session = useSession();
	const here = session.data?.slug === portal.slug;
	const count = Object.values(basket.cart).reduce((a, b) => a + b, 0);
	const root = `/r/${portal.slug}`;
	useEffect(() => { document.title = portal.name; document.documentElement.lang = portal.language; return () => { document.documentElement.lang = "tr"; }; }, [portal]);
	const links = [[root, t.home, House], [`${root}/rezervasyon`, t.book, CalendarDays], [`${root}/menu`, t.menu, Utensils], [`${root}/masa`, t.table, here ? ConciergeBell : ScanLine]] as const;
	return (
		<GuestContext.Provider value={{ portal, t, locale: localeOf(portal), price: pricer(portal), ...basket }}>
			<div className="guest" style={brandStyle(portal.brand)}>
				<header>
					<Link to={root} className="house">{portal.logo_url ? <img src={portal.logo_url} alt={portal.name} /> : portal.name}</Link>
					<nav>{links.map(([to, label, Icon]) => <NavLink key={to} to={to} end><span><Icon size={21} strokeWidth={1.6} />{to.endsWith("masa") && count > 0 && <i>{count}</i>}</span>{label}</NavLink>)}</nav>
				</header>
				<Outlet />
				<footer><span>{portal.name}</span><Link to="/">mavero. ile çalışır</Link></footer>
			</div>
		</GuestContext.Provider>
	);
}

export type Receipt = { restaurant: string; slug: string; branch: string; address: string; phone: string; timezone: string; table_number: string; guests: number; name: string; starts_at: string; ends_at: string; status: string; branch_id: string; table_id: string; can_cancel: boolean };
export function Reserve() {
	const { portal, t, locale } = useGuest();
	const toast = useToast();
	const navigate = useNavigate();
	const client = useQueryClient();
	const [branchId, setBranch] = useState(() => (portal.branches.find((b) => b.id === new URLSearchParams(location.search).get("sube")) ?? portal.branches.find((b) => b.bookable) ?? portal.branches[0]).id);
	const branch = portal.branches.find((b) => b.id === branchId) as Portal["branches"][number];
	const [query] = useSearchParams();
	const last = addDays(portal.today, portal.rules.max_days_ahead);
	const [day, setDay] = useState(() => { const d = query.get("gun") ?? ""; return /^\d{4}-\d\d-\d\d$/.test(d) && d >= portal.today && d <= last ? d : portal.today; });
	const [guests, setGuests] = useState(() => Math.min(portal.rules.max_guests, Math.max(1, Number.parseInt(query.get("kisi") ?? "2", 10) || 2)));
	const [time, setTime] = useState(query.get("saat") ?? "");
	const [table, pick] = useState<string | null>(null);
	const [hallId, setHall] = useState("");
	const [view, setView] = useState<"3d" | "2d">("3d");
	const [form, showForm] = useState(false);
	const planner = useRef<HTMLElement>(null);
	const root = `/public/r/${portal.slug}/${branchId}`;
	const layout = useApi<Layout>(`${root}/layout`, { enabled: branch.bookable, staleTime: 60_000 });
	const times = useApi<{ closed: boolean; times: { time: string; free: number }[] }>(branch.bookable ? `${root}/times?day=${day}&guests=${guests}` : null, { refetchInterval: 20_000 });
	const slot = times.data?.times.some((x) => x.time === time && x.free) ? time : "";
	const free = useQuery({ queryKey: ["public", "r", portal.slug, branchId, "availability", day, guests, slot], queryFn: () => api<{ table_id: string; reason: string }[]>(`${root}/availability`, { body: { date: day, time: slot, guests } }), enabled: !!slot, refetchInterval: 15_000 });
	const open = useMemo(() => new Set(slot ? free.data?.map((f) => f.table_id) : []), [free.data, slot]);
	const halls = layout.data?.halls ?? [];
	const best = layout.data?.objects.find((o) => o.table_id && o.table_id === free.data?.[0]?.table_id);
	const chosen = layout.data?.objects.find((o) => table && o.table_id === table && open.has(table));
	const hall = halls.find((h) => h.id === (hallId || chosen?.hall_id || best?.hall_id)) ?? halls[0];
	const zone = chosen && layout.data?.objects.find((o) => o.kind === "zone" && o.hall_id === chosen.hall_id && Math.abs(o.x - chosen.x) <= o.width / 2 && Math.abs(o.z - chosen.z) <= o.depth / 2);
	const book = useAction((body: object) => api<Receipt & { token: string }>(`${root}/reservations`, { body }), {
		refresh: ["public"],
		after: ({ token, ...r }) => { client.setQueryData(["public", "reservations", token], r); saveBooking({ token, slug: portal.slug, starts_at: r.starts_at }); navigate(`/rezervasyon/${token}`, { state: { fresh: true } }); },
	});
	const change = (f: () => void) => { f(); pick(null); showForm(false); };
	const days = Array.from({ length: Math.min(14, portal.rules.max_days_ahead + 1) }, (_, i) => addDays(portal.today, i));
	// Ana sayfadan saatle gelindiyse telefonda doğrudan plana inilir.
	const arrived = useRef(!!query.get("saat"));
	useEffect(() => {
		if (!arrived.current || !slot || !layout.data) return;
		arrived.current = false;
		if (innerWidth < 960) planner.current?.scrollIntoView({ block: "center" });
	}, [slot, layout.data]);
	const capacity = chosen && chosen.props.capacity + (layout.data?.objects ?? []).filter((o) => o.props.merged_into === chosen.table_id).reduce((s, o) => s + o.props.capacity, 0);
	return (
		<main className="reserve">
			<section className="choice">
				<div className="intro">
					<h1>{portal.branches.length && branch.bookable ? t.choose : portal.name}</h1>
										<ul>
						{branch.address && <li><MapPin size={17} />{branch.address}</li>}
						{branch.phone && <li><Phone size={17} /><a href={`tel:${branch.phone}`}>{branch.phone}</a></li>}
						<li><CalendarDays size={17} />{openState(portal, t).text}</li>
					</ul>
				</div>
				{portal.branches.length > 1 && <label className="branch">{t.branch}<select className="control" value={branchId} onChange={(e) => change(() => { setBranch(e.target.value); setHall(""); })}>{portal.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label>}
				{!branch.bookable ? <Empty title={portal.rules.online_enabled ? t.noPlan : t.noOnline}>{branch.phone && <a className="btn primary" href={`tel:${branch.phone}`}><Phone size={17} />{branch.phone}</a>}</Empty> : form && chosen ? (
					<form className="form details" onSubmit={(e) => { e.preventDefault(); book.mutate({ date: day, time: slot, guests, table_id: table, ...Object.fromEntries(new FormData(e.currentTarget)) }, { onError: (x) => { if (x instanceof ApiError && x.status === 409) { client.invalidateQueries({ queryKey: ["public"] }); showForm(false); pick(null); } } }); }}>
						<button type="button" className="back" onClick={() => showForm(false)}><ArrowLeft size={17} />{t.change}</button>
						<p className="summary"><b>{fill(t.tableNo, no(chosen.props.number))}</b>{longDay(fromDay(day), "UTC", locale)}, {slot}, {guests} {t.guests.toLocaleLowerCase(locale)}</p>
						<Field label={t.name} name="name" autoComplete="name" minLength={2} maxLength={100} required autoFocus />
						<Field label={t.phone} name="phone" type="tel" autoComplete="tel" minLength={7} maxLength={40} required />
						<Field label={t.email} name="email" type="email" autoComplete="email" maxLength={254} />
						<Area label={t.note} name="note" maxLength={500} rows={2} />
						<Button type="submit" tone="primary" className="big" busy={book.isPending}>{t.confirm}</Button>
					</form>
				) : (
					<div className="when">
						<fieldset><legend>{t.date}</legend><div className="days">{days.map((d) => <button type="button" key={d} aria-pressed={d === day} onClick={() => change(() => setDay(d))}>{shortDay(fromDay(d), "UTC", locale).split(" ").map((w, i) => <span key={i}>{w}</span>)}</button>)}</div>
						</fieldset>
						<div className="pair"><fieldset><legend>{t.guests}</legend><div className="stepper"><button type="button" aria-label={t.minus} disabled={guests < 2} onClick={() => change(() => setGuests(guests - 1))}><Minus size={18} /></button><b className="num" aria-live="polite">{guests}</b><button type="button" aria-label={t.plus} disabled={guests >= portal.rules.max_guests} onClick={() => change(() => setGuests(guests + 1))}><Plus size={18} /></button></div></fieldset>
							{portal.rules.max_days_ahead > 13 && <label><span>{t.anotherDay}</span><input className="control" type="date" min={portal.today} max={last} value={day} onChange={(e) => e.target.value && change(() => setDay(e.target.value))} /></label>}</div>
						<fieldset><legend>{t.time}</legend><Loaded query={times} rows={2} height={42}>{(r) => r.closed ? <p>{t.closed}</p> : r.times.some((x) => x.free) ? <div className="times">{r.times.map((x) => <button type="button" key={x.time} aria-pressed={x.time === slot} disabled={!x.free} title={`${x.free} ${t.free}`} onClick={() => { change(() => setTime(x.time)); if (innerWidth < 960) planner.current?.scrollIntoView({ behavior: "smooth", block: "center" }); }}>{x.time}</button>)}</div> : <p>{t.full}</p>}</Loaded></fieldset>
					</div>
				)}
			</section>
			{branch.bookable && <section className="planner" ref={planner}>
				{halls.length > 1 && <div className="pick-hall">{halls.map((h) => <button type="button" key={h.id} aria-pressed={h.id === hall?.id} onClick={() => setHall(h.id)}>{h.name}</button>)}</div>}
				<button type="button" className="flip" onClick={() => setView(view === "3d" ? "2d" : "3d")}>{view === "3d" ? t.flat : t.deep}</button>
				{hall && layout.data ? <Venue hall={hall} objects={layout.data.objects} view={view} selected={chosen ? table : null} available={open} onSelect={(id) => { if (form) return; if (id && !slot) return toast(t.pickTime); pick(id); if (id) setHall(hall.id); }} /> : layout.error ? <LoadError error={layout.error} retry={() => layout.refetch()} /> : layout.data ? <Empty title={t.noPlan} /> : <div className="venue"><BlockLoader text={t.loading} /></div>}
				{!form && <div className="take" aria-live="polite">
					{chosen ? <><div><b>{fill(t.tableNo, no(chosen.props.number))}</b><span>{[zone?.props.name ?? hall?.name, fill(t.seats, capacity), chosen.props.accessible && t.window].filter(Boolean).join(", ")}</span></div><Button tone="primary" className="big" onClick={() => { showForm(true); scrollTo({ top: 0, behavior: "smooth" }); }}>{fill(t.selectTable, no(chosen.props.number))}</Button></>
						: <><div><b>{slot ? `${open.size} ${t.free}` : t.pickTime}</b>{slot && <span>{t.pickTable}</span>}</div>{best && slot && <Button onClick={() => { pick(best.table_id); setHall(best.hall_id); }}>{fill(t.suggested, no(best.props.number))}</Button>}</>}
				</div>}
			</section>}
		</main>
	);
}

export function Receipt() {
	const { token } = useParams();
	const fresh = (useLocation().state as { fresh?: boolean } | null)?.fresh;
	const client = useQueryClient();
	const toast = useToast();
	const query = useApi<Receipt>(`/public/reservations/${token}`, { refetchInterval: 30_000 });
	const slug = query.data?.slug;
	const portal = useApi<Portal>(slug ? `/public/r/${slug}` : null, { staleTime: 60_000 });
	const [sure, ask] = useState(false);
	const cancel = useAction(() => api<Receipt>(`/public/reservations/${token}/cancel`, { method: "POST" }), { refresh: [], after: (r) => { client.setQueryData(["public", "reservations", token], r); ask(false); } });
	if (query.error) return <LoadError full error={query.error} retry={() => query.refetch()} />;
	if (query.isPending || portal.isPending) return <SplashScreen text="Rezervasyonunuz açılıyor" />;
	if (!portal.data) return <LoadError full error={portal.error as Error} retry={() => portal.refetch()} />;
	const r = query.data;
	const t = words(portal.data.language);
	const locale = localeOf(portal.data);
	const off = r.status === "cancelled";
	const name = fill(t.tableNo, no(r.table_number));
	return (
		<div className="guest receipt ticketed" style={brandStyle(portal.data.brand)}>
			<header><Link to={`/r/${r.slug}`} className="house">{r.restaurant}</Link><Link className="btn quiet" to="/rezervasyonlarim">{t.myBookings}</Link></header>
			<main>
				<section className={off ? "ticket off" : "ticket"}>
					<div className="stub"><i className="seal"><Check size={26} /></i><h1>{off ? t.cancelled : fresh ? t.received : t.status}</h1></div>
					<p className="moment"><b className="num">{clock(r.starts_at, r.timezone)}</b><span>{longDay(r.starts_at, r.timezone, locale)}</span></p>
					<dl>
						<div><dt>{fill(t.tableNo, "").trim()}</dt><dd className="num">{no(r.table_number)}</dd></div>
						<div><dt>{t.guests}</dt><dd className="num">{r.guests}</dd></div>
						<div><dt>{t.name}</dt><dd>{r.name}</dd></div>
						<div><dt>{t.branch}</dt><dd>{r.branch}</dd></div>
					</dl>
					{(r.address || r.phone) && <p className="reach">{r.address && <span><MapPin size={17} />{r.address}</span>}{r.phone && <a href={`tel:${r.phone}`}><Phone size={17} />{r.phone}</a>}</p>}
					{!off && <p className="muted">{t.keep}</p>}
					<div className="row">
						{off ? <Link className="btn primary" to={`/r/${r.slug}/rezervasyon`}>{t.again}</Link> : <>
							{r.can_cancel && <Button tone="primary" onClick={() => calendarFile(r, name, location.href)}><CalendarDays size={17} />{t.calendar}</Button>}
							{r.address && <a className="btn" href={mapLink(r.restaurant, r.address)} target="_blank" rel="noreferrer"><MapPin size={17} />{t.directions}</a>}
							<Button onClick={() => navigator.clipboard.writeText(location.href).then(() => toast(t.copied), () => toast(location.href))}>{t.copy}</Button>
							<Link className="btn" to={`/r/${r.slug}/menu`}>{t.browse}</Link>
							{r.can_cancel && <Button tone="danger" onClick={() => ask(true)}>{t.cancel}</Button>}
						</>}
					</div>
				</section>
				{!off && <Whereabouts receipt={r} title={t.yourTable} />}
			</main>
			{sure && <Confirm title={t.sure} text={t.sureText} action={t.cancel} busy={cancel.isPending} onYes={() => cancel.mutate()} onClose={() => ask(false)} />}
		</div>
	);
}
/** Ayırtılan masayı güncel planda gösterir; masa plandan kalktıysa bölüm görünmez. */
function Whereabouts({ receipt: r, title }: { receipt: Receipt; title: string }) {
	const layout = useApi<Layout>(`/public/r/${r.slug}/${r.branch_id}/layout`, { staleTime: 60_000 });
	const mine = layout.data?.objects.find((o) => o.table_id === r.table_id);
	const hall = layout.data?.halls.find((h) => h.id === mine?.hall_id);
	if (!layout.data || !hall) return null;
	return <section className="whereabouts"><h2>{title}</h2><Venue hall={hall} objects={layout.data.objects} view="3d" selected={r.table_id} available={new Set([r.table_id])} /></section>;
}

/* --- Menü --- */
let viewer: Promise<void> | undefined;
function loadViewer() {
	viewer ??= new Promise((ok, fail) => {
		if (customElements.get("model-viewer")) return ok();
		const s = document.createElement("script");
		s.type = "module";
		s.src = "/viewer/model-viewer.min.js";
		s.onload = () => ok();
		s.onerror = () => { viewer = undefined; s.remove(); fail(new Error("3D görüntüleyici açılamadı")); };
		document.head.append(s);
	});
	return viewer;
}
type Viewer = HTMLElement & { canActivateAR: boolean; activateAR: () => void };
function Dish({ item, soldOut }: { item: MenuItem; soldOut: string }) {
	const { t } = useGuest();
	const toast = useToast();
	const ref = useRef<Viewer>(null);
	const [state, set] = useState<"photo" | "loading" | "3d">("photo");
	const [ar, setAr] = useState(false);
	const show = () => { set("loading"); loadViewer().catch((e) => { toast(e.message, true); set("photo"); }); };
	useEffect(() => {
		const el = ref.current;
		if (state === "photo" || !el) return;
		const ready = () => { set("3d"); setAr(el.canActivateAR); };
		const bad = () => { toast("3D model açılamadı, fotoğraf gösteriliyor.", true); set("photo"); };
		el.addEventListener("load", ready);
		el.addEventListener("error", bad);
		const limit = setTimeout(() => state === "loading" && bad(), 25_000);
		return () => { clearTimeout(limit); el.removeEventListener("load", ready); el.removeEventListener("error", bad); };
	}, [state, toast]);
	return (
		<div className="dish">
			{item.image_url ? <img src={item.image_url} alt={item.name} className={state === "3d" ? "gone" : ""} /> : state !== "3d" && <span className="blank">{item.name[0]}</span>}
			{state !== "photo" && item.model_url && createElement("model-viewer", { ref, src: item.model_url, alt: item.name, ar: true, "ar-modes": "webxr scene-viewer quick-look", "ar-scale": "fixed", "camera-controls": true, "auto-rotate": true, "touch-action": "pan-y", "shadow-intensity": "0.8", exposure: "1.05", "camera-orbit": "20deg 62deg 105%", className: state === "3d" ? "on" : "" })}
			{state === "loading" && <BlockLoader text={t.view3d} poster={item.image_url || undefined} />}
			{!item.available && <span className="sold">{soldOut}</span>}
			{item.model_url && <div className="modes">
				<button type="button" onClick={() => (state === "photo" ? show() : set("photo"))}>{state === "photo" ? <Box size={18} /> : <Image size={18} />}{state === "photo" ? t.view3d : t.photo}</button>
				{ar && state === "3d" && <button type="button" onClick={() => ref.current?.activateAR()}><ScanLine size={18} />{t.ar}</button>}
			</div>}
		</div>
	);
}
function Quantity({ value, onChange, min = 1 }: { value: number; onChange: (n: number) => void; min?: number }) {
	const { t } = useGuest();
	return <div className="stepper"><button type="button" aria-label={t.minus} disabled={value <= min} onClick={() => onChange(value - 1)}><Minus size={17} /></button><b className="num">{value}</b><button type="button" aria-label={t.plus} disabled={value >= 50} onClick={() => onChange(value + 1)}><Plus size={17} /></button></div>;
}
export function MenuPage() {
	const { portal, t } = useGuest();
	const menu = useApi<MenuCategory[]>(`/public/r/${portal.slug}/menu`, { refetchInterval: 60_000 });
	return <main className="menu"><Loaded query={menu} rows={3} height={200}>{(cats) => cats.length ? <MenuView cats={cats} /> : <Empty title={t.emptyMenu} />}</Loaded></main>;
}
function MenuView({ cats }: { cats: MenuCategory[] }) {
	const { portal, t, price, cart, put, locale } = useGuest();
	const toast = useToast();
	const session = useSession();
	const navigate = useNavigate();
	const [query] = useSearchParams();
	const seated = session.data?.slug === portal.slug;
	const all = cats.flatMap((c) => c.items);
	const list = portal.brand.menu_view === "list";
	const [count, setCount] = useState(1);
	const [find, search] = useState("");
	const id = query.get("urun");
	const index = all.findIndex((i) => i.id === id);
	const item = all[index];
	useEffect(() => setCount(1), [id]);
	const to = (next: string) => `/r/${portal.slug}/menu?urun=${next}`;
	const add = (i: MenuItem, n: number) => { const sum = Math.min(50, (cart[i.id] ?? 0) + n); put(i.id, sum); toast(`${i.name}, ${t.cart.toLocaleLowerCase(locale)}: ${sum}`); };
	const basket = all.filter((i) => cart[i.id]);
	const bar = seated && basket.length > 0 && <Link className="cart-bar" to={`/r/${portal.slug}/masa`}><ShoppingBag size={20} /><span>{t.review}</span><b className="num">{price(basket.reduce((a, i) => a + Number(i.price) * cart[i.id], 0))}</b></Link>;
	if (!item) {
		const word = find.trim().toLocaleLowerCase(locale);
		const shown = cats.map((c) => ({ ...c, items: c.items.filter((i) => !word || `${i.name} ${i.description}`.toLocaleLowerCase(locale).includes(word)) })).filter((c) => c.items.length);
		return (
			<div className={list ? "card-menu" : "card-menu pictured"}>
				<div className="top"><h1>{t.menu}</h1>{all.length > 8 && <input className="control" type="search" placeholder={t.search} aria-label={t.search} value={find} onChange={(e) => search(e.target.value)} />}</div>
				{shown.length > 1 && <nav className="sections" aria-label={t.menu}>{shown.map((c) => <button type="button" key={c.id} onClick={() => document.getElementById(`k-${c.id}`)?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })}>{c.name}</button>)}</nav>}
				{!seated && <p className="hint"><ScanLine size={19} />{t.scan}</p>}
				{shown.length ? shown.map((c) => <section key={c.id} id={`k-${c.id}`}><h2>{c.name}</h2><ul>{c.items.map((i) => (
					<li key={i.id} className={i.available ? "" : "off"}>
						<Link to={to(i.id)}>
							{i.image_url ? <img src={i.image_url} alt="" loading="lazy" /> : !list && <span className="blank">{i.name[0]}</span>}
							<span><b>{i.name}</b><small>{i.description}</small></span>
							<em className="num">{i.available ? price(i.price) : t.soldOut}</em>
						</Link>
						{i.model_url && <span className="has3d"><Box size={15} />3D</span>}
						{seated && i.available && <button type="button" className="quick" aria-label={`${i.name}, ${t.add}`} onClick={() => add(i, 1)}><Plus size={20} /></button>}
					</li>
				))}</ul></section>) : <Empty title={t.noMatch} />}
				{bar}
			</div>
		);
	}
	const step = (n: number) => navigate(to(all[n].id), { replace: true, preventScrollReset: true });
	return (
		<article className="product">
			<div className="visual">
				<Dish key={item.id} item={item} soldOut={t.soldOut} />
				<button type="button" className="turn prev" aria-label={t.back} disabled={!index} onClick={() => step(index - 1)}><ChevronLeft /></button>
				<button type="button" className="turn next" aria-label={t.next} disabled={index === all.length - 1} onClick={() => step(index + 1)}><ChevronRight /></button>
			</div>
			<div className="about">
				<div className="head"><Link className="back" to={`/r/${portal.slug}/menu`}><ArrowLeft size={17} />{t.allMenu}</Link><span>{cats.find((c) => c.id === item.category_id)?.name}</span></div>
				<h1>{item.name}</h1>
				<p>{item.description}</p>
				{item.allergens && <p className="allergens">{t.allergens}: {item.allergens}</p>}
				<p className="price num">{price(item.price)}</p>
				{seated ? <div className="buy"><Quantity value={count} onChange={setCount} /><Button tone="primary" className="big" disabled={!item.available} onClick={() => { add(item, count); setCount(1); }}><ShoppingBag size={18} />{item.available ? t.add : t.soldOut}</Button></div> : <p className="hint"><ScanLine size={19} />{t.scan}</p>}
				{!list && <div className="strip">{all.map((i, n) => <button type="button" key={i.id} aria-label={i.name} aria-pressed={i.id === item.id} onClick={() => step(n)}>{i.image_url ? <img src={i.image_url} alt="" loading="lazy" /> : i.name[0]}</button>)}</div>}
				{bar}
			</div>
		</article>
	);
}

/* --- Masa --- */
export function JoinTable() {
	const { qr } = useParams();
	const info = useApi<{ slug: string; table_number: string; open: boolean }>(`/public/table/${qr}`, { refetchInterval: 8000 });
	const portal = useApi<Portal>(info.data ? `/public/r/${info.data.slug}` : null, { staleTime: 60_000 });
	const navigate = useNavigate();
	const client = useQueryClient();
	const [error, set] = useState("");
	const join = useAction((code: string) => api("/guest/join", { body: { qr, code } }), { refresh: [], after: () => { client.resetQueries({ queryKey: ["guest"] }); navigate(`/r/${info.data?.slug}/menu`); } });
	const failed = info.error ?? portal.error;
	if (failed) return <LoadError full error={failed} retry={() => { info.refetch(); portal.refetch(); }} />;
	if (!info.data || !portal.data) return <SplashScreen text="Masanız açılıyor" />;
	const t = words(portal.data.language);
	return (
		<div className="guest receipt" style={brandStyle(portal.data.brand)}><main>
			<Link to={`/r/${info.data.slug}`} className="house">{portal.data.name}</Link>
			<h1>{fill(t.tableNo, no(info.data.table_number))}</h1>
			{info.data.open ? <form className="form join" onSubmit={(e) => { e.preventDefault(); set(""); join.mutate(String(new FormData(e.currentTarget).get("code")), { onError: (x) => set(x.message) }); }}>
				<Field label={t.code} name="code" inputMode="numeric" autoComplete="one-time-code" pattern="\d{4}" maxLength={4} hint={t.codeText} required autoFocus />
				{error && <p className="form-error" role="alert">{error}</p>}
				<Button type="submit" tone="primary" className="big" busy={join.isPending}>{t.join}</Button>
			</form> : <p>{t.notOpen}</p>}
			<Link className="btn" to={`/r/${info.data.slug}/menu`}>{t.browse}</Link>
		</main></div>
	);
}
const STEPS = ["received", "preparing", "ready", "served"];
export function TablePage() {
	const { portal, t, price, cart, put, clear } = useGuest();
	const session = useSession();
	const client = useQueryClient();
	const menu = useApi<MenuCategory[]>(`/public/r/${portal.slug}/menu`);
	const key = useRef(crypto.randomUUID());
	const [note, setNote] = useState("");
	const store = (s: Session) => client.setQueryData(["guest", "session"], s);
	const send = useAction((lines: { item_id: string; quantity: number }[]) => api<Session>("/guest/orders", { body: { lines, note, key: key.current } }), { refresh: [], done: t.sent, after: (s) => { store(s); clear(); setNote(""); key.current = crypto.randomUUID(); } });
	const ask = useAction((kind: string) => api<Session>("/guest/requests", { body: { kind } }), { refresh: [], done: t.asked, after: store });
	if (session.isPending) return <main className="tab"><Loaded query={session}>{() => null}</Loaded></main>;
	const s = session.data;
	if (session.error || !s || s.slug !== portal.slug) return <main className="tab"><Empty title={t.noSession} text={session.error?.message ?? t.noSessionText}><Link className="btn" to={`/r/${portal.slug}/menu`}>{t.browse}</Link></Empty></main>;
	const items = (menu.data ?? []).flatMap((c) => c.items).filter((i) => cart[i.id]);
	const active = s.orders.filter((o) => o.status !== "cancelled" && o.status !== "served").sort((a, b) => STEPS.indexOf(b.status) - STEPS.indexOf(a.status))[0] ?? s.orders.filter((o) => o.status === "served").at(-1);
	const step = active ? STEPS.indexOf(active.status) : -1;
	const asked = new Set(s.requests.map((r) => r.kind));
	return (
		<main className="tab">
			<h1>{fill(t.tableNo, no(s.table_number))}</h1>
			{active && <ol className="progress" aria-label={`#${active.number}`}>{t.progress.map((p, i) => <li key={p} className={i <= step ? "on" : ""} aria-current={i === step ? "step" : undefined}><i>{i < step || step === 3 ? <Check size={17} /> : null}</i>{p}</li>)}</ol>}
			{items.length > 0 && <section className="basket"><h2>{t.cart}</h2><ul>{items.map((i) => <li key={i.id}><span>{i.name}<small className="num">{price(Number(i.price) * cart[i.id])}</small></span><Quantity min={0} value={cart[i.id]} onChange={(n) => put(i.id, n)} /></li>)}</ul><Field label={t.orderNote} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} /><Button tone="primary" className="big" busy={send.isPending} onClick={() => send.mutate(items.map((i) => ({ item_id: i.id, quantity: cart[i.id] })))}>{t.send}, {price(items.reduce((a, i) => a + Number(i.price) * cart[i.id], 0))}</Button></section>}
			<div className="calls">{([["waiter", t.waiter, Bell], ["service", t.service, ConciergeBell], ["water", t.water, Droplets], ["bill", t.bill, Bill]] as const).map(([k, label, Icon]) => <button type="button" key={k} disabled={asked.has(k) || ask.isPending} onClick={() => ask.mutate(k)}><Icon size={26} strokeWidth={1.5} />{label}{asked.has(k) && <small>{t.asked}</small>}</button>)}</div>
			<section className="orders"><h2>{t.orders}</h2>{s.orders.length ? <ul>{s.orders.flatMap((o) => o.lines.map((l, n) => <li key={o.id + n} className={o.status === "cancelled" ? "off" : ""}>{l.image_url ? <img src={l.image_url} alt="" /> : <span className="blank">{l.name[0]}</span>}<span>{l.name}<small>{l.quantity} × {price(l.unit_price)}, {o.status === "cancelled" ? t.orderOff : t.progress[STEPS.indexOf(o.status)]}</small></span><b className="num">{price(l.total)}</b></li>))}</ul> : <p className="muted">{t.noOrders}</p>}</section>
			<dl className="sum"><div><dt>{t.total}</dt><dd className="num">{price(s.total)}</dd></div>{Number(s.paid) > 0 && <><div><dt>{t.paid}</dt><dd className="num">{price(s.paid)}</dd></div><div><dt>{t.due}</dt><dd className="num">{price(s.due)}</dd></div></>}</dl>
			<p className="muted">{t.payHint}</p>
		</main>
	);
}
