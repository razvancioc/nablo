const { chromium } = require('playwright-core');
const fs=require('fs'),path=require('path');
const K=path.join(__dirname,'../node_modules/katex/dist'),J=path.join(__dirname,'../node_modules/jszip/dist/jszip.min.js'),X=path.join(__dirname,'../node_modules/xlsx/dist/xlsx.full.min.js');
(async()=>{
 const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 const p=await b.newPage({viewport:{width:1360,height:900},deviceScaleFactor:1});
 const errs=[];p.on('pageerror',e=>errs.push('PAGEERR '+e.message));p.on('console',m=>{if(m.type()==='error')errs.push('CONSOLE '+m.text())});
 await p.route('https://cdnjs.cloudflare.com/**',async route=>{const u=route.request().url();let f=null;
   if(u.includes('jszip')) f=J; else if(u.includes('xlsx')) f=X; else if(u.includes('KaTeX')) f=path.join(K,u.split('/0.16.11/')[1]);
   if(f&&fs.existsSync(f)) route.fulfill({path:f}); else route.abort();});
 await p.goto('file://'+path.join(__dirname,'../dist/index.html')); await p.waitForTimeout(800);
 const file=process.argv[2], tag=process.argv[3], sels=process.argv.slice(4);
 await p.setInputFiles('#fileIn',file); await p.waitForTimeout(2500);
 console.log(await p.evaluate(()=>[...new Set([...document.querySelectorAll('.rg')].map(e=>e.className))].join(' | ')));
 let i=0;
 for(const s of sels){ const ok=await p.evaluate(s=>{const e=document.querySelector(s); if(!e) return false; e.scrollIntoView({block:'start'}); document.querySelector('#canvas').scrollBy(0,-60); return true;},s); await p.waitForTimeout(400); if(ok) await p.screenshot({path:`/tmp/${tag}_${i++}.png`}); else console.log('missing',s); }
 console.log(errs.join('\n')||'no errors'); await b.close();
})();
