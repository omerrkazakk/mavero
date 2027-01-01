// Uçtan uca senaryo: gerçek tarayıcı, gerçek API ve veritabanı.
// Kullanım: BASE=http://127.0.0.1:5173 node tests/e2e.mjs kur | servis | dogrula
// "kur" adımının ürettiği geçici test hesabı yalnızca OUT klasöründe tutulur.
import { chromium } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";

const base = process.env.BASE ?? "http://127.0.0.1:5173";
const out = process.env.OUT ?? "../.tmp/e2e";
const phase = process.argv[2] ?? "kur";
mkdirSync(out, { recursive: true });
const file = `${out}/state.json`;
const state = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
const browser = await chromium.launch({ executablePath: process.env.CHROME, args: ["--headless=new", "--use-angle=d3d11", "--ignore-gpu-blocklist", "--enable-gpu"] });
const problems = [];
async function person(storage, size = { width: 1440, height: 900 }) {
	const context = await browser.newContext({ viewport: size, storageState: storage, locale: "tr-TR" });
	const page = await context.newPage();
	page.setDefaultTimeout(15_000);
	page.on("pageerror", (e) => problems.push(e.message));
	page.on("console", (m) => m.type() === "error" && problems.push(m.text()));
	return page;
}
const ok = (text) => console.log(`✓ ${text}`);
const headers = { "X-Mavero": "1" };
const get = async (page, path) => (await page.request.get(`${base}/api${path}`)).json();
const field = (page, label) => page.getByLabel(label, { exact: true });
async function signUp(page, business, restaurant) {
	const account = { email: `${randomUUID()}@example.com`, password: randomUUID() };
	await page.goto(`${base}/kayit`);
	await field(page, "Ad soyad").fill("Deniz Yönetici");
	await field(page, "E-posta").fill(account.email);
	await field(page, "Parola").fill(account.password);
	await page.getByRole("button", { name: "Hesap aç" }).click();
	await page.getByRole("button", { name: /Yeni işletme oluştur/ }).click();
	await field(page, "İşletme adı").fill(business);
	await field(page, "Restoran adı").fill(restaurant);
	await page.getByRole("button", { name: "İşletmeyi oluştur" }).click();
	await page.getByRole("heading", { name: /için kurulum/ }).waitFor();
	const me = await get(page, "/auth/me");
	return { ...account, place: me.places.at(-1) };
}
async function addHall(page, name, kind, width, depth) {
	await page.getByRole("button", { name: "Salon ekle" }).first().click();
	const d = page.getByRole("dialog");
	await d.getByLabel("Salon adı").fill(name);
	await d.getByLabel("Alan türü").selectOption(kind);
	await d.getByLabel("En (metre)").fill(String(width));
	await d.getByLabel("Derinlik (metre)").fill(String(depth));
	await d.getByRole("button", { name: "Salonu ekle" }).click();
	await page.getByRole("tab", { name, selected: true }).waitFor();
}
const pin = (page, n) => page.locator(".pin", { hasText: new RegExp(`^${n}$`) });
/** Masanın tablasından tutup sürükler */
async function drag(page, n, dx, dy) {
	const b = await pin(page, n).boundingBox();
	const [x, y] = [b.x + b.width / 2 + 16, b.y + b.height + 12];
	await page.mouse.move(x, y);
	await page.mouse.down();
	await page.mouse.move(x + dx / 2, y + dy / 2, { steps: 6 });
	await page.mouse.move(x + dx, y + dy, { steps: 6 });
	await page.mouse.up();
}
const pose = async (page) => Object.fromEntries(await Promise.all([["x", "Yatay (m)"], ["z", "Dikey (m)"], ["a", "Açı (°)"]].map(async ([k, l]) => [k, Number(await field(page, l).inputValue())])));

