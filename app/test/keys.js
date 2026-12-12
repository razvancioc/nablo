const { chromium } = require('playwright-core');const fs=require('fs'),path=require('path');
const D='/home/user/mcdx-app',K=path.join(D,'node_modules/katex/dist');
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});const p=await b.newPage();
await p.route('https://cdnjs.cloudflare.com/**',r=>{const u=r.request().url();const f=u.includes('KaTeX')?path.join(K,u.split('/0.16.11/')[1]):u.includes('jszip')?D+'/node_modules/jszip/dist/jszip.min.js':null;if(f&&fs.existsSync(f))r.fulfill({path:f});else r.abort();});
await p.goto('file://'+D+'/dist/index.html');await p.waitForTimeout(800);
await p.click('#bNew');await (await p.$('#tpl button')).click();await p.waitForTimeout(300);
await p.click('#bMath');await p.keyboard.type('s');await p.keyboard.press('Control+g');await p.keyboard.press('Control+Minus');await p.keyboard.type('adm');await p.keyboard.press('Control+Minus');await p.keyboard.type(' := 160 MPa');
console.log('editor:',await p.inputValue('#edIn'));await p.keyboard.press('Enter');await p.waitForTimeout(300);
console.log('sheet:',await p.evaluate(()=>MC.toText(CalcApp.doc.regions[0].math.ast)));await b.close();})();
