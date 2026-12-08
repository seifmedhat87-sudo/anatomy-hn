import * as THREE from './vendor/three.module.min.js';
import { OrbitControls } from './vendor/addons/controls/OrbitControls.js';
import { GLTFLoader } from './vendor/addons/loaders/GLTFLoader.js';

const host = document.getElementById('viewer');
const canvas = document.getElementById('gl');
const still = document.getElementById('still');
const resetBtn = document.getElementById('reset');
const statusEl = document.getElementById('vstatus');
const hint = host ? host.querySelector('.vhint') : null;

function fallback(reason) {
  if (host) host.classList.add('no-gl');
  if (canvas) canvas.style.display = 'none';
  if (still) still.hidden = false;
  if (resetBtn) resetBtn.hidden = true;
  if (hint) hint.textContent = 'Still image \u00b7 WebGL unavailable';
  if (statusEl) statusEl.textContent = reason || 'Static view: this browser cannot draw the 3D model.';
}

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'low-power' });
} catch (err) {
  fallback('Static view: this browser cannot draw the 3D model.');
  throw err;
}
if (!renderer.getContext()) { fallback('Static view: this browser cannot draw the 3D model.'); throw new Error('no webgl'); }

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xfbfaf6);

const camera = new THREE.PerspectiveCamera(32, 1, 0.01, 30);
const home = new THREE.Vector3();

scene.add(new THREE.HemisphereLight(0xffffff, 0x9aa3a8, 1.15));
const key = new THREE.DirectionalLight(0xffffff, 1.9);
key.position.set(1.1, 1.6, 1.5);
scene.add(key);
const fill = new THREE.DirectionalLight(0xffffff, 0.75);
fill.position.set(-1.4, 0.4, -1.1);
scene.add(fill);
const rim = new THREE.DirectionalLight(0xffffff, 0.5);
rim.position.set(0, -1.2, -0.8);
scene.add(rim);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.09;
controls.enablePan = false;
controls.rotateSpeed = 0.85;
controls.zoomSpeed = 0.9;
controls.minDistance = 0.35;
controls.maxDistance = 3.2;
controls.autoRotate = true;
controls.autoRotateSpeed = 1.4;

function stopSpin() { controls.autoRotate = false; }
renderer.domElement.addEventListener('pointerdown', stopSpin, { once: true });
renderer.domElement.addEventListener('wheel', stopSpin, { once: true, passive: true });
renderer.domElement.addEventListener('touchstart', stopSpin, { once: true, passive: true });

function resize() {
  const w = host.clientWidth;
  const h = host.clientHeight;
  if (!w || !h) return;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);

new GLTFLoader().load('assets/models/neck.glb', (gltf) => {
  const root = gltf.scene;
  const box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3());
  const mid = box.getCenter(new THREE.Vector3());
  root.position.sub(mid);
  scene.add(root);

  const span = Math.max(size.x, size.y, size.z);
  const dist = (span / 2) / Math.tan((camera.fov * Math.PI) / 360) * 1.45;
  home.set(dist * 0.42, size.y * 0.18, dist * 0.9);
  camera.position.copy(home);
  controls.target.set(0, 0, 0);
  controls.update();

  if (still) still.hidden = true;
  if (statusEl) statusEl.textContent = 'Drag to rotate. Pinch or scroll to zoom.';
  resize();

  renderer.setAnimationLoop(() => {
    controls.update();
    renderer.render(scene, camera);
  });
}, undefined, () => {
  fallback('Static view: the model file did not load.');
});

if (resetBtn) {
  resetBtn.addEventListener('click', () => {
    camera.position.copy(home);
    controls.target.set(0, 0, 0);
    controls.autoRotate = true;
    controls.update();
  });
}
