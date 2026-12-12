const { chromium } = require('playwright-core');
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
for(const [w,h,l] of [[1440,900,'ro'],[1440,900,'en'],[390,844,'en']]){
 const c=await b.newContext({viewport:{width:w,height:h},locale:l==='ro'?'ro-RO':'en-US',reducedMotion:'reduce'});const p=await c.newPage();
 await p.goto('file:///mnt/project-files/calcul-site/index.html');await p.waitForTimeout(500);
 await p.screenshot({path:`/tmp/site_${l}_${w}.png`,fullPage:w<500?false:true});await c.close();}
await b.close();})();
