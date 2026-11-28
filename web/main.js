import * as THREE from './lib/three.module.js';
import * as T from './toon.js';
import * as P from './paint.js';
import { SHOTS, TOTAL, shotAt, camAt, dofAt, LIGHTS, lightFor, actorsAt, worldAt, fxAt } from './story.js';

const W = 1080, H = 1920;
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, W / H, 0.08, 1500);
const rx = (a) => a * Math.PI / 180;

// ---------- materials ----------
const grad = (() => { const d = new Uint8Array([90, 90, 90, 255, 255, 255, 255, 255]); const t = new THREE.DataTexture(d, 2, 1); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
const toon = (opts) => new THREE.MeshToonMaterial({ gradientMap: grad, ...opts });
const texM = (c, rx_ = 1, ry_ = 1, color = '#ffffff') => toon({ map: P.tex(c, rx_, ry_), color });
const M = {
  plank: texM(P.planks(1), 1, 6), beam: texM(P.beam(2), 1, 2), beamDark: texM(P.beam(3, [28, 36, 30]), 1, 2),
  rot: texM(P.rotten(4), 1, 1), rotB: texM(P.rotten(14), 1, 1),
  stone: texM(P.stone(4), 1, 1), stoneMoss: texM(P.mossy(P.stone(4), 5, 1.2), 1, 1),
  grass: texM(P.grass(6), 40, 40), dirt: texM(P.dirt(7), 6, 30), plaster: texM(P.plaster(8), 1, 1), plaster2: texM(P.plaster(18, 28), 1, 1),
  roof: texM(P.roof(9), 2, 2), marble: texM(P.marble(10), 1, 1), marbleTop: toon({ color: '#ece2cf' }),
  trunk: toon({ color: '#6a4a32' }), cypress: toon({ color: '#3f6b36' }), pine: toon({ color: '#5c8a3c' }), bush: toon({ color: '#6c9a42' }),
  hill: toon({ color: '#7aa64c' }), hillFar: toon({ color: '#86ad60' }), mount: toon({ color: '#8fa7b8' }), snow: toon({ color: '#f4f6fa' }),
  iron: toon({ color: '#5c5a57' }), bronze: toon({ color: '#b08a4a' }), wood: toon({ color: '#7a5434' }), door: toon({ color: '#5a3a24' }),
  window: toon({ color: '#2b2430' }), red: toon({ color: '#b8282b' }),
  eyeBlack: toon({ color: '#1a1a1a' }), hair: toon({ color: '#4a2a1a' }),
};
M.banner = new THREE.MeshToonMaterial({ gradientMap: grad, map: P.tex(P.banner()), alphaTest: 0.5, side: THREE.DoubleSide });

// ---------- ink / normal-depth contract ----------
const NOINK = 'noink'; // userData flag: never outlined (cards, fx, water handled specially)
const ndMat = new THREE.ShaderMaterial({
  vertexShader: `varying vec3 vN; varying float vD; void main(){ vN = normalize(normalMatrix*normal); vec4 mv = modelViewMatrix*vec4(position,1.); vD = -mv.z; gl_Position = projectionMatrix*mv; }`,
  fragmentShader: `varying vec3 vN; varying float vD; void main(){ vec3 n = normalize(vN); if(!gl_FrontFacing) n = -n; gl_FragColor = vec4(n*.5+.5, vD); }`,
  side: THREE.DoubleSide,
});
const cardNd = (map) => new THREE.ShaderMaterial({
  uniforms: { map: { value: map } },
  vertexShader: `varying vec2 vUv; varying float vD; void main(){ vUv=uv; vec4 mv = modelViewMatrix*vec4(position,1.); vD=-mv.z; gl_Position=projectionMatrix*mv; }`,
  fragmentShader: `uniform sampler2D map; varying vec2 vUv; varying float vD; void main(){ if(texture2D(map,vUv).a<.5) discard; gl_FragColor=vec4(0.,0.,0.,vD); }`,
  side: THREE.DoubleSide,
});

// ---------- helpers ----------
const add = (geo, mat, x = 0, y = 0, z = 0, parent = scene, opts = {}) => {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = opts.cast ?? true; m.receiveShadow = true; parent.add(m); return m;
};
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const uvScale = (geo, su, sv) => { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv); return geo; };
/** box with world-scaled UVs per face (texel density 1 tile per `t` metres) */
const tbox = (w, h, d, t = 2) => {
  const g = box(w, h, d), uv = g.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * dims[f][0] / t, uv.getY(i) * dims[f][1] / t); }
  return g;
};

