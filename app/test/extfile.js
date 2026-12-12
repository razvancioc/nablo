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
 console.log('bar:', await p.textContent('#fileBar'), '|', await p.textContent('#stErr'));
 await p.screenshot({path:'/tmp/ext_0.png'});
 await p.setInputFiles('input[accept=".xlsx,.xls,.xlsm,.csv,.txt,.mcdx"]','/tmp/sample.xlsx'); 
 await p.evaluate(()=>{});
 // emulate the pick target: click button first
 await p.waitForTimeout(300);
 console.log('after (no target yet):', await p.textContent('#stErr'));
 const [fc]=await Promise.all([p.waitForEvent('filechooser'), p.click('#fileBar button')]); await fc.setFiles('/tmp/sample.xlsx'); await p.waitForTimeout(1500);
 console.log('after pick:', await p.textContent('#stErr'), '| bar visible:', await p.isVisible('#fileBar'));
 await p.screenshot({path:'/tmp/ext_1.png'});
 // reopen: should restore from IndexedDB
 await p.setInputFiles('#fileIn',process.argv[2]); await p.waitForTimeout(2500);
 console.log('reopen:', await p.textContent('#stErr'), '| bar visible:', await p.isVisible('#fileBar'));
 console.log(errs.join('\n')||'no errors'); await b.close();
})();
