(function () {
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canvas = document.getElementById('gl');
  if (!canvas) return;
  
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  
  // Set initial size
  const wrap = document.getElementById('scene-wrap');
  renderer.setSize(wrap.clientWidth, wrap.clientHeight);

  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(50, wrap.clientWidth / wrap.clientHeight, 0.1, 400);
  camera.position.set(0, 2, 22);

  // ---------- Lights ----------
  scene.add(new THREE.AmbientLight(0x2a2440, 0.6));
  const sunLight = new THREE.PointLight(0xfff2d8, 2.2, 120);
  sunLight.position.set(-30, 10, -20);
  scene.add(sunLight);

  // ---------- Helpers ----------
  function makeSoftCircleTexture(color) {
    const size = 128;
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(size/2, size/2, 0, size/2, size/2, size/2);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    return new THREE.CanvasTexture(c);
  }

  function makeGasGiantTexture(bandColors) {
    const w = 256, h = 128;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d');
    const bandCount = bandColors.length;
    const bandH = h / bandCount;
    for (let i = 0; i < bandCount; i++) {
      ctx.fillStyle = bandColors[i];
      ctx.fillRect(0, i * bandH, w, bandH + 1);
    }
    ctx.globalAlpha = 0.18;
    for (let i = 0; i < 900; i++) {
      const y = Math.random() * h;
      const x = Math.random() * w;
      ctx.fillStyle = Math.random() > 0.5 ? '#ffffff' : '#000000';
      ctx.fillRect(x, y, 2 + Math.random() * 10, 1);
    }
    ctx.globalAlpha = 1;
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    return tex;
  }

  function makeRockyTexture(baseColor, spotColor) {
    const size = 256;
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const ctx = c.getContext('2d');
    ctx.fillStyle = baseColor;
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 140; i++) {
      const x = Math.random() * size, y = Math.random() * size;
      const r = 3 + Math.random() * 14;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, spotColor);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
    return new THREE.CanvasTexture(c);
  }

  function makeRingTexture(color) {
    const w = 4, h = 256;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d');
    for (let y = 0; y < h; y++) {
      const t = y / h;
      const band = Math.sin(t * 40) * 0.5 + 0.5;
      const fade = Math.sin(t * Math.PI); 
      const alpha = fade * (0.35 + band * 0.5);
      ctx.fillStyle = color;
      ctx.globalAlpha = alpha;
      ctx.fillRect(0, y, w, 1);
    }
    ctx.globalAlpha = 1;
    return new THREE.CanvasTexture(c);
  }

  // ---------- Starfield ----------
  const starCount = window.innerWidth < 640 ? 900 : 2200;
  const starGeo = new THREE.BufferGeometry();
  const starPos = new Float32Array(starCount * 3);
  const starPhase = new Float32Array(starCount);
  const starSpeed = new Float32Array(starCount);
  const starSize = new Float32Array(starCount);
  for (let i = 0; i < starCount; i++) {
    const radius = 60 + Math.random() * 260;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos((Math.random() * 2) - 1);
    starPos[i*3]   = radius * Math.sin(phi) * Math.cos(theta);
    starPos[i*3+1] = radius * Math.cos(phi);
    starPos[i*3+2] = radius * Math.sin(phi) * Math.sin(theta) - 40;
    starPhase[i] = Math.random() * Math.PI * 2;
    starSpeed[i] = 0.5 + Math.random() * 2.0;
    starSize[i] = 1.0 + Math.random() * 2.2;
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  starGeo.setAttribute('aPhase', new THREE.BufferAttribute(starPhase, 1));
  starGeo.setAttribute('aSpeed', new THREE.BufferAttribute(starSpeed, 1));
  starGeo.setAttribute('aSize', new THREE.BufferAttribute(starSize, 1));
  const starMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    transparent: true, depthWrite: false,
    vertexShader: `
      attribute float aPhase;
      attribute float aSpeed;
      attribute float aSize;
      uniform float uTime;
      varying float vTwinkle;
      void main() {
        vTwinkle = 0.55 + 0.45 * sin(uTime * aSpeed + aPhase);
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * vTwinkle * (300.0 / -mvPosition.z);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      varying float vTwinkle;
      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        float alpha = smoothstep(0.5, 0.0, d) * vTwinkle;
        gl_FragColor = vec4(vec3(0.95, 0.97, 1.0), alpha);
      }
    `
  });
  const stars = new THREE.Points(starGeo, starMat);
  scene.add(stars);

  // ---------- Nebula clouds ----------
  const nebulaColors = [0x7a4fd8, 0xd84fa0, 0x4fb8d8, 0x9a5fe8, 0x5f7ce8];
  const nebulae = [];
  for (let i = 0; i < 6; i++) {
    const hue = nebulaColors[i % nebulaColors.length];
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: makeSoftCircleTexture(`#${new THREE.Color(hue).getHexString()}`),
      color: hue, transparent: true, opacity: 0.16 + Math.random() * 0.1,
      blending: THREE.AdditiveBlending, depthWrite: false
    }));
    const scale = 40 + Math.random() * 50;
    sprite.scale.set(scale, scale * (0.6 + Math.random() * 0.4), 1);
    sprite.position.set((Math.random() - 0.5) * 140, (Math.random() - 0.5) * 60, -80 - Math.random() * 120);
    sprite.material.rotation = Math.random() * Math.PI;
    scene.add(sprite);
    nebulae.push({ sprite, speed: 0.02 + Math.random() * 0.03, phase: Math.random() * Math.PI * 2 });
  }

  // ---------- Sun glow ----------
  const sunGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: makeSoftCircleTexture('rgba(255,244,214,0.95)'),
    color: 0xfff2d8, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false
  }));
  sunGlow.scale.setScalar(26);
  sunGlow.position.copy(sunLight.position);
  scene.add(sunGlow);

  // ---------- Planets ----------
  function buildGasGiant(x, y, z, radius, bandColors, ringColor) {
    const group = new THREE.Group();
    group.position.set(x, y, z);

    const tex = makeGasGiantTexture(bandColors);
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, metalness: 0.05 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(radius, 32, 24), mat);
    body.rotation.z = 0.35;
    group.add(body);

    if (ringColor) {
      const ringTex = makeRingTexture(ringColor);
      const ringMat = new THREE.MeshBasicMaterial({ map: ringTex, transparent: true, side: THREE.DoubleSide, depthWrite: false });
      const ring = new THREE.Mesh(new THREE.RingGeometry(radius * 1.4, radius * 2.3, 64), ringMat);
      ring.rotation.x = Math.PI / 2.3;
      ring.rotation.z = 0.35;
      group.add(ring);
    }

    scene.add(group);
    return { group, body, update(t) { body.rotation.y = t * 0.03; } };
  }

  function buildRockyPlanet(x, y, z, radius, baseColor, spotColor) {
    const tex = makeRockyTexture(baseColor, spotColor);
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 1, metalness: 0 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(radius, 28, 20), mat);
    body.position.set(x, y, z);
    scene.add(body);
    return { group: body, body, update(t) { body.rotation.y = t * 0.045; } };
  }

  function buildIcyPlanet(x, y, z, radius, color) {
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.15, emissive: color, emissiveIntensity: 0.12 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(radius, 28, 20), mat);
    body.position.set(x, y, z);
    scene.add(body);
    const cloudTex = makeSoftCircleTexture('rgba(255,255,255,0.5)');
    const cloud = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex, transparent: true, opacity: 0.25, depthWrite: false }));
    cloud.scale.setScalar(radius * 2.6);
    cloud.position.copy(body.position);
    scene.add(cloud);
    return { group: body, body, update(t) { body.rotation.y = t * 0.02; } };
  }

  const gasGiant = buildGasGiant(-28, 6, -40, 8.5,
    ['#8a5a2e', '#c98a4a', '#e0b06a', '#a8703a', '#dba05c', '#8a5a2e'],
    '#d8c9a8'
  );
  const rockyPlanet = buildRockyPlanet(26, -6, -25, 4.2, '#9a4a3a', '#5e2a20');
  const icyPlanet = buildIcyPlanet(18, 12, -60, 5.4, 0x6fb8d8);
  const farRocky = buildRockyPlanet(-35, -15, -80, 3.4, '#6a5a7a', '#3a2f4a');

  const moonMat = new THREE.MeshStandardMaterial({ color: 0xbfb8a8, roughness: 1 });
  const moon = new THREE.Mesh(new THREE.SphereGeometry(0.9, 18, 14), moonMat);
  scene.add(moon);
  let moonAngle = 0;

  // ---------- Shooting stars ----------
  const shootingTex = (function () {
    const w = 128, h = 8;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.85, 'rgba(255,255,255,0.9)');
    g.addColorStop(1, 'rgba(255,255,255,1)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    return new THREE.CanvasTexture(c);
  })();
  const shootingStars = [];
  const shootingPool = 4;
  for (let i = 0; i < shootingPool; i++) {
    const mat = new THREE.MeshBasicMaterial({ map: shootingTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(6, 0.12), mat);
    mesh.visible = false;
    scene.add(mesh);
    shootingStars.push({ mesh, active: false, t: 0, duration: 1, dir: new THREE.Vector3(), start: new THREE.Vector3() });
  }
  let nextShootTime = 2 + Math.random() * 3;

  function spawnShootingStar(t) {
    const s = shootingStars.find((s) => !s.active);
    if (!s) return;
    s.active = true;
    s.t = 0;
    s.duration = 0.9 + Math.random() * 0.5;
    s.start.set(-40 + Math.random() * 20, 20 + Math.random() * 15, -30 - Math.random() * 30);
    s.dir.set(1, -0.5, 0).normalize();
    s.mesh.position.copy(s.start);
    const angle = Math.atan2(s.dir.y, s.dir.x);
    s.mesh.rotation.z = angle;
    s.mesh.visible = true;
    s.mesh.material.opacity = 0;
  }

  // ---------- Mouse parallax ----------
  const mouseTarget = { x: 0, y: 0 };
  let mouseCurrent = { x: 0, y: 0 };
  window.addEventListener('mousemove', (e) => {
    mouseTarget.x = (e.clientX / window.innerWidth - 0.5) * 2;
    mouseTarget.y = (e.clientY / window.innerHeight - 0.5) * 2;
  });

  const clock = new THREE.Clock();

  function animate() {
    const t = clock.getElapsedTime();
    starMat.uniforms.uTime.value = t;

    nebulae.forEach((n) => {
      n.sprite.material.rotation += n.speed * 0.01;
      n.sprite.position.x += Math.sin(t * 0.05 + n.phase) * 0.01;
    });

    gasGiant.update(t);
    rockyPlanet.update(t);
    icyPlanet.update(t);
    farRocky.update(t);

    moonAngle = t * 0.25;
    moon.position.set(
      gasGiant.group.position.x + Math.cos(moonAngle) * 10.5,
      gasGiant.group.position.y + Math.sin(t * 0.4) * 1.2,
      gasGiant.group.position.z + Math.sin(moonAngle) * 10.5
    );
    moon.rotation.y = t * 0.1;

    if (!prefersReduced) {
      if (t > nextShootTime) {
        spawnShootingStar(t);
        nextShootTime = t + 3 + Math.random() * 5;
      }
      shootingStars.forEach((s) => {
        if (!s.active) return;
        s.t += 0.016;
        const p = s.t / s.duration;
        s.mesh.position.copy(s.start).add(s.dir.clone().multiplyScalar(p * 55));
        s.mesh.material.opacity = Math.sin(Math.min(p, 1) * Math.PI);
        if (p >= 1) { s.active = false; s.mesh.visible = false; }
      });
    }

    mouseCurrent.x += (mouseTarget.x - mouseCurrent.x) * 0.03;
    mouseCurrent.y += (mouseTarget.y - mouseCurrent.y) * 0.03;
    camera.position.x = mouseCurrent.x * 3 + Math.sin(t * 0.04) * 2.5;
    camera.position.y = 2 - mouseCurrent.y * 1.6 + Math.cos(t * 0.03) * 1.2;
    camera.lookAt(-4, 1, -30);

    renderer.render(scene, camera);
    if (!prefersReduced) requestAnimationFrame(animate);
  }

  function resize() {
    camera.aspect = wrap.clientWidth / wrap.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(wrap.clientWidth, wrap.clientHeight);
  }
  window.addEventListener('resize', resize);

  animate();
})();
