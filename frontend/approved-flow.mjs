import { mkdir } from "node:fs/promises";
import { chromium, expect } from "@playwright/test";
const base = "http://127.0.0.1:5173";
const browser = await chromium.launch({
	executablePath: process.env.CHROME_PATH,
	args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const customer = "Görsel Demo " + Date.now();
const errors = [],
	privateReads = [];
let watch = true,
	booking;
page.on("pageerror", (e) => errors.push(page.url() + " " + e.stack));
page.on("console", (m) => {
	if (m.type() === "error") errors.push(m.text());
});
page.on("request", (r) => {
	if (
		watch &&
		r.method() === "GET" &&
		/\/api\/(reservations|waitlist)/.test(r.url())
	)
		privateReads.push(r.url());
});
try {
	await mkdir("../docs/screenshots/approved/interactions", { recursive: true });
	await page.goto(base + "/welcome");
	await page.getByRole("link", { name: "Restoranı keşfet" }).click();
	await expect(page).toHaveURL(/\/reserve$/);
	watch = true;
	await page.getByLabel("Tarih", { exact: true }).fill("2038-04-19");
	await page.getByLabel("Uygun masa listesi").selectOption("6");
	await page.getByRole("button", { name: /Masa 06’yı seç/ }).click();
	await page.getByLabel("Misafir adı").fill(customer);
	await page.getByLabel("Telefon").fill("0000000000");
	const created = page.waitForResponse(
		(r) =>
			r.url().endsWith("/api/public/reservations") &&
			r.request().method() === "POST",
	);
	await page.getByRole("button", { name: "Rezervasyonu kaydet" }).click();
	const response = await created;
	expect(response.status()).toBe(201);
	booking = (await response.json()).id;
	await expect(page.getByRole("status")).toContainText("kaydedildi");
	await expect(
		page.getByLabel("Uygun masa listesi").locator('option[value="6"]'),
	).toHaveCount(0);
	await page.goto(base + "/guest/menu");
	for (let i = 0; i < 3; i++) {
		if (i) await page.getByRole("button", { name: "Sonraki ürün" }).click();
		await page.getByRole("button", { name: /360° incele/ }).click();
		const viewer = page.locator("model-viewer");
		await expect(viewer).toHaveCSS("opacity", "1", { timeout: 30000 });
		const orbit = await viewer.evaluate((e) => e.getCameraOrbit().theta);
		const b = await viewer.boundingBox();
		await page.mouse.move(b.x + b.width * 0.3, b.y + b.height * 0.4);
		await page.mouse.down();
		await page.mouse.move(b.x + b.width * 0.7, b.y + b.height * 0.44, {
			steps: 10,
		});
		await page.mouse.up();
		await page.waitForTimeout(250);
		expect(
			Math.abs(
				(await viewer.evaluate((e) => e.getCameraOrbit().theta)) - orbit,
			),
		).toBeGreaterThan(0.01);
		await viewer.screenshot({
			path: "../docs/screenshots/approved/interactions/dish-" + i + ".jpg",
			quality: 86,
		});
		await page.getByRole("button", { name: "Sepete ekle" }).click();
	}
	await page.goto(base + "/guest/table");
	await page.getByRole("button", { name: "Demo siparişi oluştur" }).click();
	await page.getByRole("button", { name: "Demo durumunu ilerlet" }).click();
	await page.getByRole("button", { name: "Su iste" }).click();
	await expect(page.getByRole("status")).toContainText("Su iste");
	expect(privateReads).toEqual([]);
	watch = false;
	await page.goto(base);
	await page.getByRole("button", { name: /^Masa 06 ·/ }).click();
	await page.getByRole("button", { name: "3D masa 6", exact: true }).waitFor();
	const canvas = page.locator(".mv-venue canvas");
	const first = await canvas.screenshot();
	await page
		.getByRole("button", { name: "3D masa 5", exact: true })
		.click({ force: true });
	await expect(page.locator(".mv-inspector h2")).toHaveText("Masa 05");
	await page.waitForTimeout(700);
	expect(first.equals(await canvas.screenshot())).toBeFalsy();
	await page.getByRole("button", { name: "Detayı kapat" }).click();
	await expect(page.locator(".mv-inspector")).toHaveCount(0);
	await page.getByRole("button", { name: "2D", exact: true }).click();
	await expect(page.locator(".schematic")).toBeVisible();
	await page.getByRole("button", { name: "3D", exact: true }).click();
	await expect(canvas).toBeVisible();
	await page.goto(base + "/operations?page=Rezervasyonlar");
	const rows = page.locator(".table-row").filter({ hasText: customer });
	page.once("dialog", (d) => d.accept());
	await rows.last().getByText("İptal et").click();
	await expect(rows).toHaveCount(0);
	await page.goto(base);
	await page.getByLabel("Rezervasyon tarihi").fill("2038-04-19");
	await expect(
		page.locator(".mv-track button").filter({ hasText: customer }),
	).toHaveCount(0);
	await page.getByLabel("Rezervasyon durumu").selectOption("cancelled");
	await expect(
		page.locator(".mv-track button").filter({ hasText: customer }),
	).toBeVisible();
	await page.goto(base + "/welcome");
	const chapters = page.locator(".mv-step");
	await expect(chapters).toHaveCount(9);
	async function chapter(i) {
		await chapters
			.nth(i)
			.evaluate((el) =>
				el.scrollIntoView({ block: "center", behavior: "instant" }),
			);
	}
	await chapter(1);
	await expect(page.locator(".mv-storypic canvas")).toBeVisible();
	await chapter(4);
	await expect(page.locator(".mv-story-dish canvas")).toBeVisible();
	await chapter(6);
	await expect(page.locator(".mv-story-device")).toContainText("Mutfak fişi");
	await chapter(8);
	await expect(page.locator(".mv-story-device")).toContainText(
		"Operasyonu görüntüle",
	);
	const reduced = await browser.newPage({
		viewport: { width: 390, height: 844 },
		reducedMotion: "reduce",
	});
	await reduced.addInitScript(() => {
		const original = HTMLCanvasElement.prototype.getContext;
		HTMLCanvasElement.prototype.getContext = function (type, ...args) {
			return type.startsWith("webgl")
				? null
				: original.call(this, type, ...args);
		};
	});
	await reduced.goto(base + "/welcome");
	await reduced.locator(".mv-step").nth(1).scrollIntoViewIfNeeded();
	await expect(reduced.locator("canvas")).toHaveCount(0);
	await reduced.goto(base + "/reserve");
	await reduced.getByRole("button", { name: /^Masa 06 ·/ }).click();
	await expect(reduced.locator(".schematic")).toBeVisible();
	await expect(
		reduced.getByRole("button", { name: "3D", exact: true }),
	).toBeDisabled();
	await reduced.goto(base + "/guest/menu");
	await expect(
		reduced.getByRole("button", { name: "Fotoğraf görünümü" }),
	).toBeDisabled();
	await reduced.getByRole("button", { name: "Sepete ekle" }).click();
	await reduced.close();
	expect(errors).toEqual([]);
	console.log(
		"Navigation, guest privacy, reservation create/cancel, three dish rotations, cart, table service, camera switching and return: PASS",
	);
} finally {
	if (booking) await page.request.delete(base + "/api/reservations/" + booking);
	await browser.close();
}
