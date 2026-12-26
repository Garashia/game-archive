// The buildings, signs, horizon and cloud banks are drawn at startup.
// All architecture in a city block shares one instanced draw call.
import * as T from './vendor/three.module.js';
import {lane} from './bend.js';
import {drawWeather} from './skyline.js?v=5';

const skyDefines=stage=>stage===1?{NIGHT:1}:stage===2?{DAWN:1}:{};

function paint(w,h,draw){
  const c=document.createElement('canvas');
  c.width=w; c.height=h;
  draw(c.getContext('2d'),w,h);
  const texture=new T.CanvasTexture(c);
  texture.anisotropy=2;
  return texture;
}

function twilight(scene,rand,stage){
  const night=stage===1,dawn=stage===2;
  const skyline=paint(2048,768,(c,w,h)=>{
    drawWeather(c,w,600,550,rand,stage);
    // The alpha channel is coverage, dark mountains have solid coverage.
    for(let k=0;k<56;k++){
      const x=rand()*w, y=80+rand()*510;
      const width=45+rand()*320, depth=rand()*13+1;
      const tint=night?'83,103,219':dawn?'255,248,209':y>410?'255,227,175':y>270?'255,176,159':'242,157,176';
      for(let a=0;a<24;a++){
        const local=rand()-.5;
        const sy=y+local*depth*.6+rand()*depth*(1-1.8*Math.abs(local));
        const len=(.06+rand()*.36)*width;
        c.fillStyle='rgba('+tint+','+(night?.02+rand()*.04:.04+rand()*.13)+')';
        c.beginPath();
        c.ellipse(x+local*width,sy,len,.55+rand()*2.4,-.02,0,Math.PI*2);c.fill();
      }
    }
    for(let i=0;i<3;i++){
      c.fillStyle=(night?['#643a85','#493c80','#2e2c60']:dawn?['#edc793','#a5c1ca','#82a6c2']:['#ef9e96','#c38c9d','#927ca0'])[i];
      c.beginPath();c.moveTo(0,h);
      let noise=0;
      for(let x=0;x<=w;x+=3){
        noise=noise*.82+(rand()-.5)*6;
        c.lineTo(x,590+i*22+Math.sin(x*.017+i)*13+Math.cos(x*.046)*6+Math.sin(x*.003+3*i)*20+noise);
      }
      c.lineTo(w,h);c.fill();
    }
    for(let x=0;x<w;){
      const width=4+rand()*14;
      const height=73+rand()*53;
      c.fillStyle=night?'#231e54':dawn?'#7097ac':'#88749a'; c.fillRect(x,h-height,width,height);
      if(rand()<.35)c.fillRect(x+width*.5,h-height-10,1,16);
      x+=width+rand()*3;
    }
  });
  const mat=new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,depthTest:false,defines:skyDefines(stage),
    uniforms:{horizon:{value:skyline}},
    vertexShader:`
      varying vec3 vRay;
      void main(){
        vRay=position;
        vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);
        gl_Position=vec4(p.xy,p.w*.9999,p.w);
      }`,
    fragmentShader:`
      varying vec3 vRay;
      uniform sampler2D horizon;
      void main(){
        vec3 d=normalize(vRay);
        float y=d.y;
        #ifdef NIGHT
        vec3 sky=mix(vec3(.69,.35,.61),vec3(.24,.21,.54),smoothstep(-.03,.16,y));
        sky=mix(sky,vec3(.045,.07,.24),smoothstep(.09,.44,y));
        sky=mix(sky,vec3(.012,.018,.092),smoothstep(.39,.85,y));
        #elif defined(DAWN)
        vec3 sky=mix(vec3(1.,.93,.72),vec3(1.,.80,.48),smoothstep(-.12,.095,y));
        sky=mix(sky,vec3(.29,.79,.81),smoothstep(.08,.32,y));
        sky=mix(sky,vec3(.13,.37,.66),smoothstep(.28,.82,y));
        #else
        vec3 sky=mix(vec3(.99,.665,.48),vec3(1.,.75,.53),smoothstep(-.17,.035,y));
        sky=mix(sky,vec3(.966,.506,.546),smoothstep(.02,.24,y));
        sky=mix(sky,vec3(.443,.34,.624),smoothstep(.18,.53,y));
        sky=mix(sky,vec3(.086,.13,.355),smoothstep(.43,.84,y));
        #endif
        #ifdef NIGHT
        vec3 moon=normalize(vec3(.205,.229,-1.));
        float r=distance(d,moon);
        vec2 p=(d.xy-moon.xy)/.065;
        vec3 disk=vec3(.84,.98,1.);
        disk-=vec3(.1,.08,.03)*(
          (1.-smoothstep(.3,.33,length(p-vec2(-.35,.31))))+
          (1.-smoothstep(.25,.29,length(p-vec2(.18,-.18))))+
          (1.-smoothstep(.14,.16,length(p-vec2(.47,.19))))+
          (1.-smoothstep(.1,.12,length(p-vec2(-.41,-.38)))));
        sky+=vec3(.24,.54,.8)*exp(-10.*r);
        sky=mix(sky,disk,1.-smoothstep(.064,.0655,r));
        #else
        #ifdef DAWN
        float r=distance(d,normalize(vec3(.22,.154,-1.)));
        #else
        float r=distance(d,normalize(vec3(.22,.115,-1.)));
        #endif
        sky+=vec3(.21,.17,.065)*exp(-r*4.6)+vec3(.036,.09,.032)*exp(-r*13.);
        vec3 disk=mix(vec3(1.,.863,.594),vec3(1.,.995,.867),smoothstep(.02,.21,y));
        sky=mix(sky,disk,1.-smoothstep(.086,.0875,r));
        sky+=vec3(.03,.021,.005)*(1.-smoothstep(.087,.106,r));
        #endif
        vec2 uv=vec2(.5+.48*d.x,.22+.995*y);
        vec4 horizonLayer=texture2D(horizon,clamp(uv,0.,1.));
        sky=mix(sky,horizonLayer.rgb,horizonLayer.a*(1.-smoothstep(.68,.79,y)));
        #ifdef NIGHT
        sky=mix(sky,vec3(.043,.042,.133),1.-smoothstep(-.52,-.065,y));
        #elif defined(DAWN)
        sky=mix(sky,vec3(.15,.27,.42),1.-smoothstep(-.52,-.065,y));
        #else
        sky=mix(sky,vec3(.22,.21,.365),1.-smoothstep(-.52,-.065,y));
        #endif
        gl_FragColor=vec4(sky,1.);
      }`
  });
  const sky=new T.Mesh(new T.SphereGeometry(1,32,18),mat);
  sky.frustumCulled=false;sky.renderOrder=-1000;scene.add(sky);
  return sky;
}

