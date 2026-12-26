// Run with node check.mjs. STRESS=1 adds a timing sweep. All runs begin
// on the launchpad and use the public controls, without setting player state.
import assert from 'node:assert/strict';
import { Flight, STEP, walls, FINISH, CHECKS, routes, route, useStage,
         bullX, seals, clamp, CATCH, wallShift } from './motion.js';

const counters=f=>[f.score,f.perfect,f.collected,f.throws,f.smashed,f.hits];
function fly({interval=10,delay=.14,roofDelay=.18,releaseAt=0,retry=-1,
              oneHold=false,skipBird=false,wrongWay=false,shortFirst=false,forceLate=false}={}){
 const events=[];
 const f=new Flight((type,data)=>events.push({type,at:Math.round(f.s),score:f.score,
  combo:f.combo,throws:f.throws,good:type==='pitch'?data:undefined}));
 assert.equal(f.phase,'ready');
 f.connect();
 let next=0,dir=0,checkpoint;
 for(let n=0;n<120/STEP;n++){
  if(f.phase==='done')break;
  if(f.phase==='crash'){
   if(retry<0||f.falls)break;
   const elapsed=f.elapsed;
   assert.equal(f.section,retry);
   assert.equal(f.end.type,'locked');
   f.recover();
   assert.equal(f.phase,'ready');
   assert.equal(f.s,CHECKS[retry]);
   assert.equal(f.elapsed,elapsed+3);
   assert.deepEqual(counters(f),checkpoint);
   assert.deepEqual([...f.open],seals.filter(s=>s<CHECKS[retry]));
   assert.ok(!f.end&&!f.projectile&&!f.hook&&!f.hawk&&f.charge===2);
   f.connect();
  }
  if(!oneHold&&n%interval===0){
   // Lead the moving target and allow time for sideways inertia to die out.
   const wall=f.obstacle,gate=f.barrier;
   const aim=wall?wall.safe*8:gate?bullX(gate,f.elapsed+(gate-f.s)/38):0;
   dir=clamp((aim-f.x-.18*f.vx)*.23,-1,1);
   if(wrongWay&&wall)dir=-wall.safe;
   const miss=retry===f.section&&!f.falls;
   if(f.incoming&&!f.hawk&&!skipBird&&!miss){
    if(f.hook)f.release();
    f.call();next=f.elapsed+delay;
   }else if(f.hook){
    const throwNow=shortFirst&&!f.throws?f.carry>=CATCH.min:f.sweet&&!forceLate;
    if(f.grabbing?throwNow:f.sweet&&f.angle<=releaseAt){
     f.release();next=f.elapsed+roofDelay;
    }
   }else if(f.elapsed>=next&&f.target)f.connect();
  }
  const section=f.section;
  f.step(STEP,dir);
  if(section!==f.section)checkpoint=counters(f);
  assert.ok(Number.isFinite(f.s+f.y+f.x+f.v+f.vx+f.vy)&&f.v>0);
 }
 assert.ok(f.end,'route did not end');
 if(process.env.DEBUG)console.table(events);
 return {f,events};
}

function checkEnd({f,events},reason){
 assert.equal(f.end.type,reason);
 assert.equal(f.phase,reason==='finish'?'done':'crash');
 assert.equal(events.filter(e=>e.type===reason).length,1);
 assert.equal(events.at(-1).type,reason);
 assert.ok([f.end.vx,f.end.vy,f.end.v,f.end.x,f.end.y].every(Number.isFinite));
 const snapshot=()=>[f.s,f.elapsed,...counters(f),f.charge,events.length];
 const before=snapshot();
 f.call();f.connect();f.step(STEP,1);
 assert.deepEqual(snapshot(),before);
}

function checkRoute({f,events}){
 const count=type=>events.filter(e=>e.type===type).length;
 assert.equal(f.phase,'done');
 assert.equal(f.s,FINISH);
 assert.equal(f.falls,0);
 assert.equal(f.smashed,seals.length);
 assert.equal(f.throws,route.gates.length);
 assert.equal(count('checkpoint'),CHECKS.length-1);
 assert.equal(count('warn'),walls.length);
 assert.equal(count('grab'),f.throws);
 assert.equal(count('pitch'),f.throws);
 assert.equal(count('bull'),f.hits);
 assert.equal(count('feather'),f.collected);
 assert.equal(count('perfect')+count('pitch'),f.perfect);
 assert.ok(f.collected&&f.maxCombo&&f.hits);
 // Every gate in a pair must receive the very same throw.
 assert.deepEqual(events.filter(e=>e.type==='bull'||e.type==='unlock').map(e=>[e.at,e.throws]),
                  route.gates.flatMap((group,i)=>group.map(s=>[s,i+1])));
 let score=0;
 for(const e of events){
  if(e.type==='pitch')assert.equal(e.good,true);
  score+=({pitch:600,bull:2000,unlock:750,break:550,evade:100,near:400,
    feather:250*(1+Math.min(3,e.combo)),perfect:150*Math.min(6,e.combo),
    finish:50*Math.max(0,Math.round(.08*FINISH-f.elapsed))})[e.type]||0;
  assert.equal(e.score,score,e.type+' at '+e.at+'m');
 }
 assert.equal(f.score,score);
 console.log(route.name,f.s+'m',f.elapsed.toFixed(2)+'s',score+'pt',
             f.throws+' throws',f.smashed+' gates',f.hits+' bullseyes');
}

