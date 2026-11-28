// Shot plan for "Scout, Anjing Pelacak Kucing yang Hilang" — timed to voice.wav NATURAL
// (102.72 s, 30 fps, TTS bawaan Aria — BUKAN Kore; kuota Gemini TTS habis 429).
// Phrases (silence-align): S1 f6-191 | S2 f192-940 | S3 f941-1408 |
// S4 f1409-1758 | S5 f1759-2506 | S6 f2507-3081. TOTAL 3082 frames (0-3081).
// Render VM 5 fps = frame 0,6,...,3078 -> 514 frame.
//
// SUMBER: kisah nyata Scout & Ripley — BBC News / BBC Radio Stoke, Oktober 2026
// (dikutip The Cooldown 30 Okt 2026; The Canine School of Trailing; Head and Paws).
// Scout (Staffie) ditemukan terlantar di Leek saat lockdown Covid pertama, diambil
// foster Marilyn Gilchrist, dilatih scent trailing; Ripley hilang >2 minggu; Scout
// mencium alas tidur Ripley, memimpin lewat tembok, taman, rel kereta, kanal, sampai
// gang sempit; pemilik disuruh mencari di area itu; 4 minggu kemudian Ripley
// ditemukan selamat lebih jauh ke arah yang ditunjuk Scout; Scout terima medali
// kehormatan (Service Dogs UK + National Foundation for Retired Service Animals).
// Kandidat ditolak: Gang Kung Fu (dipakai), Banteng pompa (dipakai), Jembatan+Hulk
// (dipakai jembatan-runtuh-3d), Tangan raksasa (dipakai x2), semua slime/ASMR/
// kerajinan (dicoret filter 25 Nov), Duchess BBC 25 Nov (twist "penolong yang dulu
// ditolong" = dilarang tugas ini).
//
// RENTANG WAKTU: "dua minggu" — BEDA dari semua paket 1-23.
// MEKANIK TWIST: jejak bau = peta tak terlihat yang hanya hidung bisa baca —
// BEDA dari "penolong yang dulu ditolong", "kecil jadi kelebihan", "yang dicap
// durhaka ternyata penyelamat".
//
// ATURAN (user 25 Nov 12:39 + skill fahniazz 26 Nov):
// 1. HOOK AWAL = CLOSE-UP KARAKTER + TEKS BESAR ("KUCING HILANG 2 MINGGU / ANJING
//    INI MELACAKNYA", plane 3D menempel kamera di main.js, f0-191).
// 2. KEYFRAME INTERAKTIF: preset bernama — cold_open_strike, dive_push_in,
//    ide_muncul, lompat_turun, jump_follow, tersentak, whip_to_reaction,
//    crane_up_reveal, group_tableau, selebrasi, push_in_end.
// 3. Karakter Roblox kuat sejak awal (manusia: kepala kotak besar, kulit #F5CD30,
//    studs, wajah klasik; Scout & Ripley: anjing/kucing balok gaya Roblox).
export const FPS = 30, TOTAL = 3082, DECK = 0;
export const SHOTS = [
  { id: 'hook', a: 0, b: 191, light: 'siang' },
  { id: 'setting', a: 192, b: 940, light: 'siang' },
  { id: 'eskalasi', a: 941, b: 1408, light: 'sore' },
  { id: 'jejak', a: 1409, b: 1758, light: 'sore' },
  { id: 'twist', a: 1759, b: 2506, light: 'senja' },
  { id: 'payoff', a: 2507, b: 3081, light: 'pagi' },
];
export const shotAt = (f) => SHOTS.find((s) => f >= s.a && f <= s.b) || SHOTS[SHOTS.length - 1];

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const smooth = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
const lerp = (a, b, t) => a + (b - a) * t;
const lerp3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
const ramp = (f, a, b) => clamp((f - a) / (b - a));

