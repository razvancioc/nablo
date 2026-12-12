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
 for(const t of ['grinda','surub','ode']){
   await p.click('#bNew'); await p.waitForTimeout(200); if(t==='grinda') await p.screenshot({path:'/tmp/tpl_menu.png'});
   await p.click(`#tpl button[data-t=${t}]`); await p.waitForTimeout(1200);
   console.log(t, await p.textContent('#stErr'), await p.textContent('#stCount'));
   await p.screenshot({path:`/tmp/tpl_${t}.png`});
 }
 // slider interaction on ode
 const s=await p.$('.ctl input[type=range]'); await s.evaluate(e=>{e.value='3';e.dispatchEvent(new Event('input',{bubbles:true}));}); await p.waitForTimeout(500);
 await p.screenshot({path:'/tmp/tpl_ode2.png'});
 const [dl]=await Promise.all([p.waitForEvent('download',{timeout:5000}).catch(()=>null),p.click('#bXls')]);
 if(dl){const f='/tmp/exp.xlsx'; await dl.saveAs(f); const XL=require('xlsx'); const wb=XL.readFile(f); console.log('xlsx sheets',wb.SheetNames.join(','), JSON.stringify(XL.utils.sheet_to_json(wb.Sheets['Variabile'],{header:1}).slice(0,5)));}
 else console.log('no download');
 console.log(errs.join('\n')||'no errors'); await b.close();
})();
