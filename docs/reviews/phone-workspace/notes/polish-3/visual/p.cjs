const {chromium}=require('@playwright/test');
(async()=>{const b=await chromium.launch();const c=await b.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true});const p=await c.newPage();
await p.goto('http://127.0.0.1:4471/bezeg-2.0/analysis/taylor',{waitUntil:'networkidle'});await p.waitForTimeout(1200);
console.log(await p.evaluate(()=>[...document.querySelectorAll('[data-phone]')].map(e=>e.dataset.phone+':'+e.tagName+':'+e.textContent.slice(0,25))));
await p.locator('[data-phone="more-button"]').tap();await p.waitForTimeout(400);
console.log(await p.evaluate(()=>[...document.querySelectorAll('[data-phone^="menu"]')].map(e=>e.dataset.phone+':'+e.textContent.slice(0,30))));
await b.close()})();
