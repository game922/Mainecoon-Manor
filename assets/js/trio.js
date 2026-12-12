/* Maine Coon Manor: living hero.
   The still photo is drawn with WebGL and gently "liquified" in real time, so each kitten
   behaves like a small animal instead of a looping clip:
     eyes glance first  ->  head follows a beat later  ->  body leans last (only if the cursor is far to the side)
   plus blinking, breathing, ear flicks, tail sway and little glances at their siblings.
   Every movement is a damped spring, so nothing ever jumps from one frame to another.
   Click / tap a kitten and it perks up. No video is needed any more.
   Fallbacks: no WebGL -> the plain photo. Reduced motion -> no ambient motion, cursor following stays. */
(function(){
var c=document.getElementById('trio');if(!c)return;
var POSTER='/assets/img/hero-trio.webp';
var st=c.parentNode,hero=st.parentNode,W=1600,H=914;
var reduce=matchMedia('(prefers-reduced-motion: reduce)').matches,AMB=reduce?0:1;

/* ---------- per-kitten geometry, in poster pixels (1600x914) ---------- */
var K=[
{head:[545,440,135],body:[500,640,200,190],
 eyes:[[540,420],[602,412]],ears:[[473,338,50,490,372],[606,322,55,590,362]],tail:[150,555,115],nb:1},
{head:[811,440,130],body:[830,640,125,140],
 eyes:[[780,425],[839,422]],ears:[[725,348,45,737,378],[868,335,55,850,372]],nb:0},
{head:[1082,462,125],body:[1176,648,190,150],
 eyes:[[1037,441],[1098,444]],ears:[[1008,352,50,1022,388],[1160,360,45,1148,392]],tail:[1450,606,100],nb:1}];
K[0].nb=1;K[2].nb=-1;K[1].nb=0;            /* which sibling a kitten glances at */
var EYE_RX=22,EYE_RY=18,EYE_R=22;

/* ---------- canvases ---------- */
var comp=document.createElement('canvas');comp.width=W;comp.height=H;var cg=comp.getContext('2d');
var gl=null,g2=null,prog,tex,U={};
function f(n){return (+n).toFixed(1)}
function shaderSrc(){
 var s='#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n'+
 'uniform sampler2D uT;uniform vec2 uRes;uniform float uD;uniform vec4 uPos;uniform vec4 uA[3];uniform vec4 uB[3];uniform vec4 uC[3];\n'+
 'const vec2 IMG=vec2('+f(W)+','+f(H)+');\nvoid main(){\n'+
 'vec2 p=(vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uD-uPos.xy)/uPos.z;vec2 d=vec2(0.);\n';
 K.forEach(function(k,i){
  var h=k.head,b=k.body;
  s+='{vec2 hc=vec2('+f(h[0])+','+f(h[1])+');float hr='+f(h[2])+';vec2 pv=hc+vec2(0.,hr*.9);float fh=1.-smoothstep(.3,1.,length(p-hc)/hr);'+
     'd+=uA['+i+'].xy*fh+uA['+i+'].z*vec2(-(p.y-pv.y),p.x-pv.x)*fh;'+
     'd+=uB['+i+'].xy*(1.-smoothstep(.15,1.,length((p-vec2('+f(b[0])+','+f(b[1])+'))/vec2('+f(b[2])+','+f(b[3])+'))));';
  k.eyes.forEach(function(e){s+='d+=uB['+i+'].zw*(1.-smoothstep(.2,1.,length((p-vec2('+f(e[0])+','+f(e[1])+'))/'+f(EYE_R)+')));'});
  k.ears.forEach(function(e,j){s+='d+=uC['+i+'].'+(j?'z':'y')+'*vec2(-(p.y-'+f(e[4])+'),p.x-'+f(e[3])+')*(1.-smoothstep(0.,1.,length(p-vec2('+f(e[0])+','+f(e[1])+'))/'+f(e[2])+'));'});
  if(k.tail)s+='d+=vec2(uC['+i+'].w,uC['+i+'].w*.35)*(1.-smoothstep(0.,1.,length(p-vec2('+f(k.tail[0])+','+f(k.tail[1])+'))/'+f(k.tail[2])+'));';
  s+='}\n'});
 s+='vec2 q=p-d;vec3 col=texture2D(uT,clamp(q,vec2(0.),IMG-1.)/IMG).rgb;\n';
 K.forEach(function(k,i){k.eyes.forEach(function(e){
  s+='{vec2 ec=vec2('+f(e[0])+','+f(e[1])+');vec2 e=(p-ec)/vec2('+f(EYE_RX)+','+f(EYE_RY)+');float ell=1.-smoothstep(.8,1.15,length(e));'+
     'float cov=1.-smoothstep(uC['+i+'].x-.15,uC['+i+'].x+.15,(p.y-(ec.y-'+f(EYE_RY)+'))/'+f(2*EYE_RY)+');'+
     'float m=ell*cov*smoothstep(0.,.12,uC['+i+'].x);'+
     'vec3 fur=texture2D(uT,clamp(q+vec2(0.,-'+f(EYE_RY*1.5)+'),vec2(0.),IMG-1.)/IMG).rgb*.93;col=mix(col,fur,m);float Ly=ec.y+'+f(EYE_RY)+'*clamp(2.*uC['+i+'].x-1.,-1.,.25);float la=(1.-smoothstep(.5,1.7,abs(p.y-(Ly+'+f(EYE_RY*.3)+'*(1.-e.x*e.x)))))*(1.-smoothstep(.65,.95,abs(e.x)))*smoothstep(.05,.3,uC['+i+'].x);col=mix(col,vec3(.22,.17,.15),la*.55);}\n'})});
 s+='float a=1.;if(uPos.w>.5){a=smoothstep(0.,150.,p.y)*smoothstep(0.,120.,IMG.y-p.y)*step(0.,p.x)*step(p.x,IMG.x);}\n'+
    'gl_FragColor=vec4(col*a,a);}';
 return s}
function initGL(){
 try{gl=c.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:false})||c.getContext('experimental-webgl')}catch(e){gl=null}
 if(!gl)return false;
 function sh(t,src){var o=gl.createShader(t);gl.shaderSource(o,src);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS)){console.warn(gl.getShaderInfoLog(o));return null}return o}
 var vs=sh(gl.VERTEX_SHADER,'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'),fs=sh(gl.FRAGMENT_SHADER,shaderSrc());
 if(!vs||!fs){gl=null;return false}
 prog=gl.createProgram();gl.attachShader(prog,vs);gl.attachShader(prog,fs);gl.linkProgram(prog);
 if(!gl.getProgramParameter(prog,gl.LINK_STATUS)){gl=null;return false}
 gl.useProgram(prog);
 var b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
 var l=gl.getAttribLocation(prog,'a');gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,2,gl.FLOAT,false,0,0);
 ['uT','uRes','uD','uPos','uA','uB','uC'].forEach(function(n){U[n]=gl.getUniformLocation(prog,n)});
 tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 gl.uniform1i(U.uT,0);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
 c.addEventListener('webglcontextlost',function(e){e.preventDefault()});
 return true}
