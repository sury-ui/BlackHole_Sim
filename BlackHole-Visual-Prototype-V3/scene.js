/* Visual-only prototype. No dynamical or relativistic physics is implemented.
 * WebGL directly renders a 3D ray/sphere intersection, textured 2D planes,
 * and a camera-facing ring. Each visual layer is independently controllable.
 */
(() => {
'use strict';
const $ = id => document.getElementById(id);
let canvas = $('scene');
let gl = canvas.getContext('webgl', {alpha:false, antialias:false, powerPreference:'high-performance', preserveDrawingBuffer:false});

const defaults = { thickness:86, radius:3.5, brightness:112, speed:60, pixel:3, grain:75, ringPower:84, sphere:true, disk:true, ring:true, stars:true, palette:0 };
const state = {...defaults};
const vertex = `
attribute vec2 position;
void main(){gl_Position=vec4(position,0.,1.);}
`;
const fragment = `
precision highp float;
uniform vec2 resolution;
uniform float time, pixel, thickness, radius, brightness, grain, ringPower, palette, displayScale;
uniform vec3 eye, cameraRight, cameraUp, forward;
uniform float showSphere, showDisk, showRing, showStars;
uniform sampler2D textureMap, skyMap;
const float PI=3.14159265359;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453123);}
float sphereHit(vec3 ro,vec3 rd){
  float b=dot(ro,rd), c=dot(ro,ro)-1.0, d=b*b-c;
  return d<0.0?1000.0:-b-sqrt(d);
}
vec3 ray(vec2 p){vec2 uv=(p-.5*resolution)/resolution.y;return normalize(forward+.92*(cameraRight*uv.x+cameraUp*uv.y));}
vec3 hotColor(float t) {
  vec3 c0=vec3(.22,.032,.010),c1=vec3(1.,.22,.023),c2=vec3(1.,.58,.18),c3=vec3(1.,.94,.72);
  if(palette>.5&&palette<1.5){c0=vec3(.24,.10,.013);c1=vec3(1.,.48,.055);c2=vec3(1.,.86,.38);c3=vec3(1.,.99,.88);}
  if(palette>1.5){c0=vec3(.09,.035,.25);c1=vec3(.37,.23,.86);c2=vec3(.59,.67,1.);c3=vec3(.84,.97,1.);}
  return mix(mix(c0,c1,smoothstep(.00,.45,t)),mix(c2,c3,smoothstep(.65,1.0,t)),smoothstep(.42,.69,t));
}
vec3 starfield(vec2 p){
  // The same pre-rasterized screen-space sky is used by the CPU fallback.
  // Sampling real pixels avoids subpixel star loss on reduced-DPR displays.
  vec3 sky=texture2D(skyMap,vec2(p.x/resolution.x,1.-p.y/resolution.y)).rgb;
  return mix(vec3(5.,5.,8.)/255.,sky,showStars);
}
void main(){
  vec2 p=gl_FragCoord.xy;
  vec2 pix=(floor(p/pixel)+.5)*pixel;
  vec3 rd=ray(p), rp=ray(pix);
  float exactHit = showSphere>.5?sphereHit(eye,rd):1000.;
  float hit = showSphere>.5?sphereHit(eye,rp):1000.;
  float noise=hash(floor(p/pixel)+vec2(24.7,18.1));
  vec3 col=starfield(p);
  float sphereRadius=resolution.y/.92/sqrt(dot(eye,eye)-1.);
  float screenRadius=length(p-.5*resolution);
  // Smooth orange-white hairline follows the projected spherical silhouette.
  // It is composited before foreground matter, so the disk still occludes it.
  if(exactHit<999.) col=vec3(0.);
  if(showSphere>.5){
    float limb=1.-smoothstep(.2*displayScale,.95*displayScale,abs(screenRadius-sphereRadius));
    col=mix(col,vec3(.91,.69,.49),limb*.88);
  }
  // Camera-facing 2D annulus: always lies in the observer's image plane.
  if(showRing>.5 && exactHit>999.){
    float rt=dot(-eye,forward)/dot(rp,forward);
    vec3 hp=eye+rp*rt;
    vec2 q=vec2(dot(hp,cameraRight),dot(hp,cameraUp));
    float r=length(pix-.5*resolution)/sphereRadius, a=atan(q.y,q.x);
    float warped=r+.017*sin(11.*a+time*.6)+.012*sin(23.*a-time*.35);
    // All ring emission is separated from the limb by a dark radial gap.
    float gap=smoothstep(sphereRadius*1.075+displayScale,sphereRadius*1.10+displayScale,screenRadius);
    float band=smoothstep(1.095,1.15,warped)*(1.-smoothstep(1.30,1.57,warped));
    float inner=exp(-pow((warped-1.155)/.052,2.));
    float outer=exp(-pow((warped-1.325)/.15,2.))*.45;
    vec2 uv=vec2(a/6.2831853+.5-time*.015,warped*1.6);
    vec4 tex=texture2D(textureMap,uv);
    float arc=.58+.42*(.5+.5*sin(a+0.65));
    float fleck=mix(.88,.21+.99*noise,grain);
    float i=(band*(.32+.8*tex.r)+.5*inner+.16*outer)*arc*fleck*ringPower*gap;
    col+=hotColor(clamp(.41+.48*inner+.27*tex.g,0.,1.))*i;
  }
  // Thirteen independently offset 2D sheets make the flat textured disk thick.
  // Ray/plane intersections are compared against the true sphere depth.
  vec3 sum=vec3(0.); float density=0.;
  if(showDisk>.5 && abs(rp.y)>.00009){
    for(int j=0;j<13;j++){
      float layer=(float(j)-6.0)/6.0;
      float h=layer*(.016+thickness*.94);
      float t=(h-eye.y)/rp.y;
      if(t>0. && t<hit){
        vec3 pt=eye+rp*t;
        vec2 xz=pt.xz;
        float r=length(xz);
        float a=atan(xz.y,xz.x);
        float bulge=.68+.32*sin(clamp((r-1.0)/(radius-1.0),0.,1.)*PI);
        float layerWeight=exp(-pow(layer/(.67*bulge),2.0)*1.35);
        float innerRadius=1.09+.16*abs(layer);
        float rim=radius*(1.-.18*abs(layer));
        float edge=smoothstep(innerRadius,innerRadius+.11,r)*(1.-smoothstep(rim*.79,rim,r));
        if(edge>.003){
          float diffTime=time*(.34+1.26/pow(max(r,1.),1.22));
          float angle=a-diffTime+(layer*.18);
          vec2 rotated=vec2(cos(angle),sin(angle))*r/radius*.48+.5;
          // The texture encodes fine grain and large-scale nonuniform eddies.
          vec4 tex=texture2D(textureMap,rotated);
          float spiral=.5+.5*sin(r*16.0+4.0*angle+2.8*tex.g+layer*2.);
          float streak=pow(spiral,3.);
          float radial=pow(1.-clamp((r-innerRadius)/(rim-innerRadius),0.,1.),.72);
          float turbulent=pow(max(.04,tex.r),1.6);
          float structure=(.13+1.05*turbulent)*(.45+.80*streak);
          float particles=mix(1.,.12+1.47*pow(hash(floor(p/pixel)+vec2(float(j)*23.31,9.)),1.35),grain*.83);
          float emission=edge*layerWeight*structure*particles*(.29+radial*.82);
          float beam=.60+.68*(.5-.5*dot(normalize(xz),normalize(vec2(cameraRight.x,cameraRight.z))));
          float temperature=clamp(.19+.48*radial+.26*tex.g+.12*streak,0.,1.);
          sum+=hotColor(temperature)*emission*beam;
          density+=emission;
        }
      }
    }
    float strength=brightness*1.88;
    // Additive emission with gentle, film-like saturation, not heavy bloom.
    vec3 emission=1.-exp(-sum*strength);
    col=col*(1.-min(.65,density*.15))+emission;
  }
  // Slightly grainy display; do not contaminate the pitch-black center.
  float l=max(col.r,max(col.g,col.b));
  col*=mix(1.,.93+.14*noise,grain*smoothstep(.03,.18,l));
  col=clamp(col,0.,1.);
  gl_FragColor=vec4(col,1.);
}
`;
function compile(type, code) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, code); gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
  return shader;
}
let program, f, v3, uniforms, skyTexture;
if(gl) {
try {
  program=gl.createProgram();
  gl.attachShader(program,compile(gl.VERTEX_SHADER,vertex));
  gl.attachShader(program,compile(gl.FRAGMENT_SHADER,fragment));
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
} catch(e){console.error(e);const replacement=canvas.cloneNode();canvas.replaceWith(replacement);canvas=replacement;gl=null;}
}
if(gl){
gl.useProgram(program);
const vertices=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,vertices);
gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
const pos=gl.getAttribLocation(program,'position'); gl.enableVertexAttribArray(pos);gl.vertexAttribPointer(pos,2,gl.FLOAT,false,0,0);
uniforms={};
['resolution','displayScale','time','pixel','thickness','radius','brightness','grain','ringPower','palette','eye','cameraRight','cameraUp','forward','showSphere','showDisk','showRing','showStars','textureMap','skyMap'].forEach(n=>uniforms[n]=gl.getUniformLocation(program,n));
f=(n,v)=>gl.uniform1f(uniforms[n],v);
v3=(n,v)=>gl.uniform3fv(uniforms[n],v);
// Original procedurally generated pixel texture: structured noise with turbulent filaments.
const texSize=512, data=new Uint8Array(texSize*texSize*4);
function rand(x,y) {let n=Math.imul(x,374761393)+Math.imul(y,668265263);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295;}
function valueNoise(x,y) {const ix=Math.floor(x),iy=Math.floor(y);let a=x-ix,b=y-iy;a=a*a*(3-2*a);b=b*b*(3-2*b);return (rand(ix,iy)*(1-a)+rand(ix+1,iy)*a)*(1-b)+(rand(ix,iy+1)*(1-a)+rand(ix+1,iy+1)*a)*b;}
for(let y=0;y<texSize;y++)for(let x=0;x<texSize;x++){
  const u=(x+.5)/texSize*2-1,v=(y+.5)/texSize*2-1,r=Math.hypot(u,v),a=Math.atan2(v,u);
  const warp=3*valueNoise(u*6+12,v*6+9);
  const coarse=valueNoise(u*10+warp,v*10-warp);
  const turbulence=.43*coarse+.30*valueNoise(u*24+warp,v*24)+.17*valueNoise(u*62,v*62)+.10*rand(x,y);
  const filament=.5+.5*Math.sin(r*112+Math.sin(a*4+warp)*3+warp*4);
  const bulk=.5+.5*Math.sin(a*3+r*20+coarse*5);
  const flecks=.25+.75*Math.pow(rand(x+190,y+20),.75);
  const intensity=Math.min(1,Math.max(0,(.15+.72*turbulence+.18*filament+.12*bulk)*flecks));
  const idx=(y*texSize+x)*4;
  data[idx]=Math.round(intensity*255);data[idx+1]=Math.round(turbulence*255);data[idx+2]=Math.round(filament*255);data[idx+3]=255;
}
const texture=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);
gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,texSize,texSize,0,gl.RGBA,gl.UNSIGNED_BYTE,data);
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.REPEAT);gl.uniform1i(uniforms.textureMap,0);
skyTexture=gl.createTexture();gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,skyTexture);
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
gl.uniform1i(uniforms.skyMap,1);gl.activeTexture(gl.TEXTURE0);
}
const rad=Math.PI/180,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
let azimuth=0,elevation=16*rad,distance=8.05,targetAz=azimuth,targetEl=elevation,targetDist=distance,paused=false,t=0,last=performance.now(),needsRender=true,drag=null;
const norm=v=>{const l=Math.hypot(...v);return v.map(x=>x/l);};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];

