// A single dynamic mesh for cable glints, wind ribbons, debris and shock fronts.
// Particle trajectories use elapsed seconds, independent of rendering cadence.
import * as T from './vendor/three.module.js';

const TAU=2*Math.PI, sin=Math.sin, cos=Math.cos;
const random=(lo,hi)=>lo+Math.random()*(hi-lo);
const colors=(...values)=>values.map(c=>new T.Color(c));
const flame=colors(0xff4321,0xff9c32,0xffeb99,0xff6344);
const ember=colors(0xffb753,0xff5361,0xff2744,0xf84a21);
const gold=colors(0xffad2b,0xffed95,0xffcc48,0xfff6cc);
const sky=colors(0x79eaff,0xe0fbff,0x78baff,0xb8eeff);
const teal=colors(0x42fff3,0xedffff,0x65d5ff,0x50edcc);
const victory=colors(0xffb730,0x5df5ef,0xfff1ad,0xff8061,0xdffff9);
const signals={
 // palette, number of sparks, radial speed, lifetime, radius, drift along course
 wire:[teal,13,12,.36,2.7,0], hawk:[gold,16,12,.43,2.9,-5],
 called:[gold,13,8,.51,1.75,-14], recalled:[gold,9,7,.38,1.2,-12],
 early:[sky,6,5,.28,.95,-10],perfect:[teal,25,11,.49,2.6,-16],
 late:[ember,12,8,.42,1.5,-6],miss:[ember,7,5,.28,.92,-6],
 near:[flame,15,10,.45,1.75,-15],evade:[teal,8,6,.37,1.38,-18],
 empty:[ember,6,4,.31,.95,-7],feather:[gold,19,8,.55,1.7,-17],
 unlock:[gold,36,18,.92,8.5,0],checkpoint:[teal,27,13,.69,3.7,-14],
 return:[teal,16,6,.57,2.3,0],gap:[gold,10,7,.5,2.2,-13],
 launch:[sky,17,9,.42,2.1,-7],sweet:[teal,8,5,.26,1.15,-18],
 edge:[flame,14,9,.45,1.7,-14],warn:[ember,7,6,.35,1.4,-12]
};

