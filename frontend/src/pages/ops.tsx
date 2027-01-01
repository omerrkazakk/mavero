import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, NavLink, useSearchParams } from "react-router";
import { ArrowLeft, Check, Minus, Plus, X } from "lucide-react";
import { api, useApi } from "../lib/api";
import { METHOD, money, no, ORDER, REQUEST, since } from "../lib/format";
import { useWorkspace, WorkspaceGate } from "../lib/session";
import type { Live, MenuCategory, Order, Tab } from "../lib/types";
import { Brand, Button, Confirm, Empty, Field, Status, useAction } from "../ui/kit";
import { Loaded } from "../ui/loading";
import "../styles/ops.css";

const SCREENS = [["/servis", "Servis", "service"], ["/mutfak", "Mutfak", "kitchen"], ["/kasa", "Kasa", "cash"]] as const;
function Frame({ need, title, children }: { need: string; title: string; children: ReactNode }) {
	return <WorkspaceGate><Screen need={need} title={title}>{children}</Screen></WorkspaceGate>;
}
function Screen({ need, title, children }: { need: string; title: string; children: ReactNode }) {
	const { place, can, user } = useWorkspace();
	const [, tick] = useState(0);
	useEffect(() => { document.title = `${title} | ${place.restaurant_name}`; const t = setInterval(() => tick((n) => n + 1), 20_000); return () => clearInterval(t); }, [title, place.restaurant_name]);
	return (
		<div className="ops dark">
			<header>
				<Brand to="/studio" />
				<p><b>{place.restaurant_name}</b><span>{place.branch_name}</span></p>
				<nav>{SCREENS.filter((s) => can(s[2])).map(([to, label]) => <NavLink key={to} to={to}>{label}</NavLink>)}</nav>
				<span className="who">{user.name}</span>
				<Link className="btn" to="/studio/canli"><ArrowLeft size={17} /><span>Panel</span></Link>
			</header>
			{can(need) ? children : <Empty title="Bu ekran rolünüze açık değil" text={`${place.role_name} rolüyle giriş yaptınız. Erişim için işletme yöneticinize başvurun.`}><Link className="btn" to="/studio">Panele dön</Link></Empty>}
		</div>
	);
}
const useTabs = () => { const { base } = useWorkspace(); return useApi<Tab[]>(`${base}/sessions`, { refetchInterval: 4000 }); };
const useFloor = () => { const { base } = useWorkspace(); return useApi<Live>(`${base}/live`, { refetchInterval: 6000 }); };
function useSelected() { const [q, set] = useSearchParams(); return [q.get("masa"), (id: string | null) => set(id ? { masa: id } : {}, { replace: true })] as const; }