// ---------- lights ----------
export const LIGHTS = {
  siang: { az: 210, el: 35, sky: '#7a9ac8', ground: '#5a6a4a', hemi: 1.45, sun: '#fff0c0', sunI: 2.6, fog: '#b8d0e8', fogNear: 45, fogFar: 500,
    skyTop: '#4a8ad8', skyHor: '#c8e0f0', sunDisc: '#fff0c0', sunSize: 0.008, sat: 1.08, gain: '#ffffff', vig: 0.26, shadowExt: 30 },
  sore: { az: 230, el: 20, sky: '#8a7a5a', ground: '#5a4a3a', hemi: 1.25, sun: '#ffb070', sunI: 2.2, fog: '#d8b090', fogNear: 30, fogFar: 300,
    skyTop: '#5a6a9a', skyHor: '#ffb070', sunDisc: '#fff0c0', sunSize: 0.01, sat: 1.1, gain: '#ffe8c8', vig: 0.28, shadowExt: 30 },
  senja: { az: 250, el: 12, sky: '#6a5a7a', ground: '#4a3a4a', hemi: 1.35, sun: '#ff9050', sunI: 1.8, fog: '#c09080', fogNear: 25, fogFar: 250,
    skyTop: '#3a3a6a', skyHor: '#ff9040', sunDisc: '#fff0c0', sunSize: 0.012, sat: 1.1, gain: '#ffd8b8', vig: 0.3, shadowExt: 30 },
  pagi: { az: 120, el: 30, sky: '#8a9a7a', ground: '#5a6a4a', hemi: 1.4, sun: '#ffe0a0', sunI: 2.9, fog: '#d8e8c8', fogNear: 45, fogFar: 500,
    skyTop: '#5a9ad8', skyHor: '#ffe8b0', sunDisc: '#fff0c0', sunSize: 0.008, sat: 1.12, gain: '#ffe8c8', vig: 0.26, shadowExt: 30 },
};
// Cahaya twist: senja sampai flash f2358, lalu pagi (Ripley ditemukan 4 minggu kemudian)
export const lightFor = (S, f) => {
  if (S.id === 'twist' && f >= 2358) return { ...LIGHTS.pagi };
  return { ...LIGHTS[S.light] };
};

// ---------- world progress ----------
// Hook text: f0-191, fade-out f178-191
export const hookTextAt = (f) => f <= 178 ? 1 : (f <= 191 ? 1 - (f - 178) / 13 : 0);
// Jejak bau (titik emas): mulai muncul saat Scout memimpin f1420, penuh f1758;
// menyala terang saat reveal peta f1909-2071 (glow), lalu tetap menyala redup
export const trailAt = (f) => smooth(ramp(f, 1420, 1758));
export const trailGlowAt = (f) => {
  if (f < 1909) return 0;
  if (f < 2000) return smooth(ramp(f, 1909, 2000));
  if (f < 2358) return 1;
  return 0.35;
};
// Ripley: sembunyi di semak gang f2345-2506, lalu di samping Scout f2507+
export const catVisAt = (f) => (f >= 2345 ? 1 : 0);
// Medali di dada Scout: f2507+
export const medalAt = (f) => (f >= 2507 ? 1 : 0);
// Kereta lewat di rel: f1540-1584 (gerbong melintas cepat, bayangan + suara)
export const trainAt = (f) => smooth(ramp(f, 1540, 1560)) * (1 - smooth(ramp(f, 1570, 1584)));
// Air kanal: riak halus sepanjang shot jejak
export const waterT = (f) => f / 30;

