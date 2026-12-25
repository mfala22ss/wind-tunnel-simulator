/* node tests/run.cjs <case>  Needs playwright-core (PW env var) and Google Chrome. */
const path=require('path');const {chromium}=require(process.env.PW||'playwright-core');
const cases={
 /* Schafer and Turek 1996 case 2D-2: published intervals cd 3.22-3.24, cl 0.99-1.01, St 0.295-0.305 */
 turek:async()=>{const D=40,um=.075,U=um*2/3,nu=U*D/100;
  const r=await run({width:880,height:164,speed:um,viscosity:nu,channel:true},Tunnel.geometry.cylinders([{centre:[2*D-.5,2*D-.5],radius:D/2}]),90000,40,70000);
  const k=2/(U*U*D),x=stats(r.out,1),y=stats(r.out,2);return{cdMax:x.max*k,clMax:y.max*k,clMin:y.min*k,St:D/(y.period*U),cycles:y.cycles,mlups:r.mlups,umax:r.umax}},
 street:async()=>{const D=48,U=.1,nu=U*D/100;const r=await run({width:768,height:384,speed:U,viscosity:nu},Tunnel.geometry.cylinders([{centre:[230,193],radius:D/2}]),80000,60,55000);
  const k=2/(U*U*D),x=stats(r.out,1),y=stats(r.out,2);return{cd:x.mean*k,clMax:y.max*k,clMean:y.mean*k,St:D/(y.period*U),cycles:y.cycles,umax:r.umax}},
 /* every number the lesson text leans on, using the shipped experiments. args: experiment id, optional index of one setting */
 claims:async(id,pick)=>{const e=Tunnel.experiments.find(x=>x.id===id),still=Object.fromEntries(e.dials.map(d=>[d.id,0])),res=[];
  const sets={wing:[{angle:0,flap:0},{angle:0,flap:30},{angle:22,flap:0},{angle:25,flap:40,re:1000}],cylinder:[{re:30},{re:200},{re:150,spin:1.5}],tandem:[{gap:2},{gap:5.5}]}[id].filter((_,i)=>!pick||i==pick);
  for(const set of sets){const v={...Object.fromEntries(e.dials.map(d=>[d.id,d.start])),...set},L=e.length,T=L/e.speed;const n=Math.round((id==='wing'?14:75)*T);
   const r=await run({...Tunnel.GRID,speed:e.speed,viscosity:e.speed*L/v.re,eddy:e.eddy},e.model(v,still,1),n,40,n*.55);const k=2/(e.speed**2*L);
   const pens=e.pens.map(p=>r.out.map(o=>p.of(o.slice(1).map(f=>f*k)))),m=a=>a.reduce((x,y)=>x+y,0)/a.length,sw=a=>Math.max(...a)-Math.min(...a);
   res.push(JSON.stringify(set)+' '+e.pens.map((p,j)=>p.name+' '+m(pens[j]).toFixed(3)+' swing '+sw(pens[j]).toFixed(3)).join(', ')+' St '+Tunnel.rhythm(r.out.map(o=>o[0]/T),pens[0])?.toFixed(3)+' umax '+r.umax.toFixed(2));}return res},
 /* node run.cjs wings Re eddy "angle,flap;angle,flap" */
 wings:async(Re,eddy,list,steps)=>{const c=180,U=.1,res=[];for(const [a,f] of list.split(';').map(x=>x.split(',').map(Number))){
  const r=await run({width:768,height:384,speed:U,viscosity:U*c/Re,eddy:+eddy},Tunnel.geometry.wing({pivot:[230,192],chord:c,angle:a,flap:f}),+steps||14000,60,(+steps||14000)/2);
  const k=2/(U*U*c);res.push([a,f,stats(r.out,2).mean*k,stats(r.out,1).mean*k,r.umax,r.steps].map(v=>+v.toFixed(3)).join(' '))}return res},
};
(async()=>{const name=process.argv[2];const b=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist']});
const p=await b.newPage();p.on('pageerror',e=>console.log('ERR',e.message));p.on('console',m=>{if(!/performance warning|too many errors/.test(m.text()))console.log(m.text())});
await p.goto('file://'+path.join(__dirname,'bench.html'));const t=Date.now();
console.log(name,JSON.stringify(await p.evaluate(`(${cases[name]})(...${JSON.stringify(process.argv.slice(3))})`),(k,v)=>typeof v==='number'?+v.toFixed(4):v),((Date.now()-t)/1e3).toFixed(1)+'s');await b.close()})().catch(e=>{console.error(e.message);process.exit(1)});
