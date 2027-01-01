import { api, useApi } from "../../lib/api";
import { no, since } from "../../lib/format";
import { useWorkspace } from "../../lib/session";
import { Button, Empty, Field, PageHead, useAction } from "../../ui/kit";
import { Loaded } from "../../ui/loading";

type Entry = { id: string; name: string; phone: string; guests: number; note: string; created_at: string; suggestions: { table_id: string; number: string; reason: string }[] };
export default function Waitlist() {
	const { base } = useWorkspace();
	const list = useApi<Entry[]>(`${base}/waitlist`, { refetchInterval: 10_000 });
	const add = useAction(({ body }: { body: object; form: HTMLFormElement }) => api(`${base}/waitlist`, { body }), { done: "Grup listeye eklendi", after: (_, { form }) => form.reset() });
	const seat = useAction(({ id, table_id }: { id: string; table_id: string }) => api<{ table_number: string; join_code: string }>(`${base}/waitlist/${id}/seat`, { body: { table_id } }), { done: (r) => `Masa ${no(r.table_number)} açıldı. Misafir kodu ${r.join_code}` });
	const drop = useAction((id: string) => api(`${base}/waitlist/${id}/cancel`, { method: "POST" }), { done: "Grup listeden çıkarıldı" });
	return (
		<>
			<PageHead title="Bekleme listesi" text="Her grup için şu anda uygun masalar otomatik önerilir." />
			<div className="split">
				<section className="panel"><Loaded query={list}>{(rows) => rows.length ? <ul className="wait">{rows.map((w, i) => (
					<li key={w.id}>
						<i className="num">{i + 1}</i>
						<div className="grow"><b>{w.name}, {w.guests} kişi</b><p className="muted">{w.phone}{w.note && `, ${w.note}`}. {since(w.created_at)} bekliyor</p>
							<div className="row">{w.suggestions.length > 0 && <span className="muted">Masaya al:</span>}{w.suggestions.length ? w.suggestions.map((s, n) => <Button key={s.table_id} className="small" tone={n ? "plain" : "primary"} title={s.reason} busy={seat.isPending} onClick={() => seat.mutate({ id: w.id, table_id: s.table_id })}>Masa {no(s.number)}</Button>) : <span className="muted">Şu anda uygun masa yok</span>}</div>
						</div>
						<Button className="small" onClick={() => drop.mutate(w.id)}>Listeden çıkar</Button>
					</li>
				))}</ul> : <Empty title="Bekleyen grup yok" text="Salon doluyken gelen misafirleri buraya ekleyin." />}</Loaded></section>
				<form className="panel form" onSubmit={(e) => { e.preventDefault(); const form = e.currentTarget; const f = Object.fromEntries(new FormData(form)); add.mutate({ form, body: { ...f, guests: Number(f.guests) } }); }}>
					<h2>Grup ekle</h2>
					<Field label="Misafir adı" name="name" minLength={2} maxLength={100} required />
					<Field label="Telefon" name="phone" type="tel" minLength={7} maxLength={40} required />
					<Field label="Kişi sayısı" name="guests" type="number" min={1} max={60} defaultValue={2} required />
					<Field label="Not" name="note" maxLength={300} />
					<Button type="submit" tone="primary" busy={add.isPending}>Listeye ekle</Button>
				</form>
			</div>
		</>
	);
}