// ---------- cameras ----------
// Layout dunia (main.js): jalan desa sepanjang -z. Rumah Marilyn (-5,0,2) menghadap
// +z; papan poster (-2.2,1.3,1.5); tembok bata z=-8; taman z=-10..-16; rel z=-20;
// kanal z=-26..-30 + jembatan batu x=0; gang sempit z=-34..-42 (dinding x=±1.6);
// semak Ripley (1.2,0,-37); garis jejak (0,0.35,2)->(0,0.35,-38).
const CAMS = {
  hook: [ // cold_open_strike + dive_push_in: frame 0 sudah bergerak masuk ke wajah Scout
    { f: 0, pos: [0.5, 0.9, 2.6], look: [0, 0.55, 0], fov: 38 },
    { f: 191, pos: [0.35, 0.8, 2.2], look: [0, 0.55, 0], fov: 36 },
  ],
  setting: [ // (a) crane_up_reveal desa + poster; (b) Marilyn & Scout; (c) kilas balik kurus; (d) latihan jejak
    { f: 192, pos: [3.5, 3.5, 8.0], look: [-1.0, 1.0, -2.0], fov: 54 },
    { f: 371, pos: [3.4, 3.4, 7.9], look: [-1.0, 1.0, -2.0], fov: 54 },
    { f: 372, pos: [1.8, 1.4, 4.5], look: [0, 0.7, 0.5], fov: 48 },
    { f: 582, pos: [1.7, 1.35, 4.4], look: [0, 0.7, 0.5], fov: 48 },
    { f: 583, pos: [-1.5, 1.2, 3.0], look: [-2.5, 0.4, -1.0], fov: 46 },
    { f: 801, pos: [-1.6, 1.15, 2.9], look: [-2.5, 0.4, -1.0], fov: 46 },
    { f: 802, pos: [2.0, 1.3, 3.5], look: [0, 0.5, 0], fov: 48 },
    { f: 940, pos: [1.9, 1.25, 3.4], look: [0, 0.5, 0], fov: 48 },
  ],
  eskalasi: [ // (a) warga meragukan; (b) manusia cari pakai poster; (c) alas tidur disodorkan
    { f: 941, pos: [3.5, 2.2, 5.5], look: [-0.5, 0.8, -1.0], fov: 50 },
    { f: 1096, pos: [3.4, 2.15, 5.4], look: [-0.5, 0.8, -1.0], fov: 50 },
    { f: 1097, pos: [-2.0, 1.8, 4.0], look: [0.5, 1.0, -1.5], fov: 52 },
    { f: 1289, pos: [-1.9, 1.75, 3.9], look: [0.5, 1.0, -1.5], fov: 52 },
    { f: 1290, pos: [1.2, 0.9, 2.6], look: [0, 0.45, 0.5], fov: 42 },
    { f: 1408, pos: [1.1, 0.85, 2.5], look: [0, 0.45, 0.5], fov: 42 },
  ],
  jejak: [ // jump_follow dari SAMPING jalan (x=3.0) + TINGGI (y>=2.0): kamera harus
    // melihat MELEWATI tembok bata (bug QA f1500: tembok menutupi Scout setelah lompat)
    { f: 1409, pos: [3.0, 2.6, 3.0], look: [0, 0.5, -4], fov: 50 },
    { f: 1503, pos: [3.0, 2.8, -6.0], look: [0, 0.5, -12], fov: 50 },
    { f: 1504, pos: [3.0, 2.4, -13.0], look: [0, 0.4, -20], fov: 52 },
    { f: 1584, pos: [3.0, 2.2, -19.0], look: [0, 0.4, -26], fov: 52 },
    { f: 1585, pos: [3.0, 2.1, -25.0], look: [0, 0.5, -33], fov: 54 },
    { f: 1758, pos: [3.0, 2.0, -30.0], look: [0, 0.5, -37], fov: 54 },
  ],
  twist: [ // (a) whip_to_reaction gang kosong; (b) jejak menyala (overhead_drift);
    // (c) Marilyn suruh cari; (d) flash -> Ripley di semak
    { f: 1759, pos: [1.8, 1.6, -31.0], look: [0, 0.5, -37], fov: 50 },
    { f: 1908, pos: [1.7, 1.55, -31.0], look: [0, 0.5, -37], fov: 50 },
    { f: 1909, pos: [2.5, 3.2, -26.0], look: [0, 0.4, -36], fov: 52 },
    { f: 2071, pos: [2.4, 3.1, -26.5], look: [0, 0.4, -36], fov: 52 },
    { f: 2072, pos: [2.2, 1.5, -32.0], look: [0, 0.8, -36], fov: 50 },
    { f: 2357, pos: [2.1, 1.45, -32.0], look: [0, 0.8, -36], fov: 50 },
    { f: 2358, pos: [2.4, 1.6, -33.0], look: [1.0, 0.4, -37], fov: 48 },
    { f: 2506, pos: [2.3, 1.55, -33.0], look: [1.0, 0.4, -37], fov: 48 },
  ],
  payoff: [ // (a) group_tableau medali di halaman rumah; (b) push_in_end wajah Scout
    { f: 2507, pos: [2.8, 1.8, 5.5], look: [0, 0.7, 0], fov: 54 },
    { f: 2732, pos: [2.7, 1.75, 5.4], look: [0, 0.7, 0], fov: 54 },
    { f: 2733, pos: [1.0, 0.9, 2.8], look: [0, 0.5, 0], fov: 44 },
    { f: 3081, pos: [0.6, 0.7, 1.9], look: [0, 0.5, 0], fov: 38 },
  ],
};
export const camAt = (f) => {
  const S = shotAt(f), K = CAMS[S.id];
  let c;
  if (f <= K[0].f) c = { ...K[0] };
  else if (f >= K[K.length - 1].f) c = { ...K[K.length - 1] };
  else for (let i = 0; i < K.length - 1; i++) if (f >= K[i].f && f <= K[i + 1].f) {
    const t = smooth((f - K[i].f) / (K[i + 1].f - K[i].f)), a = K[i], b = K[i + 1];
    c = { pos: lerp3(a.pos, b.pos, t), look: lerp3(a.look, b.look, t), fov: lerp(a.fov, b.fov, t), roll: lerp(a.roll || 0, b.roll || 0, t) };
  }
  // flash putih: lompat waktu 4 minggu (f2358) + kilas balik masuk/keluar (f583, f802)
  let flash = 0;
  if (f >= 2358 && f < 2364) flash = Math.max(flash, (1 - (f - 2358) / 6) * 0.9);
  if (f >= 583 && f < 588) flash = Math.max(flash, (1 - (f - 583) / 5) * 0.5);
  if (f >= 802 && f < 807) flash = Math.max(flash, (1 - (f - 802) / 5) * 0.5);
  c.flash = flash;
  c.shadowAt = [0, 0, -10];
  return c;
};

