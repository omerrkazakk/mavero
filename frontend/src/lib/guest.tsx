import { createContext, useContext, useEffect, useState, type CSSProperties } from "react";
import type { Portal } from "./types";
import { clock, dayKey, fromDay, money } from "./format";

const TR = {
	home: "Ana sayfa", openNow: "Şu an açık, kapanış {n}", opensAt: "Şu an kapalı, bugün açılış {n}", closedNow: "Şu an kapalı", closedToday: "Bugün kapalı", showTables: "Masaları göster", noTimes: "Uygun saat yok",
	room: "Oturacağınız yeri görün", roomText: "{n} masa, {m} kişilik yer", fromMenu: "Menüden", allMenu: "Menünün tamamı", visit: "Gelmeden önce", directions: "Yol tarifi", call: "Ara", upcoming: "Yaklaşan rezervasyonunuz", myBookings: "Rezervasyonlarım", backToTable: "Masanıza dönün",
	calendar: "Takvime ekle", yourTable: "Masanızın yeri", again: "Yeniden masa ayırt", anotherDay: "Başka bir gün", search: "Menüde ara", noMatch: "Bu aramaya uyan ürün yok", review: "Siparişi gözden geçir", next: "Sonraki",
	book: "Masa ayırt", menu: "Menü", table: "Masam", choose: "Masanızı seçin", date: "Tarih", guests: "Kişi", time: "Saat",
	closed: "Bu gün kapalı. Başka bir gün seçin.", full: "Bu gün için uygun saat kalmadı. Başka bir gün veya kişi sayısı deneyin.", pickTime: "Masaları görmek için saat seçin.",
	free: "masa uygun", pickTable: "Plandan bir masa seçin", take: "’yı seç", selectTable: "Masa {n} ile devam et", seats: "{n} kişilik", window: "Erişilebilir", details: "Bilgileriniz",
	name: "Ad soyad", phone: "Telefon", email: "E-posta (isteğe bağlı)", note: "Not (isteğe bağlı)", confirm: "Rezervasyonu onayla", back: "Geri", change: "Masayı değiştir", flat: "2D", deep: "3D",
	suggested: "Önerilen masa: {n}", noOnline: "İnternetten rezervasyon kapalı. Telefonla masa ayırtabilirsiniz.", branch: "Şube", hours: "Çalışma saatleri", today: "Bugün", closedShort: "Kapalı", loading: "Restoran planı yükleniyor",
	received: "Rezervasyonunuz alındı", cancelled: "Rezervasyon iptal edildi", status: "Rezervasyonunuz", keep: "Bu sayfanın bağlantısını saklayın. Size ayrıca mesaj gönderilmez. Bu cihazda Rezervasyonlarım sayfasında da bulursunuz.", copy: "Bağlantıyı kopyala", copied: "Bağlantı kopyalandı", cancel: "Rezervasyonu iptal et", sure: "Rezervasyon iptal edilsin mi?", sureText: "Masanız başka misafirlere açılır. Bu işlem geri alınamaz.", when: "Zaman", where: "Adres", add: "Sepete ekle", ar: "Masada gör", view3d: "3D göster", photo: "Fotoğraf", soldOut: "Tükendi", allergens: "Alerjenler",
	scan: "Sipariş vermek için masanızdaki QR kodunu okutun.", cart: "Sepet", send: "Siparişi gönder", sent: "Siparişiniz mutfağa iletildi", empty: "Sepetiniz boş", browse: "Menüye göz at", orderNote: "Mutfağa not", progress: ["Alındı", "Hazırlanıyor", "Hazır", "Serviste"], orders: "Siparişleriniz", noOrders: "Henüz sipariş vermediniz.", waiter: "Garson çağır", water: "Su iste", service: "Servis iste", bill: "Hesap iste", asked: "İletildi", total: "Masa toplamı", paid: "Ödenen", due: "Kalan", payHint: "Ödeme masada veya kasada ekibimize yapılır.", tableNo: "Masa {n}", noSession: "Açık masa oturumunuz yok", noSessionText: "Masanızdaki QR kodunu okutun ve ekibimizin verdiği dört haneli kodu girin.", join: "Masaya katıl", code: "Dört haneli masa kodu", codeText: "Kodu ekibimizden isteyin.", notOpen: "Masa henüz açılmadı. Ekibimiz masayı açınca kodunuzu verecek.", emptyMenu: "Menü hazırlanıyor", noPlan: "Masa planı henüz yayınlanmadı", minus: "Azalt", plus: "Artır", orderOff: "İptal edildi",
};
type Words = typeof TR;
const EN: Words = {
	home: "Home", openNow: "Open now until {n}", opensAt: "Closed now, opens today at {n}", closedNow: "Closed now", closedToday: "Closed today", showTables: "Show tables", noTimes: "No times left",
	room: "See where you will sit", roomText: "{n} tables, {m} seats", fromMenu: "From the menu", allMenu: "See the full menu", visit: "Before you visit", directions: "Directions", call: "Call", upcoming: "Your upcoming booking", myBookings: "My bookings", backToTable: "Back to your table",
	calendar: "Add to calendar", yourTable: "Where your table is", again: "Book again", anotherDay: "Another day", search: "Search the menu", noMatch: "Nothing on the menu matches", review: "Review order", next: "Next",
	book: "Book", menu: "Menu", table: "My table", choose: "Choose your table", date: "Date", guests: "Guests", time: "Time",
	closed: "Closed on this day. Please pick another.", full: "No times left on this day. Try another day or party size.", pickTime: "Pick a time to see the tables.",
	free: "tables free", pickTable: "Choose a table on the plan", take: "", selectTable: "Continue with table {n}", seats: "Seats {n}", window: "Accessible", details: "Your details",
	name: "Full name", phone: "Phone", email: "Email (optional)", note: "Note (optional)", confirm: "Confirm booking", back: "Back", change: "Change table", flat: "2D", deep: "3D",
	suggested: "Suggested table: {n}", noOnline: "Online booking is off. Please call to book.", branch: "Branch", hours: "Opening hours", today: "Today", closedShort: "Closed", loading: "Loading the floor plan",
	received: "Your table is booked", cancelled: "Booking cancelled", status: "Your booking", keep: "Keep the link to this page. No separate message is sent. On this device it is also under My bookings.", copy: "Copy link", copied: "Link copied", cancel: "Cancel booking", sure: "Cancel this booking?", sureText: "Your table will be offered to other guests. This cannot be undone.", when: "When", where: "Address", add: "Add to order", ar: "See it on your table", view3d: "View in 3D", photo: "Photo", soldOut: "Sold out", allergens: "Allergens",
	scan: "Scan the QR code on your table to order.", cart: "Your order", send: "Send order", sent: "Your order is with the kitchen", empty: "Nothing added yet", browse: "Browse the menu", orderNote: "Note for the kitchen", progress: ["Received", "Preparing", "Ready", "Served"], orders: "Your orders", noOrders: "No orders yet.", waiter: "Call waiter", water: "Ask for water", service: "Ask for service", bill: "Ask for the bill", asked: "On its way", total: "Table total", paid: "Paid", due: "To pay", payHint: "Please pay our team at your table or the till.", tableNo: "Table {n}", noSession: "You have not joined a table", noSessionText: "Scan the QR code on your table and enter the four-digit code from our team.", join: "Join table", code: "Four-digit table code", codeText: "Ask our team for the code.", notOpen: "This table is not open yet. Our team will give you the code when it is.", emptyMenu: "The menu is on its way", noPlan: "The floor plan is not published yet", minus: "Decrease", plus: "Increase", orderOff: "Cancelled",
};
export const words = (language?: string) => (language === "en" ? EN : TR);
export const fill = (text: string, n: string | number) => text.replace("{n}", String(n));

