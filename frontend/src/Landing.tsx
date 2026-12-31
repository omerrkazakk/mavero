import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
	ArrowRight,
	Armchair,
	CalendarDays,
	ScanLine,
	Play,
	MapPin,
	ShoppingBag,
	ChefHat,
	HandPlatter,
	Layers,
} from "lucide-react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { Brand, Venue, Vento } from "./Venue";
import type { Table } from "./main";
import "./approved.css";
gsap.registerPlugin(ScrollTrigger);
const stages = [
	[
		"Mekânı keşfet",
		"Pencereden terasa, Vento’nun masalarını gezin.",
		"/reserve",
	],
	[
		"Masaya yaklaş",
		"Servis başlamadan masanın bulunduğu köşeyi inceleyin.",
		"/reserve",
	],
	["Masanı seç", "Grubunuza uygun masayı bulun.", "/reserve"],
	[
		"Yerini ayırt",
		"Tarih ve saat seçerek rezervasyonunuzu kaydedin.",
		"/reserve",
	],
	[
		"Menüyü döndür",
		"Malzemeleri ve sunumu her açıdan inceleyin.",
		"/guest/menu",
	],
	[
		"Siparişini oluştur",
		"Seçtiğiniz ürünleri demo masanıza ekleyin.",
		"/guest/menu",
	],
	[
		"Mutfakta",
		"Demo masada siparişin hazırlanış adımlarını izleyin.",
		"/guest/table",
	],
	[
		"Servis ve adisyon",
		"Masadan servis isteyin ve hesabı inceleyin.",
		"/guest/table",
	],
	[
		"Canlı restoran",
		"İşletme panelinde masa durumlarını ve rezervasyonları takip edin.",
		"/",
	],
];
export default function Landing() {
	const root = useRef<HTMLDivElement>(null),
		[skip, setSkip] = useState(false),
		[live, setLive] = useState(false),
		[stage, setStage] = useState(0),
		[progress, travel] = useState(0),
		[onScreen, visible] = useState(false),
		[selected, select] = useState<number | null>(null);
	const tables = useQuery<Table[]>({
		queryKey: ["tables"],
		queryFn: async () => {
			const r = await fetch("/api/tables");
			if (!r.ok) throw Error();
			return r.json();
		},
	});
	useEffect(() => {
		const media = gsap.matchMedia();
		if (!skip)
			media.add(
				"(prefers-reduced-motion: no-preference)",
				() => {
					gsap.from(".mv-hero-copy,.mv-landing header", {
						y: 18,
						opacity: 0,
						stagger: 0.12,
						duration: 0.75,
					});
					gsap.from(".mv-hero-art", {
						scale: 1.035,
						duration: 1.5,
						ease: "power2.out",
					});
				},
				root,
			);
		const ctx = gsap.context(() => {
			ScrollTrigger.create({
				trigger: "#journey",
				start: "top bottom",
				end: "bottom top",
				onToggle: (self) => visible(self.isActive),
			});
			ScrollTrigger.create({
				trigger: ".mv-step",
				start: "top 65%",
				endTrigger: ".mv-step:nth-child(4)",
				end: "bottom 65%",
				onUpdate: (self) => travel(Math.round(self.progress * 100) / 100),
			});
			gsap.utils.toArray<HTMLElement>(".mv-step").forEach((el, i) => {
				ScrollTrigger.create({
					trigger: el,
					start: "top 62%",
					end: "bottom 62%",
					onToggle: (self) => {
						if (self.isActive) setStage(i);
					},
				});
			});
		}, root);
		return () => {
			media.revert();
			ctx.revert();
		};
	}, [skip]);
	return (
		<div ref={root} className="mv-landing">
			<section className="mv-hero">
				<div className="mv-hero-art" />
				<header>
					<Brand />
					<nav>
						<a href="#journey">Deneyim</a>
						<a href="/guest/table">Çözümler</a>
						<a href="/">Demo</a>
					</nav>
					<a className="mv-login" href="/login">
						Giriş yap
					</a>
				</header>
				<div className="mv-hero-copy">
					<h1>
						Mekânı keşfet.
						<br />
						Deneyimi yaşa.
					</h1>
					<p>
						MAVERO, restoran deneyimini dijitalleştiren mekân, rezervasyon ve
						etkileşim platformudur.
					</p>
					<div>
						<a className="mv-ivory" href="/reserve">
							Restoranı keşfet <ArrowRight />
						</a>
						<a href="/">
							{" "}
							<Play size={18} /> Demoyu deneyimle
						</a>
					</div>
				</div>
				{live ? (
					<div className="mv-live-hero">
						<Venue
							tables={tables.data || []}
							selected={selected}
							onSelect={select}
							initial="live"
						/>
						<button type="button" onClick={() => setLive(false)}>
							Kapat
						</button>
					</div>
				) : (
					<>
						<a className="mv-hotspot" href="/reserve?table=6">
							<MapPin size={15} /> Masa 06 ·{" "}
							{tables.data?.find((t) => t.id === 6)?.area || "Vento"}
						</a>
						<button
							type="button"
							className="mv-rotate"
							onClick={() => setLive(true)}
						>
							↻ &nbsp; 3D gezin
						</button>
					</>
				)}
				<button
					type="button"
					className="mv-skip"
					onClick={() => setSkip(true)}
					hidden={skip}
				>
					Animasyonu atla
				</button>
			</section>
			<div className="mv-paths">
				{[
					[Armchair, "Mekânı gez", "/reserve"],
					[CalendarDays, "Rezervasyon deneyimi", "/reserve"],
					[ScanLine, "Etkileşim çözümleri", "/guest/menu"],
				].map(([Icon, label, url]) => {
					const I = Icon as typeof Armchair;
					return (
						<a key={String(label)} href={String(url)}>
							<I />
							{String(label)}
							<ArrowRight size={18} />
						</a>
					);
				})}
			</div>
			<section id="journey" className="mv-journey">
				<div
					className="mv-storypic"
					style={{
						backgroundImage:
							"url(/images/" +
							(stage < 4
								? "floor.webp"
								: stage < 7
									? "photo-margherita-pizza.webp"
									: stage === 7
										? "vento-interior.webp"
										: "welcome.webp") +
							")",
					}}
				>
					{onScreen &&
						stage < 4 &&
						supportsVenue3D() &&
						!skip &&
						!matchMedia("(prefers-reduced-motion: reduce)").matches && (
							<StoryScene tables={tables.data || []} progress={progress} />
						)}
					{stage >= 4 && (
						<div key={stage} className="mv-story-device">
							<Vento />
							{stage === 4 ? (
								<>
									{onScreen &&
									!skip &&
									supportsVenue3D() &&
									!matchMedia("(prefers-reduced-motion: reduce)").matches ? (
										<div className="mv-story-dish">
											<Suspense
												fallback={
													<img
														src="/images/photo-margherita-pizza.webp"
														alt="Fesleğenli pizza"
													/>
												}
											>
												<DishViewer
													url="/models/vento-pizza.glb"
													poster="/images/photo-margherita-pizza.webp"
												/>
											</Suspense>
										</div>
									) : (
										<img
											src="/images/photo-margherita-pizza.webp"
											alt="Fesleğenli pizza"
										/>
									)}
									<h3>Fesleğenli pizza</h3>
									<a href="/guest/menu">360° menüyü aç →</a>
								</>
							) : stage === 5 ? (
								<>
									<ShoppingBag />
									<h3>Sepetiniz</h3>
									<p>Fesleğenli pizza · 1 adet</p>
									<a href="/guest/menu">Menüde deneyin →</a>
								</>
							) : stage === 6 ? (
								<>
									<ChefHat />
									<h3>Mutfak fişi</h3>
									<p>Masa 06 · Fesleğenli pizza</p>
									<strong>Hazırlanıyor</strong>
									<small>Sipariş yolculuğu demosu</small>
								</>
							) : stage === 7 ? (
								<>
									<HandPlatter />
									<h3>Servis</h3>
									<p>Fesleğenli pizza · ₺420</p>
									<a href="/guest/table">Masa adisyonunu aç →</a>
								</>
							) : (
								<>
									<Layers />
									<h3>Restoran planı</h3>
									<img
										src="/images/floor.webp"
										alt="İşletme panelinin mimari planı"
									/>
									<a href="/">Operasyonu görüntüle →</a>
								</>
							)}
						</div>
					)}
				</div>
				<div>
					{stages.map(([title, copy, href]) => (
						<article className="mv-step" key={title}>
							<h2>{title}</h2>
							<p>{copy}</p>
							<a href={href}>
								Deneyimi aç <ArrowRight size={17} />
							</a>
						</article>
					))}
				</div>
			</section>
		</div>
	);
}
import { lazy, Suspense } from "react";
import { SceneGuard, supportsVenue3D } from "./Venue";
const DishViewer = lazy(() => import("./FoodViewer"));
const Scene = lazy(() => import("./DiningScene"));
function StoryScene({
	tables,
	progress,
}: {
	tables: Table[];
	progress: number;
}) {
	const [id, setId] = useState(6);
	return (
		<SceneGuard fallback={null}>
			<Suspense fallback={null}>
				<Scene
					tables={tables}
					selected={id}
					occupied={[]}
					onSelect={setId}
					mode="table"
					progress={progress}
				/>
			</Suspense>
		</SceneGuard>
	);
}
