import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.150.1/build/three.module.js';
import { GLTFLoader } from 'https://cdn.jsdelivr.net/npm/three@0.150.1/examples/jsm/loaders/GLTFLoader.js';

(() => {
  const canvas = document.getElementById('kitten-scene');
  const hero = document.querySelector('.mh');
  const status = document.getElementById('kitten-scene-status');
  const poster = document.getElementById('kitten-scene-poster');
  if (!canvas || !hero) return;

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mobile = () => matchMedia('(max-width: 700px)').matches;
  const cats = [];
  const pointer = new THREE.Vector2(0, 0);
  const raycaster = new THREE.Raycaster();
  const clock = new THREE.Clock();
  let renderer, scene, camera, raf = 0, running = false, ready = false;
  let pointerInside = false;

  function showPhotoFallback(reason) {
    console.warn('3D hero fallback:', reason || 'WebGL2 unavailable');
    canvas.classList.remove('is-ready');
    if (poster) {
      poster.style.opacity = '1';
      poster.style.pointerEvents = 'auto';
    }
    if (status) status.textContent = 'Meet our Maine Coon kittens';
    // Keep the real, high-quality kitten photograph visible on devices without WebGL2.
    hero.classList.add('mh-photo-fallback');
  }

  // Use Three.js r150, which still supports WebGL1 as well as WebGL2. This
  // matters for older Intel graphics that cannot create a WebGL2 context.
  const probe = document.createElement('canvas');
  const gl2 = probe.getContext('webgl2', { alpha: true, antialias: false });
  const gl1 = gl2 ? null : (probe.getContext('webgl', { alpha: true, antialias: false }) || probe.getContext('experimental-webgl'));
  if (!gl2 && !gl1) {
    showPhotoFallback('This device does not provide a usable WebGL context.');
    return;
  }
  (gl2 || gl1).getExtension('WEBGL_lose_context')?.loseContext();

  try {
    renderer = new THREE.WebGLRenderer({
      canvas, alpha: true, antialias: !mobile(),
      powerPreference: 'default', stencil: false, depth: true
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile() ? 1.35 : 1.65));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setClearColor(0x000000, 0);

    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(38, 1, 0.1, 40);
    camera.position.set(0, 0.85, 5.35);
    camera.lookAt(0, 0.42, 0);

    scene.add(new THREE.HemisphereLight(0xfff5e5, 0x786b59, 2.0));
    const key = new THREE.DirectionalLight(0xfff0d8, 3.1);
    key.position.set(-3, 5, 4); scene.add(key);
    const fill = new THREE.DirectionalLight(0xe5edff, 1.15);
    fill.position.set(4, 2, 3); scene.add(fill);
    const rim = new THREE.DirectionalLight(0xffd7a0, 2.1);
    rim.position.set(0, 3, -4); scene.add(rim);

    const loader = new GLTFLoader();
    const specs = [
      { file: 'maine-coon-silver.glb', x: -0.82, z: -0.12, scale: 2.42, yaw: 0.12, phase: 0.7 },
      { file: 'maine-coon-brown.glb', x: 0, z: 0.12, scale: 2.55, yaw: 0, phase: 2.8 },
      { file: 'maine-coon-cream.glb', x: 0.82, z: -0.12, scale: 2.42, yaw: -0.12, phase: 4.9 }
    ];

    function playClip(cat, pattern, fallbackPattern = 'idle') {
      const clip = cat.gltf.animations.find(a => new RegExp(pattern, 'i').test(a.name))
        || cat.gltf.animations.find(a => new RegExp(fallbackPattern, 'i').test(a.name));
      if (!clip) return;
      const action = cat.mixer.clipAction(clip);
      cat.mixer.stopAllAction();
      action.reset();
      action.setLoop(THREE.LoopOnce, 1);
      action.clampWhenFinished = true;
      action.fadeIn(0.18).play();
      cat.currentAction = action;
      cat.actionEnd = clock.elapsedTime + Math.max(1, clip.duration);
    }

    Promise.all(specs.map(async (spec, index) => {
      const gltf = await loader.loadAsync(`/assets/models/${spec.file}`);
      const model = gltf.scene;
      model.scale.setScalar(spec.scale);
      model.position.set(spec.x, -0.12, spec.z);
      model.rotation.y = spec.yaw;
      model.traverse(obj => {
        if (!obj.isMesh) return;
        obj.frustumCulled = false;
        obj.castShadow = false;
        obj.receiveShadow = false;
        for (const material of (Array.isArray(obj.material) ? obj.material : [obj.material])) {
          if (!material) continue;
          if ('roughness' in material) material.roughness = Math.max(0.78, material.roughness || 0.8);
          if ('metalness' in material) material.metalness = 0;
          material.needsUpdate = true;
        }
      });
      scene.add(model);
      const mixer = new THREE.AnimationMixer(model);
      const head = model.getObjectByName('Head');
      const neck = model.getObjectByName('Neck1');
      const earL = model.getObjectByName('Ear_L');
      const earR = model.getObjectByName('Ear_R');
      const cat = {
        gltf, model, mixer, head, neck, earL, earR,
        headBase: head ? head.rotation.clone() : null,
        neckBase: neck ? neck.rotation.clone() : null,
        earLBase: earL ? earL.rotation.clone() : null,
        earRBase: earR ? earR.rotation.clone() : null,
        phase: spec.phase, index, notice: 0, curiosity: 0,
        nextLook: 2.2 + index * 1.1, actionEnd: 0, currentAction: null
      };
      cats[index] = cat;
      const idle = gltf.animations.find(a => /idle/i.test(a.name));
      if (idle && !reducedMotion) {
        const action = mixer.clipAction(idle);
        action.play(); cat.currentAction = action;
      }
      return cat;
    })).then(() => {
      ready = true;
      if (poster) poster.style.opacity = '0';
      canvas.classList.add('is-ready');
      if (status) status.textContent = 'Three little personalities. One happy home.';
      resize();
      if (!reducedMotion) start(); else renderOnce();
    }).catch(error => {
      console.error('Maine Coon GLB loading failed:', error);
      showPhotoFallback(error?.message || 'Model or texture could not be loaded.');
    });

    function resize() {
      const width = Math.max(1, hero.clientWidth);
      const height = Math.max(1, hero.clientHeight);
      const isSmall = mobile();
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.fov = isSmall ? 36 : 38;
      camera.position.set(0, isSmall ? 0.85 : 0.85, isSmall ? 5.6 : 5.35);
      camera.lookAt(0, isSmall ? 0.38 : 0.42, 0);
      camera.updateProjectionMatrix();
      // A compact shallow arc keeps all three kittens inside portrait screens.
      const spread = isSmall ? 0.38 : 0.82;
      cats.forEach((cat, i) => {
        if (!cat) return;
        cat.model.position.x = (i - 1) * spread;
        cat.model.position.z = i === 1 ? 0.12 : -0.12;
        const s = isSmall ? (i === 1 ? 2.22 : 2.08) : (i === 1 ? 2.55 : 2.42);
        cat.model.scale.setScalar(s);
      });
    }

    function updateCat(cat, dt, time) {
      // Update the skeletal animation first; cursor reactions are layered afterwards
      // so the animation mixer cannot overwrite the head/ear response.
      cat.mixer.update(dt);
      const lookX = pointerInside ? pointer.x : Math.sin(time * 0.34 + cat.phase) * 0.18;
      const lookY = pointerInside ? pointer.y : Math.sin(time * 0.27 + cat.phase * 1.3) * 0.10;
      const dx = pointerInside ? pointer.x - cat.model.position.x * 0.48 : 0;
      const dy = pointerInside ? pointer.y : 0;
      const distance = Math.hypot(dx, dy);
      const attention = pointerInside ? THREE.MathUtils.clamp(1.25 - distance * 0.45, 0, 1) : 0;
      cat.notice += ((attention > 0.15 ? attention : 0) - cat.notice) * Math.min(1, dt * 3.8);
      if (cat.head && cat.headBase) {
        const individual = 0.78 + cat.index * 0.11;
        cat.head.rotation.y = cat.headBase.y + lookX * 0.30 * individual * cat.notice + Math.sin(time * 0.43 + cat.phase) * 0.025;
        cat.head.rotation.x = cat.headBase.x - lookY * 0.14 * cat.notice + Math.sin(time * 0.61 + cat.phase) * 0.012;
      }
      if (cat.neck && cat.neckBase) {
        cat.neck.rotation.y = cat.neckBase.y + lookX * 0.09 * cat.notice;
      }
      const earFlick = Math.sin(time * 1.7 + cat.phase) * 0.025 + cat.notice * 0.035;
      if (cat.earL && cat.earLBase) cat.earL.rotation.z = cat.earLBase.z + earFlick;
      if (cat.earR && cat.earRBase) cat.earR.rotation.z = cat.earRBase.z - earFlick * 0.8;
      if (cat.actionEnd && time > cat.actionEnd) {
        cat.actionEnd = 0;
        const idle = cat.gltf.animations.find(a => /idle/i.test(a.name));
        if (idle) {
          cat.mixer.stopAllAction();
          const action = cat.mixer.clipAction(idle); action.reset().fadeIn(0.25).play();
          cat.currentAction = action;
        }
      }
      // Staggered, independent glances prevent synchronized robotic movement.
      if (!pointerInside && time > cat.nextLook) {
        cat.curiosity = (Math.random() - 0.5) * 0.5;
        cat.nextLook = time + 2.8 + Math.random() * 4.5;
      }
    }

    function render(dt) {
      if (!ready) return;
      const time = clock.elapsedTime;
      cats.forEach(cat => cat && updateCat(cat, dt, time));
      renderer.render(scene, camera);
    }
    function renderOnce() { render(0); }
    function tick() {
      if (!running || document.hidden) return;
      raf = requestAnimationFrame(tick);
      render(Math.min(clock.getDelta(), 0.04));
    }
    function start() {
      if (running || document.hidden) return;
      running = true; clock.start(); raf = requestAnimationFrame(tick);
    }
    function stop() { running = false; cancelAnimationFrame(raf); }

    function setPointer(event) {
      const rect = canvas.getBoundingClientRect();
      pointer.set(
        THREE.MathUtils.clamp(((event.clientX - rect.left) / rect.width - 0.5) * 2, -1, 1),
        THREE.MathUtils.clamp(-((event.clientY - rect.top) / rect.height - 0.5) * 2, -1, 1)
      );
      pointerInside = true;
    }
    hero.addEventListener('pointermove', event => {
      if (event.pointerType === 'mouse' || event.pointerType === 'pen') setPointer(event);
    }, { passive: true });
    hero.addEventListener('pointerleave', () => { pointerInside = false; }, { passive: true });
    canvas.addEventListener('pointerdown', event => {
      setPointer(event);
      if (!ready) return;
      const rect = canvas.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((event.clientX - rect.left) / rect.width) * 2 - 1,
        -((event.clientY - rect.top) / rect.height) * 2 + 1
      );
      raycaster.setFromCamera(ndc, camera);
      const hits = raycaster.intersectObjects(cats.flatMap(cat => cat ? [cat.model] : []), true);
      if (hits.length) {
        const cat = cats.find(item => item && (item.model === hits[0].object || item.model.getObjectById(hits[0].object.id)));
        const selected = cat || cats.reduce((best, item) => !best || Math.abs(item.model.position.x - pointer.x) < Math.abs(best.model.position.x - pointer.x) ? item : best, null);
        if (selected) playClip(selected, 'meow|sit', 'idle');
      }
    }, { passive: true });
    window.addEventListener('resize', resize, { passive: true });
    document.addEventListener('visibilitychange', () => document.hidden ? stop() : start());
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(entries => entries[0].isIntersecting ? start() : stop(), { threshold: 0.05 }).observe(hero);
    }
  } catch (error) {
    console.error('Maine Coon 3D renderer initialization failed:', error);
    showPhotoFallback(error?.message || '3D renderer could not start.');
  }
})();
