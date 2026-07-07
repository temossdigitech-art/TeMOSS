// TeMOSS Digitech — Robot GLB scene.
// Exported as initRobotScene(canvas, mode) so a page can spin up one or more
// robot scenes (e.g., a hero one and an ambient one on the same page).
// Mode is "hero" (draggable, framed large) or "ambient" (no input, slow rotation).

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { fitCanvasToContainer } from './app.js';

export function initRobotScene(canvas, mode = 'hero') {
  const isAmbient = mode === 'ambient';
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(isAmbient ? 32 : 38, 1, 0.1, 100);
  camera.position.set(0, 0.4, isAmbient ? 3.6 : 3.4);
  camera.lookAt(0, 0, 0);

  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  // Lighting — warm key + cool fill, cinematic and minimal.
  const hemi = new THREE.HemisphereLight(0xfff4e8, 0x141416, 0.55);
  scene.add(hemi);

  const key = new THREE.DirectionalLight(0xfff0d8, 1.4);
  key.position.set(2.5, 3, 2.5);
  scene.add(key);

  const fill = new THREE.DirectionalLight(0x8a9bd6, 0.35);
  fill.position.set(-2.5, 1, -1);
  scene.add(fill);

  const rim = new THREE.DirectionalLight(0xffffff, 0.6);
  rim.position.set(0, 2, -3);
  scene.add(rim);

  const root = new THREE.Group();
  scene.add(root);

  const loader = new GLTFLoader();
  loader.load(
    'GLB/robot_love_death_and_robots.glb',
    (gltf) => {
      const model = gltf.scene;
      const box = new THREE.Box3().setFromObject(model);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      model.position.sub(center);
      const maxDim = Math.max(size.x, size.y, size.z);
      const targetSize = isAmbient ? 1.6 : 1.8;
      const scale = targetSize / maxDim;
      model.scale.setScalar(scale);
      // Lift so the model's bottom sits near y=0.
      model.position.y += (size.y * scale) / 2;

      model.traverse((obj) => {
        if (obj.isMesh && obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach((m) => {
            if (m && 'envMapIntensity' in m) m.envMapIntensity = 0.8;
            if (m && 'metalness' in m) m.metalness = Math.min(1, (m.metalness || 0) + 0.15);
            if (m && 'roughness' in m) m.roughness = Math.max(0.25, (m.roughness || 0.5) - 0.1);
          });
        }
      });

      root.add(model);
      canvas.dispatchEvent(new CustomEvent('robot-loaded'));
      // Hide the loading spinner in the parent
      const loader = canvas.parentElement?.querySelector('.hero-visual-loader');
      if (loader) loader.classList.add('is-done');
    },
    undefined,
    (err) => console.warn('Robot GLB failed to load:', err)
  );

  // Drag-to-rotate, hero only.
  const drag = { active: false, lastX: 0, lastY: 0, targetX: 0, targetY: 0, currentX: 0, currentY: 0 };
  if (!isAmbient) {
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
      drag.targetX += dx * 0.01;
      drag.targetY = Math.max(-0.8, Math.min(0.8, drag.targetY + dy * 0.01));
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
  }

  const resize = () => fitCanvasToContainer(canvas, camera);
  resize();
  window.addEventListener('resize', resize);

  const clock = new THREE.Clock();
  function frame() {
    const t = clock.getElapsedTime();
    if (isAmbient) {
      root.rotation.y += 0.004;
      root.position.y = Math.sin(t * 0.8) * 0.05;
    } else {
      drag.currentX += (drag.targetX - drag.currentX) * 0.08;
      drag.currentY += (drag.targetY - drag.currentY) * 0.08;
      root.rotation.y = drag.currentX + Math.sin(t * 0.25) * 0.04;
      root.rotation.x = drag.currentY;
      root.position.y = Math.sin(t * 0.9) * 0.02;
    }
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

// Auto-init: if a canvas with id "robot-canvas" or "ambient-canvas" exists, mount.
// Pages that want to mount multiple scenes can import initRobotScene directly.
const autoCanvas =
  document.getElementById('robot-canvas') ||
  document.getElementById('ambient-canvas');
if (autoCanvas) {
  const mode = autoCanvas.dataset.mode === 'ambient' ? 'ambient' : 'hero';
  initRobotScene(autoCanvas, mode);
}