// CPU renderer: perspective-project pixels on thirteen textured 2D sheets,
// with analytic ray/sphere depth testing and a camera billboard. This is
// used when the browser cannot create a hardware-accelerated WebGL context.
const ctx=gl?null:canvas.getContext('2d',{alpha:false});
const cpuBack=document.createElement('canvas'),cpuFront=document.createElement('canvas');
const bc=cpuBack.getContext('2d'),fc=cpuFront.getContext('2d');
let backData,frontData,sw=0,sh=0;
let seed=62617;
function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
const particleCount=80000,particles=new Float32Array(particleCount*7);
for(let i=0;i<particleCount;i++){
  const q=random(),layer=Math.round((random()+random()+random()-1.5)*4)/6;
  // Radial bias toward inner material, with fine grain over the whole sheet.
  const r=q<.29?random()*.32:Math.pow(random(),.81);
  const a=random()*Math.PI*2;
  const strength=.18+.82*Math.pow(random(),1.65);
  const ix=i*7;particles[ix]=r;particles[ix+1]=a;particles[ix+2]=layer;particles[ix+3]=strength;particles[ix+4]=random();particles[ix+5]=random();particles[ix+6]=random();
}
const ringPoints=new Float32Array(7500*4);
for(let i=0;i<ringPoints.length;i+=4){ringPoints[i]=random()*Math.PI*2;ringPoints[i+1]=Math.pow(random(),1.7);ringPoints[i+2]=random();ringPoints[i+3]=random();}
// Stable, equal-area background. Each quadrant has exactly the same number
// of cells, and every cell contains a visible (at least one raster pixel) star.
function starHash(x,y,k){
  let n=Math.imul(x,374761393)+Math.imul(y,668265263)+Math.imul(k,1446647);
  n=Math.imul(n^(n>>>13),1274126177);
  return ((n^(n>>>16))>>>0)/4294967295;
}
const skyCanvas=document.createElement('canvas');
const skyCtx=skyCanvas.getContext('2d');
function makeStarfield(W,H,scale){
  const cols=Math.max(2,2*Math.round(W/(68*scale*2)));
  const rows=Math.max(2,2*Math.round(H/(68*scale*2)));
  const data=new Uint8ClampedArray(W*H*4);
  for(let i=0;i<data.length;i+=4){data[i]=5;data[i+1]=5;data[i+2]=8;data[i+3]=255;}
  for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
    const x=Math.floor((col+.10+.80*starHash(col,row,1))*W/cols);
    const y=Math.floor((row+.10+.80*starHash(col,row,2))*H/rows);
    // Redistribute the same brightness/size histogram across quadrants;
    // independently jittered positions and tint prevent a mirrored pattern.
    const halfCols=cols/2,halfRows=rows/2,perQuadrant=halfCols*halfRows;
    const quadrant=(row>=halfRows?2:0)+(col>=halfCols?1:0);
    const local=(row%halfRows)*halfCols+col%halfCols;
    const styleIndex=(local+Math.floor(perQuadrant*quadrant/4))%perQuadrant;
    const type=starHash(styleIndex,0,3);
    const light=Math.round(79+115*Math.pow(starHash(styleIndex,0,4),.85)+(type>.91?40:0));
    const tint=starHash(col,row,5), size=Math.max(1,Math.round(scale*(type>.91?2.35:type>.65?1.65:.85)));
    const r=Math.round(light*(.82+.18*tint)),g=Math.round(light*(.88+.10*tint)),b=Math.min(255,Math.round(light*(1.03-.08*tint)));
    const x0=Math.max(Math.ceil(col*W/cols),Math.min(x,Math.floor((col+1)*W/cols)-size));
    const y0=Math.max(Math.ceil(row*H/rows),Math.min(y,Math.floor((row+1)*H/rows)-size));
    for(let dy=0;dy<size;dy++)for(let dx=0;dx<size;dx++){
      if(x0+dx>=W||y0+dy>=H)continue;
      const i=((y0+dy)*W+x0+dx)*4;
      data[i]=r;data[i+1]=g;data[i+2]=b;
    }
  }
  return {data,cols,rows,width:W,height:H};
}
function updateSky(W,H,scale){
  const sky=makeStarfield(W,H,scale);
  if(gl){
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,skyTexture);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,W,H,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(sky.data.buffer));
    gl.activeTexture(gl.TEXTURE0);
  }else{
    skyCanvas.width=W;skyCanvas.height=H;
    const im=skyCtx.createImageData(W,H);im.data.set(sky.data);skyCtx.putImageData(im,0,0);
  }
}
const paletteStops=[
[[58,9,3],[181,39,7],[245,88,15],[255,158,43],[255,239,190]],
[[57,20,3],[167,70,8],[243,151,32],[255,220,107],[255,251,216]],
[[25,12,64],[67,41,160],[114,110,240],[172,193,255],[222,250,255]]];
const palettes=paletteStops.map(stops=>Array.from({length:256},(_,i)=>{let x=i/255*4,k=Math.min(3,Math.floor(x)),a=x-k;return stops[k].map((n,j)=>n+(stops[k+1][j]-n)*a);}));
function drawSoftware(dist,forward,right,up){
  if(!ctx)return;
  const W=canvas.width,H=canvas.height,px=Math.max(1,Math.round(state.pixel*dpr));
  const w=Math.ceil(W/px),h=Math.ceil(H/px);
  if(w!==sw||h!==sh){sw=w;sh=h;cpuBack.width=cpuFront.width=w;cpuBack.height=cpuFront.height=h;backData=bc.createImageData(w,h);frontData=fc.createImageData(w,h);}
  const back=backData.data,front=frontData.data;
  back.fill(0);front.fill(0);
  const centerX=w/2,centerY=h/2,focus=H/.92/px,shadow=focus/Math.sqrt(dist*dist-1),shadowSq=shadow*shadow;
  const cosA=Math.cos(azimuth),sinA=Math.sin(azimuth),cosE=Math.cos(elevation),sinE=Math.sin(elevation);
  const pal=palettes[state.palette],gain=state.brightness/100,grain=state.grain/100,thick=state.thickness/100;
  // Tone-mapped additive pixel raster; no sprite filtering or blur.
  function plot(buffer,x,y,c,amount){
    const ix=x|0,iy=y|0;
    if(ix<0||ix>=w||iy<0||iy>=h||amount<=.008)return;
    const at=(iy*w+ix)*4;
    buffer[at]+=c[0]*amount;buffer[at+1]+=c[1]*amount;buffer[at+2]+=c[2]*amount;buffer[at+3]=255;
  }
  ctx.fillStyle='#050508';ctx.fillRect(0,0,W,H);
  if(state.stars)ctx.drawImage(skyCanvas,0,0);
  if(state.ring&&state.ringPower){
    for(let i=0;i<ringPoints.length;i+=4){
      const a=ringPoints[i]+t*.08, q=ringPoints[i+1], r=shadow*(1.10+.32*q+Math.sin(a*11.+t*.35)*.013);
      const x=centerX+Math.cos(a)*r,y=centerY-Math.sin(a)*r;
      // Keep entire square raster cells out of the gap, at every zoom.
      const cellRadius=Math.hypot(Math.floor(x)+.5-centerX,Math.floor(y)+.5-centerY);
      if(cellRadius<shadow*1.075+.71+dpr/px)continue;
      const arc=.42+.58*(.5+.5*Math.sin(a+.45));
      const temp=clamp(1.0-q*.62+ringPoints[i+2]*.1,0,1);
      const intensity=(.12+.45*ringPoints[i+3])*(1.-q*.76)*arc*state.ringPower/100*(1.-grain*.28+ringPoints[i+2]*grain*.6);
      plot(back,x,y,pal[Math.round(temp*255)],intensity);
    }
  }
  if(state.disk){
    const R=state.radius;
    for(let i=0;i<particles.length;i+=7){
      const rr=particles[i],layer=particles[i+2],rand=particles[i+3],flicker=particles[i+4],flake=particles[i+5];
      const bulge=.68+.32*Math.sin(rr*Math.PI);
      const outer=R*(1-.17*Math.abs(layer)),r=1.105+.12*Math.abs(layer)+(outer-1.105)*rr;
      const a=particles[i+1]+t*(.28+1.15/Math.pow(r,1.22));
      const ca=Math.cos(a),sa=Math.sin(a);
      const spiral=.5+.5*Math.sin(r*17.5+particles[i+1]*4.2+2.2*Math.sin(particles[i+1]*3.1+rr*8)+layer*2.);
      const band=.26+.74*Math.pow(spiral,2.1);
      const cloud=.50+.5*Math.sin(particles[i+1]*5.2+rr*13.5+layer*3.0);
      const radial=1-rr,edge=Math.min(1,radial*5.5);
      const h3=layer*(.012+thick*.96)*bulge+thick*.14*Math.sin(a*6+r*4+layer*3)+thick*(flake-.5)*.10;
      const wx=Math.cos(a)*r,wz=Math.sin(a)*r;
      // Rotate into camera space, then perspective-project the 2D sheet.
      const u=wx*cosA-wz*sinA,z=wx*sinA+wz*cosA;
      const camY=h3*cosE-z*sinE,dep=dist-(h3*sinE+z*cosE);
      if(dep<.05)continue;
      const dx=u*focus/dep,dy=-camY*focus/dep;
      const x=centerX+dx,y=centerY+dy;
      let buffer=back;
      if(state.sphere&&dx*dx+dy*dy<shadowSq+1.5){
        const A=1+(dx*dx+dy*dy)/(focus*focus);
        const D=dist*dist-A*(dist*dist-1);
        if(D>0&&dep<(dist-Math.sqrt(D))/A)buffer=front;
      }
      const beam=.60+.68*(.5-.5*ca);
      const layerWeight=1-.58*Math.abs(layer);
      const heat=clamp(.065+radial*.54+.18*band+.09*cloud+.10*flake,0,1);
      const amount=rand*(.24+.68*band)*(.45+.55*cloud)*(.35+.65*Math.pow(radial,.61))*edge*beam*layerWeight*gain*(.75+grain*(flicker-.36))*1.25;
      const c=pal[Math.round(heat*255)];
      plot(buffer,x,y,c,amount);
      if(particles[i+6]>.975)plot(buffer,x+1,y,c,amount*.62);
    }
  }
  // Put the far sheets and ring behind a smooth perspective sphere; then
  // composite only samples that passed the geometric near-surface test.
  bc.putImageData(backData,0,0);fc.putImageData(frontData,0,0);
  ctx.imageSmoothingEnabled=false;ctx.globalCompositeOperation='lighter';ctx.drawImage(cpuBack,0,0,W,H);ctx.globalCompositeOperation='source-over';
  if(state.sphere){
    ctx.fillStyle='#000';ctx.beginPath();ctx.arc(W/2,H/2,H/.92/Math.sqrt(dist*dist-1),0,2*Math.PI);ctx.fill();
    ctx.strokeStyle='rgba(232,176,125,.88)';ctx.lineWidth=Math.max(.8,dpr);ctx.stroke();
  }
  ctx.globalCompositeOperation='lighter';ctx.drawImage(cpuFront,0,0,W,H);ctx.globalCompositeOperation='source-over';
}

