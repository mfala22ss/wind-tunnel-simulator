/* node tests/run.cjs <case>  Needs playwright-core (PW env var) and Google Chrome. */
const path=require('path');const {chromium}=require(process.env.PW||'playwright-core');
const cases={
 /* Schafer and Turek 1996 case 2D-2: published intervals cd 3.22-3.24, cl 0.99-1.01, St 0.295-0.305 */
 turek:async()=>{const D=40,um=.075,U=um*2/3,nu=U*D/100;
  const r=await run({width:880,height:164,speed:um,viscosity:nu,channel:true},Tunnel.geometry.cylinders([{centre:[2*D-.5,2*D-.5],radius:D/2}]),90000,40,70000);
  const k=2/(U*U*D),x=stats(r.out,1),y=stats(r.out,2);return{cdMax:x.max*k,clMax:y.max*k,clMin:y.min*k,St:D/(y.period*U),cycles:y.cycles,mlups:r.mlups,umax:r.umax}},
 street:async()=>{const D=48,U=.1,nu=U*D/100;const r=await run({width:768,height:384,speed:U,viscosity:nu},Tunnel.geometry.cylinders([{centre:[230,193],radius:D/2}]),80000,60,55000);
  const k=2/(U*U*D),x=stats(r.out,1),y=stats(r.out,2);return{cd:x.mean*k,clMax:y.max*k,clMean:y.mean*k,St:D/(y.period*U),cycles:y.cycles,umax:r.umax}},
 /* node run.cjs wings Re eddy "angle,flap;angle,flap" */
 wings:async(Re,eddy,list,steps)=>{const c=180,U=.1,res=[];for(const [a,f] of list.split(';').map(x=>x.split(',').map(Number))){
  const r=await run({width:768,height:384,speed:U,viscosity:U*c/Re,eddy:+eddy},Tunnel.geometry.wing({pivot:[230,192],chord:c,angle:a,flap:f}),+steps||14000,60,(+steps||14000)/2);
  const k=2/(U*U*c);res.push([a,f,stats(r.out,2).mean*k,stats(r.out,1).mean*k,r.umax,r.steps].map(v=>+v.toFixed(3)).join(' '))}return res},
};
(async()=>{const name=process.argv[2];const b=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist']});
const p=await b.newPage();p.on('pageerror',e=>console.log('ERR',e.message));p.on('console',m=>{if(!/performance warning|too many errors/.test(m.text()))console.log(m.text())});
await p.goto('file://'+path.join(__dirname,'bench.html'));const t=Date.now();
console.log(name,JSON.stringify(await p.evaluate(`(${cases[name]})(...${JSON.stringify(process.argv.slice(3))})`),(k,v)=>typeof v==='number'?+v.toFixed(4):v),((Date.now()-t)/1e3).toFixed(1)+'s');await b.close()})().catch(e=>{console.error(e.message);process.exit(1)});
