// World coordinates: course distance s increases along -Z. Physics runs in fixed steps.
export const FINISH=1000, CHECKS=[0,315,655], LOW=27, STEP=1/120;
export const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
export const sectors=['夕映え埠頭','鉄塔回廊','雲上街'];
export const anchors=[
 [32,-6,71],[72,8,72],[113,-8,69],[151,-10,75],[194,9,73],[236,8,75],[274,-7,70],[303,9,71],
 [348,-7,72],[388,8,77],[430,11,72],[476,-6,73],[571,8,78],[609,-9,72],[642,7,75],
 [689,8,72],[734,-11,76],[776,-7,73],[814,9,77],[918,-10,75],[955,6,74],[991,-5,70]
].map(([s,x,y],i)=>({s,x,y,i,kind:'roof'}));
// Barriers occupy one side of the avenue, including its centre. The sign indicates the safe side.
export const walls=[[178,-1],[257,1],[408,1],[461,-1],[594,1],[722,-1],[797,1],[943,-1]].map(([s,safe])=>({s,safe}));
export const feathers=[[53,-4],[96,6],[139,-8],[166,-8],[211,8],[243,8],[286,-8],[362,-7],[398,8],[455,-7],[525,-3],[580,8],[621,-8],[701,-7],[737,-9],[784,7],[858,7],[896,-7],[936,-8],[982,5]].map(([s,x])=>({s,x,y:58+Math.cos(s*.087)*3.2}));
export const gaps=[[476,571],[814,918]];
export const seals=[538,880];
export const inGap=s=>gaps.some(([a,b])=>s>a-3&&s<b-54);
export class Flight {
 constructor(emit=()=>{}){this.emit=emit;this.restart()}
 restart(){
  this.elapsed=0;this.falls=0;this.section=0;this.maxCombo=0;this.saved={score:0,perfect:0,collected:0};
  this.resetPosition()
 }
 resetPosition(){
  Object.assign(this,this.saved,{s:CHECKS[this.section],x:0,y:55,vx:0,vy:0,v:20,charge:2,combo:0,steer:0,
    hook:null,hawk:null,phase:'ready',last:-1,lockout:0,boost:0,airtime:0,noticeGap:false});
  this.got=new Set();this.open=new Set(seals.filter(s=>s<this.s));
 }
 recover(){this.falls++;this.elapsed+=3;this.resetPosition();this.emit('return')}
 get barrier(){return seals.find(s=>!this.open.has(s)&&s>=this.s&&s-this.s<78)}
 unlock(){
  const b=this.barrier;
  if(b&&this.hook?.kind==='hawk'){this.open.add(b);this.score+=500;this.emit('unlock')}
 }
 get angle(){return this.hook?this.hook.s-this.s:100}
 get sweet(){return !!this.hook&&this.angle<=8.5&&this.angle>=-4.5}
 get target(){
  if(this.hawk)return this.hawk;
  return anchors.find(a=>a.s>this.s+6&&a.s<this.s+56&&a.i!==this.last)??null
 }
 call(){
  if(!['ready','playing'].includes(this.phase)||this.hawk)return;
  if(this.charge<1){this.emit('empty');return}
  if(this.hook)this.release();
  this.charge--;
  this.hawk={kind:'hawk',s:this.s+23,x:clamp(this.x+this.steer*11,-12,12),y:clamp(this.y+16,65,80),life:3};
  this.emit('called');
 }
 connect(preferred){
  if(!['ready','playing'].includes(this.phase)||this.hook)return;
  const a=preferred||this.target;
  if(!a||a.s-this.s>56||a.s-this.s<3||a.i===this.last){this.emit('miss');return}
  if(this.phase==='ready'){this.phase='playing';this.vy=4}
  const bird=a.kind==='hawk';
  this.hook=a;this.last=bird?-2:a.i;this.attachedAt=this.s;
  this.line=Math.hypot(a.x-this.x,a.y-this.y,a.s-this.s);
  this.vy=Math.max(this.vy,bird?10:1.8);this.v+=bird?3:1;
  this.emit(bird?'hawk':'wire');this.unlock()
 }
 release(forced=false){
  if(!this.hook)return;
  const good=!forced&&this.sweet&&this.s-this.attachedAt>3;
  if(this.hook===this.hawk)this.hawk=null;
  this.hook=null;
  if(good){
   this.combo++;this.perfect++;this.maxCombo=Math.max(this.combo,this.maxCombo);
   this.charge=Math.min(2,this.charge+.4);
   this.vy=clamp(this.vy+8,8,14);this.v=Math.min(36,this.v+5);this.boost=.8;
   this.score+=150*Math.min(6,this.combo);this.emit('perfect');
  }else{
   this.combo=0;
   if(forced){this.v=Math.max(14,this.v*.70);this.vy=Math.min(0,this.vy);this.emit('late')}
   else{this.vy+=2;this.emit('early')}
  }
 }
 step(dt,steer){
  if(this.phase!=='playing')return;
  this.steer=clamp(steer,-1,1);
  this.elapsed+=dt;this.airtime+=dt;
  this.lockout=Math.max(0,this.lockout-dt);this.boost=Math.max(0,this.boost-dt);
  const prev=this.s;
  this.v+=(20-this.v)*dt*(this.boost>0?.09:.29);
  this.vy-=15.8*dt;
  this.vx+=(this.steer*17-this.vx)*(1-Math.exp(-dt*5.1));
  if(this.hawk){
   if(this.hawk!==this.hook){
    this.hawk.s=this.s+23;
    this.hawk.x+=(clamp(this.x+this.steer*11,-12,12)-this.hawk.x)*dt*4;
    this.hawk.life-=dt;
    if(this.hawk.life<0){this.hawk=null;this.charge=Math.min(2,this.charge+1);this.emit('recalled')}
   }else{this.hawk.s+=dt*6;this.hawk.y=Math.min(80,this.hawk.y+2*dt)}
  }
  if(this.hook){
   const a=this.hook,dx=a.x-this.x,dy=a.y-this.y,dz=a.s-this.s,bird=a.kind==='hawk';
   const d=Math.max(1,Math.hypot(dx,dy,dz));
   this.line=Math.max(bird?10:13,Math.min(this.line-16*dt,d+.65));
   // Tension acts along the cable, the tangential component of velocity survives release.
   const tension=clamp((d-this.line)*8+18,14,50);
   this.vx+=dt*tension*dx/d*(1-Math.abs(steer)*.78);
   this.v+=dt*tension*dz/d*.43;
   this.vy+=dt*(tension*dy/d+(dy-(bird?11:15))*2.3-2.1*this.vy+(bird?11:4));
   if(this.angle< -9||this.s-this.attachedAt>65)this.release(true)
  }
  this.v=clamp(this.v,14,36);this.vy=clamp(this.vy,-22,23);
  this.y+=dt*this.vy;this.s+=this.v*dt;this.x+=this.vx*dt;
  if(Math.abs(this.x)>14){this.x=Math.sign(this.x)*14;this.vx=0}
  if(this.y>78){this.vy=Math.min(0,this.vy);this.y=78}
  this.unlock();
  for(const s of seals)if(prev<s&&this.s>=s&&!this.open.has(s)){this.crash('locked');return}
  for(const b of walls)if(prev<b.s&&this.s>=b.s){
   if(this.x*b.safe<1.4){this.crash('wall');return}
   this.score+=this.x*b.safe<3.4?400:100; this.emit(this.x*b.safe<3.4?'near':'evade');
  }
  for(let i=0;i<feathers.length;i++){
   const f=feathers[i];if(this.got.has(i)||Math.abs(f.s-this.s)>3)continue;
   if(Math.hypot(f.x-this.x,(f.y-this.y)*.46,f.s-this.s)<4.4){
    this.got.add(i);this.collected++;this.charge=Math.min(2,this.charge+1);
    this.score+=250*(1+Math.min(3,this.combo));this.emit('feather')
   }
  }
  if(this.y<LOW){this.crash('fall');return}
  if(this.section<2&&this.s>=CHECKS[this.section+1]){
   this.section++;this.saved={score:this.score,perfect:this.perfect,collected:this.collected};
   this.charge=2;this.emit('checkpoint')
  }
  if(inGap(this.s)&&!this.noticeGap){this.noticeGap=true;if(this.barrier){if(!this.hawk&&this.charge<1)this.charge=1;this.emit('gap')}}
  if(!inGap(this.s))this.noticeGap=false;
  if(this.s>=FINISH){this.s=FINISH;this.phase='done';this.score+=Math.max(0,Math.round(80-this.elapsed))*50;this.emit('finish')}
 }
 crash(reason){this.phase='crash';this.hook=null;this.hawk=null;this.emit(reason)}
}
