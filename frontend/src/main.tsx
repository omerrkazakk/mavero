import { createRoot } from "react-dom/client";
import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createBrowserRouter, Outlet, redirect, RouterProvider, ScrollRestoration, type RouteObject } from "react-router";
import { ApiError } from "./lib/api";
import { RouteError, RouteProgress, SplashScreen } from "./ui/loading";
import { Toasts } from "./ui/kit";
import "./styles/base.css";
import "./styles/scene.css";

const expired = (error: Error) => {
	// Oturum düşerse profil yeniden sorulur; kapı giriş ekranına yönlendirir.
	if (error instanceof ApiError && error.status === 401) client.invalidateQueries({ queryKey: ["auth"] });
};
const client: QueryClient = new QueryClient({
	queryCache: new QueryCache({ onError: (e, q) => q.queryKey[0] === "branches" && expired(e) }),
	mutationCache: new MutationCache({ onError: expired }),
	defaultOptions: {
		queries: {
			staleTime: 4000,
			retry: (n, e) => n < 1 && !(e instanceof ApiError && e.status >= 400 && e.status < 500),
		},
	},
});

// biome-ignore lint/suspicious/noExplicitAny: sayfa modülleri tembel yüklenir
const page = (load: () => Promise<any>, name = "default") => async () => ({ Component: (await load())[name] });
const ops = () => import("./pages/ops");
const guest = () => import("./pages/guest");
const go = (to: string) => () => redirect(to);

const studio: RouteObject[] = [
	{ index: true, lazy: page(() => import("./pages/studio/Overview")) },
	{ path: "canli", lazy: page(() => import("./pages/studio/LiveFloor")) },
	{ path: "rezervasyonlar", lazy: page(() => import("./pages/studio/Reservations")) },
	{ path: "bekleme", lazy: page(() => import("./pages/studio/Waitlist")) },
	{ path: "siparisler", lazy: page(() => import("./pages/studio/Orders")) },
	{ path: "tasarim", lazy: page(() => import("./pages/studio/Designer")) },
	{ path: "salonlar", lazy: page(() => import("./pages/studio/Halls")) },
	{ path: "masalar", lazy: page(() => import("./pages/studio/Tables")) },
	{ path: "menu", lazy: page(() => import("./pages/studio/MenuAdmin")) },
	{ path: "musteriler", lazy: page(() => import("./pages/studio/Customers")) },
	{ path: "raporlar", lazy: page(() => import("./pages/studio/Reports")) },
	{ path: "personel", lazy: page(() => import("./pages/studio/Staff")) },
	{ path: "ayarlar", lazy: page(() => import("./pages/studio/Settings")) },
];
const router = createBrowserRouter([
	{
		Component: () => (
			<>
				<RouteProgress />
				<Outlet />
				<ScrollRestoration />
			</>
		),
		ErrorBoundary: RouteError,
		HydrateFallback: () => <SplashScreen />,
		children: [
			{ index: true, lazy: page(() => import("./pages/landing/Landing")) },
			{ path: "giris", lazy: page(() => import("./pages/Auth"), "Login") },
			{ path: "kayit", lazy: page(() => import("./pages/Auth"), "Register") },
			{ path: "kurulum", lazy: page(() => import("./pages/Auth"), "Setup") },
			{ path: "restoranlar", lazy: page(guest, "Discover") },
			{
				path: "r/:slug",
				lazy: page(guest, "GuestShell"),
				children: [
					{ index: true, lazy: page(guest, "Home") },
					{ path: "rezervasyon", lazy: page(guest, "Reserve") },
					{ path: "menu", lazy: page(guest, "MenuPage") },
					{ path: "masa", lazy: page(guest, "TablePage") },
				],
			},
			{ path: "rezervasyonlarim", lazy: page(guest, "Bookings") },
			{ path: "rezervasyon/:token", lazy: page(guest, "Receipt") },
			{ path: "t/:qr", lazy: page(guest, "JoinTable") },
			{ path: "studio", lazy: page(() => import("./pages/studio/Shell")), children: studio },
			{ path: "servis", lazy: page(ops, "Service") },
			{ path: "mutfak", lazy: page(ops, "Kitchen") },
			{ path: "kasa", lazy: page(ops, "Cashier") },
			{ path: "dev/pages", lazy: page(() => import("./pages/DevPages")) },
			// Önceki sürümün adresleri
			{ path: "welcome", loader: go("/") },
			{ path: "login", loader: go("/giris") },
			{ path: "operations", loader: go("/studio/rezervasyonlar") },
			{ path: "reserve", loader: go("/restoranlar") },
			{ path: "guest/*", loader: go("/restoranlar") },
			{ path: "immersive/*", loader: go("/") },
			{ path: "*", lazy: page(() => import("./pages/Auth"), "NotFound") },
		],
	},
]);
createRoot(document.getElementById("root") as HTMLElement).render(
	<QueryClientProvider client={client}>
		<Toasts>
			<RouterProvider router={router} />
		</Toasts>
	</QueryClientProvider>,
);
