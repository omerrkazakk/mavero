import { useMemo, useState } from "react";
import { Link } from "react-router";
import { Accessibility, Printer, QrCode } from "lucide-react";
import { renderSVG } from "uqr";
import { useApi } from "../../lib/api";
import { no } from "../../lib/format";
import { useWorkspace } from "../../lib/session";
import type { Table } from "../../lib/types";
import { Button, Dialog, Empty, PageHead, Status } from "../../ui/kit";
import { Loaded } from "../../ui/loading";
import { STATE } from "./LiveFloor";
import { useLive } from "./Shell";

const SHAPE: Record<string, string> = { round: "Yuvarlak", square: "Kare", rect: "Dikdörtgen" };
function Code({ table }: { table: Table }) {
	const url = `${location.origin}/t/${table.qr_code}`;
	const svg = useMemo(() => `data:image/svg+xml,${encodeURIComponent(renderSVG(url, { border: 1 }))}`, [url]);
	return <figure className="qr"><img src={svg} alt={`Masa ${no(table.number)} QR kodu`} width={220} height={220} /><figcaption><b>Masa {no(table.number)}</b></figcaption></figure>;
}
export default function Tables() {
	const { base, place } = useWorkspace();
	const tables = useApi<Table[]>(`${base}/tables`);
	const live = useLive();
	const [shown, show] = useState<Table | "all" | null>(null);
	const local = ["localhost", "127.0.0.1"].includes(location.hostname);
	return (
		<>
			<PageHead title="Masalar" text="Yayındaki masalar. Numara, kapasite ve konum tasarım stüdyosundan değiştirilir.">
				{!!tables.data?.length && <Button onClick={() => show("all")}><QrCode size={17} />Tüm QR kodları</Button>}
				<Link className="btn primary" to="/studio/tasarim">Masaları düzenle</Link>
			</PageHead>
			<section className="panel"><Loaded query={tables} rows={8}>{(rows) => rows.length ? (
				<div className="scroll-x"><table className="list">
					<thead><tr><th>Masa</th><th>Konum</th><th>Kapasite</th><th>Şu an</th><th><span className="sr">İşlemler</span></th></tr></thead>
					<tbody>{rows.map((t) => { const s = live.data?.tables[t.id]?.state; return (
						<tr key={t.id}>
							<td><b>Masa {no(t.number)}</b><small>{SHAPE[t.shape]}</small></td>
							<td>{t.hall_name}<small>{t.zone_name || "Bölge atanmadı"}</small></td>
							<td>{t.capacity} kişi{t.accessible && <small><Accessibility size={14} /> Erişilebilir</small>}{t.capacity !== t.own_capacity && !t.merged_into_id && <small>Birleşik masa</small>}</td>
							<td>{s && <Status value={s} label={STATE[s]} />}</td>
							<td><div className="row"><Link className="btn small" to={`/studio/canli?masa=${t.id}`}>Planda göster</Link><Button className="small" onClick={() => show(t)}><QrCode size={15} />QR</Button></div></td>
						</tr>
					); })}</tbody>
				</table></div>
			) : <Empty title="Yayında masa yok" text="Tasarım stüdyosunda masaları yerleştirip planı yayınlayın."><Link className="btn primary" to="/studio/tasarim">Tasarım stüdyosunu aç</Link></Empty>}</Loaded></section>
			{shown && <Dialog wide={shown === "all"} title={shown === "all" ? `${place.restaurant_name} QR kodları` : `Masa ${no(shown.number)} QR kodu`} onClose={() => show(null)}>
				{local && <p className="lock">Bu bilgisayarda açtığınız için kodlar yerel adresi gösteriyor. Telefonlarda çalışması için Mavero'yu ağdan erişilen bir adreste yayınlayıp kodları oradan yazdırın.</p>}
				<div className="qrs">{(shown === "all" ? tables.data ?? [] : [shown]).filter((t) => t.active).map((t) => <Code key={t.id} table={t} />)}</div>
				<p className="muted">Misafir kodu okutur, masa açılınca ekibin verdiği dört haneli kodla oturuma katılır.</p>
				<footer><Button tone="primary" onClick={() => window.print()}><Printer size={17} />Yazdır</Button></footer>
			</Dialog>}
		</>
	);
}
