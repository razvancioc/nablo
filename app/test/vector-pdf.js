const { chromium } = require('/home/user/mcdx-app/node_modules/playwright-core');const path=require('path'),fs=require('fs');
const R='/home/user/mcdx-app';const K=path.join(R,'node_modules/katex/dist'),J=path.join(R,'node_modules/jszip/dist/jszip.min.js');
const [file,out]=process.argv.slice(2);
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const p=await b.newPage({viewport:{width:1400,height:1000}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.route('https://cdnjs.cloudflare.com/**',r=>{const u=r.request().url();let f=u.includes('jszip')?J:u.includes('KaTeX')?path.join(K,u.split('/0.16.11/')[1]):null;f&&fs.existsSync(f)?r.fulfill({path:f}):r.abort()});
await p.goto('file://'+R+'/dist/index.html');await p.waitForTimeout(800);
await p.evaluate(()=>localStorage.setItem('calcul.lang','ro'));
await p.setInputFiles('#fileIn',file);await p.waitForTimeout(4000);
const info=await p.evaluate(async()=>{
  // zoom 1 and print look
  document.querySelector('#zoomV'); const sheet=document.querySelector('#sheet');
  sheet.classList.add('printing'); document.querySelectorAll('.pgbox,.pguide').forEach(e=>e.remove());
  const pg=CalcApp.doc.page, pages=CalcApp.pages(), hf=await CalcApp.hf();
  // canvases -> images
  sheet.querySelectorAll('canvas').forEach(c=>{try{const i=new Image();i.src=c.toDataURL();i.style.cssText=c.style.cssText;i.width=c.width;i.height=c.height;i.style.width=c.offsetWidth+'px';i.style.height=c.offsetHeight+'px';c.replaceWith(i)}catch(e){}});
  const regs=[...sheet.querySelectorAll(':scope > .rg')].filter(e=>!e.classList.contains('pagebreak')).map(e=>({e,a:e.offsetTop,b:e.offsetTop+e.offsetHeight}));
  const book=document.createElement('div'); book.id='book';
  const css=document.createElement('style'); css.textContent=`@page{size:${pg.w}px ${pg.h}px;margin:0} html,body{margin:0!important;padding:0!important;background:#fff!important;overflow:visible!important;height:auto!important}
  body>*:not(#book){display:none!important} #book .pp{position:relative;width:${pg.w}px;height:${pg.h}px;overflow:hidden;break-after:page;background:#fff}
  #book .vw{position:absolute;left:0;top:${pg.mt}px;width:${pg.w}px;overflow:hidden;clip-path:inset(3px 0 0 0)} #book .vw>.inner{position:absolute;left:0;width:${pg.w}px}
  #book .rg{position:absolute} #book .rg.sel,#book .rg:hover{box-shadow:none!important;background:transparent!important} #book .grip,#book .ro{display:none!important}
  #book .hf{position:absolute;white-space:nowrap;color:#000}`;
  document.head.appendChild(css);
  const fs_=s=>s; 
  pages.forEach(([y0,y1],i)=>{
    const pp=document.createElement('div');pp.className='pp';
    const vw=document.createElement('div');vw.className='vw';vw.style.height=(y1-y0)+'px';
    const inner=document.createElement('div');inner.className='inner '+sheet.className;inner.id='sheet';inner.style.top=(-y0)+'px';inner.style.height=(y1)+'px';
    for(const r of regs){ if(r.b<=y0||r.a>=y1) continue; const c=r.e.cloneNode(true); inner.appendChild(c);}
    vw.appendChild(inner);pp.appendChild(vw);
    for(const it of (hf||[])){const t=it.text.replace(/@PageNo/g,String(i+1)).replace(/@PagesTotal/g,String(pages.length)); if(!t.trim())continue;
      const d=document.createElement('div');d.className='hf';d.textContent=t;d.style.left=(pg.ml+it.left)+'px';d.style.top=((it.foot?pg.h-pg.mb:0)+it.top)+'px';d.style.font=`${it.size}px '${it.font||'Tahoma'}', Verdana, sans-serif`;pp.appendChild(d);}
    book.appendChild(pp);
  });
  sheet.id='sheet0'; document.body.appendChild(book);
  return {n:pages.length,w:pg.w,h:pg.h,sheetClass:sheet.className};
});
console.log(info);
await p.waitForTimeout(800);
await p.pdf({path:out,width:info.w+'px',height:info.h+'px',printBackground:true,preferCSSPageSize:true,margin:{top:0,bottom:0,left:0,right:0}});
console.log(errs.join('\n')||'no errors');await b.close();})();