if (phase === "kur") {
	const owner = await person();
	const a = await signUp(owner, "Liman İşletmeleri", "Liman Sofrası");
	ok("1  Yeni işletme ve restoran oluşturuldu");
	await owner.goto(`${base}/studio/tasarim`);
	await addHall(owner, "Bahçe", "terrace", 8, 6);
	await addHall(owner, "Ana salon", "indoor", 12, 8);
	ok("2  İki salon eklendi");
	await owner.locator(".work canvas").waitFor();
	await owner.waitForTimeout(2500);
	const source = await owner.getByRole("button", { name: "Kare, 4 kişi" }).boundingBox();
	const stage = await owner.locator(".work canvas").boundingBox();
	await owner.mouse.move(source.x + 40, source.y + 40);
	await owner.mouse.down();
	await owner.mouse.move(stage.x + stage.width * 0.4, stage.y + stage.height * 0.5, { steps: 12 });
	await owner.mouse.up();
	await pin(owner, "01").waitFor();
	await owner.getByRole("button", { name: "Yuvarlak, 2 kişi" }).click();
	await owner.getByRole("button", { name: "Dikdörtgen, 6 kişi" }).click();
	await owner.getByRole("button", { name: "Monstera" }).first().click().catch(() => {});
	await owner.getByRole("tab", { name: "Bahçe" }).click();
	await owner.getByRole("button", { name: "Yuvarlak, 4 kişi" }).click();
	await pin(owner, "04").waitFor();
	ok("3  Sürükleyip bırakarak ve tıklayarak 2, 4, 6 kişilik masalar eklendi");
	await owner.getByRole("tab", { name: "Ana salon" }).click();
	await pin(owner, "01").click();
	await owner.waitForTimeout(700);
	const before = await pose(owner);
	await drag(owner, "01", -90, 50);
	const moved = await pose(owner);
	assert.ok(Math.abs(moved.x - before.x) > 0.4, `taşınmadı ${JSON.stringify([before, moved])}`);
	ok(`4  Masa 01 3D sahnede taşındı (${before.x}, ${before.z}) → (${moved.x}, ${moved.z})`);
	await owner.getByRole("button", { name: "Döndür", exact: true }).click();
	await drag(owner, "01", -70, 40);
	const turned = await pose(owner);
	assert.notEqual(turned.a, moved.a);
	ok(`5  Masa 01 3D sahnede döndürüldü: ${turned.a}°`);
	await owner.getByRole("button", { name: "Geri al" }).click();
	assert.equal((await pose(owner)).a, moved.a);
	await owner.getByRole("button", { name: "Yinele" }).click();
	await owner.screenshot({ path: `${out}/tasarim.png` });
	await owner.getByRole("button", { name: "Kaydet", exact: true }).click();
	await owner.getByText("Taslak kaydedildi").waitFor();
	assert.equal((await get(owner, `/branches/${a.place.branch_id}/layout`)).halls.length, 0, "taslak yayına sızdı");
	await owner.getByRole("button", { name: "Yayınla" }).click();
	await owner.getByText(/Plan yayınlandı/).waitFor();
	ok("6  Taslak kaydedildi, ayrı adımda yayınlandı");
	await owner.reload();
	await owner.getByRole("tab", { name: "Ana salon" }).click();
	await pin(owner, "01").click();
	assert.deepEqual(await pose(owner), turned);
	ok("7  Sayfa yenilendi, konum ve açı aynı");

	const guest = await person();
	await guest.goto(`${base}/r/${a.place.slug}`);
	await guest.locator(".days button").nth(1).click();
	await guest.getByRole("button", { name: "19:00", exact: true }).click();
	await guest.getByRole("button", { name: "Ana salon" }).click();
	await guest.locator(".pin:enabled", { hasText: "01" }).click();
	await guest.getByRole("button", { name: "Masa 01 ile devam et" }).click();
	await guest.getByLabel("Ad soyad").fill("Ece Misafir");
	await guest.getByLabel("Telefon").fill("0555 111 22 33");
	await guest.screenshot({ path: `${out}/portal.png` });
	await guest.getByRole("button", { name: "Rezervasyonu onayla" }).click();
	await guest.getByRole("heading", { name: "Rezervasyonunuz alındı" }).waitFor();
	ok("8  Müşteri sayfasından yeni eklenen masaya rezervasyon yapıldı");
	const portal = await get(guest, `/public/r/${a.place.slug}`);
	const day = new Date(Date.parse(`${portal.today}T12:00:00Z`) + 864e5).toISOString().slice(0, 10);
	await owner.goto(`${base}/studio/rezervasyonlar?gun=${day}`);
	await owner.getByRole("button", { name: "Ece Misafir" }).waitFor();
	const [row] = await get(owner, `/branches/${a.place.branch_id}/reservations?day=${day}`);
	ok("9  Rezervasyon yönetim panelinde göründü");
	const root = `${base}/api/public/r/${a.place.slug}/${a.place.branch_id}`;
	const body = { date: day, time: "19:30", guests: 2, table_id: row.table_id, name: "Çakışan Kişi", phone: "0555 000 99 88" };
	const clash = await guest.request.post(`${root}/reservations`, { headers, data: body });
	assert.equal(clash.status(), 409);
	const race = await Promise.all(Array.from({ length: 5 }, () => guest.request.post(`${root}/reservations`, { headers, data: { ...body, time: "14:00" } })));
	assert.deepEqual(race.map((r) => r.status()).sort(), [201, 409, 409, 409, 409]);
	ok("10 Çakışan istek 409 ile reddedildi; aynı anda gelen 5 istekten yalnızca 1'i kabul edildi");
	await owner.goto(`${base}/studio/tasarim`);
	await owner.getByRole("tab", { name: "Ana salon" }).click();
	await pin(owner, "01").click();
	await owner.getByRole("button", { name: "Sil", exact: true }).click();
	await owner.getByText(/Masa 01 silinemez/).waitFor();
	ok("11 Rezervasyonu olan masanın silinmesi engellendi");
	const slot = { date: day, time: "19:00", guests: 2 };
	const open = async () => (await (await guest.request.post(`${root}/availability`, { headers, data: slot })).json()).some((x) => x.table_id === row.table_id);
	assert.equal(await open(), false);
	await guest.getByRole("button", { name: "Rezervasyonu iptal et" }).click();
	await guest.getByRole("dialog").getByRole("button", { name: "Rezervasyonu iptal et" }).click();
	await guest.getByRole("heading", { name: "Rezervasyon iptal edildi" }).waitFor();
	assert.equal(await open(), true);
	ok("12 İptal edildi, masa aynı saat için yeniden uygun");

	const other = await person();
	const b = await signUp(other, "Çınar Grup", "Çınar Bistro");
	for (const path of ["layout/draft", "reservations", "live", "orders", "customers"]) assert.ok([403, 404].includes((await other.request.get(`${base}/api/branches/${a.place.branch_id}/${path}`)).status()), path);
	assert.ok([403, 404].includes((await other.request.get(`${base}/api/restaurants/${a.place.restaurant_id}/settings`)).status()));
	assert.equal((await get(other, `/branches/${b.place.branch_id}/customers`)).length, 0);
	assert.equal((await get(other, `/branches/${b.place.branch_id}/layout/draft`)).halls.length, 0);
	ok("13 İkinci restoran oluşturuldu; birincinin hiçbir kaydına erişemiyor");
	writeFileSync(file, JSON.stringify({ a, b, pose: turned, table: row.table_id, day }));
}
if (phase === "servis") {
	const { a } = state;
	const owner = await person();
	await owner.goto(`${base}/giris?sonra=/studio/menu`);
	await field(owner, "E-posta").fill(a.email);
	await field(owner, "Parola").fill(a.password);
	await owner.getByRole("button", { name: "Giriş yap" }).click();
	await owner.getByRole("button", { name: "Kategori ekle" }).last().click();
	await owner.getByLabel("Kategori adı").fill("Ana yemekler");
	await owner.getByRole("dialog").getByRole("button", { name: "Kaydet" }).click();
	await owner.getByRole("button", { name: "Ürün ekle" }).click();
	const d = owner.getByRole("dialog");
	await d.getByLabel("Ürün adı").fill("Izgara levrek");
	await d.getByLabel("Fiyat (TRY)").fill("620,50");
	await d.locator("input[type=file]").first().setInputFiles("public/images/dish-apple-tart.webp");
	await d.locator("img").waitFor();
	await d.getByRole("button", { name: "Ürünü kaydet" }).click();
	await owner.getByText("Izgara levrek").waitFor();
	ok("Menüye fotoğraflı ürün eklendi");
	await owner.goto(`${base}/servis`);
	await owner.locator(".tables button", { hasText: "01" }).click();
	await owner.getByRole("button", { name: "Masayı aç" }).click();
	const code = await owner.locator(".code b").textContent();
	const qr = (await get(owner, `/branches/${a.place.branch_id}/tables`)).find((t) => t.number === "1" || t.number === "01").qr_code;
	const guest = await person(undefined, { width: 390, height: 844 });
	await guest.goto(`${base}/t/${qr}`);
	await guest.getByLabel("Dört haneli masa kodu").fill(code);
	await guest.getByRole("button", { name: "Masaya katıl" }).click();
	await guest.getByRole("button", { name: "Sepete ekle" }).click();
	await guest.screenshot({ path: `${out}/urun.png` });
	await guest.getByRole("link", { name: "Masam" }).click();
	await guest.getByRole("button", { name: /Siparişi gönder/ }).click();
	await guest.getByText("Siparişiniz mutfağa iletildi").waitFor();
	await guest.getByRole("button", { name: "Hesap iste" }).click();
	await guest.screenshot({ path: `${out}/masa.png` });
	ok("Misafir QR ve kodla masaya katıldı, sipariş verdi, hesap istedi");
	await owner.getByRole("link", { name: "Mutfak" }).click();
	await owner.getByRole("button", { name: "Hazırlamaya başla" }).click();
	await owner.screenshot({ path: `${out}/mutfak.png` });
	await owner.getByRole("button", { name: "Hazır", exact: true }).click();
	await owner.getByRole("link", { name: "Servis" }).click();
	await owner.locator(".tables button", { hasText: "01" }).click();
	await owner.getByRole("button", { name: "Servis edildi" }).click();
	await guest.locator('.progress [aria-current="step"]', { hasText: "Serviste" }).waitFor();
	ok("Mutfak hazırladı, servis etti; misafir ekranı kendiliğinden güncellendi");
	await owner.getByRole("link", { name: "Kasa" }).click();
	await owner.locator(".till section button").first().click();
	await owner.getByRole("button", { name: "2'e böl" }).click();
	for (const last of [false, true]) {
		await owner.getByRole("button", { name: /ödeme kaydet/ }).click();
		await owner.getByRole("dialog").getByRole("button", { name: "Ödemeyi kaydet" }).click();
		if (!last) await owner.locator(".facts div").nth(1).waitFor();
	}
	await owner.screenshot({ path: `${out}/kasa.png` });
	await owner.getByRole("button", { name: "Adisyonu kapat" }).click();
	await owner.getByText("Adisyon kapatıldı, masa boşaldı").waitFor();
	const day = (await get(owner, `/branches/${a.place.branch_id}/live`)).today;
	assert.equal((await get(owner, `/branches/${a.place.branch_id}/reports?start=${day}&end=${day}`)).revenue, "620.50");
	ok("Hesap ikiye bölünerek kaydedildi, adisyon kapandı, rapor 620,50 gösteriyor");
	writeFileSync(file, JSON.stringify({ ...state, served: true }));
}
if (phase === "dogrula") {
	const { a, b } = state;
	const owner = await person();
	await owner.goto(`${base}/giris?sonra=/studio/tasarim`);
	await field(owner, "E-posta").fill(a.email);
	await field(owner, "Parola").fill(a.password);
	await owner.getByRole("button", { name: "Giriş yap" }).click();
	await owner.getByRole("tab", { name: "Ana salon" }).click();
	await pin(owner, "01").click();
	assert.deepEqual(await pose(owner), state.pose);
	const rows = await get(owner, `/branches/${a.place.branch_id}/reservations?day=${state.day}`);
	assert.deepEqual(rows.map((r) => r.status).sort(), ["cancelled", "confirmed"]);
	if (state.served) assert.equal((await get(owner, `/restaurants/${a.place.restaurant_id}/menu`))[0].items[0].price, "620.50");
	assert.equal((await owner.request.get(`${base}/api/branches/${b.place.branch_id}/live`)).status() >= 403, true);
	ok("Yeniden başlatmadan sonra plan, rezervasyonlar ve menü yerinde");
}
await browser.close();
if (problems.length) { console.log("Konsol hataları:", [...new Set(problems)].join("\n")); process.exitCode = 1; } else ok("Konsolda hata yok");
