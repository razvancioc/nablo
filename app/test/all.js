const fs=require('fs'),vm=require('vm'),path=require('path');
const {DOMParser,XMLSerializer}=require('@xmldom/xmldom');
globalThis.DOMParser=DOMParser;globalThis.XMLSerializer=XMLSerializer;globalThis.JSZip=require('jszip');globalThis.XLSX=require('xlsx');
for(const f of ['core.js','mcdx.js']) vm.runInThisContext(fs.readFileSync(path.join(__dirname,'../src',f),'utf8'));
(async()=>{for(const file of process.argv.slice(2)){
 const doc=await MC.open(fs.readFileSync(file));MC.calculate(doc);
 const kinds={};doc.regions.forEach(r=>kinds[r.kind]=(kinds[r.kind]||0)+1);
 const xy=doc.regions.filter(r=>r.kind==='xyplot').map(r=>r.xy.data.map(t=>(t.y+' n='+t.xs.length+(t.error?' ERR '+t.error:''))).join('; '));
 const sv=doc.regions.filter(r=>r.kind==='solve').map(r=>r.solve.inner.filter(x=>x.math&&x.math.result&&x.math.result.error).map(x=>x.math.result.error).join('|')||'ok');
 const ch=doc.regions.filter(r=>r.kind==='chart').map(r=>(r.comp.data||[]).map(d=>d.y+' n='+d.xs.length+(d.error||'')).join('; '));
 const out=await MC.save(doc); const d2=await MC.open(out); MC.calculate(d2);
 const same=(await (await JSZip.loadAsync(out)).file('mathcad/worksheet.xml').async('string')).length;
 console.log(path.basename(file).slice(9,45),JSON.stringify(kinds),'\n  xy:',xy.join(' / '),'\n  solve:',sv.join(','),'\n  chart:',ch.join(' / '),'\n  resaved regions',d2.regions.length,'ws bytes',same);
}})().catch(e=>{console.error(e);process.exit(1)});