// ---------- lens ----------
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const dofAt = (f) => {
  const S = shotAt(f), C = camAt(f);
  switch (S.id) {
    case 'hook': return { focus: dist(C.pos, [0, 0.55, 0]), cinf: 0 };
    case 'setting': return { focus: f < 372 ? dist(C.pos, [-1, 1.0, -2]) : (f < 583 ? dist(C.pos, [0, 0.7, 0.5]) : (f < 802 ? dist(C.pos, [-2.5, 0.4, -1]) : dist(C.pos, [0, 0.5, 0]))), cinf: 6 };
    case 'eskalasi': return { focus: f < 1097 ? dist(C.pos, [-0.5, 1.0, -1]) : (f < 1290 ? dist(C.pos, [0.5, 1.0, -1.5]) : dist(C.pos, [0, 0.45, 0.5])), cinf: 6 };
    case 'jejak': return { focus: dist(C.pos, [0, 0.4, C.look[2] - 4]), cinf: 6 };
    case 'twist': return { focus: f < 1909 ? dist(C.pos, [0, 0.5, -37]) : (f < 2072 ? dist(C.pos, [0, 0.3, -20]) : dist(C.pos, [1.0, 0.4, -37])), cinf: 6 };
    case 'payoff': return { focus: f < 2733 ? dist(C.pos, [0, 0.7, 0]) : dist(C.pos, [0, 0.5, 0]), cinf: f < 2733 ? 6 : 0 };
  }
  return { focus: 10, cinf: 0 };
};

