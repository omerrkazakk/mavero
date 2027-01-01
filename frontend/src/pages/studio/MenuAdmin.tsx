import { useState } from "react";
import { Box, ExternalLink, Pencil, Plus } from "lucide-react";
import { api, useApi } from "../../lib/api";
import { money } from "../../lib/format";
import { useWorkspace } from "../../lib/session";
import type { MenuCategory, MenuItem } from "../../lib/types";
import { Area, Button, Dialog, Empty, Field, PageHead, Select, Toggle, useAction } from "../../ui/kit";
import { Loaded } from "../../ui/loading";
import { Upload } from "../../ui/Upload";

const both = { refresh: ["restaurants", "branches"] };
function CategoryDialog({ root, category, onClose }: { root: string; category?: MenuCategory; onClose: () => void }) {
	const save = useAction((body: object) => api(`${root}/categories${category ? `/${category.id}` : ""}`, { method: category ? "PUT" : "POST", body }), { ...both, done: "Kategori kaydedildi", after: onClose });
	const drop = useAction(() => api(`${root}/categories/${category?.id}`, { method: "DELETE" }), { ...both, done: "Kategori kaldırıldı", after: onClose });
	return <Dialog title={category ? "Kategoriyi düzenle" : "Kategori ekle"} onClose={onClose}><form className="form" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); save.mutate({ name: f.get("name"), sort: Number(f.get("sort")) }); }}>
		<Field label="Kategori adı" name="name" defaultValue={category?.name} minLength={2} maxLength={100} required autoFocus />
		<Field label="Menüdeki sırası" name="sort" type="number" min={0} max={999} defaultValue={category?.sort ?? 0} required />
		<div className="row end">{category && <Button tone="danger" busy={drop.isPending} onClick={() => drop.mutate()}>Kategoriyi kaldır</Button>}<Button type="submit" tone="primary" busy={save.isPending}>Kaydet</Button></div>
	</form></Dialog>;
}
function ItemDialog({ root, item, categories, category, onClose }: { root: string; item?: MenuItem; categories: MenuCategory[]; category: string; onClose: () => void }) {
	const { place } = useWorkspace();
	const [media, set] = useState({ image_url: item?.image_url ?? "", model_url: item?.model_url ?? "", available: item?.available ?? true });
	const save = useAction((body: object) => api(`${root}/items${item ? `/${item.id}` : ""}`, { method: item ? "PUT" : "POST", body }), { ...both, done: "Ürün kaydedildi", after: onClose });
	const drop = useAction(() => api(`${root}/items/${item?.id}`, { method: "DELETE" }), { ...both, done: "Ürün menüden kaldırıldı", after: onClose });
	return <Dialog wide title={item ? "Ürünü düzenle" : "Ürün ekle"} onClose={onClose}><form className="form" onSubmit={(e) => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.currentTarget)); save.mutate({ ...f, sort: Number(f.sort), price: String(f.price).replace(",", "."), ...media }); }}>
		<div className="cols"><Field label="Ürün adı" name="name" defaultValue={item?.name} minLength={2} maxLength={100} required autoFocus /><Select label="Kategori" name="category_id" defaultValue={item?.category_id ?? category}>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></div>
		<Area label="Açıklama" name="description" maxLength={600} defaultValue={item?.description} />
		<div className="cols"><Field label={`Fiyat (${place.currency})`} name="price" inputMode="decimal" pattern="\d{1,8}([.,]\d{1,2})?" title="Örneğin 420 veya 420,50" defaultValue={item?.price.replace(".00", "")} required /><Field label="Alerjenler" name="allergens" maxLength={200} defaultValue={item?.allergens} /><Field label="Sıra" name="sort" type="number" min={0} max={999} defaultValue={item?.sort ?? 0} required /></div>
		<div className="cols"><Upload label="Fotoğraf" hint="PNG, JPG veya WebP, en fazla 4 MB" value={media.image_url} restaurant={place.restaurant_id} onChange={(image_url) => set((m) => ({ ...m, image_url }))} /><Upload model label="3D model" hint="GLB, en fazla 15 MB. Boş bırakılabilir." value={media.model_url} restaurant={place.restaurant_id} onChange={(model_url) => set((m) => ({ ...m, model_url }))} /></div>
		<Toggle label="Siparişe açık" checked={media.available} onChange={(available) => set({ ...media, available })} />
		<div className="row end">{item && <Button tone="danger" busy={drop.isPending} onClick={() => drop.mutate()}>Menüden kaldır</Button>}<Button type="submit" tone="primary" busy={save.isPending}>Ürünü kaydet</Button></div>
	</form></Dialog>;
}
export default function MenuAdmin() {
	const { place } = useWorkspace();
	const root = `/restaurants/${place.restaurant_id}`;
	const menu = useApi<MenuCategory[]>(`${root}/menu`);
	const [cat, editCat] = useState<MenuCategory | "new" | null>(null);
	const [item, editItem] = useState<{ item?: MenuItem; category: string } | null>(null);
	const flip = useAction((i: MenuItem) => { const { id, ...body } = i; return api(`${root}/items/${id}`, { method: "PUT", body: { ...body, available: !i.available } }); }, both);
	return (
		<>
			<PageHead title="Menü" text="Değişiklikler misafir menüsünde ve servis ekranında hemen görünür.">
				<a className="btn" href={`/r/${place.slug}/menu`} target="_blank" rel="noreferrer"><ExternalLink size={16} />Misafir menüsü</a>
				<Button onClick={() => editCat("new")}><Plus size={17} />Kategori ekle</Button>
				{!!menu.data?.length && <Button tone="primary" onClick={() => editItem({ category: menu.data[0].id })}><Plus size={17} />Ürün ekle</Button>}
			</PageHead>
			<Loaded query={menu} rows={4} height={130}>{(cats) => cats.length ? <>{cats.map((c) => (
				<section className="panel menu-block" key={c.id}>
					<div className="bar"><h2>{c.name}</h2><Button className="small" onClick={() => editCat(c)}><Pencil size={15} />Düzenle</Button><Button className="small" onClick={() => editItem({ category: c.id })}><Plus size={15} />Ürün</Button></div>
					{c.items.length ? <ul>{c.items.map((i) => (
						<li key={i.id} className={i.available ? "" : "off"}>
							{i.image_url ? <img src={i.image_url} alt="" loading="lazy" /> : <span className="noimg" />}
							<button type="button" className="grow" onClick={() => editItem({ item: i, category: c.id })}><b>{i.name}</b><small>{i.description}</small></button>
							{i.model_url && <span className="has3d" title="3D modeli var"><Box size={17} /></span>}
							<b className="num">{money(i.price, place.currency)}</b>
							<Toggle label={i.available ? "Satışta" : "Tükendi"} checked={i.available} onChange={() => flip.mutate(i)} />
						</li>
					))}</ul> : <p className="muted">Bu kategoride ürün yok.</p>}
				</section>
			))}</> : <section className="panel"><Empty title="Menünüz henüz boş" text="Önce bir kategori oluşturun, ardından ürünlerinizi ekleyin."><Button tone="primary" onClick={() => editCat("new")}>Kategori ekle</Button></Empty></section>}</Loaded>
			{cat && <CategoryDialog root={root} category={cat === "new" ? undefined : cat} onClose={() => editCat(null)} />}
			{item && <ItemDialog root={root} item={item.item} category={item.category} categories={menu.data ?? []} onClose={() => editItem(null)} />}
		</>
	);
}
