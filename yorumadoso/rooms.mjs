import * as THREE from './vendor/three.module.min.js';
import { drawRoom } from './furniture.mjs';

export const lamps = ['#ffc455', '#58d6ff', '#ff77aa', '#54ecb4'];
const walls = ['#bd4920', '#125cca', '#c72b69', '#0b9169'];
const tops = ['#8d2926', '#122d82', '#8a174c', '#0a5a58'];
const floors = ['#ffad3d', '#278ff1', '#ff76a0', '#4de4ae'];

function createAtlas() {
  const atlas = document.createElement('canvas');
  atlas.width = 192;
  atlas.height = 144;
  const ctx = atlas.getContext('2d');
  for (let layer = 0; layer < 3; layer++)
    for (let i = 0; i < 4; i++) {
      ctx.setTransform(1, 0, 0, 1, 48 * i, 48 * layer);
      drawRoom(ctx, i, layer);
    }
  return atlas;
}

// Every room is a solid box with an apparent interior behind the front face.
// Project the camera ray through the pane into the unit room. The far slab
// intersection picks the visible wall. Test each furniture layer against it.
const vertexShader = `
  varying vec2 pane;
  varying vec3 eye;
  varying vec3 normalLocal;
  attribute vec3 roomState;
  varying vec3 state;
  void main(){
    vec4 p = instanceMatrix*vec4(position,1.);
    eye = cameraPosition-p.xyz;
    pane = uv;
    normalLocal = normal;
    state = roomState;
    gl_Position=projectionMatrix*viewMatrix*p;
  }`;
const fragmentShader = `
  varying vec2 pane;
  varying vec3 eye;
  varying vec3 normalLocal;
  varying vec3 state;
  uniform sampler2D atlas;
  uniform vec3 lamps[4],walls[4],tops[4],floors[4];
  uniform float distanceScale;
  vec4 sprite(vec2 p,float layer){
    vec2 pix = clamp(floor(vec2(p.x,1.-p.y)*48.),0.,47.)+.5;
    return texture2D(atlas,(vec2(state.x,layer)*48.+pix)/vec2(192.,144.));
  }
  vec3 interior(vec2 p,int k){
    // A virtual close-up lens increases parallax in the small windows.
    vec2 d = (p-.5)*.27 - eye.xy/eye.z*distanceScale;
    vec2 wallHit = (step(0.,d)-p)/(d+vec2(0.000001));
    float t = min(1.,min(wallHit.x,wallHit.y));
    vec2 q = p+d*t;
    vec3 col;
    if(t>.99998) col=sprite(q,0.).rgb;
    else {
      bool side = wallHit.x < wallHit.y;
      col=side ? walls[k] * (d.x>0.?1.08:.84) : (d.y>0.?tops[k]:floors[k]);
      col*=.71+.45*t;
      if(side && q.y<.06)col*=.53;
      if(!side && d.y<0. && (fract(q.x*6.)<.034 || fract(t*4.)<.048))col*=.8;
      if(t>.95)col*=.68;
    }
    if(t>.59){
      vec4 layer=sprite(p+d*.59,1.);
      col=mix(col,layer.rgb,layer.a);
    }
    if(t>.245){
      vec4 layer=sprite(p+d*.245,2.);
      col=mix(col,layer.rgb,layer.a);
    }
    float edge=min(min(p.x,1.-p.x),min(p.y,1.-p.y));
    col*=.79+.21*smoothstep(0.,.12,edge);
    float shine = p.x-.41*p.y+.17*eye.x/eye.z;
    if((shine>0. && shine<.09) || (shine>.12 && shine<.15))col+=vec3(.075,.065,.055);
    return col;
  }
  void main(){
    int k=int(state.x+.5);
    vec3 light=lamps[k], col;
    float edge = min(min(pane.x,1.-pane.x),min(pane.y,1.-pane.y));
    if(normalLocal.z<.5){
      // Steel siding and a louver on the exterior of the room in close-up.
      bool roof=abs(normalLocal.y)>.5;
      vec2 tile=floor(pane*48.);
      float value=normalLocal.y>.5?.68:(normalLocal.y<-.5?.21:.42);
      col=vec3(.065,.07,.15)+value*light*.84;
      if(edge<.065 || mod(tile.y,12.)<1.)col*=.62;
      if(edge<.018)col=light*.7;
      if(!roof && tile.x>13. && tile.x<34. && tile.y>13. && tile.y<32.){
        col=light*.27;
        if(tile.x>15. && tile.x<32. && mod(tile.y,3.)<2.)col*=.38;
      }
      if(edge>.025 && edge<.065 && max(min(pane.x,1.-pane.x),min(pane.y,1.-pane.y))<.068)col=light*.85;
    }
    else if(edge<.011)col=mix(light*.52,vec3(1.),state.y);
    else if(edge<.052){
      float shade=pane.y>.948?1.12:(pane.y<.052?.67:(pane.x<.052?1.:.8));
      col=mix(light*shade,vec3(1.,.97,.88),state.y*.55);
    }else if(edge<.077)col=light*.28;
    else col=interior((pane-.077)/.846,k);
    gl_FragColor=vec4(mix(col,vec3(1.,.97,.83),state.z),1.);
  }`;