/* --- Servis --- */
export const Service = () => <Frame need="service" title="Servis"><Waiter /></Frame>;
function Waiter() {
	const { base } = useWorkspace();
	const live = useFloor();
	const tabs = useTabs();
	const tables = useApi<{ id: string; number: string; hall_name: string; capacity: number; active: boolean; merged_into_id: string | null }[]>(`${base}/tables`);
	const [id, select] = useSelected();
	const tab = tabs.data?.find((t) => t.table_id === id);
	const table = tables.data?.find((t) => t.id === id);
	const halls = [...new Set(tables.data?.map((t) => t.hall_name))];
	return (
		<main className={`service ${table ? "has-tab" : ""}`}>
			<section className="tables">
				<Loaded query={tables} rows={4} height={90}>{(list) => list.length ? <>{halls.map((h) => <div key={h}><h2>{h}</h2><div>{list.filter((t) => t.hall_name === h && t.active && !t.merged_into_id).map((t) => {
					const open = tabs.data?.find((x) => x.table_id === t.id);
					const ready = open?.orders.some((o) => o.status === "ready");
					const state = live.data?.tables[t.id]?.state ?? "free";
					return <button type="button" key={t.id} aria-pressed={t.id === id} className={`${open ? "occupied" : state} ${open?.requests.length || ready ? "call" : ""}`} onClick={() => select(t.id)}><b>{no(t.number)}</b><span>{open ? (open.requests[0] ? REQUEST[open.requests[0].kind] : ready ? "Sipariş hazır" : `${open.guests} kişi, ${since(open.opened_at)}`) : state === "reserved" ? "Rezervasyon" : `${t.capacity} kişilik`}</span></button>;
				})}</div></div>)}</> : <Empty title="Yayında masa yok" text="Masalar tasarım stüdyosundan yayınlandığında burada görünür." />}</Loaded>
			</section>
			{table && <aside className="ticket">
				<div className="row"><h1 className="grow">Masa {no(table.number)}</h1><button type="button" className="icon" aria-label="Kapat" onClick={() => select(null)}><X /></button></div>
				{tab ? <OpenTab key={tab.id} tab={tab} onClosed={() => select(null)} /> : <OpenTable key={table.id} id={table.id} capacity={table.capacity} />}
			</aside>}
		</main>
	);
}
function OpenTable({ id, capacity }: { id: string; capacity: number }) {
	const { base } = useWorkspace();
	const [guests, set] = useState(Math.min(2, capacity));
	const open = useAction(() => api<{ join_code: string }>(`${base}/tables/${id}/open`, { body: { guests } }), { done: (r) => `Masa açıldı. Misafir kodu ${r.join_code}` });
	return <div className="start"><p>Kaç kişi oturuyor?</p><Count value={guests} onChange={set} min={1} max={60} /><Button tone="primary" busy={open.isPending} onClick={() => open.mutate()}>Masayı aç</Button></div>;
}
const Count = ({ value, onChange, min = 0, max = 50 }: { value: number; onChange: (n: number) => void; min?: number; max?: number }) => <div className="count"><button type="button" aria-label="Azalt" disabled={value <= min} onClick={() => onChange(value - 1)}><Minus size={18} /></button><b className="num">{value}</b><button type="button" aria-label="Artır" disabled={value >= max} onClick={() => onChange(value + 1)}><Plus size={18} /></button></div>;
function Lines({ orders }: { orders: Order[] }) {
	const { base, place, can } = useWorkspace();
	const serve = useAction((id: string) => api(`${base}/orders/${id}/status`, { body: { status: "served" } }));
	return <ul className="tab-orders">{orders.map((o) => <li key={o.id} className={o.status === "cancelled" ? "off" : ""}>
		<div className="row"><b>#{o.number}</b><Status value={o.status} label={ORDER[o.status]} /><span className="grow muted">{since(o.created_at)}</span>{o.status === "ready" && can("service") && <Button className="small" tone="primary" onClick={() => serve.mutate(o.id)}><Check size={16} />Servis edildi</Button>}</div>
		{o.lines.map((l, i) => <p key={i}><span>{l.quantity} {l.name}</span><span className="num">{money(l.total, place.currency)}</span></p>)}
		{o.note && <p className="note">{o.note}</p>}
	</li>)}</ul>;
}
function OpenTab({ tab, onClosed }: { tab: Tab; onClosed: () => void }) {
	const { base, place } = useWorkspace();
	const menu = useApi<MenuCategory[]>(`${base}/menu`, { staleTime: 30_000 });
	const [adding, add] = useState(false);
	const [cat, setCat] = useState("");
	const [cart, set] = useState<Record<string, number>>({});
	const [note, setNote] = useState("");
	const key = useRef(crypto.randomUUID());
	const items = (menu.data ?? []).flatMap((c) => c.items);
	const chosen = items.filter((i) => cart[i.id]);
	const send = useAction(() => api(`${base}/sessions/${tab.id}/orders`, { body: { lines: chosen.map((i) => ({ item_id: i.id, quantity: cart[i.id] })), note, key: key.current } }), { done: "Sipariş mutfağa iletildi", after: () => { set({}); setNote(""); add(false); key.current = crypto.randomUUID(); } });
	const done = useAction((id: string) => api(`${base}/requests/${id}/done`, { method: "POST" }));
	const close = useAction(() => api(`${base}/sessions/${tab.id}/close`, { method: "POST" }), { done: "Masa kapatıldı", after: onClosed });
	const shown = menu.data?.find((c) => c.id === cat) ?? menu.data?.[0];
	return <>
		<p className="code">Misafir kodu <b className="num">{tab.join_code}</b><span>{tab.guests} kişi, {since(tab.opened_at)}</span></p>
		{tab.requests.map((r) => <div className="ask" key={r.id}><b>{REQUEST[r.kind]}</b><span>{since(r.created_at)}</span><Button className="small" onClick={() => done.mutate(r.id)}>Tamamlandı</Button></div>)}
		{adding ? <div className="adder">
			<div className="cats">{menu.data?.map((c) => <button type="button" key={c.id} aria-pressed={c.id === shown?.id} onClick={() => setCat(c.id)}>{c.name}</button>)}</div>
			<ul>{shown?.items.map((i) => <li key={i.id} className={i.available ? "" : "off"}><span>{i.name}<small className="num">{i.available ? money(i.price, place.currency) : "Tükendi"}</small></span>{i.available && <Count value={cart[i.id] ?? 0} onChange={(n) => set({ ...cart, [i.id]: n })} />}</li>)}</ul>
			<Field label="Mutfağa not" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
			<div className="row"><Button onClick={() => add(false)}>Vazgeç</Button><Button tone="primary" className="grow" disabled={!chosen.length} busy={send.isPending} onClick={() => send.mutate()}>Mutfağa gönder{chosen.length > 0 && `, ${money(chosen.reduce((s, i) => s + Number(i.price) * cart[i.id], 0), place.currency)}`}</Button></div>
		</div> : <>
			<Button tone="primary" onClick={() => add(true)}><Plus size={18} />Sipariş ekle</Button>
			<Lines orders={tab.orders} />
			<p className="due"><span>Kalan hesap</span><b className="num">{money(tab.due, place.currency)}</b></p>
			{Number(tab.due) === 0 && <Button busy={close.isPending} onClick={() => close.mutate()}>Masayı kapat</Button>}
		</>}
	</>;
}

