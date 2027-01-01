import { lazy, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowDown, Check, Menu, Play, X } from "lucide-react";
import { calm } from "../../lib/device";
import { webgl } from "../../scene/Venue";
import { Brand } from "../../ui/kit";
import { Guard, Mark } from "../../ui/loading";
import "../../styles/landing.css";

gsap.registerPlugin(ScrollTrigger);
const Story = lazy(() => import("./Story"));
type Progress = { s: number; wake?: () => void };
/** Sahne yüksekliği, ekran boyu cinsinden */
const SPAN = 1.6;

const SCENES: { title: string; text: string; extra?: ReactNode }[] = [
	{ title: "Mekânı keşfet.\nDeneyimi yaşa.", text: "Restoranınızı üç boyutlu kurun. Misafir masasını görerek ayırtsın, siparişini masadan versin, ekibiniz hepsini tek planda yönetsin." },
	{ title: "Daha kapıya varmadan içeride", text: "Salon, teras, VIP. Her bölüm gerçek ölçüleriyle kurulur; misafir de ekip de aynı mekânı görür." },
	{ title: "Hangi masa, hangi manzara?", text: "Boş masalar planda parlar. Misafir yaklaşır, sandalyeden bakar, yerini kendi seçer." },
	{
		title: "Masa 06 artık onun",
		text: "Onaylanan masa o saat için kilitlenir. İkinci bir rezervasyon aynı masaya yazılamaz.",
		extra: <dl className="slip"><div><dt>Masa</dt><dd>06, pencere önü</dd></div><div><dt>Saat</dt><dd>20:00 – 22:00</dd></div><div><dt>Misafir</dt><dd>4 kişi</dd></div><p><Check size={17} />Rezervasyon onaylandı</p></dl>,
	},
	{ title: "Menüde fotoğraf değil, tabağın kendisi", text: "Misafir yemeği çevirir, malzemesini okur. Destekleyen telefonlarda tabağı kendi masasında görür." },
	{
		title: "Sipariş doğru mutfağa",
		text: "Masadan ya da garsondan gelen sipariş mutfak ekranına düşer. Hazır olduğunda servis ekibi görür.",
		extra: <ol className="steps"><li>Alındı</li><li>Hazırlanıyor</li><li>Hazır</li></ol>,
	},
	{
		title: "Servisten hesaba tek adisyon",
		text: "Garson çağrısı, siparişler ve ödemeler aynı masada toplanır. Hesap bölünür, masa kapanır, plan güncellenir.",
		extra: <dl className="slip bill"><div><dt>2 Fesleğenli pizza</dt><dd>₺840</dd></div><div><dt>1 Elmalı tart</dt><dd>₺230</dd></div><div className="all"><dt>Masa toplamı</dt><dd>₺1.070</dd></div></dl>,
	},
	{ title: "Bütün salon tek bakışta", text: "Dolu masalar, yaklaşan rezervasyonlar, bekleyen misafirler. Raporlar yalnızca sizin kayıtlarınızdan hesaplanır." },
];
const still = (i: number, tall?: boolean) => `/images/scenes/${i}${tall ? "-m" : ""}.webp`;

