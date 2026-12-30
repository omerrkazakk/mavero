import {chromium} from '@playwright/test';
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH,args:['--use-angle=swiftshader']});
for(const [w,h] of [[1920,1080],[1440,900],[1280,800],[390,844]]){const page=await browser.newPage({viewport:{width:w,height:h}});await page.goto('http://127.0.0.1:5173/',{waitUntil:'networkidle'});await page.screenshot({path:`../docs/screenshots/overhaul-before/dashboard-${w}.png`,fullPage:true});await page.close()};await browser.close();