/* --- Mutfak --- */
export const Kitchen = () => <Frame need="kitchen" title="Mutfak"><Pass /></Frame>;
function Pass() {
	const { base } = useWorkspace();
	const orders = useApi<Order[]>(`${base}/orders?open_only=true`, { refetchInterval: 4000 });
	const step = useAction(({ id, status }: { id: string; status: string }) => api(`${base}/orders/${id}/status`, { body: { status } }));
	return <main className="kitchen">{([["received", "Yeni", "preparing", "Hazırlamaya başla"], ["preparing", "Hazırlanıyor", "ready", "Hazır"], ["ready", "Servis bekliyor", "", ""]] as const).map(([status, title, next, action]) => {
		const list = (orders.data ?? []).filter((o) => o.status === status).sort((a, b) => a.number - b.number);
		return <section key={status}><h1>{title}<span className="num">{list.length}</span></h1>{orders.data ? list.length ? list.map((o) => {
			const late = status !== "ready" && Date.now() - Date.parse(o.created_at) > 20 * 60_000;
			return <article key={o.id} className={late ? "late" : ""}><header><b>Masa {no(o.table_number)}</b><span>#{o.number}</span><time className="num">{since(o.created_at)}</time></header><ul>{o.lines.map((l, i) => <li key={i}><b className="num">{l.quantity}</b>{l.name}</li>)}</ul>{o.note && <p className="note">{o.note}</p>}{next && <Button tone={next === "ready" ? "primary" : "plain"} disabled={step.isPending} onClick={() => step.mutate({ id: o.id, status: next })}>{action}</Button>}</article>;
		}) : <p className="muted">{status === "received" ? "Yeni sipariş gelince burada görünür." : "Sipariş yok."}</p> : <Loaded query={orders}>{() => null}</Loaded>}</section>;
	})}</main>;
}

