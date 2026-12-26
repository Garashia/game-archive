import * as T from './vendor/three.module.js';
import {createCity} from './city.js';
import {createRunner,createHawk} from './actors.js';
import {anchors,walls,seals,feathers,FINISH,CHECKS,clamp} from './motion.js';

export function createView(el,flight){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(64,1,.15,620);
 const renderer=new T.WebGLRenderer({antialias:devicePixelRatio<=1.3,powerPreference:'high-performance',alpha:false});
 renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.NoToneMapping;
 const canvas=renderer.domElement;el.append(canvas);
 const updateCity=createCity(scene),hawk=createHawk(),runner=createRunner();
 scene.add(hawk.root,runner.root);
 const v=new T.Vector3(),cube=new T.BoxGeometry(),ring=new T.TorusGeometry(1,.065,7,36);
 const flat=(color,props={})=>new T.MeshBasicMaterial({color,...props});
 const dark=new T.MeshStandardMaterial({color:0x212a45}),stone=new T.MeshStandardMaterial({color:0x46516a}),
 ice=flat(0x62fff4),white=flat(0xfff6de),gold=flat(0xffc042),red=flat(0xff2b43),amber=flat(0xff8148);
 const wallTint=flat(0xee2548,{transparent:true,opacity:.47,depthWrite:false});
 const sealTint=flat(0xff970e,{transparent:true,opacity:.4,depthWrite:false});
 function add(parent,g,m,x,y,z,w=1,h=1,d=1){
  const obj=new T.Mesh(g,m);obj.position.set(x,y,z);obj.scale.set(w,h,d);parent.add(obj);return obj
 }
 function box(group,mat,x,y,z,w,h,d){return add(group,cube,mat,x,y,z,w,h,d)}
 const objects=[];
 function along(s,x=0,y=0){
  const g=new T.Group();g.position.set(x,y,-s);scene.add(g);objects.push({g,s});return g
 }
 const diamond=new T.OctahedronGeometry(1,0);
 const sites=anchors.map(a=>{
  const g=along(a.s,a.x,a.y),sign=Math.sign(a.x),n=26-Math.abs(a.x);
  box(g,dark,n*sign, -34,0,2.1,74,3);
  box(g,stone,n*.5*sign,1.9,0,n+1,.67,1.25);
  box(g,ice,n*.5*sign,1.49,.63,n,.12,.16);
  const brace=box(g,dark,n*.72*sign,-1.38,0,n*.66,.52,.83);
  brace.rotation.z=-sign*Math.atan(6/(n*.56));
  box(g,dark,0,1.2,0,.64,1.6,.64);
  add(g,ring,ice,0,0,0,1.46,1.46,1.46);
  const core=add(g,diamond,white,0,0,0,.63,.86,.63);
  const halo=add(g,ring,white,0,0,0,1.95,1.95,1.95);
  return {a,halo,core,g}
 });
 const launch=along(0);box(launch,dark,0,26,10,18,57.95,24);
 for(let i=-4;i<=4;i++){box(launch,stone,i*1.96,54.96,8,1.92,.08,20)}
 for(let side of [-1,1]){box(launch,ice,side*6.5,55.03,7,.16,.05,18);box(launch,amber,side*4.4,55.03,-1,8.7,.08,.2)}
 for(let i=0;i<3;i++)for(let sign of [-1,1]){
  const stripe=box(launch,white,sign*.76,55.04,2+i*1.1,1.9,.05,.14);stripe.rotation.y=-sign*.55
 }
 const landing=along(FINISH);
 box(landing,dark,0,15,-16,41,45,33);box(landing,ice,0,37.6,-16,40,.16,31);
 for(const s of [...CHECKS.slice(1),FINISH]){
  let gate=along(s,0,55),finish=s===FINISH;
  for(const side of [-1,1]){
   box(gate,stone,side*18,-13,0,1,78,2);
   box(gate,finish?gold:ice,side*17.45,-6,0,.2,62,1);
  }
  box(gate,dark,0,25,0,37,1.2,2);
  for(let i=0;i<24;i++)box(gate,i%2?(finish?gold:ice):white,-17.25+i*1.5,24.95,1.1,1.48,1.1,.22)
 }
 const dangers=walls.map(b=>{
  const x=-b.safe*9.5,g=along(b.s,x,55);
  box(g,wallTint,0,0,0,21.8,60,.4);
  box(g,red,10.9*b.safe,0,0,.45,60,.45);
  for(let j=-4;j<=4;j++)box(g,red,0,j*7,0,21.8,.16,.47);
  for(let j=-1;j<=1;j++)for(const side of [-1,1]){
   const line=box(g,white,4*b.safe,j*12+side*1.42+3,.43,4.1,.72,.32);
   line.rotation.z=-b.safe*side*.76
  }
  return g
 });
 const shutters=seals.map(s=>{
  const g=along(s,0,55);
  const halves=[-1,1].map(side=>{
   const half=new T.Group();g.add(half);
   box(half,sealTint,side*10,0,0,20,62,.4);
   for(let j=0;j<5;j++)box(half,gold,side*(.3+j*4),0,0,.22,62,.35);
   for(let j=0;j<3;j++){
    const strip=box(half,white,side*(4.9-j),7-1.9*j,.4,9-j*2,.68,.28);strip.rotation.z=side*.34
   }
   return half
  });return {s,halves,g}
 });
 const pickups=feathers.map(f=>{
  const g=along(f.s,f.x,f.y);g.rotation.z=-.45;
  const feather=add(g,diamond,gold,0,0,0,.76,1.85,.45);
  box(g,white,0,-.25,.18,.09,3.95,.09);
  add(g,ring,gold,0,0,0,2.35,2.35,1.1);return {g,feather}
 });
 const tether=add(scene,new T.CylinderGeometry(.046,.032,1,6),ice,0,0,0);
 const up=new T.Vector3(0,1,0),hand=new T.Vector3(),dir=new T.Vector3(),birdGoal=new T.Vector3();
 let focusX=0,focusY=55,prevScreen='',fov=64,lastSection=0;
 let dtCount=0,dtSum=0,pixelCap=1.5;
 function size(){
  const w=innerWidth,h=innerHeight;
  camera.aspect=w/h;camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(devicePixelRatio,pixelCap,Math.sqrt(2350000/(w*h))));
  renderer.setSize(w,h,false)
 }
 size();window.addEventListener('resize',size);
 const streaks=new T.BufferGeometry(),lines=new Float32Array(6*46);
 for(let i=0;i<46;i++){
  const angle=i*2.4,r=3.1+(i%5)*.63;
  const z=-((i*17.1)%22);
  lines.set([Math.cos(angle)*r,Math.sin(angle)*r,z,Math.cos(angle)*r,Math.sin(angle)*r,z-1.9],i*6)
 }
 streaks.setAttribute('position',new T.BufferAttribute(lines,3));
 const wind=new T.LineSegments(streaks,new T.LineBasicMaterial({color:0xffefda,transparent:true,opacity:.3,depthWrite:false}));scene.add(wind);
 let clock=0;
 function draw(dt,screen){
  const f=flight;clock+=dt;const t=clock,menu=screen==='title',portrait=camera.aspect<.8;
  if(dt>0&&dt<.25&&!menu&&f.phase==='playing'&&pixelCap>1){
   dtCount++;dtSum+=dt;
   if(dtCount===65){if(dtSum>2.35){pixelCap=1;size()}dtCount=dtSum=0}
  }
  const snap=prevScreen!==screen||lastSection!==f.section||f.phase==='ready';
  prevScreen=screen;lastSection=f.section;
  runner.root.visible=!menu;hawk.root.visible=true;tether.visible=false;wind.visible=false;
  if(menu){
   camera.position.set(1.3*Math.sin(t*.121),80+Math.sin(t*.22)*.75,5+9*Math.cos(t*.13));
   camera.rotation.order='YXZ';camera.rotation.set(-.13,-.02,.012*Math.sin(t*.23));camera.fov=56;
   camera.updateProjectionMatrix();camera.updateMatrixWorld();
   v.set(portrait?.012:.447,portrait?.51:.11,.5).unproject(camera);
   v.sub(camera.position);v.multiplyScalar(8/v.dot(camera.getWorldDirection(new T.Vector3())));
   hawk.root.position.copy(camera.position).add(v);
   hawk.root.position.y+=Math.sin(t*1.75)*.14;
   hawk.root.rotation.set(.18,2.54,.2+Math.sin(t*.9)*.13,'YXZ');
   hawk.root.scale.setScalar(Math.min(2.15,camera.aspect*(portrait?1.39:.667)));
   hawk.animate(t*.68,19,false,.12);
  }else{
   focusX=snap?f.x:T.MathUtils.lerp(focusX,f.x,1-Math.exp(-dt*6.6));
   focusY=snap?f.y:T.MathUtils.lerp(focusY,f.y,1-Math.exp(-dt*6.3));
   const depth=portrait?13:9.4;
   camera.position.set(focusX*.9,focusY+depth*.32+1,-f.s+depth);
   fov=T.MathUtils.lerp(fov,(portrait?73:63)+Math.max(0,f.v-20)*.46+f.boost*4,1-Math.exp(-7*dt));
   camera.fov=fov;camera.updateProjectionMatrix();camera.rotation.order='YXZ';
   camera.rotation.set(-.093+f.vy*.0027,focusX*.012,-f.vx*.004);
   camera.updateMatrixWorld();
   runner.root.position.set(f.x,f.y,-f.s);runner.root.rotation.set(.006*f.vy,-.017*f.vx,0);
   runner.animate(t,f.phase==='ready'?0:f.v,!!f.hook,f.vx/17);
   if(f.hawk){
    birdGoal.set(f.hawk.x,f.hawk.y,-f.hawk.s);
    hawk.root.scale.setScalar(1.12)
   }else{
    birdGoal.set(f.x+(portrait?2.15:3.4),f.y+2.75+Math.sin(t*3)*.18,-f.s-2.55);
    hawk.root.scale.setScalar(.67)
   }
   if(snap||hawk.root.position.distanceTo(birdGoal)>48)hawk.root.position.copy(birdGoal);
   else hawk.root.position.lerp(birdGoal,1-Math.exp(-dt*(f.hook?.kind==='hawk'?23:10)));
   hawk.root.rotation.set(.04,-.02*f.vx,-.025*f.vx,'YXZ');hawk.animate(t,Math.max(16,f.v),f.hook?.kind==='hawk',f.steer);
   if(f.hook){
    const a=f.hook;hand.set(f.x+.4,f.y+1.84,-f.s-.25);
    if(a.kind==='hawk'){dir.copy(hawk.root.position);dir.y-=.31}else dir.set(a.x,a.y,-a.s);
    dir.sub(hand);tether.visible=true;tether.position.copy(hand).addScaledVector(dir,.5);tether.scale.y=dir.length();
    tether.quaternion.setFromUnitVectors(up,dir.normalize());tether.material=f.sweet?white:a.kind==='hawk'?gold:ice
   }
   wind.visible=f.boost>.02;wind.position.copy(camera.position);wind.position.z+=(t*30)%4;wind.material.opacity=clamp(f.boost*.42,0,.34)
  }
  const target=f.target;
  for(const {s,g} of objects)g.visible=!menu&&s-f.s<198&&s-f.s> -24;
  if(!menu){
   launch.visible=f.s<12;
   for(const {a,halo,core,g} of sites)if(g.visible){core.rotation.y=t*2;halo.visible=a===target&&!f.hook;halo.scale.setScalar(1.9+.21*Math.sin(t*5))}
   for(let i=0;i<dangers.length;i++)if(walls[i].s<f.s-.3)dangers[i].visible=false;
   for(const {s,halves,g} of shutters){
    if(s<f.s-.2)g.visible=false;
    for(let i=0;i<2;i++){const open=f.open.has(s);halves[i].position.x=open?T.MathUtils.lerp(halves[i].position.x,i?24:-24,1-Math.exp(-dt*10)):0}
   }
   for(let i=0;i<pickups.length;i++){
    const {g,feather}=pickups[i];if(f.got.has(i)||f.s>feathers[i].s+2)g.visible=false;else if(g.visible){feather.rotation.y=t*3;g.position.y=feathers[i].y+.35*Math.sin(t*2+i)}
   }
  }
  updateCity(camera,t);renderer.render(scene,camera)
 }
 function project(a){
  if(!a)return null;
  if(a.kind==='hawk')v.copy(hawk.root.position);else v.set(a.x,a.y,-a.s);
  v.project(camera);
  if(Math.abs(v.z)>1)return null;
  return {x:(v.x+1)*.5*innerWidth,y:(1-v.y)*.5*innerHeight}
 }
 function pick(x,y){
  let best=null,r=68;
  for(const a of [...anchors,flight.hawk]){
   if(!a||a.s-flight.s<6||a.s-flight.s>56||a.i===flight.last)continue;
   const p=project(a);if(!p)continue;
   const d=Math.hypot(x-p.x,y-p.y);if(d<r){best=a;r=d}
  }
  return best
 }
 return {draw,project,pick,canvas}
}
