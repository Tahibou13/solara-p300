import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildMachine } from './model.js';

export function createStage(canvas, { width, height, pixelRatio = 1, shadows = true } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(width, height, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.localClippingEnabled = true;
  renderer.shadowMap.enabled = shadows;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.9;

  const key = new THREE.DirectionalLight('#fff4e6', 2.2);
  key.position.set(1.6, 3.0, 2.2);
  key.castShadow = shadows;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -1.7, right: 1.7, top: 1.9, bottom: -0.6, near: 0.5, far: 9 });
  key.shadow.radius = 6;
  key.shadow.bias = -0.0004;
  scene.add(key);
  const rim = new THREE.DirectionalLight('#ffd2a8', 1.2);
  rim.position.set(-2, 1.5, -2);
  scene.add(rim);
  scene.add(new THREE.HemisphereLight('#ffffff', '#f0c9a8', 0.35));

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.ShadowMaterial({ opacity: 0.22 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0.12; // niveau du sol (DIM.floorY)
  ground.receiveShadow = true;
  scene.add(ground);

  const machine = buildMachine();
  scene.add(machine.root);

  const camera = new THREE.PerspectiveCamera(30, width / height, 0.05, 30);
  const target = new THREE.Vector3(-0.05, 0.75, 0);

  function orbit(az, el, dist, tgt = target) {
    camera.position.set(tgt.x + dist * Math.cos(el) * Math.sin(az), tgt.y + dist * Math.sin(el), tgt.z + dist * Math.cos(el) * Math.cos(az));
    camera.lookAt(tgt);
  }
  function resize(w, h) { renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  function project(obj, offset = [0, 0, 0]) {
    const v = new THREE.Vector3();
    obj.getWorldPosition(v); v.add(new THREE.Vector3(...offset)); v.project(camera);
    return { x: (v.x + 1) / 2, y: (1 - v.y) / 2 };
  }
  return { THREE, renderer, scene, camera, machine, target, orbit, resize, project, render: () => renderer.render(scene, camera) };
}
