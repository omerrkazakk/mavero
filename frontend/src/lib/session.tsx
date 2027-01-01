import { createContext, useContext, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Navigate, useLocation } from "react-router";
import { LoadError, SplashScreen } from "../ui/loading";
import { useApi } from "./api";
import type { Place, Profile } from "./types";

type Workspace = {
	user: Profile;
	place: Place;
	/** Şube kaynaklarının API kökü */
	base: string;
	can: (permission: string) => boolean;
	choose: (branchId: string) => void;
};
const Context = createContext<Workspace | null>(null);
const KEY = "mavero-branch";

export function useProfile() {
	return useApi<Profile>("/auth/me", { retry: false, staleTime: 60_000 });
}
export function rememberBranch(id: string) {
	localStorage.setItem(KEY, id);
}
/** Oturum ve seçili şube olmadan içerik gösterilmez. Asıl yetki denetimi sunucudadır. */
export function WorkspaceGate({ children }: { children: ReactNode }) {
	const me = useProfile();
	const client = useQueryClient();
	const location = useLocation();
	if (me.isPending) return <SplashScreen text="Çalışma alanınız açılıyor" />;
	if (me.error && me.error.status !== 401)
		return <LoadError full error={me.error} retry={() => me.refetch()} />;
	if (me.error)
		return <Navigate to={`/giris?sonra=${encodeURIComponent(location.pathname)}`} replace />;
	const places = me.data.places;
	if (!places.length) return <Navigate to="/kurulum" replace />;
	const place = places.find((p) => p.branch_id === localStorage.getItem(KEY)) ?? places[0];
	return (
		<Context.Provider
			value={{
				user: me.data,
				place,
				base: `/branches/${place.branch_id}`,
				can: (p) => place.permissions.includes(p),
				choose: (id) => {
					rememberBranch(id);
					client.removeQueries({ queryKey: ["branches"] });
					client.invalidateQueries({ queryKey: ["auth"] });
				},
			}}
		>
			<div key={place.branch_id} className="contents">
				{children}
			</div>
		</Context.Provider>
	);
}
export function useWorkspace() {
	const value = useContext(Context);
	if (!value) throw new Error("WorkspaceGate dışında kullanıldı");
	return value;
}
/** Rolün açılışta göreceği ekran */
export function homeOf(place?: Place) {
	if (!place) return "/kurulum";
	return (
		{ waiter: "/servis", kitchen: "/mutfak", cashier: "/kasa", host: "/studio/canli" }[place.role] ??
		"/studio"
	);
}
