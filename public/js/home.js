import * as THREE from 'three';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// 1. Hero 3D: load /models/tas/sling.glb, auto-spin horizontal + interaksi saat kursor melewati area tas
let heroAutoSpin = 0.004;   // kecepatan putar otomatis horizontal
let heroSensitivityX = 3.5; // sensitivitas gerak kiri-kanan saat kursor di area tas
let heroSensitivityY = 1.5; // sensitivitas gerak atas-bawah saat kursor di area tas
let heroSmoothness = 0.08;  // kehalusan respon (0.01 - 1.0)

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
      model.position.y += 0.73; // sedikit di atas teks bawah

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

  let lastPointerX = null;
  let lastPointerY = null;
  let targetRotY = 0;
  let targetRotX = 0;
  let isOverBag = false;

  function checkOverBag(clientX, clientY) {
    const rect = container.getBoundingClientRect();
    const minX = rect.left + rect.width * 0.2;
    const maxX = rect.right - rect.width * 0.2;
    const minY = rect.top;
    const maxY = rect.top + rect.height * 0.78;
    return clientX >= minX && clientX <= maxX && clientY >= minY && clientY <= maxY;
  }

  window.addEventListener(
    'pointermove',
    (e) => {
      isOverBag = checkOverBag(e.clientX, e.clientY);
      if (!isOverBag) {
        lastPointerX = null;
        lastPointerY = null;
        return;
      }

      if (lastPointerX !== null && lastPointerY !== null) {
        const deltaX = (e.clientX - lastPointerX) / window.innerWidth;
        const deltaY = (e.clientY - lastPointerY) / window.innerHeight;
        targetRotY += deltaX * heroSensitivityX;
        targetRotX = Math.max(-0.6, Math.min(0.6, targetRotX + deltaY * heroSensitivityY));
      }
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;
    },
    { passive: true }
  );

  function animate() {
    requestAnimationFrame(animate);
    if (model) {
      targetRotY += heroAutoSpin;
      if (!isOverBag) {
        targetRotX += (0 - targetRotX) * 0.04;
      }

      const scrollProgress = Math.min(window.scrollY / 600, 1);
      const goalRotX = targetRotX + scrollProgress * 0.35;

      model.rotation.y += (targetRotY - model.rotation.y) * heroSmoothness;
      model.rotation.x += (goalRotX - model.rotation.x) * heroSmoothness;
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

// 3. Product Card 3D Parallax: kartu miring 3D + gambar depth mengikuti kursor saat hover
let productTiltMax = 10;          // kemiringan 3D maksimal (derajat)
let productParallaxStrength = 14; // jarak geser gambar (px)
let productParallaxScale = 1.08;  // zoom gambar saat hover agar tepi tetap rapi

(function initProductParallax() {
  const cards = document.querySelectorAll('.product-parallax-card');
  cards.forEach((card) => {
    const img = card.querySelector('.product-parallax-img');
    if (!img) return;

    card.style.transformStyle = 'preserve-3d';
    card.style.transition = 'transform 150ms ease-out, box-shadow 150ms ease-out';

    card.addEventListener('pointermove', (e) => {
      const rect = card.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width - 0.5;
      const ny = (e.clientY - rect.top) / rect.height - 0.5;

      const rotX = (-ny * productTiltMax * 2).toFixed(2);
      const rotY = (nx * productTiltMax * 2).toFixed(2);
      const moveX = (-nx * productParallaxStrength).toFixed(2);
      const moveY = (-ny * productParallaxStrength).toFixed(2);

      card.style.transform = `perspective(800px) rotateX(${rotX}deg) rotateY(${rotY}deg)`;
      img.style.transform = `translate3d(${moveX}px, ${moveY}px, 24px) scale(${productParallaxScale})`;
    });

    card.addEventListener('pointerleave', () => {
      card.style.transform = '';
      img.style.transform = '';
    });
  });
})();

// 4. Collection Shuffle Reveal: kotak kecil keluar berurutan dari balik kotak utama saat masuk viewport
(function initCollectionShuffle() {
  const blocks = document.querySelectorAll('.collection-block');
  if (!blocks.length) return;

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const items = entry.target.querySelectorAll('.collection-shuffle-item');
        items.forEach((item, idx) => {
          item.style.transitionDelay = `${idx * 90}ms`;
          item.classList.remove(
            'scale-75',
            'translate-x-[125%]',
            '-translate-x-[125%]',
            '-translate-y-[125%]'
          );
          item.classList.add('scale-100', 'translate-x-0', 'translate-y-0');
        });
        observer.unobserve(entry.target);
      });
    },
    { threshold: 0.75 }
  );

  blocks.forEach((block) => observer.observe(block));
})();