/* --- Renk: restoranın seçtiği renklerle okunaklı metin --- */
const channels = (hex: string) => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));
function luminance(rgb: number[]) {
	const [r, g, b] = rgb.map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const ratio = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
const hex = (rgb: number[]) => `#${rgb.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;
function until(color: string, against: string, min: number) {
	const target = luminance(channels(against));
	const pull = target > 0.4 ? 0 : 255;
	let c = channels(color);
	for (let i = 0; i < 30 && ratio(luminance(c), target) < min; i++) c = c.map((v) => v + (pull - v) * 0.07);
	return hex(c);
}
export function brandStyle(brand: Portal["brand"]): CSSProperties {
	const dark = brand.theme === "dark";
	const paper = dark ? until(brand.primary, "#f4f0e7", 9) : "#fbf8f1";
	const fillColor = until(brand.accent, "#ffffff", 4.5);
	return {
		"--paper": paper,
		"--ink": dark ? "#f4f0e7" : until(brand.primary, paper, 9),
		"--sub": dark ? "#c3c9bf" : "#5d625a",
		"--surface": dark ? `color-mix(in srgb, ${paper} 90%, white)` : "#ffffff",
		"--line": dark ? `color-mix(in srgb, ${paper} 76%, white)` : "#e2dbcd",
		"--tint": dark ? `color-mix(in srgb, ${paper} 84%, white)` : "#f0eade",
		"--copper": brand.accent,
		"--copper-deep": fillColor,
		"--accent-ink": until(brand.accent, paper, 4.5),
		colorScheme: brand.theme,
	} as CSSProperties;
}

/** Haftanın günü: 0 pazartesi */
export const weekdayOf = (day: string) => (fromDay(day).getUTCDay() + 6) % 7;
/** Restoranın kendi saatine göre şu anki durum. Gece yarısını aşan kapanış da hesaba katılır. */
export function openState(p: Portal, t: Words) {
	const now = clock(new Date(), p.timezone);
	const today = weekdayOf(dayKey(new Date(), p.timezone));
	const late = p.hours[(today + 6) % 7];
	if (!late.closed && late.close <= late.open && now < late.close) return { open: true, text: fill(t.openNow, late.close) };
	const h = p.hours[today];
	if (h.closed) return { open: false, text: t.closedToday };
	if (now < h.open) return { open: false, text: fill(t.opensAt, h.open) };
	return h.close <= h.open || now < h.close ? { open: true, text: fill(t.openNow, h.close) } : { open: false, text: t.closedNow };
}
export const mapLink = (name: string, address: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${name}, ${address}`)}`;

/* --- Bu cihazda yapılan rezervasyonlar. Yalnızca bağlantı anahtarı tutulur; ayrıntı her açılışta sunucudan okunur. --- */
export type Saved = { token: string; slug: string; starts_at: string };
const SAVED = "mavero-bookings";
export function savedBookings(): Saved[] {
	try {
		const rows = JSON.parse(localStorage.getItem(SAVED) ?? "[]");
		return Array.isArray(rows) ? rows : [];
	} catch {
		return [];
	}
}
const store = (rows: Saved[]) => { try { localStorage.setItem(SAVED, JSON.stringify(rows)); } catch { /* gizli pencerede kayıt kapalı olabilir */ } };
export const saveBooking = (row: Saved) => store([row, ...savedBookings().filter((r) => r.token !== row.token)].slice(0, 20));
export const forgetBooking = (token: string) => store(savedBookings().filter((r) => r.token !== token));

/** Takvim dosyası (RFC 5545); cihazda üretilir, dışarı veri gitmez. */
export function calendarFile(r: { restaurant: string; address: string; starts_at: string; ends_at: string; guests: number }, table: string, url: string) {
	const at = (v: string) => `${new Date(v).toISOString().slice(0, 19).replace(/[-:]/g, "")}Z`;
	const safe = (v: string) => v.replace(/[\\;,]/g, "\\$&").replace(/\r?\n/g, "\\n");
	const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Mavero//TR", "BEGIN:VEVENT", `UID:${at(r.starts_at)}-${safe(table).replace(/\W/g, "")}@mavero`, `DTSTAMP:${at(new Date().toISOString())}`, `DTSTART:${at(r.starts_at)}`, `DTEND:${at(r.ends_at)}`, `SUMMARY:${safe(`${r.restaurant}, ${table}`)}`, `LOCATION:${safe(r.address)}`, `DESCRIPTION:${safe(url)}`, "END:VEVENT", "END:VCALENDAR"];
	const a = document.createElement("a");
	a.href = URL.createObjectURL(new Blob([lines.join("\r\n")], { type: "text/calendar" }));
	a.download = "rezervasyon.ics";
	a.click();
	setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/* --- Sepet: yalnızca bu cihazda, restoran bazında tutulur --- */
export type Cart = Record<string, number>;
export function useCart(slug: string) {
	const key = `mavero-cart-${slug}`;
	const [cart, set] = useState<Cart>(() => { try { return JSON.parse(localStorage.getItem(key) ?? "{}"); } catch { return {}; } });
	useEffect(() => localStorage.setItem(key, JSON.stringify(cart)), [key, cart]);
	return { cart, clear: () => set({}), put: (id: string, n: number) => set((c) => { const next = { ...c, [id]: Math.min(50, n) }; if (n < 1) delete next[id]; return next; }) };
}
type Guest = { portal: Portal; t: Words; locale: string; price: (v: string | number) => string } & ReturnType<typeof useCart>;
export const GuestContext = createContext<Guest | null>(null);
export function useGuest() {
	const v = useContext(GuestContext);
	if (!v) throw new Error("GuestShell dışında kullanıldı");
	return v;
}
export const localeOf = (p: Pick<Portal, "language">) => (p.language === "en" ? "en-GB" : "tr-TR");
export const pricer = (p: Portal) => (v: string | number) => money(v, p.currency, localeOf(p));
