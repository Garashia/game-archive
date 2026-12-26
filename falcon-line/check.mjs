// Run with node check.mjs. No browser dependencies or injected player state.
// The route uses only controls that are also available to a touch player.
import assert from 'node:assert/strict';
import { Flight, STEP, walls, gaps, FINISH, CHECKS } from './motion.js';

function fly({useHawk=true, steer=true, releaseAt=3, interval=12, oneHold=false, recovery=false}={}){
  const events=[];
  const game=new Flight(type=>events.push({type,at:Math.round(game.s)}));
  game.connect();
  let freeSince=0, dir=0;
  const calledIn=new Set();
  for(let n=0;n<120/STEP;n++){
    if(game.phase==='done')break;
    if(game.phase==='crash'){
      if(!recovery || game.falls>0)break;
      game.recover();
      assert.equal(game.s,CHECKS[game.section]);
      assert.equal(game.phase,'ready');
      game.connect();
    }
    if(n%interval===0){
      const wall=walls.find(b=>b.s>game.s);
      const dest=(wall?.safe||0)*7;
      const intentionallyCrash = recovery && game.falls===0 && game.section===1;
      dir=steer?Math.sign(dest-game.x)*Number(Math.abs(dest-game.x)>1):0;
      if(intentionallyCrash)dir=-1;
      if(!oneHold){
        if(game.hook&&game.angle<=releaseAt){game.release();freeSince=game.elapsed}
        if(!game.hook&&game.elapsed-freeSince>=.23){
          const gap=gaps.find(([a,b])=>game.s>a&&game.s<b-40);
          if(useHawk&&gap&&!calledIn.has(gap)){
            game.call();
            calledIn.add(gap);
            freeSince=game.elapsed;
          }else if(game.target)game.connect();
        }
      }
    }
    game.step(STEP,dir);
  }
  return {game,events};
}

function summary(label,{game,events}){
  console.log(label,game.phase,Math.round(game.s)+'m',game.elapsed.toFixed(2)+'s',
              game.score+' points',game.falls+' retries',events.filter(e=>e.type==='hawk').length+' hawk hooks');
  if(process.env.DEBUG)console.log(events);
}
const one=fly({oneHold:true,steer:false});
summary('Single hold',one);
assert.equal(one.game.phase,'crash');
assert.ok(one.game.s<CHECKS[1]);
const straight=fly({steer:false});
summary('No steering',straight);
assert.equal(straight.game.phase,'crash');
assert.ok(straight.events.some(e=>e.type==='wall'));
const main=fly();
summary('Manual route',main);
assert.equal(main.game.phase,'done');
assert.equal(main.game.s,FINISH);
assert.equal(main.game.falls,0);
assert.equal(main.events.filter(e=>e.type==='checkpoint').length,CHECKS.length-1);
assert.equal(main.events.filter(e=>e.type==='hawk').length,gaps.length);
assert.ok(main.game.collected>0&&main.game.maxCombo>0);
const retry=fly({recovery:true});
summary('Checkpoint retry',retry);
assert.equal(retry.game.phase,'done');
assert.equal(retry.game.falls,1);
assert.equal(retry.events.find(e=>e.type==='return').at,CHECKS[1]);
const roofs=fly({useHawk:false});
summary('Roof-only comparison',roofs);
assert.equal(roofs.game.phase,'crash');
assert.equal(roofs.events.at(-1).type,'locked');
assert.equal(main.events.filter(e=>e.type==='unlock').length,2);