// ---------- sky ----------
const skyU = { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3() }, sunCol: { value: new THREE.Color() }, sunSize: { value: 0 } };
const sky = new THREE.Mesh(new THREE.SphereGeometry(1200, 32, 16), new THREE.ShaderMaterial({
  uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false,
  vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform vec3 top, hor, sunDir, sunCol; uniform float sunSize; varying vec3 vP;
    void main(){ float h = clamp(vP.y,0.,1.); vec3 c = mix(hor, top, pow(h, .55)); if(vP.y<0.) c = hor;
      float s = dot(normalize(vP), normalize(sunDir)); c += sunCol * (smoothstep(1.-sunSize, 1.-sunSize*.6, s) + .35*pow(max(s,0.), 24.)*step(.001,sunSize));
      gl_FragColor = vec4(c,1.); }`,
}));
sky.userData.sky = true; scene.add(sky);

// ---------- lights ----------
const hemi = new THREE.HemisphereLight('#ffffff', '#ffffff', 1); scene.add(hemi);
const sun = new THREE.DirectionalLight('#ffffff', 2); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03; sun.shadow.radius = 2;
scene.add(sun); scene.add(sun.target);
// warm fill from the camera side (+z) so blocky characters never go pure black
const fillLight = new THREE.PointLight(0xffc890, 30, 34, 1.4); fillLight.position.set(1.5, 4, 7); scene.add(fillLight);
// warm lamp inside the house (window glow during the storm, driven by worldState)
const lampLight = new THREE.PointLight(0xffb050, 0, 12, 1.2); lampLight.position.set(0, 1.8, -3); scene.add(lampLight);
scene.fog = new THREE.Fog('#ffffff', 40, 600);

// ---------- world ----------
// Jalan desa Leek sepanjang -z: rumah Marilyn (-5.5,0,0) menghadap +z; papan poster
// (-2.2,1.3,1.5); tembok bata z=-8; taman z=-10..-16; rel kereta z=-20;
// kanal z=-26..-30 + jembatan batu x=0; gang sempit z=-34..-42 (dinding x=±1.6);
// semak Ripley (1.2,0,-37); jejak bau (titik emas) dari (0,0.35,2) ke (0,0.35,-38).
const DECK = 0;
const world = new THREE.Group(); scene.add(world);
M.yardDirt = texM(P.dirt(7), 6, 30, '#b89a6a');
M.houseWall = texM(P.plaster(8), 1, 1, '#f0e0c0');
M.roofTile = texM(P.roof(9), 2, 2, '#b05030');
M.brick = texM(P.stone(4), 1, 1, '#9a5a48');
M.hedge = toon({ color: '#3f7a34', roughness: 0.28 });
M.water = toon({ color: '#4a7ab0', roughness: 0.28 });
M.flowerR = toon({ color: '#d83848', roughness: 0.28 });
M.flowerY = toon({ color: '#e8c828', roughness: 0.28 });
M.bedding = toon({ color: '#4a6a9a', roughness: 0.28 });
M.coatBrown = toon({ color: '#7a5230', roughness: 0.28 });
M.coatDark = toon({ color: '#4a3020', roughness: 0.28 });
M.coatCream = toon({ color: '#e8d8b0', roughness: 0.28 });
M.tabby = toon({ color: '#d88030', roughness: 0.28 });
M.catCream = toon({ color: '#f0e0c0', roughness: 0.28 });

// ---------- TANAH & JALAN ----------
const groundMesh = add(new THREE.PlaneGeometry(120, 120), M.grass, 0, 0, -16, world, { cast: false });
groundMesh.rotation.x = -Math.PI / 2;
// far ground (y=-0.05, 500x500, hijau datar berkabut): menyambung kedalaman tepat
// di tepi near ground supaya tidak ada loncatan depth -> garis tinta hitam di horizon
const farGround = add(new THREE.PlaneGeometry(500, 500), new THREE.MeshBasicMaterial({ color: '#7aa64c', fog: true }), 0, -0.05, -16, world, { cast: false });
farGround.rotation.x = -Math.PI / 2;
// jalan tanah dari rumah ke gang (lebar 3.2, z +8..-44)
add(tbox(3.2, 0.06, 52, 1), M.yardDirt, 0, 0.03, -16, world, { cast: false });

// ---------- RUMAH MARILYN (-5.5,0,0), menghadap +z ----------
const house = new THREE.Group(); house.position.set(-5.5, 0, 0); world.add(house);
add(box(1.95, 2.6, 0.2), M.houseWall, -1.525, 1.3, 2, house);
add(box(1.95, 2.6, 0.2), M.houseWall, 1.525, 1.3, 2, house);
add(box(1.1, 0.7, 0.2), M.houseWall, 0, 2.25, 2, house);
add(box(5.0, 2.6, 0.2), M.houseWall, 0, 1.3, -2, house);
add(box(0.2, 2.6, 4.0), M.houseWall, -2.5, 1.3, 0, house);
add(box(0.2, 2.6, 4.0), M.houseWall, 2.5, 1.3, 0, house);
add(box(5.4, 0.12, 1.2), M.stone, 0, 0.06, 2.5, house, { cast: false });
add(box(0.9, 1.85, 0.08), M.door, 0, 0.95, 1.98, house);
[-1.6, 1.6].forEach((x) => {
  add(box(0.8, 0.8, 0.06), M.beam, x, 1.6, 2.12, house);
  add(box(0.64, 0.64, 0.08), M.window, x, 1.6, 2.13, house);
  add(box(0.08, 0.64, 0.1), M.beam, x, 1.6, 2.14, house);
  add(box(0.64, 0.08, 0.1), M.beam, x, 1.6, 2.14, house);
});
const roofF = add(box(5.8, 0.12, 2.6), M.roofTile, 0, 3.1, 1.2, house); roofF.rotation.x = 0.395;
const roofB = add(box(5.8, 0.12, 2.6), M.roofTile, 0, 3.1, -1.2, house); roofB.rotation.x = -0.395;
add(box(5.9, 0.1, 0.24), M.roofTile, 0, 3.62, 0, house);

// ---------- PAPAN POSTER "KUCING HILANG" (-2.2,0,1.5) ----------
const posterCanvas = document.createElement('canvas'); posterCanvas.width = 256; posterCanvas.height = 320;
{
  const g = posterCanvas.getContext('2d');
  g.fillStyle = '#f8f0dc'; g.fillRect(0, 0, 256, 320);
  g.strokeStyle = '#a02828'; g.lineWidth = 10; g.strokeRect(5, 5, 246, 310);
  g.fillStyle = '#d88030';
  g.beginPath(); g.arc(128, 120, 55, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.moveTo(85, 85); g.lineTo(100, 35); g.lineTo(125, 80); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(171, 85); g.lineTo(156, 35); g.lineTo(131, 80); g.closePath(); g.fill();
  g.fillStyle = '#1a1a1a';
  g.beginPath(); g.arc(108, 115, 7, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(148, 115, 7, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#a02828'; g.font = '900 34px Arial'; g.textAlign = 'center';
  g.fillText('KUCING', 128, 220); g.fillText('HILANG', 128, 258);
  g.font = '700 28px Arial'; g.fillStyle = '#222222';
  g.fillText('RIPLEY', 128, 295);
}
const posterTex = new THREE.CanvasTexture(posterCanvas); posterTex.colorSpace = THREE.SRGBColorSpace;
const posterGroup = new THREE.Group(); posterGroup.position.set(-2.2, 0, 1.5); world.add(posterGroup);
add(box(0.1, 1.6, 0.1), M.beamDark, -0.4, 0.8, 0, posterGroup);
add(box(0.1, 1.6, 0.1), M.beamDark, 0.4, 0.8, 0, posterGroup);
const posterBoard = add(box(1.0, 1.25, 0.06), new THREE.MeshToonMaterial({ gradientMap: grad, map: posterTex }), 0, 1.35, 0, posterGroup);
posterBoard.rotation.y = 0.5;

// ---------- TEMBOK BATA (z=-8, tinggi 1.1, Scout melompatinya) ----------
add(tbox(10, 1.1, 0.3, 1), M.brick, 0, 0.55, -8, world);
add(tbox(10.2, 0.12, 0.4, 1), M.stone, 0, 1.16, -8, world);

// ---------- TAMAN (z=-10..-16): pagar tanaman + bunga ----------
[-2.9, 2.9].forEach((x) => {
  add(tbox(0.5, 0.8, 5.5, 1), M.hedge, x, 0.4, -13, world);
});
[[-2.2, -11], [2.2, -12], [-2.2, -15], [2.2, -14.5]].forEach(([x, z], i) => {
  add(new THREE.SphereGeometry(0.22, 8, 6), i % 2 ? M.flowerY : M.flowerR, x, 0.85, z, world);
  add(new THREE.CylinderGeometry(0.03, 0.03, 0.7, 6), M.hedge, x, 0.45, z, world);
});

// ---------- REL KERETA (z=-20, rel sepanjang x) ----------
for (let x = -14; x <= 14; x += 0.9) add(box(0.5, 0.08, 0.24), M.beamDark, x, 0.04, -20, world, { cast: false });
add(box(30, 0.1, 0.12), M.iron, 0, 0.12, -20.35, world, { cast: false });
add(box(30, 0.1, 0.12), M.iron, 0, 0.12, -19.65, world, { cast: false });
// rambu perlintasan (X putih-merah) di (2.6,0,-18.6)
const crossSign = new THREE.Group(); crossSign.position.set(2.6, 0, -18.6); world.add(crossSign);
add(new THREE.CylinderGeometry(0.05, 0.05, 2.2, 8), M.iron, 0, 1.1, 0, crossSign);
const cx1 = add(box(0.12, 0.9, 0.04), toon({ color: '#f0f0f0', roughness: 0.28 }), 0, 2.3, 0, crossSign); cx1.rotation.z = 0.7;
const cx2 = add(box(0.12, 0.9, 0.04), toon({ color: '#d83828', roughness: 0.28 }), 0, 2.3, 0, crossSign); cx2.rotation.z = -0.7;
// kereta (bergerak sepanjang x saat W.train 0..1)
const trainGroup = new THREE.Group(); trainGroup.position.set(-30, 0, -20); trainGroup.visible = false; world.add(trainGroup);
add(box(2.4, 1.3, 1.1), toon({ color: '#2a6a9a', roughness: 0.28 }), 0, 0.85, 0, trainGroup);
add(box(2.0, 1.0, 1.05), toon({ color: '#c85828', roughness: 0.28 }), -2.3, 0.7, 0, trainGroup);
add(box(2.0, 1.0, 1.05), toon({ color: '#c85828', roughness: 0.28 }), -4.4, 0.7, 0, trainGroup);
add(box(0.5, 0.5, 0.06), M.window, 1.0, 1.0, 0.56, trainGroup);

// ---------- KANAL (z=-26..-30) + JEMBATAN BATU (x=0, rata tanah) ----------
add(new THREE.PlaneGeometry(4.0, 4.0), M.water, -3.2, 0.02, -28, world, { cast: false }).rotation.x = -Math.PI / 2;
add(new THREE.PlaneGeometry(4.0, 4.0), M.water, 3.2, 0.02, -28, world, { cast: false }).rotation.x = -Math.PI / 2;
add(tbox(10, 0.25, 0.5, 1), M.stone, 0, 0.1, -25.8, world, { cast: false });
add(tbox(10, 0.25, 0.5, 1), M.stone, 0, 0.1, -30.2, world, { cast: false });
add(tbox(2.4, 0.1, 4.6, 1), M.stone, 0, 0.06, -28, world, { cast: false });
add(tbox(0.18, 0.5, 4.6, 1), M.stone, -1.2, 0.3, -28, world);
add(tbox(0.18, 0.5, 4.6, 1), M.stone, 1.2, 0.3, -28, world);

// ---------- GANG SEMPIT (z=-34..-42, dinding x=±1.6) + tong + semak ----------
add(tbox(0.3, 3.0, 8.5, 1), M.brick, -1.6, 1.5, -38, world);
add(tbox(0.3, 3.0, 8.5, 1), M.brick, 1.6, 1.5, -38, world);
add(box(0.6, 0.9, 0.6), M.iron, -1.0, 0.45, -38.5, world);
add(box(0.6, 0.9, 0.6), M.iron, 1.0, 0.45, -39.5, world);
const bush = add(new THREE.SphereGeometry(0.7, 10, 8), M.bush, 1.2, 0.5, -37, world);
bush.scale.set(1.2, 0.8, 1.2);

// ---------- ALAS TIDUR RIPLEY (muncul f802-940 & f1290-1408) ----------
const bedding = new THREE.Group(); bedding.position.set(0, 0, 0.2); bedding.visible = false; world.add(bedding);
add(box(0.7, 0.08, 0.5), M.bedding, 0, 0.05, 0, bedding);
add(box(0.3, 0.1, 0.25), M.coatCream, -0.15, 0.12, 0, bedding);

// ---------- JEJAK BAU (titik emas di sepanjang jalur Scout) ----------
const scentDots = [];
{
  const pts = [[0, 2], [0, -2], [0, -6], [0, -8.2], [0, -12], [0, -16], [0, -19.5], [0, -21], [0, -25], [0, -28], [0, -32], [0, -36.5]];
  const dotMat = new THREE.MeshBasicMaterial({ color: '#ffd830', fog: false });
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[i + 1];
    const n = 4;
    for (let k = 0; k < n; k++) {
      const t = k / n;
      const d = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), dotMat);
      d.position.set(x0 + (x1 - x0) * t, 0.35 + Math.sin((i * 4 + k) * 1.3) * 0.05, z0 + (z1 - z0) * t);
      d.visible = false; d.userData.ndSkip = true; world.add(d); scentDots.push(d);
    }
  }
}

// ---------- POHON & BUKIT ----------
const mkTree = (x, z, s = 1) => {
  const t = new THREE.Group(); t.position.set(x, 0, z); t.scale.setScalar(s); world.add(t);
  add(new THREE.CylinderGeometry(0.14, 0.2, 2.2, 8), M.trunk, 0, 1.1, 0, t);
  add(new THREE.SphereGeometry(1.1, 10, 8), M.pine, 0, 2.8, 0, t);
  add(new THREE.SphereGeometry(0.8, 10, 8), M.bush, 0.5, 2.2, 0.3, t);
  return t;
};
mkTree(-7.5, 5.5, 1.2); mkTree(7.5, 4.0, 1.0); mkTree(-7.5, -12, 1.1); mkTree(7.5, -14, 1.0);
mkTree(-7.5, -24, 1.0); mkTree(7.5, -33, 1.2); mkTree(-7.5, -40, 1.0);
add(new THREE.SphereGeometry(20, 12, 8), M.hill, -45, -1, -45, world, { cast: false });
add(new THREE.SphereGeometry(17, 12, 8), M.hillFar, 48, -1, -40, world, { cast: false });
add(new THREE.SphereGeometry(14, 12, 8), M.hill, 0, -2, -60, world, { cast: false });
// ridge bukit di tepi jauh ground (z=-70): menutup garis tinta tepi plane di horizon
for (let x = -110; x <= 110; x += 24) {
  add(new THREE.SphereGeometry(18, 12, 8), M.hillFar, x, -4, -88, world, { cast: false });
}


// ---------- AWAN ----------
const clouds = [];
const cloudMats = [];
{ const r = P.rng(90);
  for (let i = 0; i < 14; i++) {
    const c = document.createElement('canvas'); c.width = 600; c.height = 400; const pen = new T.Pen(c.getContext('2d')); pen.ol = 0;
    pen.g.translate(300, 200); pen.g.scale(1.4, 1.2); pen.g.translate(-300, -200); T.fxCloud(pen, i + 1);
    const mat = new THREE.MeshBasicMaterial({ map: P.tex(c), transparent: true, fog: false, depthWrite: false, color: '#8a8a92' });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.667), mat);
    const a = r() * Math.PI * 2, d = 650 + r() * 250; m.position.set(Math.cos(a) * d, 180 + r() * 140, Math.sin(a) * d); m.scale.setScalar(110 + r() * 90);
    m.userData.ndSkip = true; m.renderOrder = -1; scene.add(m); clouds.push(m); cloudMats.push(mat);
  } }

// ---------- HOOK TEXT (aturan baru 25 Nov 12:39): teks besar menempel kamera ----------
// Render hanya menangkap kanvas WebGL ('c'.toDataURL), jadi teks hook HARUS objek 3D,
// bukan overlay DOM. Plane ini menempel kamera (selalu di frame), tampil f0-191
// (durasi = kalimat hook), fade-out f178-191. ndSkip = tidak kena garis tinta.
const hookCanvas = document.createElement('canvas'); hookCanvas.width = 1024; hookCanvas.height = 512;
{
  const g = hookCanvas.getContext('2d');
  g.clearRect(0, 0, 1024, 512);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineJoin = 'round'; g.strokeStyle = '#000000'; g.fillStyle = '#ffffff';
  g.font = '900 62px Arial, sans-serif'; g.lineWidth = 14;
  g.strokeText('KUCING HILANG 2 MINGGU', 512, 160); g.fillText('KUCING HILANG 2 MINGGU', 512, 160);
  g.font = '900 62px Arial, sans-serif'; g.lineWidth = 14;
  g.strokeText('ANJING INI MELACAKNYA', 512, 330); g.fillText('ANJING INI MELACAKNYA', 512, 330);
}
const hookTex = new THREE.CanvasTexture(hookCanvas); hookTex.colorSpace = THREE.SRGBColorSpace; hookTex.anisotropy = 4;
const hookTextMat = new THREE.MeshBasicMaterial({ map: hookTex, transparent: true, depthWrite: false, depthTest: false, fog: false });
const hookText = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.21), hookTextMat);
hookText.position.set(0, 0.30, -1.2); hookText.frustumCulled = false; hookText.userData.ndSkip = true; hookText.renderOrder = 999;
hookText.visible = false;
camera.add(hookText); scene.add(camera);

// ---------- cast ----------
// Roblox KUAT: kepala kotak besar selebar torso, kulit kuning #F5CD30, studs, wajah
// klasik (mata oval hitam besar + senyum lebar), anggota badan balok tebal satu warna,
// plastik cerah jenuh glossy (roughness ~0.28). Dibangun sejak awal, bukan tambalan.
// dika (sulung penolong, hijau + rambut spiky), rian (adik kesayangan, merah-oranye,
// rambut bob, skala 0.78), ibu (ungu + gaun + ponytail).
const S_ = (w, h, d, c, x = 0, y = 0, z = 0, g = null) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), c);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; m.userData.ndSkip = false; (g || scene).add(m);
  return m;
};
const cFace = (g, faceMat, headW, headH, headD, eyeY, smileY, sx, sz) => {
  S_(0.11, 0.17, 0.01, M.eyeBlack, -sx, eyeY, sz + 0.011, g);
  S_(0.11, 0.17, 0.01, M.eyeBlack, sx, eyeY, sz + 0.011, g);
  const smile = S_(0.32, 0.05, 0.02, M.eyeBlack, 0, smileY, sz + 0.011, g);
  smile.rotation.z = 0.12;
  return smile;
};
const mkHair = (g, x, y, z) => S_(0.44, 0.1, 0.44, M.hair, x, y, z, g);
function makeBlocky(name, o) {
  const g = new THREE.Group();
  const bodyG = new THREE.Group(); g.add(bodyG); // badan atas: torso + kepala + lengan (bob applyCast)
  const { top, bottom, skin, hair, legs, shoes, skirt, dress } = o;
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.4, 0.24), top);
  torso.position.set(0, 1.14, 0); torso.castShadow = true; torso.receiveShadow = true; bodyG.add(torso);
  if (o.logo) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.02), o.logo); p.position.set(0, 1.18, 0.13); bodyG.add(p); }
  const head = new THREE.Group(); head.position.set(0, 1.55, 0); bodyG.add(head);
  const headBox = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), skin);
  headBox.castShadow = true; headBox.receiveShadow = true; head.add(headBox);
  const face = cFace(head, skin, 0.42, 0.42, 0.42, 0.02, -0.11, 0.1, 0.21);
  // studs
  const st = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.05, 12), new THREE.MeshToonMaterial({ color: '#e8b820', gradientMap: grad, roughness: 0.28 }));
  st.position.set(0, 0.23, 0); head.add(st);
  if (hair !== 'none') {
    if (hair === 'bob') { mkHair(head, 0, 0.24, 0); S_(0.44, 0.22, 0.05, M.hair, 0, 0.08, -0.18, head); S_(0.05, 0.28, 0.1, M.hair, -0.22, 0.05, 0, head); S_(0.05, 0.28, 0.1, M.hair, 0.22, 0.05, 0, head); }
    else if (hair === 'spiky') { for (let i = -1; i <= 1; i++) S_(0.08, 0.16, 0.08, M.hair, i * 0.13, 0.26, 0, head); S_(0.44, 0.1, 0.44, M.hair, 0, 0.2, 0, head); }
    else if (hair === 'ponytail') { mkHair(head, 0, 0.24, 0); S_(0.44, 0.22, 0.05, M.hair, 0, 0.08, -0.18, head); S_(0.12, 0.4, 0.12, M.hair, 0.24, -0.1, -0.2, head); }
    else if (hair === 'flat') { S_(0.44, 0.08, 0.44, M.hair, 0, 0.22, 0, head); }
    else if (hair === 'cap') { // topi: panel atas + lidah depan
      S_(0.46, 0.09, 0.46, o.capMat || toon({ color: '#2a4a2a', roughness: 0.28 }), 0, 0.23, 0, head);
      S_(0.3, 0.04, 0.16, o.capMat || toon({ color: '#2a4a2a', roughness: 0.28 }), 0, 0.2, 0.26, head);
    }
    else if (hair === 'beanie') { // kupluk: topi rajut menutup atas kepala
      S_(0.46, 0.14, 0.46, o.capMat || toon({ color: '#2a2a3a', roughness: 0.28 }), 0, 0.22, 0, head);
      S_(0.46, 0.08, 0.46, o.capMat || toon({ color: '#2a2a3a', roughness: 0.28 }), 0, 0.12, 0, head);
    }
  }
  const armR = new THREE.Group(); armR.position.set(0.26, 1.28, 0); bodyG.add(armR);
  const armRMesh = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.42, 0.15), top); armRMesh.position.set(0, -0.17, 0); armRMesh.castShadow = true; armRMesh.receiveShadow = true; armR.add(armRMesh);
  const armL = new THREE.Group(); armL.position.set(-0.26, 1.28, 0); bodyG.add(armL);
  const armLMesh = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.42, 0.15), top); armLMesh.position.set(0, -0.17, 0); armLMesh.castShadow = true; armLMesh.receiveShadow = true; armL.add(armLMesh);
  if (dress) {
    const sk = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.45, 0.3), dress); sk.position.set(0, 0.72, 0); sk.castShadow = true; sk.receiveShadow = true; g.add(sk);
    const legR = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.3, 0.14), bottom); legR.position.set(0.1, 0.34, 0); legR.castShadow = true; legR.receiveShadow = true; g.add(legR);
    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.3, 0.14), bottom); legL.position.set(-0.1, 0.34, 0); legL.castShadow = true; legL.receiveShadow = true; g.add(legL);
    const shoeR = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.09, 0.24), shoes); shoeR.position.set(0.1, 0.15, 0.02); shoeR.castShadow = true; shoeR.receiveShadow = true; g.add(shoeR);
    const shoeL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.09, 0.24), shoes); shoeL.position.set(-0.1, 0.15, 0.02); shoeL.castShadow = true; shoeL.receiveShadow = true; g.add(shoeL);
  } else {
    const legR = new THREE.Group(); legR.position.set(0.11, 0.94, 0); g.add(legR);
    const legRMesh = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.45, 0.16), bottom); legRMesh.position.set(0, -0.22, 0); legRMesh.castShadow = true; legRMesh.receiveShadow = true; legR.add(legRMesh);
    const shoeR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 0.26), shoes); shoeR.position.set(0, -0.44, 0.03); shoeR.castShadow = true; shoeR.receiveShadow = true; legR.add(shoeR);
    const legL = new THREE.Group(); legL.position.set(-0.11, 0.94, 0); g.add(legL);
    const legLMesh = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.45, 0.16), bottom); legLMesh.position.set(0, -0.22, 0); legLMesh.castShadow = true; legLMesh.receiveShadow = true; legL.add(legLMesh);
    const shoeL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 0.26), shoes); shoeL.position.set(0, -0.44, 0.03); shoeL.castShadow = true; shoeL.receiveShadow = true; legL.add(shoeL);
    return { name, group: g, headG: head, bodyG, face, armR, armL, legR, legL };
  }
  return { name, group: g, headG: head, bodyG, face, armR, armL };
}

const cast = {};
const yellowSkin = toon({ color: '#f5cd30', roughness: 0.28 });
// Marilyn (pelatih, jaket teal + ponytail), teman (pemilik Ripley, biru),
// warga1 (merah, spiky), warga2 (ungu, bob) — manusia Roblox kuat.
cast.marilyn = makeBlocky('marilyn', { top: toon({ color: '#2a7a6a', roughness: 0.28 }), bottom: toon({ color: '#2a3a4a', roughness: 0.28 }), skin: yellowSkin, hair: 'ponytail', legs: toon({ color: '#2a3a4a', roughness: 0.28 }), shoes: toon({ color: '#3a2a1a', roughness: 0.28 }) });
cast.teman = makeBlocky('teman', { top: toon({ color: '#2a5a9a', roughness: 0.28 }), bottom: toon({ color: '#3a3a2a', roughness: 0.28 }), skin: yellowSkin, hair: 'flat', legs: toon({ color: '#3a3a2a', roughness: 0.28 }), shoes: toon({ color: '#1a1a1a', roughness: 0.28 }) });
cast.warga1 = makeBlocky('warga1', { top: toon({ color: '#b8282b', roughness: 0.28 }), bottom: toon({ color: '#2a4a8a', roughness: 0.28 }), skin: yellowSkin, hair: 'spiky', legs: toon({ color: '#2a4a8a', roughness: 0.28 }), shoes: toon({ color: '#1a1a1a', roughness: 0.28 }) });
cast.warga2 = makeBlocky('warga2', { top: toon({ color: '#7a4a8a', roughness: 0.28 }), bottom: toon({ color: '#3a3a2a', roughness: 0.28 }), skin: yellowSkin, hair: 'bob', legs: toon({ color: '#3a3a2a', roughness: 0.28 }), shoes: toon({ color: '#3a2a2a', roughness: 0.28 }) });

// ---------- ANJING & KUCING (balok gaya Roblox, antarmuka sama dengan makeBlocky) ----------
function makeDog(name, o) {
  const g = new THREE.Group();
  const bodyG = new THREE.Group(); g.add(bodyG);
  const { coat, dark, cream } = o;
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.32, 0.72), coat);
  torso.position.set(0, 0.42, 0); torso.castShadow = true; torso.receiveShadow = true; bodyG.add(torso);
  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.24, 0.1), cream);
  chest.position.set(0, 0.4, 0.36); bodyG.add(chest);
  const head = new THREE.Group(); head.position.set(0, 0.62, 0.42); bodyG.add(head);
  const headBox = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.3, 0.32), coat);
  headBox.castShadow = true; headBox.receiveShadow = true; head.add(headBox);
  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.18), cream);
  snout.position.set(0, -0.05, 0.22); head.add(snout);
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.04), M.eyeBlack);
  nose.position.set(0, -0.01, 0.33); head.add(nose);
  [-0.09, 0.09].forEach((x) => {
    const e = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.09, 0.02), M.eyeBlack);
    e.position.set(x, 0.05, 0.17); head.add(e);
  });
  [-1, 1].forEach((s) => {
    const ear = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.22, 0.06), dark);
    ear.position.set(s * 0.16, 0.08, -0.02); ear.rotation.z = s * 0.35; head.add(ear);
  });
  const mkLeg = (x, z, parent) => {
    const lg = new THREE.Group(); lg.position.set(x, 0.34, z); parent.add(lg);
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.34, 0.1), coat);
    m.position.set(0, -0.15, 0); m.castShadow = true; m.receiveShadow = true; lg.add(m);
    return lg;
  };
  const armR = mkLeg(0.11, 0.26, bodyG);
  const armL = mkLeg(-0.11, 0.26, bodyG);
  const legR = mkLeg(0.11, -0.26, g);
  const legL = mkLeg(-0.11, -0.26, g);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.3), dark);
  tail.position.set(0, 0.55, -0.45); tail.rotation.x = -0.5; tail.castShadow = true; g.add(tail);
  // medali kehormatan (muncul di payoff)
  const medal = new THREE.Group(); medal.position.set(0, 0.42, 0.4); medal.visible = false; g.add(medal);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.02, 16), toon({ color: '#e8b820', roughness: 0.28 }));
  disc.rotation.x = Math.PI / 2; medal.add(disc);
  const ribbon = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 0.02), toon({ color: '#b8282b', roughness: 0.28 }));
  ribbon.position.set(0, 0.12, 0); medal.add(ribbon);
  return { name, group: g, headG: head, bodyG, face: null, armR, armL, legR, legL, medal, isDog: true };
}
function makeCat(name, o) {
  const g = new THREE.Group();
  const bodyG = new THREE.Group(); g.add(bodyG);
  const { coat, cream } = o;
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.2, 0.42), coat);
  torso.position.set(0, 0.26, 0); torso.castShadow = true; torso.receiveShadow = true; bodyG.add(torso);
  const head = new THREE.Group(); head.position.set(0, 0.4, 0.26); bodyG.add(head);
  const headBox = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.2, 0.2), coat);
  headBox.castShadow = true; headBox.receiveShadow = true; head.add(headBox);
  [-1, 1].forEach((s) => {
    const ear = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.12, 0.04), coat);
    ear.position.set(s * 0.08, 0.14, 0); ear.rotation.z = s * 0.25; head.add(ear);
  });
  [-0.055, 0.055].forEach((x) => {
    const e = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.06, 0.02), toon({ color: '#2a6a2a', roughness: 0.28 }));
    e.position.set(x, 0.03, 0.11); head.add(e);
  });
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.03, 0.02), toon({ color: '#d83848', roughness: 0.28 }));
  nose.position.set(0, -0.02, 0.11); head.add(nose);
  const mkLeg = (x, z, parent) => {
    const lg = new THREE.Group(); lg.position.set(x, 0.2, z); parent.add(lg);
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.2, 0.06), coat);
    m.position.set(0, -0.09, 0); m.castShadow = true; m.receiveShadow = true; lg.add(m);
    return lg;
  };
  const armR = mkLeg(0.07, 0.15, bodyG);
  const armL = mkLeg(-0.07, 0.15, bodyG);
  const legR = mkLeg(0.07, -0.15, g);
  const legL = mkLeg(-0.07, -0.15, g);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.34), coat);
  tail.position.set(0, 0.32, -0.32); tail.rotation.x = -0.9; tail.castShadow = true; g.add(tail);
  return { name, group: g, headG: head, bodyG, face: null, armR, armL, legR, legL, isDog: true };
}
cast.scout = makeDog('scout', { coat: M.coatBrown, dark: M.coatDark, cream: M.coatCream });
cast.ripley = makeCat('ripley', { coat: M.tabby, cream: M.catCream });
Object.values(cast).forEach((c) => { c.group.visible = false; scene.add(c.group); });

const applyCast = (list, f) => {
  for (const a of list) {
    const c = cast[a.who]; if (!c) continue;
    c.group.visible = a.vis !== false;
    c.group.scale.setScalar(a.scale ?? 1);
    c.group.position.set(a.pos[0], a.pos[1], a.pos[2]);
    c.group.rotation.y = a.yaw ?? 0;
    c.headG.rotation.y = a.headYaw ?? 0; c.headG.rotation.x = a.headPitch ?? 0; c.headG.rotation.z = a.headRoll ?? 0;
    const bob = (a.bob ?? 0) + Math.sin(f * 0.08) * 0.01;
    c.bodyG.position.y = bob;
    const sw = a.legSwing ?? 0;
    c.armR.rotation.x = a.armR ?? 0; c.armL.rotation.x = a.armL ?? 0;
    c.armR.rotation.z = (a.armRz ?? -0.08) - Math.sin(f * 0.05) * 0.04;
    c.armL.rotation.z = (a.armLz ?? 0.08) + Math.sin(f * 0.05) * 0.04;
    if (c.legL && c.legR) { c.legL.rotation.x = Math.sin(sw) * 0.4; c.legR.rotation.x = -Math.sin(sw) * 0.4; }
    if (c.isDog) { c.armR.rotation.x = Math.sin(sw) * 0.4; c.armL.rotation.x = -Math.sin(sw) * 0.4; }
    // kneel dijaga: karakter bergaun tidak punya legL/legR grup (pelajaran paket 21)
    if (a.kneel) {
      c.bodyG.position.y -= 0.35 * a.kneel;
      if (c.legL && c.legR) { c.legL.rotation.x = -0.7 * a.kneel; c.legR.rotation.x = -0.7 * a.kneel; }
      c.armR.rotation.x = -0.4;
    }
    if (c.cape) c.cape.rotation.x = Math.sin(f * 0.06) * 0.06;
  }
};

// ---------- cards (fxAt kosong untuk cerita ini; struktur dipertahankan) ----------
const cards = {};
const drawActors = (f, T) => {
  const list = actorsAt(f, T);
  Object.values(cast).forEach((c) => { c.group.visible = false; });
  applyCast(list, f);
};

// ---------- render targets & post ----------
const rtColor = new THREE.WebGLRenderTarget(W, H, { samples: 4, type: THREE.HalfFloatType });
const rtNd = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
const rtInk = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType });
const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), fsGeo = new THREE.PlaneGeometry(2, 2);
const fs = (mat) => { const s = new THREE.Scene(); s.add(new THREE.Mesh(fsGeo, mat)); return s; };
const inkU = { col: { value: rtColor.texture }, nd: { value: rtNd.texture }, res: { value: new THREE.Vector2(W, H) }, px: { value: 1.6 }, fogCol: { value: new THREE.Color() },
  sat: { value: 1.08 }, lift: { value: new THREE.Color(0, 0, 0) }, gain: { value: new THREE.Color(1, 1, 1) }, vig: { value: 0.22 }, flash: { value: 0 } };
const inkScene = fs(new THREE.ShaderMaterial({ uniforms: inkU, vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`,
  fragmentShader: `uniform sampler2D col, nd; uniform vec2 res; uniform float px, sat, vig, flash; uniform vec3 fogCol, lift, gain; varying vec2 vUv;
  float edgeAt(vec2 uv, float r){
    vec4 c = texture2D(nd, uv); if (dot(c.rgb,c.rgb) < .01) return 0.; float d = c.a; vec3 n = c.rgb*2.-1.;
    float e = 0.; float rr = r * clamp(7./d, .62, 1.25);
    for (int i=0;i<16;i++){ float a = float(i)*.785398 + (i>7 ? .39 : 0.); float k = i>7 ? .5 : 1.;
      vec2 o = vec2(cos(a), sin(a))*rr*k/res; vec4 s = texture2D(nd, uv+o);
      float ds = s.a; bool card = dot(s.rgb,s.rgb) < .01;
      if (card && ds > 0.) continue;
      if (card) ds = 1e4;
      vec3 ns = s.rgb*2.-1.;
      e = max(e, smoothstep(.006, .02, (ds - d)/d));
      if (!card && abs(ds-d)/d < .06) e = max(e, smoothstep(.88, .72, dot(n, ns)) * .9);
    }
    return e * (1. - smoothstep(140., 520., d)*.8);
  }
  void main(){
    vec3 c = texture2D(col, vUv).rgb;
    float e = edgeAt(vUv, px);
    c = mix(c, vec3(.012,.01,.014), e);
    if (flash < -0.5) c = vec3(e);
    float l = dot(c, vec3(.299,.587,.114)); c = mix(vec3(l), c, sat);
    c = c*gain + lift;
    vec2 q = vUv-.5; c *= 1. - vig*dot(q*vec2(1.,.75), q*vec2(1.,.75))*2.2;
    c = mix(c, vec3(1.), flash);
    gl_FragColor = vec4(c,1.); }` }));
