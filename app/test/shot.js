const { chromium } = require('playwright-core');const fs=require('fs'),path=require('path');
const K=path.join(__dirname,'../node_modules/katex/dist'),J=path.join(__dirname,'../node_modules/jszip/dist/jszip.min.js');
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});const p=await b.newPage({viewport:{width:1360,height:900}});
const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.route('https://cdnjs.cloudflare.com/**',r=>{const u=r.request().url();const f=u.includes('jszip')?J:path.join(K,u.split('/0.16.11/')[1]);fs.existsSync(f)?r.fulfill({path:f}):r.abort();});
await p.goto('file://'+path.join(__dirname,'../dist/index.html'));await p.waitForTimeout(700);
await p.evaluate(()=>document.querySelector('#canvas').scrollTo(0,700));await p.waitForTimeout(300);
await p.screenshot({path:'/tmp/v2a.png'});
await p.evaluate(()=>document.querySelector('#canvas').scrollTo(0,1150));await p.waitForTimeout(300);
await p.screenshot({path:'/tmp/v2b.png'});
// open plot editor
await (await p.$('.rg.plot')).click(); await p.waitForTimeout(300); await p.screenshot({path:'/tmp/v2c.png'});
// open program editor
await p.keyboard.press('Escape');
const progs=await p.$$('.rg.math'); for(const e of progs){ if((await e.textContent()).includes('for')){ await e.click(); break; } }
await p.waitForTimeout(300); await p.screenshot({path:'/tmp/v2d.png'});
console.log(errs.join('\n')||'no errors');await b.close();})();
