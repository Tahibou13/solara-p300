// Solara P300 — presse à vis continue pour oranges pelées
// Modèle 3D paramétrique (unités : mètres). X = axe de la machine, Y = haut, Z = avant.
// Le sol est à y = DIM.floorY (les hauteurs « au sol » se lisent y − floorY).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const DIM = {
  floorY: 0.12,         // niveau du sol dans la scène
  axisY: 0.80,          // axe de la vis (0,68 m au-dessus du sol)
  screenR: 0.062,       // alésage du tamis ET du fourreau (Ø124, sans épaulement)
  augerR: 0.060,        // filets Ø120 : jeu radial 2 mm
  troughR: 0.095,       // auge de récupération du jus
  feedX: [-0.235, -0.03],
  screenX: [-0.03, 0.37],
  pitchFeed: 0.12,      // pas en zone d'alimentation (avale une orange entière)
  pitchIn: 0.09,        // pas en entrée de tamis
  pitchOut: 0.05,       // pas en sortie
  coreIn: 0.020,        // noyau Ø40
  coreOut: 0.036,       // noyau Ø72 en sortie (canal de 24 mm : pépins non écrasés)
  neckX: -0.132, neckL: 0.20, neckW: 0.11,  // col 200 × 110 mm (section horizontale de la goulotte : 192 mm)
  chuteIn: 0.11,        // goulotte carrée 110 mm intérieur (ouverture ≤ 120 mm)
  chuteLen: 0.95,       // longueur de CHAQUE paroi (extrémités coupées à l'horizontale) ; ISO 13857 : ≥ 850 mm
  chuteDeg: 35,
  troughSlopeDeg: 3,
  coneMinGap: 0.005,
};

const pitchAt = (x) => {
  const [a, b] = DIM.screenX;
  if (x < a - 0.05) return DIM.pitchFeed;
  if (x < a) return DIM.pitchFeed + (DIM.pitchIn - DIM.pitchFeed) * ((x - (a - 0.05)) / 0.05);
  const k = Math.min(1, (x - a) / (b - a));
  return DIM.pitchIn + (DIM.pitchOut - DIM.pitchIn) * k;
};
const coreAt = (x) => {
  const [a, b] = DIM.screenX;
  if (x < a) return DIM.coreIn;
  const k = Math.min(1, (x - a) / (b - a));
  return DIM.coreIn + (DIM.coreOut - DIM.coreIn) * k;
};

