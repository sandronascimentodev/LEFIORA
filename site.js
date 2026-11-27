/* ==========================================================================
   GRANOLY · LEFIORA — PITCH & 3D WEBGL PACKAGING ENGINE (VR3)
   Clean Editorial Layout + 4 Interactive 3D Doypack Stages (Zero Particles)
   ========================================================================== */

(function () {
  'use strict';

  // --- 1. PAGE INTERACTIONS (VIDEO, FULLSCREEN, SCROLL PROGRESS, TITLES) ---
  const pour = document.querySelector('#pour-video');
  const pourScene = document.querySelector('.pour-scene');
  const videoToggle = document.querySelector('#video-toggle');
  let revealTimer;
  let hasPlayed = false;

  if (videoToggle && pour) {
    videoToggle.addEventListener('click', async () => {
      clearTimeout(revealTimer);
      if (!pour.paused) {
        pour.pause();
        return;
      }
      try {
        await pour.play();
      } catch {
        videoToggle.textContent = 'Tentar reproduzir';
      }
    });

    pour.addEventListener('playing', () => {
      hasPlayed = true;
      pourScene.classList.add('is-playing');
      videoToggle.textContent = 'Pausar vídeo';
    });

    pour.addEventListener('pause', () => {
      videoToggle.textContent = hasPlayed ? 'Continuar vídeo' : 'Ver a granola cair';
    });

    if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const revealPour = new IntersectionObserver(
        ([entry], observer) => {
          clearTimeout(revealTimer);
          if (hasPlayed) {
            observer.disconnect();
            return;
          }
          if (entry.intersectionRatio < 0.55) return;
          revealTimer = setTimeout(() => {
            observer.disconnect();
            pour.play().catch(() => {});
          }, 1150);
        },
        { threshold: 0.55 }
      );
      revealPour.observe(pourScene);
    }
  }

  const full = document.querySelector('#full');
  if (full) {
    if (!document.fullscreenEnabled) full.hidden = true;
    full.addEventListener('click', async () => {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await document.documentElement.requestFullscreen();
      } catch {
        full.hidden = true;
      }
    });
    document.addEventListener('fullscreenchange', () => {
      full.textContent = document.fullscreenElement ? 'Sair da tela cheia' : 'Tela cheia';
    });
  }

  const scenes = document.querySelectorAll('.scroll-scene');
  const showcase = document.querySelector('.line-showcase');
  const progress = document.querySelector('#progress');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let queued = false;
  let scrollPhaseLineup = 0.5;

  function drawScrollEffects() {
    queued = false;
    const available = document.documentElement.scrollHeight - innerHeight;
    if (progress) {
      progress.style.transform = 'scaleX(' + (available > 0 ? scrollY / available : 0) + ')';
    }
    if (reduced.matches) return;

    if (showcase) {
      const lineup = showcase.getBoundingClientRect();
      if (lineup.bottom > 0 && lineup.top < innerHeight) {
        const phase = Math.min(1, Math.max(0, (innerHeight - lineup.top) / (innerHeight + lineup.height)));
        scrollPhaseLineup = phase;
        const light = Math.sin(Math.PI * phase);
        showcase.style.setProperty('--beam', 8 + phase * 84 + '%');
        showcase.style.setProperty('--glow', String(0.12 + light * 0.34));
      }
    }

    for (const scene of scenes) {
      const bounds = scene.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, (innerHeight - bounds.top) / (innerHeight + bounds.height)));
      scene.style.setProperty('--scene-zoom', String(1 + p * 0.18));
      scene.style.setProperty('--scene-drift', 16 - p * 32 + 'px');
    }
  }

  function requestDraw() {
    if (!queued) {
      queued = true;
      requestAnimationFrame(drawScrollEffects);
    }
  }
  addEventListener('scroll', requestDraw, { passive: true });
  addEventListener('resize', requestDraw);
  drawScrollEffects();

  if ('IntersectionObserver' in window) {
    const titles = new IntersectionObserver(
      (entries, observer) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add('is-rising');
          observer.unobserve(entry.target);
        }
      },
      { rootMargin: '0px 0px -12% 0px', threshold: 0.12 }
    );
    document.querySelectorAll('[data-rise]').forEach((title) => titles.observe(title));
  }

  // --- 2. 3D STAND-UP POUCH (DOYPACK) SHARED GEOMETRY & PBR TEXTURE ENGINE ---
  if (typeof THREE === 'undefined' || !window.GRANOLY_VR3_TEXTURES) return;

  function createDoypackFaceGeometry(isBackFace) {
    const width = 7.4;
    const height = 11.2;
    const segX = 88;
    const segY = 128;

    const geo = new THREE.PlaneGeometry(width, height, segX, segY);
    const pos = geo.attributes.position;
    const uvs = geo.attributes.uv;

    for (let i = 0; i < pos.count; i++) {
      const u = uvs.getX(i);
      const v = uvs.getY(i);
      const nx = (u - 0.5) * 2.0;
      const absX = Math.abs(nx);

      // Authentic Stand-Up Pouch taper
      let xCoord = pos.getX(i);
      const silhouetteScale = 1.0 - 0.03 * Math.pow(1.0 - v, 1.35) - 0.012 * Math.sin(v * Math.PI);
      xCoord *= silhouetteScale;

      // Side tear notches (picotes) at v ≈ 0.905
      const notchDist = Math.abs(v - 0.905);
      if (notchDist < 0.012 && absX > 0.92) {
        const notchDepth = Math.cos((notchDist / 0.012) * (Math.PI * 0.5)) * 0.045;
        xCoord *= 1.0 - notchDepth;
      }

      // Horizontal pillow dome (0 at outer heat-seal margin so front & back join cleanly)
      const sealMarginX = 0.925;
      let horizDome = 0;
      if (absX < sealMarginX) {
        horizDome = Math.pow(Math.cos((absX / sealMarginX) * (Math.PI * 0.5)), 0.74);
      }

      // Vertical fullness profile (fullest in lower belly where granola settles)
      let vertDome = 0;
      if (v > 0.02 && v < 0.855) {
        const nv = (v - 0.02) / 0.835;
        vertDome = Math.sin(Math.pow(nv, 0.66) * Math.PI) * (1.26 - 0.36 * nv);
      }

      let zDepth = horizDome * vertDome * 1.38;

      // Double Ziplock ridge near top
      const zip1 = Math.abs(v - 0.866);
      const zip2 = Math.abs(v - 0.85);
      if (zip1 < 0.011 && absX < 0.95) {
        zDepth += Math.cos((zip1 / 0.011) * (Math.PI * 0.5)) * 0.09;
      }
      if (zip2 < 0.009 && absX < 0.95) {
        zDepth += Math.cos((zip2 / 0.009) * (Math.PI * 0.5)) * 0.06;
      }

      // Subtle plastic corner pull creases
      const crease =
        Math.sin((nx * 6.0 + v * 9.0) * 1.6) *
        Math.exp(-Math.pow(v - 0.72, 2) * 18.0) *
        0.032 *
        horizDome;
      zDepth += crease;

      const finalZ = (zDepth + 0.009) * (isBackFace ? -1 : 1);
      pos.setX(i, xCoord);
      pos.setZ(i, finalZ);

      if (isBackFace) {
        uvs.setX(i, 1.0 - u);
      }
    }

    if (isBackFace) {
      const index = geo.getIndex();
      const arr = index.array;
      for (let i = 0; i < arr.length; i += 3) {
        const tmp = arr[i + 1];
        arr[i + 1] = arr[i + 2];
        arr[i + 2] = tmp;
      }
      index.needsUpdate = true;
    }

    geo.computeVertexNormals();
    return geo;
  }

  function createBottomGussetGeometry() {
    const gussetGeo = new THREE.PlaneGeometry(6.5, 2.1, 48, 18);
    const pos = gussetGeo.attributes.position;
    const uvs = gussetGeo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const u = uvs.getX(i);
      const v = uvs.getY(i);
      const nx = (u - 0.5) * 2.0;
      const nz = (v - 0.5) * 2.0;
      const x = nx * 3.22;
      const z = nz * 1.12 * Math.cos(nx * Math.PI * 0.48);
      const y = -5.54 + Math.cos(nz * Math.PI * 0.5) * Math.cos(nx * Math.PI * 0.45) * 0.4;
      pos.setXYZ(i, x, y, z);
    }
    gussetGeo.computeVertexNormals();
    return gussetGeo;
  }

  const sharedFrontGeo = createDoypackFaceGeometry(false);
  const sharedBackGeo = createDoypackFaceGeometry(true);
  const sharedGussetGeo = createBottomGussetGeometry();

  // Soft radial floor shadow texture
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 256;
  shadowCanvas.height = 256;
  const sCtx = shadowCanvas.getContext('2d');
  const sGrad = sCtx.createRadialGradient(128, 128, 8, 128, 128, 120);
  sGrad.addColorStop(0, 'rgba(0, 0, 0, 0.58)');
  sGrad.addColorStop(0.55, 'rgba(0, 0, 0, 0.22)');
  sGrad.addColorStop(1, 'rgba(0, 0, 0, 0.0)');
  sCtx.fillStyle = sGrad;
  sCtx.fillRect(0, 0, 256, 256);
  const sharedShadowTex = new THREE.CanvasTexture(shadowCanvas);

  // Procedural Bump Map for Heat-Seal Serrations + Ziplock + Pouch Micro-Folds
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 512;
  bumpCanvas.height = 768;
  const bCtx = bumpCanvas.getContext('2d');
  const bImg = bCtx.createImageData(512, 768);
  for (let y = 0; y < 768; y++) {
    const ny = y / 768;
    for (let x = 0; x < 512; x++) {
      const nx = x / 512;
      const idx = (y * 512 + x) * 4;
      const isSideSeal = nx < 0.055 || nx > 0.945;
      const isTopSeal = ny < 0.105;
      const isZip = Math.abs(ny - 0.135) < 0.015;
      let val = 128;
      if (isSideSeal || isTopSeal) {
        val = 120 + Math.sin(y * 1.6) * Math.sin(x * 1.6) * 28;
      } else if (isZip) {
        val = 235;
      } else {
        val = 128 + Math.sin(nx * 14.0 + ny * 10.0) * 10;
      }
      bImg.data[idx] = bImg.data[idx + 1] = bImg.data[idx + 2] = val;
      bImg.data[idx + 3] = 255;
    }
  }
  bCtx.putImageData(bImg, 0, 0);
  const sharedBumpTex = new THREE.CanvasTexture(bumpCanvas);

  // Cache of loaded & cleaned Three.js textures per flavor
  const flavorPalette = {
    tradicional: { gussetColor: 0xd9cbb8, bgRgb: [227, 214, 195] },
    cacau:       { gussetColor: 0x2b1615, bgRgb: [56, 30, 29] },
    salgada:     { gussetColor: 0x0f2b20, bgRgb: [20, 52, 40] },
    proteica:    { gussetColor: 0x062f38, bgRgb: [8, 56, 67] }
  };

  const materialBanks = {}; // key -> { front200, front50, back, gusset }

  function createStudioPouchCanvas(img, cropRect, edgeRgb, is50g) {
    const W = 900;
    const H = 1350;
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d');

    // Fill background with exact pouch seal color so outer edges never show white corners
    ctx.fillStyle = `rgb(${edgeRgb[0]}, ${edgeRgb[1]}, ${edgeRgb[2]})`;
    ctx.fillRect(0, 0, W, H);

    ctx.drawImage(
      img,
      cropRect.x,
      cropRect.y,
      cropRect.w,
      cropRect.h,
      0,
      0,
      W,
      H
    );

    // Clamp outer 34px on left & right and 18px on top/bottom from inner seal pixels
    // so any transparent/white die-cut background around the WebP pouch disappears 100%
    const imgData = ctx.getImageData(0, 0, W, H);
    const d = imgData.data;
    const marginX = 44;

    for (let y = 0; y < H; y++) {
      const row = y * W * 4;
      const leftSample = row + marginX * 4;
      const rightSample = row + (W - 1 - marginX) * 4;

      for (let x = 0; x < marginX; x++) {
        const i = row + x * 4;
        // If pixel is very bright/white background or near edge, replace with inner seal pixel
        d[i] = d[leftSample];
        d[i + 1] = d[leftSample + 1];
        d[i + 2] = d[leftSample + 2];
        d[i + 3] = 255;
      }
      for (let x = W - marginX; x < W; x++) {
        const i = row + x * 4;
        d[i] = d[rightSample];
        d[i + 1] = d[rightSample + 1];
        d[i + 2] = d[rightSample + 2];
        d[i + 3] = 255;
      }
    }
    ctx.putImageData(imgData, 0, 0);

    // If 50g version of Tradicional/Cacau/Salgada, badge "50 G" cleanly at bottom
    if (is50g) {
      const sampleY = Math.floor(H * 0.855);
      const sampleX = Math.floor(W * 0.5);
      const p = ctx.getImageData(sampleX - 110, sampleY, 1, 1).data;
      ctx.fillStyle = `rgb(${p[0]}, ${p[1]}, ${p[2]})`;
      ctx.fillRect(W * 0.38, H * 0.825, W * 0.24, H * 0.055);

      ctx.font = '700 42px Arial, sans-serif';
      ctx.fillStyle = '#C99E48';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('5 0 G', W * 0.5, H * 0.854);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    tex.needsUpdate = true;
    return tex;
  }

  function initMaterialBanks(onAllReady) {
    const keys = ['tradicional', 'cacau', 'salgada'];
    let pending = keys.length * 2 + 1; // front + back for 3 flavors + 1 proteica sheet

    function markDone() {
      pending--;
      if (pending <= 0 && onAllReady) onAllReady();
    }

    keys.forEach((key) => {
      const data = window.GRANOLY_VR3_TEXTURES[key];
      const pal = flavorPalette[key];

      const frontMat200 = new THREE.MeshStandardMaterial({
        roughness: 0.42,
        metalness: 0.14,
        bumpMap: sharedBumpTex,
        bumpScale: 0.045,
        envMapIntensity: 1.25
      });

      const frontMat50 = new THREE.MeshStandardMaterial({
        roughness: 0.42,
        metalness: 0.14,
        bumpMap: sharedBumpTex,
        bumpScale: 0.045,
        envMapIntensity: 1.25
      });

      const backMat = new THREE.MeshStandardMaterial({
        roughness: 0.34,
        metalness: 0.08,
        bumpMap: sharedBumpTex,
        bumpScale: 0.035,
        envMapIntensity: 1.15
      });

      const gussetMat = new THREE.MeshStandardMaterial({
        color: pal.gussetColor,
        roughness: 0.6,
        metalness: 0.05,
        side: THREE.DoubleSide
      });

      materialBanks[key] = {
        front200: frontMat200,
        front50: frontMat50,
        back: backMat,
        gusset: gussetMat
      };

      const fImg = new Image();
      fImg.onload = () => {
        const crop = {
          x: fImg.width * 0.045,
          y: fImg.height * 0.018,
          w: fImg.width * 0.91,
          h: fImg.height * 0.964
        };
        frontMat200.map = createStudioPouchCanvas(fImg, crop, pal.bgRgb, false);
        frontMat200.needsUpdate = true;

        frontMat50.map = createStudioPouchCanvas(fImg, crop, pal.bgRgb, true);
        frontMat50.needsUpdate = true;
        markDone();
      };
      fImg.src = data.front;

      const bImg = new Image();
      bImg.onload = () => {
        const crop = { x: 0, y: 0, w: bImg.width, h: bImg.height };
        backMat.map = createStudioPouchCanvas(bImg, crop, [210, 210, 205], false);
        backMat.needsUpdate = true;
        markDone();
      };
      bImg.src = data.back;
    });

    // Proteica 200g and 50g extracted from granoly-proteica.webp (1536x1024)
    const protPal = flavorPalette.proteica;
    const protFront200 = new THREE.MeshStandardMaterial({
      roughness: 0.4,
      metalness: 0.16,
      bumpMap: sharedBumpTex,
      bumpScale: 0.045,
      envMapIntensity: 1.3
    });
    const protFront50 = new THREE.MeshStandardMaterial({
      roughness: 0.4,
      metalness: 0.16,
      bumpMap: sharedBumpTex,
      bumpScale: 0.045,
      envMapIntensity: 1.3
    });
    const protGusset = new THREE.MeshStandardMaterial({
      color: protPal.gussetColor,
      roughness: 0.6,
      side: THREE.DoubleSide
    });

    materialBanks.proteica = {
      front200: protFront200,
      front50: protFront50,
      back: materialBanks.tradicional.back, // Translucent granola back with nutrition table
      gusset: protGusset
    };

    const pImg = new Image();
    pImg.onload = () => {
      // In granoly-proteica.webp (1536 x 1024):
      // 50g pouch is at x=188..592, y=312..964
      // 200g pouch is at x=722..1356, y=38..964
      const crop200 = { x: 730, y: 42, w: 618, h: 918 };
      const crop50 = { x: 194, y: 316, w: 392, h: 644 };
      protFront200.map = createStudioPouchCanvas(pImg, crop200, protPal.bgRgb, false);
      protFront200.needsUpdate = true;

      protFront50.map = createStudioPouchCanvas(pImg, crop50, protPal.bgRgb, false);
      protFront50.needsUpdate = true;
      markDone();
    };
    pImg.src = window.GRANOLY_VR3_TEXTURES.proteica.sheet;
  }

  // Helper to assemble a 3D Pouch Group for a given flavor and size ('200g' or '50g')
  function createPouchInstance(flavorKey, sizeMode) {
    const bank = materialBanks[flavorKey] || materialBanks.tradicional;
    const group = new THREE.Group();

    const pouchBody = new THREE.Group();
    const frontMesh = new THREE.Mesh(sharedFrontGeo, sizeMode === '50g' ? bank.front50 : bank.front200);
    const backMesh = new THREE.Mesh(sharedBackGeo, bank.back);
    const gussetMesh = new THREE.Mesh(sharedGussetGeo, bank.gusset);

    pouchBody.add(frontMesh, backMesh, gussetMesh);

    if (sizeMode === '50g') {
      pouchBody.scale.set(0.71, 0.69, 0.76);
      pouchBody.position.y = -1.65;
    }

    const shadowMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(sizeMode === '50g' ? 6.0 : 8.2, sizeMode === '50g' ? 3.0 : 4.0),
      new THREE.MeshBasicMaterial({ map: sharedShadowTex, transparent: true, depthWrite: false })
    );
    shadowMesh.rotation.x = -Math.PI / 2;
    shadowMesh.position.set(0, -5.95, 0);

    group.add(pouchBody, shadowMesh);
    group.userData = { pouchBody, frontMesh, backMesh, gussetMesh, shadowMesh, sizeMode };
    return group;
  }

  function applyFlavorToPouchInstance(instanceGroup, flavorKey) {
    const bank = materialBanks[flavorKey];
    if (!bank) return;
    const { frontMesh, backMesh, gussetMesh, sizeMode } = instanceGroup.userData;
    frontMesh.material = sizeMode === '50g' ? bank.front50 : bank.front200;
    backMesh.material = bank.back;
    gussetMesh.material = bank.gusset;
  }

  // Create a clean WebGL Studio Renderer + Lighting for a container element
  function createStageRenderer(containerEl, cameraZ) {
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      38,
      containerEl.clientWidth / containerEl.clientHeight,
      0.1,
      150
    );
    camera.position.set(0, 0, cameraZ);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setSize(containerEl.clientWidth, containerEl.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.outputEncoding = THREE.sRGBEncoding;
    containerEl.appendChild(renderer.domElement);

    // Studio Lighting (Warm Golden Key + Crisp Fill + Rim)
    const ambient = new THREE.AmbientLight(0xffffff, 0.78);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xfff3d6, 1.35);
    keyLight.position.set(12, 16, 18);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xe5f0e8, 0.65);
    fillLight.position.set(-14, 6, 14);
    scene.add(fillLight);

    const backLight = new THREE.DirectionalLight(0xffe6b3, 0.95);
    backLight.position.set(0, 10, -18);
    scene.add(backLight);

    // Track visibility with IntersectionObserver so we only render visible canvases
    const stageObj = {
      containerEl,
      scene,
      camera,
      renderer,
      keyLight,
      isVisible: true
    };

    if ('IntersectionObserver' in window) {
      const obs = new IntersectionObserver(
        ([entry]) => {
          stageObj.isVisible = entry.isIntersecting;
        },
        { threshold: 0.02 }
      );
      obs.observe(containerEl);
    }

    window.addEventListener('resize', () => {
      if (!containerEl.clientWidth || !containerEl.clientHeight) return;
      camera.aspect = containerEl.clientWidth / containerEl.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(containerEl.clientWidth, containerEl.clientHeight);
    });

    return stageObj;
  }

  // Attach pointer drag rotation to a stage container
  function attachDragOrbit(containerEl, onDragDelta) {
    let dragging = false;
    let px = 0;
    let py = 0;

    containerEl.addEventListener('pointerdown', (e) => {
      dragging = true;
      px = e.clientX;
      py = e.clientY;
      containerEl.setPointerCapture?.(e.pointerId);
    });

    containerEl.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const dx = e.clientX - px;
      const dy = e.clientY - py;
      px = e.clientX;
      py = e.clientY;
      onDragDelta(dx, dy);
    });

    const stop = () => {
      dragging = false;
    };
    containerEl.addEventListener('pointerup', stop);
    containerEl.addEventListener('pointercancel', stop);
  }

  // --- 3. INITIALIZE ALL 4 3D STAGES ---
  initMaterialBanks(() => {
    const activeStages = [];

    // =========================================================================
    // STAGE A: #stage-trio-3d (Cacau, Tradicional, Salgada side-by-side in #linha)
    // =========================================================================
    const trioEl = document.getElementById('stage-trio-3d');
    if (trioEl) {
      const st = createStageRenderer(trioEl, 24.5);

      const pCacau = createPouchInstance('cacau', '200g');
      const pTrad = createPouchInstance('tradicional', '200g');
      const pSalg = createPouchInstance('salgada', '200g');

      pCacau.position.set(-7.6, -0.15, -1.2);
      pTrad.position.set(0, 0.15, 0.8);
      pSalg.position.set(7.6, -0.15, -1.2);

      st.scene.add(pCacau, pTrad, pSalg);

      let targetBaseY = 0;
      let targetBaseX = 0.03;
      let curBaseY = 0;
      let curBaseX = 0.03;

      attachDragOrbit(trioEl, (dx, dy) => {
        targetBaseY += dx * 0.011;
        targetBaseX = Math.max(-0.55, Math.min(0.55, targetBaseX + dy * 0.007));
      });

      document.getElementById('btn-trio-flip')?.addEventListener('click', () => {
        const isBack = Math.abs(targetBaseY % (Math.PI * 2)) > 1.5;
        targetBaseY = isBack ? 0 : Math.PI;
      });

      document.getElementById('btn-trio-reset')?.addEventListener('click', () => {
        targetBaseY = 0;
        targetBaseX = 0.03;
      });

      activeStages.push((t) => {
        if (!st.isVisible) return;
        curBaseY += (targetBaseY - curBaseY) * 0.08;
        curBaseX += (targetBaseX - curBaseX) * 0.08;

        //Responsive spacing on mobile vs desktop
        const spread = trioEl.clientWidth < 680 ? 5.2 : 7.6;
        pCacau.position.x = -spread;
        pSalg.position.x = spread;
        st.camera.position.z = trioEl.clientWidth < 680 ? 29.5 : 23.8;

        // Subtle scroll-linked golden light sweep + gentle floating
        st.keyLight.position.x = -14 + scrollPhaseLineup * 28;

        pCacau.userData.pouchBody.rotation.y = curBaseY + 0.34;
        pCacau.userData.pouchBody.rotation.x = curBaseX;
        pCacau.userData.pouchBody.rotation.z = -0.05;
        pCacau.userData.pouchBody.position.y = Math.sin(t * 1.4) * 0.14;

        pTrad.userData.pouchBody.rotation.y = curBaseY;
        pTrad.userData.pouchBody.rotation.x = curBaseX;
        pTrad.userData.pouchBody.position.y = Math.sin(t * 1.4 + 1.2) * 0.16;

        pSalg.userData.pouchBody.rotation.y = curBaseY - 0.34;
        pSalg.userData.pouchBody.rotation.x = curBaseX;
        pSalg.userData.pouchBody.rotation.z = 0.05;
        pSalg.userData.pouchBody.position.y = Math.sin(t * 1.4 + 2.4) * 0.14;

        st.renderer.render(st.scene, st.camera);
      });
    }

    // =========================================================================
    // STAGE B: #stage-flavor-3d (Interactive Flavor Selector in #sabores)
    // =========================================================================
    const flavorEl = document.getElementById('stage-flavor-3d');
    if (flavorEl) {
      const st = createStageRenderer(flavorEl, 19.5);
      const singlePouch = createPouchInstance('tradicional', '200g');
      st.scene.add(singlePouch);

      let targetRotY = -0.18;
      let targetRotX = 0.03;
      let curRotY = -0.18;
      let curRotX = 0.03;

      attachDragOrbit(flavorEl, (dx, dy) => {
        targetRotY += dx * 0.011;
        targetRotX = Math.max(-0.65, Math.min(0.65, targetRotX + dy * 0.008));
      });

      const btnFront = document.getElementById('btn-single-front');
      const btnBack = document.getElementById('btn-single-back');
      const btnSide = document.getElementById('btn-single-side');
      const viewBtns = [btnFront, btnBack, btnSide];

      function setActiveViewBtn(activeBtn) {
        viewBtns.forEach((b) => b && b.classList.toggle('active', b === activeBtn));
      }

      btnFront?.addEventListener('click', () => {
        targetRotY = -0.18;
        targetRotX = 0.03;
        setActiveViewBtn(btnFront);
      });
      btnBack?.addEventListener('click', () => {
        targetRotY = Math.PI - 0.12;
        targetRotX = 0.03;
        setActiveViewBtn(btnBack);
      });
      btnSide?.addEventListener('click', () => {
        targetRotY = Math.PI * 0.5;
        targetRotX = 0.08;
        setActiveViewBtn(btnSide);
      });

      // Hook up the flavor selector buttons (Tradicional, Cacau, Salgada)
      const panel = document.querySelector('.flavors');
      const flavorText = document.querySelector('#flavor-description');
      const flavorDetails = {
        tradicional: ['Tradicional', 'Com frutas, na tigela do café da manhã.'],
        cacau: ['Cacau', 'Para uma tigela de granola com sabor de cacau.'],
        salgada: ['Salgada', 'Uma cobertura crocante para saladas.']
      };

      const choices = [...document.querySelectorAll('[data-key]')];
      for (const button of choices) {
        button.addEventListener('click', () => {
          const key = button.dataset.key;
          const [, description] = flavorDetails[key];
          if (panel) panel.dataset.flavor = key;
          if (flavorText) flavorText.textContent = description;

          for (const option of choices) {
            option.setAttribute('aria-pressed', String(option === button));
          }

          // Smooth 360 spin while swapping the 3D pouch texture & back nutrition label
          targetRotY += Math.PI * 2;
          setTimeout(() => {
            applyFlavorToPouchInstance(singlePouch, key);
          }, 180);
        });
      }

      activeStages.push((t) => {
        if (!st.isVisible) return;
        curRotY += (targetRotY - curRotY) * 0.085;
        curRotX += (targetRotX - curRotX) * 0.085;

        singlePouch.userData.pouchBody.rotation.y = curRotY;
        singlePouch.userData.pouchBody.rotation.x = curRotX;
        singlePouch.userData.pouchBody.position.y = Math.sin(t * 1.5) * 0.16;

        st.renderer.render(st.scene, st.camera);
      });
    }

    // =========================================================================
    // STAGE C: #stage-sizes-3d (50g vs 200g 3D Comparison in #formatos)
    // =========================================================================
    const sizesEl = document.getElementById('stage-sizes-3d');
    if (sizesEl) {
      const st = createStageRenderer(sizesEl, 21.0);
      const pouch50 = createPouchInstance('tradicional', '50g');
      const pouch200 = createPouchInstance('tradicional', '200g');

      pouch50.position.set(-4.1, 0, 0.3);
      pouch200.position.set(3.2, 0.15, 0);
      st.scene.add(pouch50, pouch200);

      let targetY = -0.14;
      let targetX = 0.04;
      let curY = -0.14;
      let curX = 0.04;

      attachDragOrbit(sizesEl, (dx, dy) => {
        targetY += dx * 0.011;
        targetX = Math.max(-0.55, Math.min(0.55, targetX + dy * 0.008));
      });

      const sizeFlavorBtns = document.querySelectorAll('[data-size-flavor]');
      sizeFlavorBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          const flv = btn.getAttribute('data-size-flavor');
          sizeFlavorBtns.forEach((b) => b.classList.toggle('active', b === btn));
          applyFlavorToPouchInstance(pouch50, flv);
          applyFlavorToPouchInstance(pouch200, flv);
          targetY += Math.PI * 2;
        });
      });

      document.getElementById('btn-sizes-flip')?.addEventListener('click', () => {
        const isBack = Math.abs(targetY % (Math.PI * 2)) > 1.5;
        targetY = isBack ? -0.14 : Math.PI - 0.14;
      });

      activeStages.push((t) => {
        if (!st.isVisible) return;
        curY += (targetY - curY) * 0.085;
        curX += (targetX - curX) * 0.085;

        pouch50.userData.pouchBody.rotation.y = curY + 0.14;
        pouch50.userData.pouchBody.rotation.x = curX;

        pouch200.userData.pouchBody.rotation.y = curY - 0.1;
        pouch200.userData.pouchBody.rotation.x = curX;

        st.renderer.render(st.scene, st.camera);
      });
    }

    // =========================================================================
    // STAGE D: #stage-proteica-3d (Granoly Proteica 50g & 200g in #lancamento)
    // =========================================================================
    const protEl = document.getElementById('stage-proteica-3d');
    if (protEl) {
      const st = createStageRenderer(protEl, 21.0);
      const prot50 = createPouchInstance('proteica', '50g');
      const prot200 = createPouchInstance('proteica', '200g');

      prot50.position.set(-4.2, 0, 0.4);
      prot200.position.set(3.2, 0.15, 0);
      st.scene.add(prot50, prot200);

      let targetY = -0.15;
      let targetX = 0.04;
      let curY = -0.15;
      let curX = 0.04;

      attachDragOrbit(protEl, (dx, dy) => {
        targetY += dx * 0.011;
        targetX = Math.max(-0.55, Math.min(0.55, targetX + dy * 0.008));
      });

      document.getElementById('btn-prot-flip')?.addEventListener('click', () => {
        const isBack = Math.abs(targetY % (Math.PI * 2)) > 1.5;
        targetY = isBack ? -0.15 : Math.PI - 0.15;
      });

      activeStages.push((t) => {
        if (!st.isVisible) return;
        curY += (targetY - curY) * 0.085;
        curX += (targetX - curX) * 0.085;

        prot50.userData.pouchBody.rotation.y = curY + 0.15;
        prot50.userData.pouchBody.rotation.x = curX;
        prot50.userData.pouchBody.position.y = -1.65 + Math.sin(t * 1.4) * 0.12;

        prot200.userData.pouchBody.rotation.y = curY - 0.12;
        prot200.userData.pouchBody.rotation.x = curX;
        prot200.userData.pouchBody.position.y = Math.sin(t * 1.4 + 1.0) * 0.15;

        st.renderer.render(st.scene, st.camera);
      });
    }

    // Master Animation Loop for all visible 3D packaging stages
    const clock = new THREE.Clock();
    function animateAll() {
      requestAnimationFrame(animateAll);
      const t = clock.getElapsedTime();
      for (let i = 0; i < activeStages.length; i++) {
        activeStages[i](t);
      }
    }
    animateAll();
  });
})();
