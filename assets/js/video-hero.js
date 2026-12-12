/* Maine Coon Manor — native video hero.
   Use the original kitten footage for real movement instead of warping a still image. */
(function(){
  var video=document.getElementById('hero-kittens');
  if(!video) return;
  var reduce=window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var pageVisible=!document.hidden;
  var inView=true;
  var ready=false;

  function show(){
    if(ready) return;
    ready=true;
    video.classList.add('is-ready');
  }
  function syncPlayback(){
    if(reduce || !pageVisible || !inView){
      video.pause();
      return;
    }
    var attempt=video.play();
    if(attempt && typeof attempt.catch==='function') attempt.catch(function(){});
  }
  video.addEventListener('loadeddata',show,{once:true});
  video.addEventListener('playing',show,{once:true});
  video.addEventListener('error',function(){
    /* Keep the supplied poster visible if playback is unavailable. */
    video.classList.add('is-ready');
  });
  document.addEventListener('visibilitychange',function(){
    pageVisible=!document.hidden;
    syncPlayback();
  });
  if('IntersectionObserver' in window){
    var observer=new IntersectionObserver(function(entries){
      inView=!!(entries[0] && entries[0].isIntersecting);
      syncPlayback();
    },{threshold:0.08});
    observer.observe(video);
  }
  if(reduce){
    video.removeAttribute('autoplay');
    video.pause();
    video.classList.add('is-ready');
  }else{
    video.addEventListener('canplay',syncPlayback,{once:true});
    syncPlayback();
  }
})();
