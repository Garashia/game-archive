// The compatibility renderer uses the same road centre and Three camera as WebGL.
// Distant clouds, ridges and window patterns are painted once, not every frame.
import {lane} from './bend.js';

// Draw into both the software panorama and the WebGL sky texture once.
export function drawWeather(g,w,horizon,depth,rand,stage){
 if(!stage)return;
 g.save();
 if(stage===1){
  for(let i=0;i<860;i++){
   const x=rand()*w,y=horizon-depth*(.11+rand()*.91),r=.5+rand()**4*1.36;
   g.globalAlpha=.45+rand()*.55;
   g.fillStyle=['#bdeeff','#f6ecff','#87b1ff','#fae4e5'][i%4];
   g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();
   if(r>1.76){
    g.globalAlpha*=.6;
    g.fillRect(x-.47,y-5.5,.94,11);g.fillRect(x-4,y-.46,8,.92)
   }
  }
 }else{
  // High billowing clouds. Paint the warm top after the blue, shaded rim.
  for(let i=0;i<22;i++){
   const base=horizon-depth*(.014+rand()**2*.62),cx=rand()*w;
   const size=w*(.027+rand()*.073),rise=size*(.20+rand()*.30);
   const wash=g.createLinearGradient(0,base-rise*1.85,0,base+rise*.28);
   wash.addColorStop(0,'#fcfffb');wash.addColorStop(.44,'#ffedc5');
   wash.addColorStop(.8,'#e2e3df');wash.addColorStop(1,'#88b8ca00');
   g.fillStyle=wash;g.globalAlpha=.65+rand()*.32;
   g.beginPath();
   for(let k=0;k<24;k++){
    const dx=(rand()*2-1)*size;
    const y=base-rise*(1-dx*dx/(size*size))*(.45+.4*rand());
    const rx=size*(.15+.29*rand());
    g.moveTo(cx+dx+rx,y);
    g.ellipse(cx+dx,y,rx,(base-y)*1.08,0,0,2*Math.PI);
   }
   g.fill()
  }
 }
 g.restore()
}

