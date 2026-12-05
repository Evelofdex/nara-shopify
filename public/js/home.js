import * as THREE from 'three';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// 1. Hero 3D: load /models/tas/sling.glb, berputar halus & bereaksi saat scroll
(function initHero3D() {
  const container = document.getElementById('hero-3d-canvas');
  const placeholder = document.getElementById('hero-3d-placeholder');
  const modelUrl = container?.dataset.model;
  if (!container || !modelUrl) return;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(
    35,
    container.clientWidth / (container.clientHeight || 1),
    0.1,
    100
  );
  camera.position.set(0, 0.25, 4.2);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.className = 'h-full w-full';

  // Pencahayaan lembut
  scene.add(new THREE.AmbientLight(0xffffff, 1.4));
  const keyLight = new THREE.DirectionalLight(0xffffff, 1.8);
  keyLight.position.set(3, 5, 4);
  scene.add(keyLight);
  const rimLight = new THREE.DirectionalLight(0xffffff, 0.8);
  rimLight.position.set(-3, 2, -3);
  scene.add(rimLight);

  let model = null;
  const dracoLoader = new DRACOLoader();
  dracoLoader.setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/libs/draco/gltf/');

  const loader = new GLTFLoader();
  loader.setDRACOLoader(dracoLoader);
  loader.load(
    modelUrl,
    (gltf) => {
      model = gltf.scene;

      // Auto-center & auto-scale agar pas di frame hero
      const box = new THREE.Box3().setFromObject(model);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      const maxDim = Math.max(size.x, size.y, size.z) || 1;
      const scale = 1.5 / maxDim;

      model.scale.setScalar(scale);
      model.position.sub(center.multiplyScalar(scale));
      model.position.y += 0.65; // sedikit di atas teks bawah

      scene.add(model);
      if (placeholder) placeholder.style.display = 'none';
      container.appendChild(renderer.domElement);
    },
    undefined,
    (err) => {
      console.error('Gagal load model 3D hero:', err);
    }
  );

  function onResize() {
    if (!container.clientWidth || !container.clientHeight) return;
    camera.aspect = container.clientWidth / container.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(container.clientWidth, container.clientHeight);
  }
  window.addEventListener('resize', onResize);

  let pointerX = 0;
  let pointerY = 0;
  window.addEventListener(
    'pointermove',
    (e) => {
      pointerX = (e.clientX / window.innerWidth) * 2 - 1;
      pointerY = (e.clientY / window.innerHeight) * 2 - 1;
    },
    { passive: true }
  );

  function animate() {
    requestAnimationFrame(animate);
    if (model) {
      const scrollProgress = Math.min(window.scrollY / 600, 1);
      const targetRotY = pointerX * 0.85;
      const targetRotX = pointerY * 0.35 + scrollProgress * 0.35;

      model.rotation.y += (targetRotY - model.rotation.y) * 0.08;
      model.rotation.x += (targetRotX - model.rotation.x) * 0.08;
      camera.position.z = 4.2 - scrollProgress * 0.5;
    }
    renderer.render(scene, camera);
  }
  animate();
})();

// 2. Story Scene: progress scroll 0% - 100%
(function initStoryScroll() {
  const storySection = document.getElementById('story-section');
  const progressBar = document.getElementById('story-progress-bar');
  const progressLabel = document.getElementById('story-progress-label');

  function updateStoryScroll() {
    if (!storySection || !progressBar || !progressLabel) return;
    const rect = storySection.getBoundingClientRect();
    const viewH = window.innerHeight;
    const raw = (viewH - rect.top) / (viewH + rect.height);
    const progress = Math.max(0, Math.min(1, raw));
    const pct = Math.round(progress * 100);

    progressBar.style.width = `${pct}%`;
    progressLabel.textContent = `${pct}%`;

    window.dispatchEvent(new CustomEvent('nara:story-scroll', { detail: { progress } }));
  }

  window.addEventListener('scroll', updateStoryScroll, { passive: true });
  updateStoryScroll();
})();
