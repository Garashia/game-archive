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
const {clamp,lerp,smoothstep}=T.MathUtils;
function saturate(x){return clamp(x,0,1)}
// Exponential follow-through prevents the line taking up slack or detaching
// from snapping a shoulder, wrist, or wing to a new pose in a single frame.
function follower(){
  const state={time:-1,pull:0,direction:0,climb:0,dive:0,load:0};
  return (t,hooked,steer,pose,idle=false)=>{
    const dt=state.time<0||t<state.time||idle?1:Math.min(.15,t-state.time);
    state.time=t;
    const follow=1-Math.exp(-dt*10),vy=pose.vy??0;
    state.pull=lerp(state.pull,Number(hooked),1-Math.exp(-dt*19));
    state.load=lerp(state.load,saturate(pose.tension??Number(hooked)),follow);
    state.direction=lerp(state.direction,clamp(steer,-1,1),follow);
    state.climb=lerp(state.climb,saturate(vy/15),follow);
    state.dive=lerp(state.dive,saturate(-vy/20),follow);
    return state;
  };
}
function pennant(parent,position,length,width,colors){
  const nodes=[];let stem=parent;
  for(let i=0;i<5;i++){
    const f=i/5, l=length/5;
    stem=joint(stem,...(i?[0,0,l]:position));nodes.push(stem);
    sculpt(stem,({form})=>form('z',colors[i]??colors[0],[[0,0,-.012,width*(1-.48*f),.017],[0,0,l+.01,i===4?.004:width*(.9-.48*f),.013]],4));
  }
  return(t,speed,phase,pitch=0,sweep=0)=>{
    const fast=saturate(speed/20);
    // Keep phase continuous across changes in airspeed.
    nodes.forEach((node,i)=>{
      const a=t*8+phase-i*1.25,wave=.075+fast*.12;
      node.rotation.set((i===0?(.83-.8*fast+pitch):0)+Math.cos(a)*wave,
        (i===0?sweep:0)+.16*Math.sin(a*.82),.18*Math.sin(a));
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
      // The ankle and toes extend from these tucked thighs.
      ell(umber,.118*s,-.145,.277,.09,.109,.2,.34);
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
  // The two feet pivot together. The rear talon opposes the front toes
  // around the handle, so the grip follows both the bank and the wingbeat.
  const legs=joint(body,0,-.20,.29),toes=[];
  const grip=joint(legs,0,-.423,-.13);
  sculpt(legs,({form,rod})=>{
    for(const s of [-1,1]){
      const x=s*.11;
      form('y',ochre,[[x,-.34,-.13,.061,.065],[x,-.29,-.115,.039,.046],
        [x,-.133,-.024,.044,.05],[x,-.085,-.009,.063,.064,umber],
        [x,.036,.008,.068,.069]],6);
      rod(ivory,[x,-.236,-.084],[x,-.214,-.072],.047,.046);
    }
  });
  for(const d of [-1,1]){
    const pivot=joint(legs,0,-.328,-.13+d*.025);
    toes.push({pivot,d});
    sculpt(pivot,({rod})=>{
      for(const s of [-1,1])for(const offset of (d>0?[0]:[-1,1])){
        const x=.11*s;
        const a=[x+offset*.016,0,0],b=[x+offset*.036,-.029,d*.05];
        const c=[x+offset*.041,-.088,d*.042],e=[x+offset*.039,-.128,-d*.023];
        rod(ochre,a,b,.036,.032,5);rod(0xffc14b,b,c,.032,.026,5);
        rod(coal,c,e,.027,.003,5);
      }
    });
  }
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
  const harness=joint(body,0,-.323,.061),follow=follower();
  function animate(t,speed=0,hooked=false,steer=0,pose={}){
    const {pull,load,direction,climb,dive}=follow(t,hooked,steer,pose);
    const {end='',side=1}=pose,u=saturate(pose.u??0);
    const event=smoothstep(u,0,.16);
    const grab=end?0:saturate(pose.grab??0),toss=end?0:saturate(pose.toss??0);
    const reach=smoothstep(grab,0,.72),close=smoothstep(grab,.64,1);
    legs.rotation.x=-1.79*(1-reach);
    legs.scale.y=legs.scale.z=.65+.35*reach;
    for(const {pivot,d} of toes)pivot.rotation.x=-d*.87*reach*(1-close);
    const phase=5.7*t,glide=.49*(.55+.45*Math.cos(t*1.36));
    let energy=lerp(glide,.28+.15*load,pull),stroke=phase;
    let pitch=.1*climb-.13*dive+.12*load,bank=-direction*.35,fold=.16*dive,flare=0;
    let gaze=-direction*.33+.12*Math.sin(t*1.89),look=.08+.08*Math.sin(t*2.25);
    if(grab||toss){
      energy=lerp(energy,.42+.14*Math.sin(t*3.8),grab);
      flare+=.14*grab+.30*toss;pitch+=.10*grab-.21*toss;
      bank*=1-.6*grab;look-=.67*reach;gaze*=1-.8*reach;
    }else if(end==='fall'){
      // Fold into the dive, flare the primaries to brake beside the runner.
      const diveIn=event*(1-smoothstep(u,.49,.89));
      fold+=.83*diveIn;pitch+=-.43*diveIn+.17*event;bank+=side*.39*Math.sin(u*6.28);
      energy=lerp(energy,.11+.44*smoothstep(u,.52,.81),event);
      look-=.33*diveIn;gaze+=side*.32*event;
    }else if(end==='wall'){
      const turn=Math.sin(Math.PI*u);
      bank-=side*.77*turn;pitch+=.28*turn;fold+=.3*turn;
      stroke+=u*4;energy=lerp(energy,.52,event);gaze-=side*.54*event;
    }else if(end==='locked'){
      const brake=event*(1-smoothstep(u,.46,.94));
      pitch+=.46*brake;flare=.46*brake;bank+=.08*Math.sin(28*u)*brake;
      energy=lerp(energy,.33,event);stroke+=5*u;look-=.3*brake;
    }else if(end==='finish'){
      energy=lerp(energy,.065,event);flare=.18*event;bank-=side*.46*Math.sin(Math.PI*u);
      pitch+=.12*event;gaze+=.36*side*event;
    }
    body.rotation.set(pitch,0,bank+.035*Math.sin(2*t));
    body.position.y=.058*Math.sin(stroke-.65);
    head.rotation.set(look-.55*pitch,gaze,-.6*bank);
    for(const {s,arm,hand} of wings){
      const lift=.073+flare+energy*Math.sin(stroke);
      arm.rotation.z=s*(lift+.06*load);
      arm.rotation.y=-s*(.035+.12*energy*Math.cos(stroke)+.44*fold);
      hand.rotation.z=s*(.04+energy*.73*Math.sin(stroke-1.39)-.25*flare);
      hand.rotation.y=-s*(.05+.13*Math.cos(stroke)+.82*fold);
    }
    ribbons.forEach((r,i)=>r(t,Math.max(14,speed),i*2,.11*climb-.24*dive,-bank*.2));
  }
  animate(0);return {root,animate,harnessPosition:out=>harness.getWorldPosition(out),
    gripPosition:out=>grip.getWorldPosition(out)};
}
export function createRunner(){
  const root=new T.Group(),torso=joint(root,0,.92,0),limbs=[],cloak=[];
  let glove;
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
      form('y',cloth,[[.15*s,.345,.116,.164,.119],[.15*s,.514,.009,.172,.164],[.082*s,.584,0,.093,.082]],6);
      rod(copper,[.098*s,.43,.202],[.126*s,.345,.206],.036);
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
  // A gold rail unfolds out of the backpack as the bird reaches for it.
  const rack=joint(torso,0,.35,.215),handle=joint(rack,0,.348,.118);
  sculpt(rack,({rod})=>{
    for(const s of [-1,1]){
      rod(copper,[s*.102,0,.028],[s*.211,.344,.118],.036,.033);
      rod(ink,[s*.229,.348,.118],[s*.272,.348,.118],.055);
    }
    rod(0xffca54,[-.245,.348,.118],[.245,.348,.118],.042);
  });
  const scarf=pennant(torso,[-.185,.567,.107],1.03,.111,[red,red,red,0xffab36,red]);
  const tie=pennant(torso,[-.144,.529,.134],.674,.06,[0xe3371b,red,red,red,ochre]);
  for(const s of [-1,1]){
    const arm=joint(torso,.274*s,.446,0),fore=joint(arm,0,-.289,0);
    const thigh=joint(torso,s*.104,-.035,0),calf=joint(thigh,0,-.397,0);
    limbs.push({s,arm,fore,thigh,calf});
    if(s===1)glove=joint(fore,.052,-.323,-.012);
    const hem=joint(torso,.15*s,.345,.116);cloak.push(hem);
    sculpt(hem,({form,rod})=>{
      form('y',cloth,[[.03*s,-.282,.087,.144,.072],[0,0,0,.164,.119]],6);
      rod(ivory,[-.078*s,-.265,.145],[.136*s,-.265,.123],.013);
      rod(copper,[-.024*s,0,.09],[.027*s,-.155,.098],.036);
    });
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
  const follow=follower();
  function animate(t,speed=0,hooked=false,steer=0,pose={}){
    const {pull,load,direction,climb,dive}=follow(t,hooked,steer,pose,speed===0);
    const {end='',side=1}=pose,u=saturate(pose.u??0);
    const fast=saturate(speed/16),cycle=Math.sin(7*t)*.09*fast;
    const float=fast*(1-climb-dive)*(1-pull);
    const event=end?smoothstep(u,0,end==='wall'?.09:.18):0;
    const recoil=Math.sin(Math.PI*saturate(u*1.72)),balance=Math.sin(8*t);
    const grab=end?0:saturate(pose.grab??0),toss=end?0:saturate(pose.toss??0);
    const flail=Math.sin(Math.PI*grab),brace=smoothstep(grab,.46,.98);
    rack.scale.setScalar(.12+.88*smoothstep(grab,0,.72));
    let pitch=-.21*fast+.18*pull+.12*load+.12*climb-.25*dive;
    let yaw=-.13*direction+.11*pull,roll=-.26*direction+.065*pull;
    let wind=.35*climb-.67*dive+.04*load,trail=-direction*.44;
    if(grab||toss){
      pitch=lerp(lerp(pitch,.10+.10*Math.sin(7*t),grab),-1.15,toss);
      yaw+=.25*flail*Math.cos(11*t)-.2*brace+.17*toss;
      roll=lerp(roll,.32*balance*flail-.09*direction,grab);
      wind=lerp(wind,-.3,grab);wind=lerp(wind,1.07,toss);
      trail+=.45*grab;
    }else if(end==='wall'){
      pitch+=.39*recoil-.24*event;yaw+=side*.62*recoil;roll+=side*.28*event;
      wind+=.54*recoil;trail-=.57*side*event;
    }else if(end==='locked'){
      pitch+=.15*event-.34*recoil;roll+=.075*event*Math.sin(u*27);
      wind-=.28*event;trail+=.26*side*event;
    }else if(end==='fall'){
      pitch+=.28*event;roll+=.22*event*Math.sin(u*11);yaw-=.46*event*side;
      wind=lerp(wind,-1.22,event);trail+=.14*balance;
    }else if(end==='finish'){
      pitch+=.24*event;yaw+=.38*event;roll+=.17*event;
      wind+=.08*event;trail-=.28*event;
    }
    torso.rotation.set(pitch,yaw,roll);
    torso.position.y=.923+.012*Math.sin(t*3)-.055*load;
    for(const {s,arm,fore,thigh,calf} of limbs){
      const reach=s===1?pull:0;
      let elbow=lerp(.24+fast*.26+.25*climb,.32-.21*load,reach);
      let armX=lerp(-.18-fast*.55+cycle*s+.33*dive,2.34+.23*load,reach);
      let spread=lerp(.17+fast*.77+.35*float+.47*dive+.25*direction*s,.26,reach);
      let fold=0,knee=(s===1?.62:-.21)*fast+cycle*s+.35*climb-.33*dive+.21*load;
      let stance=.08+.15*fast+.10*float+.09*direction*s;
      let shin=-.08-fast*(s===1?.98:.65)-cycle*s-.31*climb+.29*load;
      if(grab||toss){
        // Scramble for balance, tuck in, then punch one hand into the slipstream.
        const wave=Math.sin(t*16+s*1.41),punch=s===1;
        armX=lerp(armX,.23+.95*wave,flail);
        spread=lerp(spread,1.45+.50*Math.cos(t*15+s),flail);
        elbow=lerp(elbow,.62+.48*wave,flail);
        knee=lerp(knee,.38+.83*wave,flail);
        shin=lerp(shin,-.95+.55*Math.cos(t*16-s),flail);
        armX=lerp(armX,punch?.11:1.14,brace);
        spread=lerp(spread,.45,brace);
        elbow=lerp(elbow,punch?1.64:.97,brace);
        knee=lerp(knee,(punch?1.33:.62)+.13*wave,brace);
        shin=lerp(shin,punch?-1.68:-1.24,brace);
        armX=lerp(armX,punch?2.88:-.09,toss);
        spread=lerp(spread,punch?.12:1.08+.07*balance,toss);
        elbow=lerp(elbow,punch?.055:.31,toss);
        knee=lerp(knee,punch?-.21:.22,toss);
        shin=lerp(shin,punch?-.18:-.56,toss);
        stance=lerp(stance,.17+.27*flail,Math.max(grab,flail,toss));
      }else if(end==='wall'){
        // Brace on contact, recoil asymmetrically, then curl in.
        const brace=smoothstep(u,.06,.44),struck=s===side;
        armX=lerp(armX,1.47-brace*(struck?1.87:.8),event);
        spread=lerp(spread,.31+brace*(struck?1.63:.8),event);
        elbow=lerp(elbow,.18+brace*.79,event);
        knee=lerp(knee,1.34+(struck?.55:-.39)*recoil,event);
        stance=lerp(stance,.23+.36*recoil,event);
        shin=lerp(shin,-1.7+.59*recoil,event);
      }else if(end==='locked'){
        // Cross both forearms over the visor as the barrier pushes back.
        armX=lerp(armX,1.7+.24*s+.12*recoil,event);
        spread=lerp(spread,.12+.41*recoil,event);
        fold=lerp(0,-s*1.03,event);
        elbow=lerp(elbow,1.36-.21*s,event);
        knee=lerp(knee,.71+.46*s-.39*recoil,event);
        stance=lerp(stance,.27+.28*recoil,event);
        shin=lerp(shin,-1.01-.27*s,event);
      }else if(end==='fall'){
        // One hand reaches up toward the hawk, the other windmills.
        const wave=Math.sin(u*14+s*1.3),reaching=s===side;
        armX=lerp(armX,reaching?2.68+.26*wave:wave*.91,event);
        spread=lerp(spread,reaching?.51-.24*wave:1.53+.53*Math.cos(14*u),event);
        elbow=lerp(elbow,reaching?.19:.78+.49*wave,event);
        knee=lerp(knee,.48+.88*wave,event);
        stance=lerp(stance,.48+.25*Math.cos(u*13+s),event);
        shin=lerp(shin,-.91-.64*Math.cos(14*u+s),event);
      }else if(end==='finish'){
        const pump=Math.sin(Math.PI*smoothstep(u,.06,.5));
        armX=lerp(armX,s===1?2.74+.26*pump:-.44,event);
        spread=lerp(spread,s===1?.31:1.45+.22*pump,event);
        elbow=lerp(elbow,s===1?.46-.37*pump:.27,event);
        knee=lerp(knee,s===1?1.23+.21*pump:-.29,event);
        stance=lerp(stance,.24,event);shin=lerp(shin,s===1?-1.43:-.6,event);
      }
      arm.rotation.set(armX,0,s*spread);
      fore.rotation.set(elbow,0,fold);
      thigh.rotation.set(knee,0,s*stance);
      calf.rotation.x=shin;
    }
    cloak.forEach((hem,i)=>{
      hem.rotation.x=-.28*fast+.23*wind+.092*fast*Math.sin(t*9+i*1.8);
      hem.rotation.z=(i?1:-1)*(.08*fast+.05*Math.sin(6*t))+.1*direction;
    });
    scarf(t,speed,0,wind,trail);tie(t,speed,1.87,wind*.8,trail*.64);
  }
  animate(0);return {root,animate,handPosition:out=>glove.getWorldPosition(out),
    grabPosition:out=>handle.getWorldPosition(out)};
}
