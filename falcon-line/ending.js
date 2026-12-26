import * as T from './vendor/three.module.js';
import {clamp} from './motion.js?v=3';
const tau=Math.PI*2, sin=Math.sin,cos=Math.cos;
export const duration={wall:1.48,locked:1.85,fall:2.05,finish:1.95};
const smooth=(n,a=0,b=1)=>{const q=clamp((n-a)/(b-a),0,1);return q*q*(3-2*q)};
const V=()=>new T.Vector3();
// Keep the incoming pose and camera on the impact frame, then track each
// aftermath independently. Progress is driven by the real render clock.
export function createEnding(camera,runner,hawk,fx,cable,reduced){
 const origin=V(),bird=V(),startCamera=V(),position=V(),guide=V(),look=V(),seat=V(),claw=V();
 const rotation=new T.Quaternion(),startRot=new T.Quaternion(),birdRot=new T.Quaternion(),angle=new T.Euler(),orient=new T.Quaternion();
 let firstFov,firstSize,cue=0;
 function enter(e){
  origin.set(e.x,e.y,-e.s);bird.copy(hawk.root.position);
  startCamera.copy(camera.position);rotation.copy(camera.quaternion);
  firstFov=camera.fov;firstSize=hawk.root.scale.x;cue=0;
  startRot.copy(runner.root.quaternion);birdRot.copy(hawk.root.quaternion);
  cable.detach();
  fx.burst(e.type,position.copy(origin).addScaledVector(new T.Vector3(0,1,.12),1),e.side)
 }
 function draw(e,u,t,dt){
  const side=e.side,kind=e.type,impact=kind==='wall',fall=kind==='fall',locked=kind==='locked';
  const a=impact?clamp((u-.065)/.935,0,1):u;
  const p=smooth(a,0,.40),arc=sin(a*Math.PI);
  const portrait=camera.aspect<.8;
  const zoom=portrait?(kind==='finish'?1.48:fall?1.39:1.18):1;
  let pitch=0,yaw=0,roll=0,wingPitch=0,wingRoll=0,wingYaw=0,dist=7,orbit=0,high=2.4,sideways=0;
  let squeeze=54;
  const r=runner.root,h=hawk.root;
  if(impact){
   // Reverse the normal velocity. Spin away from the blocked lane, then drop.
   const b=1-Math.exp(-3.4*a),q=clamp(e.v/30,.6,1.3);
   position.set(side*3.7*a+.12*e.vx*b, (4.2+.09*e.vy)*a-8.7*a*a,5.9*q*b);
   pitch=1.58*b+1.5*a*a;yaw=-side*1.65*a;roll=side*(3.65*a+.65*arc);
   guide.set(side*3.4*arc,2.6+2.5*arc,1.7+4*a*a);
   wingRoll=-side*arc;wingYaw=side*(1.7+2.3*a);wingPitch=-.65*a;
   orbit=side*.65*p;dist=6.2+2.3*a;high=1.4+2.6*a*a;
   if(cue===0&&a>.19){cue++;fx.burst('late',seat.copy(origin).add(position),-side)}
  }else if(locked){
   // The seal winds up, then spits the traveller back in a corkscrew.
   const pulse=smooth(a,.06,.62),coil=sin(a*tau*1.24);
   position.set(side*2.25*arc*coil,.66*arc+3.2*pulse-4.8*a*a,.35*arc+9.3*pulse+2*a*a);
   pitch=.16+1.18*pulse-.68*a*a;yaw=side*tau*smooth(a,.02,.9);roll=-side*.51*coil;
   guide.set(-side*(2.5+1.3*arc)*cos(tau*a),2.1+1.35*sin(tau*a),1.6+position.z+.6*arc);
   wingPitch=-.4*coil;wingYaw=-side*tau*a;wingRoll=side*.66;
   orbit=-side*.45*arc;dist=6.8+2.8*pulse;high=1.6+.9*coil;squeeze=52+8*arc;
   if(cue===0&&a>.31){cue++;fx.burst('unlock',seat.copy(origin).add(position),side)}
  }else if(fall){
   // Above the road, the bird dives past the runner, catches the line and banks up.
   const catchUp=smooth(a,.55,.97),drop=a*11+a*a*9;
   // As the rescue cable tightens, upward acceleration arrests the fall.
   const lift=49*Math.pow(Math.max(0,a-.59),2);
   position.set(e.vx*.22*a+side*2.35*arc,-drop+lift,-(.24*e.v+5.4)*a*(1.28-.36*a));
   pitch=-.92*arc+.48*catchUp;roll=side*(1.13*arc-.25*catchUp);yaw=-side*(a*.65+arc);
   guide.set(position.x+side*(2.15+1.08*arc-.95*catchUp),position.y+3.3-3.2*arc+3*catchUp,position.z-.4-2.2*a);
   wingPitch=-1.05*arc+.7*catchUp;wingRoll=-.89*side*arc;wingYaw=side*.8*arc;
   dist=6.2+2.6*catchUp;high=3.5+4.9*arc;orbit=side*.62*arc;
   squeeze=62;
   if(cue===0&&a>.55){cue++;fx.burst('hawk',seat.copy(origin).add(guide),side)}
   if(cue===1&&a>.77){cue++;fx.burst('return',seat.copy(origin).add(position),side)}
  }else{
   // Carry the crossing velocity into a hanging arc as the camera comes round.
   const travel=1-Math.exp(-a*2.1);
   position.set(.18*e.vx*travel+side*2*arc,4.55*arc+1.75*a,-(7+.26*e.v)*travel);
   pitch=.42*arc-.05*a;yaw=-side*.18*arc;roll=-side*.35*arc;
   guide.set(position.x+side*(portrait?1.92+.55*arc:2.6+arc),position.y+1.8+1.75*arc,position.z-3.2+3*arc);
   wingPitch=.16+.24*arc;wingRoll=-side*.43*arc;wingYaw=-side*.72*arc;
   orbit=-side*2.5*smooth(a,.06,1);dist=7.4-2.6*smooth(a,.12,.98);high=2.2-2.6*arc;
   if(cue===0&&a>.42){cue++;fx.burst('finish',seat.copy(origin).add(position),-side)}
  }
  position.add(origin);guide.add(origin);
  r.position.copy(position);
  orient.setFromEuler(angle.set(pitch,yaw,roll,'YXZ'));r.quaternion.copy(startRot).slerp(orient,smooth(a,0,.19));
  h.position.lerpVectors(bird,guide,smooth(a,0,.39));
  h.scale.setScalar(T.MathUtils.lerp(firstSize,.76,smooth(a,0,.43)));
  orient.setFromEuler(angle.set(wingPitch,wingYaw,wingRoll,'YXZ'));h.quaternion.copy(birdRot).slerp(orient,smooth(a,0,.31));
  const pose={vy:e.vy*(1-a),tension:0,end:kind,u,side};
  runner.animate(t,e.v*(1-a*.6),false,0,pose);hawk.animate(t,18,false,0,pose);
  const catchWire=fall&&a>.55;
  cable.draw(dt,runner.handPosition(seat),catchWire?hawk.harnessPosition(claw):null,catchWire?smooth(a,.55,.84):0,true);
  if(reduced){orbit*=.15;high=2.1;dist=9;squeeze=firstFov}
  const kick=impact&&!reduced?.24*Math.exp(-a*7):0;
  const w=dist*zoom;
  seat.set(w*sin(orbit)+sideways+kick*sin(u*94),high+kick*cos(u*81),w*cos(orbit)).add(position);
  camera.position.lerpVectors(startCamera,seat,p);
  look.copy(position);look.y+=.85+.64*arc;
  if(fall||kind==='finish')look.lerp(guide,(portrait?.42:.29)*p);
  camera.lookAt(look);camera.rotateZ(reduced?0:side*(impact?-.12*Math.exp(-a*4):.042*arc));
  camera.quaternion.slerp(rotation,1-p);
  camera.fov=T.MathUtils.lerp(firstFov,squeeze,p);camera.updateProjectionMatrix();camera.updateMatrixWorld()
 }
 return {enter,draw}
}
