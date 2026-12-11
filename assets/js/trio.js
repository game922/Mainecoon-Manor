/* Maine Coon Manor: living hero.
   Three kittens are cut out of one short video and composited over the still poster.
   - they play a short clip now and then, or when hovered / tapped
   - their heads turn to follow the cursor (or finger)
   Works even if the browser refuses to preload video (Safari, iPhone, data saver):
   the videos live in the page, get primed with a muted play, and the poster stays visible until a frame is ready. */
(function(){
var c=document.getElementById('trio');if(!c)return;
var SRC='/assets/video/kittens.mp4';
var st=c.parentNode,hero=st.parentNode,g=c.getContext('2d'),W=1600,H=Math.round(1600*1088/1904);
/* reduced motion: no random idle clips, but the kittens still answer the cursor, hover and taps */
var reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
var poster=new Image(),S=1,OX=0,OY=0,vis=true,raf=0,last=0,mx=null,moved=0,started=false,primed=false;
/* x: region; head: x,y; act: clip seconds; look: [front, turned] seconds */
var K=[
{x:[0,.468],head:[.31,.42],act:[.2,4.2],look:{r:[4.5,6.3]}},
{x:[.452,.598],head:[.515,.42],act:[.3,3.8],look:{l:[0,1.4],r:[4.4,6.8]}},
{x:[.582,1],head:[.69,.43],act:[4.6,8.7],look:{l:[0,1.2]}}];

/* videos are real (hidden) elements inside the hero so every browser loads and decodes them */
var hold=document.createElement('div');hold.setAttribute('aria-hidden','true');
hold.style.cssText='position:absolute;left:0;top:0;width:2px;height:2px;overflow:hidden;opacity:.01;pointer-events:none';
st.appendChild(hold);
K.forEach(function(k,i){
 var v=k.v=document.createElement('video');
 v.muted=true;v.defaultMuted=true;v.playsInline=true;v.preload='auto';v.disablePictureInPicture=true;
 v.setAttribute('muted','');v.setAttribute('playsinline','');v.setAttribute('webkit-playsinline','');v.tabIndex=-1;
 hold.appendChild(v);
 k.x0=Math.round(k.x[0]*W);k.w=Math.round(k.x[1]*W)-k.x0;
 k.cv=document.createElement('canvas');k.cv.width=k.w;k.cv.height=H;k.q=k.cv.getContext('2d');
 k.gh=k.cv.cloneNode();k.fade=0;k.playing=false;k.t=0;k.has=false;k.cool=0;k.next=2500+i*4000});

function start(){
 if(started)return;started=true;
 K.forEach(function(k){k.v.src=SRC;k.v.load()});
 /* some browsers only load video after a play(): nudge it if nothing is ready shortly */
 setTimeout(prime,1500)}
function prime(){
 if(primed)return;
 if(K.every(function(k){return k.v.readyState>=2}))return;
 primed=true;
 K.forEach(function(k){
  if(k.v.readyState>=2)return;
  var p=k.v.play();
  if(p&&p.then)p.then(function(){if(!k.playing){k.v.pause();k.v.currentTime=0}}).catch(function(){primed=false});
 })}

function swap(k,time){var q=k.gh.getContext('2d');q.clearRect(0,0,k.w,H);q.drawImage(k.cv,0,0);k.fade=1;k.v.currentTime=time;k.t=time}
function act(k){
 var now=performance.now();
 if(k.playing||now<k.cool)return false;
 if(k.v.readyState<2){start();prime();return false}
 k.playing=true;k.side=null;swap(k,k.act[0]);k.v.play().catch(function(){k.playing=false;prime()});return true}
function layer(k,i,dt){
 var v=k.v,ready=v.readyState>=2;
 if(ready){
  if(k.playing){if(v.currentTime>=k.act[1]||v.ended){v.pause();k.playing=false;k.side=null;k.cool=performance.now()+2500;swap(k,0)}}
  else if(!v.seeking){
   var want=null,amt=0;
   if(mx!==null){var dx=mx-k.head[0],side=dx<0?'l':'r';if(k.look[side]){want=side;amt=Math.min(1,Math.max(0,(Math.abs(dx)-.04)/.2))}}
   if(want&&amt&&k.side!==want){k.side=want;swap(k,k.look[want][0])}
   else if(k.side){var r=k.look[k.side],goal=r[0]+(want===k.side?amt:0)*(r[1]-r[0]),step=Math.max(-dt*1.6,Math.min(dt*1.6,goal-k.t));
    if(Math.abs(step)>.01){k.t+=step;v.currentTime=k.t}}
  }
 }
 /* only repaint when a real frame is available; otherwise keep the last good one (no flicker while seeking) */
 if(ready&&!v.seeking&&v.videoWidth){
  var q=k.q;q.globalCompositeOperation='source-over';q.clearRect(0,0,k.w,H);
  q.drawImage(v,k.x[0]*v.videoWidth,0,k.w/W*v.videoWidth,v.videoHeight,0,0,k.w,H);
  if(k.fade>0){q.globalAlpha=k.fade;q.drawImage(k.gh,0,0);q.globalAlpha=1;k.fade-=dt*3.5}
  q.globalCompositeOperation='destination-in';var m=q.createLinearGradient(0,0,k.w,0),f=24/k.w;
  m.addColorStop(0,i?'transparent':'#000');m.addColorStop(f,'#000');m.addColorStop(1-f,'#000');m.addColorStop(1,i<2?'transparent':'#000');
  q.fillStyle=m;q.fillRect(0,0,k.w,H);k.has=true}
 if(k.has)g.drawImage(k.cv,k.x0,0)}
function draw(t){
 var dt=Math.min(.05,(t-last)/1000||.016);last=t;var d=c.width/c.clientWidth;
 g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,c.width,c.height);g.setTransform(S*d,0,0,S*d,OX*d,OY*d);
 if(poster.complete&&poster.width)g.drawImage(poster,0,0,W,H);
 K.forEach(function(k,i){
  if(!reduce&&t>k.next){
   if(mx===null||t-moved>5000){k.next=act(k)?t+14000+Math.random()*6000:t+1500}else k.next=t+3000}
  layer(k,i,dt)});
 /* only when the picture is shorter than the hero (phones/tablets): soften its top and bottom edges */
 if(OY>1){var m=g.createLinearGradient(0,0,0,150);m.addColorStop(0,'#000');m.addColorStop(1,'transparent');g.globalCompositeOperation='destination-out';g.fillStyle=m;g.fillRect(0,0,W,150);var n=g.createLinearGradient(0,H,0,H-120);n.addColorStop(0,'#000');n.addColorStop(1,'transparent');g.fillStyle=n;g.fillRect(0,H-120,W,120);g.globalCompositeOperation='source-over'}}
function loop(t){raf=0;draw(t);if(vis&&!document.hidden)raf=requestAnimationFrame(loop)}
function run(){if(!raf)raf=requestAnimationFrame(loop)}
function size(){
 var w=c.clientWidth,h=c.clientHeight,top=st.querySelector('.mh-copy').offsetHeight,wide=w>=1000&&w/h>1.25;
 S=Math.max(w/W,h/H);if(!wide)S=Math.min(S,w/(.78*W),(h-top)/(.67*H));
 var fh=H*S;OX=(w-W*S)/2;
 /* laptops: picture fills the whole screen, anchored to the bottom so the kittens' paws stay in view */
 OY=wide?h-fh:(fh<h?(w<h?top+(h-top-fh)*.5:h-fh):Math.min(0,Math.max(h-fh,top-.31*fh)));
 var d=Math.min(devicePixelRatio||1,2);c.width=w*d;c.height=h*d;
 [].forEach.call(st.querySelectorAll('button'),function(b,i){b.style.cssText='left:'+(OX+(K[i].head[0]-.07)*W*S)+'px;top:'+(OY+.3*fh)+'px;width:'+.14*W*S+'px;height:'+.52*fh+'px'});run()}
function point(e){var r=c.getBoundingClientRect();mx=(e.clientX-r.left-OX)/(W*S);moved=performance.now();start();prime()}
hero.addEventListener('pointermove',point);hero.addEventListener('pointerdown',point);
hero.addEventListener('pointerleave',function(){mx=null});
st.querySelectorAll('button').forEach(function(b,i){
 b.addEventListener('click',function(){start();act(K[i])});
 b.addEventListener('pointerenter',function(e){if(e.pointerType==='mouse')act(K[i])})});
['touchstart','keydown','scroll'].forEach(function(n){addEventListener(n,function(){start();prime()},{passive:true,once:true})});
poster.onload=size;poster.src='/assets/img/hero-trio.webp';addEventListener('resize',size);document.addEventListener('visibilitychange',run);
if(document.fonts)document.fonts.ready.then(size);
new IntersectionObserver(function(en){vis=en[0].isIntersecting;if(vis)run()}).observe(hero);
if(!reduce)start();
})();