export default function Landing() {
	const progress = useRef<Progress>({ s: 0 });
	const story = useRef<HTMLDivElement>(null);
	const stage = useRef<HTMLDivElement>(null);
	const [live] = useState(() => webgl() && !calm() && (navigator.hardwareConcurrency ?? 8) >= 4 && !(navigator as { connection?: { saveData?: boolean } }).connection?.saveData);
	const [mount, setMount] = useState(false);
	const [ready, setReady] = useState(false);
	const [scene, setScene] = useState(0);
	const [menu, openMenu] = useState(false);
	const onReady = useCallback(() => setReady(true), []);

	useEffect(() => {
		document.title = "Mavero | Restoranın üç boyutlu hâli";
		if (!live) return;
		// 3D sahne, kapak görseli ve metin çizildikten sonra arkada hazırlanır
		const id = setTimeout(() => setMount(true), 350);
		return () => clearTimeout(id);
	}, [live]);
	useEffect(() => {
		const box = story.current;
		const frame = stage.current;
		if (!box || !frame) return;
		const apply = (s: number) => {
			const p = progress.current;
			p.s = s;
			p.wake?.();
			frame.style.setProperty("--open", String(Math.min(1, Math.max(0, (s - 0.05) / 0.5))));
			frame.style.setProperty("--pins", String(Math.max(0, Math.min(1, (s - 1.5) * 4) * Math.min(1, (3.1 - s) * 4), (s - 6.55) * 4)));
			frame.classList.toggle("managing", s > 6.3);
			setScene(Math.min(SCENES.length - 1, Math.max(0, Math.round(s))));
		};
		const at = (p: number) => Math.min(SCENES.length - 1, Math.max(0, (p * (SCENES.length * SPAN - 1) - (SPAN - 1) / 2) / SPAN));
		const context = gsap.context(() => {
			const proxy = { p: 0 };
			gsap.to(proxy, { p: 1, ease: "none", onUpdate: () => apply(at(proxy.p)), scrollTrigger: { trigger: box, start: "top top", end: "bottom bottom", scrub: calm() ? true : 0.5 } });
			if (calm()) return;
			for (const el of gsap.utils.toArray<HTMLElement>(".scene > div")) {
				const all = box.querySelectorAll(".scene");
				const first = el.parentElement === all[0];
				const last = el.parentElement === all[all.length - 1];
				const line = gsap.timeline({ defaults: { ease: "none" }, scrollTrigger: { trigger: el.parentElement, start: first ? "top top" : "top 62%", end: last ? "top top" : first ? "bottom 88%" : "bottom 72%", scrub: true } });
				if (!first) line.fromTo(el, { autoAlpha: 0, y: 46 }, { autoAlpha: 1, y: 0, duration: 0.24 });
				else line.to({}, { duration: 0.2 });
				if (last) continue;
				line.to({}, { duration: 0.5 }).to(el, { autoAlpha: 0, y: -46, duration: 0.24 });
			}
		}, box);
		return () => context.revert();
	}, []);
	const shown = live && ready;
	const jump = (i: number) => {
		const box = story.current;
		if (box) scrollTo({ top: box.offsetTop + innerHeight * (i * SPAN + (SPAN - 1) / 2), behavior: calm() ? "auto" : "smooth" });
	};
	return (
		<div className="landing">
			<main>
				<div className="story" ref={story} id="deneyim" style={{ "--span": SPAN } as React.CSSProperties}>
					<div className="bar">
						<header>
							<Brand />
							<nav className={menu ? "open" : ""}>
								<button type="button" onClick={() => { openMenu(false); jump(1); }}>Deneyim</button>
								<button type="button" onClick={() => { openMenu(false); document.getElementById("cozumler")?.scrollIntoView({ behavior: calm() ? "auto" : "smooth" }); }}>Çözümler</button>
								<Link to="/restoranlar">Restoranlar</Link>
								<Link className="enter-app" to="/giris">Giriş yap</Link>
							</nav>
							<button type="button" className="icon" aria-label="Menü" aria-expanded={menu} onClick={() => openMenu(!menu)}>{menu ? <X /> : <Menu />}</button>
						</header>
					</div>
					<div className="stage3d" ref={stage}>
						{SCENES.map((s, i) => i > 0 && Math.abs(i - scene) < 2 && !shown && (
							<picture key={s.title} className={i === scene ? "on" : ""}><source media="(max-width: 760px)" srcSet={still(i, true)} /><img src={still(i)} alt="" /></picture>
						))}
						{mount && <Guard fallback={() => null}><Suspense fallback={null}><div className={`live ${shown ? "on" : ""}`}><Story progress={progress} onReady={onReady} /></div></Suspense></Guard>}
						<div className="cover"><img src="/images/welcome.webp" alt="Üstten görünen sıcak ışıklı restoran: masalar, zeytin ağaçları ve bar" fetchPriority="high" /><span className="tag">Masa 06<small>Pencere kenarı, 4 kişi</small></span></div>
						<div className="veil" />
						{live && mount && !ready && scene > 0 && <p className="warming" role="status"><Mark />Salon hazırlanıyor</p>}
					</div>
					<div className="scenes">
						{SCENES.map((s, i) => (
							<section className="scene" key={s.title}>
								<div>
									{i ? <h2>{s.title}</h2> : <h1>{s.title}</h1>}
									<p>{s.text}</p>
									{s.extra}
									{i === 0 && <div className="row"><button type="button" className="btn pill" onClick={() => jump(1)}>Restoranı keşfet<ArrowDown size={18} /></button><Link className="play" to="/restoranlar"><i><Play size={17} fill="currentColor" /></i>Örnek restoranı gez</Link></div>}
									{i === SCENES.length - 1 && <div className="row"><Link className="btn pill" to="/kayit">İşletmenizi kurun</Link><Link className="play" to="/giris">Giriş yap</Link></div>}
								</div>
							</section>
						))}
					</div>
				</div>
				<section className="solutions" id="cozumler">
					<h2>Bir restoran, üç ayrı ekran</h2>
					<div>
						<article><img src="/images/scenes/2.webp" alt="" loading="lazy" /><h3>Misafir</h3><p>Masasını planda seçer, rezervasyonunu yönetir, QR kodla masaya katılıp sipariş verir.</p><Link to="/restoranlar">Restoranları gez</Link></article>
						<article><img src="/images/scenes/5.webp" alt="" loading="lazy" /><h3>Ekip</h3><p>Servis, mutfak ve kasa kendi ekranında çalışır. Her rol yalnızca işine ait olanı görür.</p><Link to="/giris?sonra=/servis">Servis ekranını aç</Link></article>
						<article><img src="/images/scenes/7.webp" alt="" loading="lazy" /><h3>Yönetim</h3><p>Salonu sürükleyip bırakarak kurar, yayınlar, rezervasyonu ve ciroyu aynı yerden izler.</p><Link to="/kayit">İşletmenizi kurun</Link></article>
					</div>
				</section>
			</main>
			<footer><Brand /><nav><Link to="/restoranlar">Restoranlar</Link><Link to="/giris">Giriş yap</Link><Link to="/kayit">Hesap aç</Link><a href="/models/credits.html">3D model kaynakları</a></nav></footer>
		</div>
	);
}
