import {Flight,STEP,FINISH,CHECKS,clamp,sectors,WINDOW,CATCH,useStage,routes,route,stage,anchors,bullX} from './motion.js?v=5';
import {duration} from './ending.js?v=5';
import {createView} from './view.js?v=5';

import {makeStick} from './stick.js?v=5';
const $=id=>document.getElementById(id);
const touch=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0;
const surface=document.createElement('canvas');
const context=surface.getContext('webgl2',{antialias:devicePixelRatio<=1.3,powerPreference:'high-performance',alpha:false});
const paper=context?null:(await import('./paper.js?v=5')).makePaper;
const query=new URLSearchParams(location.search);
useStage(clamp(parseInt(query.get('stage'),10)||1,1,routes.length)-1);
const f=new Flight(event);
function buildView(previous){
 return createView($('world'),f,surface,context,paper?.(surface,stage),previous)
}
let view=buildView(),axis=0;
const stick=makeStick($('stick'),value=>{
 axis=value;
 if(diagnostic&&axis!==0)tested.add(axis<0?'left':'right')
});
const held=new Map();
// Opt-in, local-only diagnostics. Never send device information to a server.
const diagnostic=location.hash==='#check'||new URLSearchParams(location.search).has('check');
let diag=null, frames=0, lastMeasurement=performance.now(),fps=0,peak=0,linked=false;
const contacts=new Set(), tested=new Set();
if(diagnostic){
 diag=document.createElement('aside');diag.id='diag';$('game').append(diag);
 window.addEventListener('pointerdown',e=>{
  if(e.pointerType!=='touch'||screen!=='run'||panel)return;
  contacts.add(e.pointerId);peak=Math.max(peak,contacts.size);
  const id=e.target.closest('button')?.id;
  if(['hawk','wire'].includes(id))tested.add(id);
 },true);
 for(const type of ['pointerup','pointercancel'])window.addEventListener(type,e=>contacts.delete(e.pointerId),true);
}
function measure(now){
 if(!diag)return;
 frames++;
 if(now-lastMeasurement>=1000){fps=Math.round(frames*1000/(now-lastMeasurement));lastMeasurement=now;frames=0}
 if(f.grabbing)linked=true;
 let checks=['left','right','hawk','wire'].map((id,i)=>['左','右','鷹','線'][i]+(tested.has(id)?'✓':'–')).join(' ');
 diag.textContent=(paper?'Canvas 2D':'WebGL 2')+'  ·  '+innerWidth+'×'+innerHeight+'  ·  '+(fps||'…')+' FPS'+
 '\n'+checks+'　同時 '+peak+' 点'+(linked?'　鷹接続✓':'')+'　投 '+f.throws
}
let screen='title',panel='',source=null,clock=0,expiry=0,ac=null,sound=false,acc=0,previous=performance.now();
let ending='',endTime=0,skip=false;
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
let best=0,fastest=0;
const recordKey=kind=>'falcon.pitch.'+stage+'.'+kind;
function readRecords(){
 best=fastest=0;
 try{best=Number(localStorage.getItem(recordKey('high'))||0);fastest=Number(localStorage.getItem(recordKey('fast'))||0)}catch{}
}
const fmt=value=>value.toLocaleString('ja-JP'),sec=()=>f.elapsed.toFixed(2)+' s';
function tone(freq=440,end=870,duration=.19,kind='sine',delay=0){
 if(!sound||!ac)return;
 const at=ac.currentTime+delay,osc=ac.createOscillator(),amp=ac.createGain();
 osc.type=kind;osc.frequency.setValueAtTime(freq,at);osc.frequency.exponentialRampToValueAtTime(end,at+duration);
 amp.gain.setValueAtTime(.0001,at);amp.gain.exponentialRampToValueAtTime(.095,at+.01);amp.gain.exponentialRampToValueAtTime(.0001,at+duration);
 osc.connect(amp);amp.connect(ac.destination);osc.start(at);osc.stop(at+duration+.02)
}
$('audio').onclick=()=>{
 try{if(!ac)ac=new AudioContext();ac.resume();sound=!sound;
 $('audio').setAttribute('aria-pressed',String(sound));$('audio').setAttribute('aria-label',sound?'効果音をオフ':'効果音をオン');tone(600,900)}
 catch{$('audio').hidden=true}
};
// Layer short filtered noise with pitched cable and companion cues.
let noiseBuffer;
function rush(high,low,seconds,volume=.12,delay=0){
 if(!sound||!ac)return;
 if(!noiseBuffer){
  noiseBuffer=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate);
  const channel=noiseBuffer.getChannelData(0);
  for(let i=0;i<channel.length;i++)channel[i]=Math.random()*2-1
 }
 const at=ac.currentTime+delay,src=ac.createBufferSource(),filter=ac.createBiquadFilter(),amp=ac.createGain();
 src.buffer=noiseBuffer;filter.type='bandpass';filter.Q.value=.65;
 filter.frequency.setValueAtTime(high,at);filter.frequency.exponentialRampToValueAtTime(low,at+seconds);
 amp.gain.setValueAtTime(.0001,at);amp.gain.exponentialRampToValueAtTime(volume,at+Math.min(.056,seconds*.2));amp.gain.exponentialRampToValueAtTime(.0001,at+seconds);
 src.connect(filter);filter.connect(amp);amp.connect(ac.destination);src.start(at);src.stop(at+seconds+.01)
}
function pulse(id,scale=1.14){
 if(reduced)return;
 const el=$(id);el.getAnimations().forEach(a=>a.cancel());
 el.animate([{scale:'1'},{scale:String(scale),offset:.33},{scale:'1'}],{duration:340,easing:'ease-out'})
}
function tell(text,duration=.82){$('feedback').textContent=text;expiry=clock+duration;pulse('feedback',1.11)}
function flash(color,strength=.32){
 const el=$('impact');el.style.setProperty('--tint',color);el.getAnimations().forEach(a=>a.cancel());
 el.animate([{opacity:strength*(reduced?.32:1)},{opacity:0}],{duration:470,easing:'ease-out'})
}
function event(type,data){
 view.react(type,data);
 switch(type){
  case 'launch':rush(1550,320,.55);break;
  case 'called':tone(1200,2200,.35);tone(1600,1050,.21,'sine',.19);tell('鷹、急接近！',.6);pulse('hawk');break;
  case 'wire':case 'hawk':tone(145,600,.14,'triangle');rush(3300,840,.18);pulse('wire',1.08);break;
  case 'sweet':tone(780,1070,.085);pulse('timing',1.1);break;
  case 'perfect':tone(480,920);tone(910,1340,.23,'sine',.11);rush(1300,240,.55);tell('PERFECT  ×'+Math.min(6,f.combo));flash('#16edda',.26);break;
  case 'feather':tone(910,1590,.17);pulse('score',1.22);pulse('energy',1.28);if(clock>expiry)tell('羽根  +'+(250*(1+Math.min(3,f.combo))),.55);break;
  case 'checkpoint':tell(sectors[f.section]+'  /  中継点',1.5);flash('#69fff3');tone(300,1100,.43);pulse('line',1.04);break;
  case 'late':tell('巻き戻し！　次の支点へ',.75);tone(210,90);rush(2400,380,.22);flash('#ff8150',.28);break;
  case 'early':tell('滑空',.38);rush(1900,640,.29);break;
  case 'miss':tell(f.charge>=1?'射程外　鷹を呼ぼう':'支点が射程外',.74);tone(195,100,.12);pulse('wire');break;
  case 'near':tell('すれすれ！  +400',.6);tone(430,1240,.29);rush(550,1880,.4);break;
  case 'evade':pulse('score');tone(410,760,.16);rush(1560,690,.26);if(clock>expiry)tell('回避  +100',.54);break;
  case 'empty':tell('羽根で鷹を回復',.7);tone(330,150,.14);pulse('hawk');break;
  case 'busy':tell(f.projectile?'ただいま投球中':f.grabbing?'金で離そう':'ワイヤーで鷹につなごう',.66);pulse('hawk');tone(1150,900,.17);break;
  case 'grab':tell('つかまった！',.56);tone(270,120,.19,'triangle');rush(3500,160,.37,.29);flash('#ffdc72',.3);break;
  case 'pitch':tell(data?'人間砲弾！  +600':'山なり投球  +200',.75);flash('#ffb530',.55);rush(240,3600,.6,.42);tone(142,1030,.31,'triangle');tone(840,480,.31,'sine',.15);break;
  case 'slip':tell('早い！ つかむまで長押し',.72);tone(480,130,.32);flash('#ff984c');break;
  case 'coast':pulse('wire');break;
  case 'break':tell('壁を粉砕！  +550',.76);flash('#ff7540');tone(330,48,.39,'triangle');rush(4700,160,.45,.39);break;
  case 'bull':case 'unlock':tell(type==='bull'?'ど真ん中！  +2,000':route.gates.some(g=>g[1]===data)?'二枚抜き！  +750':'鷹門 粉砕！  +750',.93);flash('#ffd561',.39);tone(420,1200,.42);rush(420,2300,.57,.38);pulse('score');break;
  case 'recalled':tell('鷹が帰還',.58);tone(1300,680,.25);pulse('hawk');break;
  case 'gap':flash('#ffbd28',.34);tone(680,1130,.17);pulse('hawk',1.2);break;
  case 'edge':flash('#ed934b',.46);rush(1700,320,.23);break;
  case 'low':flash('#5798fa',.47);tell('高度低下！',.72);tone(390,180,.22);tone(390,180,.22,'sine',.25);break;
  case 'warn':tone(310,420,.1,'triangle');pulse('warn');break;
  case 'return':flash('#98fffb');tone(270,620,.34);break;
  case 'finish':case 'wall':case 'fall':case 'locked':beginEnd(type);break;
 }
}
function beginEnd(type){
 ending=type;endTime=0;skip=false;clear();$('hud').hidden=true;$('audio').hidden=true;
 $('game').dataset.ending=type;$('ending').hidden=false;$('skip').disabled=true;
 $('stamp').textContent={wall:'衝突',locked:'鷹門に弾かれた',fall:'落下',finish:'飛行成功'}[type];
 if(type==='wall'){
  flash('#ff461e',.84);rush(3800,160,.55,.5);tone(149,33,.49,'triangle');tone(1250,300,.19,'square',.065);rush(4800,1100,.58,.11,.21)
 }else if(type==='locked'){
  flash('#ffbd37',.64);tone(85,290,.7,'triangle');tone(890,350,.92);tone(1300,510,.9,'sine',.16);rush(3200,100,.8,.34,.24)
 }else if(type==='fall'){
  flash('#436ff4',.59);rush(390,3200,1.66,.48);tone(530,78,1.16);tone(1130,2040,.33,'sine',.93);tone(1830,750,.38,'sine',1.15)
 }else{
  flash('#72ffda',.44);rush(220,1900,1.1,.31);tone(320,680,.35);tone(640,1330,.38,'triangle',.16)
 }
}
function result(){
 const type=ending;ending='';$('ending').hidden=true;
 if(type==='finish')finish();else crash(type)
}
$('skip').onclick=()=>{if(ending&&endTime>.24)skip=true};
function setScreen(value){
 screen=value;ending='';endTime=0;skip=false;
 delete $('game').dataset.ending;$('ending').hidden=true;$('feedback').textContent='';
 $('game').dataset.screen=value;view.reset();$('home').hidden=value!=='title';$('hud').hidden=value==='title';$('panel').hidden=true;panel='';
 $('audio').hidden=false;clear();expiry=0;acc=0
}
const tabs=Array.from(document.querySelectorAll('#routes button'));
function selectStage(id,play=false){
 if(stage!==id){
  view.dispose();useStage(id);f.restart();view=buildView(view.renderer);
 }
 readRecords();$('game').dataset.stage=stage;
 for(const el of tabs)el.setAttribute('aria-pressed',String(Number(el.dataset.route)===stage));
 $('mission').textContent=FINISH.toLocaleString('en-US')+' m　'+route.intro;
 $('length').textContent=' / '+FINISH+' m';
 $('line').querySelectorAll('i').forEach((el,i)=>el.style.left=100*CHECKS[i+1]/FINISH+'%');
 const url=new URL(location.href);url.searchParams.set('stage',stage+1);
 try{history.replaceState(null,'',url)}catch{}
 if(play)start();else {home();view.draw(0,screen)}
}
for(const el of tabs)el.onclick=()=>{if(screen==='title'&&!panel){selectStage(Number(el.dataset.route));tone(350,680)}};
function home(){
 f.restart();setScreen('title');$('record').textContent=best?'BEST   '+fmt(best)+' pt   /   最速 '+fastest.toFixed(2)+' s':''
}
function start(){
 f.restart();setScreen('run');tone(160,820,.32);view.draw(0,screen);hud()
}
function show(type,tag,title,body,label,action,extra='',second=null){
 clear();panel=type;$('panel').hidden=false;$('kicker').textContent=tag;$('heading').textContent=title;
 $('body').innerHTML=body;$('ok').textContent=label;$('ok').onclick=action;
 $('secondary').hidden=!extra;$('secondary').textContent=extra;$('secondary').onclick=second;
 $('back').hidden=type==='help';$('back').onclick=home;
 $('panel').scrollTop=0;
}
function rules(){
 show('help','HOW TO FLY','空を渡るコツ',
 '<p><strong>飛ぶ</strong>　ワイヤーを長押し。水色で離して次の支点へ。左のスティックを横に滑らせて赤い壁を避けよう。</p>'+
 '<p><strong>弾になる</strong>　金の門が見えたら「鷹」をタップ。ワイヤーを長押しし直すと鷹が巨大化。背中をつかまれたら、金の目盛りで離そう！</p>'+
 '<p><strong>狙う</strong>　投げられる瞬間に左右に倒して方向を調整。白い的の列は高得点。飛行中は壁も砕ける。二重門は一投で二枚抜き。</p>'+
 '<p>羽根を集めると鷹が回復。鷹や支点の直接長押しも可能。'+(touch?'':'<br>PC は A・D で移動、Q で鷹、Space で接続。')+'</p>',
 screen==='title'?'出撃する':'戻る',screen==='title'?start:resume,'閉じる',screen==='title'?home:resume)
}
function resume(){$('panel').hidden=true;panel='';previous=performance.now();acc=0}
function pause(){
 if(screen!=='run'||panel||ending)return;
 const tip=f.grabbing?'ワイヤーを押し直して、金の目盛りで離そう。':f.hook?(touch?'再開後は「ワイヤー」を押し直し、水色で離そう。':'再開後は Space を押し直し、水色で離そう。'):'水色で離すと加速。赤い壁は左右に避け、金の門は鷹に投げてもらって突破。';
 show('pause','PAUSE','一時停止','<p>'+sectors[f.section]+'　'+Math.floor(f.s)+' m　'+sec()+'</p><p>'+tip+'</p>','再開',resume,'最初から',start)
}
function crash(type){
 const side=f.end.side===1?'右':'左';
 const copy={
  wall:['赤い壁に衝突',side+'に抜けよう。慣性があるので、壁の手前から曲がるのがコツ。'],
  fall:['高度を失った','次の支点が遠いときは、早めに鷹を飛ばしてワイヤーを掛けよう。'],
  locked:['鷹門に阻まれた',stage===2?'二重門は一投で二枚抜き。鷹を呼び、ワイヤーを長押しして金の範囲で離そう。':'鷹を呼び、ワイヤーを押し直して長押し。金の目盛りで離し、投げてもらおう。']
 }[type];
 show('crash','GAME OVER   /   '+Math.floor(f.s)+' m',copy[0],
  '<p>'+copy[1]+'</p><p class="retryNote">'+sectors[f.section]+' ・ '+CHECKS[f.section]+' m から再開　＋3秒</p>',
  '再挑戦',()=>{setScreen('run');f.recover();view.draw(0,screen);hud()},'最初から',start)
}
function finish(){
 const isBest=f.score>best;best=Math.max(best,f.score);fastest=fastest?Math.min(fastest,f.elapsed):f.elapsed;
 try{localStorage.setItem(recordKey('high'),best);localStorage.setItem(recordKey('fast'),fastest)}catch{}
 tone(690,1080,.24);
 const next=stage+1<routes.length;
 show('finish','STAGE 0'+(stage+1)+'   /   '+fmt(FINISH)+' m',next?route.name+' 突破！':'雲海を突破！',
  '<div class="big">'+fmt(f.score)+' pt'+(isBest?'　BEST':'')+'</div><dl><dt>タイム</dt><dd>'+sec()+'</dd><dt>鷹の投球</dt><dd>'+f.throws+' 回</dd><dt>門の突破 ／ 的中</dt><dd>'+f.smashed+' 枚 ／ '+f.hits+' 回</dd><dt>最高連続数</dt><dd>'+f.maxCombo+' 回</dd><dt>再挑戦</dt><dd>'+f.falls+' 回</dd></dl>',
  next?'次のステージ':'もう一度',next?()=>selectStage(stage+1,true):start,next?'もう一度':'',next?start:null)
}
function clear(){
 contacts.clear();
 held.clear();source=null;axis=0;stick.reset();$('wire').classList.remove('held')
}
function keyboard(){return Number([...held.values()].includes(1))-Number([...held.values()].includes(-1))}
function steer(){return clamp(keyboard()+axis,-1,1)}
function connect(id,target){
 if(source!==null||panel||ending||screen!=='run')return;
 f.connect(target);
 if(f.hook){source=id;$('wire').classList.add('held')}
}
function release(id){
 held.delete(id);if(source===id){source=null;f.steer=steer();f.release();$('wire').classList.remove('held')}
 stick.setKeys(keyboard())
}
function launch(){
 if(panel||ending||screen!=='run')return;
 f.steer=steer();f.call();if(!f.hook&&source!==null)release(source)
}
function press(el,fn){
 el.onpointerdown=e=>{
  if(panel||ending||screen!=='run'||e.button>0)return;
  e.preventDefault();el.setPointerCapture(e.pointerId);fn(e.pointerId,e)
 };
 for(const name of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(name,e=>release(e.pointerId));
 el.oncontextmenu=e=>e.preventDefault()
}
press($('wire'),id=>connect(id));press($('hawk'),launch);
press(view.canvas,(id,e)=>{
 const a=view.pick(e.clientX,e.clientY);
 const marker=$('target');
 const hitMarker=!marker.hidden&&Math.hypot(e.clientX-parseFloat(marker.style.left),e.clientY-parseFloat(marker.style.top))<40;
 if(a||hitMarker||e.pointerType==='mouse')connect(id,hitMarker?f.target:a)
});
window.addEventListener('keydown',e=>{
 if(e.repeat)return;
 const c=e.code;
 if(ending){e.preventDefault();if(c==='Enter'&&endTime>.24)skip=true;return}
 if(c==='Escape'){if(!panel)pause();else if(panel==='pause')resume();else if(panel==='help')$('secondary').click();return}
 if(panel){if(c==='Enter'&&document.activeElement.tagName!=='BUTTON')$('ok').click();return}
 if(screen==='title'){if(['Digit1','Digit2','Digit3'].includes(c))selectStage(Number(c.at(-1))-1);if(c==='Enter'&&document.activeElement.tagName!=='BUTTON')start();return}
 if(['Space','KeyE','KeyQ','KeyA','KeyD','ArrowLeft','ArrowRight'].includes(c))e.preventDefault();
 if(c==='Space'||c==='KeyE')connect(c);
 if(c==='KeyQ')launch();
 if(c==='KeyA'||c==='ArrowLeft'){held.set(c,-1);stick.setKeys(keyboard())}
 if(c==='KeyD'||c==='ArrowRight'){held.set(c,1);stick.setKeys(keyboard())}
});
window.addEventListener('keyup',e=>release(e.code));window.addEventListener('blur',pause);
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
$('help').onclick=rules;$('pause').onclick=pause;$('start').onclick=start;
const timer=$('timing'),track=timer.querySelector('i'),pin=timer.querySelector('b'),target=$('target'),label=target.querySelector('b');
function hud(){
 const pos=f.target,mark=view.project(pos),h=f.hook,ready=f.phase==='ready';
 $('speed').textContent=ready?'0':Math.round(3.6*Math.hypot(f.worldSpeedX,f.vy,f.v));
 $('alt').textContent='高度 '+Math.round(f.y)+' m';$('alt').classList.toggle('low',f.descending);
 $('sector').textContent=sectors[f.section];$('distance').textContent=Math.floor(f.s);$('score').textContent=fmt(f.score);
 $('progress').style.width=100*f.s/FINISH+'%';$('timer').textContent=sec();
 target.hidden=!mark||!!h;
 if(!target.hidden){
  const x=clamp(mark.x,35,innerWidth-35),y=clamp(mark.y,42,innerHeight-58);
  target.style.left=x+'px';target.style.top=y+'px';target.style.color=pos.kind==='hawk'?'#ffdc7f':'#71fff0';
  label.textContent=(pos.kind==='hawk'?'鷹 ':'')+Math.round(pos.s-f.s)+'m'
 }
 for(let i=0;i<2;i++)$('energy').children[i].classList.toggle('full',f.charge>=i+1);
 $('hawk').classList.toggle('ready',!!f.incoming||(!h&&!pos&&!f.projectile));
 $('hawk').querySelector('b').textContent=f.grabbing?'投球中':f.hawk?'接続待ち':'鷹';
 const b=f.obstacle,seal=f.barrier;
 $('warn').hidden=!b&&!seal;
 if(b){
  const safe=b.safe*f.x>=(stage===1?7:3.7);
  $('warn').style.background=safe||f.thrownTo>=b.s?'#075868eb':'#b72539f2';
  $('warn').textContent=(f.projectile&&f.thrownTo>=b.s?'粉砕可能':safe?'回避位置':b.safe===1?'右へ移動':'左へ移動')+'　'+Math.ceil(b.s-f.s)+' m'
 }else if(seal){
  $('warn').style.background='#854400ed';
  const diff=bullX(seal,f.elapsed)-f.x;
  $('warn').textContent=(f.grabbing||f.crossing?(Math.abs(diff)<3.75?'◎ 的の列':diff<0?'◀ 的は左':'的は右 ▶'):f.double?'二重門':'鷹門')+'　'+Math.ceil(seal-f.s)+' m'
 }
 if(clock>expiry)$('feedback').textContent='';
 timer.hidden=!h;
 $('wire').classList.toggle('good',f.sweet);
 for(const el of [timer,$('wire')])el.classList.toggle('gold',f.grabbing);
 $('wire').querySelector('b').textContent=f.grabbing?(f.sweet?'投げろ！':'ためる'):h?(f.sweet?'離す！':'キープ'):f.hawk?'鷹につなぐ':'ワイヤー';
 if(h){
  const size=h.s-f.attachedAt-WINDOW.limit;
  const from=f.grabbing?CATCH.start/CATCH.max:(size+WINDOW.limit-WINDOW.start)/size;
  const to=f.grabbing?CATCH.end/CATCH.max:(size+WINDOW.limit-WINDOW.end)/size;
  track.style.left=clamp(from*100,0,100)+'%';track.style.width=clamp((to-from)*100,0,100)+'%';
  pin.style.left=clamp((f.grabbing?f.carry/CATCH.max:(f.s-f.attachedAt)/size)*100,0,100)+'%';
  timer.classList.toggle('good',f.sweet);
  timer.querySelector('small').textContent=f.grabbing?(f.sweet?'今、離して投球！':f.carry>CATCH.end?'遅い！ すぐ離す':'金の範囲で離す'):(f.sweet?'今、離す！':'水色の範囲で離す')
 }
 const useWire=touch?'ワイヤー':'Space',callBird=touch?'金のボタンで鷹を呼ぶ':'Q で鷹を呼ぶ';
 let cue='';
 if(f.incoming&&!f.hawk){cue=callBird;timer.hidden=true}
 else if(!h){
  if(f.hawk)cue=touch?'「鷹につなぐ」を長押し':'Space 長押しで鷹につなぐ';
  else if(ready)cue=useWire+' を長押しして出発';
  else if(f.projectile&&seal)cue='飛行中　左右で的を狙え！';
  else if(!pos&&f.s>FINISH-35)cue='ゴールまで滑空！';
  else if(!pos&&f.projectile)cue='飛行中　赤い壁も粉砕！';
  else if(!pos&&anchors.some(a=>a.s>f.s+55&&a.s<f.s+71)&&f.y>43)cue='次の支点まで滑空';
  else if(!pos)cue=f.charge>=1?callBird:'次の支点まで滑空';
  else cue=useWire+' を長押しして接続'
 }
 $('cue').classList.toggle('gold',!!seal||!!f.hawk);
 $('cue').textContent=cue
}
function frame(now){
 const dt=clamp((now-previous)/1000,0,.1);previous=now;
 if(!panel){
  clock+=dt;
  if(screen==='run'&&f.phase==='playing'){
   const b=f.obstacle;
   // Slow down for the first release, looming hazards and companion commands.
   const speed=f.grabbing?.66:f.incoming?.5:b&&b.s-f.s<48&&f.clearance(b)<2.7&&!f.projectile?.67:f.s<75?.72:1;
   acc+=dt*speed;
   while(acc>=STEP&&f.phase==='playing'){f.step(STEP,steer());acc-=STEP}
   if(source!==null&&!f.hook)release(source)
  }
  if(ending){
   endTime+=dt;
   const u=clamp(endTime/(reduced?.82:duration[ending]),0,1);
   $('skip').disabled=endTime<.24;
   view.draw(dt,screen,u);
   if(u>=1||skip)result()
  }else{
   view.draw(dt,screen);
   if(screen==='run')hud()
  }
  measure(now);
 }
 requestAnimationFrame(frame)
}
selectStage(stage);$('start').textContent='出撃する';$('start').disabled=false;requestAnimationFrame(frame);
