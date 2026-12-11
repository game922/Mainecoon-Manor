(function(){
var c=document.getElementById('trio');if(!c)return;
var st=c.parentNode,g=c.getContext('2d'),W=1600,H=Math.round(1600*1088/1904),reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
var poster=new Image(),S=1,OX=0,OY=0,vis=true,raf=0,last=0,mx=null,my=0,moved=0;
/* x: region; head: x,y; act: clip seconds; look: [front, turned] seconds */
var K=[
{x:[0,.468],head:[.31,.42],act:[.2,4.2],look:{r:[4.5,6.3]}},
{x:[.452,.598],head:[.515,.42],act:[.3,3.8],look:{l:[0,1.4],r:[4.4,6.8]}},
{x:[.582,1],head:[.69,.43],act:[4.6,8.7],look:{l:[0,1.2]}}];
K.forEach(function(k,i){
 var v=k.v=document.createElement('video');v.muted=true;v.playsInline=true;v.preload='auto';if(!reduce)v.src='/assets/video/kittens.mp4';
 k.x0=Math.round(k.x[0]*W);k.w=Math.round(k.x[1]*W)-k.x0;
 k.cv=document.createElement('canvas');k.cv.width=k.w;k.cv.height=H;k.q=k.cv.getContext('2d');
 k.gh=k.cv.cloneNode();k.fade=0;k.playing=false;k.t=0;k.next=3000+i*5000});
function swap(k,time){var q=k.gh.getContext('2d');q.clearRect(0,0,k.w,H);q.drawImage(k.cv,0,0);k.fade=1;k.v.currentTime=time;k.t=time}
function act(k){if(k.playing||reduce||k.v.readyState<2)return;k.playing=true;swap(k,k.act[0]);k.v.play().catch(function(){k.playing=false})}
function layer(k,i,dt){
 var v=k.v;if(v.readyState<2)return;
 if(k.playing){if(v.currentTime>=k.act[1]||v.ended){v.pause();k.playing=false;k.side=null;swap(k,0)}}
 else if(!v.seeking){
  var want=null,amt=0;
  if(mx!==null){var dx=mx-k.head[0],side=dx<0?'l':'r';if(k.look[side]){want=side;amt=Math.min(1,Math.max(0,(Math.abs(dx)-.04)/.2))}}
  if(want&&amt&&k.side!==want){k.side=want;swap(k,k.look[want][0])}
  else if(k.side){var r=k.look[k.side],goal=r[0]+(want===k.side?amt:0)*(r[1]-r[0]),step=Math.max(-dt*1.6,Math.min(dt*1.6,goal-k.t));
   if(Math.abs(step)>.01){k.t+=step;v.currentTime=k.t}}
 }
 var q=k.q;q.globalCompositeOperation='source-over';q.clearRect(0,0,k.w,H);
 q.drawImage(v,k.x[0]*v.videoWidth,0,k.w/W*v.videoWidth,v.videoHeight,0,0,k.w,H);
 if(k.fade>0){q.globalAlpha=k.fade;q.drawImage(k.gh,0,0);q.globalAlpha=1;k.fade-=dt*3.5}
 q.globalCompositeOperation='destination-in';var m=q.createLinearGradient(0,0,k.w,0),f=24/k.w;
 m.addColorStop(0,i?'transparent':'#000');m.addColorStop(f,'#000');m.addColorStop(1-f,'#000');m.addColorStop(1,i<2?'transparent':'#000');
 q.fillStyle=m;q.fillRect(0,0,k.w,H);g.drawImage(k.cv,k.x0,0)}
function draw(t){
 var dt=Math.min(.05,(t-last)/1000||.016);last=t;var d=c.width/c.clientWidth;
 g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,c.width,c.height);g.setTransform(S*d,0,0,S*d,OX*d,OY*d);
 if(poster.complete&&poster.width)g.drawImage(poster,0,0,W,H);
 if(reduce)return;
 K.forEach(function(k,i){if(t>k.next){if(mx===null||t-moved>5000)act(k);k.next=t+14000+Math.random()*6000}layer(k,i,dt)});
 if(OY>1){var m=g.createLinearGradient(0,0,0,150);m.addColorStop(0,'#000');m.addColorStop(1,'transparent');g.globalCompositeOperation='destination-out';g.fillStyle=m;g.fillRect(0,0,W,150);var n=g.createLinearGradient(0,H,0,H-120);n.addColorStop(0,'#000');n.addColorStop(1,'transparent');g.fillStyle=n;g.fillRect(0,H-120,W,120);g.globalCompositeOperation='source-over'}}
function loop(t){raf=0;draw(t);if(vis&&!document.hidden&&!reduce)raf=requestAnimationFrame(loop)}
function run(){if(!raf)raf=requestAnimationFrame(loop)}
function size(){
 var w=c.clientWidth,h=c.clientHeight,top=st.querySelector('.mh-copy').offsetHeight,wide=w>=1000&&w/h>1.25;
 S=Math.max(w/W,h/H);if(!wide)S=Math.min(S,w/(.78*W),(h-top)/(.67*H));
 var fh=H*S;OX=(w-W*S)/2;OY=fh<h?(w<h?top+(h-top-fh)*.5:h-fh):Math.min(0,Math.max(h-fh,top-.31*fh));
 var d=Math.min(devicePixelRatio||1,2);c.width=w*d;c.height=h*d;
 [].forEach.call(st.querySelectorAll('button'),function(b,i){b.style.cssText='left:'+(OX+(K[i].head[0]-.07)*W*S)+'px;top:'+(OY+.3*fh)+'px;width:'+.14*W*S+'px;height:'+.52*fh+'px'});run()}
function point(e){var r=c.getBoundingClientRect();mx=(e.clientX-r.left-OX)/(W*S);my=e.clientY;moved=performance.now()}
var hero=st.parentNode;hero.addEventListener('pointermove',point);hero.addEventListener('pointerdown',point);
hero.addEventListener('pointerleave',function(){mx=null});
st.querySelectorAll('button').forEach(function(b,i){b.addEventListener('click',function(){act(K[i])});b.addEventListener('pointerenter',function(e){if(e.pointerType==='mouse')act(K[i])})});
poster.onload=size;poster.src='/assets/img/hero-trio.webp';addEventListener('resize',size);document.addEventListener('visibilitychange',run);
if(document.fonts)document.fonts.ready.then(size);
new IntersectionObserver(function(en){vis=en[0].isIntersecting;if(vis)run()}).observe(hero);
})();
