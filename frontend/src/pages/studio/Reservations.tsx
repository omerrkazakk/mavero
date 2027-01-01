import { useState } from "react";
import { useSearchParams } from "react-router";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { api, useApi } from "../../lib/api";
import { addDays, clock, dayKey, fromDay, longDay, no, STATUS } from "../../lib/format";
import { useWorkspace } from "../../lib/session";
import type { Reservation } from "../../lib/types";
import { Button, Confirm, Dialog, Empty, PageHead, Status, useAction } from "../../ui/kit";
import { Loaded } from "../../ui/loading";
import { BookingDialog } from "./BookingDialog";

const EVENTS: Record<string, string> = { created: "Oluşturuldu", updated: "Düzenlendi", cancelled: "İptal edildi", no_show: "Gelmedi olarak işaretlendi", seated: "Masaya alındı", completed: "Tamamlandı" };
function Details({ row, onClose }: { row: Reservation; onClose: () => void }) {
	const { base, place } = useWorkspace();
	const events = useApi<{ event: string; at: string; by: string }[]>(`${base}/reservations/${row.id}/events`);
	const tz = place.timezone;
	return (
		<Dialog title={row.name} onClose={onClose}>
			<dl className="facts">
				<div><dt>Zaman</dt><dd>{longDay(row.starts_at, tz)}, {clock(row.starts_at, tz)} – {clock(row.ends_at, tz)}</dd></div>
				<div><dt>Masa</dt><dd>{no(row.table_number)}, {row.guests} kişi</dd></div>
				<div><dt>Telefon</dt><dd><a href={`tel:${row.phone}`}>{row.phone}</a></dd></div>
				{row.email && <div><dt>E-posta</dt><dd>{row.email}</dd></div>}
				{row.note && <div><dt>Not</dt><dd>{row.note}</dd></div>}
				<div><dt>Kaynak</dt><dd>{row.source === "online" ? "Misafir sayfası" : "Ekip"}</dd></div>
			</dl>
			<h3>Geçmiş</h3>
			<Loaded query={events}>{(list) => <ul className="lines">{list.map((e) => <li key={e.at + e.event}><b className="num">{clock(e.at, tz)}</b><span>{EVENTS[e.event] ?? e.event}<small>{e.by}, {longDay(e.at, tz)}</small></span></li>)}</ul>}</Loaded>
		</Dialog>
	);
}
export default function Reservations() {
	const { base, place } = useWorkspace();
	const tz = place.timezone;
	const [query, setQuery] = useSearchParams();
	const today = dayKey(new Date(), tz);
	const day = /^\d{4}-\d\d-\d\d$/.test(query.get("gun") ?? "") ? (query.get("gun") as string) : today;
	const status = query.get("durum") ?? "";
	const list = useApi<Reservation[]>(`${base}/reservations?day=${day}${status && `&status=${status}`}`, { refetchInterval: 15_000, placeholderData: (o) => o });
	const [dialog, open] = useState<{ edit?: Reservation; view?: Reservation; cancel?: Reservation } | null>(null);
	const go = (patch: Record<string, string>) => setQuery((q) => { for (const [k, v] of Object.entries(patch)) v ? q.set(k, v) : q.delete(k); return q; }, { replace: true });
	const act = useAction(({ id, verb }: { id: string; verb: "seat" | "cancel" | "no-show" }) => api<Reservation & { join_code?: string }>(`${base}/reservations/${id}/${verb}`, { method: "POST" }), {
		done: (r) => r.join_code ? `Masa ${no(r.table_number)} açıldı. Misafir kodu ${r.join_code}` : r.status === "cancelled" ? "Rezervasyon iptal edildi, masa yeniden uygun" : "Gelmedi olarak işaretlendi",
		after: () => open(null),
	});
	return (
		<>
			<PageHead title="Rezervasyonlar" text={longDay(fromDay(day), "UTC")}>
				<Button aria-label="Önceki gün" onClick={() => go({ gun: addDays(day, -1) })}><ChevronLeft size={18} /></Button>
				<input className="control" type="date" aria-label="Gün" value={day} onChange={(e) => e.target.value && go({ gun: e.target.value })} />
				<Button aria-label="Sonraki gün" onClick={() => go({ gun: addDays(day, 1) })}><ChevronRight size={18} /></Button>
				{day !== today && <Button onClick={() => go({ gun: "" })}>Bugün</Button>}
				<select className="control" aria-label="Durum" value={status} onChange={(e) => go({ durum: e.target.value })}><option value="">Tüm durumlar</option>{Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
				<Button tone="primary" onClick={() => open({})}><Plus size={17} />Rezervasyon oluştur</Button>
			</PageHead>
			<section className="panel">
				<Loaded query={list} rows={7}>{(rows) => rows.length ? (
					<div className="scroll-x"><table className="list">
						<thead><tr><th>Saat</th><th>Misafir</th><th>Masa</th><th>Durum</th><th><span className="sr">İşlemler</span></th></tr></thead>
						<tbody>{rows.map((r) => (
							<tr key={r.id}>
								<td className="num"><b>{clock(r.starts_at, tz)}</b><small>{clock(r.ends_at, tz)}</small></td>
								<td><button type="button" className="linklike" onClick={() => open({ view: r })}>{r.name}</button><small>{r.phone}{r.note && `, ${r.note}`}</small></td>
								<td>Masa {no(r.table_number)}<small>{r.guests} kişi</small></td>
								<td><Status value={r.status} label={STATUS[r.status]} /></td>
								<td><div className="row">{r.status === "confirmed" && <>
									{Date.parse(r.starts_at) - Date.now() < 7_200_000 && <Button className="small" tone="primary" onClick={() => act.mutate({ id: r.id, verb: "seat" })}>Masaya al</Button>}
									{Date.parse(r.starts_at) < Date.now() && <Button className="small" onClick={() => act.mutate({ id: r.id, verb: "no-show" })}>Gelmedi</Button>}
									<Button className="small" onClick={() => open({ edit: r })}>Düzenle</Button>
									<Button className="small" tone="danger" onClick={() => open({ cancel: r })}>İptal et</Button>
								</>}</div></td>
							</tr>
						))}</tbody>
					</table></div>
				) : <Empty title="Bu günde rezervasyon yok" text="Yeni bir kayıt oluşturabilir veya başka bir güne bakabilirsiniz." />}</Loaded>
			</section>
			{dialog?.view && <Details row={dialog.view} onClose={() => open(null)} />}
			{dialog?.cancel && <Confirm title="Rezervasyon iptal edilsin mi?" text={`${dialog.cancel.name}, ${clock(dialog.cancel.starts_at, tz)}, masa ${no(dialog.cancel.table_number)}. Masa bu saat için yeniden açılır. Misafire otomatik bildirim gönderilmez.`} action="İptal et" busy={act.isPending} onYes={() => act.mutate({ id: (dialog.cancel as Reservation).id, verb: "cancel" })} onClose={() => open(null)} />}
			{dialog && !dialog.view && !dialog.cancel && <BookingDialog existing={dialog.edit} day={day} onClose={() => open(null)} />}
		</>
	);
}