function flightGeometry(x0, x1, rOut, thick) {
  const n = 900;
  const pos = [];
  const idx = [];
  let th = 0;
  const dx = (x1 - x0) / n;
  const ring = [];
  for (let i = 0; i <= n; i++) {
    const x = x0 + i * dx;
    const rc = coreAt(x) - 0.002;
    const c = Math.cos(th), s = Math.sin(th);
    // 4 sommets : intérieur/extérieur × face avant/arrière
    ring.push(pos.length / 3);
    pos.push(x - thick / 2, rc * c, rc * s);
    pos.push(x - thick / 2, rOut * c, rOut * s);
    pos.push(x + thick / 2, rOut * c, rOut * s);
    pos.push(x + thick / 2, rc * c, rc * s);
    th += (2 * Math.PI * dx) / pitchAt(x);
  }
  for (let i = 0; i < n; i++) {
    const a = ring[i], b = ring[i + 1];
    for (let k = 0; k < 4; k++) {
      const k2 = (k + 1) % 4;
      idx.push(a + k, b + k, b + k2, a + k, b + k2, a + k2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// Noyau conique de la vis
function coreGeometry(x0, x1) {
  const pts = [];
  const n = 40;
  pts.push(new THREE.Vector2(0, x0));
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n;
    pts.push(new THREE.Vector2(coreAt(x), x));
  }
  pts.push(new THREE.Vector2(0, x1));
  const g = new THREE.LatheGeometry(pts, 48);
  g.rotateZ(-Math.PI / 2);   // axe Y -> axe X (Ø40 côté entrée, Ø72 côté sortie)
  g.computeVertexNormals();
  return g;
}

function tubeX(r, x0, x1, seg = 64, open = false) {
  const g = new THREE.CylinderGeometry(r, r, x1 - x0, seg, 1, open);
  g.rotateZ(Math.PI / 2);
  g.translate((x0 + x1) / 2, 0, 0);
  return g;
}

function ringX(rIn, rOut, x, w) {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, rOut, 0, Math.PI * 2, false);
  const hole = new THREE.Path();
  hole.absarc(0, 0, rIn, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(shape, { depth: w, bevelEnabled: true, bevelSize: 0.002, bevelThickness: 0.002, bevelSegments: 2, curveSegments: 48 });
  g.rotateY(Math.PI / 2);
  g.translate(x - w / 2, 0, 0);
  return g;
}

// Orange pelée : quartiers marqués
function peeledOrangeGeometry(r) {
  const g = new THREE.SphereGeometry(r, 36, 24);
  const p = g.attributes.position;
  const col = [];
  const v = new THREE.Vector3();
  const flesh = new THREE.Color('#ff7400');
  const pith = new THREE.Color('#ffc27a');
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const phi = Math.atan2(v.z, v.x);
    const rho = Math.hypot(v.x, v.z) / r;
    const seg = Math.cos(phi * 11);
    const groove = Math.pow(Math.max(0, -seg), 6);
    const k = 1 - 0.05 * groove * rho + 0.012 * seg * rho;
    v.multiplyScalar(k);
    v.y *= 0.9;
    p.setXYZ(i, v.x, v.y, v.z);
    const c = flesh.clone().lerp(pith, groove * 0.8 * rho + (1 - rho) * 0.3);
    col.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

function perforatedTexture() {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  x.fillStyle = '#fff';
  x.fillRect(0, 0, 64, 64);
  x.fillStyle = '#000';
  x.beginPath(); x.arc(32, 32, 15, 0, Math.PI * 2); x.fill();
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(70, 64);
  return t;
}

// Générateur pseudo-aléatoire déterministe (vidéo reproductible)
function rng(seed) { return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646; }

// Demi-cylindre d'axe X : lower = moitié basse
function halfTubeX(r, x0, x1, lower, seg = 48) {
  const g = new THREE.CylinderGeometry(r, r, x1 - x0, seg, 1, true, lower ? Math.PI : 0, Math.PI);
  g.rotateZ(Math.PI / 2);
  g.translate((x0 + x1) / 2, 0, 0);
  return g;
}
function halfDiscX(r, x, lower) {
  const g = new THREE.CircleGeometry(r, 32, lower ? Math.PI : 0, Math.PI);
  g.rotateY(Math.PI / 2);
  g.translate(x, 0, 0);
  return g;
}

// Solide à 8 sommets (4 en bas puis 4 en haut, même ordre) : parois de goulotte coupées à l'horizontale
function hexa(pts) {
  const f = [[0, 1, 2, 3], [7, 6, 5, 4], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]];
  const pos = [];
  for (const [a, b, c, d] of f) for (const i of [a, b, c, a, c, d]) pos.push(pts[i].x, pts[i].y, pts[i].z);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

export function buildMachine() {
  const M = {
    orange: new THREE.MeshPhysicalMaterial({ color: '#f2661b', roughness: 0.38, clearcoat: 0.7, clearcoatRoughness: 0.15 }),
    steel: new THREE.MeshStandardMaterial({ color: '#dfe3e6', metalness: 1, roughness: 0.24, side: THREE.DoubleSide }),
    brushed: new THREE.MeshStandardMaterial({ color: '#b9bec4', metalness: 1, roughness: 0.42 }),
    graphite: new THREE.MeshStandardMaterial({ color: '#23262b', metalness: 0.3, roughness: 0.55 }),
    rubber: new THREE.MeshStandardMaterial({ color: '#141518', roughness: 0.9 }),
    white: new THREE.MeshStandardMaterial({ color: '#e9ecef', roughness: 0.6 }),
    clear: new THREE.MeshPhysicalMaterial({ color: '#eef8ff', metalness: 0, roughness: 0.05, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide, clearcoat: 1 }),
    fruit: new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.42, clearcoat: 0.4, clearcoatRoughness: 0.3 }),
    juice: new THREE.MeshPhysicalMaterial({ color: '#ff8a00', roughness: 0.12, emissive: '#a34400', emissiveIntensity: 0.35, clearcoat: 1 }),
    pulp: new THREE.MeshStandardMaterial({ color: '#f5a531', roughness: 0.75 }),
    green: new THREE.MeshStandardMaterial({ color: '#1f9d55', roughness: 0.4 }),
    red: new THREE.MeshStandardMaterial({ color: '#d8262c', roughness: 0.4 }),
    yellow: new THREE.MeshStandardMaterial({ color: '#f5c518', roughness: 0.5 }),
  };
  M.binMat = M.graphite.clone(); M.binMat.side = THREE.DoubleSide;
  const tex = perforatedTexture();
  if (tex) tex.repeat.set(110, 90);
  M.screen = new THREE.MeshStandardMaterial({ color: '#d4d8dc', metalness: 1, roughness: 0.3, side: THREE.DoubleSide, alphaMap: tex, alphaTest: tex ? 0.5 : 0 });

  const root = new THREE.Group();
  root.name = 'Solara_P300';
  const parts = {};
  const add = (name, parent = root) => { const g = new THREE.Group(); g.name = name; parent.add(g); parts[name] = g; return g; };
  const mesh = (geo, mat, parent, name) => { const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true; if (name) m.name = name; parent.add(m); return m; };
  const A = DIM.axisY, F = DIM.floorY;
  const deckTop = 0.632;

  // ---------- Châssis : tube acier peint + carrosserie pliée ----------
  const chassis = add('chassis');
  mesh(new RoundedBoxGeometry(0.94, 0.30, 0.42, 6, 0.045), M.orange, chassis, 'carrosserie').position.set(0, 0.47, 0);
  mesh(new RoundedBoxGeometry(0.76, 0.012, 0.40, 2, 0.005), M.brushed, chassis, 'plateau_inox').position.set(0.09, 0.626, 0);
  const legH = 0.32 - F;
  for (const [x, z] of [[-0.40, -0.16], [0.40, -0.16], [-0.40, 0.16], [0.40, 0.16]]) {
    mesh(new RoundedBoxGeometry(0.04, legH, 0.04, 2, 0.006), M.graphite, chassis, 'pied').position.set(x, F + legH / 2 + 0.01, z);
    mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.02, 32), M.rubber, chassis, 'patin_reglable').position.set(x, F + 0.01, z);
  }
  // grilles d'aération du moteur, avant et arrière (entrée et sortie d'air du ventilateur)
  for (const z of [0.205, -0.205]) for (let i = 0; i < 9; i++) mesh(new RoundedBoxGeometry(0.008, 0.2, 0.02, 1, 0.003), M.graphite, chassis, 'aeration_moteur').position.set(-0.45 + i * 0.016, 0.47, z);
  if (typeof document !== 'undefined') {
    const c = document.createElement('canvas'); c.width = 512; c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = '#c9ced3'; g.fillRect(0, 0, 512, 128);
    g.fillStyle = '#1d2024'; g.font = '700 64px Helvetica, Arial, sans-serif'; g.textBaseline = 'middle';
    g.fillText('SOLARA', 36, 66);
    g.fillStyle = '#f2661b'; g.font = '700 44px Helvetica, Arial, sans-serif'; g.fillText('P300', 340, 68);
    const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4;
    const np = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.04), new THREE.MeshStandardMaterial({ map: tx, metalness: 0.6, roughness: 0.35 }));
    np.name = 'plaque'; np.position.set(-0.10, 0.47, 0.2112); chassis.add(np);
  }
  const shelf = mesh(new RoundedBoxGeometry(0.24, 0.012, 0.22, 2, 0.005), M.brushed, chassis, 'tablette_pichet');
  shelf.position.set(0.33, 0.326, 0.30);
  for (const x of [0.23, 0.43]) mesh(new RoundedBoxGeometry(0.02, 0.012, 0.12, 1, 0.004), M.graphite, chassis).position.set(x, 0.318, 0.24);

  // ---------- Capot réducteur + commandes ----------
  const hood = add('capot');
  const hoodTop = 0.88;
  mesh(new RoundedBoxGeometry(0.17, hoodTop - 0.62, 0.42, 6, 0.04), M.orange, hood, 'capot_reducteur').position.set(-0.385, (hoodTop + 0.62) / 2, 0);
  const panel = mesh(new RoundedBoxGeometry(0.13, 0.17, 0.012, 3, 0.006), M.graphite, hood, 'coffret_commande_IP65');
  panel.position.set(-0.385, 0.74, 0.212);
  const btn = (mat, x, y, r) => { const b = mesh(new THREE.CylinderGeometry(r, r, 0.014, 32), mat, hood); b.rotation.x = Math.PI / 2; b.position.set(x, y, 0.22); return b; };
  btn(M.green, -0.415, 0.69, 0.012);
  btn(M.graphite, -0.355, 0.69, 0.012);
  const estop = btn(M.red, -0.385, 0.78, 0.022); estop.position.z = 0.226;
  mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.006, 32), M.yellow, hood).rotateX(Math.PI / 2).position.set(-0.385, 0.78, 0.219);
  const knob = mesh(new THREE.CylinderGeometry(0.013, 0.015, 0.02, 24), M.brushed, hood);
  knob.rotation.x = Math.PI / 2; knob.position.set(-0.385, 0.725, 0.226);

  // Motoréducteur roue-vis : moteur perpendiculaire à l'arbre de sortie, vertical vers le bas dans le châssis
  const motor = add('motoreducteur');
  mesh(new RoundedBoxGeometry(0.12, 0.13, 0.13, 3, 0.012), M.brushed, motor, 'reducteur_roue_vis').position.set(-0.39, A, 0);
  const mCyl = new THREE.CylinderGeometry(0.062, 0.062, 0.24, 48);
  mesh(mCyl, M.graphite, motor, 'moteur_1_1kW_triphase').position.set(-0.39, A - 0.065 - 0.12, 0);
  for (let i = 0; i < 9; i++) mesh(new THREE.CylinderGeometry(0.066, 0.066, 0.006, 48), M.graphite, motor).position.set(-0.39, A - 0.09 - i * 0.022, 0);

  // ---------- Palier de butée + garde d'égouttage ----------
  const bearing = add('palier');
  mesh(new RoundedBoxGeometry(0.045, 0.13, 0.13, 3, 0.01), M.brushed, bearing, 'palier_butee_51107').position.set(-0.2775, A, 0);
  mesh(new RoundedBoxGeometry(0.03, A - 0.06 - deckTop, 0.13, 2, 0.006), M.brushed, bearing, 'support_palier').position.set(-0.2775, (A - 0.06 + deckTop) / 2, 0);
  mesh(tubeX(0.045, -0.244, -0.238, 48), M.steel, bearing, 'deflecteur').position.y = A; // disque anti-remontée

  // ---------- Fourreau d'alimentation (inox, même alésage que le tamis) ----------
  const feed = add('corps_alimentation');
  mesh(tubeX(DIM.screenR + 0.004, DIM.feedX[0], DIM.feedX[1], 64, true), M.steel, feed, 'fourreau_alimentation').position.y = A;
  mesh(ringX(0.016, DIM.screenR + 0.004, DIM.feedX[0], 0.01), M.steel, feed, 'flasque_joint_levre').position.y = A;
  mesh(ringX(DIM.screenR, DIM.troughR + 0.006, DIM.feedX[1], 0.012), M.steel, feed, 'bride_entree').position.y = A;
  // col 200 × 110 mm (tube rectangulaire soudé sur le fourreau) + couteau fixe côté aval
  const neckY0 = A + 0.03, neckY1 = A + DIM.screenR + 0.04, nT = 0.0015;
  const nh = neckY1 - neckY0, nyc = (neckY0 + neckY1) / 2;
  for (const sx of [-1, 1]) mesh(new THREE.BoxGeometry(nT, nh, DIM.neckW + 2 * nT), M.steel, feed, 'col_200x110').position.set(DIM.neckX + sx * (DIM.neckL / 2 + nT / 2), nyc, 0);
  for (const sz of [-1, 1]) mesh(new THREE.BoxGeometry(DIM.neckL, nh, nT), M.steel, feed, 'col_200x110').position.set(DIM.neckX, nyc, sz * (DIM.neckW / 2 + nT / 2));
  const knife = mesh(new THREE.BoxGeometry(0.012, 0.014, DIM.neckW), M.brushed, feed, 'couteau_fixe_trempe');
  knife.position.set(DIM.neckX + DIM.neckL / 2 - 0.006, A + DIM.screenR + 0.007, 0);
  // selle d'entrée sous le fourreau ; en sortie, deux montants sous la bride, hors de l'auge
  mesh(new RoundedBoxGeometry(0.03, A - 0.07 - deckTop, 0.12, 2, 0.006), M.brushed, feed, 'selle').position.set(-0.19, (A - 0.07 + deckTop) / 2, 0);
  for (const z of [-0.106, 0.106]) mesh(new RoundedBoxGeometry(0.012, A - deckTop, 0.014, 1, 0.003), M.brushed, feed, 'montant_sortie').position.set(DIM.screenX[1] + 0.006, (A + deckTop) / 2, z);

  // ---------- Goulotte de sécurité inclinée + plateau de chargement ----------
  const loader = add('alimentation');
  const th = (DIM.chuteDeg * Math.PI) / 180;
  const dir = new THREE.Vector3(-Math.cos(th), Math.sin(th), 0);
  // goulotte à parois parallèles, extrémités coupées à l'horizontale (en bas sur le col, en haut au niveau du plateau)
  const y0 = neckY1, H = DIM.chuteLen * Math.sin(th), y1 = y0 + H, shift = -H / Math.tan(th);
  const a = DIM.chuteIn / (2 * Math.sin(th)), cT = 0.0015, cTx = cT / Math.sin(th), hz = DIM.chuteIn / 2;
  const p0 = new THREE.Vector3(DIM.neckX, y0, 0);
  const mouth = new THREE.Vector3(DIM.neckX + shift, y1, 0);
  const wallHexa = (xa, xb, za, zb, name) => {
    const P = (x, y, z) => new THREE.Vector3(x, y, z);
    const bot = [P(xa, y0, za), P(xb, y0, za), P(xb, y0, zb), P(xa, y0, zb)];
    const top = bot.map((q) => P(q.x + shift, y1, q.z));
    return mesh(hexa([...bot, ...top]), M.steel, loader, name);
  };
  const cx = DIM.neckX;
  wallHexa(cx - a - cTx, cx - a, -hz - cT, hz + cT, 'goulotte_fond');      // paroi basse (les oranges roulent dessus)
  wallHexa(cx + a, cx + a + cTx, -hz - cT, hz + cT, 'goulotte_dessus');
  wallHexa(cx - a, cx + a, hz, hz + cT, 'goulotte_cote');
  wallHexa(cx - a, cx + a, -hz - cT, -hz, 'goulotte_cote');
  // plateau incliné vers l'ouverture (seule ouverture : 110 mm de large)
  const trayY = mouth.y;
  const tray = new THREE.Group(); tray.name = 'plateau'; loader.add(tray);
  const TW = 0.50, TD = 0.42, TH = 0.07, hx = -0.14;   // trou décalé vers la gauche du plateau
  tray.position.set(mouth.x - hx, trayY, 0);
  const holeX = 0.11 / Math.sin(th), x0 = -TW / 2, x1 = TW / 2;
  const plate = (w, d, x, z, name) => mesh(new THREE.BoxGeometry(w, 0.003, d), M.steel, tray, name).position.set(x, 0, z);
  plate(hx - holeX / 2 - x0, TD, (x0 + hx - holeX / 2) / 2, 0, 'plateau_chargement');
  plate(x1 - hx - holeX / 2, TD, (x1 + hx + holeX / 2) / 2, 0);
  plate(holeX, (TD - 0.11) / 2, hx, 0.055 + (TD - 0.11) / 4);
  plate(holeX, (TD - 0.11) / 2, hx, -0.055 - (TD - 0.11) / 4);
  for (const [w, d, x, z] of [[TW, 0.003, 0, TD / 2], [TW, 0.003, 0, -TD / 2], [0.003, TD, x0, 0], [0.003, TD, x1, 0]]) mesh(new THREE.BoxGeometry(w, TH, d), M.steel, tray).position.set(x, TH / 2, z);
  // poteau support (tube carré 40) + jambe de force vers le châssis
  const postX = mouth.x - 0.10;
  mesh(new RoundedBoxGeometry(0.04, trayY - F - 0.02, 0.04, 2, 0.006), M.graphite, loader, 'poteau_support').position.set(postX, (trayY + F) / 2, 0);
  mesh(new THREE.CylinderGeometry(0.03, 0.034, 0.02, 24), M.rubber, loader).position.set(postX, F + 0.01, 0);
  const brace = mesh(new RoundedBoxGeometry(Math.hypot(-0.47 - postX, 0.25), 0.03, 0.03, 1, 0.005), M.graphite, loader, 'jambe_de_force');
  brace.position.set((postX - 0.47) / 2, 0.575, 0); brace.rotation.z = -Math.atan2(0.25, -0.47 - postX);

  // ---------- Tamis perforé + cage support ----------
  const screen = add('tamis');
  mesh(tubeX(DIM.screenR, DIM.screenX[0], DIM.screenX[1], 72, true), M.screen, screen, 'tamis_0_8mm_inox').position.y = A;
  for (const x of [DIM.screenX[0] + 0.006, 0.07, 0.17, 0.27, DIM.screenX[1] - 0.006]) mesh(ringX(DIM.screenR, DIM.screenR + 0.007, x, 0.008), M.steel, screen, 'cage_support').position.y = A;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const bar = mesh(new THREE.BoxGeometry(DIM.screenX[1] - DIM.screenX[0], 0.006, 0.006), M.steel, screen, 'barre_cage');
    bar.position.set((DIM.screenX[0] + DIM.screenX[1]) / 2, A + Math.sin(a) * (DIM.screenR + 0.004), Math.cos(a) * (DIM.screenR + 0.004));
  }

  // ---------- Auge inox inclinée à 3° + bec au point bas ----------
  const trough = add('auge');
  const tilt = new THREE.Group(); trough.add(tilt);
  tilt.position.set(DIM.screenX[0], A, 0);
  tilt.rotation.z = -(DIM.troughSlopeDeg * Math.PI) / 180;
  const Lx = DIM.screenX[1] - DIM.screenX[0];
  mesh(halfTubeX(DIM.troughR, 0, Lx, true, 64), M.steel, tilt, 'auge_inox');
  mesh(halfDiscX(DIM.troughR, 0.001, true), M.steel, tilt);
  mesh(halfDiscX(DIM.troughR, Lx - 0.001, true), M.steel, tilt);
  // bec verseur au point bas
  const spoutX = Lx - 0.04;
  const spout = add('bec', trough);
  const sx = DIM.screenX[0] + spoutX * Math.cos((DIM.troughSlopeDeg * Math.PI) / 180);
  const sy = A - DIM.troughR - spoutX * Math.tan((DIM.troughSlopeDeg * Math.PI) / 180);
  mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.03, 24), M.steel, spout).position.set(sx, sy - 0.01, 0);
  const sp2 = mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.27, 24), M.steel, spout, 'bec_verseur');
  sp2.rotation.x = Math.PI / 2 + 0.06; sp2.position.set(sx, sy - 0.026, 0.135);
  mesh(new THREE.SphereGeometry(0.0145, 24, 12), M.steel, spout).position.set(sx, sy - 0.025, 0.0);
  DIM.spout = { x: sx, y: sy - 0.045, z: 0.27 };

  // ---------- Couvercle transparent articulé + interrupteur de sécurité ----------
  const cover = add('couvercle');
  mesh(halfTubeX(DIM.troughR + 0.003, DIM.screenX[0], DIM.screenX[1], false, 64), M.clear, cover, 'couvercle_copolyester').position.y = A;
  mesh(halfDiscX(DIM.troughR + 0.003, DIM.screenX[1], false), M.clear, cover).position.y = A;
  mesh(tubeX(0.006, DIM.screenX[0], DIM.screenX[1], 16), M.brushed, cover, 'charniere').position.set(0, A, -DIM.troughR - 0.006);
  const sw = mesh(new RoundedBoxGeometry(0.05, 0.03, 0.035, 2, 0.006), M.yellow, cover, 'interrupteur_verrouillage');
  sw.position.set(DIM.screenX[0] + 0.05, A + 0.01, DIM.troughR + 0.02);
  for (const x of [0.07, 0.27]) mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.03, 20), M.graphite, cover, 'molette').rotateX(Math.PI / 2).position.set(x, A + 0.005, DIM.troughR + 0.018);

  // ---------- Vis sans fin (tube + spires formées à froid soudées) ----------
  const auger = add('vis');
  auger.position.y = A;
  const augerSpin = new THREE.Group(); augerSpin.name = 'vis_rotation'; auger.add(augerSpin);
  mesh(coreGeometry(-0.232, DIM.screenX[1]), M.steel, augerSpin, 'noyau_conique');
  mesh(flightGeometry(-0.228, DIM.screenX[1] - 0.008, DIM.augerR, 0.006), M.steel, augerSpin, 'filet_pas_decroissant');
  mesh(tubeX(0.0175, -0.33, -0.23, 24), M.brushed, augerSpin, 'arbre_entree_35');
  mesh(tubeX(0.0125, DIM.screenX[1], DIM.screenX[1] + 0.084, 24), M.brushed, augerSpin, 'tourillon_sortie_25');

  // ---------- Sortie : croisillon fixe, bague, cône NON tournant sur douille filetée ----------
  const cone = add('cone');
  const X1 = DIM.screenX[1];
  mesh(ringX(DIM.screenR, DIM.troughR + 0.006, X1 + 0.006, 0.012), M.steel, cone, 'bride_sortie').position.y = A;
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + Math.PI / 2;
    const s = mesh(new THREE.BoxGeometry(0.01, 0.075, 0.012), M.steel, cone, 'croisillon');
    s.position.set(X1 + 0.07, A + Math.sin(a) * 0.055, Math.cos(a) * 0.055);
    s.rotation.x = -a + Math.PI / 2;
  }
  mesh(new THREE.TorusGeometry(0.09, 0.006, 8, 48).rotateY(Math.PI / 2), M.steel, cone).position.set(X1 + 0.07, A, 0);
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 + Math.PI / 2; const t = mesh(new THREE.BoxGeometry(0.07, 0.008, 0.008), M.steel, cone, 'tirant'); t.position.set(X1 + 0.04, A + Math.sin(a) * 0.09, Math.cos(a) * 0.09); }
  mesh(tubeX(0.028, X1 + 0.058, X1 + 0.082, 32), M.steel, cone, 'moyeu_croisillon').position.y = A;
  mesh(tubeX(0.0165, X1 + 0.056, X1 + 0.084, 32), M.white, cone, 'bague_UHMW').position.y = A;
  mesh(tubeX(0.017, X1 + 0.012, X1 + 0.058, 24), M.brushed, cone, 'douille_filetee_fixe').position.y = A;
  // cône Ø72 → Ø160, demi-angle 60° : à la butée, 5 mm de jeu normal avec l'arête de l'alésage (≈ 4 fois moins de section que le canal)
  const cL = (0.08 - 0.036) / Math.tan(Math.PI / 3);
  const cg = new THREE.CylinderGeometry(0.036, 0.08, cL, 64); cg.rotateZ(Math.PI / 2);
  mesh(cg, M.brushed, cone, 'cone_non_tournant').position.set(X1 + 0.006 + cL / 2, A, 0);
  const wheel = new THREE.Group(); cone.add(wheel); wheel.position.set(X1 + 0.05, A, 0);
  mesh(new THREE.TorusGeometry(0.072, 0.006, 12, 48).rotateY(Math.PI / 2), M.graphite, wheel, 'volant_reglage');
  for (let i = 0; i < 4; i++) { const s = mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.144, 8), M.brushed, wheel); s.rotation.x = (i * Math.PI) / 4 + 0.3; }
  mesh(tubeX(0.024, -0.008, 0.008, 24), M.graphite, wheel, 'ecrou_butee_5mm');

  // ---------- Carter de sortie + goulotte à pulpe + bac ----------
  const chute = add('goulotte');
  // carter de sortie verrouillé (copolyester transparent) ouvert en bas sur l'entonnoir à pulpe
  const gx0 = X1 + 0.014, gx1 = X1 + 0.115, gy1 = A + 0.11, gz = 0.12;
  const gyl = 0.69;
  mesh(new THREE.BoxGeometry(gx1 - gx0, 0.003, 2 * gz), M.clear, chute, 'carter_sortie').position.set((gx0 + gx1) / 2, gy1, 0);
  mesh(new THREE.BoxGeometry(0.003, gy1 - gyl, 2 * gz), M.clear, chute, 'carter_sortie').position.set(gx1, (gy1 + gyl) / 2, 0);
  for (const z of [-gz, gz]) mesh(new THREE.BoxGeometry(gx1 - gx0, gy1 - gyl, 0.003), M.clear, chute, 'carter_sortie').position.set((gx0 + gx1) / 2, (gy1 + gyl) / 2, z);
  mesh(new RoundedBoxGeometry(0.05, 0.03, 0.035, 2, 0.006), M.yellow, chute, 'interrupteur_carter').position.set(gx1 - 0.03, gy1 + 0.017, gz - 0.03);
  // entonnoir puis goulotte vers le bac
  const slab = (xa, ya, xb, yb, name) => {
    const L = Math.hypot(xb - xa, yb - ya), ang = Math.atan2(yb - ya, xb - xa);
    const fl = mesh(new RoundedBoxGeometry(L, 0.004, 2 * gz, 1, 0.0015), M.steel, chute, name); fl.position.set((xa + xb) / 2, (ya + yb) / 2, 0); fl.rotation.z = ang;
    for (const z of [-gz, gz]) { const w = mesh(new THREE.BoxGeometry(L, 0.05, 0.003), M.steel, chute); w.position.set((xa + xb) / 2, (ya + yb) / 2 + 0.022, z); w.rotation.z = ang; }
  };
  slab(X1 + 0.012, gyl, 0.478, 0.642, 'entonnoir_pulpe');
  slab(0.478, 0.642, 0.66, 0.44, 'goulotte_pulpe');
  const bin = add('bac_pulpe');
  const binH = 0.30, binX = 0.70;
  mesh(new THREE.CylinderGeometry(0.15, 0.13, binH, 48, 1, true), M.binMat, bin, 'bac').position.set(binX, F + binH / 2, 0);
  mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.01, 48), M.graphite, bin).position.set(binX, F + 0.005, 0);
  mesh(new THREE.TorusGeometry(0.15, 0.006, 8, 48).rotateX(Math.PI / 2), M.orange, bin).position.set(binX, F + binH, 0);
  const pulpFill = mesh(new THREE.CylinderGeometry(0.128, 0.122, 1, 48), M.pulp, bin, 'pulpe_niveau');

  // ---------- Pichet ----------
  const jug = add('pichet');
  jug.position.set(DIM.spout.x, 0.332, 0.30);
  mesh(new THREE.CylinderGeometry(0.075, 0.07, 0.24, 48, 1, true), M.clear, jug, 'pichet').position.y = 0.12;
  mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.004, 48), M.clear, jug).position.y = 0.002;
  const handle = mesh(new THREE.TorusGeometry(0.06, 0.009, 10, 32, Math.PI), M.clear, jug);
  handle.rotation.z = -Math.PI / 2; handle.position.set(0.075, 0.13, 0);
  const juiceFill = mesh(new THREE.CylinderGeometry(0.071, 0.067, 1, 48), M.juice, jug, 'jus_niveau');

  // ---------- Effets (oranges, jus, pulpe) ----------
  const fx = add('effets');
  const orangeGeo = peeledOrangeGeometry(0.034);
  const R = rng(7);
  const NO = 6;
  const oranges = new THREE.InstancedMesh(orangeGeo, M.fruit, NO); oranges.castShadow = true; fx.add(oranges);
  const NP = 16;
  const pile = new THREE.InstancedMesh(orangeGeo, M.fruit, NP); pile.castShadow = true; fx.add(pile);
  const pileSeed = Array.from({ length: NP }, (_, i) => ({ x: mouth.x + 0.145 + (i % 4) * 0.07 + (R() - 0.5) * 0.02, z: (Math.floor(i / 4) - 1.5) * 0.085 + (R() - 0.5) * 0.02, y: trayY + 0.035 + (i % 3 === 0 ? 0.04 : 0), rx: R() * 6, ry: R() * 6 }));
  const ND = 160;
  const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0035, 8, 6), M.juice, ND); fx.add(drops);
  const dSeed = Array.from({ length: ND }, () => ({ x: DIM.screenX[0] + 0.01 + R() * 0.38, a: (R() - 0.5) * 1.4, ph: R(), sp: 0.25 + R() * 0.25 }));
  const film = mesh(halfTubeX(DIM.troughR - 0.002, 0.004, Lx - 0.004, true, 48), M.juice, tilt, 'film_jus');
  film.scale.set(1, 0.12, 0.35); film.position.y = -DIM.troughR * 0.86;
  const stream = mesh(new THREE.CylinderGeometry(0.006, 0.0075, 1, 16), M.juice, fx, 'filet_jus');
  const NPU = 70;
  const pulps = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.011, 0), M.pulp, NPU); fx.add(pulps);
  const pSeed = Array.from({ length: NPU }, () => ({ ph: R(), z: (R() - 0.5) * 0.09, rx: R() * 6, s: 0.6 + R() * 0.8 }));

  // ---------- Coupe / éclaté ----------
  const cutPlane = new THREE.Plane(new THREE.Vector3(0, 0, -1), 0.0);
  const clippedParts = ['corps_alimentation', 'tamis', 'auge', 'couvercle', 'capot', 'alimentation', 'palier', 'cone', 'goulotte'];
  const explode = {
    alimentation: [-0.12, 0.38, 0], couvercle: [0, 0.36, 0], vis: [0, 0.2, 0], tamis: [0, 0, 0.32],
    capot: [0, 0, 0.36], cone: [0.24, 0, 0], goulotte: [0.12, 0, 0], bac_pulpe: [0.2, 0, 0], pichet: [0, 0, 0.2], palier: [0, 0.12, 0],
  };
  const base = {};
  for (const k in parts) base[k] = parts[k].position.clone();

  let cutOn = false;
  const matCache = new Map();
  function setCut(on) {
    if (on === cutOn) return; cutOn = on;
    for (const name of clippedParts) parts[name].traverse((o) => {
      if (!o.isMesh) return;
      if (on) {
        if (!matCache.has(o.material)) { const c = o.material.clone(); c.clippingPlanes = [cutPlane]; c.clipShadows = true; matCache.set(o.material, c); }
        o.userData.orig = o.material; o.material = matCache.get(o.material);
      } else if (o.userData.orig) o.material = o.userData.orig;
    });
  }

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3();
  const hide = new THREE.Matrix4().makeScale(0, 0, 0);
  const slope = Math.tan((DIM.troughSlopeDeg * Math.PI) / 180);
  const FEED_EVERY = 1.6; // s par orange ≈ 2 290 oranges/h ≈ 300 kg/h à 131 g

  // state: { t, spin, explode, cut, run (0..1), fill (0..1), pulp (0..1), pile (bool) }
  function update(s) {
    const t = s.t || 0;
    augerSpin.rotation.x = s.spin || 0;
    const ex = s.explode || 0;
    for (const k in explode) { const d = explode[k]; parts[k].position.set(base[k].x + d[0] * ex, base[k].y + d[1] * ex, base[k].z + d[2] * ex); }
    setCut(!!s.cut);
    const run = s.run || 0;
    const exL = explode.alimentation;
    // oranges poussées du plateau vers l'ouverture puis aspirées par la goulotte
    for (let i = 0; i < NO; i++) {
      const tau = (((t - i * FEED_EVERY) % (NO * FEED_EVERY)) + NO * FEED_EVERY) % (NO * FEED_EVERY);
      if (run <= 0.01 || tau > 1.4) { oranges.setMatrixAt(i, hide); continue; }
      let p;
      if (tau < 0.8) { const k = tau / 0.8; p = new THREE.Vector3(mouth.x + 0.16 - k * 0.16, trayY + 0.036 - k * 0.01, 0); }
      else { const k = (tau - 0.8) / 0.6; p = mouth.clone().addScaledVector(dir, -k * k * 0.5); p.y += 0.02 * (1 - k); }
      e.set(tau * 6, i, 0); q.setFromEuler(e);
      m4.compose(v.set(p.x + exL[0] * ex, p.y + exL[1] * ex, p.z), q, sc.setScalar(1)); oranges.setMatrixAt(i, m4);
    }
    oranges.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < NP; i++) {
      const p = pileSeed[i];
      if (!s.pile) { pile.setMatrixAt(i, hide); continue; }
      e.set(p.rx, p.ry, 0); q.setFromEuler(e);
      m4.compose(v.set(p.x + exL[0] * ex, p.y + exL[1] * ex, p.z), q, sc.setScalar(1)); pile.setMatrixAt(i, m4);
    }
    pile.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < ND; i++) {
      const d = dSeed[i];
      if (run <= 0.01 || i > ND * run || ex > 0.01) { drops.setMatrixAt(i, hide); continue; }
      const tau = ((t / d.sp + d.ph) % 1);
      const y0 = A - DIM.screenR * Math.cos(d.a), z0 = DIM.screenR * Math.sin(d.a);
      const yEnd = A - Math.sqrt(DIM.troughR ** 2 - z0 ** 2) - (d.x - DIM.screenX[0]) * slope + 0.006;
      const y = y0 - (y0 - yEnd) * tau * tau;
      m4.compose(v.set(d.x, y, z0), q.identity(), sc.set(1, 1.6, 1)); drops.setMatrixAt(i, m4);
    }
    drops.instanceMatrix.needsUpdate = true;
    film.visible = run > 0.2 && ex < 0.01;
    const fill = s.fill || 0;
    const top = DIM.spout.y, bottom = 0.336 + 0.004 + fill * 0.2;
    stream.visible = run > 0.3 && ex < 0.01;
    stream.scale.set(1, Math.max(0.001, top - bottom), 1);
    stream.position.set(DIM.spout.x, (top + bottom) / 2, DIM.spout.z + 0.01);
    juiceFill.scale.y = Math.max(0.0005, fill * 0.2); juiceFill.position.y = 0.004 + fill * 0.1; juiceFill.visible = fill > 0.002;
    const pl = s.pulp || 0;
    pulpFill.scale.y = Math.max(0.0005, pl * 0.2); pulpFill.position.set(binX, F + 0.01 + pl * 0.1, 0); pulpFill.visible = pl > 0.002;
    for (let i = 0; i < NPU; i++) {
      const p = pSeed[i];
      if (run <= 0.3 || ex > 0.01) { pulps.setMatrixAt(i, hide); continue; }
      const tau = (t * 0.9 + p.ph) % 1;
      let x, y;
      if (tau < 0.15) { const k = tau / 0.15; x = X1 + 0.03 + k * 0.03; y = A - 0.06 - k * 0.03; }
      else if (tau < 0.65) { const k = (tau - 0.15) / 0.5; x = X1 + 0.06 + k * 0.23; y = 0.71 - k * 0.24; }
      else { const k = (tau - 0.65) / 0.35; x = X1 + 0.29 + k * 0.04; y = 0.47 - k * k * (0.47 - (F + 0.02 + pl * 0.2)); }
      e.set(p.rx + tau * 8, p.rx, 0); q.setFromEuler(e);
      m4.compose(v.set(x, y, p.z), q, sc.setScalar(p.s)); pulps.setMatrixAt(i, m4);
    }
    pulps.instanceMatrix.needsUpdate = true;
  }

  update({ t: 0 });
  return { root, parts, update, materials: M, mouth, trayY };
}
