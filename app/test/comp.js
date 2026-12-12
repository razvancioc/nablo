const fs=require('fs'),vm=require('vm'),path=require('path');
const {DOMParser,XMLSerializer}=require('@xmldom/xmldom');
globalThis.DOMParser=DOMParser;globalThis.XMLSerializer=XMLSerializer;globalThis.JSZip=require('jszip');globalThis.XLSX=require('xlsx');
for(const f of ['core.js','mcdx.js']) vm.runInThisContext(fs.readFileSync(path.join(__dirname,'../src',f),'utf8'));
(async()=>{const doc=await MC.open(fs.readFileSync(process.argv[2]));MC.calculate(doc);
for(const r of doc.regions) if(r.comp){console.log(r.kind,r.comp.bookError||'',r.comp.book?r.comp.book.sheets.map(s=>s.name+':'+s.rows.length):'');
 for(const x of r.comp.inner){const res=x.math.result;const o=doc.origResults[x.math.resultRef];console.log('  ',MC.toText(x.math.ast).slice(0,70),'|',res.error||(res.value?MC.valueText(res.value).slice(0,60):''),'| want',o?o.textContent.slice(0,40):'')}
 if(r.comp.data) console.log('  data',r.comp.data.map(d=>d.y+' n='+d.xs.length+(d.error||'')));}
})();