export function createEffects(scene){
 const NP=170, NR=12, SEG=56, MAX=NP*12+NR*SEG*6;
 const geo=new T.BufferGeometry();
 const pos=new T.BufferAttribute(new Float32Array(MAX*3),3).setUsage(T.DynamicDrawUsage);
 const col=new T.BufferAttribute(new Float32Array(MAX*4),4).setUsage(T.DynamicDrawUsage);
 geo.setAttribute('position',pos);geo.setAttribute('color',col);
 const mat=new T.MeshBasicMaterial({transparent:true,depthWrite:false,vertexColors:true,
  side:T.DoubleSide,fog:false,toneMapped:false});
 mat.forceSinglePass=true;
 const batch=new T.Mesh(geo,mat);batch.frustumCulled=false;batch.renderOrder=5;scene.add(batch);
 const particles=Array.from({length:NP},()=>({alive:false}));
 const waves=Array.from({length:NR},()=>({alive:false}));
 let pp=0,rr=0,n=0;
 function reset(){
  for(const p of particles)p.alive=false;
  for(const w of waves)w.alive=false;
  pp=rr=n=0;geo.setDrawRange(0,0);batch.visible=false;
 }
 reset();
 function seed(pool,index,o,life,delay,palette,i){
  const obj=pool[index%pool.length];
  obj.alive=true;obj.age=-delay;obj.life=life;obj.x=o.x;obj.y=o.y;obj.z=o.z;
  obj.color=palette[i%palette.length];obj.phase=random(0,TAU);
  return obj
 }
 function wave(o,palette,radius,life,delay=0,speed=0,mode='pulse',i=0){
  const w=seed(waves,rr++,o,life,delay,palette,i);
  w.mode=mode;w.radius=radius;w.speed=speed;
 }
 function piece(o,palette,i,shape,life,vx,vy,vz,gravity,width,delay=0){
  const p=seed(particles,pp++,o,life,delay,palette,i);
  p.shape=shape;p.vx=vx;p.vy=vy;p.vz=vz;p.gravity=gravity;p.width=width;
  p.spin=random(4.3,11.2)*(i%2?1:-1);p.drag=random(.65,1.48);
  return p;
 }
 function burst(type,position,side=1){
  const o=position;
  if(type==='wall'){
   wave(o,flame,3.3,.35,0,3.6,'crack',1);
   for(let i=0;i<65;i++){
    const shard=i%3===0,a=random(-1.38,1.78),v=random(5,20);
    const p=piece(o,shard?ember:flame,i,shard?'shard':'spark',random(.45,1.13),
      side*(cos(a)*v+random(-6,2)),sin(a)*v+1,random(1.5,10),random(15,28),
      shard?random(.08,.22):random(.022,.06),random(0,.095));
    p.z+=.35;p.y+=random(-.58,.7);
   }
  }else if(type==='locked'){
   for(let i=0;i<3;i++)wave(o,gold,4.6+i*1.72,.67+i*.08,i*.115,3+i,'seal',i);
   for(let i=0;i<45;i++){
    const a=i/45*TAU,v=random(5,15);
    const p=piece(o,gold,i,i%3?'shard':'spark',random(.65,1.16),cos(a)*v,sin(a)*v+1.8,
      random(2.2,7),8,i%3?random(.05,.16):.042,random(.02,.16));
    p.z+=.42;p.x+=cos(a)*.8;p.y+=sin(a)*.8;
   }
  }else if(type==='fall'){
   for(let i=0;i<5;i++)wave(o,sky,2.35+i*.43,.87,i*.12,-5.4,'spiral',i);
   for(let i=0;i<29;i++){
    const p=piece(o,sky,i,'plume',random(.93,1.55),random(2,6),random(1,5),
      random(-9,-3),random(7,16),random(.055,.132),random(0,.25));
    p.y+=random(-3.2,.8);p.spin=side*Math.abs(p.spin);
   }
  }else if(type==='finish'){
   for(const dir of [-1,1]){
    for(let i=0;i<49;i++){
     const p=piece(o,victory,i,'paper',random(1.18,2.12),-dir*random(.8,10),random(5,19),
       random(-14,1),random(11,19),random(.048,.155),random(0,.31));
     p.x+=dir*random(2.8,5.4);p.y-=random(.3,2.8);
    }
   }
   wave(o,teal,5,.65,0,-8,'pulse',0);wave(o,gold,6.8,.8,.12,-7,'pulse',2);
  }else{
   const preset=signals[type]||signals.wire;
   const [palette,count,speed,life,radius,vz]=preset;
   const directional=type==='near'||type==='edge'||type==='evade';
   wave(o,palette,radius,life,0,vz,directional?'crack':'pulse',0);
   if(type==='unlock'||type==='perfect')wave(o,palette,radius*.8,life,.08,vz,'pulse',1);
   for(let i=0;i<count;i++){
    const a=directional?random(-1.6,1.6):(i+Math.random())*TAU/count,v=random(.52,1.25)*speed;
    const leaf=['called','recalled','feather','unlock'].includes(type)&&i%3===1;
    const p=piece(o,palette,i,leaf?'shard':'spark',life*random(.74,1.12),
      cos(a)*side*v,sin(a)*v+1.2,vz+random(-2,2),random(4,11),
      (leaf?.078:.038)*random(.7,1.5)*(type==='unlock'?1.7:1),random(0,.045));
    if(directional)p.x+=side*.42;
   }
  }
 }
 function vertex(x,y,z,c,alpha){
  pos.setXYZ(n,x,y,z);col.setXYZW(n,c.r,c.g,c.b,alpha);n++;
 }
 // A tumbling double-sided kite. The tail tapers as drag slows the spark.
 function fragment(p){
  const t=p.age,u=t/p.life,travel=(1-Math.exp(-p.drag*t))/p.drag;
  const ripple=sin(t*p.spin+p.phase),alpha=Math.min(1,(1-u)*2.3);
  const w=p.width*(1-u*u),c=p.color;
  let x=p.x+p.vx*travel,y=p.y+p.vy*travel-.5*p.gravity*t*t,z=p.z+p.vz*travel;
  let angle=p.phase+p.spin*t,l=w*2.3,d=w;
  if(p.shape==='spark'){
   angle=Math.atan2(p.vy-p.gravity*t,p.vx);
   l=Math.min(1.18,Math.hypot(p.vx,p.vy)*.042+.13)*(1-u);
   d=0;
  }else if(p.shape==='plume'){
   const a=p.phase+p.spin*.54*travel,r=1.14+travel*p.vx*.59;
   x=p.x+cos(a)*r;z+=sin(a)*r;
   y+=.45*sin(a*3);angle+=sin(a*.8);l=w*3.9;
  }else if(p.shape==='paper'){
   x+=.44*ripple;z+=.55*cos(t*p.spin);l=w*1.65;
  }
  const dx=cos(angle)*l,dy=sin(angle)*l,dz=d*ripple;
  const width=w*(p.shape==='spark'?1:.36+.64*Math.abs(ripple));
  const sx=-sin(angle)*width,sy=cos(angle)*width;
  const tip=p.shape==='spark'?0:alpha*.74;
  vertex(x+dx,y+dy,z+dz,c,alpha);vertex(x+sx,y+sy,z-d,c,alpha);
  vertex(x-dx,y-dy,z-dz,c,tip);
  vertex(x+dx,y+dy,z+dz,c,alpha);vertex(x-dx,y-dy,z-dz,c,tip);
  vertex(x-sx,y-sy,z+d,c,alpha*.8);
 }
 function ripple(w){
  const t=w.age,u=t/w.life,c=w.color,wind=w.mode==='spiral',seal=w.mode==='seal';
  const r=w.radius*(wind?.52+.46*sin(u*2.5):1-.91*(1-u)**2.25);
  const opacity=(1-u)**1.14*(wind?.71:.96);
  const band=(.066+w.radius*.016)*(1-u*.63);
  const base=w.phase+t*(wind?4.8:1.92);
  let px,py,pz,qx,qy,previousAlpha;
  for(let j=0;j<=SEG;j++){
   const f=j/SEG,angle=base+TAU*f,ax=cos(angle),ay=sin(angle);
   const notch=seal?1+.048*cos(8*angle-t*4):w.mode==='crack'?1+.08*sin(angle*7):1;
   const radius=r*notch;
   const x=w.x+ax*radius;
   const y=wind?w.y-2.9+ay*.30*radius+f*3.3-4*t*t:w.y+ay*radius;
   const z=w.z+.42+w.speed*t+(wind?ay*radius:ax*r*.11);
   const tx=x-ax*band,ty=y-ay*band;
   const a=opacity*(wind?sin(Math.PI*f):.68+.32*cos(3*angle+base));
   if(j&&!(seal&&j%7===0)&&!(w.mode==='crack'&&j%4===0)){
    vertex(px,py,pz,c,previousAlpha);vertex(qx,qy,pz,c,previousAlpha*.36);vertex(x,y,z,c,a);
    vertex(qx,qy,pz,c,previousAlpha*.36);vertex(tx,ty,z,c,a*.36);vertex(x,y,z,c,a);
   }
   px=x;py=y;pz=z;qx=tx;qy=ty;previousAlpha=a;
  }
 }
 function advance(item,dt,draw){
  if(!item.alive)return;
  item.age+=dt;
  if(item.age>=item.life)item.alive=false;
  else if(item.age>=0)draw(item);
 }
 function update(dt){
  n=0;
  for(const w of waves)advance(w,dt,ripple);
  for(const p of particles)advance(p,dt,fragment);
  geo.setDrawRange(0,n);batch.visible=n>0;
  if(!n)return;
  for(const attr of [pos,col]){
   attr.clearUpdateRanges();attr.addUpdateRange(0,n*attr.itemSize);attr.needsUpdate=true;
  }
 }
 return {burst,update,reset,batch}
}
