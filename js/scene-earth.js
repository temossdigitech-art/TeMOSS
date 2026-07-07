// TeMOSS Digitech — Earth backdrop for contact page.
// Fixed full-bleed canvas behind the form. Slow auto-rotation + drag-to-rotate. Star field + atmospheric glow.

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const canvas = document.getElementById('earth-canvas');
if (canvas) init(canvas);

function init(canvas) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0a0a0a);

  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200);
  camera.position.set(0, 0, 5);
  camera.lookAt(0, 0, 0);

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;

  // Lighting
  const sun = new THREE.DirectionalLight(0xfff1da, 1.6);
  sun.position.set(5, 2, 4);
  scene.add(sun);
  scene.add(new THREE.HemisphereLight(0x202028, 0x000000, 0.25));
  const rim = new THREE.DirectionalLight(0x6b88c4, 0.4);
  rim.position.set(-5, -1, -3);
  scene.add(rim);

  // Earth root (rotates from drag + auto-rotation)
  const earth = new THREE.Group();
  scene.add(earth);

  // Atmospheric glow sprite (drawn behind earth)
  const glowCanvas = document.createElement('canvas');
  glowCanvas.width = 256;
  glowCanvas.height = 256;
  const gctx = glowCanvas.getContext('2d');
  const gradient = gctx.createRadialGradient(128, 128, 10, 128, 128, 128);
  gradient.addColorStop(0, 'rgba(107, 136, 196, 0.12)');
  gradient.addColorStop(0.5, 'rgba(107, 136, 196, 0.06)');
  gradient.addColorStop(1, 'rgba(107, 136, 196, 0)');
  gctx.fillStyle = gradient;
  gctx.fillRect(0, 0, 256, 256);
  const glowTexture = new THREE.CanvasTexture(glowCanvas);
  glowTexture.needsUpdate = true;
  const glowMat = new THREE.SpriteMaterial({
    map: glowTexture,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const glowSprite = new THREE.Sprite(glowMat);
  glowSprite.scale.set(8, 8, 1);
  scene.add(glowSprite);

  // Load earth GLB
  const loader = new GLTFLoader();
  loader.load(
    'GLB/earth.glb',
    (gltf) => {
      const model = gltf.scene;
      const box = new THREE.Box3().setFromObject(model);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      model.position.sub(center);
      const maxDim = Math.max(size.x, size.y, size.z);
      const scale = 3.2 / maxDim;
      model.scale.setScalar(scale);
      // Slight tilt for realism.
      model.rotation.z = 0.41;
      earth.add(model);
    },
    undefined,
    (err) => console.warn('Earth GLB failed to load:', err)
  );

  // Star field — Points distributed on a large sphere.
  const starCount = 1500;
  const starGeo = new THREE.BufferGeometry();
  const positions = new Float32Array(starCount * 3);
  const sizes = new Float32Array(starCount);
  for (let i = 0; i < starCount; i++) {
    // Uniform points on a sphere of radius 60..90
    const r = 60 + Math.random() * 30;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
    positions[i * 3 + 2] = r * Math.cos(phi);
    sizes[i] = 0.3 + Math.random() * 0.9;
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  starGeo.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
  const starMat = new THREE.PointsMaterial({
    color: 0xffffff,
    size: 0.6,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  const stars = new THREE.Points(starGeo, starMat);
  scene.add(stars);

  // --- Drag-to-rotate interactivity ---
  const drag = { active: false, lastX: 0, lastY: 0, targetX: 0, targetY: 0, currentX: 0, currentY: 0 };
  canvas.style.cursor = 'grab';

  canvas.addEventListener('pointerdown', (e) => {
    drag.active = true;
    drag.lastX = e.clientX;
    drag.lastY = e.clientY;
    try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
    canvas.style.cursor = 'grabbing';
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!drag.active) return;
    const dx = e.clientX - drag.lastX;
    const dy = e.clientY - drag.lastY;
    drag.targetX += dx * 0.005;
    drag.targetY = Math.max(-1.2, Math.min(1.2, drag.targetY + dy * 0.005));
    drag.lastX = e.clientX;
    drag.lastY = e.clientY;
  });

  const end = (e) => {
    drag.active = false;
    try { canvas.releasePointerCapture(e.pointerId); } catch (_) {}
    canvas.style.cursor = 'grab';
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);

  // Sizing — uses window, not a parent (the canvas is fixed full-bleed).
  function resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.floor(w * dpr));
    canvas.height = Math.max(1, Math.floor(h * dpr));
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  }
  resize();
  window.addEventListener('resize', resize);

  function frame() {
    // Base auto-rotation
    earth.rotation.y += 0.0009;

    // Blend drag input with spring-back when released
    drag.currentX += (drag.targetX - drag.currentX) * 0.06;
    drag.currentY += (drag.targetY - drag.currentY) * 0.06;

    // If not dragging, slowly return drag offset toward zero
    if (!drag.active) {
      drag.targetX *= 0.98;
      drag.targetY *= 0.98;
    }

    earth.rotation.y += drag.currentX;
    earth.rotation.x += drag.currentY;

    // Stars rotate independently (slower, opposite direction for parallax)
    stars.rotation.y += 0.00008;

    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
