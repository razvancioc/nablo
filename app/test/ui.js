const { chromium } = require('playwright-core');
const fs=require('fs'),path=require('path');
const K=path.join(__dirname,'../node_modules/katex/dist'),J=path.join(__dirname,'../node_modules/jszip/dist/jszip.min.js');
(async()=>{
 const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 const p=await b.newPage({viewport:{width:1360,height:860},deviceScaleFactor:1});
 const errs=[];p.on('pageerror',e=>errs.push('PAGEERR '+e.message));p.on('console',m=>{if(m.type()==='error')errs.push('CONSOLE '+m.text())});
 await p.route('https://cdnjs.cloudflare.com/**',async route=>{
   const u=route.request().url();
   let f=null;
   if(u.includes('jszip')) f=J; else if(u.includes('KaTeX')) f=path.join(K,u.split('/0.16.11/')[1]);
   if(f&&fs.existsSync(f)) route.fulfill({path:f}); else route.abort();
 });
 await p.goto('file://'+path.join(__dirname,'../dist/index.html'));
 await p.waitForTimeout(800);
 await p.screenshot({path:'/tmp/ui1.png'});
 const step=process.argv[2]||'';
 if(step.includes('open')){
   await p.setInputFiles('#fileIn',process.argv[3]);
   await p.waitForTimeout(1500);
   await p.screenshot({path:'/tmp/ui2.png'});
   await p.evaluate(()=>document.querySelector('#canvas').scrollTo(0,2200));
   await p.waitForTimeout(300);
   await p.screenshot({path:'/tmp/ui3.png'});
 }
 if(step.includes('edit')){
   // click demo region T := ...
   const el=await p.$$('.rg.math'); await el[3].click(); await p.waitForTimeout(300);
   await p.screenshot({path:'/tmp/ui4.png'});
   await p.fill('#edIn','T := P/n = kN*m'); await p.waitForTimeout(200);
   await p.keyboard.press('Enter'); await p.waitForTimeout(300);
   // new region by clicking empty space and typing
   const sb=await p.$('#sheet'); const bb=await sb.boundingBox();
   await p.mouse.click(bb.x+500,bb.y+800); await p.keyboard.type('z := 3*d = cm'); await p.keyboard.press('Enter');
   await p.waitForTimeout(300);
   await p.screenshot({path:'/tmp/ui5.png'});
   console.log(await p.evaluate(()=>[...document.querySelectorAll('.rg.math')].map(e=>e.textContent.slice(0,80)).join('\n')));
 }
 console.log(errs.join('\n')||'no errors');
 await b.close();
})();
