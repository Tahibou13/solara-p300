import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createStage } from './scene.js';

const box = document.getElementById('viewer');
const canvas = document.getElementById('v3d');
const st = createStage(canvas, { width: box.clientWidth, height: box.clientHeight, pixelRatio: Math.min(2, window.devicePixelRatio || 1) });
const controls = new OrbitControls(st.camera, canvas);
controls.target.set(-0.2, 0.86, 0);
controls.enableDamping = true;
controls.minDistance = 1.2;
controls.maxDistance = 7;
controls.maxPolarAngle = Math.PI * 0.49;
st.camera.position.set(2.0, 1.65, 3.6);
controls.update();

const modes = { assemblee: { explode: 0, cut: false, run: 0 }, eclatee: { explode: 1, cut: false, run: 0 }, coupe: { explode: 0, cut: true, run: 0 }, marche: { explode: 0, cut: false, run: 1 } };
let mode = 'marche';
let ex = 0, run = 0, fill = 0, pulp = 0, spin = 0, t = 0, last = performance.now();
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

function setMode(m) {
  mode = m;
  for (const b of document.querySelectorAll('#modes button')) b.setAttribute('aria-pressed', b.dataset.m === m);
  if (m === 'eclatee') controls.target.set(-0.15, 0.95, 0);
  else if (m === 'coupe') controls.target.set(-0.25, 0.92, 0);
  else controls.target.set(-0.2, 0.86, 0);
}
for (const b of document.querySelectorAll('#modes button')) b.addEventListener('click', () => setMode(b.dataset.m));
setMode(mode);

const ro = new ResizeObserver(() => st.resize(box.clientWidth, box.clientHeight));
ro.observe(box);

function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
  const m = modes[mode];
  ex += (m.explode - ex) * Math.min(1, dt * 4);
  run += (m.run - run) * Math.min(1, dt * 3);
  if (!reduce) spin += dt * (mode === 'marche' || mode === 'coupe' ? 7.33 : 0);
  if (mode === 'marche') { fill = Math.min(0.85, fill + dt * 0.06); pulp = Math.min(0.6, pulp + dt * 0.04); if (fill >= 0.85) { fill = 0.05; pulp = 0.05; } }
  st.machine.update({ t: reduce ? 1 : t, spin, explode: ex, cut: m.cut, run: run, fill, pulp, pile: true });
  controls.update();
  st.render();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
document.getElementById('vload').remove();
