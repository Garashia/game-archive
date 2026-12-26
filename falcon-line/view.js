import * as T from './vendor/three.module.js';
import {createCity} from './city.js?v=5';
import {createRunner,createHawk} from './actors.js?v=5';
import {anchors,walls,seals,feathers,FINISH,CHECKS,clamp,stage,wallShift,bullX} from './motion.js?v=5';

import {lane,slope,worldX,bend} from './bend.js';
import {makeCable} from './cable.js?v=4';
import {createEffects} from './effects.js?v=4';
import {createEnding} from './ending.js?v=5';

export function createView(el,flight,surface,context,fallback,previous){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(64,1,.15,620);
 const renderer=fallback||previous||new T.WebGLRenderer({canvas:surface,context,antialias:devicePixelRatio<=1.3,powerPreference:'high-performance',alpha:false});
 renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.NoToneMapping;
 const canvas=renderer.domElement;el.append(canvas);
 const updateCity=fallback?null:createCity(scene,stage),hawk=createHawk(),runner=createRunner();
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
  const g=new T.Group();g.position.set(lane(s)+x,y,-s);scene.add(g);objects.push({g,s});return g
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
  });
  const bull=new T.Group();g.add(bull);
  for(const r of [4.1,2.65,1.2])add(bull,ring,r===2.65?gold:white,0,0,.62,r,r,r);
  add(bull,diamond,gold,0,0,.7,.93,1.22,.95);
  for(let i=0;i<8;i++)for(const sign of [-1,1])box(bull,white,0,sign*(5.3+2.6*i),.46,.14,1.35,.12);
  return {s,halves,bull,g}
 });
 const pickups=feathers.map(f=>{
  const g=along(f.s,f.x,f.y);g.rotation.z=-.45;
  const feather=add(g,diamond,gold,0,0,0,.76,1.85,.45);
  box(g,white,0,-.25,.18,.09,3.95,.09);
  add(g,ring,gold,0,0,0,2.35,2.35,1.1);return {g,feather}
 });
 const cable=makeCable(scene),fx=createEffects(scene);
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const ending=createEnding(camera,runner,hawk,fx,cable,reduced);
 const hand=new T.Vector3(),dir=new T.Vector3(),birdGoal=new T.Vector3(),pivot=new T.Vector3();
 const birdStart=new T.Vector3(),camV=new T.Vector3(),camGoal=new T.Vector3();
 let bank=0,pitch=-.093,face=0,kick=0,punch=0,birdClock=2,wasOut=false;
 let rolling=0;
 function reset(){
  fx.reset();cable.reset();prevScreen='';bank=kick=punch=rolling=0;
  pitch=-.093;birdClock=2;wasOut=false;camV.set(0,0,0);
  for(const {halves} of shutters)for(const half of halves)half.position.x=0
 }
 function react(type,data){
  const f=flight;
  if(f.end&&f.end.type===type){ending.enter(f.end);return}
  const side=(type==='near'||type==='edge'||type==='evade'||type==='warn')?data:(f.vx<0?-1:1);
  pivot.set(f.wx,f.y+1,-f.s);
  if(type==='wire'||type==='hawk'){
   cable.launch();kick=.08;
   if(data.kind==='hawk')hawk.harnessPosition(pivot);else pivot.set(worldX(data),data.y,-data.s)
  }
  if(type==='called'||type==='recalled'||type==='busy')hawk.harnessPosition(pivot);
  if(type==='perfect'||type==='late'||type==='early'){
   cable.detach();kick=type==='perfect'?.23:type==='late'?.16:.08;
   if(type==='perfect')punch=5;
  }
  if(type==='feather')pivot.set(worldX(data),data.y,-data.s);
  if(type==='unlock'||type==='bull'||type==='break'){
   kick=.32;punch=6;fx.burst(type==='break'?'wall':'locked',pivot,side);
   if(type==='bull')fx.burst('finish',pivot,side);
   return
  }
  if(type==='pitch'||type==='slip'){
   cable.detach();kick=type==='pitch'?.36:.1;punch=11;fx.burst(type==='pitch'?'unlock':'late',pivot,side);return
  }
  if(type==='grab'){kick=.22;fx.burst('hawk',pivot,side);return}
  if(type==='coast')return;
  if(type==='edge'||type==='near'){kick=.25;rolling=side*.13}
  if(type==='return')kick=.18;
  if(type==='warn')pivot.x-=side*.7;
  fx.burst(type==='low'?'late':type==='busy'?'recalled':type,pivot,side)
 }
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
 let clock=0,echo=0;
 function draw(dt,screen,u=0){
  const f=flight;clock+=dt;const t=clock,menu=screen==='title',portrait=camera.aspect<.8;
  if(dt>0&&dt<.25&&!menu&&f.phase==='playing'&&pixelCap>1){
   dtCount++;dtSum+=dt;
   if(dtCount===65){if(dtSum>2.35){pixelCap=1;size()}dtCount=dtSum=0}
  }
  const snap=prevScreen!==screen||f.phase==='ready'&&lastSection!==f.section;
  prevScreen=screen;lastSection=f.section;
  runner.root.visible=!menu;hawk.root.visible=true;wind.visible=false;
  if(menu){
   camera.position.set(1.3*Math.sin(t*.121),80+Math.sin(t*.22)*.75,5+9*Math.cos(t*.13));
   camera.rotation.order='YXZ';camera.rotation.set(-.13,-.075,.012*Math.sin(t*.23));camera.fov=56;
   camera.updateProjectionMatrix();camera.updateMatrixWorld();
   v.set(portrait?.012:.447,portrait?.51:.11,.5).unproject(camera);
   v.sub(camera.position);v.multiplyScalar(8/v.dot(camera.getWorldDirection(new T.Vector3())));
   hawk.root.position.copy(camera.position).add(v);
   hawk.root.position.y+=Math.sin(t*1.75)*.14;
   hawk.root.rotation.set(.18,2.54,.2+Math.sin(t*.9)*.13,'YXZ');
   hawk.root.scale.setScalar(Math.min(2.15,camera.aspect*(portrait?1.39:.667)));
   hawk.animate(t*.68,19,false,.12);
  }else{
   if(f.end)ending.draw(f.end,u,t,dt);
   else {
    const k=1-Math.exp(-dt*6.4),speed=f.phase==='playing'?f.v:0;
    focusX=snap?f.x:T.MathUtils.lerp(focusX,f.x,k);
    focusY=snap?f.y:T.MathUtils.lerp(focusY,f.y,1-Math.exp(-dt*4.3));
    const grab=f.grip;
    const toss=f.projectile?clamp(1.15-f.launchAge*.37,0,1)*(f.hook?.1:1):0;
    const depth=portrait?13:9.4,distance=depth+f.boost*1.35+grab*(portrait?.9:.6);
    const curveHeading=Math.atan((lane(f.s+25)-lane(f.s-6))/31);
    const heading=curveHeading-focusX*.011+grab*(reduced?.04:portrait?.36:.52);
    face=snap?heading:T.MathUtils.lerp(face,heading,1-Math.exp(-dt*9));
    camGoal.set(lane(f.s)+focusX*.84-distance*Math.sin(face),
      focusY+depth*.305+1-grab*(portrait?3.5:2.65),-f.s+distance*Math.cos(face));
    // Delayed follow, with a short spring impulse on a taut line or recoil.
    if(snap)camera.position.copy(camGoal);
    else {
     const n=Math.max(1,Math.ceil(dt*90)),h=dt/n;
     for(let i=0;i<n;i++){
      camV.addScaledVector(v.subVectors(camGoal,camera.position),h*290);
      camV.multiplyScalar(Math.exp(-h*30));
      camera.position.addScaledVector(camV,h)
     }
    }
    const scale=reduced?.18:1;
    const desiredRoll=clamp(-f.vx*.006-f.bank*.055-bend(f.s)*speed*speed*.007,-.19,.19);
    bank=T.MathUtils.lerp(bank,desiredRoll,k);
    pitch=T.MathUtils.lerp(pitch,-.093+.191*grab+clamp(f.vy*.003,-.085,.065),k);
    fov=snap?(portrait?73:63):T.MathUtils.lerp(fov,(portrait?73:63)+scale*(Math.max(0,f.v-20)*.43+f.boost*7+punch+5*toss),1-Math.exp(-7*dt));
    camera.fov=fov;camera.updateProjectionMatrix();camera.rotation.order='YXZ';
    camera.rotation.set(pitch+scale*kick*.053*Math.sin(t*53),-face+scale*kick*.037*Math.cos(t*42),scale*(bank+rolling));
    camera.updateMatrixWorld();kick*=Math.exp(-9*dt);punch*=Math.exp(-6*dt);rolling*=Math.exp(-6*dt);
    runner.root.position.set(f.wx,f.y,-f.s);
    runner.root.rotation.set(.012*f.vy+.13*f.tension,-Math.atan(slope(f.s))-.023*f.vx,clamp(-f.bank*.33-.013*f.vx+rolling,-.6,.6),'YXZ');
    const pose={vy:f.vy,tension:f.tension,grab,toss};
    runner.animate(t,speed,!!f.hook&&grab<.5,f.bank,pose);
    const birdOut=!!f.hawk;
    if(wasOut!==birdOut){birdStart.copy(hawk.root.position);birdClock=0;wasOut=birdOut}
    birdClock+=dt;
    const travel=Math.min(1,birdClock/(birdOut?.39:.6));
    const wingArc=Math.sin(travel*Math.PI);
    if(f.hawk)birdGoal.set(worldX(f.hawk),f.hawk.y,-f.hawk.s);
    else{
     const lead=3.5+Math.cos(2*t)*.8;
     birdGoal.set(lane(f.s+lead)+f.x+(portrait?2.1:3.55)+Math.cos(t*1.43)*.88,
        f.y+3+Math.sin(t*2.8)*.48+Math.sin(t*1.1)*.65,-f.s-lead)
    }
    if(snap)hawk.root.position.copy(birdGoal);
    else if(travel<1){
     hawk.root.position.lerpVectors(birdStart,birdGoal,travel*(2-travel));
     hawk.root.position.y+=wingArc*(birdOut?3.6:2.05);
     hawk.root.position.x+=wingArc*(birdOut?-2.8:3.65)
    }else hawk.root.position.lerp(birdGoal,1-Math.exp(-dt*(birdOut?30:9)));
    const birdScale=f.hawk?1.12+grab*.86:.67;
    hawk.root.scale.setScalar(snap?birdScale:T.MathUtils.lerp(hawk.root.scale.x,birdScale,k));
    hawk.root.rotation.set(.08+.44*wingArc*(birdOut?1:-1)+.006*f.vy,-face-.011*f.vx+.17*Math.cos(t*1.42),
      -.012*f.vx+wingArc*.64+.14*Math.sin(t*1.8),'YXZ');
    hawk.animate(t,Math.max(16,speed),f.grabbing,f.bank,pose);
    if(grab>0){
     hawk.root.position.addScaledVector(runner.grabPosition(v).sub(hawk.gripPosition(pivot)),grab);
    }
    echo-=dt;
    if(toss>.2&&echo<=0){
     pivot.set(f.wx,f.y+.9,-f.s+.5);fx.burst('hawk',pivot,1);echo=.115;
    }
    const a=f.hook;
    if(a?.kind==='hawk')hawk.harnessPosition(dir);else if(a)dir.set(worldX(a),a.y,-a.s);
    cable.draw(dt,runner.handPosition(hand),a&&grab<.84?dir:null,f.tension,a?.kind==='hawk',f.sweet);
    wind.visible=!reduced&&(toss>0||f.boost>.02||f.vy<-16||speed>33);
    wind.quaternion.copy(camera.quaternion);wind.position.copy(camera.position);
    wind.translateZ((t*30)%4);wind.material.opacity=Math.min(.42,toss*.4+f.boost*.57+Math.max(0,Math.abs(f.vy)-16)*.018+Math.max(0,speed-33)*.022)
   }
  }
  const target=f.target;
  for(const {s,g} of objects)g.visible=!menu&&s-f.s<198&&s-f.s> -24;
  if(!menu){
   launch.visible=f.s<12;
   for(const {a,halo,core,g} of sites)if(g.visible){core.rotation.y=t*2;halo.visible=a===target&&!f.hook;halo.scale.setScalar(1.9+.21*Math.sin(t*5))}
   for(let i=0;i<dangers.length;i++){
    const dist=walls[i].s-f.s;
    dangers[i].position.x=lane(walls[i].s)-walls[i].safe*9.5+wallShift(walls[i],f.elapsed);
    if(dist<-.3||f.shattered.has(walls[i].s))dangers[i].visible=false;
    const hit=f.end?.type==='wall'&&dist===0;
    dangers[i].position.z=-walls[i].s+(hit?-.56*Math.sin(u*36)*Math.exp(-u*6):0);
    dangers[i].rotation.y=hit?.033*Math.sin(u*30)*Math.exp(-u*4):0;
   }
   wallTint.opacity=f.end?.type==='wall'?.67-.36*u:.43+.04*Math.sin(5*t);
   sealTint.opacity=f.end?.type==='locked'?.42+.21*Math.sin(u*12)**2:.4;
   for(const {s,halves,bull,g} of shutters){
    bull.visible=!f.open.has(s);bull.position.set(bullX(s,f.elapsed),3+.5*Math.sin(t*3),.12);
    bull.children[3].rotation.y=t*3.6;
    if(s<f.s-.2)g.visible=false;
    for(let i=0;i<2;i++){
     const open=f.open.has(s),side=i?1:-1;
     halves[i].position.x=open?T.MathUtils.lerp(halves[i].position.x,side*24,1-Math.exp(-dt*10)):0;
     halves[i].rotation.y=f.end?.type==='locked'&&s===f.s?side*.2*Math.sin(u*17)*Math.exp(-u*4):0
    }
   }
   for(let i=0;i<pickups.length;i++){
    const {g,feather}=pickups[i];if(f.got.has(i)||f.s>feathers[i].s+2)g.visible=false;else if(g.visible){feather.rotation.y=t*3;g.position.y=feathers[i].y+.35*Math.sin(t*2+i)}
   }
  }
  fx.update(dt);
  if(fallback)renderer.render(scene,camera,t,{runner,hawk,objects,cable,wind,fx});
  else {updateCity(camera,t);renderer.render(scene,camera)}
 }
 function project(a){
  if(!a)return null;
  if(a.kind==='hawk')v.copy(hawk.root.position);else v.set(worldX(a),a.y,-a.s);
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
 function dispose(){
  window.removeEventListener('resize',size);
  if(fallback)return;
  const resources=new Set();
  scene.traverse(obj=>{
   if(obj.isInstancedMesh)resources.add(obj);
   if(obj.geometry)resources.add(obj.geometry);
   if(!obj.material)return;
   for(const mat of [obj.material].flat()){
    resources.add(mat);if(mat.map)resources.add(mat.map);
    for(const u of Object.values(mat.uniforms||{}))if(u.value?.isTexture)resources.add(u.value)
   }
  });
  for(const item of resources)item.dispose();
  renderer.renderLists.dispose()
 }
 return {draw,project,pick,canvas,react,reset,dispose,renderer}
}
