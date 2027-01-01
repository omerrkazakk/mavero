export type Place = {
	business_id: string;
	business_name: string;
	is_sample: boolean;
	restaurant_id: string;
	restaurant_name: string;
	slug: string;
	timezone: string;
	currency: string;
	branch_id: string;
	branch_name: string;
	role: string;
	role_name: string;
	permissions: string[];
};
export type Profile = { id: string; name: string; email: string; places: Place[] };

export type Hall = {
	id: string;
	name: string;
	kind: "indoor" | "terrace" | "vip";
	surface: string;
	width: number;
	depth: number;
	floor_id?: string;
	floor_name?: string;
};
export type TableProps = {
	number: string;
	capacity: number;
	shape: "round" | "square" | "rect";
	seating: "around" | "sides" | "one_side" | "none";
	chair: "barrel" | "classic" | "lounge";
	color: string;
	accessible: boolean;
	active: boolean;
	merged_into: string | null;
};
export type Kind =
	| "table"
	| "chair"
	| "sofa"
	| "banquette"
	| "bar"
	| "counter"
	| "partition"
	| "plant"
	| "decor"
	| "wall"
	| "window"
	| "door"
	| "light"
	| "zone";
export type SceneObject = {
	id: string;
	hall_id: string;
	table_id: string | null;
	kind: Kind;
	x: number;
	y: number;
	z: number;
	rotation: number;
	width: number;
	depth: number;
	height: number;
	// biome-ignore lint/suspicious/noExplicitAny: alanlar sunucuda türe göre doğrulanır
	props: Record<string, any>;
};
export type Layout = {
	version: number;
	published_at: string | null;
	halls: Hall[];
	objects: SceneObject[];
};
export type TableState = {
	state: "free" | "reserved" | "occupied" | "closed" | "merged";
	capacity?: number;
	session?: { id: string; opened_at: string; guests: number; name: string } | null;
	next?: { id: string; name: string; guests: number; starts_at: string; ends_at: string } | null;
	waiting?: number;
};
export type Alert = { id: string; kind: string; table_number: string; at: string };
export type Live = {
	today: string;
	now: string;
	opening: [string, string] | null;
	kpis: { reservations: number; occupancy: number; free: number; tables: number; waiting: number };
	tables: Record<string, TableState>;
	alerts: Alert[];
};
export type Table = {
	id: string;
	number: string;
	capacity: number;
	own_capacity: number;
	shape: string;
	accessible: boolean;
	active: boolean;
	hall_id: string;
	hall_name: string;
	zone_name: string;
	merged_into_id: string | null;
	qr_code: string;
};
export type Reservation = {
	id: string;
	table_id: string;
	table_number: string;
	name: string;
	phone: string;
	email: string;
	guests: number;
	starts_at: string;
	ends_at: string;
	status: "confirmed" | "seated" | "completed" | "cancelled" | "no_show";
	source: string;
	note: string;
	created_at: string;
};
export type MenuItem = {
	id: string;
	category_id: string;
	name: string;
	description: string;
	allergens: string;
	price: string;
	image_url: string;
	model_url: string;
	available: boolean;
	sort: number;
};
export type MenuCategory = { id: string; name: string; sort: number; items: MenuItem[] };
export type Order = {
	id: string;
	number: number;
	status: "received" | "preparing" | "ready" | "served" | "cancelled";
	source: string;
	note: string;
	created_at: string;
	updated_at: string;
	total: string;
	table_number: string;
	lines: { name: string; quantity: number; unit_price: string; total: string; image_url: string }[];
};
export type Bill = {
	orders: Order[];
	total: string;
	paid: string;
	due: string;
	payments: { id: string; method: string; amount: string; created_at: string }[];
};
export type Tab = Bill & {
	id: string;
	table_id: string;
	table_number: string;
	guests: number;
	opened_at: string;
	join_code: string | null;
	requests: { id: string; kind: string; created_at: string }[];
};
export type Portal = {
	name: string;
	slug: string;
	tagline: string;
	description: string;
	cover_url: string;
	logo_url: string;
	brand: { primary: string; accent: string; theme: "light" | "dark"; menu_view: "showcase" | "list" };
	is_sample: boolean;
	phone: string;
	email: string;
	timezone: string;
	currency: string;
	language: "tr" | "en";
	hours: { open: string; close: string; closed: boolean }[];
	rules: Record<string, number> & { online_enabled: boolean };
	today: string;
	branches: { id: string; name: string; address: string; phone: string; bookable: boolean }[];
};
