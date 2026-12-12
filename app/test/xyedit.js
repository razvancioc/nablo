const fs=require('fs'),vm=require('vm'),path=require('path');
const {DOMParser,XMLSerializer}=require('@xmldom/xmldom');
globalThis.DOMParser=DOMParser;globalThis.XMLSerializer=XMLSerializer;globalThis.JSZip=require('jszip');globalThis.XLSX=require('xlsx');
for(const f of ['core.js','mcdx.js']) vm.runInThisContext(fs.readFileSync(path.join(__dirname,'../src',f),'utf8'));
(async()=>{
 const doc=await MC.open(fs.readFileSync(process.argv[2])); MC.calculate(doc);
 const r=doc.regions.find(r=>r.kind==='xyplot');
 console.log('before', r.xy.data.map(t=>t.y+':'+t.ys.slice(0,3).map(v=>v.toFixed(2))).join(';'));
 r.xy.ys[0].e=MC.parse('forces*2'); r.xy.xdom.lo=3; r.xy.xdom.hi=10; r.dirty=true;
 const out=await MC.save(doc); const d2=await MC.open(out); MC.calculate(d2);
 const r2=d2.regions.find(r=>r.kind==='xyplot');
 console.log('after', r2.xy.data.map(t=>t.y+':'+t.ys.slice(0,3).map(v=>v.toFixed(2))).join(';'), JSON.stringify(r2.xy.xdom));
})();