if(!initGL()){var nc=c.cloneNode(false);c.parentNode.replaceChild(nc,c);c=nc;gl=null;g2=c.getContext('2d')}

/* ---------- state ---------- */
var poster=new Image(),posterOK=false,S=1,OX=0,OY=0,vis=true,raf=0,last=0,dirty=true;
var mx=null,my=null,moved=-1e9;
function sp(o,tg,w,z,dt){o.v+=(w*w*(tg-o.x)-2*z*w*o.v)*dt;o.x+=o.v*dt}
function S2(){return {x:0,v:0}}
function rnd(a,b){return a+Math.random()*(b-a)}
K.forEach(function(k,i){
 k.ex=S2();k.ey=S2();k.hx=S2();k.hy=S2();k.bx=S2();k.by=S2();k.e0=S2();k.e1=S2();
 k.lat=[.07,.11,.15][i];k.buf=[];k.gx=0;k.gy=0;k.gUntil=rnd(1,3);k.blink=0;
 k.blinkAt=rnd(1.2,3.5)+i*.7;k.blinkT=-1;k.dbl=false;k.ph=rnd(0,6.28);k.earAt=[rnd(2,5),rnd(4,8)];k.tailAt=rnd(5,9);k.tailBoost=0;
 k.A=[0,0,0,0];k.B=[0,0,0,0];k.C=[0,0,0,0]});
/* a click / tap: the kitten perks up, flicks its ears, blinks and wags */
function perk(k){k.hy.v-=3.2;k.by.v-=1.2;k.e0.v+=rnd(5,8);k.e1.v-=rnd(5,8);k.tailBoost=1;k.blinkAt=0}

