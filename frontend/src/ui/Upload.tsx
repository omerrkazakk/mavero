import { useId } from "react";
import { ImagePlus, X } from "lucide-react";
import { api } from "../lib/api";
import { useAction } from "./kit";

/** Görsel veya 3D model yükler; değer sunucudaki dosyanın adresidir. */
export function Upload({ label, hint, value, restaurant, model, onChange }: { label: string; hint?: string; value: string; restaurant: string; model?: boolean; onChange: (url: string) => void }) {
	const id = useId();
	const send = useAction((file: File) => api<{ url: string; mime: string }>(`/restaurants/${restaurant}/media`, { raw: file }), { refresh: [], after: (r) => onChange(r.url) });
	return (
		<div className="upload field">
			<label htmlFor={id}>{label}</label>
			<div className="row">
				{value && !model && <img src={value} alt="" />}
				{value && model && <span className="muted">3D model yüklü</span>}
				<label htmlFor={id} className="btn small"><ImagePlus size={16} />{send.isPending ? "Yükleniyor" : value ? "Değiştir" : "Dosya seç"}</label>
				{value && <button type="button" className="icon" aria-label={`${label} kaldır`} onClick={() => onChange("")}><X size={17} /></button>}
			</div>
			<input id={id} className="sr" type="file" disabled={send.isPending} accept={model ? ".glb" : "image/png,image/jpeg,image/webp"} onChange={(e) => { const f = e.target.files?.[0]; if (f) send.mutate(f); e.target.value = ""; }} />
			{hint && <small>{hint}</small>}
		</div>
	);
}