function makeWindows(rand,stage){
  // Each horizontal quarter of the atlas is a different kind of façade.
  return paint(1024,512,(c,w,h)=>{
    for(let style=0;style<4;style++){
      const u=style*256;
      c.fillStyle='#010308';c.fillRect(u,0,256,h);
      for(let row=0;row<32;row++){
        const office=rand(), glass=style===0||style===3;
        const lit=stage===1?(office>.67?.69:.3):office>.77?.68:office<.19?.015:.18;
        const step=style===1?32:16;
        const ax=[1,3,4,1][style],ay=[2,2,4,1][style];
        for(let i=0;i<256;i+=step){
          const px=u+i+ax,py=row*16+ay;
          const brightness=rand();
          if(rand()<lit){
            c.fillStyle=stage===1?(brightness>.54?'#57f9ff':brightness>.3?'#a282ff':brightness>.14?'#fb6bdf':'#ffdea5'):
              stage===2?(brightness>.55?'#ffe696':brightness>.2?'#9ceeee':'#fff1d5'):
              brightness>.48?'#ffb266':brightness>.31?'#ffdeb2':brightness>.17?'#75c8e6':'#ff7950';
          }else c.fillStyle=brightness>.78?'#25436b':brightness>.43?'#122745':'#0b1630';
          c.fillRect(px,py,step-ax*2,16-2*ay);
          c.fillStyle='rgba(9,14,42,.48)'; c.fillRect(px,py+4,step-ax*2,2);
          if(style===1)c.fillRect(px+11,py,2,12);
          if(glass){c.fillStyle='#182442';c.fillRect(px-1,py-2,step,1)}
        }
      }
    }
  });
}

