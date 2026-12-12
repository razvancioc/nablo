const fs=require('fs'),vm=require('vm');
const {DOMParser,XMLSerializer}=require('@xmldom/xmldom');globalThis.DOMParser=DOMParser;globalThis.XMLSerializer=XMLSerializer;globalThis.JSZip=require('jszip');
for(const f of ['core.js','mcdx.js']) vm.runInThisContext(fs.readFileSync(__dirname+'/../src/'+f,'utf8'));
const env={vars:new Map(),origin:0,depth:0};
const lines=fs.readFileSync(__dirname+'/v2cases.txt','utf8').split('\n---\n');
for(const src of lines){ if(!src.trim())continue; let ast; try{ast=MC.parse(src);}catch(e){console.log('PARSE ERR',e.message,'|',src);continue;}
 const out=MC.runStatement(ast,env);
 const t=MC.toText(ast); let rt='';try{rt=MC.toText(MC.parse(t))===t?'':' [RT DIFF: '+MC.toText(MC.parse(t))+']'}catch(e){rt=' [RT ERR '+e.message+']'}
 console.log(src.replace(/\n/g,' ⏎ ').slice(0,70).padEnd(70),'=>',out.error?'ERR '+out.error: out.value? (MC.isM(out.value)? '['+out.value.data.map(q=>+q.v.toPrecision(6)).join(', ')+']' : MC.valueText(out.value,{precision:4})):'ok', rt);
 try{MC.toTex(ast)}catch(e){console.log('TEX ERR',e.message)}
}