/* ---------- natural behaviour ---------- */
var AMP={ex:5.4,ey:3.6,hx:17,hy:8,bx:9,by:3.5,roll:.045};
function soft(v,dz){var a=Math.abs(v);return a<dz?0:(v<0?-1:1)*(a-dz)/(1-dz)}
function clamp(v,a,b){return v<a?a:v>b?b:v}
function behave(k,i,t,dt){
 var attn=mx!==null&&(t*1000-moved)<4500,tx=0,ty=0;
 if(attn){var dx=mx-k.head[0],dy=my-k.head[1];tx=clamp(dx/(Math.abs(dx)+260)*1.35,-1,1);ty=clamp(dy/(Math.abs(dy)+200)*1.3,-1,1)}
 else if(AMB){
  if(t>k.gUntil){ /* idle: look at the camera, or glance at a sibling */
   var ni=i+(i===1?(Math.random()<.5?-1:1):k.nb);
   if(Math.random()<.45||K[ni]===undefined){k.gx=0;k.gy=0;k.gUntil=t+rnd(1.6,4.5)}
   else{var o=K[ni];k.gx=clamp((o.head[0]-k.head[0])/600,-1,1)*.9;k.gy=rnd(-.1,.25);k.gUntil=t+rnd(.9,2.2)}}
  tx=k.gx;ty=k.gy}
 /* reaction delay: each kitten notices a little later than the next */
 k.buf.push([t,tx,ty]);while(k.buf.length>2&&k.buf[1][0]<=t-k.lat)k.buf.shift();
 var tg=k.buf[0],jx=attn?0:Math.sin(t*1.9+k.ph)*.02;
 var n=2,h=dt/n;
 for(var s=0;s<n;s++){
  sp(k.ex,tg[1]+jx,22,.78,h);sp(k.ey,tg[2],22,.78,h);                          /* eyes: quick */
  sp(k.hx,soft(clamp(k.ex.x,-1,1),.22),5.6,1,h);sp(k.hy,soft(clamp(k.ey.x,-1,1),.2),5.6,1,h);   /* head: follows the eyes */
  sp(k.bx,soft(clamp(k.hx.x,-1,1),.5),2.6,1,h);sp(k.by,soft(clamp(k.hy.x,-1,1),.6),2.6,1,h)}   /* body: only when the head is turned far */
 /* blink */
 if(AMB){
  if(k.blinkT<0&&t>k.blinkAt){k.blinkT=0;k.dbl=Math.random()<.22}
  if(k.blinkT>=0){k.blinkT+=dt;var b=k.blinkT;
   if(b<.07)k.blink=b/.07;else if(b<.11)k.blink=1;else if(b<.24)k.blink=1-(b-.11)/.13;else{k.blink=0;
    if(k.dbl){k.dbl=false;k.blinkT=-1;k.blinkAt=t+.12}else{k.blinkT=-1;k.blinkAt=t+rnd(2.2,6.5)}}}
  else k.blink=0;
 }else k.blink=0;
 /* ears flick */
 for(var e=0;e<2;e++){var es=e?k.e1:k.e0;
  if(AMB&&t>k.earAt[e]){es.v+=(Math.random()<.5?-1:1)*rnd(4,7);k.earAt[e]=t+rnd(3.5,9);if(Math.random()<.3)(e?k.e0:k.e1).v+=rnd(-4,4)}
  sp(es,0,26,.3,dt)}
 /* tail: slow lazy sway + an occasional happy flick */
 var tail=0;
 if(AMB&&k.tail){if(t>k.tailAt){k.tailBoost=1;k.tailAt=t+rnd(6,12)}k.tailBoost*=Math.exp(-dt*.9);
  tail=(Math.sin(t*2*Math.PI*.42+k.ph)*7+Math.sin(t*2*Math.PI*.97+k.ph*2)*2.5)*(1+k.tailBoost*1.2)*(k.nb<0?-1:1)}
 var breath=AMB?Math.sin(t*2*Math.PI/3.4+k.ph)*1.5:0;
 var wk=1;
 k.A=[k.hx.x*AMP.hx*wk,k.hy.x*AMP.hy*wk+breath*.5*wk,k.hx.x*AMP.roll*wk,0];
 k.B=[k.bx.x*AMP.bx*wk,(k.by.x*AMP.by+breath)*wk,k.ex.x*AMP.ex*wk,k.ey.x*AMP.ey*wk];
 k.C=[k.blink*wk,k.e0.x*wk,k.e1.x*wk,tail*wk]}

