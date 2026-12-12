const fs=require('fs'),vm=require('vm'),path=require('path');
const {DOMParser,XMLSerializer}=require('@xmldom/xmldom');
globalThis.DOMParser=DOMParser;globalThis.XMLSerializer=XMLSerializer;globalThis.JSZip=require('jszip');globalThis.XLSX=require('xlsx');
for(const f of ['core.js','mcdx.js']) vm.runInThisContext(fs.readFileSync(path.join(__dirname,'../src',f),'utf8'));
const MC=globalThis.MC;
(async()=>{
 const file=process.argv[2];
 const doc=await MC.open(fs.readFileSync(file));
 MC.calculate(doc);
 let n=0,bad=0,err=0,cmp=0;
 const items=[];
 for(const r of doc.regions){ if(r.kind==='math') items.push(r.math); if(r.kind==='text') r.text.inline.forEach(x=>items.push(x.math)); }
 for(const m of items){
   n++;
   const res=m.result;
   if(res.error && (m.ast.t==='eval'||(m.ast.t==='define'))){err++; if(err<15) console.log('ERR',m.resultRef,res.error,MC.toText(m.ast).slice(0,120));}
   const o=doc.origResults[m.resultRef]; if(!o||!res.value) continue;
   const re=o.getElementsByTagName('ml:real')[0]; if(!re) continue;
   let want=parseFloat(re.textContent); const ur=o.getElementsByTagName('u:unitReference')[0]; if(ur&&!res.unit){const F={liter:1e-3,mm:1e-3,cm:1e-2,kN:1e3,MPa:1e6,kPa:1e3}; want*=F[ur.getAttribute('unit')]||1;} const got=res.value.v/(res.unit?res.unit.q.v:1); cmp++;
   if(Math.abs(want-got)>1e-9*Math.max(1,Math.abs(want))){bad++; if(bad<15) console.log('DIFF',m.resultRef,want,got,MC.toText(m.ast).slice(0,140));}
 }
 console.log({regions:doc.regions.length,items:n,compared:cmp,diff:bad,errors:err});
 // round trip text
 let rt=0;
 for(const m of items){ const t=MC.toText(m.ast); try{ const a=MC.parse(t); const t2=MC.toText(a); if(t2!==t){rt++; if(rt<10)console.log('RT',t,'\n  ->',t2);} }catch(e){rt++; if(rt<10) console.log('RTERR',e.message,t);} }
 console.log('roundtrip mismatches',rt);
 const out=await MC.save(doc); fs.writeFileSync('/tmp/out.mcdx',out); console.log('saved',out.length);
})().catch(e=>{console.error(e);process.exit(1)});
