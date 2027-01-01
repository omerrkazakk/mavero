const cache = new Map<string, Intl.DateTimeFormat>();
function format(value: string | Date, timeZone: string | undefined, options: Intl.DateTimeFormatOptions, locale = "tr-TR") {
	const key = JSON.stringify([locale, timeZone, options]);
	let f = cache.get(key);
	if (!f) {
		f = new Intl.DateTimeFormat(locale, { timeZone, ...options });
		cache.set(key, f);
	}
	return f.format(new Date(value));
}
export const clock = (v: string | Date, tz?: string) =>
	format(v, tz, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
export const shortDay = (v: string | Date, tz?: string, locale?: string) =>
	format(v, tz, { day: "numeric", month: "long", weekday: "short" }, locale);
export const longDay = (v: string | Date, tz?: string, locale?: string) =>
	format(v, tz, { day: "numeric", month: "long", year: "numeric", weekday: "long" }, locale);
/** Restoranın saat diliminde YYYY-MM-DD */
export const dayKey = (v: string | Date, tz?: string) =>
	format(v, tz, { year: "numeric", month: "2-digit", day: "2-digit" }, "sv-SE");
/** Gün başından itibaren dakika */
export function minutes(v: string | Date, tz?: string) {
	const [h, m] = clock(v, tz).split(":").map(Number);
	return h * 60 + m;
}
/** "2027-01-01" gününü saat diliminden bağımsız yazmak için öğlen UTC kullanılır */
export const fromDay = (day: string) => new Date(`${day}T12:00:00Z`);
export function addDays(day: string, n: number) {
	const d = fromDay(day);
	d.setUTCDate(d.getUTCDate() + n);
	return d.toISOString().slice(0, 10);
}
export function money(value: string | number, currency = "TRY", locale = "tr-TR") {
	const n = Number(value);
	return new Intl.NumberFormat(locale, {
		style: "currency",
		currency,
		currencyDisplay: "narrowSymbol",
		minimumFractionDigits: Number.isInteger(n) ? 0 : 2,
	}).format(n);
}
export function since(v: string) {
	const m = Math.max(0, Math.floor((Date.now() - Date.parse(v)) / 60_000));
	return m < 1 ? "şimdi" : m < 60 ? `${m} dk` : `${Math.floor(m / 60)} sa ${m % 60} dk`;
}
/** Masa numarası: 6 → 06 */
export const no = (n: string) => (/^\d$/.test(n) ? `0${n}` : n);
export const STATUS: Record<string, string> = {
	confirmed: "Onaylı",
	seated: "Masada",
	completed: "Tamamlandı",
	cancelled: "İptal",
	no_show: "Gelmedi",
};
export const ORDER: Record<string, string> = {
	received: "Alındı",
	preparing: "Hazırlanıyor",
	ready: "Hazır",
	served: "Servis edildi",
	cancelled: "İptal",
};
export const REQUEST: Record<string, string> = {
	waiter: "Garson çağırıyor",
	water: "Su istiyor",
	napkin: "Peçete istiyor",
	service: "Servis istiyor",
	bill: "Hesap istiyor",
	online_booking: "Yeni çevrimiçi rezervasyon",
};
export const METHOD: Record<string, string> = { cash: "Nakit", card: "Kart", other: "Diğer" };
