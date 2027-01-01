import { createElement, useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import {
	ArrowLeft,
	ArrowRight,
	Bell,
	CalendarDays,
	Check,
	ChefHat,
	ChevronLeft,
	ChevronRight,
	ClipboardList,
	Coffee,
	HandPlatter,
	Minus,
	Plus,
	Receipt,
	ScanLine,
	ShoppingBag,
	Utensils,
	X,
} from "lucide-react";
import { Brand, Venue, Vento, number, supportsVenue3D } from "./Venue";
import type { Table } from "./main";
import "./approved.css";
const dishes = [
	{
		id: "margherita-pizza",
		name: "Fesleğenli pizza",
		group: "Pizzalar",
		price: 420,
		copy: "İtalyan usulü ince hamur, domates sosu, mozzarella ve taze fesleğen.",
		allergens: "Gluten, süt",
		width: 0.32,
	},
	{
		id: "classic-cheeseburger",
		name: "Klasik cheeseburger",
		group: "Burgerler",
		price: 465,
		copy: "Izgara köfte, cheddar, domates ve marulla kızarmış ekşi maya ekmeğinde.",
		allergens: "Gluten, süt, susam",
		width: 0.13,
	},
	{
		id: "carrot_cake",
		name: "Havuçlu kek",
		group: "Tatlılar",
		price: 245,
		copy: "Havuç, ceviz ve hafif baharatlı kek üzerinde krema.",
		allergens: "Ceviz, gluten, süt, yumurta",
		width: 0.12,
	},
];
type Line = { id: string; qty: number };
type Ticket = { key: string; lines: Line[]; stage: number };
type Desk = {
	cart: Line[];
	tickets: Ticket[];
	requests: { key: string; label: string }[];
};
const empty: Desk = { cart: [], tickets: [], requests: [] };
function useDesk() {
	const [desk, update] = useState<Desk>(() => {
		try {
			const stored = JSON.parse(
				sessionStorage.getItem("vento-demo") || "null",
			) as Desk | null;
			if (!stored) return empty;
			return {
				...stored,
				tickets: stored.tickets.map((t) => ({
					...t,
					key: t.key || crypto.randomUUID(),
				})),
				requests: stored.requests.map((r) =>
					typeof r === "string" ? { key: crypto.randomUUID(), label: r } : r,
				),
			};
		} catch {
			return empty;
		}
	});
	function save(next: Desk) {
		sessionStorage.setItem("vento-demo", JSON.stringify(next));
		update(next);
	}
	return [desk, save] as const;
}
function poster(id: string) {
	return id === "carrot_cake"
		? "/images/carrot_cake.png"
		: "/images/photo-" + id + ".webp";
}
function Bar() {
	return (
		<div className="mv-guestbar">
			<a aria-label="Deneyime dön" href="/welcome">
				<ArrowLeft />
			</a>
			<Brand />
			<a href="/guest/table" aria-label="Masa ve sepet">
				<ShoppingBag />
			</a>
		</div>
	);
}
function Nav() {
	return (
		<nav className="mv-guestnav">
			{[
				[CalendarDays, "Rezervasyon", "/reserve"],
				[Utensils, "Menü", "/guest/menu"],
				[HandPlatter, "Masa", "/guest/table"],
			].map(([Icon, name, path]) => {
				const I = Icon as typeof CalendarDays;
				return (
					<a
						aria-current={location.pathname === path ? "page" : undefined}
						href={String(path)}
						key={String(path)}
					>
						<I />
						{String(name)}
					</a>
				);
			})}
		</nav>
	);
}
function dayValue() {
	const d = new Date();
	return [d.getFullYear(), number(d.getMonth() + 1), number(d.getDate())].join(
		"-",
	);
}
async function api<T>(path: string, body?: unknown): Promise<T> {
	const r = await fetch(
		"/api/" + path,
		body
			? {
					method: "POST",
					body: JSON.stringify(body),
					headers: { "Content-Type": "application/json" },
				}
			: undefined,
	);
	if (!r.ok) throw Error((await r.json()).detail || "İstek tamamlanamadı");
	return r.json();
}
function Reserve() {
	const [day, setDay] = useState(dayValue),
		[time, setTime] = useState("19:30"),
		[guests, setGuests] = useState(2),
		[chosen, select] = useState<number | null>(
			Number(new URLSearchParams(location.search).get("table")) || 6,
		),
		[open, show] = useState(false),
		[notice, note] = useState(""),
		[pending, send] = useState(false);
	const tables = useQuery({
		queryKey: ["tables"],
		queryFn: () => api<Table[]>("tables"),
	});
	const date = new Date(day + "T" + time),
		valid = Number.isFinite(date.valueOf()) && date.getTime() > Date.now(),
		slot = valid
			? {
					start: date.toISOString(),
					end: new Date(+date + 7200000).toISOString(),
					guests,
				}
			: null;
	const options = useQuery({
		queryKey: ["availability", day, time, guests],
		enabled: valid,
		queryFn: () => api<{ table_id: number }[]>("recommendations", slot),
	});
	const ids = valid ? options.data?.map((r) => r.table_id) || [] : [],
		table = tables.data?.find((t) => t.id === chosen && ids.includes(t.id));
	async function book(e: React.FormEvent<HTMLFormElement>) {
		e.preventDefault();
		if (!table || pending) return;
		const f = new FormData(e.currentTarget);
		send(true);
		try {
			await api("public/reservations", {
				...slot,
				table_id: table.id,
				customer: f.get("customer"),
				phone: f.get("phone"),
			});
			note("Rezervasyon kaydedildi · Masa " + number(table.id));
			show(false);
			await options.refetch();
		} catch (err) {
			note((err as Error).message);
			await options.refetch();
		} finally {
			send(false);
		}
	}
	return (
		<main className="mv-guest mv-reserve">
			<div className="mv-reserve-photo">
				<Bar />
				<Vento />
			</div>
			<section className="mv-book">
				<h1>Masanızı seçin</h1>
				<p>Vento Kitchen &amp; Bistro’da size özel bir masa ayırtın.</p>
				<div className="mv-filters">
					<label>
						Tarih
						<input
							type="date"
							min={dayValue()}
							value={day}
							onChange={(e) => setDay(e.target.value)}
						/>
					</label>
					<label>
						Saat
						<input
							type="time"
							value={time}
							onChange={(e) => setTime(e.target.value)}
						/>
					</label>
					<label>
						Misafir
						<select
							value={guests}
							onChange={(e) => setGuests(Number(e.target.value))}
						>
							{[1, 2, 3, 4, 5, 6].map((n) => (
								<option key={n} value={n}>
									{n} kişi
								</option>
							))}
						</select>
					</label>
				</div>
				<Venue
					tables={tables.data || []}
					selected={table?.id ?? null}
					onSelect={select}
					available={ids}
				/>
				{!valid && <p role="status">İleri bir tarih ve saat seçin.</p>}
				<div className="mv-book-foot">
					<select
						aria-label="Uygun masa listesi"
						value={table?.id ?? ""}
						onChange={(e) => select(Number(e.target.value))}
					>
						<option value="">Uygun masa seçin</option>
						{tables.data
							?.filter((t) => ids.includes(t.id))
							.map((t) => (
								<option key={t.id} value={t.id}>
									Masa {number(t.id)} · {t.area} · {t.capacity} kişilik
								</option>
							))}
					</select>
					<button
						type="button"
						className="mv-copper"
						disabled={!table}
						onClick={() => {
							show(true);
							note("");
						}}
					>
						{table ? "Masa " + number(table.id) + "’yı seç" : "Masa seçin"}{" "}
						<ArrowRight size={18} />
					</button>
				</div>
				{(notice || tables.isError || options.isError) && (
					<p role="status">{notice || "Masa uygunluğu alınamadı."}</p>
				)}
			</section>
			<Nav />
			{open && (
				<dialog open className="mv-dialog">
					<form onSubmit={book}>
						<button
							type="button"
							aria-label="Kapat"
							onClick={() => show(false)}
						>
							<X />
						</button>
						<h2>Rezervasyon</h2>
						<p>Yerel demo · Örnek misafir bilgileri kullanın.</p>
						<p>
							Masa {number(chosen || 0)} · {guests} kişi · {day} {time}
						</p>
						<label>
							Misafir adı
							<input name="customer" required maxLength={100} />
						</label>
						<label>
							Telefon
							<input name="phone" required maxLength={40} />
						</label>
						<button
							type="submit"
							className="mv-copper"
							disabled={pending || !table}
						>
							Rezervasyonu kaydet
						</button>
						<p role="status">{notice}</p>
					</form>
				</dialog>
			)}
		</main>
	);
}
let viewerLoad: Promise<void> | undefined;
function loadViewer() {
	if (viewerLoad) return viewerLoad;
	viewerLoad = new Promise<void>((resolve, reject) => {
		const script = document.createElement("script");
		script.type = "module";
		script.src = "/viewer/model-viewer.min.js";
		script.onload = () => resolve();
		script.onerror = () => {
			viewerLoad = undefined;
			reject(Error());
		};
		document.head.append(script);
	});
	return viewerLoad;
}
function Product({ item }: { item: (typeof dishes)[number] }) {
	const [webgl] = useState(supportsVenue3D);
	const [active, enable] = useState(false),
		[ready, setReady] = useState(false),
		[error, fail] = useState(false),
		[ar, setAR] = useState(false);
	const ref = useRef<
		| (HTMLElement & {
				canActivateAR: boolean;
				activateAR: () => Promise<void>;
				getDimensions: () => { x: number; z: number };
				scale: string;
		  })
		| null
	>(null);
	useEffect(() => {
		if (!active) return;
		const el = ref.current;
		if (!el) return;
		const timer = setTimeout(() => fail(true), 22000);
		const loaded = () => {
			clearTimeout(timer);
			setReady(true);
			setAR(el.canActivateAR);
		};
		const failed = () => {
			clearTimeout(timer);
			fail(true);
		};
		el.addEventListener("load", loaded);
		el.addEventListener("error", failed);
		loadViewer().catch(failed);
		return () => {
			clearTimeout(timer);
			el.removeEventListener("load", loaded);
			el.removeEventListener("error", failed);
		};
	}, [active]);
	return (
		<div className="mv-product">
			<img src={poster(item.id)} alt={item.name} />
			{active &&
				!error &&
				createElement("model-viewer", {
					ref,
					src:
						item.id === "carrot_cake"
							? "/models/vento-cake.glb"
							: item.id === "margherita-pizza"
								? "/models/vento-pizza.glb"
								: "/models/vento-burger.glb",
					poster: poster(item.id),
					alt: item.name,
					"camera-controls": "",
					"touch-action": "pan-y",
					ar: "",
					"ar-modes": "webxr scene-viewer quick-look",
					"ar-scale": "fixed",
					"shadow-intensity": "0.75",
					style: { opacity: ready ? 1 : 0 },
				})}
			<div className="mv-product-controls">
				<button
					disabled={!webgl}
					type="button"
					onClick={() => {
						if (error) {
							fail(false);
							enable(false);
						} else {
							setReady(false);
							setAR(false);
							enable(!active);
						}
					}}
				>
					{!webgl
						? "Fotoğraf görünümü"
						: error
							? "Görsele dön"
							: ready && active
								? "Fotoğraf"
								: active
									? "Model yükleniyor…"
									: "↻ 360° incele"}
				</button>
				{ar && active && (
					<button
						type="button"
						onClick={() => ref.current?.activateAR().catch(() => setAR(false))}
					>
						<ScanLine size={16} /> Masada gör
					</button>
				)}
			</div>
			{error && <small role="status">3D açılamadı · Ürün görseli</small>}
		</div>
	);
}
function Menu() {
	const [idx, choose] = useState(0),
		[qty, count] = useState(1),
		[msg, note] = useState(""),
		[desk, save] = useDesk(),
		item = dishes[idx];
	function change(n: number) {
		choose((n + dishes.length) % dishes.length);
		count(1);
		note("");
	}
	return (
		<main className="mv-guest mv-menu">
			<Bar />
			<Vento />
			<div className="mv-menu-controls">
				<select
					aria-label="Yemek kategorisi"
					value={idx}
					onChange={(e) => change(+e.target.value)}
				>
					{dishes.map((d, i) => (
						<option key={d.id} value={i}>
							{d.group}
						</option>
					))}
				</select>
				<span>
					{idx + 1} / {dishes.length}
				</span>
				<button
					type="button"
					aria-label="Önceki ürün"
					onClick={() => change(idx - 1)}
				>
					<ChevronLeft />
				</button>
				<button
					type="button"
					aria-label="Sonraki ürün"
					onClick={() => change(idx + 1)}
				>
					<ChevronRight />
				</button>
			</div>
			<AnimatePresence mode="wait">
				<motion.section
					key={item.id}
					initial={{ opacity: 0, x: 10 }}
					animate={{ opacity: 1, x: 0 }}
					exit={{ opacity: 0, x: -10 }}
					transition={{ duration: 0.18 }}
				>
					<Product item={item} />
					<div className="mv-item">
						<h1>{item.name}</h1>
						<b>₺{item.price}</b>
						<p>{item.copy}</p>
						<details>
							<summary>İçerik ve alerjenler</summary>
							{item.allergens} içerir. Örnek menü.{" "}
							<a href="/models/credits.html">3D model kaynakları</a>
						</details>
					</div>
				</motion.section>
			</AnimatePresence>
			<div className="mv-buy">
				<div>
					<button
						type="button"
						aria-label="Azalt"
						disabled={qty === 1}
						onClick={() => count(qty - 1)}
					>
						<Minus />
					</button>
					{qty}
					<button
						type="button"
						aria-label="Artır"
						onClick={() => count(qty + 1)}
					>
						<Plus />
					</button>
				</div>
				<button
					type="button"
					className="mv-copper"
					onClick={() => {
						const prev = desk.cart.find((l) => l.id === item.id);
						save({
							...desk,
							cart: [
								...desk.cart.filter((l) => l.id !== item.id),
								{ id: item.id, qty: (prev?.qty || 0) + qty },
							],
						});
						note("Sepete eklendi");
					}}
				>
					<ShoppingBag /> Sepete ekle
				</button>
			</div>
			<p className="mv-feedback" role="status">
				{msg && <a href="/guest/table">{msg} · Sepeti aç →</a>}
			</p>
			<Nav />
		</main>
	);
}
function DigitalTable() {
	const [desk, save] = useDesk(),
		[msg, note] = useState(""),
		[bill, show] = useState(false);
	const total = desk.tickets
		.flatMap((t) => t.lines)
		.reduce(
			(s, l) => s + (dishes.find((d) => d.id === l.id)?.price || 0) * l.qty,
			0,
		);
	function lines(rows: Line[]) {
		return rows.map((l) => {
			const d = dishes.find((d) => d.id === l.id);
			if (!d) return null;
			return (
				<div className="mv-line" key={l.id}>
					<img src={poster(d.id)} alt="" />
					<div>
						<strong>{d.name}</strong>
						<small>{l.qty} adet</small>
					</div>
					<b>₺{l.qty * d.price}</b>
				</div>
			);
		});
	}
	return (
		<main className="mv-guest mv-desk">
			<Bar />
			<div className="mv-ribbon">
				<Vento />
			</div>
			<div className="mv-desk-copy">
				<HandPlatter />
				<h1>Masa 06</h1>
				<p>Keyifli bir Vento deneyimi dileriz.</p>
				<small>Yerel masa demosu · İşlemler bu sekmede canlandırılır.</small>
			</div>
			<section className="mv-ticket">
				{!desk.tickets.length && !desk.cart.length && (
					<>
						<Utensils />
						<h2>Masaya ne alırsınız?</h2>
						<a href="/guest/menu" className="mv-copper">
							Menüyü incele <ArrowRight size={17} />
						</a>
					</>
				)}
				{desk.cart.length > 0 && (
					<>
						<h2>Sepetiniz</h2>
						{lines(desk.cart)}
						<button
							type="button"
							className="mv-copper"
							onClick={() => {
								save({
									...desk,
									cart: [],
									tickets: [
										...desk.tickets,
										{ key: crypto.randomUUID(), lines: desk.cart, stage: 0 },
									],
								});
								note("Demo sipariş alındı");
							}}
						>
							Demo siparişi oluştur
						</button>
					</>
				)}
				{desk.tickets.map((t, i) => (
					<article key={t.key}>
						{lines(t.lines)}
						<div className="mv-stages">
							{[Check, ChefHat, HandPlatter].map((I, j) => (
								<span
									key={I.displayName}
									className={j <= t.stage ? "done" : ""}
								>
									<I />
									{["Alındı", "Hazırlanıyor", "Servis"][j]}
								</span>
							))}
						</div>
						{t.stage < 2 && (
							<button
								type="button"
								onClick={() =>
									save({
										...desk,
										tickets: desk.tickets.map((v, k) =>
											k === i ? { ...v, stage: v.stage + 1 } : v,
										),
									})
								}
							>
								Demo durumunu ilerlet →
							</button>
						)}
					</article>
				))}
			</section>
			<div className="mv-service">
				{[
					[Bell, "Garson çağır"],
					[Coffee, "Su iste"],
					[ClipboardList, "Peçete iste"],
					[Receipt, "Hesap iste"],
				].map(([Ic, label]) => {
					const I = Ic as typeof Bell;
					return (
						<button
							type="button"
							key={String(label)}
							onClick={() => {
								save({
									...desk,
									requests: [
										...desk.requests,
										{ key: crypto.randomUUID(), label: String(label) },
									],
								});
								note("Demo talebi kaydedildi · " + String(label));
							}}
						>
							<I />
							{String(label)}
						</button>
					);
				})}
			</div>
			<p className="mv-feedback" role="status">
				{msg}
			</p>
			<button type="button" className="mv-total" onClick={() => show(!bill)}>
				Adisyon · Masa toplamı <strong>₺{total}</strong>
			</button>
			{bill && (
				<section className="mv-ticket">
					{desk.tickets.length
						? desk.tickets.map((t) => (
								<article key={t.key}>{lines(t.lines)}</article>
							))
						: "Henüz sipariş yok."}
					{desk.requests.map((s) => (
						<p key={s.key}>{s.label} · Demo talebi</p>
					))}
				</section>
			)}
			<Nav />
		</main>
	);
}
export default function Guest() {
	return (
		<MotionConfig reducedMotion="user">
			<div className="mv-guest-bg">
				{location.pathname === "/reserve" ? (
					<Reserve />
				) : location.pathname.endsWith("/menu") ? (
					<Menu />
				) : (
					<DigitalTable />
				)}
			</div>
		</MotionConfig>
	);
}
