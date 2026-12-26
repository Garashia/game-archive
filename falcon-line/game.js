import {Flight,STEP,FINISH,clamp,sectors,walls} from './motion.js';
import {createView} from './view.js';

const $=id=>document.getElementById(id);
const touch=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0;
const f=new Flight(event),view=createView($('world'),f);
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
 diag.textContent='WebGL 2  ·  '+innerWidth+'×'+innerHeight+'  ·  '+(fps||'…')+' FPS'+
 '\n'+checks+'　同時 '+peak+' 点'+(linked?'　鷹接続✓':'')
}
let screen='title',panel='',source=null,clock=0,expiry=0,ac=null,sound=false,acc=0,previous=performance.now();
let best=0,fastest=0;
try{best=Number(localStorage.getItem('falcon.high')||0);fastest=Number(localStorage.getItem('falcon.fast')||0)}catch{}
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
function tell(text,duration=.82){$('feedback').textContent=text;expiry=clock+duration}
function event(type){
 switch(type){
  case 'called':tone(1200,2200,.35);tone(1600,1050,.21,'sine',.19);tell('鷹、発進！',.6);break;
  case 'wire':case 'hawk':tone(145,600,.14,'triangle');break;
  case 'perfect':tone(480,920);tone(910,1340,.23,'sine',.11);tell('PERFECT  ×'+Math.min(6,f.combo));break;
  case 'feather':tone(910,1590,.17);if(clock>expiry)tell('羽根  +'+(250*(1+Math.min(3,f.combo))),.55);break;
  case 'checkpoint':tell(sectors[f.section]+'  /  中継点',1.5);tone(300,1100,.43);break;
  case 'late':tell('遅い！　次の支点へ',.75);tone(210,90);break;
  case 'early':tell('滑空',.38);break;
  case 'miss':tell('鷹を呼ぼう',.74);break;
  case 'near':tell('すれすれ！  +400',.6);break;
  case 'empty':tell('羽根で鷹を回復',.7);break;
  case 'unlock':tell('鷹門 解放  +500',1.05);tone(420,1200,.42);break;
  case 'recalled':tell('鷹が帰還',.58);break;
  case 'finish':finish();break;
  case 'wall':case 'fall':case 'locked':crash(type);break;
 }
}
function setScreen(value){
 screen=value;$('game').dataset.screen=value;$('home').hidden=value!=='title';$('hud').hidden=value==='title';$('panel').hidden=true;panel='';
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
 '<p><strong>つなぐ</strong>　青い支点に向けて「ワイヤー」を長押し。下の目盛りが水色に入ったら離すと加速。次の支点でもう一度つなごう。</p>'+
 '<p><strong>よける</strong>　赤い壁が見えたら左右のボタンで白い印の方向へ。金の羽根を取ると鷹を呼べる回数が回復。</p>'+
 '<p><strong>鷹を飛ばす</strong>　金色の門が近づいたら「鷹」をタップ。続けて「ワイヤー」を長押しし、鷹につなぐと門が開く。落下しそうな時にも使える。</p>'+
 '<p>支点や鷹を直接長押ししても接続できます。'+(touch?'':'<br>PC は A・D で移動、Q で鷹、Space で接続。')+'</p>',
 screen==='title'?'出撃する':'戻る',screen==='title'?start:resume,'閉じる',screen==='title'?home:resume)
}
function resume(){$('panel').hidden=true;panel='';previous=performance.now();acc=0}
function pause(){
 if(screen!=='run'||panel)return;
 if(f.hook)f.release();
 show('pause','PAUSE','一時停止','<p>'+sectors[f.section]+'　'+Math.floor(f.s)+' m　'+sec()+'</p><p>水色で離すと加速。赤い壁は左右に避け、金の門は鷹と一緒に開こう。</p>','再開',resume,'最初から',start)
}
function crash(type){
 const copy={wall:['赤い壁に衝突','壁が見えたら、白い印の方向へ移動しよう。'],fall:['高度を失った','接続を離し、次の支点に掛け直そう。届かないときは鷹を呼べる。'],locked:['鷹門を通れなかった','金色の門に近づいたら「鷹」を押し、「ワイヤー」を長押しして鷹につなごう。']}[type];
 tone(240,42,.39,'triangle');
 show('crash','RETRY   /   '+Math.floor(f.s)+' m',copy[0],'<p>'+copy[1]+'</p><p>再挑戦は「'+sectors[f.section]+'」の始点から。タイムに3秒加算。</p>','再挑戦',()=>{f.recover();setScreen('run');view.draw(0,screen);hud()},'最初から',start)
}
function finish(){
 const isBest=f.score>best;best=Math.max(best,f.score);fastest=fastest?Math.min(fastest,f.elapsed):f.elapsed;
 try{localStorage.setItem('falcon.high',best);localStorage.setItem('falcon.fast',fastest)}catch{}
 tone(320,680,.35);tone(640,1330,.38,'triangle',.16);
 show('finish','FINISH   /   1,000 m','摩天楼を突破！','<div class="big">'+fmt(f.score)+' pt'+(isBest?'　BEST':'')+'</div><dl><dt>タイム</dt><dd>'+sec()+'</dd><dt>成功した離脱</dt><dd>'+f.perfect+' 回</dd><dt>最高連続数</dt><dd>'+f.maxCombo+' 回</dd><dt>金の羽根</dt><dd>'+f.collected+' 枚</dd><dt>再挑戦</dt><dd>'+f.falls+' 回</dd></dl>','もう一度',start)
}
function clear(){
 contacts.clear();
 held.clear();source=null;for(const id of ['left','right','wire'])$(id).classList.remove('held')
}
function steer(){return Number([...held.values()].includes(1))-Number([...held.values()].includes(-1))}
function connect(id,target){
 if(source!==null||panel||screen!=='run')return;
 f.connect(target);
 if(f.hook){source=id;$('wire').classList.add('held')}
}
function release(id){
 held.delete(id);if(source===id){source=null;f.release();$('wire').classList.remove('held')}
 $('left').classList.toggle('held',[...held.values()].includes(-1));$('right').classList.toggle('held',[...held.values()].includes(1))
}
function launch(){
 if(panel||screen!=='run')return;
 f.steer=steer();f.call();if(!f.hook&&source!==null)release(source)
}
function press(el,fn){
 el.onpointerdown=e=>{
  if(panel||screen!=='run'||e.button>0)return;
  e.preventDefault();el.setPointerCapture(e.pointerId);fn(e.pointerId,e)
 };
 for(const name of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(name,e=>release(e.pointerId));
 el.oncontextmenu=e=>e.preventDefault()
}
for(const [key,sign] of [['left',-1],['right',1]])press($(key),id=>{held.set(id,sign);$(key).classList.add('held')});
press($('wire'),id=>connect(id));press($('hawk'),launch);
press(view.canvas,(id,e)=>{const a=view.pick(e.clientX,e.clientY);if(a||e.pointerType==='mouse')connect(id,a)});
window.addEventListener('keydown',e=>{
 if(e.repeat)return;
 const c=e.code;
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
  const size=h.s-f.attachedAt+9;
  track.style.left=clamp((size-17.5)/size*100,0,100)+'%';
  track.style.width=(clamp((size-4.5)/size*100,0,100)-parseFloat(track.style.left))+'%';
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
  view.draw(dt,screen);measure(now);
  if(screen==='run')hud()
 }
 requestAnimationFrame(frame)
}
home();view.draw(0,screen);$('start').textContent='出撃する';$('start').disabled=false;requestAnimationFrame(frame);
