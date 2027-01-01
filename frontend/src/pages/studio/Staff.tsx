import { useState } from "react";
import { UserPlus } from "lucide-react";
import { api, useApi } from "../../lib/api";
import { useWorkspace } from "../../lib/session";
import { Button, Dialog, Field, PageHead, Select, Status, Toggle, useAction } from "../../ui/kit";
import { Loaded } from "../../ui/loading";

type Member = { id: string; name: string; email: string; role: string; active: boolean; branch_id: string | null; branch_name: string; is_me: boolean };
type Team = { roles: Record<string, string>; branches: { id: string; name: string }[]; permissions: Record<string, string[]>; members: Member[] };
const PERMISSION: Record<string, string> = { floor: "salon planı", reservations: "rezervasyonlar", design: "tasarım stüdyosu", menu: "menü", orders: "siparişler", kitchen: "mutfak", service: "servis", cash: "kasa", customers: "müşteriler", staff: "personel", reports: "raporlar", settings: "ayarlar" };
function MemberDialog({ team, member, onClose }: { team: Team; member?: Member; onClose: () => void }) {
	const { place } = useWorkspace();
	const root = `/businesses/${place.business_id}/staff`;
	const [role, setRole] = useState(member?.role ?? "waiter");
	const [active, setActive] = useState(member?.active ?? true);
	const save = useAction((body: Record<string, unknown>) => api<{ linked?: boolean }>(member ? `${root}/${member.id}` : root, { method: member ? "PUT" : "POST", body }), { refresh: ["businesses"], done: (r) => r.linked ? "Kişinin mevcut hesabı ekibe bağlandı; kendi parolasıyla giriş yapar" : member ? "Kişi güncellendi" : "Kişi eklendi", after: onClose });
	return <Dialog title={member?.name ?? "Kişi ekle"} onClose={onClose}><form className="form" onSubmit={(e) => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.currentTarget)); save.mutate({ ...f, branch_id: f.branch_id || null, role, ...(member ? { active } : {}) }); }}>
		{!member && <><Field label="Ad soyad" name="name" minLength={2} maxLength={100} required /><Field label="E-posta" name="email" type="email" required /><Field label="Geçici parola" name="password" type="password" autoComplete="new-password" minLength={10} hint="En az 10 karakter. Kişinin Mavero hesabı varsa boş bırakın." /></>}
		<div className="cols"><Select label="Rol" value={role} onChange={(e) => setRole(e.target.value)}>{Object.entries(team.roles).filter(([k]) => k !== "owner" || place.role === "owner").map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select><Select label="Şube" name="branch_id" defaultValue={member?.branch_id ?? ""}><option value="">Tüm şubeler</option>{team.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select></div>
		<p className="muted">Erişebileceği bölümler: {team.permissions[role].map((p) => PERMISSION[p]).join(", ")}.</p>
		{member && <Toggle label="Hesap bu işletmede etkin" checked={active} onChange={setActive} />}
		<div className="row end"><Button type="submit" tone="primary" busy={save.isPending}>{member ? "Kaydet" : "Kişiyi ekle"}</Button></div>
	</form></Dialog>;
}
export default function Staff() {
	const { place } = useWorkspace();
	const team = useApi<Team>(`/businesses/${place.business_id}/staff`);
	const [row, edit] = useState<Member | "new" | null>(null);
	return <>
		<PageHead title="Personel" text="Her rol yalnızca kendi işine ait ekranları görür."><Button tone="primary" onClick={() => edit("new")}><UserPlus size={17} />Kişi ekle</Button></PageHead>
		<section className="panel"><Loaded query={team}>{(t) => <div className="scroll-x"><table className="list">
			<thead><tr><th>Kişi</th><th>Rol</th><th>Şube</th><th>Durum</th><th><span className="sr">İşlemler</span></th></tr></thead>
			<tbody>{t.members.map((m) => <tr key={m.id}><td><b>{m.name}{m.is_me && " (siz)"}</b><small>{m.email}</small></td><td>{t.roles[m.role]}</td><td>{m.branch_name}</td><td><Status value={m.active ? "free" : "closed"} label={m.active ? "Etkin" : "Kapalı"} /></td><td><div className="row">{!m.is_me && <Button className="small" onClick={() => edit(m)}>Düzenle</Button>}</div></td></tr>)}</tbody>
		</table></div>}</Loaded></section>
		{row && team.data && <MemberDialog team={team.data} member={row === "new" ? undefined : row} onClose={() => edit(null)} />}
	</>;
}
