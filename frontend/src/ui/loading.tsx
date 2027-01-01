import { Component, useEffect, useState, type ReactNode } from "react";
import { useNavigation, useRouteError } from "react-router";
import { RotateCw } from "lucide-react";
import { ApiError } from "../lib/api";

export function Mark() {
	return (
		<svg className="mark" viewBox="0 0 56 30" aria-hidden="true">
			<path pathLength="100" d="m3 25 10-18q3-5 6 0l10 18m-1-13 3-5q3-5 6 0l11 18" />
		</svg>
	);
}
/** Yalnızca gösterilecek eski ekran olmadığında kullanılır. Uzarsa durum ve yeniden deneme sunar. */
export function SplashScreen({ text = "Mavero hazırlanıyor" }: { text?: string }) {
	const [late, setLate] = useState(false);
	useEffect(() => {
		const t = setTimeout(() => setLate(true), 15_000);
		return () => clearTimeout(t);
	}, []);
	return (
		<div className="splash" role="status">
			<Mark />
			<b>mavero.</b>
			<span>{late ? "Beklenenden uzun sürdü" : text}</span>
			{late && (
				<button type="button" className="btn ghost-light" onClick={() => location.reload()}>
					<RotateCw size={16} /> Yeniden dene
				</button>
			)}
		</div>
	);
}
/** Bir blok içindeki 3D veya büyük içerik yüklemesi */
export function BlockLoader({ text, poster }: { text: string; poster?: string }) {
	return (
		<div className="block-loader" role="status" style={poster ? { backgroundImage: `url(${poster})` } : undefined}>
			<div>
				<Mark />
				<span>{text}</span>
			</div>
		</div>
	);
}
/** Rota parçası inerken mevcut ekran kalır; üstte ince bir çizgi ilerler. */
export function RouteProgress() {
	const { state } = useNavigation();
	return <div className={`route-progress ${state === "idle" ? "" : "on"}`} aria-hidden="true" />;
}
export function Skeleton({ rows = 4, height = 46 }: { rows?: number; height?: number }) {
	return (
		<div className="skeleton" role="status" aria-label="Yükleniyor">
			{Array.from({ length: rows }, (_, i) => (
				<i key={i} style={{ height, animationDelay: `${i * 90}ms` }} />
			))}
		</div>
	);
}
export function LoadError({ error, retry, full }: { error: Error; retry?: () => void; full?: boolean }) {
	const box = (
		<div className="load-error" role="alert">
			<b>{error instanceof ApiError && error.status === 403 ? "Bu ekran rolünüze açık değil" : "Bilgiler alınamadı"}</b>
			<p>{error.message}</p>
			{retry && (
				<button type="button" className="btn" onClick={retry}>
					<RotateCw size={16} /> Tekrar dene
				</button>
			)}
		</div>
	);
	return full ? <div className="splash">{box}</div> : box;
}
type QueryLike<T> = { data?: T; error: Error | null; isPending: boolean; refetch: () => unknown };
/** Veri bloğu: ilk yüklemede iskelet, hatada yeniden deneme; yenilemede eldeki veri ekranda kalır. */
export function Loaded<T>({
	query,
	rows,
	height,
	children,
}: {
	query: QueryLike<T>;
	rows?: number;
	height?: number;
	children: (data: T) => ReactNode;
}) {
	if (query.data !== undefined)
		return (
			<>
				{query.error && (
					<p className="stale" role="alert">
						Bağlantı koptu; son alınan bilgiler gösteriliyor.
						<button type="button" onClick={() => query.refetch()}>
							Tekrar dene
						</button>
					</p>
				)}
				{children(query.data)}
			</>
		);
	if (query.error) return <LoadError error={query.error} retry={() => query.refetch()} />;
	return <Skeleton rows={rows} height={height} />;
}
/** Rota veya modül hatası: dağıtım sonrası eski parça adları dahil. */
export function RouteError() {
	const error = useRouteError() as { status?: number } | undefined;
	return (
		<div className="splash">
			<Mark />
			<b>{error?.status === 404 ? "Sayfa bulunamadı" : "Ekran açılamadı"}</b>
			<span>{error?.status === 404 ? "Bağlantı değişmiş olabilir." : "Sayfayı yenilemek çoğu zaman yeterlidir."}</span>
			<div className="row">
				<button type="button" className="btn ghost-light" onClick={() => location.reload()}>
					<RotateCw size={16} /> Yenile
				</button>
				<a className="btn ghost-light" href="/">
					Ana sayfa
				</a>
			</div>
		</div>
	);
}
export class Guard extends Component<{ children: ReactNode; fallback: (retry: () => void) => ReactNode }, { failed: boolean }> {
	state = { failed: false };
	static getDerivedStateFromError() {
		return { failed: true };
	}
	render() {
		return this.state.failed ? this.props.fallback(() => this.setState({ failed: false })) : this.props.children;
	}
}
