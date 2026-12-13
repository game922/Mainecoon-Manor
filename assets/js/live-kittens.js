(() => {
  const c = document.getElementById('live-kittens'), img = document.getElementById('live-img'), hint = document.getElementById('live-hint');
  const gl = c && c.getContext('webgl');
  if (!gl || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  // All positions are pixels in hero-live.webp (1380 x 560)
  const K = [
    { name: 'The brown tabby', head: [465,155], r: 135, eyes: [[441,153],[500,143]], ears: [[385,95],[505,80]], tail: [95,310,130], base: [200,400] },
    { name: 'The silver tabby', head: [705,165], r: 122, eyes: [[675,159],[732,156]], ears: [[640,100],[760,90]], tail: [0,0,1], base: [0,0] },
    { name: 'The cream kitten', head: [960,170], r: 132, eyes: [[927,173],[986,178]], ears: [[910,105],[1035,110]], tail: [1310,345,95], base: [1225,425] }
  ];
  const vs = 'attribute vec2 a;varying vec2 v;void main(){v=a*.5+.5;v.y=1.-v.y;gl_Position=vec4(a,0,1);}';
  const fs = `precision highp float;varying vec2 v;uniform sampler2D t;uniform vec4 view;uniform vec2 off,S;
  uniform vec4 H[3],P[3],E[6],R[6],T[3],B[3];
  vec2 rot(vec2 p,vec2 o,float a){vec2 d=p-o;float s=sin(a),k=cos(a);return o+vec2(k*d.x-s*d.y,s*d.x+k*d.y);}
  void main(){
    vec2 p=view.xy+v*view.zw;
    for(int i=0;i<3;i++){
      // head: x,y,radius,tilt   pose: look x, look y, breath
      vec4 h=H[i];float w=smoothstep(1.2,.5,length((p-h.xy)/h.z));
      p=mix(p,rot(p,h.xy+vec2(0.,85.),-h.w)-P[i].xy,w);
      vec2 chest=h.xy+vec2(0.,170.);
      float b=smoothstep(1.,.2,length((p-chest)/vec2(105.,115.)));
      p=chest+(p-chest)*(1.-P[i].z*b);
      vec4 q=T[i];float tw=smoothstep(1.15,.35,length((p-q.xy)/q.z));
      p=mix(p,rot(p,B[i].xy,-q.w),tw);
    }
    for(int i=0;i<6;i++){vec4 r=R[i];float w=smoothstep(48.,10.,length(p-r.xy));p=mix(p,rot(p,r.xy+vec2(0.,42.),-r.z),w);}
    vec4 col=texture2D(t,(p+off)/S);
    for(int i=0;i<6;i++){
      vec4 e=E[i];vec2 d=(p-e.xy)/vec2(19.,17.);float m=length(d);
      if(m<1.15&&e.z>.01){
        float lid=-1.15+2.3*e.z;
        float cover=smoothstep(lid+.12,lid-.12,d.y)*smoothstep(1.15,.85,m);
        vec3 fur=texture2D(t,(p+off+vec2(0.,-24.))/S).rgb*.93;
        col.rgb=mix(col.rgb,fur,cover);
        col.rgb*=1.-.55*smoothstep(.16,0.,abs(d.y-lid*(1.-.25*d.x*d.x)))*smoothstep(1.05,.7,abs(d.x))*step(.15,e.z);
      }
    }
    gl_FragColor=col;
  }`;
  const prog = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) return console.warn(gl.getShaderInfoLog(s));
    gl.attachShader(prog, s);
  }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return console.warn(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,3,-1,-1,3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const U = n => gl.getUniformLocation(prog, n);
  const u = { view: U('view'), off: U('off'), S: U('S'), H: U('H'), P: U('P'), E: U('E'), R: U('R'), T: U('T'), B: U('B') };

  const rand = (a, b) => a + Math.random() * (b - a);
  const cats = K.map((k, i) => ({ ...k, x: 0, y: 0, tilt: 0, gx: 0, gy: 0, gt: 0, next: 1 + i * 1.3, blink: 2 + i, blinkLen: .18, ear: -9, earSide: 0, hello: -9 }));
  let view = [0, 0, 1380, 560], wide = false, tex = {}, pointer = null, until = 0, t = 0, last = 0, visible = true;

  function size() {
    const w = c.clientWidth, h = c.clientHeight, d = Math.min(devicePixelRatio || 1, 2);
    c.width = w * d; c.height = h * d; gl.viewport(0, 0, c.width, c.height);
    wide = mq.matches && !!tex.wide;
    const ar = w / h;
    if (wide) { // same framing as object-fit:cover anchored right bottom
      const vw = Math.min(2450, 1060 * ar), vh = Math.min(1060, 2450 / ar);
      view = [1510 - vw, 651 - vh, vw, vh];
    } else { const vw = Math.min(1380, 560 * ar); view = [(1380 - vw) / 2 + 5, 0, vw, 560]; }
    gl.bindTexture(gl.TEXTURE_2D, wide ? tex.wide : tex.small);
    gl.uniform2fv(u.off, wide ? [940, 409] : [0, 0]);
    gl.uniform2fv(u.S, wide ? [2450, 1060] : [1380, 560]);
  }
  function hello(cat) {
    cat.hello = t; cat.blink = t + .25; cat.blinkLen = .9; cat.ear = t; cat.earSide = 2;
    hint.textContent = cat.name + ' says hello';
  }
  function locate(e) {
    const r = c.getBoundingClientRect();
    return [view[0] + (e.clientX - r.left) / r.width * view[2], view[1] + (e.clientY - r.top) / r.height * view[3]];
  }
  c.addEventListener('pointermove', e => { pointer = locate(e); until = t + 2.5; });
  c.addEventListener('pointerdown', e => {
    pointer = locate(e); until = t + 2.5;
    hello(cats.reduce((a, b) => Math.abs(a.head[0] - pointer[0]) < Math.abs(b.head[0] - pointer[0]) ? a : b));
  });
  c.addEventListener('keydown', e => { if (cats[e.key - 1]) hello(cats[e.key - 1]); });

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, .05); last = now;
    if (!visible) return;
    t += dt;
    const H = [], P = [], E = [], R = [], T = [], B = [];
    cats.forEach((k, i) => {
      if (t > k.next) { // each kitten picks its own next action
        k.next = t + rand(1.6, 4.5);
        const a = Math.random();
        if (a < .35) { k.gx = rand(-9, 9); k.gy = rand(-4, 5); k.gt = rand(-.04, .04); }
        else if (a < .6) { k.gt = rand(.07, .13) * (Math.random() < .5 ? -1 : 1); }
        else if (a < .8) { k.ear = t; k.earSide = Math.random() < .5 ? 0 : 1; }
        else { k.gx = k.gy = k.gt = 0; k.blink = t; k.blinkLen = .8; }
      }
      let gx = k.gx, gy = k.gy;
      if (pointer && t < until) {
        gx = Math.max(-12, Math.min(12, (pointer[0] - k.head[0]) * .03));
        gy = Math.max(-7, Math.min(7, (pointer[1] - k.head[1]) * .03));
      }
      const ease = 1 - Math.exp(-dt * 5);
      k.x += (gx - k.x) * ease; k.y += (gy - k.y) * ease; k.tilt += (k.gt - k.tilt) * ease;
      const since = t - k.hello, nod = since < 1.4 ? Math.sin(since * 9) * (1.4 - since) * 7 : 0;
      let lid = 0;
      if (t > k.blink) {
        const q = (t - k.blink) / k.blinkLen;
        if (q >= 1) { k.blink = t + rand(2, 6); k.blinkLen = .18; } else lid = Math.min(1, Math.sin(q * Math.PI) * 1.4);
      }
      H.push(...k.head, k.r, k.tilt);
      P.push(k.x, k.y - nod, Math.sin(t * (2.1 + i * .23) + i * 2) * .016, 0);
      k.eyes.forEach(p => E.push(...p, lid, 0));
      const q = t - k.ear, flick = q < .4 ? Math.sin(q / .4 * Math.PI * 2) * .2 : 0;
      k.ears.forEach((p, s) => R.push(p[0] + k.x, p[1] + k.y - nod, (k.earSide === 2 || k.earSide === s) ? flick * (s ? -1 : 1) : 0, 0));
      T.push(...k.tail, Math.sin(t * (1.3 + i * .4)) * .07 * (.6 + .4 * Math.sin(t * .37 + i)) + (since < 1.4 ? Math.sin(since * 10) * .09 : 0));
      B.push(...k.base, 0, 0);
    });
    gl.uniform4fv(u.view, view);
    for (const [n, a] of Object.entries({ H, P, E, R, T, B })) gl.uniform4fv(u[n], a);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  const mq = matchMedia('(min-width:1000px) and (min-aspect-ratio:5/4)');
  const load = (key, url) => new Promise(done => {
    const photo = new Image();
    photo.onload = () => {
      tex[key] = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex[key]);
      for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, photo);
      done();
    };
    photo.src = url;
  });
  Promise.all([load('small', '/assets/img/hero-live.webp'), load('wide', '/assets/img/hero-wide.webp')]).then(() => {
    size(); addEventListener('resize', size);
    new IntersectionObserver(e => visible = e[0].isIntersecting).observe(c);
    requestAnimationFrame(now => { last = now; frame(now); });
  });
})();