/* --- Kasa --- */
export const Cashier = () => <Frame need="cash" title="Kasa"><Till /></Frame>;
function Till() {
	const tabs = useTabs();
	const { place } = useWorkspace();
	const [id, select] = useSelected();
	const tab = tabs.data?.find((t) => t.table_id === id);
	const sorted = useMemo(() => [...(tabs.data ?? [])].sort((a, b) => Number(b.requests.some((r) => r.kind === "bill")) - Number(a.requests.some((r) => r.kind === "bill"))), [tabs.data]);
	return <main className={`till ${tab ? "has-tab" : ""}`}>
		<section><h1>Açık adisyonlar</h1><Loaded query={tabs}>{() => sorted.length ? <ul>{sorted.map((t) => <li key={t.id}><button type="button" aria-pressed={t.id === tab?.id} onClick={() => select(t.table_id)}><b>Masa {no(t.table_number)}</b><span>{t.requests.some((r) => r.kind === "bill") ? <Status value="seated" label="Hesap istiyor" /> : `${t.guests} kişi, ${since(t.opened_at)}`}</span><strong className="num">{money(t.due, place.currency)}</strong></button></li>)}</ul> : <Empty title="Açık adisyon yok" text="Servis ekranında açılan masalar burada listelenir." />}</Loaded></section>
		{tab ? <Checkout key={tab.id} tab={tab} onClosed={() => select(null)} /> : !!sorted.length && <p className="muted pick">Ödeme almak için bir masa seçin.</p>}
	</main>;
}
function Checkout({ tab, onClosed }: { tab: Tab; onClosed: () => void }) {
	const { base, place } = useWorkspace();
	const cash = (v: string | number) => money(v, place.currency);
	const [amount, set] = useState("");
	const [method, setMethod] = useState("card");
	const [sure, ask] = useState(false);
	const value = amount.replace(",", ".") || tab.due;
	const due = Number(tab.due);
	const pay = useAction(() => api(`${base}/sessions/${tab.id}/payments`, { body: { method, amount: value } }), { done: "Ödeme kaydedildi", after: () => { set(""); ask(false); } });
	const close = useAction(() => api(`${base}/sessions/${tab.id}/close`, { method: "POST" }), { done: "Adisyon kapatıldı, masa boşaldı", after: onClosed });
	const valid = Number(value) > 0 && Number(value) <= due;
	return <aside className="ticket">
		<div className="row"><h1 className="grow">Masa {no(tab.table_number)}</h1><button type="button" className="icon" aria-label="Kapat" onClick={onClosed}><X /></button></div>
		<Lines orders={tab.orders} />
		<dl className="facts"><div><dt>Toplam</dt><dd className="num">{cash(tab.total)}</dd></div>{tab.payments.map((p) => <div key={p.id}><dt>{METHOD[p.method]}</dt><dd className="num">{cash(p.amount)}</dd></div>)}</dl>
		<p className="due"><span>Kalan</span><b className="num">{cash(tab.due)}</b></p>
		{due > 0 ? <form className="form" onSubmit={(e) => { e.preventDefault(); ask(true); }}>
			<div className="segment methods">{Object.entries(METHOD).map(([k, l]) => <button type="button" key={k} aria-pressed={method === k} onClick={() => setMethod(k)}>{l}</button>)}</div>
			<Field label="Tutar" inputMode="decimal" placeholder={tab.due} value={amount} onChange={(e) => set(e.target.value)} hint="Boş bırakırsanız kalanın tamamı alınır. Bölmek için tutarı yazın." />
			<div className="row">{[2, 3, 4].map((n) => <Button key={n} className="small" onClick={() => set((Math.ceil((due / n) * 100) / 100).toFixed(2))}>{n}'e böl</Button>)}</div>
			<Button type="submit" tone="primary" disabled={!valid}>{valid ? `${cash(value)} ödeme kaydet` : "Geçerli bir tutar girin"}</Button>
			<p className="muted">Mavero kart çekmez; tahsilatı POS cihazınızdan yapıp burada kaydedin.</p>
		</form> : <Button tone="primary" busy={close.isPending} onClick={() => close.mutate()}>Adisyonu kapat</Button>}
		{sure && <Confirm title={`${cash(value)} kaydedilsin mi?`} text={`Masa ${no(tab.table_number)}, ${METHOD[method].toLocaleLowerCase("tr")}. Tahsilatın alındığından emin olun; kayıt sonradan silinemez.`} action="Ödemeyi kaydet" busy={pay.isPending} onYes={() => pay.mutate()} onClose={() => ask(false)} />}
	</aside>;
}