const vecs = (values) => ({ value: values.map((v) => new THREE.Vector3(...rgb(v).map((c) => c / 255))) });
function rgb(hex) {
  return hex
    .slice(1)
    .match(/../g)
    .map((v) => parseInt(v, 16));
}

export class RoomView {
  constructor() {
    this.atlas = createAtlas();
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, premultipliedAlpha: true });
    if (!gl) {
      this.software = new Painter(this.atlas);
      return;
    }
    this.gpu = new THREE.WebGLRenderer({ canvas, context: gl, alpha: true, antialias: false });
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.05, 80);
    const atlas = new THREE.CanvasTexture(this.atlas);
    atlas.minFilter = atlas.magFilter = THREE.NearestFilter;
    atlas.generateMipmaps = false;
    atlas.flipY = false;
    const geo = new THREE.BoxGeometry(1, 1, 0.7);
    geo.translate(0, 0, -0.35);
    this.state = new THREE.InstancedBufferAttribute(new Float32Array(84 * 3), 3);
    geo.setAttribute('roomState', this.state);
    this.material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: {
        atlas: { value: atlas },
        lamps: vecs(lamps),
        walls: vecs(walls),
        tops: vecs(tops),
        floors: vecs(floors),
        distanceScale: { value: 0.5 },
      },
    });
    this.mesh = new THREE.InstancedMesh(geo, this.material, 84);
    this.mesh.frustumCulled = false;
    this.scene.add(this.mesh);
    this.matrix = new THREE.Matrix4();
    this.gpu.setClearColor(0, 0);
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.software = new Painter(this.atlas);
    });
    canvas.addEventListener('webglcontextrestored', () => {
      this.software = null;
    });
  }

  render(out, rooms, w, h, lookX, lookY, zoom = false) {
    if (this.software) {
      this.software.render(out, rooms, w, h, lookX, lookY, zoom);
      return;
    }
    const gpu = this.gpu,
      cam = this.camera;
    const pw = out.width,
      ph = out.height;
    const surface = gpu.domElement;
    if (surface.width < pw || surface.height < ph)
      gpu.setSize(Math.max(pw, surface.width), Math.max(ph, surface.height), false);
    gpu.setViewport(0, 0, pw, ph);
    const z = zoom ? 3.15 : 19;
    // Shift the lens so the front of each window stays locked to the grid.
    const cx = lookX * (zoom ? 1.58 : 4.1),
      cy = lookY * (zoom ? 1.36 : 3.6);
    cam.position.set(cx, cy, z);
    if (zoom) {
      cam.clearViewOffset();
      cam.aspect = 1;
      cam.fov = (2 * Math.atan(0.634 / z) * 180) / Math.PI;
      cam.lookAt(0, 0, -0.12);
      cam.updateProjectionMatrix();
    } else {
      cam.quaternion.identity();
      cam.fov = (2 * Math.atan(h / (2 * z)) * 180) / Math.PI;
      cam.setViewOffset(w, h, -cx, cy, w, h);
    }
    this.material.uniforms.distanceScale.value = zoom ? 0.72 : 0.48;
    let i = 0;
    for (const p of rooms) {
      const size = (p.active ? 0.992 : 0.976) * (p.scale ?? 1);
      this.matrix.makeScale(size, size, 1).setPosition(p.x + 0.5 - w * 0.5, h * 0.5 - p.y - 0.5, 0);
      this.mesh.setMatrixAt(i, this.matrix);
      this.state.setXYZ(i++, p.c, p.active ? 1 : 0, p.flash || 0);
    }
    this.mesh.count = i;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.state.needsUpdate = true;
    gpu.render(this.scene, cam);
    const ctx = out.getContext('2d');
    ctx.clearRect(0, 0, pw, ph);
    ctx.drawImage(surface, 0, surface.height - ph, pw, ph, 0, 0, pw, ph);
  }
}

