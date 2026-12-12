const { chromium } = require('playwright-core');
const fs=require('fs'),path=require('path');
const K=path.join(__dirname,'../node_modules/katex/dist'),J=path.join(__dirname,'../node_modules/jszip/dist/jszip.min.js'),X=path.join(__dirname,'../node_modules/xlsx/dist/xlsx.full.min.js');
(async()=>{
 const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 const p=await b.newPage({viewport:{width:+(process.argv[4]||1440),height:900}});
 const errs=[];p.on('pageerror',e=>errs.push('PAGEERR '+e.message));p.on('console',m=>{if(m.type()==='error')errs.push('CONSOLE '+m.text())});
 await p.route('https://cdnjs.cloudflare.com/**',async route=>{const u=route.request().url();let f=null;
   if(u.includes('jszip')) f=J; else if(u.includes('xlsx')) f=X; else if(u.includes('KaTeX')) f=path.join(K,u.split('/0.16.11/')[1]);
   if(f&&fs.existsSync(f)) route.fulfill({path:f}); else route.abort();});
 await p.goto('file://'+path.join(__dirname,'../dist/index.html')); await p.waitForTimeout(800);
 await p.setInputFiles('#fileIn',process.argv[2]); await p.waitForTimeout(2500);
 await p.evaluate(t=>{const e=[...document.querySelectorAll('.rg.math')].find(e=>e.textContent.includes(t)); e.scrollIntoView({block:'center'});},process.argv[3]);
 await p.waitForTimeout(300);
 // select via sidebar-like: dispatch pointer on region
 const el=await p.evaluateHandle(t=>[...document.querySelectorAll('.rg.math')].find(e=>e.textContent.includes(t)),process.argv[3]);
 const bb=await el.boundingBox(); await p.mouse.move(bb.x+12,bb.y+bb.height/2); await p.mouse.down(); await p.mouse.up(); await p.waitForTimeout(300);
 console.log('insp:', (await p.textContent('#insp')).replace(/\s+/g,' ').slice(0,300));
 await p.screenshot({path:'/tmp/insp.png'});
 const c=await p.$('#insp .conv button:not(:disabled)'); if(c){ await c.click(); await p.waitForTimeout(400); console.log('after conv:', (await p.textContent('#insp .readout')).replace(/\s+/g,' ')); await p.screenshot({path:'/tmp/insp2.png'}); }
 console.log(errs.join('\n')||'no errors'); await b.close();
})();
