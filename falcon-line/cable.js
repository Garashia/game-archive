import * as T from './vendor/three.module.js';

// One continuous tube. Its slack hangs under gravity and carries a transverse
// wave as the hook shoots out and when the winch reels the loose end back.
export function makeCable(scene){
 const N=22,S=5;
 const geom=new T.BufferGeometry(),positions=new T.BufferAttribute(new Float32Array((N+1)*S*3),3);
 const indices=[];
 for(let i=0;i<N;i++)for(let j=0;j<S;j++){
  const a=i*S+j,b=i*S+(j+1)%S;indices.push(a,b,b+S,a,b+S,a+S)
 }
 geom.setIndex(indices);geom.setAttribute('position',positions.setUsage(T.DynamicDrawUsage));
 const tube=new T.Mesh(geom,new T.MeshBasicMaterial({color:0x76fffa,side:T.DoubleSide,fog:false}));
 const head=new T.Mesh(new T.OctahedronGeometry(.13),new T.MeshBasicMaterial({color:0xfff9ca}));
 tube.frustumCulled=false;scene.add(tube,head);
 const tip=new T.Vector3(),last=new T.Vector3(),dest=new T.Vector3(),axis=new T.Vector3(),cross=new T.Vector3(),up=new T.Vector3();
 let age=0,on=false,retract=0;
 function reset(){on=false;age=retract=0;head.visible=tube.visible=false}
 function launch(){on=true;age=0;retract=0}
 function detach(){if(on&&age>0){last.copy(tip);retract=.24}on=false}
 function draw(dt,start,end,tension=0,gold=false,sweet=false){
  if(!end&&on)detach();
  if(!end&&retract<=0){reset();return}
  if(end&&!on)launch();
  age+=dt;retract=Math.max(0,retract-dt);
  const t=end?1-Math.pow(1-Math.min(1,age/.155),2.5):Math.pow(retract/.24,1.5);
  dest.copy(end||last);
  tip.lerpVectors(start,dest,t);tip.y+=Math.sin(t*Math.PI)*(end?.8:1.55);
  const length=tip.distanceTo(start);
  tube.visible=head.visible=length>.06;if(!tube.visible)return;
  axis.subVectors(tip,start).normalize();
  if(Math.abs(axis.y)<.98)up.set(0,1,0);else up.set(0,0,1);
  cross.crossVectors(axis,up).normalize();up.crossVectors(cross,axis);
  const loose=(1-Math.min(1,tension*2.65)),wave=.13*Math.exp(-age*4)+.07*loose+(end?0:.28);
  const sag=Math.min(2.6,length*.043)*(.13+loose*.87)+Math.sin(t*Math.PI)*.54;
  for(let i=0;i<=N;i++){
   const r=i/N,arc=4*r*(1-r);
   const sideways=arc*wave*Math.sin(12*r-18*age);
   const x=start.x+(tip.x-start.x)*r+cross.x*sideways;
   const y=start.y+(tip.y-start.y)*r-sag*arc;
   const z=start.z+(tip.z-start.z)*r+cross.z*sideways;
   for(let j=0;j<S;j++){
    const a=j*2*Math.PI/S,w=.035+.018*r;
    const c=w*Math.cos(a),s=w*Math.sin(a);
    positions.setXYZ(i*S+j,x+cross.x*c+up.x*s,y+cross.y*c+up.y*s,z+cross.z*c+up.z*s)
   }
  }
  positions.needsUpdate=true;
  tube.material.color.setHex(sweet?0xffffff:gold?0xffc451:0x59fff3);
  head.position.copy(tip);head.rotation.x=age*10;
 }
 reset();return {draw,launch,detach,reset,tube}
}
