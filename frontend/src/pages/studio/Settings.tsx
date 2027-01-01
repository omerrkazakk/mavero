import { useState } from "react";
import { ExternalLink, Plus } from "lucide-react";
import { api, useApi } from "../../lib/api";
import { useWorkspace } from "../../lib/session";
import { Area, Button, Dialog, Field, PageHead, Select, Toggle, useAction } from "../../ui/kit";
import { Loaded } from "../../ui/loading";
import { Upload } from "../../ui/Upload";

type Branch = { id: string; name: string; address: string; phone: string };
type Values = {
	name: string; slug: string; tagline: string; description: string; phone: string; email: string; logo_url: string; cover_url: string;
	timezone: string; currency: string; language: string; listed: boolean;
	brand: { primary: string; accent: string; theme: string; menu_view: string };
	hours: { open: string; close: string; closed: boolean }[];
	rules: { online_enabled: boolean; duration_minutes: number; buffer_minutes: number; slot_minutes: number; min_notice_minutes: number; max_days_ahead: number; max_guests: number };
	branches: Branch[];
};
const DAYS = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"];
const TABS = [["marka", "Marka"], ["iletisim", "İletişim ve saatler"], ["rezervasyon", "Rezervasyon kuralları"], ["subeler", "Şubeler"], ["hesap", "Hesabım"]] as const;
function BranchDialog({ branch, path, title, onClose }: { branch?: Branch; path: string; title: string; onClose: () => void }) {
	const save = useAction((body: object) => api(path, { method: branch ? "PUT" : "POST", body }), { refresh: ["restaurants", "auth"], done: "Kaydedildi", after: onClose });
	return <Dialog title={title} onClose={onClose}><form className="form" onSubmit={(e) => { e.preventDefault(); save.mutate(Object.fromEntries(new FormData(e.currentTarget))); }}>
		<Field label="Ad" name="name" defaultValue={branch?.name} minLength={2} maxLength={120} required autoFocus />
		<Field label="Adres" name="address" defaultValue={branch?.address} maxLength={300} />
		<Field label="Telefon" name="phone" type="tel" defaultValue={branch?.phone} maxLength={40} />
		<div className="row end"><Button type="submit" tone="primary" busy={save.isPending}>Kaydet</Button></div>
	</form></Dialog>;
}
function Password() {
	const [done, set] = useState(0);
	const save = useAction((body: object) => api("/auth/password", { body }), { refresh: [], done: "Parolanız değişti. Diğer cihazlardaki oturumlar kapatıldı.", after: () => set(done + 1) });
	return <form key={done} className="panel form narrow" onSubmit={(e) => { e.preventDefault(); save.mutate(Object.fromEntries(new FormData(e.currentTarget))); }}>
		<h2>Parolayı değiştir</h2>
		<Field label="Şimdiki parola" name="current" type="password" autoComplete="current-password" required />
		<Field label="Yeni parola" name="new" type="password" autoComplete="new-password" minLength={10} hint="En az 10 karakter" required />
		<div className="row end"><Button type="submit" tone="primary" busy={save.isPending}>Parolayı değiştir</Button></div>
	</form>;
}
function Form({ initial }: { initial: Values }) {
	const { place } = useWorkspace();
	const [v, set] = useState(initial);
	const [tab, go] = useState<(typeof TABS)[number][0]>("marka");
	const [branch, edit] = useState<Branch | "branch" | "restaurant" | null>(null);
	const save = useAction(() => { const { branches, ...body } = v; return api(`/restaurants/${place.restaurant_id}/settings`, { method: "PUT", body }); }, { refresh: ["restaurants", "auth", "public"], done: "Ayarlar kaydedildi" });
	const put = (patch: Partial<Values>) => set((x) => ({ ...x, ...patch }));
	const brand = (patch: Partial<Values["brand"]>) => set((x) => ({ ...x, brand: { ...x.brand, ...patch } }));
	const rule = (patch: Partial<Values["rules"]>) => set((x) => ({ ...x, rules: { ...x.rules, ...patch } }));
	const num = (key: keyof Values["rules"], label: string, min: number, max: number, hint?: string) => <Field label={label} type="number" min={min} max={max} required hint={hint} value={String(v.rules[key])} onChange={(e) => rule({ [key]: Number(e.target.value) })} />;
	return (
		<>
			<PageHead title="Ayarlar" text={`${v.name} markası Mavero'dan bağımsızdır; misafirler yalnızca sizin kimliğinizi görür.`}><a className="btn" href={`/r/${initial.slug}`} target="_blank" rel="noreferrer"><ExternalLink size={16} />Misafir sayfası</a></PageHead>
			<div className="tabs" role="tablist">{TABS.map(([id, l]) => <button type="button" role="tab" key={id} aria-selected={tab === id} onClick={() => go(id)}>{l}</button>)}</div>
			{tab === "hesap" ? <Password /> : tab === "subeler" ? (
				<section className="panel">
					<ul className="lines">{initial.branches.map((b) => <li key={b.id}><span><b>{b.name}</b><small>{[b.address, b.phone].filter(Boolean).join(", ") || "Adres girilmedi"}</small></span><Button className="small" onClick={() => edit(b)}>Düzenle</Button></li>)}</ul>
					<div className="row top"><Button onClick={() => edit("branch")}><Plus size={16} />Şube ekle</Button><Button onClick={() => edit("restaurant")}><Plus size={16} />Aynı işletmeye restoran ekle</Button></div>
				</section>
			) : (
				<form className="settings" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
					{tab === "marka" && <>
						<section className="panel form">
							<div className="cols"><Field label="Restoran adı" value={v.name} minLength={2} maxLength={120} required onChange={(e) => put({ name: e.target.value })} /><Field label="Sayfa adresi" value={v.slug} pattern="[a-z0-9]+(-[a-z0-9]+)*" minLength={2} maxLength={60} title="Küçük harf, rakam ve tire" hint={`${location.host}/r/${v.slug}`} required onChange={(e) => put({ slug: e.target.value })} /></div>
							<Field label="Kısa tanıtım" maxLength={160} value={v.tagline} onChange={(e) => put({ tagline: e.target.value })} />
							<Area label="Açıklama" maxLength={2000} value={v.description} onChange={(e) => put({ description: e.target.value })} />
							<div className="cols"><Upload label="Logo" hint="Kare veya yatay, saydam zeminli PNG önerilir" value={v.logo_url} restaurant={place.restaurant_id} onChange={(logo_url) => put({ logo_url })} /><Upload label="Kapak görseli" hint="Yatay, en az 1600 piksel genişlik önerilir" value={v.cover_url} restaurant={place.restaurant_id} onChange={(cover_url) => put({ cover_url })} /></div>
							<div className="cols"><Field label="Ana renk" type="color" value={v.brand.primary} onChange={(e) => brand({ primary: e.target.value })} /><Field label="Vurgu rengi" type="color" value={v.brand.accent} onChange={(e) => brand({ accent: e.target.value })} /><Select label="Görünüm" value={v.brand.theme} onChange={(e) => brand({ theme: e.target.value })}><option value="light">Açık</option><option value="dark">Koyu</option></Select><Select label="Menü görünümü" value={v.brand.menu_view} onChange={(e) => brand({ menu_view: e.target.value })}><option value="showcase">Büyük fotoğraf</option><option value="list">Liste</option></Select></div>
							<div className="cols"><Select label="Misafir sayfası dili" value={v.language} onChange={(e) => put({ language: e.target.value })}><option value="tr">Türkçe</option><option value="en">English</option></Select><Select label="Para birimi" value={v.currency} onChange={(e) => put({ currency: e.target.value })}><option value="TRY">Türk lirası</option><option value="EUR">Euro</option><option value="USD">ABD doları</option><option value="GBP">İngiliz sterlini</option></Select></div>
							<Toggle label="Mavero restoran listesinde göster" checked={v.listed} onChange={(listed) => put({ listed })} />
						</section>
						<aside className="brand-sample" style={{ background: v.brand.theme === "dark" ? v.brand.primary : "#fbf8f1", color: v.brand.theme === "dark" ? "#f4f0e7" : v.brand.primary }}>
							{v.cover_url ? <img src={v.cover_url} alt="" /> : <div style={{ background: v.brand.primary }} />}
							<h3>{v.name || "Restoran adı"}</h3><p>{v.tagline || "Kısa tanıtımınız burada görünür."}</p><span style={{ background: v.brand.accent }}>{v.language === "tr" ? "Masa ayırt" : "Book a table"}</span>
						</aside>
					</>}
					{tab === "iletisim" && <section className="panel form">
						<div className="cols"><Field label="Telefon" type="tel" maxLength={40} value={v.phone} onChange={(e) => put({ phone: e.target.value })} /><Field label="E-posta" type="email" value={v.email} onChange={(e) => put({ email: e.target.value })} /><Select label="Saat dilimi" value={v.timezone} onChange={(e) => put({ timezone: e.target.value })}>{[...new Set([v.timezone, "Europe/Istanbul", "Europe/London", "Europe/Berlin", "Europe/Paris", "Europe/Athens", "Asia/Dubai", "America/New_York"])].map((z) => <option key={z}>{z}</option>)}</Select></div>
						<h2>Çalışma saatleri</h2>
						<div className="hours">{DAYS.map((d, i) => { const h = v.hours[i]; const edit = (p: Partial<typeof h>) => put({ hours: v.hours.map((x, n) => (n === i ? { ...x, ...p } : x)) }); return <div key={d}><b>{d}</b><Toggle label={h.closed ? "Kapalı" : "Açık"} checked={!h.closed} onChange={(on) => edit({ closed: !on })} />{!h.closed && <><input className="control" type="time" aria-label={`${d} açılış`} required value={h.open} onChange={(e) => edit({ open: e.target.value })} /><input className="control" type="time" aria-label={`${d} kapanış`} required value={h.close} onChange={(e) => edit({ close: e.target.value })} />{h.close <= h.open && <small className="muted">ertesi gün kapanır</small>}</>}</div>; })}</div>
					</section>}
					{tab === "rezervasyon" && <section className="panel form">
						<Toggle label="Misafirler internetten rezervasyon yapabilir" checked={v.rules.online_enabled} onChange={(online_enabled) => rule({ online_enabled })} />
						<div className="cols">{num("duration_minutes", "Masa süresi (dk)", 30, 360)}{num("buffer_minutes", "Hazırlık payı (dk)", 0, 120, "İki rezervasyon arasında boş kalır")}<Select label="Saat aralığı" value={v.rules.slot_minutes} onChange={(e) => rule({ slot_minutes: Number(e.target.value) })}>{[15, 30, 60].map((n) => <option key={n} value={n}>{n} dakika</option>)}</Select></div>
						<div className="cols">{num("min_notice_minutes", "En geç ne kadar önce (dk)", 0, 10080)}{num("max_days_ahead", "En fazla kaç gün sonrası", 1, 365)}{num("max_guests", "İnternetten en fazla kişi", 1, 30)}</div>
					</section>}
					<div className="row end save"><Button type="submit" tone="primary" busy={save.isPending}>Ayarları kaydet</Button></div>
				</form>
			)}
			{branch && (branch === "branch" ? <BranchDialog title="Şube ekle" path={`/restaurants/${place.restaurant_id}/branches`} onClose={() => edit(null)} /> : branch === "restaurant" ? <BranchDialog title="Restoran ekle" path={`/businesses/${place.business_id}/restaurants`} onClose={() => edit(null)} /> : <BranchDialog title="Şubeyi düzenle" branch={branch} path={`/branches/${branch.id}`} onClose={() => edit(null)} />)}
		</>
	);
}
export default function Settings() {
	const { place } = useWorkspace();
	const settings = useApi<Values>(`/restaurants/${place.restaurant_id}/settings`);
	return <Loaded query={settings} rows={6} height={60}>{(v) => <Form initial={v} />}</Loaded>;
}
