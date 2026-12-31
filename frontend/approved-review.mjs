import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";
const pass = process.argv[2] || "final";
const dir = "../docs/screenshots/approved/" + pass;
await mkdir(dir, { recursive: true });
const browser = await chromium.launch({
	executablePath: process.env.CHROME_PATH,
	args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
let failed = false;
try {
	for (const [width, height] of [
		[1440, 900],
		[390, 844],
		[1920, 1080],
		[1280, 800],
		[768, 1024],
	]) {
		const page = await browser.newPage({ viewport: { width, height } });
		page.on("pageerror", (err) => {
			console.error(err.message);
			failed = true;
		});
		page.on("console", (m) => {
			if (m.type() === "error") {
				console.error(m.text());
				failed = true;
			}
		});
		for (const [name, path] of [
			["landing", "/welcome"],
			["control", "/"],
			["reserve", "/reserve"],
			["menu", "/guest/menu"],
			["table", "/guest/table"],
		]) {
			await page.goto("http://127.0.0.1:5173" + path, {
				waitUntil: "networkidle",
			});
			if (name === "table") {
				await page.goto("http://127.0.0.1:5173/guest/menu");
				await page.getByRole("button", { name: "Sepete ekle" }).click();
				await page.goto("http://127.0.0.1:5173/guest/table");
				await page
					.getByRole("button", { name: "Demo siparişi oluştur" })
					.click();
				await page
					.getByRole("button", { name: "Demo durumunu ilerlet" })
					.click();
			}
			await page.waitForTimeout(name === "landing" ? 1250 : 180);
			const overflow = await page.evaluate(
				() => document.documentElement.scrollWidth > innerWidth,
			);
			if (overflow) {
				failed = true;
				console.error("overflow", name, width);
			}
			await page.screenshot({
				path: dir + "/" + name + "-" + width + ".jpg",
				quality: 85,
			});
			if (name === "control") {
				await page.getByRole("button", { name: /^Masa 06 ·/ }).click();
				await page.locator(".mv-venue canvas").waitFor({ timeout: 20000 });
				await page.getByAltText("Seçili masanın yakın perspektifi").waitFor({timeout:30000});
 await page.waitForTimeout(450);
				await page.screenshot({
					path: dir + "/inspection-" + width + ".jpg",
					quality: 85,
				});
			}
		}
		console.log("captured", width);
		await page.close();
	}
} finally {
	await browser.close();
}
if (failed) process.exitCode = 1;
