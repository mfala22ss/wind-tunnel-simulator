/* node tests/unit.cjs : geometry and signal logic, no browser needed. */
const assert=require('assert');const w=globalThis;for(const f of ['geometry','experiments','recorder'])require('../index_files/'+f+'.js');const {geometry:G,rhythm,experiments}=w.Tunnel;
const near=(a,b,e)=>assert(Math.abs(a-b)<e,`${a} vs ${b}`);
const s={camber:0,camberAt:0,thickness:.12};let t=0;for(let x=0;x<=1;x+=.001)t=Math.max(t,2*G.nacaSurface(x,s).half);near(t,.12,.004);
near(G.nacaSurface(.4,G.NACA4412).yc,.04,1e-9);
const p=G.pitch([0,0],[1,0],90);near(p[0],1,1e-9);near(p[1],1,1e-9); /* the nose rises */
const T=[...Array(400)].map((_,i)=>i*.1);near(rhythm(T,T.map(x=>Math.sin(2*Math.PI*.2*x))),.2,.002);
assert.equal(rhythm(T,T.map(()=>1)),null);assert.equal(rhythm(T,T.map(x=>Math.sin(x*x*.2))),null);
for(const e of experiments){const zero=Object.fromEntries(e.dials.map(d=>[d.id,0]));for(const side of ['min','max']){const v=Object.fromEntries(e.dials.map(d=>[d.id,d[side]]));
 for(const poly of e.model(v,zero,1.5).polygons){assert(poly.points.length<=64);assert(poly.points.flat().every(Number.isFinite))}}
 for(const x of e.lesson.trials)for(const [k,v] of Object.entries(x.set)){const d=e.dials.find(q=>q.id===k);assert(v>=d.min&&v<=d.max)}}
console.log('unit ok');
