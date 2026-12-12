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
 await p.setInputFiles('#fileIn',process.argv[2]); await p.waitForTimeout(2000);
 const si=await p.$('.rg.solve .si.m'); await si.scrollIntoViewIfNeeded(); await si.click(); await p.waitForTimeout(400);
 console.log('editor value:', await p.inputValue('#edIn'));
 await p.fill('#edIn','h.ph := 4 mm'); await p.press('#edIn','Enter'); await p.waitForTimeout(600);
 await p.screenshot({path:'/tmp/sedit.png'});
 console.log('status', await p.textContent('#stErr'), await p.textContent('#docState'));
 console.log(errs.join('\n')||'no errors'); await b.close();
})();
