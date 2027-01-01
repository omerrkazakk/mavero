import { useState } from "react";
import { useSearchParams } from "react-router";
import { api, useApi } from "../../lib/api";
import { longDay } from "../../lib/format";
import { useWorkspace } from "../../lib/session";
import { Area, Button, Dialog, Empty, Field, PageHead, useAction } from "../../ui/kit";
import { Loaded } from "../../ui/loading";

type Customer = { id: string; name: string; phone: string; email: string; note: string; visits: number; reservations: number; last_visit: string | null };
export default function Customers() {
	const { base, place } = useWorkspace();
	const [query, setQuery] = useSearchParams();
	const q = query.get("q") ?? "";
	const list = useApi<Customer[]>(`${base}/customers${q && `?q=${encodeURIComponent(q)}`}`, { placeholderData: (o) => o });
	const [row, edit] = useState<Customer | null>(null);
	const save = useAction((body: object) => api(`${base}/customers/${row?.id}`, { method: "PUT", body }), { done: "Müşteri kaydedildi", after: () => edit(null) });
	return (
		<>
			<PageHead title="Müşteriler" text="Rezervasyon yapan misafirler telefon numarasıyla tek kayıtta toplanır."><input className="control" type="search" aria-label="Müşteri ara" placeholder="Ad veya telefon" value={q} onChange={(e) => setQuery(e.target.value ? { q: e.target.value } : {}, { replace: true })} /></PageHead>
			<section className="panel"><Loaded query={list} rows={7}>{(rows) => rows.length ? (
				<div className="scroll-x"><table className="list">
					<thead><tr><th>Müşteri</th><th>Ziyaret</th><th>Son ziyaret</th><th>Not</th><th><span className="sr">İşlemler</span></th></tr></thead>
					<tbody>{rows.map((c) => <tr key={c.id}><td><b>{c.name}</b><small>{c.phone}{c.email && `, ${c.email}`}</small></td><td>{c.visits}<small>{c.reservations} rezervasyon</small></td><td>{c.last_visit ? longDay(c.last_visit, place.timezone) : "Henüz gelmedi"}</td><td>{c.note}</td><td><div className="row"><Button className="small" onClick={() => edit(c)}>Düzenle</Button></div></td></tr>)}</tbody>
				</table></div>
			) : <Empty title={q ? "Eşleşen müşteri yok" : "Henüz müşteri yok"} text={q ? undefined : "İlk rezervasyonla birlikte müşteri kaydı oluşur."} />}</Loaded></section>
			{row && <Dialog title={row.name} onClose={() => edit(null)}><form className="form" onSubmit={(e) => { e.preventDefault(); save.mutate(Object.fromEntries(new FormData(e.currentTarget))); }}>
				<Field label="Ad soyad" name="name" defaultValue={row.name} minLength={2} maxLength={100} required />
				<Field label="E-posta" name="email" type="email" defaultValue={row.email} />
				<Area label="Ekip notu" name="note" defaultValue={row.note} maxLength={2000} />
				<div className="row end"><Button type="submit" tone="primary" busy={save.isPending}>Kaydet</Button></div>
			</form></Dialog>}
		</>
	);
}
