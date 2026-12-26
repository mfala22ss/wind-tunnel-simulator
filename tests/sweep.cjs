/* Does the air stay sound at the ends of every slider? node tests/sweep.cjs <vehicle> <setting> <km/h> <power of ten times air's viscosity> <detail> */
const T=require('./load.cjs')('base','shape3','pressure3','air3','road3'),[,,name,v,speed,thick,detail]=process.argv;
const {air}=new T.RoadAir(name,+v,+speed,10**+thick,+detail);let top=0;for(let n=0;n<350;n++){air.step();const f=air.fastest();if(n>40)top=Math.max(top,f);if(!(f<12)){top='BLEW UP at step '+n;process.exitCode=1;break;}}
console.log(name,v,speed+' km/h','10^'+thick,'x'+detail,typeof top==='number'?top.toFixed(2):top);
