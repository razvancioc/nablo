const { chromium } = require('playwright-core');
const fs=require('fs'),path=require('path');
const K=path.join(__dirname,'../node_modules/katex/dist'),J=path.join(__dirname,'../node_modules/jszip/dist/jszip.min.js'),X=path.join(__dirname,'../node_modules/xlsx/dist/xlsx.full.min.js');
(async()=>{
 const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 const p=await b.newPage({viewport:{width:1440,height:900}});
 const errs=[];p.on('pageerror',e=>errs.push('PAGEERR '+e.message));p.on('console',m=>{if(m.type()==='error')errs.push('CONSOLE '+m.text())});
 await p.route('https://cdnjs.cloudflare.com/**',async route=>{const u=route.request().url();let f=null;
   if(u.includes('jszip')) f=J; else if(u.includes('xlsx')) f=X; else if(u.includes('KaTeX')) f=path.join(K,u.split('/0.16.11/')[1]);
   if(f&&fs.existsSync(f)) route.fulfill({path:f}); else route.abort();});
 await p.goto('file://'+path.join(__dirname,'../dist/index.html')); await p.waitForTimeout(1200);
 await p.click('#bNew'); await p.waitForTimeout(300); await p.click('text=Document gol').catch(()=>p.click('text=Blank document')); await p.waitForTimeout(600);
 const sh=await p.$('#sheet'); const bb=await sh.boundingBox();
 // 1+5: R_p0.2: 240 MPa
 await p.mouse.move(bb.x+200,bb.y+150); await p.waitForTimeout(200);
 console.log('ghost', await p.evaluate(()=>document.querySelector('#ghost').classList.contains('on')));
 await p.mouse.click(bb.x+200,bb.y+150);
 await p.keyboard.type('R_p0.2: 240 MPa'); console.log('typed:', await p.inputValue('#edIn'));
 await p.keyboard.press('Enter'); await p.waitForTimeout(300);
 // 4: greek via Ctrl+G at caret
 await p.mouse.click(bb.x+200,bb.y+260); await p.keyboard.press('Control+g'); await p.keyboard.type('s:2'); console.log('greek:', await p.inputValue('#edIn'));
 await p.keyboard.press('Enter'); await p.waitForTimeout(300);
 await p.mouse.click(bb.x+200,bb.y+330); await p.keyboard.type('R_p0.2/σ='); await p.keyboard.press('Enter'); await p.waitForTimeout(400);
 console.log('units el', await p.evaluate(()=>document.querySelectorAll('#sheet .kU').length), await p.evaluate(()=>getComputedStyle(document.querySelector('#sheet .kU')).color));
 console.log('result', await p.evaluate(()=>[...document.querySelectorAll('#sheet .rg.math')].map(e=>e.textContent.slice(0,60)).join(' | ')));
 // 6 margins
 await p.click('#sheet', {position:{x:5,y:5}}).catch(()=>{});
 console.log('presets', await p.evaluate(()=>[...document.querySelectorAll('#pgMar option')].map(o=>o.textContent+(o.selected?'*':'')).join(', ')));
 await p.selectOption('#pgMar', {index:1}); await p.waitForTimeout(300);
 console.log('page', await p.evaluate(()=>JSON.stringify(CalcApp.doc.page)));
 // 3 text grip
 await p.mouse.click(bb.x+200,bb.y+420); await p.keyboard.type('"'); await p.keyboard.type('Un text destul de lung care se rupe pe mai multe randuri aici'); await p.waitForTimeout(200);
 const g=await p.$('.rg.text .grip'); const gb=await g.boundingBox(); console.log('grip', !!gb);
 await p.mouse.move(gb.x+3,gb.y+10); await p.mouse.down(); await p.mouse.move(gb.x+300,gb.y+10,{steps:8}); await p.mouse.up(); await p.waitForTimeout(300);
 console.log('text width', await p.evaluate(()=>CalcApp.doc.regions.find(r=>r.kind==='text').width));
 await p.screenshot({path:'/tmp/fix7.png'});
 console.log(errs.join('\n')||'no errors'); await b.close();
})();