// ---------- world state ----------
export const worldAt = (f) => {
  return {
    hookText: hookTextAt(f),
    trail: trailAt(f),
    trailGlow: trailGlowAt(f),
    catVis: catVisAt(f),
    medal: medalAt(f),
    train: trainAt(f),
    waterT: waterT(f),
  };
};

// ---------- actors ----------
// who: scout (anjing) | ripley (kucing) | marilyn | teman | warga1 | warga2
// Anjing/kucing: pos, yaw, headPitch (hidung naik/turun), legSwing, jumpY, sniff, vis
// Manusia: pos, yaw, headYaw, headPitch, headRoll, armR/armL, legSwing, kneel, vis, bob, scale
const A = (who, pos, o = {}) => ({ who, pos, yaw: o.yaw ?? 0, headYaw: o.headYaw ?? 0, headPitch: o.headPitch ?? 0, headRoll: o.headRoll ?? 0, armR: o.armR ?? 0, armL: o.armL ?? 0, armRz: o.armRz, armLz: o.armLz, legSwing: o.legSwing ?? 0, vis: o.vis ?? true, bob: o.bob ?? 0, kneel: o.kneel ?? 0, scale: o.scale ?? 1, jumpY: o.jumpY ?? 0, sniff: o.sniff ?? 0 });
export const actorsAt = (f, T) => {
  const S = shotAt(f), out = [];
  // --- beat helpers (tersinkron frasa VO) ---
  // HOOK: Scout menatap kamera, hidung terangkat saat bau tertangkap (ide_muncul f120-191)
  const sniffUp = smooth(ramp(f, 120, 170));
  // SETTING: kilas balik Scout kurus f583-801 (duduk lesu, kepala tunduk);
  // latihan jejak f802-940 (hidung ke alas tidur, ekor goyang)
  const trainSniff = f >= 850 ? Math.abs(Math.sin((f - 850) * 0.35)) * 0.12 : 0;
  // ESKALASI: warga geleng f941-1096 (stagger 0/3/6f); manusia teriak f1097-1289;
  // Scout cium alas tidur f1290-1408 (ide_muncul: kepala terangkat f1360)
  const ideaPop = smooth(ramp(f, 1360, 1395));
  // JEJAK: lompat tembok f1409-1470 (lompat_turun: naik-turun busur);
  // lari f1470-1700 (legSwing cepat); berhenti mendadak f1700-1758 (tersentak)
  const jumpP = smooth(ramp(f, 1409, 1470));
  const jumpY = jumpP < 1 ? Math.sin(jumpP * Math.PI) * 1.15 : 0;
  const runZ = lerp(-9.5, -36.5, smooth(ramp(f, 1470, 1700)));
  const startle = f >= 1700 ? Math.sin(Math.min((f - 1700) / 12, 1) * Math.PI) * 0.25 : 0;
  // TWIST: Scout duduk di gang, kepala menoleh ke kamera f1759-1908;
  // jejak menyala f1909-2071; Marilyn tunjuk arah f2072-2357;
  // Ripley di semak f2345-2506; teman berlutut memeluk f2400-2506
  const pointP = smooth(ramp(f, 2100, 2160));
  const hugP = smooth(ramp(f, 2400, 2460));
  // PAYOFF: medali f2507-2732 (selebrasi: Scout lompat kecil f2550-2590);
  // camilan+mainan f2733-2832; penutup f2833-3081 (Scout+Ripley, tatap kamera)
  const celebJump = f >= 2550 && f < 2590 ? Math.sin(((f - 2550) / 40) * Math.PI) * 0.35 : 0;
  const tailWag = f >= 2507 ? Math.abs(Math.sin(f * 0.3)) * 0.2 : 0;

  switch (S.id) {
    case 'hook': {
      // CLOSE-UP: Scout di halaman rumah, menatap kamera, hidung terangkat
      out.push(A('scout', [0, 0, 0], {
        yaw: 0, headPitch: -0.15 - sniffUp * 0.35, sniff: sniffUp, scale: 1.0,
      }));
      break;
    }
    case 'setting': {
      if (f < 372) {
        // wide desa: Marilyn & Scout di depan rumah + poster kucing hilang di tembok
        out.push(A('marilyn', [-1.2, 0, 1.0], { yaw: 0.4, headYaw: 0.2, armR: -0.2, armL: -0.2 }));
        out.push(A('scout', [0, 0, 0.5], { yaw: 0.3, headPitch: 0.1 }));
      } else if (f < 583) {
        // Marilyn mengelus Scout; Scout duduk tegak, ekor goyang pelan
        out.push(A('marilyn', [-0.8, 0, 0.8], { yaw: 0.5, headYaw: 0.3, headPitch: 0.2, armR: -0.9, armL: -0.2 }));
        out.push(A('scout', [0, 0, 0.5], { yaw: 0.2, headPitch: -0.1, sniff: 0.3 }));
      } else if (f < 802) {
        // KILAS BALIK: Scout kurus, duduk lesu di sudut, kepala tunduk (skala 0.85, kurus)
        out.push(A('scout', [-2.5, 0, -1.0], { yaw: 0.8, headPitch: 0.45, scale: 0.85 }));
      } else {
        // LATIHAN: Scout mengendus alas tidur di tanah, Marilyn berlutut di samping
        out.push(A('scout', [0, 0, 0.2], { yaw: 0, headPitch: 0.35 + trainSniff, sniff: 0.5 }));
        out.push(A('marilyn', [-1.0, 0, 0.6], { yaw: 0.4, headYaw: 0.3, headPitch: 0.3, kneel: 1, armR: -0.6, armL: -0.2 }));
      }
      break;
    }
    case 'eskalasi': {
      if (f < 1097) {
        // Warga meragukan — geleng stagger (offset 0/3/6f), Scout duduk di tengah
        out.push(A('warga1', [-1.8, 0, -0.5], { yaw: 0.6, headYaw: Math.sin((f + 0) * 0.25) * 0.4, headPitch: 0.1, armR: -0.3, armL: -0.3 }));
        out.push(A('warga2', [1.8, 0, -0.5], { yaw: -0.6, headYaw: Math.sin((f + 3) * 0.25) * 0.4, headPitch: 0.1, armR: -0.3, armL: -0.3 }));
        out.push(A('marilyn', [0, 0, 1.0], { yaw: 0, headYaw: Math.sin((f + 6) * 0.25) * 0.2, headPitch: 0.15, armR: -0.5, armL: -0.5 }));
        out.push(A('scout', [0, 0, 0], { yaw: 0, headPitch: 0.25 }));
      } else if (f < 1290) {
        // Manusia cari pakai poster & teriakan (tangan ke mulut, menoleh kiri-kanan)
        out.push(A('warga1', [-1.5, 0, -0.5], { yaw: 0.4, headYaw: Math.sin(f * 0.15) * 0.5, armR: -1.6, armL: -0.3 }));
        out.push(A('warga2', [1.5, 0, -0.5], { yaw: -0.4, headYaw: -Math.sin(f * 0.15) * 0.5, armR: -1.6, armL: -0.3 }));
        out.push(A('scout', [0, 0, 0.5], { yaw: 0.3, headPitch: 0.15 }));
      } else {
        // Marilyn sodorkan alas tidur; Scout mencium dalam, lalu kepala TERANGKAT (ide_muncul)
        out.push(A('marilyn', [-1.0, 0, 0.8], { yaw: 0.4, headYaw: 0.2, headPitch: 0.25, kneel: 1, armR: -0.8, armL: -0.2 }));
        out.push(A('scout', [0, 0, 0.2], { yaw: 0, headPitch: 0.4 - ideaPop * 0.75, sniff: 1 - ideaPop * 0.5 }));
      }
      break;
    }
    case 'jejak': {
      // jump_follow: Scout lompat tembok lalu lari menyusuri jalan; Marilyn mengikuti
      if (f < 1470) {
        const jz = lerp(0, -9.5, jumpP);
        out.push(A('scout', [0, jumpY, jz], { yaw: Math.PI, headPitch: -0.1, legSwing: jumpP * 2 }));
      } else {
        out.push(A('scout', [0, 0, runZ], { yaw: Math.PI, headPitch: 0.05 + startle * 0.5, legSwing: f * 0.7, jumpY: startle }));
      }
      const mz = f < 1470 ? lerp(4, -5.5, jumpP) : lerp(-5.5, -32.5, smooth(ramp(f, 1470, 1700)));
      out.push(A('marilyn', [1.2, 0, mz], { yaw: Math.PI, headPitch: 0, legSwing: f * 0.55 }));
      break;
    }
    case 'twist': {
      if (f < 1909) {
        // Gang kosong: Scout duduk, menoleh ke kamera; Marilyn datang dari belakang
        out.push(A('scout', [-0.7, 0, -36.5], { yaw: 0.3, headYaw: 0.4, headPitch: 0.1 }));
        out.push(A('marilyn', [0.9, 0, -33.5], { yaw: Math.PI, headYaw: -0.2, headPitch: 0.2, armR: -0.4, armL: -0.4 }));
      } else if (f < 2072) {
        // Jejak menyala: kamera tinggi; Scout duduk di gang, hidung terangkat;
        // Marilyn menghadap kamera menatap jejak (dulu membelakangi — bug QA f2000)
        out.push(A('scout', [-0.7, 0, -36.5], { yaw: 0.3, headPitch: -0.25 }));
        out.push(A('marilyn', [0.9, 0, -33.5], { yaw: 0.1, headPitch: -0.1, armR: -0.8, armL: -0.2 }));
      } else if (f < 2358) {
        // Marilyn menunjuk arah jejak; Scout berdiri tegak di sampingnya
        out.push(A('marilyn', [0.9, 0, -33.5], { yaw: Math.PI, headPitch: -0.1, armR: -1.6 * pointP - 0.2, armL: -0.2 }));
        out.push(A('scout', [-0.7, 0, -36.5], { yaw: 0.3, headPitch: -0.15 }));
      } else {
        // Ripley ditemukan di semak; teman berlutut memeluk; Scout duduk di samping
        out.push(A('ripley', [1.2, 0, -37], { yaw: -0.5, headPitch: -0.1, scale: 0.55 }));
        out.push(A('teman', [0.2, 0, -35.5], { yaw: 0.5, headYaw: 0.3, headPitch: 0.3, kneel: hugP, armR: -0.9 * hugP - 0.1, armL: -0.9 * hugP - 0.1 }));
        out.push(A('scout', [-0.8, 0, -36.5], { yaw: 0.6, headPitch: -0.1 }));
      }
      break;
    }
    case 'payoff': {
      // group_tableau: halaman rumah — Scout di tengah (medali), Marilyn, teman, Ripley
      out.push(A('scout', [0, celebJump, 0], { yaw: 0, headPitch: -0.15, sniff: 0.2 }));
      out.push(A('marilyn', [-1.2, 0, 0.5], { yaw: 0.4, headYaw: 0.2, headPitch: -0.1, armR: -1.9 + Math.sin(f * 0.4) * 0.2, armL: -0.3 }));
      out.push(A('teman', [1.2, 0, 0.5], { yaw: -0.4, headYaw: -0.2, headPitch: -0.1, armR: -0.3, armL: -1.9 + Math.sin((f + 6) * 0.4) * 0.2 }));
      out.push(A('ripley', [0.9, 0, 0.9], { yaw: -0.8, headPitch: -0.05, scale: 0.55 }));
      break;
    }
  }
  return out;
};

// ---------- 2D effects ----------
export const fxAt = (f, T) => [];
