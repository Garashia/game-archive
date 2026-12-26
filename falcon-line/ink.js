// Small depth-buffered software renderer for the articulated, flat-colour actors.
// Geometry is shared with WebGL. Only the moving joints and their screen bounds
// are evaluated again each frame, and the rest of the canvas is never read back.
import {Matrix3,Matrix4} from './vendor/three.module.js';

const gamma=Uint8Array.from({length:4097},(_,i)=>{
  const x=i/4096;
  return Math.round(255*(x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055));
});
const srgb=x=>gamma[Math.min(4096,Math.max(0,x*4096+.5))|0];

// actors.js uses non-indexed triangles for crisp paint boundaries. Weld only
// the positions. Each triangle keeps its own normal and linear RGB colour.
function prepare(mesh){
  const attr=mesh.geometry.attributes,map=new Map(),points=[],indices=[],normals=[],paint=[];
  const p=attr.position.array,n=attr.normal.array,c=attr.color.array;
  for(let j=0;j<p.length;j+=3){
    const x=p[j],y=p[j+1],z=p[j+2],key=x+' '+y+' '+z;
    let index=map.get(key);
    if(index===undefined){index=points.length;map.set(key,index);points.push(x,y,z)}
    indices.push(index);
    if(j%9===0){
      normals.push(n[j],n[j+1],n[j+2]);
      paint.push(c[j],c[j+1],c[j+2]);
    }
  }
  return {mesh,points:new Float32Array(points),projected:new Float32Array(points.length),
    indices:new Uint32Array(indices),normals:new Float32Array(normals),paint:new Float32Array(paint),
    emissive:!!mesh.material.isMeshBasicMaterial};
}
export function makeInk(){
  const cache=new WeakMap(),vp=new Matrix4(),mvp=new Matrix4(),rotation=new Matrix3();
  const scratch=document.createElement('canvas'),ink=scratch.getContext('2d');
  let rgba,zbuf,image,stride=0,rows=0;

  return function paintActor(ctx,root,camera,w,h){
    if(!root.visible||!w||!h)return;
    let parts=cache.get(root);
    if(!parts){
      parts=[];root.traverse(o=>{if(o.isMesh)parts.push(prepare(o))});cache.set(root,parts);
    }
    vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    let left=w,right=0,top=h,bottom=0;
    for(const {mesh,points,projected} of parts){
      if(!mesh.visible)continue;
      const m=mvp.multiplyMatrices(vp,mesh.matrixWorld).elements;
      for(let i=0;i<points.length;i+=3){
        const x=points[i],y=points[i+1],z=points[i+2];
        const depth=x*m[3]+y*m[7]+z*m[11]+m[15];
        if(depth<=camera.near||depth>=camera.far){projected[i+2]=0;continue}
        const iz=1/depth;
        const px=(1+(x*m[0]+y*m[4]+z*m[8]+m[12])*iz)*w*.5;
        const py=(1-(x*m[1]+y*m[5]+z*m[9]+m[13])*iz)*h*.5;
        projected[i]=px;projected[i+1]=py;projected[i+2]=iz;
        left=Math.min(left,px);right=Math.max(right,px);
        top=Math.min(top,py);bottom=Math.max(bottom,py);
      }
    }
    if(left>=right||top>=bottom)return;
    left=Math.max(0,Math.floor(left)-1);top=Math.max(0,Math.floor(top)-1);
    const dw=Math.min(w,Math.ceil(right)+1)-left,dh=Math.min(h,Math.ceil(bottom)+1)-top;
    if(dw<=0||dh<=0)return;
    // Supersample small silhouettes. Cap close-up pixel work even on large displays.
    const scale=Math.min(2,Math.sqrt(220000/(dw*dh)));
    const width=Math.ceil(dw*scale),height=Math.ceil(dh*scale);
    if(width>stride||height>rows){
      stride=scratch.width=Math.ceil(Math.max(stride,width)/64)*64;
      rows=scratch.height=Math.ceil(Math.max(rows,height)/64)*64;
      image=ink.createImageData(stride,rows);
      rgba=image.data;zbuf=new Float32Array(rows*stride);
    }
    rgba.fill(0,0,height*stride*4);zbuf.fill(0,0,height*stride);
    for(const {mesh,indices,projected:q,normals:n,paint:c,emissive} of parts){
      if(!mesh.visible)continue;
      const m=rotation.getNormalMatrix(mesh.matrixWorld).elements;
      for(let j=0;j<indices.length;j+=3){
        const a=indices[j],b=indices[j+1],k=indices[j+2];
        const za=q[a+2],zb=q[b+2],zc=q[k+2];
        if(!za||!zb||!zc)continue;
        const ax=(q[a]-left)*scale-.5,ay=(q[a+1]-top)*scale-.5;
        const bx=(q[b]-left)*scale-.5,by=(q[b+1]-top)*scale-.5;
        const cx=(q[k]-left)*scale-.5,cy=(q[k+1]-top)*scale-.5;
        const x0=Math.max(0,Math.ceil(Math.min(ax,bx,cx))),x1=Math.min(width-1,Math.floor(Math.max(ax,bx,cx)));
        const y0=Math.max(0,Math.ceil(Math.min(ay,by,cy))),y1=Math.min(height-1,Math.floor(Math.max(ay,by,cy)));
        if(x1<x0||y1<y0)continue;
        const xB=bx-ax,yB=by-ay,xC=cx-ax,yC=cy-ay,area=xB*yC-yB*xC;
        if(Math.abs(area)<.0001)continue;
        let r=c[j],g=c[j+1],bl=c[j+2];
        if(!emissive){
          const nx=n[j],ny=n[j+1],nz=n[j+2];
          let x=m[0]*nx+m[3]*ny+m[6]*nz,y=m[1]*nx+m[4]*ny+m[7]*nz,z=m[2]*nx+m[5]*ny+m[8]*nz;
          const normalScale=(area>0?-1:1)/Math.sqrt(x*x+y*y+z*z||1);
          x*=normalScale;y*=normalScale;z*=normalScale;
          const sun=Math.max(0,.532*x+.481*y-.697*z),rim=Math.max(0,-.507*x+.444*y+.739*z);
          r*=.435+.225*y+1.01*sun+.27*rim;
          g*=.396+.139*y+.564*sun+.41*rim;
          bl*=.43+.073*y+.295*sun+.58*rim;
        }
        const red=srgb(r),green=srgb(g),blue=srgb(bl);
        // Edge weights and reciprocal depth vary linearly across a scan line.
        const du=yC/area,dv=-yB/area,dzB=zb-za,dzC=zc-za;
        for(let py=y0;py<=y1;py++){
          let u=((x0-ax)*yC-(py-ay)*xC)/area,v=((py-ay)*xB-(x0-ax)*yB)/area;
          let p=py*stride+x0;
          for(let px=x0;px<=x1;px++,p++,u+=du,v+=dv){
            if(u<-.000001||v<-.000001||u+v>1.000001)continue;
            const z=za+u*dzB+v*dzC;
            if(z<=zbuf[p])continue;
            zbuf[p]=z;
            const ptr=p*4;rgba[ptr]=red;rgba[ptr+1]=green;rgba[ptr+2]=blue;rgba[ptr+3]=255;
          }
        }
      }
    }
    ink.putImageData(image,0,0,0,0,width,height);
    ctx.drawImage(scratch,0,0,width,height,left,top,width/scale,height/scale);
  };
}