function makeSigns(){
  const words=['青空','電波','雲海','風切','星港','飛行','天空','月光'];
  return paint(1024,512,(c,w,h)=>{
    for(let i=0;i<8;i++){
      const x=128*i;
      const color=['#7ffeff','#ff937b','#ffd871','#eaa3ff'][i%4];
      c.fillStyle='#101833';c.fillRect(x,0,128,h);
      c.strokeStyle=color;c.lineWidth=4;c.strokeRect(x+6,7,116,h-14);
      c.fillStyle=color;c.fillRect(x+15,17,98,42);
      c.fillStyle='#172044';c.textAlign='center'; c.font='bold 26px sans-serif';
      c.fillText(['AO','FM','SEA','KAZE','STAR','AIR','SKY','LUNA'][i],x+64,48);
      c.fillStyle=color;c.font='bold 95px sans-serif';
      c.fillText(words[i][0],x+64,186);c.fillText(words[i][1],x+64,304);
      for(let k=0;k<3;k++){
        c.beginPath();c.moveTo(x+27,381+32*k);c.lineTo(x+64,359+32*k);c.lineTo(x+101,381+32*k);
        c.lineWidth=10;c.stroke();
      }
    }
  });
}

function cityMaterial(rand,stage){
  return new T.ShaderMaterial({
    defines:skyDefines(stage),
    uniforms:{fronts:{value:makeWindows(rand,stage)},boards:{value:makeSigns()}},
    vertexShader:`
      varying vec3 vTag,vWorld,vFace;
      varying vec2 vTile,vUV;
      void main(){
        vec3 size=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
        vec4 p=modelMatrix*instanceMatrix*vec4(position,1.);
        vWorld=p.xyz;
        vTag=instanceColor;
        vUV=uv;
        vFace=normalize(mat3(instanceMatrix)*normal);
        vTile=uv*vec2(abs(normal.x)>.5?size.z:size.x,size.y)/vec2(2.1,2.9);
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:`
      varying vec3 vTag,vWorld,vFace;
      varying vec2 vTile,vUV;
      uniform sampler2D fronts,boards;
      void main(){
        float h=smoothstep(-8.,98.,vWorld.y);
        float sunny=clamp(-vFace.x*.72-vFace.z*.18+vFace.y*.9,0.,1.);
        #ifdef NIGHT
        vec3 col=mix(vec3(.014,.02,.085),vec3(.082,.084,.22),vTag.z)+vec3(.14,.05,.18)*sunny*h;
        #elif defined(DAWN)
        vec3 col=mix(vec3(.07,.19,.29),vec3(.27,.5,.64),h*(.78+.22*vTag.z))+vec3(.6,.19,-.06)*sunny*h;
        #else
        vec3 base=mix(vec3(.036,.055,.134),vec3(.143,.18,.312),vTag.z);
        vec3 col=base*(.6+.59*h)+vec3(.27,.105,.08)*sunny*h;
        #endif
        if(vTag.x<.5&&abs(vFace.y)<.5){
          vec2 uv=vTile/vec2(16.,32.)+vTag.z;
          vec3 win=texture2D(fronts,vec2((vTag.y+fract(uv.x))*.25,fract(uv.y))).rgb;
          float bright=smoothstep(.38,.79,max(win.r,win.g));
          col+=win*(.41+.5*bright)*(.55+.45*h);
          float a=fract(vTile.x*.2);
          if(a<.055)col*=.52;
          if(vUV.y>.972)col*=.43;
          #ifdef NIGHT
          col+=vec3(.16,.03,.24)*h*sunny*smoothstep(.5,1.,vUV.y);
          #else
          col+=vec3(.23,.1,.08)*h*sunny*smoothstep(.5,1.,vUV.y);
          #endif
        }else if(vTag.x>2.5){
          if(vFace.z>.8||abs(vFace.x)>.8)col=texture2D(boards,vec2((vTag.y+vUV.x)*.125,vUV.y)).rgb;
        }else if(vTag.x>1.5){
          #ifdef NIGHT
          col=vTag.y<.5?vec3(.18,.96,1.):vTag.y<1.5?vec3(1.,.15,.75):vTag.y<2.5?vec3(1.,.87,.55):vec3(.5,.4,1.);
          #else
          col=vTag.y<.5?vec3(.34,.938,1.):vTag.y<1.5?vec3(1.,.41,.32):vTag.y<2.5?vec3(1.,.79,.4):vec3(.58,.56,1.);
          #endif
        }else if(vFace.y>.5){
          col+=vec3(.105,.075,.09);
        }
        float dist=length(cameraPosition-vWorld);
        float fog=1.-exp(-pow(dist*.0054,1.64));
        #ifdef NIGHT
        vec3 haze=mix(vec3(.11,.073,.3),vec3(.46,.28,.68),smoothstep(0.,115.,vWorld.y));
        #elif defined(DAWN)
        vec3 haze=mix(vec3(.4,.59,.71),vec3(1.,.87,.62),smoothstep(0.,96.,vWorld.y));
        #else
        vec3 haze=mix(vec3(.372,.358,.554),vec3(.965,.617,.561),smoothstep(10.,125.,vWorld.y));
        vec3 ray=normalize(vWorld-cameraPosition);
        haze+=vec3(.21,.128,.047)*smoothstep(.91,1.,dot(ray,normalize(vec3(.22,.115,-1.))));
        #endif
        gl_FragColor=vec4(mix(col,haze,fog),1.);
      }`
  });
}

export function createCity(scene,stage=0){
  const night=stage===1,dawn=stage===2;
  let state=32011+stage*521;
  const rand=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296);
  scene.fog=new T.FogExp2(night?0x44398c:dawn?0xaccad5:0xcf92a0,.0049);
  const sky=twilight(scene,rand,stage);
  scene.add(new T.HemisphereLight(night?0xb1d7ff:dawn?0xfff7dc:0xffe9e2,night?0x8867c4:0x768dcc,1.85));
  const sunlight=new T.DirectionalLight(night?0xa598ff:dawn?0xffd789:0xffb777,2.32);
  sunlight.position.set(42,38,-55);scene.add(sunlight);
  const rim=new T.DirectionalLight(night?0x6beaff:0xb2ddff,1.28);
  rim.position.set(-24,21,35);scene.add(rim);
  const geo=new T.BoxGeometry(1,1,1),material=cityMaterial(rand,stage),tmp=new T.Object3D();
  const blocks=[];
  for(let chunk=-1;chunk<=10;chunk++){
    const start=-144*chunk, batch=[];
    let offset=0;
    function box(x,y,z,w,h,d,mode=1,style=0,tint=rand(),rotation=0){
      tmp.position.set(x+offset,y,z);tmp.scale.set(w,h,d);tmp.rotation.z=rotation;tmp.updateMatrix();
      batch.push([tmp.matrix.clone(),new T.Color().setRGB(mode,style,tint)]);
    }
    // The avenue and parallel tracks are more than forty metres below play.
    box(0,-1,start-72,320,2,144,1,0,.03);
    for(const side of [-1,1]){
      for(let j=0;j<18;j++){
        const z=start-j*8,a=lane(-z),b=lane(8-z);
        for(const line of [2,11,17]){
          tmp.position.set(side*line+(a+b)/2,.09,z-4);tmp.rotation.set(0,-Math.atan2(b-a,8),0);
          tmp.scale.set(.15,.1,Math.hypot(8,b-a)+.09);tmp.updateMatrix();
          batch.push([tmp.matrix.clone(),new T.Color().setRGB(2,line===17?0:2,rand())]);
        }
      }
      tmp.rotation.set(0,0,0);
      for(let j=0;j<9;j++){
        const z=start-j*16;offset=lane(-z);
        box(side*6,.05,z,.12,.12,6,2,2);
        const x=side*(3+rand()*7);
        box(x,.41,z,1.64,.84,3.6);
        box(x,.57,z+side*1.83,1.6,.22,.14,2,side>0?1:0);
      }
      for(let layer=0;layer<4;layer++){
        const count=[5,4,3,3][layer],stride=144/count;
        for(let i=0;i<count;i++){
          const w=13+rand()*10+layer*4, d=stride*(.60+.34*rand());
          const near=23.5+layer*30+rand()*7;
          const x=side*(near+w/2), z=start-stride*(i+.5), front=z+d/2;
          offset=lane(-z);
          let h=(night?33:dawn?17:27)+rand()*38+layer*9;
          if(rand()<.22)h+=15+rand()*23;
          if(chunk===0&&side>0&&layer===0&&i>=2)h=36+rand()*17;
          const tint=rand(),style=Math.floor(rand()*4),light=Math.floor(rand()*4);
          box(x,h/2,z,w,h,d,0,style,tint);
          box(x,h+.26,z,w+.28,.55,d+.28,1,0,tint);
          if(layer>1){
            if(rand()<.5)box(x,h+7,z,.44,14,.44);
            continue;
          }
          const top=1+rand()*9;
          box(x-w*.075,h+top*.5,z,w*.63,top,d*.63,top>4?0:1,style,tint);
          if(rand()<.64){
            const m=6+rand()*14;
            box(x,h+top+m/2,z,.37,m,.37);
            box(x,h+top+m,z,.49,.54,.49,2,1);
            if(rand()<.24){
              box(x,h+top+m-3,z,15,.45,.47,1);
              box(x+2.5,h+top+m-1.5,z,7,.22,.25,1,0,.5,-.41);
              box(x+6,h+top+m-5,z,.09,4,.12);
              box(x+6,h+top+m-7,z,.6,.5,.6,2,2);
            }
          }
          for(let k=0;k<2;k++)box(x+w*.36,h+1.12,z+(k-.5)*5,2.6,2.25,3.5);
          // Roof strips, shadow rails, placards and illuminated edge details.
          if(rand()<.75){
            box(x,h-1.35,z,w+.14,.25,d+.14,2,light);
            box(x,h-1.91,z,w+.11,.33,d+.11,1,0,.25);
          }
          if(rand()<.6)box(side*(near-.08),h*.68,front-.7,.27,h*.53,.29,2,light);
          if(layer===0){
            for(let k=0;k<3;k++)box(side*(near-.23),h*.51,z+d*(k-1)*.39,.54,h*.98,.48,1,0,tint*.4);
            if(rand()<.62)box(side*(near+2.6),h-9,front+.35,3.7,14,.7,3,Math.floor(rand()*8));
            if(rand()<.52)box(side*(near-.61),h*.63,z-4,1.17,16,4,3,Math.floor(rand()*8));
          }
        }
      }
    }
    const buildings=new T.InstancedMesh(geo,material,batch.length);
    batch.forEach(([matrix,tag],i)=>{buildings.setMatrixAt(i,matrix);buildings.setColorAt(i,tag)});
    buildings.computeBoundingSphere();scene.add(buildings);blocks.push({z:start-72,buildings});
  }
  return function updateCity(camera,tSeconds){
    sky.position.copy(camera.position);
    for(const block of blocks){
      const dz=camera.position.z-block.z;
      block.buildings.visible=dz>-175&&dz<460;
    }
  };
}
