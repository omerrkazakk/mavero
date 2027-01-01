import { useState, type FormEvent, type ReactNode } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Armchair, Store } from "lucide-react";
import { api } from "../lib/api";
import { homeOf, rememberBranch, useProfile } from "../lib/session";
import type { Profile } from "../lib/types";
import { Brand, Button, Field, useAction } from "../ui/kit";
import { LoadError, SplashScreen } from "../ui/loading";
import "../styles/auth.css";

function Frame({ title, text, children }: { title: string; text: string; children: ReactNode }) {
	return (
		<main className="auth">
			<div className="auth-art" aria-hidden="true" />
			<section>
				<Brand />
				<div>
					<h1>{title}</h1>
					<p>{text}</p>
				</div>
				{children}
			</section>
		</main>
	);
}
const values = (e: FormEvent<HTMLFormElement>) => {
	e.preventDefault();
	return Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
};
/** Yalnızca uygulama içi adreslere dönülür. */
const safe = (path: string | null) => (path && /^\/[a-z]/.test(path) ? path : null);

export function Login() {
	const client = useQueryClient();
	const navigate = useNavigate();
	const [query] = useSearchParams();
	const [error, setError] = useState("");
	const login = useAction((body: Record<string, string>) => api<Profile>("/auth/login", { body }), {
		refresh: [],
		after: (profile) => {
			client.setQueryData(["auth", "me"], profile);
			navigate(safe(query.get("sonra")) ?? homeOf(profile.places[0]), { replace: true });
		},
	});
	return (
		<Frame title="Giriş yapın" text="İşletmenize veya ekibinize ait hesapla devam edin.">
			<form className="form" onSubmit={(e) => login.mutate(values(e), { onError: (x) => setError(x.message) })}>
				<Field label="E-posta" name="email" type="email" autoComplete="username" required />
				<Field label="Parola" name="password" type="password" autoComplete="current-password" required />
				{error && <p className="form-error" role="alert">{error}</p>}
				<Button type="submit" tone="primary" busy={login.isPending}>Giriş yap</Button>
			</form>
			<p>Hesabınız yok mu? <Link to="/kayit">İşletmenizi kurun</Link></p>
		</Frame>
	);
}
export function Register() {
	const client = useQueryClient();
	const navigate = useNavigate();
	const [error, setError] = useState("");
	const register = useAction((body: Record<string, string>) => api<Profile>("/auth/register", { body }), {
		refresh: [],
		after: (profile) => {
			client.setQueryData(["auth", "me"], profile);
			navigate("/kurulum", { replace: true });
		},
	});
	return (
		<Frame title="Hesabınızı açın" text="Sonraki adımda işletmenizi oluşturacaksınız.">
			<form className="form" onSubmit={(e) => register.mutate(values(e), { onError: (x) => setError(x.message) })}>
				<Field label="Ad soyad" name="name" autoComplete="name" minLength={2} maxLength={100} required />
				<Field label="E-posta" name="email" type="email" autoComplete="username" required />
				<Field label="Parola" name="password" type="password" autoComplete="new-password" minLength={10} maxLength={200} hint="En az 10 karakter" required />
				{error && <p className="form-error" role="alert">{error}</p>}
				<Button type="submit" tone="primary" busy={register.isPending}>Hesap aç</Button>
			</form>
			<p>Hesabınız var mı? <Link to="/giris">Giriş yapın</Link></p>
		</Frame>
	);
}
export function Setup() {
	const me = useProfile();
	const navigate = useNavigate();
	const [blank, setBlank] = useState(false);
	const create = useAction((body: Record<string, string> | null) => api<{ branch_id: string }>(body ? "/businesses" : "/businesses/sample", { method: "POST", body: body ?? undefined }), {
		refresh: ["auth"],
		after: async ({ branch_id }) => {
			rememberBranch(branch_id);
			await me.refetch();
			navigate("/studio");
		},
	});
	if (me.isPending) return <SplashScreen />;
	if (me.error) return me.error.status === 401 ? <Navigate to="/giris?sonra=/kurulum" replace /> : <LoadError full error={me.error} retry={() => me.refetch()} />;
	const sample = me.data.places.find((p) => p.is_sample);
	return (
		<Frame title={blank ? "İşletmenizi oluşturun" : "Nasıl başlamak istersiniz?"} text={blank ? "Bu bilgileri sonra ayarlardan değiştirebilirsiniz." : "İkisini de kullanabilir, aralarında dilediğiniz zaman geçebilirsiniz."}>
			{blank ? (
				<form className="form" onSubmit={(e) => create.mutate(values(e))}>
					<Field label="İşletme adı" name="business_name" minLength={2} maxLength={120} required autoFocus />
					<Field label="Restoran adı" name="restaurant_name" minLength={2} maxLength={120} hint="Misafirlerin göreceği ad" required />
					<Field label="Şube adı" name="branch_name" defaultValue="Ana şube" minLength={2} maxLength={120} required />
					<div className="row">
						<Button onClick={() => setBlank(false)}>Geri</Button>
						<Button type="submit" tone="primary" className="grow" busy={create.isPending}>İşletmeyi oluştur</Button>
					</div>
				</form>
			) : (
				<div className="choices">
					<button type="button" onClick={() => setBlank(true)}>
						<Store />
						<b>Yeni işletme oluştur</b>
						<span>Boş bir çalışma alanıyla başlayın; salonlarınızı, masalarınızı ve menünüzü kendiniz kurun.</span>
					</button>
					<button type="button" disabled={create.isPending} onClick={() => create.mutate(null)}>
						<Armchair />
						<b>{sample ? "Örnek işletmeye dön" : "Örnek işletmeyi yükle"}</b>
						<span>{create.isPending ? "Vento hazırlanıyor…" : "Vento adlı hazır restoranla ürünü deneyin. Örnek veriler kendi işletmenize karışmaz."}</span>
					</button>
				</div>
			)}
			{me.data.places.length > 0 && !blank && <Link to="/studio">Panele dön</Link>}
		</Frame>
	);
}
export function NotFound() {
	return (
		<Frame title="Sayfa bulunamadı" text="Bağlantı değişmiş veya kaldırılmış olabilir.">
			<div className="row">
				<Link className="btn primary" to="/">Ana sayfa</Link>
				<Link className="btn" to="/studio">Yönetim paneli</Link>
			</div>
		</Frame>
	);
}