export function makeSkyline(stage=0){
 const night=stage===1,dawn=stage===2;
 let seed=3103+stage*521;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 function image(w,h,paint){
  const c=document.createElement('canvas'); c.width=w;c.height=h;
  paint(c.getContext('2d'),w,h);return c
 }
 const sky=image(1536,1024,(g,w,h)=>{
  const gradient=g.createLinearGradient(0,0,0,h);
  const skyColors=night?['#04061b','#080d34','#1c2568','#523d94','#b664a6','#563372','#1a1747','#090d25']
    :dawn?['#205099','#268cc8','#4dcace','#ffde93','#fff1b8','#8abcc8','#435a87','#243956']
    :['#182857','#7f5b99','#fd8898','#ffbc98','#ffdcac','#875f89','#2b2949','#141b35'];
  [0,.29,.48,.59,.635,.76,.93,1].forEach((s,i)=>gradient.addColorStop(s,skyColors[i]));
  g.fillStyle=gradient;g.fillRect(0,0,w,h);
  drawWeather(g,w,665,370,rand,stage);
  for(let i=0;i<50;i++){
   const x=rand()*w,y=190+rand()*407,len=42+186*rand(),sz=1+rand()*7;
   g.fillStyle=night?'#9298ff0b':dawn?'#ffffec25':y>488?'#ffecbf21':'#ffadaf18';
   for(let j=0;j<18;j++){
    const offset=rand()-.5;
    g.beginPath();g.ellipse(x+len*offset,y+sz*(rand()-.5)-offset*3,len*(.04+rand()*.26),sz*(.25+rand()*.36),-.024,0,Math.PI*2);g.fill()
   }
  }
  for(let j=0;j<3;j++){
   g.fillStyle=(night?['#673c83','#493e85','#2d2b62']:dawn?['#edc793','#a5c1ca','#82a6c2']:['#ec9b91','#bf849b','#997695'])[j];
   g.beginPath();g.moveTo(0,715);let y=0;
   for(let x=0;x<=w;x+=3){
    y=.85*y+(rand()-.5)*5;
    g.lineTo(x,632+j*12+Math.sin(x*.023+j)*8+Math.sin(.053*x)*4+y)
   }
   g.lineTo(w,715);g.fill()
  }
  const base=night?'#2b255d':dawn?'#7097ac':'#866c91';
  g.fillStyle=base;
  for(let x=0;x<w;){
   const dx=4+rand()*14,y=642+rand()*23;
   g.fillRect(x,y,dx,737-y);if(rand()<.36)g.fillRect(x+dx/2,y-11,1,12);x+=dx+rand()*4;
  }
  const ground=g.createLinearGradient(0,671,0,950);
  ground.addColorStop(0,base+'00');ground.addColorStop(.21,night?base:dawn?base:'#705678');
  ground.addColorStop(.55,night?'#191841':dawn?'#435a87':'#353353');ground.addColorStop(1,skyColors[7]);
  g.fillStyle=ground;g.fillRect(0,671,w,h-671);
 });
 const lights=night?['#22eeff','#ff35c0','#fff98d','#9d76ff']:['#6bfaf1','#ff8270','#ffda86','#c4aaff'];
 const litWindows=night?['#6cfffd','#ae94ff','#f264f7','#ffe3af']:dawn?['#f4a763','#ffeec8','#89e7e7','#ffde8c']:['#ff9369','#efb38b','#8eb6d4','#fff2b2'];
 const boards=['青空','電波','星港','月光','飛行','風切','天空','雲海'].map((word,i)=>image(96,372,g=>{
  g.fillStyle='#162444';g.fillRect(0,0,96,372);
  g.strokeStyle=g.fillStyle=lights[i%4];g.lineWidth=3;g.strokeRect(4,4,88,364);
  g.font='900 65px sans-serif';g.textAlign='center';
  g.fillText(word[0],48,105);g.fillText(word[1],48,183);
  g.fillRect(17,211,62,4);g.fillRect(17,20,62,4);
  for(let y=249;y<350;y+=21){g.beginPath();g.moveTo(20,y);g.lineTo(48,y-16);g.lineTo(76,y);g.stroke()}
 }));
 const walls=[];
 for(let type=0;type<16;type++){
  walls.push(image(192,640,(g,w,h)=>{
   const fade=g.createLinearGradient(0,0,0,h);
   const warm=type%2;
   fade.addColorStop(0,night?(warm?'#5d236f':'#112658'):dawn?(warm?'#e49e60':'#599dbb'):warm?'#a15962':'#424266');
   fade.addColorStop(.41,night?(warm?'#28164f':'#0a1042'):dawn?(warm?'#945f52':'#2a547b'):warm?'#513458':'#242c4d');
   fade.addColorStop(1,night?'#050b25':dawn?'#16385a':'#10152e');g.fillStyle=fade;g.fillRect(0,0,w,h);
   const cell=type%4<2?16:24;
   for(let y=28;y<h;y+=20){
    const lit=night?(rand()>.7?.65:.28):rand()>.8?.56:.16;
    for(let x=0;x<w;x+=cell){
     g.fillStyle=rand()<lit?litWindows[rand()*4|0]:rand()<.7?'#09162e85':'#414e7577';
     g.globalAlpha=(1-y/h*.53)*.83;
     g.fillRect(x+2,y,cell-4,12);
    }
    g.fillStyle='#141c3677';g.fillRect(0,y+13,w,4);
   }
   g.globalAlpha=1;
   for(let x=0;x<w;x+=64){g.fillStyle='#10132b77';g.fillRect(x,0,6,h)}
   g.fillStyle='#181c39';g.fillRect(0,0,w,9);
   if(type%3){g.fillStyle=lights[(type>>1)%4];g.fillRect(0,12,w,3)}
   if(type%5===0){g.fillStyle='#93edff';g.fillRect(7,37,2,386)}
  }));
 }
 const towers=[];
 for(const sign of [-1,1])for(let row=0;row<3;row++){
  const step=28+row*6;
  for(let s=-360;s<(stage?1560:1400);s+=step){
   const x=lane(s)+sign*(24+row*31+rand()*5),width=15+rand()*10+row*3;
   const height=(dawn?21:night?36:32)+row*10+rand()*35+(rand()<.24?18+rand()*14:0);
   const d=step*(.3+rand()*.15);
   towers.push({s,x,x2:x+sign*width,z:-s+d,z2:-s-d,h:height,style:rand()*8|0,
    board:!row&&rand()<.63?boards[rand()*8|0]:null,antenna:rand()>.4?5+rand()*14:0})
  }
 }
 return function draw(ctx,camera,w,h,project,t){
  const {x,y,z}=camera.position, mat=camera.matrixWorldInverse.elements;
  const f=h*camera.projectionMatrix.elements[5]/2;
  const tilt=Math.atan2(mat[4],mat[5]),yd=Math.hypot(mat[4],mat[5]);
  const horizon=h/2-f*mat[6]/Math.max(.01,yd);
  const sun=project(x+(night?205:220),y+(night?229:dawn?154:115),z-1000);
  ctx.save();
  ctx.fillStyle=night?'#090d25':dawn?'#243956':'#141b35';ctx.fillRect(0,0,w,h);
  const span=Math.max(w*1.55,h*2.65),scale=span/1536,skyTop=horizon-665*scale;
  ctx.save();ctx.translate(w/2,horizon);ctx.rotate(tilt);
  // Keep the distant skyline moving more slowly than the nearer rooftops.
  ctx.drawImage(sky,-span*(.5+.125*mat[2]),skyTop-horizon,span,1024*scale);ctx.restore();
  if(sun&&sun.x>-h&&sun.x<w+h){
   const r=f*(night?.065:.087);
   const glow=ctx.createRadialGradient(sun.x,sun.y,r*.94,sun.x,sun.y,r*4.9);
   glow.addColorStop(0,night?'#81cfff96':'#ffe4aaad');glow.addColorStop(.35,night?'#4073f64b':'#ffa86652');glow.addColorStop(1,night?'#5337ff00':'#ffa06600');
   ctx.fillStyle=glow;ctx.fillRect(sun.x-5*r,sun.y-5*r,10*r,10*r);
   ctx.beginPath();ctx.arc(sun.x,sun.y,r,0,Math.PI*2);ctx.fillStyle=night?'#d4f8ff':'#fffae1';ctx.fill();
   if(night){
    ctx.fillStyle='#699ccc44';
    for(const [dx,dy,radius] of [[-.35,-.31,.33],[.18,.18,.29],[.47,-.19,.16],[-.41,.38,.12]]){
     ctx.beginPath();ctx.arc(sun.x+dx*r,sun.y+dy*r,radius*r,0,2*Math.PI);ctx.fill()
    }
   }
  }
  function path(ps,color,weight=0){
   if(ps.includes(null)||ps.includes(undefined))return;
   ctx.beginPath();ctx.moveTo(ps[0].x,ps[0].y);
   for(let i=1;i<ps.length;i++)ctx.lineTo(ps[i].x,ps[i].y);
   if(weight){ctx.strokeStyle=color;ctx.lineWidth=weight;ctx.stroke()}
   else{ctx.closePath();ctx.fillStyle=color;ctx.fill()}
  }
  const dir=mat[10]>=0?1:-1, base=Math.floor(-z/8)*8;
  for(let j=42;j>=-4;j--){
   const s=base+dir*8*j,a=lane(s),b=lane(s+8),A=n=>project(a+n,0,-s),B=n=>project(b+n,0,-s-8);
   const opacity=Math.max(.03,Math.min(1,1-j/41));
   ctx.globalAlpha=opacity;
   path([A(-30),A(30),B(30),B(-30)],night?'#090c23':dawn?'#324e6d':'#1b213f');
   for(const n of [-17,-11,-2,2,11,17]){
    const p=A(n);if(p)path([p,B(n)],Math.abs(n)===17?'#6bdbe7':'#ffd798',Math.max(.5,.115*f/p.d))
   }
   const n=6*Math.sign(Math.cos(s*.19));
   path([A(n),project(a+n,0,-s-3)],'#fff0b7',.88);
  }
  ctx.globalAlpha=1;
  // Each visible face is clipped to the projected outline. Narrow strips
  // approximate perspective with inexpensive affine texture draws.
  function facade(a,b,c,d,img,veil){
   if(!a||!b||!c||!d)return;
   if(Math.max(a.x,b.x,c.x,d.x)<0||Math.min(a.x,b.x,c.x,d.x)>w||Math.min(a.y,b.y)>h||Math.max(c.y,d.y)<0)return;
   const cuts=Math.min(9,1+Math.floor(Math.abs(a.d-b.d)*9/Math.min(a.d,b.d)));
   ctx.save();
   path([a,b,c,d],'#242944');ctx.clip();
   const interp=(p,q,r)=>{
    const t=r*q.d/((1-r)*p.d+r*q.d);
    return {x:p.x+(q.x-p.x)*t,y:p.y+(q.y-p.y)*t}
   };
   for(let i=0;i<cuts;i++){
    const l=i/cuts,r=(i+1)/cuts,m=(l+r)/2;
    const p=interp(a,b,l),q=interp(a,b,r),mid=interp(a,b,m),bt=interp(d,c,m);
    ctx.save();
    ctx.transform(q.x-p.x,q.y-p.y,bt.x-mid.x,bt.y-mid.y,p.x,p.y);
    ctx.drawImage(img,img.width*l,0,img.width/cuts,img.height,-.007,0,1.014,1.16);
    ctx.restore()
   }
   if(veil){ctx.fillStyle=veil;ctx.fill()}
   ctx.restore()
  }
  const near=[];
  for(const b of towers){
   if(Math.abs(z+b.s)>329)continue;
   b.dist=Math.hypot((b.x+b.x2)*.5-x,b.s+z);
   if((b.s+z)*mat[10]-((b.x+b.x2)*.5-x)*mat[2]<-25)continue;
   near.push(b)
  }
  near.sort((a,b)=>b.dist-a.dist);
  for(const b of near){
   const front=z> -b.s?b.z:b.z2,back=z> -b.s?b.z2:b.z;
   const top=b.h,i=b.style*2;
   const A=project(b.x,top,front),B=project(b.x2,top,front),C=project(b.x2,top,back),D=project(b.x,top,back);
   if(!A&&!B&&!C&&!D)continue;
   const haze=Math.min(.96,1-Math.exp(-Math.pow(b.dist*.0059,1.7)));
   const veil=haze>.035?'rgba('+(night?'70,50,141':dawn?'170,203,206':'199,129,146')+','+haze+')':null;
   const L=project(b.x,0,front),R=project(b.x2,0,front),M=project(b.x,0,back);
   if(z>b.z||z<b.z2)facade(A,B,R,L,walls[i],veil);
   if((x-b.x)*(b.x2-b.x)<0)facade(A,D,M,L,walls[i+(b.x2>b.x?1:0)],veil);
   if(y>top){path([A,B,C,D],night?'#28214f':dawn?'#cd9967':'#4a4161');if(veil)path([A,B,C,D],veil)}
   const ax=(b.x+b.x2)*.5,az=-b.s;
   const roof=project(ax,top,az),high=project(ax,top+b.antenna,az);
   ctx.globalAlpha=1-haze;
   if(roof&&high&&b.antenna){
    path([roof,high],'#20223e',Math.max(.7,.32*f/high.d));
    if(Math.sin(t*3+b.s)>.1){ctx.fillStyle='#ff604b';ctx.fillRect(high.x-1.3,high.y-1.3,2.6,2.6)}
   }
   if(b.board&&b.dist<170&&Math.abs(z+b.s)>16){
    const dx=Math.sign(b.x2-b.x);
    const at=(j,k)=>project(b.x+dx*j,top-k,front);
    facade(at(.8,2),at(4.5,2),at(4.5,16),at(.8,16),b.board,null)
   }
   ctx.globalAlpha=1;
  }
  ctx.restore()
 }
}
