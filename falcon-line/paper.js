// A second renderer for browsers without WebGL. Reuse the same perspective
// camera, geometry, joints, effects and simulation. Only the city uses LOD art.
import * as T from './vendor/three.module.js';
import {makeSkyline} from './skyline.js?v=5';
import {makeInk} from './ink.js';

export function makePaper(canvas,stage){
 const ctx=canvas.getContext('2d',{alpha:false}),city=makeSkyline(stage),paint=makeInk();
 const m=new T.Matrix4(),color=new T.Color(),near=.2;
 let w=1,h=1,ratio=1,focal=1,cam;
 function setPixelRatio(n){ratio=Math.min(1.35,n)}
 function setSize(width,height){
  w=width;h=height;
  canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
  ctx.setTransform(ratio,0,0,ratio,0,0)
 }
 function project(x,y,z,a=cam.matrixWorldInverse.elements){
  const d=-(a[2]*x+a[6]*y+a[10]*z+a[14]);
  if(d<near)return null;
  const s=focal/d;
  return {x:w*.5+(a[0]*x+a[4]*y+a[8]*z+a[12])*s,
          y:h*.5-(a[1]*x+a[5]*y+a[9]*z+a[13])*s,d}
 }
 function stroke(p,q,ink,width){
  if(!p||!q)return;
  ctx.strokeStyle=ink;ctx.lineWidth=width;
  ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(q.x,q.y);ctx.stroke()
 }
 function dot(p,r,c){
  ctx.fillStyle=c;ctx.beginPath();ctx.arc(p.x,p.y,r,0,Math.PI*2);ctx.fill()
 }
 function shape(obj){
  if(!obj.isMesh)return;
  const g=obj.geometry,mat=obj.material,ink=mat.color.getStyle();
  const a=m.multiplyMatrices(cam.matrixWorldInverse,obj.matrixWorld).elements;
  const d=-a[14];
  if(d<-.9&&g.type!=='BoxGeometry')return;
  ctx.globalAlpha=mat.opacity*T.MathUtils.clamp((220-d)/110,.1,1);
  if(g.type==='TorusGeometry'){
   const c=project(0,0,0,a);
   if(!c)return;
   ctx.strokeStyle=ink;ctx.lineWidth=Math.max(1.1,focal*.11*Math.hypot(a[0],a[1],a[2])/c.d);
   ctx.beginPath();
   for(let i=0;i<=28;i++){
    const t=i*Math.PI/14,p=project(Math.cos(t),Math.sin(t),0,a);
    if(p)ctx.lineTo(p.x,p.y)
   }
   ctx.stroke();return
  }
  if(g.type==='OctahedronGeometry'){
   const c=project(0,0,0,a);if(!c)return;
   const t=project(0,1,0,a),b=project(0,-1,0,a);
   const dx=focal*Math.hypot(a[0],a[1],a[2])/c.d;
   if(!t||!b)return;
   ctx.fillStyle=ink;ctx.beginPath();ctx.moveTo(t.x,t.y);ctx.lineTo(c.x+dx,c.y);
   ctx.lineTo(b.x,b.y);ctx.lineTo(c.x-dx,c.y);ctx.fill();
   ctx.fillStyle='#fff4c5';ctx.beginPath();ctx.moveTo(t.x,t.y);ctx.lineTo(c.x+dx,c.y);ctx.lineTo(c.x,c.y);ctx.fill();return
  }
  if(g.type!=='BoxGeometry')return;
  // Unit box, projected face by face. Clip large rooftops against the eye.
  const verts=[];
  for(let i=0;i<8;i++){
   const x=(i&1)-.5,y=((i>>1)&1)-.5,z=(i>>2)-.5;
   verts.push({x:a[0]*x+a[4]*y+a[8]*z+a[12],y:a[1]*x+a[5]*y+a[9]*z+a[13],
    d:-(a[2]*x+a[6]*y+a[10]*z+a[14])})
  }
  for(let j=0;j<faces.length;j++){
   const ids=faces[j],pts=[];
   let last=verts[ids[3]];
   for(const id of ids){
    const p=verts[id];
    if((p.d>=near)!==(last.d>=near)){
     const t=(near-last.d)/(p.d-last.d);
     pts.push({x:last.x+(p.x-last.x)*t,y:last.y+(p.y-last.y)*t,d:near})
    }
    if(p.d>=near)pts.push(p);
    last=p
   }
   if(pts.length<3)continue;
   let area=0,prev=pts.at(-1);
   for(const p of pts){area+=(prev.x*p.y-p.x*prev.y)/(p.d*prev.d);prev=p}
   if(area<=0)continue;
   ctx.beginPath();
   for(const p of pts)ctx.lineTo(w*.5+focal*p.x/p.d,h*.5-focal*p.y/p.d);
   ctx.closePath();
   ctx.fillStyle=mat.isMeshStandardMaterial?color.copy(mat.color).multiplyScalar(shading[j]).getStyle():ink;
   ctx.fill()
  }
 }
 const faces=[[4,5,7,6],[1,0,2,3],[0,4,6,2],[5,1,3,7],[6,7,3,2],[0,1,5,4]];
 const shading=[1,.75,.68,1.1,1.6,.55];
 function wire(tube){
  if(!tube.visible)return;
  const points=[],p=tube.geometry.attributes.position;
  for(let i=0;i<p.count;i+=5)points.push(project(p.getX(i),p.getY(i),p.getZ(i)));
  const ink=tube.material.color.getStyle(),tip=points.at(-1);
  ctx.lineJoin='round';ctx.lineCap='round';
  ctx.beginPath();
  for(const q of points)if(q)ctx.lineTo(q.x,q.y);
  ctx.lineWidth=3.8;ctx.strokeStyle='#0c173178';ctx.stroke();
  ctx.lineWidth=2;ctx.strokeStyle=ink;ctx.stroke();
  if(tip)dot(tip,3.3,'#fff5d5')
 }
 function particles(obj){
  if(!obj.visible)return;
  const g=obj.geometry,{position:p,color:c}=g.attributes;
  for(let i=0;i<g.drawRange.count;i+=6){
   const at=j=>project(p.getX(i+j),p.getY(i+j),p.getZ(i+j));
   const a=at(0),b=at(1),d=at(2),e=at(5);if(!a||!b||!d||!e)continue;
   ctx.globalAlpha=Math.min(1,c.getW(i)*1.2);
   ctx.fillStyle=color.setRGB(c.getX(i),c.getY(i),c.getZ(i)).getStyle();
   ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);
   if(p.getX(i)===p.getX(i+3)){ctx.lineTo(d.x,d.y);ctx.lineTo(e.x,e.y)}
   else {const f=at(4);if(f)ctx.lineTo(f.x,f.y);ctx.lineTo(d.x,d.y)}
   ctx.fill()
  }
  ctx.globalAlpha=1
 }
 function render(scene,camera,t,data){
  cam=camera;focal=cam.projectionMatrix.elements[5]*h*.5;
  scene.updateMatrixWorld(true);
  const {runner,hawk,objects,cable,wind,fx}=data;
  ctx.save();city(ctx,cam,w,h,project,t);ctx.restore();
  for(const item of objects.filter(o=>o.g.visible).sort((a,b)=>b.s-a.s))item.g.traverseVisible(shape);
  ctx.globalAlpha=1;
  if(wind.visible){
   const a=m.multiplyMatrices(cam.matrixWorldInverse,wind.matrixWorld).elements,p=wind.geometry.attributes.position;
   ctx.globalAlpha=wind.material.opacity;
   for(let i=0;i<p.count;i+=2)
    stroke(project(p.getX(i),p.getY(i),p.getZ(i),a),project(p.getX(i+1),p.getY(i+1),p.getZ(i+1),a),'#fff8cb',1.6);
   ctx.globalAlpha=1
  }
  wire(cable.tube);
  const actors=[hawk.root,runner.root].filter(o=>o.visible);
  actors.sort((a,b)=>b.position.distanceToSquared(cam.position)-a.position.distanceToSquared(cam.position));
  for(const root of actors)paint(ctx,root,cam,w,h);
  particles(fx.batch)
 }
 return {domElement:canvas,setPixelRatio,setSize,render}
}
