import * as T from './vendor/three.module.js';

// Static pieces share one vertex-colour mesh per moving joint. No textures or
// runtime geometry updates are necessary for the layered feather animation.
const lit = new T.MeshStandardMaterial({vertexColors:true, roughness:.78, metalness:.07, flatShading:true, side:T.DoubleSide});
const bright = new T.MeshBasicMaterial({vertexColors:true, toneMapped:false, side:T.DoubleSide});
const V = (x,y,z)=>new T.Vector3(x,y,z);
const ico = new T.IcosahedronGeometry(1,1).getAttribute('position');
const ink=0x161727, blue=0x27304f, indigo=0x343e65, sky=0x61fff2, ivory=0xffe5b1, ochre=0xf6a044, rust=0xbf5725;
function joint(parent,x=0,y=0,z=0){
  const g=new T.Group(); parent.add(g);g.position.set(x,y,z);return g;
}
function sculpt(parent,draw,mat=lit){
  const points=[],colors=[];
  function tri(a,b,c,col){
    for(const p of [a,b,c]){points.push(p.x,p.y,p.z);colors.push(col.r,col.g,col.b);}
  }
  function ell(color,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0){
    const c=new T.Color(color),origin=V(x,y,z),s=V(sx,sy,sz),r=new T.Euler(rx,ry,rz);
    for(let i=0;i<ico.count;i++){
      const p=V().fromBufferAttribute(ico,i).multiply(s).applyEuler(r).add(origin);
      points.push(p.x,p.y,p.z); colors.push(c.r,c.g,c.b);
    }
  }
  // A row describes the centre and both radii of a cross section.
  function form(axis,color,rows,n=8){
    const rings=rows.map(([x,y,z,w,h])=>Array.from({length:n},(_,i)=>{
      const t=(i+.5)*Math.PI*2/n, a=w*Math.cos(t), b=h*Math.sin(t);
      return axis==='z'?V(x+a,y+b,z):axis==='y'?V(x+a,y,z-b):V(x,y+a,z+b);
    }));
    for(let k=1;k<rings.length;k++){
      const p=rings[k-1],q=rings[k],c=new T.Color(rows[k][5]??color);
      for(let i=0;i<n;i++){
        const j=(i+1)%n;tri(p[i],p[j],q[j],c);tri(p[i],q[j],q[i],c);
      }
    }
    for(let k of [0,rings.length-1]){
      const p=rings[k],c=new T.Color(rows[k][5]??color);
      for(let i=2;i<n;i++) k?tri(p[0],p[i-1],p[i],c):tri(p[0],p[i],p[i-1],c);
    }
  }
  function rod(color,a,b,w,end=w,n=6){
    const s=V(...a),e=V(...b),c=new T.Color(color),dir=e.clone().sub(s).normalize();
    const u=dir.clone().cross(Math.abs(dir.y)>.96?V(1,0,0):V(0,1,0)).normalize(),v=dir.clone().cross(u);
    let p,q;
    for(let i=0;i<=n;i++){
      const r=i*2*Math.PI/n,d=u.clone().multiplyScalar(Math.cos(r)).addScaledVector(v,Math.sin(r));
      const x=s.clone().addScaledVector(d,w),y=e.clone().addScaledVector(d,end);
      if(i){tri(p,x,y,c);tri(p,y,q,c);tri(s,x,p,c);tri(e,q,y,c)}
      p=x;q=y;
    }
  }
  function feather(c,tip,from,to,w,lift=0,thick=.026){
    const s=V(...from),e=V(...to),d=e.clone().sub(s);
    const side=V(-d.z,0,d.x).normalize(),up=V(0,1,0),r=[];
    for(const [t,scale] of [[0,.58],[.36,1],[.73,.83],[1,.025]]){
      const p=s.clone().addScaledVector(d,t);p.y+=lift*Math.sin(Math.PI*t);
      r.push([p.clone().addScaledVector(side,-scale*w),p.clone().addScaledVector(up,scale*thick),p.clone().addScaledVector(side,scale*w),p.clone().addScaledVector(up,-scale*thick)]);
    }
    for(let k=1;k<r.length;k++){
      const col=new T.Color(k===3?tip:c);
      for(let j=0;j<4;j++){
        const l=(j+1)%4,a=r[k-1],b=r[k];tri(a[j],a[l],b[l],col);tri(a[j],b[l],b[j],col);
      }
    }
  }
  draw({ell,form,rod,feather});
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(points,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.computeVertexNormals();const m=new T.Mesh(g,mat);parent.add(m);return m;
}
function pennant(parent,position,length,width,colors){
  const nodes=[];let stem=parent;
  for(let i=0;i<5;i++){
    const f=i/5, l=length/5;
    stem=joint(stem,...(i?[0,0,l]:position));nodes.push(stem);
    sculpt(stem,({form})=>form('z',colors[i]??colors[0],[[0,0,-.012,width*(1-.48*f),.017],[0,0,l+.01,i===4?.004:width*(.9-.48*f),.013]],4));
  }
  return(t,speed,phase)=>{
    const fast=T.MathUtils.clamp(speed/20,0,1);
    nodes.forEach((node,i)=>{
      const a=t*(6+2*fast)+phase-i*1.25;
      node.rotation.set((i===0?(.83-.8*fast):0)+Math.cos(a)*.20,.17*Math.sin(a*.82),.20*Math.sin(a));
    });
  };
}
export function createHawk(){
  const root=new T.Group(),body=joint(root),wings=[],ribbons=[];
  const umber=0x523328,bronze=0x94512b,russet=0xae612f,bark=0x372735,coal=0x24202a;
  sculpt(body,({form,ell,rod,feather})=>{
    form('z',umber,[[0,.045,-.69,.11,.12],[0,.03,-.4,.29,.28],[0,.015,-.1,.33,.285],[0,-.015,.32,.25,.235],[0,-.02,.78,.12,.10]],10);
    ell(ivory,0,-.085,-.29,.265,.227,.389,-.16);
    ell(ochre,0,-.096,.086,.232,.161,.36);
    ell(bronze,0,.12,.07,.28,.199,.536);
    for(let i=-3;i<=3;i++){
      const x=i*.061;
      feather(i%2?umber:bronze,coal,[x*.33,.03,.35],[x*2.15,-.04,1.37-.046*Math.abs(i)],.123,.07);
      feather(ochre,ivory,[x*.9,-.004,.92],[x*1.9,-.009,1.16-.028*Math.abs(i)],.087,.034,.012);
    }
    for(const s of [-1,1]){
      for(let i=0;i<5;i++)feather(i%2?bronze:russet,umber,[.052*s,.274,-.28+.10*i],[(.24-.015*i)*s,.125,.05+.128*i],.089,.042);
      // Folded legs and talons
      ell(umber,.118*s,-.145,.277,.09,.109,.2,.34);
      rod(ochre,[.118*s,-.211,.33],[.135*s,-.23,.51],.039,.028);
      for(let i=-1;i<=1;i++)rod(coal,[.135*s,-.23,.51],[.135*s+i*.035,-.218,.616],.022,.004);
      rod(ink,[.012,.327,-.056],[s*.31,.025,.01],.052,.046);
      rod(bark,[s*.31,.025,.01],[.015,-.265,.06],.046,.035);
      rod(ochre,[0,.29,.34],[.245*s,.017,.33],.038,.028);
      for(let i=0;i<4;i++)ell(umber,.195*s,-.189,-.49+.099*i,.019,.041,.065,.52,-.1*s);
    }
    ell(ink,0,.316,.096,.159,.075,.191);
    ell(ochre,0,.36,.096,.135,.062,.125);
    ell(ink,0,-.28,.061,.122,.061,.127);
  });
  sculpt(body,({ell,rod})=>{
    ell(sky,0,.404,.098,.103,.039,.086);
    ell(sky,0,-.323,.061,.101,.042,.091);
    for(const s of [-1,1])rod(sky,[0,.365,-.025],[.317*s,.039,.026],.017);
  },bright);
  const head=joint(body,0,.136,-.57);
  sculpt(head,({ell,form,rod})=>{
    ell(ivory,0,-.042,-.061,.226,.236,.26);
    ell(coal,0,.06,-.048,.236,.224,.258);
    ell(umber,0,.158,-.042,.196,.141,.201);
    form('z',ochre,[[0,-.112,-.439,.018,.022],[0,-.031,-.417,.067,.061,coal],[0,-.018,-.332,.109,.094],[0,-.009,-.211,.14,.092]]);
    for(const s of [-1,1]){
      ell(ivory,.179*s,-.044,-.032,.065,.097,.159,.25);
      ell(ink,.173*s,-.052,-.163,.043,.156,.053,-.36);
      ell(ochre,.176*s,.073,-.199,.054,.065,.059);
      ell(ink,.192*s,.072,-.218,.045,.054,.05);
      ell(0xffffff,.219*s,.083,-.242,.012,.014,.015);
      rod(umber,[.096*s,.111,-.313],[.218*s,.143,-.131],.029,.038);
      rod(ivory,[.11*s,.087,-.3],[.223*s,.122,-.153],.012,.017);
    }
  });
  for(const s of [-1,1]){
    const arm=joint(body,s*.196,.104,-.074),hand=joint(arm,s*1.02,.095,-.235);
    wings.push({arm,hand,s});
    sculpt(arm,({form,feather,rod})=>{
      form('x',bronze,[[0,0,0,.136,.27],[s*.45,.053,-.06,.122,.305],[s*.88,.095,-.192,.067,.22],[s*1.067,.095,-.235,.049,.12]]);
      for(let j=0;j<9;j++){
        const f=j/8,x=s*(.04+f*.96),y=.02+f*.093;
        feather(j%2?umber:bark,coal,[x,y,-f*.245],[s*(.15+f*1.19),y-.101,.704-.32*f],.131,.022,.035);
        feather(j%2?ochre:russet,bronze,[x,y+.057,-.11-f*.24],[s*(.15+f*1.12),y+.024,.364-.236*f],.126,.055);
        feather(bronze,umber,[x,y+.053,-.176-f*.23],[s*(.21+f*.99),y+.092,.145-.209*f],.108,.032);
      }
      rod(ochre,[0,.035,-.268],[s*.932,.099,-.401],.035,.019);
    });
    sculpt(hand,({feather,rod})=>{
      const primaries=[[1.28,-.037],[1.39,.088],[1.346,.25],[1.233,.399],[1.088,.511],[.91,.586],[.727,.633],[.536,.661],[.342,.664],[.142,.704]];
      primaries.forEach(([x,z],i)=>{
        const f=i/9;
        feather(i%2?bark:umber,coal,[s*.065,.018-.034*f,.165*f-.06],[s*x,.065-.178*f,z],.119-.026*f,.014,.035);
        feather(i%2?russet:bronze,umber,[0,.023,.123*f-.074],[s*x*.69,.066-.083*f,z*.71],.111,.022);
        if(i<7)rod(0xce8143,[s*.054,.05,-.039],[x*.71*s,.114-.088*f,z*.706],.012,.004,4);
      });
      rod(ochre,[0,.012,-.1],[s*1.252,.064,-.038],.039,.004);
    });
    ribbons.push(pennant(body,[.176*s,.21,.203],.82,.046,[0x20cbc7,0x1ba59e,0x20cbc7,ivory,0x26dbd4]));
  }
  function animate(t,speed=0,hooked=false,steer=0){
    const phase=5.7*t,energy=hooked?.21:.49*(.55+.45*Math.cos(t*1.36));
    body.rotation.z=-steer*.39+.035*Math.sin(2*t);body.position.y=.058*Math.sin(phase-.65);
    head.rotation.y=-steer*.33+.12*Math.sin(t*1.89);head.rotation.x=.08+.08*Math.sin(t*2.25);
    for(const {s,arm,hand} of wings){
      arm.rotation.z=s*(.073+energy*Math.sin(phase));arm.rotation.y=-s*(.035+.12*energy*Math.cos(phase));
      hand.rotation.z=s*(.04+energy*.73*Math.sin(phase-1.39));hand.rotation.y=-s*(.05+.13*Math.cos(phase));
    }
    ribbons.forEach((r,i)=>r(t,Math.max(14,speed),i*2));
  }
  animate(0);return {root,animate};
}
export function createRunner(){
  const root=new T.Group(),torso=joint(root,0,.92,0),limbs=[];
  const red=0xff4719,cloth=0x1a1d39, copper=0xd77738;
  sculpt(torso,({form,ell,rod})=>{
    form('y',blue,[[0,-.11,0,.184,.124],[0,.12,0,.154,.125],[0,.419,0,.266,.151],[0,.536,0,.239,.125],[0,.58,0,.119,.102]],10);
    form('y',ink,[[0,-.01,0,.197,.145],[0,.09,0,.182,.143]]);
    form('y',copper,[[0,.032,0,.199,.154],[0,.059,0,.192,.15]]);
    // Hood, folded edge, and mask.
    form('y',cloth,[[0,.53,.024,.19,.178],[0,.65,.022,.204,.198],[0,.836,.011,.157,.166],[0,.921,.008,.097,.111],[0,.949,.014,.028,.032]],10);
    ell(ink,0,.714,-.125,.148,.153,.101);
    ell(blue,0,.66,-.177,.121,.081,.07);
    for(const s of [-1,1]){
      rod(ivory,[0,.865,-.148],[.148*s,.777,-.164],.02,.019);
      rod(ivory,[.148*s,.777,-.164],[.168*s,.612,-.138],.019,.024);
      rod(indigo,[0,.934,.056],[.161*s,.652,.138],.019,.026);
      rod(ochre,[0,.595,-.139],[.241*s,.298,-.128],.042,.027);
      ell(copper,.181*s,.031,.024,.067,.087,.084);
      form('y',cloth,[[.18*s,.063,.203,.144,.072],[.15*s,.345,.116,.164,.119],[.15*s,.514,.009,.172,.164],[.082*s,.584,0,.093,.082]],6);
      rod(ivory,[.072*s,.08,.261],[.286*s,.08,.239],.013);
      rod(copper,[.098*s,.43,.202],[.177*s,.19,.214],.036);
    }
    form('y',red,[[0,.497,0,.246,.185],[0,.567,.012,.218,.227],[0,.625,0,.204,.199]],10);
    // Copper cable drum mounted above the cloak.
    for(const [c,r,z] of [[ink,.181,.236],[copper,.162,.268],[rust,.131,.29],[ink,.105,.301],[ochre,.057,.315]]){
      rod(c,[0,.302,z-.065],[0,.302,z],r,r,12);
    }
    for(const s of [-1,1])rod(ivory,[.064*s,.196,.296],[.135*s,.287,.298],.014);
  });
  sculpt(torso,({rod})=>{
    rod(sky,[0,.302,.303],[0,.302,.321],.039);
    for(const s of [-1,1])rod(sky,[.022*s,.741,-.225],[.098*s,.758,-.197],.01,.018);
  },bright);
  const scarf=pennant(torso,[-.185,.567,.107],1.03,.111,[red,red,red,0xffab36,red]);
  const tie=pennant(torso,[-.144,.529,.134],.674,.06,[0xe3371b,red,red,red,ochre]);
  for(const s of [-1,1]){
    const arm=joint(torso,.274*s,.446,0),fore=joint(arm,0,-.289,0);
    const thigh=joint(torso,s*.104,-.035,0),calf=joint(thigh,0,-.397,0);
    limbs.push({s,arm,fore,thigh,calf});
    sculpt(arm,({form,ell})=>{
      form('y',blue,[[0,-.302,0,.074,.069],[0,-.089,0,.094,.095],[0,.02,0,.081,.082]]);
      ell(s>0?copper:indigo,0,-.012,0,.122,.12,.124);
      form('y',ivory,[[0,-.129,0,.098,.098],[0,-.097,0,.099,.099]]);
    });
    sculpt(fore,({form,ell,rod})=>{
      form('y',ink,[[0,-.278,0,.07,.068],[0,-.229,0,.089,.086,copper],[0,-.097,.002,.095,.091,s>0?rust:blue],[0,-.073,0,.094,.089,ivory],[0,.016,0,.068,.067]]);
      ell(ink,0,-.31,-.012,.071,.094,.077);
      if(s>0)rod(ochre,[.077,-.045,0],[.077,-.338,0],.042,.035);
    });
    sculpt(thigh,({form})=>form('y',cloth,[[0,-.409,0,.073,.078],[0,-.273,0,.091,.099],[0,-.214,0,.106,.114,ink],[0,-.087,0,.102,.112],[0,.06,0,.092,.101]]));
    sculpt(calf,({form,ell})=>{
      form('y',ink,[[0,-.398,0,.072,.08],[0,-.295,0,.074,.076],[0,-.152,0,.085,.099,blue],[0,-.11,0,.093,.096,copper],[0,.045,0,.077,.08]]);
      ell(ink,0,-.393,-.044,.082,.085,.151);
      ell(ochre,0,-.447,-.044,.083,.027,.154);
    });
  }
  function animate(t,speed=0,hooked=false,steer=0){
    const fast=T.MathUtils.clamp(speed/16,0,1),cycle=Math.sin(7*t)*.09*fast;
    torso.rotation.set(-.18*fast+.17*Number(hooked),-.09*steer,-.22*steer);
    torso.position.y=.923+.012*Math.sin(t*3);
    for(const {s,arm,fore,thigh,calf} of limbs){
      const reach=hooked&&s===1;
      arm.rotation.z=s*(reach?.36:.17+fast*.84);
      arm.rotation.x=reach?2.37:-.18-fast*.55+cycle*s;
      fore.rotation.x=reach?.26:.24+fast*.26;
      thigh.rotation.x=(s===1?.67:-.21)*fast+cycle*s;
      thigh.rotation.z=s*(.08+.15*fast);
      calf.rotation.x=-.08-fast*(s===1?.98:.65)-cycle*s;
    }
    scarf(t,speed,0);tie(t,speed,1.87);
  }
  animate(0);return {root,animate};
}
