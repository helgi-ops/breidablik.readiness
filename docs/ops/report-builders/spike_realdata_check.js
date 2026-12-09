require('/tmp/tsrun/register.js');
const { computePlayerSpike } = require(process.argv[2]);
const fs=require('fs');
const rows=fs.readFileSync('/tmp/spikerun/data.txt','utf8').trim().split(';').map(r=>r.split(','));
const T='2026-12-09', D=86400000; const by={};
for (const [p,off,m,pl,hsr,spr,dec,ee] of rows){const n=v=>v===''?null:Number(v);(by[p]??=[]).push({date:new Date(Date.parse(T+'T00:00:00Z')-Number(off)*D).toISOString().slice(0,10),isMatch:m==='1',values:{player_load:n(pl),hsr:n(hsr),sprint:n(spr),decel:n(dec),explosive:n(ee)}});}
const asOf=process.argv[3]||T;
for (const [p,days] of Object.entries(by)){const r=computePlayerSpike(days.filter(d=>d.date<=asOf),asOf);
 console.log(`\n${p} [${r.band}, conf ${r.confidence}] ${r.headline.is}`);
 console.log('  '+r.metrics.map(m=>`${m.metric}:${m.band}${m.ratio!=null?' r'+m.ratio:''}${m.z!=null?' z'+m.z:''}${m.returnFromBreak?' brk'+m.daysOffBefore:''}`).join(' | '));
 if(r.counterfactual) console.log('  CF: '+r.counterfactual.is);}
