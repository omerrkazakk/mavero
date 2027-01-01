import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate, useNavigationType, useOutlet } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import {
	Armchair, BarChart3, Bell, BookOpen, CalendarDays, ChefHat, ChevronDown, ConciergeBell, DraftingCompass, Hourglass,
	LayoutDashboard, LogOut, Menu, Moon, MonitorSmartphone, Plus, Receipt, Search, Settings, Store, Sun, UserRound, Users, Wallet, Layers, ExternalLink,
} from "lucide-react";
import { api, useApi } from "../../lib/api";
import { REQUEST, clock, no, shortDay, since } from "../../lib/format";
import { useWorkspace, WorkspaceGate } from "../../lib/session";
import type { Live, Reservation, Table } from "../../lib/types";
import { Brand, Button, useAction } from "../../ui/kit";
import { BookingDialog } from "./BookingDialog";
import "../../styles/studio.css";

const NAV = [
	["", "Genel bakış", LayoutDashboard, "floor"],
	["canli", "Canlı restoran", ConciergeBell, "floor"],
	["rezervasyonlar", "Rezervasyonlar", CalendarDays, "reservations"],
	["bekleme", "Bekleme listesi", Hourglass, "reservations"],
	["siparisler", "Siparişler", Receipt, "orders"],
	null,
	["tasarim", "Tasarım stüdyosu", DraftingCompass, "design"],
	["salonlar", "Salon ve katlar", Layers, "design"],
	["masalar", "Masalar", Armchair, "design"],
	["menu", "Menü", BookOpen, "menu"],
	null,
	["musteriler", "Müşteriler", UserRound, "customers"],
	["raporlar", "Raporlar", BarChart3, "reports"],
	["personel", "Personel", Users, "staff"],
	["ayarlar", "Ayarlar", Settings, "settings"],
] as const;

const Icon = ({ of: I }: { of: typeof Bell }) => <I size={20} strokeWidth={1.6} />;

