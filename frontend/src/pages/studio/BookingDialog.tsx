import { useState } from "react";
import { api } from "../../lib/api";
import { useQuery } from "@tanstack/react-query";
import { clock, dayKey, no } from "../../lib/format";
import { useWorkspace } from "../../lib/session";
import type { Reservation, Table } from "../../lib/types";
import { Area, Button, Dialog, Field, Select, useAction } from "../../ui/kit";
import { useApi } from "../../lib/api";

/** Gelecek ilk yarım saat, restoranın saatinde */
function nextSlot(tz: string) {
	const d = new Date(Math.ceil((Date.now() + 15 * 60_000) / 1_800_000) * 1_800_000);
	return { date: dayKey(d, tz), time: clock(d, tz) };
}
export function BookingDialog({ onClose, tableId, day, existing }: { onClose: () => void; tableId?: string; day?: string; existing?: Reservation }) {
	const { base, place } = useWorkspace();
	const tz = place.timezone;
	const [slot, set] = useState(() => {
		if (existing) return { date: dayKey(existing.starts_at, tz), time: clock(existing.starts_at, tz), guests: existing.guests, duration: (Date.parse(existing.ends_at) - Date.parse(existing.starts_at)) / 60_000 };
		const next = nextSlot(tz);
		return { ...(day && day > next.date ? { date: day, time: "19:00" } : next), guests: 2, duration: 120 };
	});
	const [table, choose] = useState(existing?.table_id ?? tableId ?? "");
	const ready = !!slot.date && !!slot.time && slot.guests > 0;
	const free = useQuery({
		queryKey: ["branches", place.branch_id, "availability", slot],
		queryFn: () => api<{ table_id: string; reason: string }[]>(`${base}/availability`, { body: slot }),
		enabled: ready,
		placeholderData: (old) => old,
	});
	const tables = useApi<Table[]>(`${base}/tables`);
	const open = new Set(free.data?.map((f) => f.table_id));
	if (existing) open.add(existing.table_id);
	const options = (tables.data ?? []).filter((t) => open.has(t.id));
	const picked = open.has(table) ? table : "";
	const wanted = tables.data?.find((t) => t.id === table);
	const save = useAction(
		(body: object) => api<Reservation>(`${base}/reservations${existing ? `/${existing.id}` : ""}`, { method: existing ? "PUT" : "POST", body }),
		{ done: (r) => (existing ? "Rezervasyon güncellendi" : `Masa ${no(r.table_number)} ayrıldı`), after: onClose },
	);
	const change = (patch: Partial<typeof slot>) => set({ ...slot, ...patch });
	return (
		<Dialog title={existing ? "Rezervasyonu düzenle" : "Yeni rezervasyon"} onClose={onClose}>
			<form
				className="form"
				onSubmit={(e) => {
					e.preventDefault();
					save.mutate({ ...slot, table_id: picked, ...Object.fromEntries(new FormData(e.currentTarget)) });
				}}
			>
				<div className="cols">
					<Field label="Tarih" type="date" required value={slot.date} onChange={(e) => change({ date: e.target.value })} />
					<Field label="Saat" type="time" required value={slot.time} onChange={(e) => change({ time: e.target.value })} />
				</div>
				<div className="cols">
					<Field label="Kişi" type="number" min={1} max={60} required value={slot.guests || ""} onChange={(e) => change({ guests: Number(e.target.value) })} />
					<Select label="Süre" value={slot.duration} onChange={(e) => change({ duration: Number(e.target.value) })}>
						{[...new Set([60, 90, 120, 150, 180, 240, slot.duration])].sort((a, b) => a - b).map((m) => <option key={m} value={m}>{m % 60 ? `${Math.floor(m / 60)} saat ${m % 60} dk` : `${m / 60} saat`}</option>)}
					</Select>
				</div>
				<Select label="Masa" required value={picked} onChange={(e) => choose(e.target.value)}>
					<option value="">{free.isPending ? "Uygun masalar aranıyor" : options.length ? "Masa seçin" : "Bu saatte uygun masa yok"}</option>
					{options.map((t) => <option key={t.id} value={t.id}>Masa {no(t.number)}, {t.capacity} kişilik, {t.zone_name || t.hall_name}{free.data?.[0]?.table_id === t.id ? " (önerilen)" : ""}</option>)}
				</Select>
				{wanted && !picked && !free.isFetching && <p className="form-error">Masa {no(wanted.number)} bu saat ve kişi sayısı için uygun değil.</p>}
				<div className="cols">
					<Field label="Misafir adı" name="name" required minLength={2} maxLength={100} defaultValue={existing?.name} />
					<Field label="Telefon" name="phone" type="tel" required minLength={7} maxLength={40} defaultValue={existing?.phone} />
				</div>
				<Area label="Not" name="note" maxLength={500} defaultValue={existing?.note} />
				<footer className="row end">
					<Button onClick={onClose}>Vazgeç</Button>
					<Button type="submit" tone="primary" disabled={!picked} busy={save.isPending}>{existing ? "Değişiklikleri kaydet" : "Rezervasyon oluştur"}</Button>
				</footer>
			</form>
		</Dialog>
	);
}
