const { chromium } = require('playwright-core');
const fs=require('fs'),path=require('path');
const K=path.join(__dirname,'../node_modules/katex/dist'),J=path.join(__dirname,'../node_modules/jszip/dist/jszip.min.js'),X=path.join(__dirname,'../node_modules/xlsx/dist/xlsx.full.min.js');
(async()=>{
 const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 const p=await b.newPage({viewport:{width:1360,height:900},acceptDownloads:true});
 const errs=[];p.on('pageerror',e=>errs.push('PAGEERR '+e.message));p.on('console',m=>{if(m.type()==='error')errs.push('CONSOLE '+m.text())});
 await p.route('https://cdnjs.cloudflare.com/**',async route=>{const u=route.request().url();let f=null;
   if(u.includes('jszip')) f=J; else if(u.includes('xlsx')) f=X; else if(u.includes('KaTeX')) f=path.join(K,u.split('/0.16.11/')[1]);
   if(f&&fs.existsSync(f)) route.fulfill({path:f}); else route.abort();});
 await p.goto('file://'+path.join(__dirname,'../dist/index.html')); await p.waitForTimeout(800);
 await p.setInputFiles('#fileIn',process.argv[2]); await p.waitForTimeout(2500);
 // edit m := 4.5 kg -> 6 kg
 const el=await p.$$('.rg.math'); await el[0].click(); await p.waitForTimeout(300);
 console.log('editing:', await p.inputValue('#edIn')); await p.fill('#edIn','m := 6 kg'); await p.keyboard.press('Enter'); await p.keyboard.press('Escape'); await p.waitForTimeout(500);
 await Promise.all([p.waitForEvent('download'), p.click('#bSave')]); await p.waitForTimeout(800);
 await p.click('.tabs button[data-t=hist]'); await p.waitForTimeout(800);
 console.log('list:', (await p.textContent('#list')).slice(0,200));
 await p.click('#list [data-h="1"]'); await p.waitForTimeout(2500);
 console.log('diff:', (await p.textContent('#list')).slice(0,400));
 await p.screenshot({path:'/tmp/hist.png'});
 await p.click('#hRestore'); await p.waitForTimeout(2000);
 console.log('after restore first math:', await p.evaluate(()=>MC.toText(CalcApp.doc.regions.find(r=>r.kind==='math').math.ast)));
 console.log(errs.join('\n')||'no errors'); await b.close();
})();
