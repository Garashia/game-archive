import {Flight,STEP,FINISH,CHECKS,clamp,sectors,walls,WINDOW} from './motion.js?v=3';
import {duration} from './ending.js?v=3';
import {createView} from './view.js?v=4';

const $=id=>document.getElementById(id);
const touch=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0;
const surface=document.createElement('canvas');
const context=surface.getContext('webgl2',{antialias:devicePixelRatio<=1.3,powerPreference:'high-performance',alpha:false});
const fallback=context?null:(await import('./paper.js?v=4')).makePaper(surface);
const f=new Flight(event),view=createView($('world'),f,surface,context,fallback);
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
  if(['left','right','hawk','wire'].includes(id))tested.add(id);
 },true);
 for(const type of ['pointerup','pointercancel'])window.addEventListener(type,e=>contacts.delete(e.pointerId),true);
}
function measure(now){
 if(!diag)return;
 frames++;
 if(now-lastMeasurement>=1000){fps=Math.round(frames*1000/(now-lastMeasurement));lastMeasurement=now;frames=0}
 if(f.hook?.kind==='hawk')linked=true;
 let checks=['left','right','hawk','wire'].map((id,i)=>['左','右','鷹','線'][i]+(tested.has(id)?'✓':'–')).join(' ');
 diag.textContent=(fallback?'Canvas 2D':'WebGL 2')+'  ·  '+innerWidth+'×'+innerHeight+'  ·  '+(fps||'…')+' FPS'+
 '\n'+checks+'　同時 '+peak+' 点'+(linked?'　鷹接続✓':'')
}
let screen='title',panel='',source=null,clock=0,expiry=0,ac=null,sound=false,acc=0,previous=performance.now();
let ending='',endTime=0,skip=false;
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
let best=0,fastest=0;
try{best=Number(localStorage.getItem('falcon.swing.high')||0);fastest=Number(localStorage.getItem('falcon.swing.fast')||0)}catch{}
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
  case 'called':tone(1200,2200,.35);tone(1600,1050,.21,'sine',.19);tell('鷹、発進！',.6);pulse('hawk');break;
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
  case 'busy':tell(f.hook===f.hawk?'鷹に接続中':'ワイヤーで鷹につなごう',.66);pulse('hawk');tone(1150,900,.17);break;
  case 'unlock':tell('鷹門 解放  +500',1.05);tone(420,1200,.42);rush(420,2300,.57);break;
  case 'recalled':tell('鷹が帰還',.58);tone(1300,680,.25);pulse('hawk');break;
  case 'gap':tone(680,1130,.17);pulse('hawk',1.2);break;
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
 '<p><strong>つなぐ</strong>　「ワイヤー」を長押し。体が沈んでから振り上がる。目盛りが水色のときに離すと加速。次の支点へ掛け直そう。</p>'+
 '<p><strong>よける</strong>　赤い壁が見えたら左右のボタンで白い印の方向へ。金の羽根を取ると鷹を呼べる回数が回復。</p>'+
 '<p><strong>鷹を飛ばす</strong>　金色の門が近づいたら「鷹」をタップ。続けて「ワイヤー」を長押しし、鷹につなぐと門が開く。落下しそうな時にも使える。</p>'+
 '<p>支点や鷹を直接長押ししても接続できます。'+(touch?'':'<br>PC は A・D で移動、Q で鷹、Space で接続。')+'</p>',
 screen==='title'?'出撃する':'戻る',screen==='title'?start:resume,'閉じる',screen==='title'?home:resume)
}
function resume(){$('panel').hidden=true;panel='';previous=performance.now();acc=0}
function pause(){
 if(screen!=='run'||panel||ending)return;
 const tip=f.hook?(touch?'再開後は「ワイヤー」を押し直し、水色で離そう。':'再開後は Space を押し直し、水色で離そう。'):'水色で離すと加速。赤い壁は左右に避け、金の門は鷹と一緒に開こう。';
 show('pause','PAUSE','一時停止','<p>'+sectors[f.section]+'　'+Math.floor(f.s)+' m　'+sec()+'</p><p>'+tip+'</p>','再開',resume,'最初から',start)
}
function crash(type){
 const side=f.end.side===1?'右':'左';
 const copy={
  wall:['赤い壁に衝突',side+'に抜けよう。慣性があるので、壁の手前から曲がるのがコツ。'],
  fall:['高度を失った','次の支点が遠いときは、早めに鷹を飛ばしてワイヤーを掛けよう。'],
  locked:['鷹門に阻まれた','金色の門の手前で鷹を飛ばし、ワイヤーをつないで開門しよう。']
 }[type];
 show('crash','GAME OVER   /   '+Math.floor(f.s)+' m',copy[0],
  '<p>'+copy[1]+'</p><p class="retryNote">'+sectors[f.section]+' ・ '+CHECKS[f.section]+' m から再開　＋3秒</p>',
  '再挑戦',()=>{setScreen('run');f.recover();view.draw(0,screen);hud()},'最初から',start)
}
function finish(){
 const isBest=f.score>best;best=Math.max(best,f.score);fastest=fastest?Math.min(fastest,f.elapsed):f.elapsed;
 try{localStorage.setItem('falcon.swing.high',best);localStorage.setItem('falcon.swing.fast',fastest)}catch{}
 tone(690,1080,.24);
 show('finish','FINISH   /   1,000 m','摩天楼を突破！','<div class="big">'+fmt(f.score)+' pt'+(isBest?'　BEST':'')+'</div><dl><dt>タイム</dt><dd>'+sec()+'</dd><dt>成功した離脱</dt><dd>'+f.perfect+' 回</dd><dt>最高連続数</dt><dd>'+f.maxCombo+' 回</dd><dt>金の羽根</dt><dd>'+f.collected+' 枚</dd><dt>再挑戦</dt><dd>'+f.falls+' 回</dd></dl>','もう一度',start)
}
function clear(){
 contacts.clear();
 held.clear();source=null;for(const id of ['left','right','wire'])$(id).classList.remove('held')
}
function steer(){return Number([...held.values()].includes(1))-Number([...held.values()].includes(-1))}
function connect(id,target){
 if(source!==null||panel||ending||screen!=='run')return;
 f.connect(target);
 if(f.hook){source=id;$('wire').classList.add('held')}
}
function release(id){
 held.delete(id);if(source===id){source=null;f.release();$('wire').classList.remove('held')}
 $('left').classList.toggle('held',[...held.values()].includes(-1));$('right').classList.toggle('held',[...held.values()].includes(1))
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
for(const [key,sign] of [['left',-1],['right',1]])press($(key),id=>{held.set(id,sign);$(key).classList.add('held')});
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
 if(screen==='title'){if(c==='Enter'&&document.activeElement.tagName!=='BUTTON')start();return}
 if(['Space','KeyE','KeyQ','KeyA','KeyD','ArrowLeft','ArrowRight'].includes(c))e.preventDefault();
 if(c==='Space'||c==='KeyE')connect(c);
 if(c==='KeyQ')launch();
 if(c==='KeyA'||c==='ArrowLeft'){held.set(c,-1);$('left').classList.add('held')}
 if(c==='KeyD'||c==='ArrowRight'){held.set(c,1);$('right').classList.add('held')}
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
 $('progress').style.width=f.s/10+'%';$('timer').textContent=sec();
 target.hidden=!mark||!!h;
 if(!target.hidden){
  const x=clamp(mark.x,35,innerWidth-35),y=clamp(mark.y,42,innerHeight-58);
  target.style.left=x+'px';target.style.top=y+'px';target.style.color=pos.kind==='hawk'?'#ffdc7f':'#71fff0';
  label.textContent=(pos.kind==='hawk'?'鷹 ':'')+Math.round(pos.s-f.s)+'m'
 }
 for(let i=0;i<2;i++)$('energy').children[i].classList.toggle('full',f.charge>=i+1);
 $('hawk').classList.toggle('ready',!!f.barrier||(!h&&!pos));
 $('hawk').querySelector('b').textContent=f.hawk?'飛行中':'鷹';
 const b=walls.find(w=>w.s>f.s&&w.s-f.s<74),seal=f.barrier;
 $('warn').hidden=!b&&!seal;
 if(b){const safe=f.x*b.safe>=1.4;$('warn').style.background=safe?'#075868eb':'#b72539f2';$('warn').textContent=(safe?'回避位置':b.safe===1?'右へ移動':'左へ移動')+'　'+Math.ceil(b.s-f.s)+' m'}
 else if(seal){$('warn').style.background='#854400ea';$('warn').textContent='鷹門　'+Math.ceil(seal-f.s)+' m'}
 if(clock>expiry)$('feedback').textContent='';
 timer.hidden=!h;
 $('wire').classList.toggle('good',f.sweet);
 $('wire').querySelector('b').textContent=h?(f.sweet?'離す！':'キープ'):'ワイヤー';
 if(h){
  const size=h.s-f.attachedAt-WINDOW.limit;
  track.style.left=clamp((size+WINDOW.limit-WINDOW.start)/size*100,0,100)+'%';
  track.style.width=(clamp((size+WINDOW.limit-WINDOW.end)/size*100,0,100)-parseFloat(track.style.left))+'%';
  pin.style.left=clamp((f.s-f.attachedAt)/size*100,0,100)+'%';
  timer.classList.toggle('good',f.sweet);timer.querySelector('small').textContent=f.sweet?'今、離す！':'水色の範囲で離す'
 }
 const useWire=touch?'ワイヤー':'Space',useBird=touch?'鷹':'Q';
 let cue='';
 if(seal&&f.s>seal-67&&!f.hawk){cue=useBird+' で鷹を飛ばす';timer.hidden=true}
 else if(!h){
  if(ready)cue=useWire+' を長押しして出発';
  else if(f.hawk)cue=useWire+' 長押しで鷹につなぐ';
  else if(!pos&&f.s>FINISH-19)cue='ゴールまで滑空！';
  else if(!pos)cue=f.charge>=1?useBird+' で鷹を飛ばす':'次の支点まで滑空';
  else cue=useWire+' を長押しして接続'
 }
 $('cue').textContent=cue
}
function frame(now){
 const dt=clamp((now-previous)/1000,0,.1);previous=now;
 if(!panel){
  clock+=dt;
  if(screen==='run'&&f.phase==='playing'){
   const b=walls.find(w=>w.s>f.s&&w.s-f.s<45&&f.x*w.safe<1.4);
   // Slow down for the first release, looming hazards and companion commands.
   const speed=f.barrier?.54:b?.69:f.s<75?.72:1;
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
home();view.draw(0,screen);$('start').textContent='出撃する';$('start').disabled=false;requestAnimationFrame(frame);
