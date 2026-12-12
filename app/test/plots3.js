const fs=require('fs'),vm=require('vm'),path=require('path');
for(const f of ['core.js','plot.js']) vm.runInThisContext(fs.readFileSync(path.join(__dirname,'../src',f),'utf8'));
const env={vars:new Map(),origin:0,depth:0};
MC.runStatement(MC.parse('a := 2'),env);
const specs=[{type:'polar',traces:[{x:'θ',y:'1 + cos(θ)'},{x:'θ',y:'a*sin(3*θ)'}],xmin:'',xmax:'',title:'Polar'},
 {type:'contour',traces:[{y:'sin(x)*cos(y)'}],xmin:'-3',xmax:'3',ymin:'-3',ymax:'3',title:'Contur'},
 {type:'surface',traces:[{y:'exp(-(x^2 + y^2)/4)*cos(x)'}],xmin:'',xmax:'',ymin:'',ymax:'',title:'Suprafață'}];
let html='<html><body style="margin:0;background:#fff">';
specs.forEach((sp,i)=>{const r={w:420,h:320,_uid:i+1,plot:{spec:sp,data:MC.evalPlot(sp,env)}}; html+=MC.plotSvg(r,{bg:true}); if(r.plot.data.some(d=>d.error)) console.log('ERR',JSON.stringify(r.plot.data.map(d=>d.error)));});
fs.writeFileSync('/tmp/p3.html',html+'</body></html>');
const { chromium } = require('playwright-core');
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});const p=await b.newPage({viewport:{width:1290,height:330}});await p.goto('file:///tmp/p3.html');await p.screenshot({path:'/tmp/p3.png'});await b.close();})();
