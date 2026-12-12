const { chromium } = require('playwright-core');
const fs=require('fs'),path=require('path');
const K=path.join(__dirname,'../node_modules/katex/dist'),J=path.join(__dirname,'../node_modules/jszip/dist/jszip.min.js'),X=path.join(__dirname,'../node_modules/xlsx/dist/xlsx.full.min.js');
(async()=>{
 const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 const p=await b.newPage({viewport:{width:1360,height:900}});
 const errs=[];p.on('pageerror',e=>errs.push('PAGEERR '+e.message));p.on('console',m=>{if(m.type()==='error')errs.push('CONSOLE '+m.text())});
 await p.route('https://cdnjs.cloudflare.com/**',async route=>{const u=route.request().url();let f=null;
   if(u.includes('jszip')) f=J; else if(u.includes('xlsx')) f=X; else if(u.includes('KaTeX')) f=path.join(K,u.split('/0.16.11/')[1]);
   if(f&&fs.existsSync(f)) route.fulfill({path:f}); else route.abort();});
 await p.goto('file://'+path.join(__dirname,'../dist/index.html')); await p.waitForTimeout(800);
 await p.click('#bNew'); await p.waitForTimeout(200); await (await p.$('#tpl button')).click(); await p.waitForTimeout(300);
 for (const l of process.argv.slice(2)) { await p.click('#bMath'); await p.fill('#edIn', l); await p.keyboard.press('Enter'); await p.waitForTimeout(150); }
 await p.keyboard.press('Escape'); await p.waitForTimeout(300);
 console.log(await p.evaluate(()=>[...document.querySelectorAll('.rg.math')].map(e=>e.textContent.replace(/\s+/g,' ').slice(-40)+(e.querySelector('.ck')?' ['+e.querySelector('.ck').textContent+']':'')).join('\n')));
 console.log('summary:', await p.textContent('.chksum').catch(()=>'none'));
 await p.screenshot({path:'/tmp/checks.png'});
 console.log(errs.join('\n')||'no errors'); await b.close();
})();
