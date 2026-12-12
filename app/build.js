const fs=require('fs');const r=f=>fs.readFileSync(__dirname+'/src/'+f,'utf8');
let h=r('index.html');
const sub=(k,v)=>{h=h.split(k).join(v.replace(/<\/script/gi,'<\\/script'));};
sub('/*CSS*/',r('app.css'));sub('/*CORE*/',r('core.js'));sub('/*MCDX*/',r('mcdx.js'));sub('/*PLOT*/',r('plot.js'));sub('/*APP*/',r('i18n.js')+'\n'+r('app.js'));
fs.writeFileSync(__dirname+'/dist/index.html',h);console.log('built',h.length);