// Fallback for browsers without WebGL 2. Project each depth plane onto the
// window with the same perspective equation, clipping the wall silhouettes.
class Painter {
  constructor(atlas) {
    this.atlas = atlas;
  }
  render(canvas, rooms, w, h, lookX, lookY, zoom) {
    const ctx = canvas.getContext('2d'),
      unit = canvas.width / w;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = false;
    const box = (x, y, s, c) => {
      ctx.fillStyle = c;
      ctx.fillRect(x, y, s, s);
    };
    for (const p of rooms) {
      const k = p.c,
        size = (p.active ? 0.992 : 0.976) * (p.scale ?? 1);
      const d = zoom ? 0.72 / 3.15 : 0.48 / 19;
      const dx = (lookX * (zoom ? 1.2 : 4.1) - p.x - 0.5 + w * 0.5) * d;
      const dy = (-lookY * (zoom ? 1.05 : 3.6) - p.y - 0.5 + h * 0.5) * d;
      ctx.save();
      ctx.translate((p.x + 0.5) * unit, (p.y + 0.5) * unit);
      ctx.scale(unit * size, unit * size);
      box(-0.5, -0.5, 1, p.active ? '#fff3d6' : lamps[k]);
      box(-0.448, -0.448, 0.896, '#281730');
      ctx.scale(0.846, 0.846);
      ctx.beginPath();
      ctx.rect(-0.5, -0.5, 1, 1);
      ctx.clip();
      box(-0.5, -0.5, 1, walls[k]);
      const depth = 0.27 + size * d;
      for (let j of [-1, 1]) {
        const y = (0.5 * j + dy) / (1 + depth);
        ctx.fillStyle = j > 0 ? floors[k] : tops[k];
        ctx.beginPath();
        ctx.moveTo(-0.5, 0.5 * j);
        ctx.lineTo(0.5, 0.5 * j);
        ctx.lineTo((0.5 + dx) / (1 + depth), y);
        ctx.lineTo((-0.5 + dx) / (1 + depth), y);
        ctx.closePath();
        ctx.fill();
      }
      for (const [i, t] of [1, 0.59, 0.245].entries()) {
        const s = 1 / (1 + depth * t);
        ctx.drawImage(this.atlas, 48 * k, 48 * i, 48, 48, (dx * t - 0.5) * s, (dy * t - 0.5) * s, s, s);
      }
      if (p.flash) {
        ctx.globalAlpha = p.flash;
        box(-0.5, -0.5, 1, '#ffffed');
      }
      ctx.restore();
    }
  }
}
