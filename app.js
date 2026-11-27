/* ==========================================================================
   CLEAR STREET INSPIRED 3D WEBGL ENGINE
   Three.js + Custom GLSL Morphing Shaders + GSAP ScrollTrigger + Lenis
   ========================================================================== */

(function () {
  'use strict';

  // --- 1. PRELOADER SIMULATION ---
  const loaderBar = document.getElementById('loader-bar');
  const loaderCount = document.getElementById('loader-count');
  const preloader = document.getElementById('preloader');

  let loadProgress = 0;
  const loaderInterval = setInterval(() => {
    loadProgress += Math.floor(Math.random() * 14) + 6;
    if (loadProgress >= 100) {
      loadProgress = 100;
      clearInterval(loaderInterval);
      setTimeout(() => {
        preloader.classList.add('hidden');
      }, 350);
    }
    loaderBar.style.width = loadProgress + '%';
    loaderCount.textContent = String(loadProgress).padStart(2, '0') + '%';
  }, 70);

  // --- 2. SMOOTH SCROLL (LENIS) ---
  let lenis = null;
  if (typeof Lenis !== 'undefined') {
    lenis = new Lenis({
      duration: 1.15,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true
    });

    function raf(time) {
      lenis.raf(time);
      requestAnimationFrame(raf);
    }
    requestAnimationFrame(raf);
  }

  // --- 3. CUSTOM MAGNETIC CURSOR ---
  const cursorDot = document.getElementById('cursor-dot');
  const cursorRing = document.getElementById('cursor-ring');
  let mouseX = window.innerWidth / 2;
  let mouseY = window.innerHeight / 2;
  let ringX = mouseX;
  let ringY = mouseY;

  window.addEventListener('mousemove', (e) => {
    mouseX = e.clientX;
    mouseY = e.clientY;
    if (cursorDot) {
      cursorDot.style.left = mouseX + 'px';
      cursorDot.style.top = mouseY + 'px';
    }
  });

  function updateCursorRing() {
    ringX += (mouseX - ringX) * 0.18;
    ringY += (mouseY - ringY) * 0.18;
    if (cursorRing) {
      cursorRing.style.left = ringX + 'px';
      cursorRing.style.top = ringY + 'px';
    }
    requestAnimationFrame(updateCursorRing);
  }
  updateCursorRing();

  document.querySelectorAll('a, button, input, .bento-card, .mini-card').forEach((el) => {
    el.addEventListener('mouseenter', () => cursorRing && cursorRing.classList.add('active'));
    el.addEventListener('mouseleave', () => cursorRing && cursorRing.classList.remove('active'));
  });

  // Bento Card Spotlight Effect
  document.querySelectorAll('.bento-card').forEach((card) => {
    card.addEventListener('mousemove', (e) => {
      const rect = card.getBoundingClientRect();
      card.style.setProperty('--mouse-x', `${e.clientX - rect.left}px`);
      card.style.setProperty('--mouse-y', `${e.clientY - rect.top}px`);
    });
  });

  // --- 4. THREE.JS SCENE & 22,000 PARTICLE MORPHING ENGINE ---
  const container = document.getElementById('webgl-container');
  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(
    50,
    window.innerWidth / window.innerHeight,
    0.1,
    1000
  );
  camera.position.set(0, 0, 34);

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance'
  });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  container.appendChild(renderer.domElement);

  const worldGroup = new THREE.Group();
  worldGroup.position.set(7.5, 0, 0); // Offset to right on Hero
  scene.add(worldGroup);

  const PARTICLE_COUNT = 22000;
  const geometry = new THREE.BufferGeometry();

  const posGlobe = new Float32Array(PARTICLE_COUNT * 3);
  const posTorus = new Float32Array(PARTICLE_COUNT * 3);
  const posWave = new Float32Array(PARTICLE_COUNT * 3);
  const posMatrix = new Float32Array(PARTICLE_COUNT * 3);
  const aScale = new Float32Array(PARTICLE_COUNT);
  const aColorMix = new Float32Array(PARTICLE_COUNT);

  const goldenRatio = (1 + Math.sqrt(5)) / 2;
  const globeRadius = 10.8;

  // Pseudo-continental density mask function for realistic globe clusters
  function continentDensity(nx, ny, nz) {
    const v1 = Math.sin(nx * 3.8 + 0.5) * Math.cos(ny * 3.2 - 0.4) * Math.sin(nz * 3.5 + 1.1);
    const v2 = Math.cos(nx * 7.2 - 1.2) * Math.sin(nz * 6.5 + 0.8) * 0.5;
    return v1 + v2;
  }

  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const i3 = i * 3;

    // 1. STATE 0: FIBONACCI GLOBE WITH CONTINENTAL RELIEF & ATMOSPHERE
    const theta = (2 * Math.PI * i) / goldenRatio;
    const phi = Math.acos(1 - (2 * (i + 0.5)) / PARTICLE_COUNT);
    const nx = Math.cos(theta) * Math.sin(phi);
    const ny = Math.cos(phi);
    const nz = Math.sin(theta) * Math.sin(phi);

    const cMask = continentDensity(nx, ny, nz);
    const isLand = cMask > -0.08;
    const rOffset = isLand ? globeRadius + (cMask * 0.45) : globeRadius * (0.985 + Math.random() * 0.01);

    posGlobe[i3] = nx * rOffset;
    posGlobe[i3 + 1] = ny * rOffset;
    posGlobe[i3 + 2] = nz * rOffset;

    // 2. STATE 1: QUANTUM TORUS KNOT / HIGH-SPEED LEDGER CORE
    const u = (i / PARTICLE_COUNT) * Math.PI * 2 * 12;
    const v = ((i * 7) / PARTICLE_COUNT) * Math.PI * 2;
    const R = 8.8;
    const r = 3.2 + Math.sin(u * 3.0) * 1.1;
    posTorus[i3] = (R + r * Math.cos(v)) * Math.cos(u);
    posTorus[i3 + 1] = (R + r * Math.cos(v)) * Math.sin(u);
    posTorus[i3 + 2] = r * Math.sin(v) + Math.cos(u * 2.0) * 2.2;

    // 3. STATE 2: ALGORITHMIC RISK TOPOGRAPHY WAVE
    const gridCols = 150;
    const gridRows = Math.floor(PARTICLE_COUNT / gridCols);
    const gx = (i % gridCols) - gridCols / 2;
    const gz = Math.floor(i / gridCols) - gridRows / 2;
    const wx = gx * 0.22;
    const wz = gz * 0.22;
    const wy =
      Math.sin(wx * 0.45) * Math.cos(wz * 0.45) * 2.8 +
      Math.sin(Math.sqrt(wx * wx + wz * wz) * 0.7) * 1.4;

    posWave[i3] = wx;
    posWave[i3 + 1] = wy - 1.5;
    posWave[i3 + 2] = wz;

    // 4. STATE 3: ARCHITECTURAL HYPERCUBE / TESSERACT LATTICE
    const layer = i % 3;
    const cubeSize = layer === 0 ? 13.0 : layer === 1 ? 7.8 : 3.8;
    const edgeMode = i % 12;
    const tEdge = ((i * 1.618) % 1) * 2 - 1; // -1 to 1 along edge
    const jitter = (Math.random() - 0.5) * 0.35;
    let cx = 0, cy = 0, cz = 0;

    if (edgeMode === 0) { cx = tEdge; cy = 1; cz = 1; }
    else if (edgeMode === 1) { cx = tEdge; cy = -1; cz = 1; }
    else if (edgeMode === 2) { cx = tEdge; cy = 1; cz = -1; }
    else if (edgeMode === 3) { cx = tEdge; cy = -1; cz = -1; }
    else if (edgeMode === 4) { cx = 1; cy = tEdge; cz = 1; }
    else if (edgeMode === 5) { cx = -1; cy = tEdge; cz = 1; }
    else if (edgeMode === 6) { cx = 1; cy = tEdge; cz = -1; }
    else if (edgeMode === 7) { cx = -1; cy = tEdge; cz = -1; }
    else if (edgeMode === 8) { cx = 1; cy = 1; cz = tEdge; }
    else if (edgeMode === 9) { cx = -1; cy = 1; cz = tEdge; }
    else if (edgeMode === 10) { cx = 1; cy = -1; cz = tEdge; }
    else { cx = -1; cy = -1; cz = tEdge; }

    posMatrix[i3] = cx * (cubeSize * 0.5) + jitter;
    posMatrix[i3 + 1] = cy * (cubeSize * 0.5) + jitter;
    posMatrix[i3 + 2] = cz * (cubeSize * 0.5) + jitter;

    // Attributes for particle size & color gradient
    aScale[i] = isLand ? (Math.random() * 1.6 + 0.9) : (Math.random() * 0.6 + 0.3);
    aColorMix[i] = isLand ? Math.min(1, Math.max(0, cMask + 0.5)) : 0.05;
  }

  geometry.setAttribute('position', new THREE.BufferAttribute(posGlobe, 3));
  geometry.setAttribute('aPosTorus', new THREE.BufferAttribute(posTorus, 3));
  geometry.setAttribute('aPosWave', new THREE.BufferAttribute(posWave, 3));
  geometry.setAttribute('aPosMatrix', new THREE.BufferAttribute(posMatrix, 3));
  geometry.setAttribute('aScale', new THREE.BufferAttribute(aScale, 1));
  geometry.setAttribute('aColorMix', new THREE.BufferAttribute(aColorMix, 1));

  // Custom GLSL Shader Material for GPU Morphing + Shockwave + Volatility
  const uniforms = {
    uTime: { value: 0 },
    uMorph1: { value: 0 }, // Globe -> Torus
    uMorph2: { value: 0 }, // Torus -> Wave
    uMorph3: { value: 0 }, // Wave -> Matrix
    uPulse: { value: 0 },
    uVolatility: { value: 1.0 },
    uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) }
  };

  const vertexShader = `
    uniform float uTime;
    uniform float uMorph1;
    uniform float uMorph2;
    uniform float uMorph3;
    uniform float uPulse;
    uniform float uVolatility;
    uniform float uPixelRatio;

    attribute vec3 aPosTorus;
    attribute vec3 aPosWave;
    attribute vec3 aPosMatrix;
    attribute float aScale;
    attribute float aColorMix;

    varying float vColorMix;
    varying float vDepth;
    varying float vPulseEffect;

    void main() {
      vColorMix = aColorMix;

      // Base Globe position
      vec3 p0 = position;

      // Dynamic Torus rotation twist
      vec3 p1 = aPosTorus;
      float angle = uTime * 0.35;
      p1.xy = mat2(cos(angle), -sin(angle), sin(angle), cos(angle)) * p1.xy;

      // Dynamic Wave ripple affected by uVolatility slider
      vec3 p2 = aPosWave;
      p2.y += sin(p2.x * 0.65 + uTime * 2.2) * cos(p2.z * 0.65 + uTime * 1.8) * (1.4 * uVolatility);

      // Dynamic Hypercube breathing
      vec3 p3 = aPosMatrix * (1.0 + sin(uTime * 1.5 + length(aPosMatrix) * 0.3) * 0.06);

      // Sequential smooth blending
      vec3 mixedPos = mix(p0, p1, smoothstep(0.0, 1.0, uMorph1));
      mixedPos = mix(mixedPos, p2, smoothstep(0.0, 1.0, uMorph2));
      mixedPos = mix(mixedPos, p3, smoothstep(0.0, 1.0, uMorph3));

      // Radial Shockwave Pulse
      float distFromCenter = length(mixedPos);
      float waveRing = sin(distFromCenter * 1.2 - uTime * 8.0) * uPulse;
      mixedPos += normalize(mixedPos + vec3(0.0001)) * waveRing * 1.6;
      vPulseEffect = abs(waveRing);

      vec4 mvPosition = modelViewMatrix * vec4(mixedPos, 1.0);
      gl_Position = projectionMatrix * mvPosition;

      vDepth = -mvPosition.z;
      gl_PointSize = (aScale * 3.4 * uPixelRatio) * (28.0 / max(10.0, -mvPosition.z));
    }
  `;

  const fragmentShader = `
    varying float vColorMix;
    varying float vDepth;
    varying float vPulseEffect;

    void main() {
      // Soft circular particle with glowing core
      float d = length(gl_PointCoord - vec2(0.5));
      if (d > 0.5) discard;

      float strength = pow(1.0 - (d * 2.0), 1.8);

      vec3 colDeepBlue = vec3(0.12, 0.38, 0.92);
      vec3 colCyan = vec3(0.0, 0.96, 0.83);
      vec3 colWhite = vec3(0.95, 0.99, 1.0);

      vec3 baseColor = mix(colDeepBlue, colCyan, vColorMix);
      baseColor = mix(baseColor, colWhite, clamp(vPulseEffect * 1.4, 0.0, 1.0));

      float depthFade = clamp(48.0 / max(15.0, vDepth), 0.15, 1.0);
      gl_FragColor = vec4(baseColor, strength * depthFade * 0.92);
    }
  `;

  const particleMaterial = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });

  const particleMesh = new THREE.Points(geometry, particleMaterial);
  worldGroup.add(particleMesh);

  // --- 5. INNER WIREFRAME CORE & ORBITAL FINANCIAL ARCS (GLOBE STAGE) ---
  const coreWireGeo = new THREE.IcosahedronGeometry(globeRadius * 0.96, 3);
  const coreWireMat = new THREE.MeshBasicMaterial({
    color: 0x00f5d4,
    wireframe: true,
    transparent: true,
    opacity: 0.045
  });
  const coreWireMesh = new THREE.Mesh(coreWireGeo, coreWireMat);
  worldGroup.add(coreWireMesh);

  // Create 3D Bezier Data Arcs between Financial Hubs
  const arcsGroup = new THREE.Group();
  worldGroup.add(arcsGroup);

  function latLonToVec3(lat, lon, radius) {
    const phi = (90 - lat) * (Math.PI / 180);
    const theta = (lon + 180) * (Math.PI / 180);
    return new THREE.Vector3(
      -radius * Math.sin(phi) * Math.cos(theta),
      radius * Math.cos(phi),
      radius * Math.sin(phi) * Math.sin(theta)
    );
  }

  const hubs = [
    { name: 'New York', lat: 40.71, lon: -74.0 },
    { name: 'London', lat: 51.5, lon: -0.12 },
    { name: 'Tokyo', lat: 35.67, lon: 139.65 },
    { name: 'São Paulo', lat: -23.55, lon: -46.63 },
    { name: 'Singapore', lat: 1.35, lon: 103.81 },
    { name: 'Zurich', lat: 47.37, lon: 8.54 },
    { name: 'Sydney', lat: -33.86, lon: 151.2 }
  ];

  const routePairs = [
    [0, 1], [0, 3], [1, 5], [1, 2], [2, 4], [4, 6], [0, 2], [3, 1], [5, 4]
  ];

  const arcPackets = [];

  routePairs.forEach(([idxA, idxB]) => {
    const start = latLonToVec3(hubs[idxA].lat, hubs[idxA].lon, globeRadius);
    const end = latLonToVec3(hubs[idxB].lat, hubs[idxB].lon, globeRadius);
    const mid = start.clone().add(end).multiplyScalar(0.5).normalize().multiplyScalar(globeRadius * 1.38);

    const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
    const points = curve.getPoints(48);
    const lineGeo = new THREE.BufferGeometry().setFromPoints(points);
    const lineMat = new THREE.LineBasicMaterial({
      color: 0x00f5d4,
      transparent: true,
      opacity: 0.35
    });
    const line = new THREE.Line(lineGeo, lineMat);
    arcsGroup.add(line);

    // Animated light packet traveling along the curve
    const packetGeo = new THREE.SphereGeometry(0.18, 8, 8);
    const packetMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const packetMesh = new THREE.Mesh(packetGeo, packetMat);
    arcsGroup.add(packetMesh);

    arcPackets.push({
      curve,
      mesh: packetMesh,
      progress: Math.random(),
      speed: 0.004 + Math.random() * 0.005
    });
  });

  // --- 6. STATE MORPH CONTROLLER (SCROLL + HUD BUTTONS) ---
  const hudButtons = document.querySelectorAll('.hud-btn');
  const navLinks = document.querySelectorAll('.nav-links a');
  const railSteps = document.querySelectorAll('.rail-step');

  function setActiveIndicators(stageIndex) {
    hudButtons.forEach((btn, idx) => {
      btn.classList.toggle('active', idx === stageIndex);
    });
    navLinks.forEach((link, idx) => {
      link.classList.toggle('active', idx === stageIndex);
    });
    railSteps.forEach((step, idx) => {
      step.classList.toggle('active', idx === stageIndex);
    });
  }

  function morphToStage(stageIndex) {
    setActiveIndicators(stageIndex);

    const targetMorphs = [
      { m1: 0, m2: 0, m3: 0, x: 7.5, y: 0, arcAlpha: 0.35 },
      { m1: 1, m2: 0, m3: 0, x: -7.5, y: 0, arcAlpha: 0.0 },
      { m1: 1, m2: 1, m3: 0, x: 6.8, y: 0.5, arcAlpha: 0.0 },
      { m1: 1, m2: 1, m3: 1, x: -6.8, y: 0, arcAlpha: 0.0 }
    ];

    const cfg = targetMorphs[stageIndex] || targetMorphs[0];
    const isMobile = window.innerWidth < 960;

    gsap.to(uniforms.uMorph1, { value: cfg.m1, duration: 1.5, ease: 'power3.inOut' });
    gsap.to(uniforms.uMorph2, { value: cfg.m2, duration: 1.5, ease: 'power3.inOut' });
    gsap.to(uniforms.uMorph3, { value: cfg.m3, duration: 1.5, ease: 'power3.inOut' });

    gsap.to(worldGroup.position, {
      x: isMobile ? 0 : cfg.x,
      y: cfg.y,
      duration: 1.6,
      ease: 'power3.out'
    });

    arcsGroup.visible = stageIndex === 0;
  }

  // Trigger Shockwave Pulse
  function triggerShockwave() {
    gsap.fromTo(
      uniforms.uPulse,
      { value: 1.35 },
      { value: 0.0, duration: 1.8, ease: 'expo.out' }
    );
  }

  document.getElementById('btn-shockwave')?.addEventListener('click', triggerShockwave);
  document.getElementById('hud-pulse-trigger')?.addEventListener('click', () => {
    triggerShockwave();
    addLiveOrderRow();
  });

  document.getElementById('btn-toggle-arcs')?.addEventListener('click', () => {
    arcsGroup.visible = !arcsGroup.visible;
  });

  hudButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const stage = parseInt(btn.getAttribute('data-morph'), 10);
      morphToStage(stage);
    });
  });

  railSteps.forEach((step) => {
    step.addEventListener('click', () => {
      const targetSel = step.getAttribute('data-target');
      const targetEl = document.querySelector(targetSel);
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: 'smooth' });
      }
    });
  });

  // --- 7. GSAP SCROLLTRIGGER INTEGRATION ---
  if (typeof gsap !== 'undefined' && typeof ScrollTrigger !== 'undefined') {
    gsap.registerPlugin(ScrollTrigger);

    const sections = document.querySelectorAll('.section');
    sections.forEach((sec, idx) => {
      const stageAttr = parseInt(sec.getAttribute('data-stage') || '0', 10);

      ScrollTrigger.create({
        trigger: sec,
        start: 'top 55%',
        end: 'bottom 45%',
        onEnter: () => {
          morphToStage(stageAttr);
          setActiveIndicators(Math.min(idx, 4));
        },
        onEnterBack: () => {
          morphToStage(stageAttr);
          setActiveIndicators(Math.min(idx, 4));
        }
      });

      // Reveal animation for section content
      const content = sec.querySelector('.section-content');
      if (content && idx > 0) {
        gsap.fromTo(
          content,
          { opacity: 0, y: 48 },
          {
            opacity: 1,
            y: 0,
            duration: 1,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: sec,
              start: 'top 75%'
            }
          }
        );
      }
    });
  }

  // --- 8. INTERACTIVE DRAG TO ORBIT & PARALLAX ---
  let isDragging = false;
  let prevX = 0;
  let prevY = 0;
  let userRotX = 0.15;
  let userRotY = 0;

  window.addEventListener('mousedown', (e) => {
    if (e.target.closest('a, button, input, .glass-panel, .bento-card, .hud-dock')) return;
    isDragging = true;
    prevX = e.clientX;
    prevY = e.clientY;
  });

  window.addEventListener('mousemove', (e) => {
    if (!isDragging) return;
    const dx = e.clientX - prevX;
    const dy = e.clientY - prevY;
    userRotY += dx * 0.006;
    userRotX = Math.max(-1.1, Math.min(1.1, userRotX + dy * 0.006));
    prevX = e.clientX;
    prevY = e.clientY;
  });

  window.addEventListener('mouseup', () => {
    isDragging = false;
  });

  // --- 9. VOLATILITY SLIDER (SECTION 3) ---
  const volSlider = document.getElementById('volatility-slider');
  const volLabel = document.getElementById('volatility-label');
  const simVar = document.getElementById('sim-var');
  const simMargin = document.getElementById('sim-margin');
  const simScenarios = document.getElementById('sim-scenarios');

  if (volSlider) {
    volSlider.addEventListener('input', (e) => {
      const val = parseFloat(e.target.value);
      uniforms.uVolatility.value = val;

      const status = val > 2.2 ? 'STRESS EXTREMO' : val > 1.4 ? 'ALTA VOLATILIDADE' : 'NORMAL';
      volLabel.textContent = `${val.toFixed(1)}x ${status}`;
      simVar.textContent = `$${(val * 4.2).toFixed(1)}M`;
      simMargin.textContent = `+${Math.max(11.2, (42.0 - val * 6.5)).toFixed(1)}%`;
      simScenarios.textContent = Math.floor(50000 * val).toLocaleString('en-US');
    });
  }

  // --- 10. LIVE TELEMETRY & ORDERBOOK STREAM ---
  const liveLatencyEl = document.getElementById('live-latency');
  const orderbookContainer = document.getElementById('live-orderbook');
  const symbols = ['NVDA.OQ', 'AAPL.OQ', 'ESZ6.CME', 'UST-10Y', 'BTC-PERP', 'MSFT.OQ', 'AMZN.OQ'];

  function addLiveOrderRow() {
    if (!orderbookContainer) return;
    const sym = symbols[Math.floor(Math.random() * symbols.length)];
    const shares = (Math.floor(Math.random() * 90) + 10) * 500;
    const price = (Math.random() * 400 + 85).toFixed(2);
    const lat = (Math.random() * 0.25 + 0.16).toFixed(2);

    const row = document.createElement('div');
    row.className = 'terminal-row';
    row.innerHTML = `
      <span class="tag-buy">EXEC [${sym}]</span>
      <span>${shares.toLocaleString()} SH @ $${price}</span>
      <span>${lat}ms</span>
    `;
    orderbookContainer.prepend(row);
    if (orderbookContainer.children.length > 4) {
      orderbookContainer.lastElementChild.remove();
    }
  }

  setInterval(() => {
    const jitterLat = (0.34 + Math.random() * 0.09).toFixed(2);
    if (liveLatencyEl) liveLatencyEl.textContent = `LATENCY: ${jitterLat}ms`;
    if (Math.random() > 0.45) addLiveOrderRow();
  }, 1600);

  // --- 11. BENTO SPARKLINE CANVAS 2D ---
  const sparkCanvas = document.getElementById('sparkline-1');
  const sparkCtx = sparkCanvas ? sparkCanvas.getContext('2d') : null;
  let sparkOffset = 0;

  function drawSparkline() {
    if (!sparkCanvas || !sparkCtx) return;
    const width = (sparkCanvas.width = sparkCanvas.clientWidth * window.devicePixelRatio);
    const height = (sparkCanvas.height = sparkCanvas.clientHeight * window.devicePixelRatio);
    sparkCtx.clearRect(0, 0, width, height);

    sparkOffset += 0.045;
    sparkCtx.beginPath();
    for (let x = 0; x <= width; x += 6) {
      const nx = x / width;
      const y =
        height * 0.5 +
        Math.sin(nx * 10 + sparkOffset) * (height * 0.24) +
        Math.cos(nx * 23 - sparkOffset * 1.4) * (height * 0.12);
      if (x === 0) sparkCtx.moveTo(x, y);
      else sparkCtx.lineTo(x, y);
    }
    sparkCtx.strokeStyle = '#00F5D4';
    sparkCtx.lineWidth = 2.2 * window.devicePixelRatio;
    sparkCtx.stroke();
  }

  // --- 12. MAIN RENDER LOOP ---
  const clock = new THREE.Clock();
  const fpsEl = document.getElementById('hud-fps');
  let frameCount = 0;
  let lastFpsUpdate = performance.now();

  function animate() {
    requestAnimationFrame(animate);

    const elapsed = clock.getElapsedTime();
    uniforms.uTime.value = elapsed;

    // Smooth auto-rotation + mouse parallax + drag orbit
    const targetParallaxX = (mouseY / window.innerHeight - 0.5) * 0.35;
    const targetParallaxY = (mouseX / window.innerWidth - 0.5) * 0.45;

    worldGroup.rotation.y = elapsed * 0.14 + userRotY + targetParallaxY;
    worldGroup.rotation.x += (userRotX + targetParallaxX - worldGroup.rotation.x) * 0.06;

    // Update orbital light packets on Globe
    if (arcsGroup.visible) {
      arcPackets.forEach((p) => {
        p.progress += p.speed;
        if (p.progress > 1) p.progress = 0;
        const pt = p.curve.getPointAt(p.progress);
        p.mesh.position.copy(pt);
      });
    }

    drawSparkline();
    renderer.render(scene, camera);

    // FPS Counter
    frameCount++;
    const now = performance.now();
    if (now - lastFpsUpdate >= 1000) {
      if (fpsEl) fpsEl.textContent = `${Math.min(60, frameCount)} FPS`;
      frameCount = 0;
      lastFpsUpdate = now;
    }
  }

  animate();

  // --- 13. RESPONSIVE RESIZE ---
  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    uniforms.uPixelRatio.value = Math.min(window.devicePixelRatio, 2);
  });
})();