export function useLive() {
	const { base } = useWorkspace();
	return useApi<Live>(`${base}/live`, { refetchInterval: 8000 });
}
/** Dışarı tıklama ve Esc ile kapanan açılır kutu */
export function Popover({ label, children, align = "left", className = "" }: { label: React.ReactNode; children: (close: () => void) => React.ReactNode; align?: "left" | "right"; className?: string }) {
	const [open, set] = useState(false);
	const box = useRef<HTMLDivElement>(null);
	useEffect(() => {
		if (!open) return;
		const out = (e: PointerEvent) => !box.current?.contains(e.target as Node) && set(false);
		const esc = (e: KeyboardEvent) => e.key === "Escape" && set(false);
		addEventListener("pointerdown", out);
		addEventListener("keydown", esc);
		return () => {
			removeEventListener("pointerdown", out);
			removeEventListener("keydown", esc);
		};
	}, [open]);
	return (
		<div className={`pop ${className}`} ref={box}>
			<button type="button" aria-expanded={open} onClick={() => set(!open)}>{label}</button>
			{open && <div className={`pop-box ${align}`}>{children(() => set(false))}</div>}
		</div>
	);
}
function PlacePicker() {
	const { user, place, choose } = useWorkspace();
	return (
		<Popover className="place" label={<><Store size={18} /><span><b>{place.restaurant_name}</b><small>{place.branch_name}</small></span><ChevronDown size={16} /></>}>
			{(close) => (
				<>
					{user.places.map((p) => (
						<button type="button" key={p.branch_id} aria-current={p.branch_id === place.branch_id} onClick={() => { choose(p.branch_id); close(); }}>
							<b>{p.restaurant_name}</b>
							<small>{p.branch_name}, {p.role_name}{p.is_sample ? ", örnek işletme" : ""}</small>
						</button>
					))}
					<hr />
					<Link to="/kurulum"><Plus size={16} /> Yeni işletme ekle</Link>
				</>
			)}
		</Popover>
	);
}
function SearchBox() {
	const { base, place, can } = useWorkspace();
	const [text, set] = useState("");
	const [q, setQ] = useState("");
	const navigate = useNavigate();
	useEffect(() => {
		const t = setTimeout(() => setQ(text.trim()), 220);
		return () => clearTimeout(t);
	}, [text]);
	const on = q.length > 1;
	const bookings = useApi<Reservation[]>(on ? `${base}/reservations?q=${encodeURIComponent(q)}` : null);
	const people = useApi<{ id: string; name: string; phone: string }[]>(on && can("customers") ? `${base}/customers?q=${encodeURIComponent(q)}` : null);
	const tables = useApi<Table[]>(`${base}/tables`);
	const found = on ? (tables.data ?? []).filter((t) => `masa ${no(t.number)} ${t.zone_name} ${t.hall_name}`.toLocaleLowerCase("tr").includes(q.toLocaleLowerCase("tr"))).slice(0, 5) : [];
	const open = (to: string) => { set(""); setQ(""); navigate(to); };
	const upcoming = (bookings.data ?? []).filter((r) => r.status === "confirmed" || r.status === "seated").slice(0, 6);
	return (
		<div className="search" role="search" onKeyDown={(e) => e.key === "Escape" && set("")}>
			<Search size={17} />
			<input aria-label="Ara" placeholder="Rezervasyon, müşteri, masa ara" value={text} onChange={(e) => set(e.target.value)} />
			{on && text && (
				<div className="pop-box left">
					{found.map((t) => <button type="button" key={t.id} onClick={() => open(`/studio/canli?masa=${t.id}`)}><b>Masa {no(t.number)}</b><small>{[t.hall_name, t.zone_name].filter(Boolean).join(", ")}</small></button>)}
					{upcoming.map((r) => <button type="button" key={r.id} onClick={() => open(`/studio/rezervasyonlar?gun=${r.starts_at.slice(0, 10)}`)}><b>{r.name}</b><small>{shortDay(r.starts_at, place.timezone)} {clock(r.starts_at, place.timezone)}, masa {no(r.table_number)}</small></button>)}
					{(people.data ?? []).slice(0, 5).map((p) => <button type="button" key={p.id} onClick={() => open(`/studio/musteriler?q=${encodeURIComponent(p.name)}`)}><b>{p.name}</b><small>{p.phone}</small></button>)}
					{!found.length && !upcoming.length && !people.data?.length && <p>{bookings.isFetching ? "Aranıyor" : "Sonuç bulunamadı"}</p>}
				</div>
			)}
		</div>
	);
}
function Alerts() {
	const live = useLive();
	const { base, can } = useWorkspace();
	const done = useAction((id: string) => api(`${base}/requests/${id}/done`, { method: "POST" }));
	const list = live.data?.alerts ?? [];
	return (
		<Popover align="right" className="bell" label={<><Bell size={19} /><span className="sr">Bildirimler</span>{list.length > 0 && <i>{list.length}</i>}</>}>
			{() => list.length ? list.map((a) => (
				<div className="alert" key={a.id}>
					<span><b>Masa {no(a.table_number)}</b><small>{REQUEST[a.kind]}, {since(a.at)}</small></span>
					{a.kind !== "online_booking" && can("service") && <Button className="small" onClick={() => done.mutate(a.id)}>Tamamlandı</Button>}
				</div>
			)) : <p>Bekleyen bildirim yok.</p>}
		</Popover>
	);
}
function Layout() {
	const { place, can, user } = useWorkspace();
	const [rail, showRail] = useState(false);
	const [dark, setDark] = useState(localStorage.getItem("mavero-theme") === "dark");
	const [booking, book] = useState(false);
	const live = useLive();
	const location = useLocation();
	const outlet = useOutlet();
	const kind = useNavigationType();
	const client = useQueryClient();
	const navigate = useNavigate();
	const logout = useAction(() => api("/auth/logout", { method: "POST" }), { refresh: [], after: () => { navigate("/giris"); client.clear(); } });
	// biome-ignore lint/correctness/useExhaustiveDependencies: sayfa değişince mobil menü kapanır
	useEffect(() => showRail(false), [location.pathname]);
	const title = NAV.find((n) => n && `/studio${n[0] && `/${n[0]}`}` === location.pathname.replace(/\/$/, ""))?.[1] ?? "Mavero";
	useEffect(() => { document.title = `${title} | ${place.restaurant_name}`; }, [title, place.restaurant_name]);
	const ops = ([["/servis", "Servis ekranı", "service", ConciergeBell], ["/mutfak", "Mutfak ekranı", "kitchen", ChefHat], ["/kasa", "Kasa ekranı", "cash", Wallet]] as const).filter((o) => can(o[2]));
	return (
		<div className={`studio ${dark ? "dark" : ""}`}>
			<aside className={`rail ${rail ? "open" : ""}`}>
				<Brand to="/studio" />
				<nav aria-label="Yönetim">
					{NAV.map((n, i) => n === null ? <hr key={i} /> : can(n[3]) && (
						<NavLink key={n[0]} to={`/studio/${n[0]}`} end={!n[0]}><Icon of={n[2]} />{n[1]}</NavLink>
					))}
				</nav>
			</aside>
			{rail && <button type="button" className="scrim" aria-label="Menüyü kapat" onClick={() => showRail(false)} />}
			<div className="stage">
				<header className="topbar">
					<button type="button" className="icon burger" aria-label="Menüyü aç" onClick={() => showRail(true)}><Menu size={21} /></button>
					<PlacePicker />
					<SearchBox />
					<span className={`online ${live.error ? "off" : ""}`} role="status"><i />{live.error ? "Bağlantı yok" : live.data ? "Sistem çevrimiçi" : "Bağlanıyor"}</span>
					{ops.length > 0 && (
						<Popover align="right" className="screens" label={<><MonitorSmartphone size={18} /><span>Ekranlar</span></>}>
							{() => <>
								{ops.map(([to, label, , I]) => <Link key={to} to={to}><I size={17} />{label}</Link>)}
								<hr />
								<a href={`/r/${place.slug}`} target="_blank" rel="noreferrer"><ExternalLink size={17} />Misafir sayfası</a>
							</>}
						</Popover>
					)}
					<Alerts />
					<Popover align="right" className="me" label={<><UserRound size={19} /><span className="sr">Hesap</span></>}>
						{() => <>
							<p><b>{user.name}</b><br /><small>{place.role_name}</small></p>
							<button type="button" onClick={() => { localStorage.setItem("mavero-theme", dark ? "light" : "dark"); setDark(!dark); }}>{dark ? <Sun size={17} /> : <Moon size={17} />}{dark ? "Açık görünüm" : "Koyu görünüm"}</button>
							<button type="button" onClick={() => logout.mutate()}><LogOut size={17} />Çıkış yap</button>
						</>}
					</Popover>
					{can("reservations") && <Button tone="primary" onClick={() => book(true)}><Plus size={18} /><span>Rezervasyon</span></Button>}
				</header>
				{place.is_sample && <p className="sample-note">Vento örnek işletmedir; veriler denemeniz içindir. <Link to="/kurulum">Kendi işletmenizi kurun</Link></p>}
				<main key={location.pathname} className={kind === "POP" ? "" : "enter"}>{outlet}</main>
			</div>
			{booking && <BookingDialog onClose={() => book(false)} />}
		</div>
	);
}
export default function Shell() {
	return <WorkspaceGate><Layout /></WorkspaceGate>;
}
