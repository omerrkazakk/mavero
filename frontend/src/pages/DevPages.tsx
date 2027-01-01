import { Link } from "react-router";
import { useApi } from "../lib/api";
import { useProfile } from "../lib/session";
import { Brand } from "../ui/kit";
import { LoadError, SplashScreen } from "../ui/loading";
import { NotFound } from "./Auth";
import pages from "./catalog.json";
import "../styles/studio.css";

/** Yalnızca geliştirme ortamında görünür; bağlantılar sayfaların kendi yetki denetiminden geçer. */
export default function DevPages() {
	const health = useApi<{ env: string }>("/health");
	const me = useProfile();
	if (health.isPending) return <SplashScreen />;
	if (health.error) return <LoadError full error={health.error} retry={() => health.refetch()} />;
	if (health.data.env !== "development") return <NotFound />;
	const slug = me.data?.places[0]?.slug;
	const link = (p: string) => (p.includes(":slug") ? (slug ? p.replace(":slug", slug) : null) : p.includes(":") ? null : p);
	return (
		<main className="devpages">
			<Brand />
			<h1>Sayfa kataloğu</h1>
			{[...new Set(pages.map((p) => p.group))].map((g) => <section className="panel" key={g}><h2>{g}</h2><div className="scroll-x"><table className="list"><thead><tr><th>Sayfa</th><th>Amaç</th><th>Erişim</th><th>API</th><th>Durum</th></tr></thead><tbody>{pages.filter((p) => p.group === g).map((p) => { const to = link(p.path); return <tr key={p.path}><td><b>{to ? <Link to={to}>{p.name}</Link> : p.name}</b><small>{p.path}</small></td><td>{p.purpose}</td><td>{p.roles}</td><td><small>{p.api}</small></td><td>{p.status}{p.gap && <small>{p.gap}</small>}</td></tr>; })}</tbody></table></div></section>)}
		</main>
	);
}
