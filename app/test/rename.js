const { chromium } = require('playwright-core');const path=require('path'),fs=require('fs');
const K=path.join(__dirname,'../node_modules/katex/dist'),J=path.join(__dirname,'../node_modules/jszip/dist/jszip.min.js');
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});const p=await b.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.route('https://cdnjs.cloudflare.com/**',r=>{const u=r.request().url();let f=u.includes('jszip')?J:u.includes('KaTeX')?path.join(K,u.split('/0.16.11/')[1]):null;f&&fs.existsSync(f)?r.fulfill({path:f}):r.abort()});
await p.goto('file://'+path.join(__dirname,'../dist/index.html'));await p.waitForTimeout(1000);
await p.click('#docName');await p.keyboard.type('Reductor treapta 1');await p.keyboard.press('Enter');await p.waitForTimeout(200);
console.log(await p.textContent('#docName'), '|', await p.title());
const [dl]=await Promise.all([p.waitForEvent('download',{timeout:5000}).catch(()=>null),p.keyboard.press('Control+s')]);console.log('file', dl&&dl.suggestedFilename());
console.log(errs.join('\n')||'no errors');await b.close();})();