const dofU = { src: { value: rtInk.texture }, nd: { value: rtNd.texture }, res: { value: new THREE.Vector2(W, H) }, focus: { value: 5 }, cinf: { value: 0 }, near: { value: 1 } };
const dofScene = fs(new THREE.ShaderMaterial({ uniforms: dofU, vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`,
  fragmentShader: `uniform sampler2D src, nd; uniform vec2 res; uniform float focus, cinf, near; varying vec2 vUv;
  float coc(vec2 uv){ float d = texture2D(nd, uv).a; if (d <= 0.) d = 2000.; float k = 1. - focus/d; return k > 0. ? cinf*k : min(-k*cinf*near, cinf*1.4); }
  void main(){
    float c0 = coc(vUv);
    if (cinf < .5 || c0 < .6) { gl_FragColor = linearToOutputTexel(vec4(texture2D(src, vUv).rgb, 1.)); return; }
    vec3 acc = vec3(0.); float wsum = 0.;
    for (int i=0;i<48;i++){ float fi = float(i); float r = sqrt((fi+.5)/48.); float a = fi*2.39996;
      vec2 o = vec2(cos(a), sin(a))*r*c0/res; float cs = coc(vUv+o);
      float w = smoothstep(r*c0-1.5, r*c0+.5, cs + .5);
      acc += texture2D(src, vUv+o).rgb*w; wsum += w; }
    gl_FragColor = linearToOutputTexel(vec4(acc/max(wsum,1e-3), 1.)); }` }));
const swapForNd = (on) => {
  scene.traverse((o) => {
    if (!o.isMesh) return;
    if (on) {
      o.userData.mat0 = o.material;
      if (o.userData.ndSkip) { o.userData.vis0 = o.visible; o.visible = false; return; }
      if (o === sky || o.userData.sky) { o.userData.vis0 = o.visible; o.visible = false; return; }
      o.material = o.userData.nd || ndMat;
    } else {
      o.material = o.userData.mat0; if (o.userData.vis0 !== undefined) { o.visible = o.userData.vis0; delete o.userData.vis0; }
    }
  });
};

// ---------- per-frame state ----------
const tmpV = new THREE.Vector3();
function applyLight(L, f) {
  hemi.color.set(L.sky); hemi.groundColor.set(L.ground); hemi.intensity = L.hemi;
  sun.color.set(L.sun); sun.intensity = L.sunI;
  scene.fog.color.set(L.fog); scene.fog.near = L.fogNear; scene.fog.far = L.fogFar;
  skyU.top.value.set(L.skyTop); skyU.hor.value.set(L.skyHor); skyU.sunCol.value.set(L.sunDisc || '#000'); skyU.sunSize.value = L.sunSize || 0;
  inkU.sat.value = L.sat; inkU.gain.value.set(L.gain || '#ffffff'); inkU.lift.value.set(L.lift || '#000000');
}
function placeSun(L, focus) {
  // sun direction from azimuth/elevation in world space
  const az = rx(L.az), el = rx(L.el); tmpV.set(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az));
  skyU.sunDir.value.copy(tmpV);
  sun.position.copy(focus).addScaledVector(tmpV, 80); sun.target.position.copy(focus);
  const ext = L.shadowExt || 30, sc = sun.shadow.camera; sc.left = -ext; sc.right = ext; sc.top = ext; sc.bottom = -ext; sc.near = 1; sc.far = 200; sc.updateProjectionMatrix();
}

function worldState(S, f) {
  const W = S;
  lampLight.intensity = 0;
  // hook text (plane menempel kamera; tampil f0-191, fade f178-191)
  hookText.visible = W.hookText > 0.02;
  hookTextMat.opacity = W.hookText;
  // jejak bau: titik emas muncul progresif, berdenyut saat reveal peta
  const n = scentDots.length;
  const show = Math.floor((W.trail || 0) * n);
  for (let i = 0; i < n; i++) {
    const d = scentDots[i];
    d.visible = i < show;
    const s = 1 + (W.trailGlow || 0) * 0.6 * (0.7 + 0.3 * Math.sin(f * 0.2 + i));
    d.scale.setScalar(s);
  }
  // kereta melintas di rel (f1540-1584)
  trainGroup.visible = (W.train || 0) > 0.02;
  trainGroup.position.x = -30 + 60 * (W.train || 0);
  // alas tidur Ripley: latihan (f802-940) & disodorkan (f1290-1408)
  bedding.visible = (f >= 802 && f < 941) || (f >= 1290 && f < 1409);
  // medali di dada Scout (payoff)
  if (cast.scout && cast.scout.medal) cast.scout.medal.visible = (W.medal || 0) > 0.5;
  // clouds fog tint
  const L = lightFor(shotAt(f), f);
  cloudMats.forEach((mat) => { mat.color.set(L.fog); mat.opacity = 0.62; });
}

window.renderFrame = (f) => {
  const S = shotAt(f), L = lightFor(S, f), C = camAt(f);
  applyLight(L, f);
  camera.position.set(...C.pos); camera.up.set(0, 1, 0); camera.lookAt(...C.look); camera.rotateZ(rx(C.roll || 0));
  camera.fov = C.fov; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  const W_ = worldAt(f); worldState(W_, f);
  placeSun(L, new THREE.Vector3(...(C.shadowAt || C.look)));
  // drawActors (bukan applyCast langsung): sembunyikan semua cast dulu, lalu terapkan
  // aktor shot ini — kalau tidak, aktor shot sebelumnya membeku di posisi terakhirnya
  // (terbukti di QA: Freddie dari shot setting tetap muncul di pemicu).
  drawActors(f);
  sky.position.copy(camera.position);
  for (const c of clouds) c.quaternion.copy(camera.quaternion);
  // pass A: colour
  renderer.setRenderTarget(rtColor); renderer.setClearColor(0x000000, 1); renderer.clear(); renderer.render(scene, camera);
  // pass B: normal + depth
  const fog = scene.fog; scene.fog = null; const sm = renderer.shadowMap.enabled; renderer.shadowMap.enabled = false; renderer.shadowMap.autoUpdate = false;
  swapForNd(true); renderer.setRenderTarget(rtNd); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(scene, camera); swapForNd(false);
  scene.fog = fog; renderer.shadowMap.enabled = sm; renderer.shadowMap.autoUpdate = true;
  if (window.DEBUG_ND) { const dm = new THREE.MeshBasicMaterial({ map: rtNd.texture }); const ds = fs(dm); renderer.setRenderTarget(null); renderer.render(ds, fsCam); return true; }
  // ink + grade
  const D = dofAt(f);
  inkU.px.value = 2.5; inkU.flash.value = window.DEBUG_E ? -1 : (C.flash || 0); inkU.vig.value = L.vig ?? 0.22;
  renderer.setRenderTarget(rtInk); renderer.render(inkScene, fsCam);
  // lens
  dofU.focus.value = D.focus; dofU.cinf.value = D.cinf; dofU.near.value = D.near ?? 1;
  renderer.setRenderTarget(null); renderer.render(dofScene, fsCam);
  return true;
};
window.TOTAL = TOTAL;
window.ready = true;
