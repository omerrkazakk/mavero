import {chromium} from '@playwright/test';
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH || undefined,args:['--use-angle=swiftshader']});
const page=await browser.newPage({viewport:{width:1440,height:1000}});const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
await page.goto('http://127.0.0.1:5173/welcome',{waitUntil:'networkidle'});await page.screenshot({path:'../docs/screenshots/landing.png',fullPage:true});
await page.goto('http://127.0.0.1:5173/login',{waitUntil:'networkidle'});await page.screenshot({path:'../docs/screenshots/login.png',fullPage:true});
await page.goto('http://127.0.0.1:5173/',{waitUntil:'networkidle'});await page.mouse.click(996,633);await page.getByText('MASA DETAYI',{exact:true}).waitFor({timeout:5000});await page.waitForTimeout(1300);await page.screenshot({path:'../docs/screenshots/scene-click.png',fullPage:true});console.log('3D_CLICK: detail visible');console.log('ERRORS',JSON.stringify(errors));await browser.close();
