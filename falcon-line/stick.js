// A single captured pointer controls lateral thrust. Other fingers remain free
// for the wire and hawk. Keyboard motion is mirrored without writing it back.
export function makeStick(el,onChange){
 el.setAttribute('role','slider');
 el.setAttribute('aria-label','左右移動');
 el.setAttribute('aria-orientation','horizontal');
 el.setAttribute('aria-valuemin','-100');
 el.setAttribute('aria-valuemax','100');
 el.tabIndex=0;
 el.innerHTML='<span class="rail" aria-hidden="true"><span class="travel"></span></span><span class="grip" aria-hidden="true"></span>';
 const grip=el.querySelector('.grip');
 let owner=null,center=0,range=1,value=0,keys=0;
 function draw(v){
  el.style.setProperty('--axis',String(v));
  el.setAttribute('aria-valuenow',String(Math.round(v*100)));
  el.classList.toggle('held',owner!==null||!!v);
 }
 function change(v){
  if(value===v)return;
  value=v;onChange(v)
 }
 function move(e){
  if(e.pointerId!==owner)return;
  const x=Math.max(-1,Math.min(1,(e.clientX-center)/range));
  // Ignore a few pixels of thumb drift, then give the full travel to steering.
  const axis=Math.sign(x)*Math.max(0,(Math.abs(x)-.08)/.92);
  draw(x);change(axis)
 }
 function release(){
  const id=owner;owner=null;
  if(id!==null&&el.hasPointerCapture(id))el.releasePointerCapture(id);
  draw(keys);change(0)
 }
 el.addEventListener('pointerdown',e=>{
  if(owner!==null||e.button!==0)return;
  e.preventDefault();
  const box=el.getBoundingClientRect();
  center=box.x+box.width/2;
  range=Math.max(1,(box.width-grip.offsetWidth)/2-5);
  el.setPointerCapture(e.pointerId);
  owner=e.pointerId;move(e)
 });
 el.addEventListener('pointermove',move);
 for(const type of ['pointerup','pointercancel','lostpointercapture']){
  el.addEventListener(type,e=>{if(e.pointerId===owner)release()})
 }
 el.addEventListener('contextmenu',e=>e.preventDefault());
 window.addEventListener('resize',()=>{if(owner!==null)release()});
 draw(0);
 return {
  reset(){keys=0;release()},
  setKeys(sign){if(sign===keys)return;keys=sign;if(owner===null)draw(sign)}
 }
}
