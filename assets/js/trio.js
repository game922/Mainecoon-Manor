(function(){
var c=document.getElementById('trio');if(!c)return;
var g=c.getContext('2d'),st=c.parentNode,img=new Image(),reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
/* source-photo coordinates: head, eyes, ears, paw, lid colour */
var K=[
{h:[462,345,100],e:[[455,352],[505,346]],a:[[405,285],[515,272]],p:[462,635],lid:'#6a5037'},
{h:[680,350,90],e:[[656,357],[705,355]],a:[[622,297],[732,287]],p:[652,608],lid:'#a29b92'},
{h:[912,375,95],e:[[871,371],[922,376]],a:[[850,305],[968,312]],p:[924,650],lid:'#e3c7a4'}];
var X,W,Y=200,H=540,mx=-1e4,my=0,vis=true,raf=0;
function patch(x,y,rx,ry){var o=document.createElement('canvas');o.width=rx*2;o.height=ry*2;var q=o.getContext('2d');q.translate(rx,ry);q.scale(1,ry/rx);var m=q.createRadialGradient(0,0,rx*.55,0,0,rx);m.addColorStop(0,'#000');m.addColorStop(1,'transparent');q.fillStyle=m;q.fillRect(-rx,-rx,rx*2,rx*2);q.globalCompositeOperation='source-in';q.setTransform(1,0,0,1,0,0);q.drawImage(img,x-rx,y-ry,rx*2,ry*2,0,0,rx*2,ry*2);return{o:o,x:x,y:y}}
function put(p,ang,px,py,dx,dy){g.save();g.translate(px+(dx||0),py+(dy||0));g.rotate(ang);g.drawImage(p.o,p.x-p.o.width/2-px,p.y-p.o.height/2-py);g.restore()}
function size(){var small=innerWidth<=700;X=small?200:70;W=small?960:1200;var d=Math.min(devicePixelRatio||1,2);c.width=c.clientWidth*d;c.height=c.clientHeight*d;
[].forEach.call(st.querySelectorAll('button'),function(b,i){b.style.left=(K[i].h[0]-105-X)/W*100+'%';b.style.width=210/W*100+'%'});draw(performance.now())}
function bump(t,start,len){var u=(t-start)/len;return u>0&&u<1?Math.sin(u*Math.PI):0}
function draw(t){if(!K[0].head)return;var s=c.width/W;g.setTransform(s,0,0,s,-X*s,-Y*s);g.drawImage(img,0,0);
K.forEach(function(k,i){
 if(!reduce&&t>k.next){k.blink=t;k.next=t+[3200,4300,5600][i]+Math.random()*2000}
 if(!reduce&&t>k.act){k.go=t;k.act=t+7000+i*2300+Math.random()*4000}
 var near=Math.hypot(mx-k.h[0],my-k.h[1])<[170,300,170][i],r=bump(t,k.go,1400);
 var want=near?Math.max(-1,Math.min(1,(mx-k.h[0])/150))*.05:Math.sin(t/[2100,2900,3700][i]+i*2)*[.012,.025,.018][i];
 k.tilt+=(want+r*[.045,.02,-.035][i]-k.tilt)*.06;
 var px=k.h[0],py=k.h[1]+k.h[2]*.7;
 if(i==0&&r)put(k.paw,-r*.12,k.p[0],k.p[1]-70,0,-r*14);
 put(k.head,k.tilt,px,py);
 g.save();g.translate(px,py);g.rotate(k.tilt);g.translate(-px,-py);
 k.eyes.forEach(function(p,j){var e=k.e[j],dx=0,dy=0;if(near){var a=Math.atan2(my-e[1],mx-e[0]);dx=Math.cos(a)*2.5;dy=Math.sin(a)*2}
  g.save();g.beginPath();g.ellipse(e[0],e[1],12,10,0,0,7);g.clip();g.drawImage(p.o,p.x-14+dx,p.y-14+dy);
  var shut=bump(t,k.blink,i==2?650:230);if(shut){g.fillStyle=k.lid;g.beginPath();g.ellipse(e[0],e[1]-22+22*shut,15,12,0,0,7);g.fill()}g.restore()});
 var tw=bump(t,k.go+(i==2?0:500),300);if(tw)k.ears.forEach(function(p,j){if(i==2||j==0)put(p,(j?1:-1)*tw*.1,p.x,p.y+30)});
 g.restore();
})}
function loop(t){raf=0;draw(t);if(vis&&!document.hidden&&!reduce)raf=requestAnimationFrame(loop)}
function run(){if(!raf)raf=requestAnimationFrame(loop)}
img.onload=function(){K.forEach(function(k,i){k.head=patch(k.h[0],k.h[1],k.h[2],k.h[2]);k.eyes=k.e.map(function(e){return patch(e[0],e[1],14,14)});k.ears=k.a.map(function(e){return patch(e[0],e[1],32,42)});k.paw=patch(k.p[0],k.p[1]-25,48,70);k.tilt=0;k.blink=k.go=-1e4;k.next=1000+i*900;k.act=2500+i*1800});size();run()};
img.src='/assets/img/hero-trio.webp';
function point(e){var r=c.getBoundingClientRect();mx=X+(e.clientX-r.left)/r.width*W;my=Y+(e.clientY-r.top)/r.height*H}
st.addEventListener('pointermove',point);st.addEventListener('pointerleave',function(){mx=-1e4});
st.addEventListener('click',function(e){var i=e.target.dataset.k;if(i==null||reduce)return;K[i].go=K[i].blink=performance.now();run()});
addEventListener('resize',size);document.addEventListener('visibilitychange',run);
if('IntersectionObserver'in window)new IntersectionObserver(function(en){vis=en[0].isIntersecting;if(vis)run()}).observe(st);
})();