/* ---------- frame loop ---------- */
var dpr=1;
function draw(t){
 var dt=Math.min(.05,(t-last)/1000||.016);last=t;var ts=t/1000;
 K.forEach(function(k,i){behave(k,i,ts,dt)});
 if(!posterOK)return;
 if(dirty){cg.drawImage(poster,0,0,W,H);dirty=false;if(gl){gl.bindTexture(gl.TEXTURE_2D,tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,comp)}}
 if(gl){
  gl.viewport(0,0,c.width,c.height);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
  gl.uniform2f(U.uRes,c.width,c.height);gl.uniform1f(U.uD,dpr);gl.uniform4f(U.uPos,OX,OY,S,OY>1?1:0);
  var A=[],B=[],C=[];K.forEach(function(k){A.push.apply(A,k.A);B.push.apply(B,k.B);C.push.apply(C,k.C)});
  gl.uniform4fv(U.uA,A);gl.uniform4fv(U.uB,B);gl.uniform4fv(U.uC,C);gl.drawArrays(gl.TRIANGLE_STRIP,0,4)
 }else if(g2){
  var d=dpr;g2.setTransform(1,0,0,1,0,0);g2.clearRect(0,0,c.width,c.height);
  g2.setTransform(S*d,0,0,S*d,OX*d,OY*d);g2.drawImage(comp,0,0);
  if(OY>1){var m=g2.createLinearGradient(0,0,0,150);m.addColorStop(0,'#000');m.addColorStop(1,'transparent');g2.globalCompositeOperation='destination-out';g2.fillStyle=m;g2.fillRect(0,0,W,150);var n=g2.createLinearGradient(0,H,0,H-120);n.addColorStop(0,'#000');n.addColorStop(1,'transparent');g2.fillStyle=n;g2.fillRect(0,H-120,W,120);g2.globalCompositeOperation='source-over'}}}
function loop(t){raf=0;draw(t);if(vis&&!document.hidden)raf=requestAnimationFrame(loop)}
function run(){if(!raf)raf=requestAnimationFrame(loop)}
function size(){
 var w=c.clientWidth,h=c.clientHeight,top=st.querySelector('.mh-copy').offsetHeight,wide=w>=1000&&w/h>1.25;
 S=Math.max(w/W,h/H);if(!wide)S=Math.min(S,w/(.78*W),(h-top)/(.67*H));
 var fh=H*S;OX=(w-W*S)/2;
 OY=wide?h-fh:(fh<h?(w<h?top+(h-top-fh)*.5:h-fh):Math.min(0,Math.max(h-fh,top-.31*fh)));
 dpr=Math.min(devicePixelRatio||1,2);if(w*h*dpr*dpr>4.2e6)dpr=Math.sqrt(4.2e6/(w*h));
 c.width=Math.round(w*dpr);c.height=Math.round(h*dpr);
 [].forEach.call(st.querySelectorAll('button'),function(b,i){var hd=K[i].head;
  b.style.cssText='left:'+(OX+(hd[0]-hd[2]*1.2)*S)+'px;top:'+(OY+(hd[1]-hd[2]*1.2)*S)+'px;width:'+hd[2]*2.4*S+'px;height:'+(hd[2]*2.4+150)*S+'px'});
 run()}
function point(e){var r=c.getBoundingClientRect();mx=(e.clientX-r.left-OX)/S;my=(e.clientY-r.top-OY)/S;moved=performance.now()}
hero.addEventListener('pointermove',point);hero.addEventListener('pointerdown',point);
hero.addEventListener('pointerleave',function(){moved=Math.min(moved,performance.now()-3500)});
st.querySelectorAll('button').forEach(function(b,i){b.addEventListener('click',function(){perk(K[i])})});
poster.onload=function(){posterOK=true;dirty=true;size()};poster.src=POSTER;
addEventListener('resize',size);document.addEventListener('visibilitychange',run);
if(document.fonts)document.fonts.ready.then(size);
new IntersectionObserver(function(en){vis=en[0].isIntersecting;if(vis)run()}).observe(hero);
c._k=K;
})();