assert.equal(routes.length,3);
for(const id of routes.keys()){
 useStage(id);
 const main=fly();
 checkEnd(main,'finish');
 checkRoute(main);
 for(let section=1;section<CHECKS.length;section++){
  const retry=fly({retry:section});
  assert.equal(retry.f.phase,'done');
  assert.equal(retry.f.falls,1);
  assert.equal(retry.events.find(e=>e.type==='return').at,CHECKS[section]);
  assert.equal(retry.f.smashed,seals.length);
 }
 const roofs=fly({skipBird:true});
 checkEnd(roofs,'locked');
 assert.equal(roofs.f.s,seals[0]);
 checkEnd(fly({wrongWay:true}),'wall');
 const one=fly({oneHold:true});
 checkEnd(one,'fall');
 assert.ok(one.events.some(e=>e.type==='low'));
 // Repeat with different input sampling rates and response delays.
 const sweep=process.env.STRESS;
 let runs=0;
 for(const interval of sweep?[4,6,9,12,15,18,24]:[6,12,18])
 for(const delay of sweep?[.10,.14,.23,.28,.4]:[.1,.23])
 for(const releaseAt of sweep?[4.5,0,-3]:[4.5,-3])
 for(const roofDelay of sweep?[.08,.15,.23,.3]:[.15]){
  const {f}=fly({interval,delay,roofDelay,releaseAt});
  assert.equal(f.phase,'done',JSON.stringify({interval,delay,releaseAt,roofDelay,at:f.s}));
  runs++;
 }
 console.log('  both retries and',runs,'timing variations passed');
}

// Even a second well-timed throw cannot replace the required single throw.
useStage(2);
assert.equal(fly({skipBird:true}).f.s,152);
const split=fly({shortFirst:true,delay:.08});
assert.deepEqual(split.events.filter(e=>e.type==='pitch').map(e=>e.good),[false,true]);
const late=fly({forceLate:true});
assert.ok(late.f.thrownTo>=seals[1]); // Enough distance, insufficient power.
for(const attempt of [split,late]){
 checkEnd(attempt,'locked');
 assert.equal(attempt.f.s,seals[1]);
 assert.equal(attempt.f.smashed,1);
}

// The moving wall can be broken by aiming a throw into its blocked side.
useStage(1);
assert.notEqual(wallShift(walls[0],0),wallShift(walls[0],1));
function launch(steer,time){
 const events=[];
 const f=new Flight(type=>events.push(type));
 f.call();f.connect();
 while(f.carry<time&&f.grabbing)f.step(STEP,steer);
 const before=[f.s,f.x,f.y,f.v,f.vx,f.vy];
 f.release();
 assert.deepEqual([f.s,f.x,f.y,f.v,f.vx,f.vy],before);
 return {f,events};
}
const slip=launch(0,CATCH.min/2);
assert.equal(slip.events.at(-1),'slip');
assert.equal(slip.f.charge,2);
assert.ok(!slip.f.projectile&&!slip.f.throws&&!slip.f.score);
const {f:shot,events}=launch(-.5,CATCH.start);
const weak=launch(.5,CATCH.min+.03).f;
assert.ok(shot.aim<0&&weak.aim>0&&shot.thrownTo-shot.s>weak.thrownTo-weak.s);
assert.equal(weak.score,200);
assert.equal(shot.score,600);
const speed=shot.v;
for(let n=0;n<30;n++)shot.step(STEP,-.5);
assert.ok(shot.v>speed&&shot.projectile);
for(let n=0;n<400&&shot.s<walls[0].s;n++)shot.step(STEP,-.5);
assert.ok(shot.shattered.has(walls[0].s)&&events.includes('break'));
assert.equal(shot.phase,'playing');
assert.equal(shot.score,1150);
for(let n=0;n<120&&!shot.barrier;n++)shot.step(STEP,0);
assert.ok(shot.projectile&&shot.barrier);
// A throw that expires before the next gate must allow a new call now.
assert.ok(shot.incoming&&!shot.crossing);
shot.call();shot.connect();
assert.ok(shot.grabbing);
while(!shot.sweet&&shot.grabbing)shot.step(STEP,0);
shot.release();
assert.ok(shot.crossing);
shot.connect();shot.call();
assert.deepEqual(events.slice(-2),['coast','busy']);

// The first wire starts slack, becomes taut on descent and swings upward.
useStage(0);
const arc=new Flight();
arc.connect();arc.step(STEP,0);
assert.equal(arc.tension,0);
let down=false,taut=false,bottom=Infinity;
for(let i=0;i<240&&arc.angle>1;i++){
 arc.step(STEP,0);
 down ||= arc.vy < -3;
 taut ||= arc.tension > .3;
 bottom=Math.min(bottom,arc.y);
}
assert.ok(down&&taut&&arc.y>bottom+.4&&arc.vy>0&&arc.sweet);
const velocity=()=>[arc.worldSpeedX,arc.vy,arc.v];
const before=velocity();
arc.release();
assert.deepEqual(velocity(),before);
assert.equal(arc.tension,0);
for(let i=0;i<90;i++)arc.step(STEP,0);
assert.ok(arc.vy<0&&arc.v>0);
const banked=new Flight();
banked.connect();
for(let i=0;i<35;i++)banked.step(STEP,.6);
const lateral=banked.x;
banked.step(STEP,0);
assert.ok(banked.vx>0&&banked.x>lateral&&banked.bank>0);
console.log('Swing, analog steering, hawk throws, paired gates and four endings passed.');
