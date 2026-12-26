import {worldX,slope,bend} from './bend.js';
// s is depth along the run, x is displacement from the winding avenue.
export const FINISH=1000, CHECKS=[0,315,655], LOW=27, STEP=1/120;
export const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
export const sectors=['夕映え埠頭','鉄塔回廊','雲上街'];
export const anchors=[
 [32,-6,71],[72,8,72],[113,-8,69],[151,-10,75],[194,9,73],[236,8,75],[274,-7,70],[303,9,71],
 [348,-7,72],[388,8,77],[430,11,72],[476,-6,73],[571,8,78],[609,-9,72],[642,7,75],
 [689,8,72],[734,-11,76],[776,-7,73],[814,9,77],[918,-10,75],[955,6,74],[991,-5,70]
].map(([s,x,y],i)=>({s,x,y,i,kind:'roof'}));
export const walls=[[178,-1],[257,1],[385,1],[461,-1],[594,1],[722,-1],[797,1],[943,-1]].map(([s,safe])=>({s,safe}));
export const feathers=[[53,-4],[96,6],[139,-8],[166,-8],[211,8],[243,8],[286,-8],[362,-7],[398,8],[455,-7],[525,-3],[580,8],[621,-8],[701,-7],[737,-9],[784,7],[858,7],[896,-7],[936,-8],[982,5]].map(([s,x])=>({s,x,y:56+Math.cos(s*.087)*3.2}));
export const gaps=[[476,571],[814,918]],seals=[538,880];
export const inGap=s=>gaps.some(([a,b])=>s>a-3&&s<b-54);
export const WINDOW={start:4.5,end:-7.5,limit:-13.5};
export class Flight {
 constructor(emit=()=>{}){this.emit=emit;this.restart()}
 restart(){
  this.elapsed=0;this.falls=0;this.section=0;this.maxCombo=0;this.saved={score:0,perfect:0,collected:0};
  this.resetPosition()
 }
 resetPosition(){
  Object.assign(this,this.saved,{s:CHECKS[this.section],x:0,y:55,vx:0,vy:0,v:19,charge:2,combo:0,steer:0,
    hook:null,hawk:null,phase:'ready',last:-1,boost:0,airtime:0,noticeGap:false,tension:0,line:0,
    entered:false,edgeLock:0,warned:0,end:null,bank:0,bankRate:0,descending:false});
  this.got=new Set();this.open=new Set(seals.filter(s=>s<this.s));
 }
 recover(){this.falls++;this.elapsed+=3;this.resetPosition();this.emit('return')}
 get barrier(){return seals.find(s=>!this.open.has(s)&&s>=this.s&&s-this.s<78)}
 unlock(){
  const b=this.barrier;
  if(b&&this.hook?.kind==='hawk'){this.open.add(b);this.score+=500;this.emit('unlock',b)}
 }
 get angle(){return this.hook?this.hook.s-this.s:100}
 get sweet(){return !!this.hook&&this.angle<=WINDOW.start&&this.angle>=WINDOW.end&&this.s-this.attachedAt>3}
 get target(){
  if(this.hawk)return this.hawk;
  return anchors.find(a=>a.s>this.s+6&&a.s<this.s+56&&a.i!==this.last)??null
 }
 get wx(){return worldX(this)}
 get worldSpeedX(){return this.vx+this.v*slope(this.s)}
 call(){
  if(!['ready','playing'].includes(this.phase))return;
  if(this.hawk){this.emit('busy');return}
  if(this.charge<1){this.emit('empty');return}
  if(this.hook)this.release();
  this.charge--;
  const side=this.steer||(this.x>0?-1:1);
  this.hawk={kind:'hawk',s:this.s+22,x:clamp(this.x+this.steer*8,-12,12),y:clamp(this.y+16,64,79),life:3.2,age:0,side,vx:0,vy:0,vs:0};
  this.emit('called');
 }
 connect(preferred){
  if(!['ready','playing'].includes(this.phase)||this.hook)return;
  const a=preferred||this.target;
  if(!a||a.s-this.s>56||a.s-this.s<3||a.i===this.last){this.emit('miss');return}
  if(this.phase==='ready'){this.phase='playing';this.vy=5.6;this.emit('launch')}
  const bird=a.kind==='hawk';
  this.hook=a;this.last=bird?-2:a.i;this.attachedAt=this.s;this.entered=false;
  this.line=Math.hypot(worldX(a)-this.wx,a.y-this.y-1.3,a.s-this.s)+.4;
  this.winching=0;this.tension=0;
  // The winch spools up over time. No velocity reset when latching mid-flight.
  this.emit(bird?'hawk':'wire',a);this.unlock()
 }
 release(forced=false){
  if(!this.hook)return;
  const good=!forced&&this.sweet,old=this.hook;
  if(old===this.hawk)this.hawk=null;
  this.hook=null;this.tension=0;
  if(good){
   this.combo++;this.perfect++;this.maxCombo=Math.max(this.maxCombo,this.combo);
   this.charge=Math.min(2,this.charge+.4);this.boost=.54;
   this.score+=150*Math.min(6,this.combo);this.emit('perfect',old);
  }else{
   this.combo=0;
   if(forced){this.v*=.81;this.emit('late',old)}
   else this.emit('early',old);
  }
 }
 moveHawk(dt){
  const a=this.hawk;if(!a)return;
  const ox=worldX(a),oy=a.y,os=a.s;
  a.age+=dt;
  if(a!==this.hook){
   const goalX=clamp(this.x+this.steer*8,-11,11)+a.side*3.1*Math.sin(2*a.age);
   a.x+=(goalX-a.x)*(1-Math.exp(-dt*3.7));
   a.s=this.s+22+2.6*Math.sin(a.age*1.78);
   a.y+=(clamp(this.y+17,64,78)+2.2*Math.sin(a.age*2.1)-a.y)*(1-Math.exp(-dt*2));
   a.life-=dt;
   if(a.life<0){this.hawk=null;this.charge=Math.min(2,this.charge+1);this.emit('recalled');return}
  }else{
   const age=a.age;
   a.s+=(5.8+2.2*Math.cos(2.6*age))*dt;
   a.x+=(a.side*3.9*Math.cos(age*2.8)-.37*a.x)*dt;
   a.y+=(3.8+2.3*Math.sin(3.9*age))*dt;
  }
  a.vx=(worldX(a)-ox)/dt;a.vy=(a.y-oy)/dt;a.vs=(a.s-os)/dt
 }
 pull(dt){
  const a=this.hook,dx=worldX(a)-this.wx,dy=a.y-this.y-1.3,dz=a.s-this.s,bird=a.kind==='hawk';
  const d=Math.max(.01,Math.hypot(dx,dy,dz));
  const nx=dx/d,ny=dy/d,nz=dz/d;
  // An elastic, unilateral cable: close slack first, then resist radial separation.
  // Relative speed includes a moving hawk. Tangential motion survives unlatching.
  const radial=(this.worldSpeedX-(a.vx||0))*nx+(this.vy-(a.vy||0))*ny+(this.v-(a.vs||0))*nz;
  const min=bird?11.5:15.5;
  const reel=(bird?23:17)+Math.max(0,-this.vy)*.34;
  this.winching+=(reel-this.winching)*(1-Math.exp(-dt*12));
  const old=this.line;
  this.line=Math.min(old,Math.max(min,Math.min(d+.48,old-dt*this.winching)));
  const stretch=d-this.line,extension=(old-this.line)/dt-radial;
  const force=stretch>0?clamp(28*stretch+7.1*extension,0,bird?129:98):0;
  this.tension+=(force/100-this.tension)*(1-Math.exp(-dt*15));
  this.vx+=dt*force*(nx-slope(this.s)*nz);
  this.v+=dt*force*nz;
  this.vy+=dt*force*ny;
  if(!this.entered&&this.sweet){this.entered=true;this.emit('sweet')}
  if(this.angle<WINDOW.limit||this.s-this.attachedAt>76)this.release(true)
 }
 step(dt,steer){
  if(this.phase!=='playing')return;
  this.steer=clamp(steer,-1,1);this.elapsed+=dt;this.airtime+=dt;
  this.boost=Math.max(0,this.boost-dt);this.edgeLock=Math.max(0,this.edgeLock-dt);
  const prev=this.s;
  const thrust=Math.sin(Math.PI*this.boost/.54),curve=bend(this.s)*this.v*this.v;
  // Gravity, air drag, glider thrust and lateral inertia. A bank persists after input ends.
  const want=this.steer-.036*curve;
  this.bankRate+=dt*(75*(want-this.bank)-12*this.bankRate);this.bank+=dt*this.bankRate;
  this.vx+=dt*(this.bank*61-2.58*this.vx-.022*this.vx*Math.abs(this.vx)-.35*curve);
  this.vy+=dt*(-24.5-.016*this.vy*Math.abs(this.vy)+19*thrust);
  this.v+=dt*(3.6-.0095*this.v*this.v+16*thrust-.10*this.vy);
  this.moveHawk(dt);
  if(this.hook)this.pull(dt);
  // Aerodynamic braking and a soft updraft boundary, never a constant-speed rail.
  if(this.v>34)this.v-=dt*(this.v-34)*4;
  if(this.v<13)this.v+=dt*(13-this.v)*9;
  if(this.y>67)this.vy-=dt*((this.y-67)*6+Math.max(0,this.vy)*2);
  const edge=Math.abs(this.x)-12;
  if(edge>0){
   const sign=Math.sign(this.x);
   this.vx-=dt*sign*(edge*32+Math.max(0,sign*this.vx)*5);
   if(edge>1.85&&sign*this.vx>0&&!this.edgeLock){
    this.edgeLock=.9;this.vx=-sign*(4+Math.abs(this.vx)*.42);this.emit('edge',-sign)
   }
  }
  this.y+=dt*this.vy;this.s+=this.v*dt;this.x+=this.vx*dt;
  this.unlock();
  for(const s of seals)if(prev<s&&this.s>=s&&!this.open.has(s)){this.endRun('locked',s);return}
  for(const b of walls){
   if(this.s>b.s-74&&this.s<b.s&&this.warned<b.s&&b===walls.find(w=>w.s>this.s)){this.warned=b.s;this.emit('warn',b.safe)}
   if(prev<b.s&&this.s>=b.s){
    if(this.x*b.safe<1.4){this.endRun('wall',b.s,b.safe);return}
    this.score+=this.x*b.safe<3.4?400:100;this.emit(this.x*b.safe<3.4?'near':'evade',b.safe);
   }
  }
  for(let i=0;i<feathers.length;i++){
   const f=feathers[i];if(this.got.has(i)||Math.abs(f.s-this.s)>4.4)continue;
   if(Math.hypot(f.x-this.x,(f.y-this.y)*.46,f.s-this.s)<4.4){
    this.got.add(i);this.collected++;this.charge=Math.min(2,this.charge+1);
    this.score+=250*(1+Math.min(3,this.combo));this.emit('feather',f)
   }
  }
  if(this.y<39&&!this.descending){this.descending=true;this.emit('low')}
  if(this.y>43)this.descending=false;
  if(this.y<LOW){this.endRun('fall');return}
  if(this.section<2&&this.s>=CHECKS[this.section+1]){
   this.section++;this.saved={score:this.score,perfect:this.perfect,collected:this.collected};
   this.charge=2;this.emit('checkpoint')
  }
  if(inGap(this.s)&&!this.noticeGap){this.noticeGap=true;if(this.barrier){if(!this.hawk&&this.charge<1)this.charge=1;this.emit('gap')}}
  if(!inGap(this.s))this.noticeGap=false;
  if(this.s>=FINISH){this.s=FINISH;this.score+=Math.max(0,Math.round(80-this.elapsed))*50;this.endRun('finish',FINISH)}
 }
 endRun(type,at=this.s,side=this.x>0?-1:1){
  this.s=at;this.phase=type==='finish'?'done':'crash';
  this.end={type,side,s:at,x:this.wx,y:this.y,vx:this.worldSpeedX,vy:this.vy,v:this.v};
  this.hook=null;this.hawk=null;this.tension=0;this.emit(type,this.end)
 }
}
