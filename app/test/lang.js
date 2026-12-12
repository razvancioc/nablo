const { chromium } = require('playwright-core');
const fs=require('fs'),path=require('path');
const K=path.join(__dirname,'../node_modules/katex/dist'),J=path.join(__dirname,'../node_modules/jszip/dist/jszip.min.js'),X=path.join(__dirname,'../node_modules/xlsx/dist/xlsx.full.min.js');
(async()=>{
 const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 const ctx=await b.newContext({viewport:{width:1440,height:900},locale:'ro-RO'});
 const p=await ctx.newPage();
 const errs=[];p.on('pageerror',e=>errs.push('PAGEERR '+e.message));p.on('console',m=>{if(m.type()==='error')errs.push('CONSOLE '+m.text())});
 await p.route('https://cdnjs.cloudflare.com/**',async route=>{const u=route.request().url();let f=null;
   if(u.includes('jszip')) f=J; else if(u.includes('xlsx')) f=X; else if(u.includes('KaTeX')) f=path.join(K,u.split('/0.16.11/')[1]);
   if(f&&fs.existsSync(f)) route.fulfill({path:f}); else route.abort();});
 await p.goto('file://'+path.join(__dirname,'../dist/index.html')); await p.waitForTimeout(1200);
 await p.screenshot({path:'/tmp/lang_ro.png'});
 await p.click('#langSw button[data-l=en]'); await p.waitForTimeout(2000);
 await p.screenshot({path:'/tmp/lang_en.png'});
 console.log('dirty?', await p.evaluate(()=>document.title), await p.evaluate(()=>document.documentElement.lang));
 // collect remaining Romanian-looking text
 const ro=await p.evaluate(()=>{const out=new Set();const tw=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;while((n=tw.nextNode())){const t=n.data.trim();if(!t||n.parentElement.closest('.katex,.tx,textarea,script,style'))continue;if(/[ăâîșțşţ]|\b(si|și|de|la|cu|pentru|Variabile|Foaie)\b/i.test(t))out.add(t.slice(0,80));}
  for(const e of document.querySelectorAll('[title],[aria-label],[placeholder]'))for(const a of ['title','aria-label','placeholder']){const v=e.getAttribute(a);if(v&&/[ăâîșț]/.test(v))out.add('@'+a+': '+v)}return [...out]});
 console.log(ro.join('\n'));
 await p.click('button[data-tab]:nth-of-type(3)').catch(()=>{});
 await p.click('#bNew').catch(()=>{}); await p.waitForTimeout(600); await p.screenshot({path:'/tmp/lang_en_new.png'});
 console.log(errs.join('\n')||'no errors'); await b.close();
})();