let dpr=1, lastDraw=0;
function resize(){
  const rect=canvas.getBoundingClientRect();
  dpr=Math.min(window.devicePixelRatio||1,1.35,Math.sqrt(1250000/Math.max(1,rect.width*rect.height)));
  canvas.width=Math.max(1,Math.round(rect.width*dpr));canvas.height=Math.max(1,Math.round(rect.height*dpr));
  if(gl)gl.viewport(0,0,canvas.width,canvas.height);
  updateSky(canvas.width,canvas.height,dpr);needsRender=true;
}
new ResizeObserver(resize).observe(canvas);resize();
function render(now){
  const dt=Math.min(.05,(now-last)/1000);last=now;
  if(!paused&&state.speed>0){t+=dt*state.speed/100;needsRender=true;}
  const smoothing=1-Math.exp(-dt*13);
  const moving=Math.abs(targetAz-azimuth)+Math.abs(targetEl-elevation)+Math.abs(targetDist-distance)>.0001;
  if(moving){azimuth+=(targetAz-azimuth)*smoothing;elevation+=(targetEl-elevation)*smoothing;distance+=(targetDist-distance)*smoothing;needsRender=true;}
  if(needsRender&&(gl||now-lastDraw>32)){
    lastDraw=now;
    const aspect=canvas.width/canvas.height, autoDistance=distance*Math.max(1,1.15/aspect);
    const eye=[Math.sin(azimuth)*Math.cos(elevation)*autoDistance,Math.sin(elevation)*autoDistance,Math.cos(azimuth)*Math.cos(elevation)*autoDistance];
    const forward=norm(eye.map(x=>-x)),right=norm(cross(forward,[0,1,0])),up=cross(right,forward);
    if(gl){
    gl.uniform2f(uniforms.resolution,canvas.width,canvas.height);f('displayScale',dpr);v3('eye',eye);v3('cameraRight',right);v3('cameraUp',up);v3('forward',forward);
    f('time',t);f('pixel',Math.max(1,state.pixel*dpr));f('thickness',state.thickness/100);f('radius',state.radius);f('brightness',state.brightness/100);f('grain',state.grain/100);f('ringPower',state.ringPower/100);f('palette',state.palette);
    f('showSphere',+state.sphere);f('showDisk',+state.disk);f('showRing',+state.ring);f('showStars',+state.stars);
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    }else drawSoftware(autoDistance,forward,right,up);
    needsRender=false;
    $('az').textContent=String(Math.round((azimuth/rad%360+360)%360)%360).padStart(3,'0')+'°';
    $('el').textContent=(elevation<0?'−':'')+String(Math.round(Math.abs(elevation/rad))).padStart(3,'0')+'°';
  }
  requestAnimationFrame(render);
}
requestAnimationFrame(render);
const ranges=['thickness','radius','brightness','speed','pixel','grain','ringPower'];
const checks=['sphere','disk','ring','stars'];
function syncControl(id){
  const el=$(id);
  if(ranges.includes(id)){
    el.value=state[id];el.style.setProperty('--progress',100*(state[id]-Number(el.min))/(Number(el.max)-Number(el.min))+'%');
    $(id+'Val').textContent=id==='radius'?state[id].toFixed(2)+' R':id==='pixel'?state[id]+' px':id==='speed'?(state[id]/100).toFixed(2)+'×':state[id]+'%';
  }else el.checked=state[id];
}
ranges.forEach(id=>{syncControl(id);$(id).addEventListener('input',()=>{state[id]=Number($(id).value);syncControl(id);needsRender=true;});});
checks.forEach(id=>{syncControl(id);$(id).addEventListener('change',()=>{state[id]=$(id).checked;needsRender=true;});});
function syncPalettes(){document.querySelectorAll('[data-palette]').forEach(b=>{const active=+b.dataset.palette===state.palette;b.classList.toggle('selected',active);b.setAttribute('aria-pressed',active);});}
document.querySelectorAll('[data-palette]').forEach(b=>b.addEventListener('click',()=>{state.palette=+b.dataset.palette;syncPalettes();needsRender=true;}));
function cameraPreset(name){
  targetAz=azimuth;targetEl=(name==='edge'?0.55:name==='top'?89.4:16)*rad;targetDist=8.05;
  document.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('selected',b.dataset.view===name));needsRender=true;
}
function customView(){document.querySelectorAll('[data-view]').forEach(b=>b.classList.remove('selected'));}
document.querySelectorAll('[data-view]').forEach(b=>b.addEventListener('click',()=>cameraPreset(b.dataset.view)));
canvas.addEventListener('pointerdown',e=>{if(e.button!==0)return;canvas.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,id:e.pointerId};});
canvas.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;targetAz-=(e.clientX-drag.x)*.007;targetEl=clamp(targetEl+(e.clientY-drag.y)*.006,-89.5*rad,89.5*rad);drag.x=e.clientX;drag.y=e.clientY;customView();needsRender=true;});
for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,()=>drag=null);
canvas.addEventListener('wheel',e=>{e.preventDefault();targetDist=clamp(targetDist*Math.exp(e.deltaY*.001),3.8,19);customView();needsRender=true;},{passive:false});
canvas.addEventListener('keydown',e=>{let key=e.key;if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','=','-'].includes(key)){e.preventDefault();if(key==='ArrowLeft')targetAz+=.15;if(key==='ArrowRight')targetAz-=.15;if(key==='ArrowUp')targetEl=clamp(targetEl+.1,-89.5*rad,89.5*rad);if(key==='ArrowDown')targetEl=clamp(targetEl-.1,-89.5*rad,89.5*rad);if(key==='+'||key==='=')targetDist=clamp(targetDist*.9,3.8,19);if(key==='-')targetDist=clamp(targetDist*1.1,3.8,19);customView();needsRender=true;}});
$('pause').addEventListener('click',()=>{paused=!paused;$('pause').setAttribute('aria-pressed',paused);$('pause').querySelector('span').textContent=paused?'Resume':'Pause';$('pause').title=paused?'Resume animation':'Pause animation';$('pause').querySelector('path').setAttribute('d',paused?'M8 5l11 7-11 7z':'M9 5v14M15 5v14');$('viewport').classList.toggle('paused',paused);$('status').textContent=paused?'Animation paused':'Live rendering';needsRender=true;});
$('reset').addEventListener('click',()=>{Object.assign(state,defaults);[...ranges,...checks].forEach(syncControl);syncPalettes();targetAz=0;cameraPreset('perspective');targetAz=0;t=0;if(paused)$('pause').click();needsRender=true;});
$('panelToggle').addEventListener('click',()=>{const hidden=$('workspace').classList.toggle('panel-hidden');$('panelToggle').setAttribute('aria-expanded',!hidden);});
$('fullscreen').addEventListener('click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch(e){console.warn('Fullscreen unavailable',e);}});
document.addEventListener('fullscreenchange',()=>{$('fullscreen').querySelector('span').textContent=document.fullscreenElement?'Exit fullscreen':'Fullscreen';resize();});
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();$('error').hidden=false;$('error').querySelector('h2').textContent='Graphics context lost';$('error').querySelector('p').textContent='Reload the page to restart the visual simulation.';});
})();
