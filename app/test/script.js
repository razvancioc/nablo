const { chromium } = require('playwright-core');
const fs=require('fs'),path=require('path');
const K=path.join(__dirname,'../node_modules/katex/dist'),J=path.join(__dirname,'../node_modules/jszip/dist/jszip.min.js'),X=path.join(__dirname,'../node_modules/xlsx/dist/xlsx.full.min.js'),P='/tmp/pyo/node_modules/pyodide/';
(async()=>{
 const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 const p=await b.newPage({viewport:{width:1360,height:900}});
 const errs=[];p.on('pageerror',e=>errs.push('PAGEERR '+e.message));p.on('console',m=>{if(m.type()==='error')errs.push('CONSOLE '+m.text())});
 await p.route(/cdnjs|jsdelivr/,async route=>{const u=route.request().url();let f=null;
   if(u.includes('pyodide/v')) f=P+u.split('/full/')[1];
   else if(u.includes('jszip')) f=J; else if(u.includes('xlsx')) f=X; else if(u.includes('KaTeX')) f=path.join(K,u.split('/0.16.11/')[1]);
   if(f&&fs.existsSync(f)) route.fulfill({path:f,headers:{'access-control-allow-origin':'*','content-type':f.endsWith('.wasm')?'application/wasm':f.endsWith('.js')?'text/javascript':'application/octet-stream'}}); else {console.log('abort',u);route.abort();}});
 await p.goto('file://'+path.join(__dirname,'../dist/index.html')); await p.waitForTimeout(800);
 // blank doc: template menu
 await p.evaluate(()=>{const d=MC.blank();return d;});
 await p.click('#bNew'); await p.waitForTimeout(300); const it=await p.$('#tpl button'); if(it) await it.click(); await p.waitForTimeout(300);
 await p.click('#bScript'); await p.waitForTimeout(500);
 console.log('js out:', await p.textContent('.rg.script .sout'));
 await p.fill('.rg.script textarea','const v=[1,2,3];\nreturn v.map(x=>x*x)'); await p.waitForTimeout(900);
 console.log('js out2:', (await p.textContent('.rg.script .sout')).slice(0,80));
 await p.click('.rg.script .sl button[data-l=python]'); await p.waitForTimeout(300);
 await p.fill('.rg.script textarea','import math\n[math.sqrt(x) for x in (4, 9, 16)]'); await p.waitForTimeout(600);
 console.log('py wait:', await p.textContent('.rg.script .sout'));
 for(let i=0;i<30;i++){await p.waitForTimeout(1000); const t=await p.textContent('.rg.script .sout'); if(!/încarcă|calculează/.test(t)){console.log('py out:',t.slice(0,80), 'after',i+1,'s');break;}}
 await p.screenshot({path:'/tmp/script1.png'});
 // save and reopen -> trust bar
 const bytes=await p.evaluate(async()=>Array.from(await MC.save(CalcApp.doc)));
 fs.writeFileSync('/tmp/script.mcdx',Buffer.from(bytes));
 await p.setInputFiles('#fileIn','/tmp/script.mcdx'); await p.waitForTimeout(1500);
 console.log('reopen bar:', await p.isVisible('#fileBar'), '|', (await p.textContent('.rg.script .sout')).slice(0,90));
 await p.click('#fileBar button[data-trust]'); await p.waitForTimeout(1500);
 console.log('after trust:', (await p.textContent('.rg.script .sout')).slice(0,80), await p.isVisible('#fileBar'));
 await p.screenshot({path:'/tmp/script2.png'});
 console.log(errs.join('\n')||'no errors'); await b.close();
})();
