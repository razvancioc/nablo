const { chromium } = require('playwright-core');
const fs=require('fs'),path=require('path');
const K=path.join(__dirname,'../node_modules/katex/dist'),J=path.join(__dirname,'../node_modules/jszip/dist/jszip.min.js'),X=path.join(__dirname,'../node_modules/xlsx/dist/xlsx.full.min.js');
(async()=>{
 const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 const p=await b.newPage({viewport:{width:1360,height:900},acceptDownloads:true});
 const errs=[];p.on('pageerror',e=>errs.push('PAGEERR '+e.message));p.on('console',m=>{if(m.type()==='error')errs.push('CONSOLE '+m.text())});
 await p.route('https://cdnjs.cloudflare.com/**',async route=>{const u=route.request().url();let f=null;
   if(u.includes('jszip')) f=J; else if(u.includes('xlsx')) f=X; else if(u.includes('html2canvas')) f='/tmp/pdfl/node_modules/html2canvas/dist/html2canvas.min.js'; else if(u.includes('jspdf')) f='/tmp/pdfl/node_modules/jspdf/dist/jspdf.umd.min.js'; else if(u.includes('KaTeX')) f=path.join(K,u.split('/0.16.11/')[1]);
   if(f&&fs.existsSync(f)) route.fulfill({path:f}); else route.abort();});
 await p.goto('file://'+path.join(__dirname,'../dist/index.html')); await p.waitForTimeout(800);
 await p.setInputFiles('#fileIn',process.argv[2]); await p.waitForTimeout(2500);
 const t0=Date.now();
 const [dl,res]=await Promise.all([p.waitForEvent('download',{timeout:180000}), p.evaluate(()=>CalcApp.pdf())]);
 await dl.saveAs(process.argv[3]); console.log(res, (Date.now()-t0)+'ms');
 console.log(errs.join('\n')||'no errors'); await b.close();
})();
