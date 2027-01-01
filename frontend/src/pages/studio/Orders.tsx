import { useState } from "react";
import { api, useApi } from "../../lib/api";
import { clock, dayKey, money, no, ORDER } from "../../lib/format";
import { useWorkspace } from "../../lib/session";
import type { Order } from "../../lib/types";
import { Button, Confirm, Empty, PageHead, Status, useAction } from "../../ui/kit";
import { Loaded } from "../../ui/loading";

const NEXT: Record<string, [string, string, string]> = { received: ["preparing", "Hazırlamaya başla", "kitchen"], preparing: ["ready", "Hazır", "kitchen"], ready: ["served", "Servis edildi", "service"] };
export default function Orders() {
	const { base, place, can } = useWorkspace();
	const [day, setDay] = useState(dayKey(new Date(), place.timezone));
	const [openOnly, only] = useState(true);
	const list = useApi<Order[]>(`${base}/orders?${openOnly ? "open_only=true" : `day=${day}`}`, { refetchInterval: 6000, placeholderData: (o) => o });
	const [dropping, drop] = useState<Order | null>(null);
	const step = useAction(({ id, status }: { id: string; status: string }) => api(`${base}/orders/${id}/status`, { body: { status } }), { after: () => drop(null) });
	return (
		<>
			<PageHead title="Siparişler" text="Masadan ve garsondan gelen siparişler aynı listede.">
				<div className="segment"><button type="button" aria-pressed={openOnly} onClick={() => only(true)}>Açık siparişler</button><button type="button" aria-pressed={!openOnly} onClick={() => only(false)}>Güne göre</button></div>
				{!openOnly && <input className="control" type="date" aria-label="Gün" value={day} onChange={(e) => e.target.value && setDay(e.target.value)} />}
			</PageHead>
			<section className="panel"><Loaded query={list} rows={6}>{(rows) => rows.length ? (
				<div className="scroll-x"><table className="list">
					<thead><tr><th>No</th><th>Masa</th><th>Ürünler</th><th>Tutar</th><th>Durum</th><th><span className="sr">İşlemler</span></th></tr></thead>
					<tbody>{rows.map((o) => { const n = NEXT[o.status]; return (
						<tr key={o.id}>
							<td className="num"><b>#{o.number}</b><small>{clock(o.created_at, place.timezone)}</small></td>
							<td>Masa {no(o.table_number)}<small>{o.source === "guest" ? "Misafir" : "Ekip"}</small></td>
							<td>{o.lines.map((l) => `${l.quantity} ${l.name}`).join(", ")}{o.note && <small>{o.note}</small>}</td>
							<td className="num">{money(o.total, place.currency)}</td>
							<td><Status value={o.status} label={ORDER[o.status]} /></td>
							<td><div className="row">{n && can(n[2]) && <Button className="small" onClick={() => step.mutate({ id: o.id, status: n[0] })}>{n[1]}</Button>}{["received", "preparing"].includes(o.status) && can("service") && <Button className="small" tone="danger" onClick={() => drop(o)}>İptal et</Button>}</div></td>
						</tr>
					); })}</tbody>
				</table></div>
			) : <Empty title={openOnly ? "Açık sipariş yok" : "Bu günde sipariş yok"} text="Siparişler servis ekranından veya misafirin masasından gelir." />}</Loaded></section>
			{dropping && <Confirm title={`#${dropping.number} iptal edilsin mi?`} text="Sipariş adisyondan düşer ve mutfak ekranından kalkar." action="Siparişi iptal et" busy={step.isPending} onYes={() => step.mutate({ id: dropping.id, status: "cancelled" })} onClose={() => drop(null)} />}
		</>
	);
}
