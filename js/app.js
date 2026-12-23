// three.js hanya untuk lapisan awan (objek three bersifat duck-typed, aman dicampur)
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.185.1/+esm';
// garis tebal (WebGL biasa hanya 1 px) untuk batas negara & provinsi
import { LineSegments2 } from 'https://cdn.jsdelivr.net/npm/three@0.185.1/examples/jsm/lines/LineSegments2.js/+esm';
import { LineMaterial } from 'https://cdn.jsdelivr.net/npm/three@0.185.1/examples/jsm/lines/LineMaterial.js/+esm';
import { CITIES, describeWeather, weatherIndex, indexLevel } from './data.js';

const Globe = window.Globe;
const $ = s => document.querySelector(s);
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------------- Setelan tampilan ---------------- */
const SETTINGS_KEY = 'route-settings';
const SETTINGS_DEFAULT = { theme: 'light', accent: 'sky', size: 'md', unit: 'c', land: 'solid', clouds: true, borders: true, labels: true, grid: true, atmosphere: true, rotate: true };
const ACCENTS = {
  sky: { primary: '#0284c7', sky: '#38bdf8' }, teal: { primary: '#0d9488', sky: '#2dd4bf' }, violet: { primary: '#7c3aed', sky: '#a78bfa' },
  amber: { primary: '#d97706', sky: '#fbbf24' }, rose: { primary: '#e11d48', sky: '#fb7185' }, slate: { primary: '#475569', sky: '#94a3b8' },
};
let settings = { ...SETTINGS_DEFAULT };
try { Object.assign(settings, JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}')); } catch {}
const darkQuery = matchMedia('(prefers-color-scheme: dark)');
const isDark = () => settings.theme === 'dark' || (settings.theme === 'system' && darkQuery.matches);
// warna globe & jalur yang mengikuti tema (dibaca oleh fungsi warna globe)
const THEME = { primary: '#0284c7', sky: '#38bdf8', ship: '#1e5b8a', land: 'rgba(255,255,255,0.96)', cloud: 1, dark: false, ocean: '#9fd0ee', landFill: '#f5f9fc' };
const fmtTemp = c => settings.unit === 'f' ? `${Math.round(c * 9 / 5 + 32)}°F` : `${Math.round(c)}°C`;

/* ---------------- Ikon SVG ---------------- */
const ICON = {
  plane: '<svg viewBox="0 0 24 24"><path d="M12 1.5c.8 0 1.4 1.2 1.4 2.6v5.2l8.1 4.6v2.2l-8.1-2.5v4.6l2.4 1.8v1.8L12 20.6l-3.8 1.2V20l2.4-1.8v-4.6l-8.1 2.5v-2.2l8.1-4.6V4.1c0-1.4.6-2.6 1.4-2.6z"/></svg>',
  ship: '<svg viewBox="0 0 24 24"><path style="fill:currentColor;stroke:none" d="M11 2h2v3h3.5a1 1 0 0 1 1 1v4.2l2.9 1.1a1 1 0 0 1 .6 1.3L19 19H5l-2-6.4a1 1 0 0 1 .6-1.3l2.9-1.1V6a1 1 0 0 1 1-1H11zm-2.500 5v2.400L12 8.100l3.500 1.300V7z"/><path d="M2 21.500c1.700 0 1.700-1 3.300-1s1.700 1 3.400 1 1.600-1 3.300-1 1.700 1 3.300 1 1.700-1 3.400-1 1.600 1 3.300 1"/></svg>',
  sun: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M6.3 17.7l-1.4 1.4M19.1 4.9l-1.4 1.4"/></svg>',
  cloudSun: '<svg viewBox="0 0 24 24"><path d="M12 2v2M4.9 4.9l1.4 1.4M20 12h2M19.1 4.9l-1.4 1.4M15.9 13.1a4 4 0 0 0-6.6-4.5"/><path d="M13 22H7a5 5 0 1 1 4.9-6H13a3 3 0 0 1 0 6Z"/></svg>',
  cloud: '<svg viewBox="0 0 24 24"><path d="M17.5 19H9a7 7 0 1 1 6.7-9h1.8a4.5 4.5 0 1 1 0 9Z"/></svg>',
  fog: '<svg viewBox="0 0 24 24"><path d="M4 14.9A7 7 0 1 1 15.7 8h1.8a4.5 4.5 0 0 1 2.5 8.2"/><path d="M16 17H7M17 21H9"/></svg>',
  rain: '<svg viewBox="0 0 24 24"><path d="M4 14.9A7 7 0 1 1 15.7 8h1.8a4.5 4.5 0 0 1 2.5 8.2"/><path d="M16 14v6M8 14v6M12 16v6"/></svg>',
  snow: '<svg viewBox="0 0 24 24"><path d="M4 14.9A7 7 0 1 1 15.7 8h1.8a4.5 4.5 0 0 1 2.5 8.2"/><path d="M8 15h.01M8 19h.01M12 17h.01M12 21h.01M16 15h.01M16 19h.01"/></svg>',
  storm: '<svg viewBox="0 0 24 24"><path d="M6 16.3A7 7 0 1 1 15.7 8h1.8a4.5 4.5 0 0 1 .5 9"/><path d="m13 12-3 5h4l-3 5"/></svg>',
  arrow: '<svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
  close: '<svg viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg>',
};

/* ---------------- Geodesi ---------------- */
const rad = d => d * Math.PI / 180, deg = r => r * 180 / Math.PI;
const vec = ([la, lo]) => [Math.cos(rad(la)) * Math.cos(rad(lo)), Math.cos(rad(la)) * Math.sin(rad(lo)), Math.sin(rad(la))];
const ll = ([x, y, z]) => [deg(Math.atan2(z, Math.hypot(x, y))), deg(Math.atan2(y, x))];
function slerp(a, b, t) {
  const w = arc(a, b);
  if (w < 1e-9) return [a[0], a[1]];
  const A = vec(a), B = vec(b), s = Math.sin(w), k1 = Math.sin((1 - t) * w) / s, k2 = Math.sin(t * w) / s;
  return ll([A[0] * k1 + B[0] * k2, A[1] * k1 + B[1] * k2, A[2] * k1 + B[2] * k2]);
}
function arc(a, b) {
  const A = vec(a), B = vec(b);
  return Math.acos(Math.max(-1, Math.min(1, A[0] * B[0] + A[1] * B[1] + A[2] * B[2])));
}
const EARTH_KM = 6371;

/* ---------------- Format ---------------- */
const nf = new Intl.NumberFormat('id-ID');
const fmtNum = n => nf.format(Math.round(n));
const fmtDur = h => { const m = Math.max(0, Math.round(h * 60)); return `${Math.floor(m / 60)} j ${m % 60} m`; };
const fmtAge = ms => { const m = Math.max(1, Math.round((Date.now() - ms) / 60000)); return m < 60 ? `${m} menit lalu` : `${Math.floor(m / 60)} jam ${m % 60} menit lalu`; };
const fmtTime = ms => new Date(ms).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' }) + ' UTC';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const compass = d => ['U', 'TL', 'T', 'TG', 'S', 'BD', 'B', 'BL'][Math.round(d / 45) % 8];

/* ---------------- Cuaca ---------------- */
const cities = CITIES.map(c => {
  const o = { ...c, kind: 'city', wx: null, idx: null };
  o.marker = { kind: 'city', ref: o, lat: c.lat, lng: c.lng, alt: 0.03, el: null };
  return o;
});

/* ---------------- State ---------------- */
const state = { mode: 'overview', selected: null, rotate: !reduceMotion && settings.rotate, wxCountries: null, live: null, wxAt: null, filter: null, countries: null, countriesAt: 0 };

const MODES = {
  overview: { eyebrow: 'Monitor transportasi global', title: 'Lalu lintas dunia, dalam satu globe.', lede: 'Pesawat live, kapal live, dan cuaca saat ini. Pilih menu untuk fokus ke satu jenis.', pov: { lat: 18, lng: 70, altitude: 1.85 }, cloud: 0.7 },
  flights: { eyebrow: 'Pesawat', title: 'Pesawat live di seluruh dunia.', lede: 'Ikon adalah posisi asli dari OpenSky, garis adalah rute dari jadwal. Klik pesawat untuk detail, atau cari negara dan nomor penerbangan.', pov: { lat: 32, lng: 40, altitude: 1.9 }, cloud: 0.2 },
  ships: { eyebrow: 'Kapal', title: 'Kapal live di seluruh dunia.', lede: 'Posisi asli dari AIS. Cari perusahaan atau negara bendera, atau klik kapal untuk melihat jejaknya.', pov: { lat: 12, lng: 95, altitude: 1.8 }, cloud: 0.18 },
  weather: { eyebrow: 'Cuaca', title: 'Cuaca dan indeks risiko kota.', lede: 'Indeks 0–100 dari kode cuaca, angin, dan curah hujan Open-Meteo. Makin tinggi, makin berat.', pov: { lat: 20, lng: 20, altitude: 1.95 }, cloud: 0.9 },
};

/* ---------------- Globe ---------------- */
const stage = $('.stage');
const globeWrap = $('.globe-wrap');
const globe = new Globe($('#globe'), { animateIn: !reduceMotion })
  .backgroundColor('rgba(0,0,0,0)')
  .showAtmosphere(true)
  .atmosphereColor('#7dd3fc')
  .atmosphereAltitude(0.2)
  .showGraticules(true)
  // penanda
  .htmlLat('lat').htmlLng('lng').htmlAltitude('alt')
  .htmlElement(d => d.el || (d.el = makeMarker(d)))
  .htmlTransitionDuration(reduceMotion ? 0 : 900)
  // titik live OpenSky
  .pointLat('lat').pointLng('lng')
  .pointAltitude(0.007)
  .pointRadius(0.38).pointColor(() => rgba(THEME.primary, 0.72)).pointResolution(4).pointsMerge(true)
  .pointsTransitionDuration(0)
  // rute pesawat live per negara (asal → tujuan)
  .arcStartLat(d => d.a[0]).arcStartLng(d => d.a[1]).arcEndLat(d => d.b[0]).arcEndLng(d => d.b[1])
  .arcColor(d => d.sel ? [rgba(THEME.sky, 1), rgba(THEME.primary, 1)] : d.col)
  .arcStroke(d => d.sel ? 0.7 : null)
  .arcAltitudeAutoScale(0.32)
  .arcsTransitionDuration(0)
  .arcDashLength(d => d.sel ? 0.35 : 1).arcDashGap(d => d.sel ? 0.08 : 0)
  .arcDashAnimateTime(d => d.sel && !reduceMotion ? 2600 : 0)
  .onGlobeClick(({ lat, lng }) => pickNearest(lat, lng));

const mat = globe.globeMaterial();
mat.color.set('#a7d5f0');
mat.emissive.set('#7cc3ea');
mat.emissiveIntensity = 0.35;
mat.shininess = 6;

globe.renderer().setPixelRatio(Math.min(window.devicePixelRatio, 2));
const controls = globe.controls();
controls.autoRotateSpeed = 0.35;
controls.enableDamping = true;

/* daratan, 2 gaya:
   - "solid" (bawaan): tekstur kanvas equirectangular dari garis batas Natural Earth 50m. Satu tekstur,
     ringan di semua perangkat, dan pantainya pas dengan garis batas saat di-zoom.
   - "hex": titik heksagon klasik (Natural Earth 110m), lebih berat dan kasar saat di-zoom. */
const maxTex = globe.renderer().capabilities.maxTextureSize || 2048;
const landCanvas = document.createElement('canvas');
landCanvas.width = Math.min(maxTex, matchMedia('(max-width: 860px)').matches ? 2048 : 4096);
landCanvas.height = landCanvas.width / 2;
const landTex = new THREE.CanvasTexture(landCanvas);
landTex.colorSpace = THREE.SRGBColorSpace;
landTex.anisotropy = Math.min(8, globe.renderer().capabilities.getMaxAnisotropy?.() || 1);
let landRings = null, hexFeatures = null;
function drawLand() {
  const ctx = landCanvas.getContext('2d'), w = landCanvas.width, h = landCanvas.height;
  ctx.fillStyle = THEME.ocean; ctx.fillRect(0, 0, w, h);
  if (landRings) {
    ctx.beginPath();
    for (const r of landRings) {
      for (let i = 0; i < r.length; i += 2) {
        const x = (r[i] + 180) / 360 * w, y = (90 - r[i + 1]) / 180 * h;
        if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
      }
      ctx.closePath();
    }
    ctx.fillStyle = THEME.landFill; ctx.fill('evenodd'); // evenodd: danau tetap berwarna laut
  }
  landTex.needsUpdate = true;
}
function loadHex() {
  if (hexFeatures) return globe.hexPolygonsData(hexFeatures);
  fetch('https://cdn.jsdelivr.net/npm/globe.gl@2.46.2/example/datasets/ne_110m_admin_0_countries.geojson')
    .then(r => r.json())
    .then(geo => {
      hexFeatures = geo.features;
      if (settings.land === 'hex') globe.hexPolygonsData(hexFeatures)
        .hexPolygonResolution(3).hexPolygonMargin(0.15).hexPolygonAltitude(0.003)
        .hexPolygonColor(() => THEME.land);
    })
    .catch(() => {});
}
function applyLand() {
  const dark = THEME.dark;
  if (settings.land === 'hex') {
    mat.map = null; mat.emissiveMap = null;
    mat.color.set(dark ? '#163f63' : '#a7d5f0');
    mat.emissive.set(dark ? '#0b2a47' : '#7cc3ea');
    mat.emissiveIntensity = dark ? 0.55 : 0.35;
    loadHex();
    globe.hexPolygonColor(() => THEME.land);
  } else {
    globe.hexPolygonsData([]);
    drawLand();
    mat.map = landTex; mat.emissiveMap = landTex; // warna tekstur ikut "menyala" supaya rata seperti peta
    mat.color.set('#ffffff'); mat.emissive.set('#ffffff');
    mat.emissiveIntensity = dark ? 0.55 : 0.45;
  }
  mat.needsUpdate = true;
}

/* lapisan awan: tekstur noise prosedural */
function cloudTexture(w = 1024, h = 512) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d'), img = ctx.createImageData(w, h);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const octaves = [6, 12, 24, 48].map((f, i) => {
    const gw = f * 2, gh = f; const g = new Float32Array(gw * (gh + 1));
    for (let k = 0; k < g.length; k++) g[k] = rnd();
    return { gw, gh, g, amp: [0.5, 0.27, 0.15, 0.08][i] };
  });
  const sm = t => t * t * (3 - 2 * t);
  for (let y = 0; y < h; y++) {
    const lat = Math.abs(y / h - 0.5) * 2;
    for (let x = 0; x < w; x++) {
      let v = 0;
      for (const o of octaves) {
        const fx = x / w * o.gw, fy = y / h * o.gh;
        const x0 = Math.floor(fx), y0 = Math.floor(fy), tx = sm(fx - x0), ty = sm(fy - y0);
        const x1 = (x0 + 1) % o.gw, row0 = y0 * o.gw, row1 = Math.min(o.gh, y0 + 1) * o.gw;
        const a = o.g[row0 + x0] + (o.g[row0 + x1] - o.g[row0 + x0]) * tx;
        const b = o.g[row1 + x0] + (o.g[row1 + x1] - o.g[row1 + x0]) * tx;
        v += (a + (b - a) * ty) * o.amp;
      }
      v += (lat > 0.85 ? -0.15 : 0);
      const al = Math.max(0, Math.min(1, (v - 0.46) / 0.2));
      const i = (y * w + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
      img.data[i + 3] = al * al * 235;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
const cloudMat = new THREE.MeshLambertMaterial({ map: cloudTexture(), transparent: true, opacity: MODES.overview.cloud, depthWrite: false });
const clouds = new THREE.Mesh(new THREE.SphereGeometry(globe.getGlobeRadius() * 1.018, 72, 72), cloudMat);
globe.scene().add(clouds);

/* ikon pesawat live: satu InstancedMesh untuk ribuan pesawat (ringan, bisa diwarnai per maskapai) */
const planeShape = new THREE.Shape();
[[0, 1], [0.13, 0.78], [0.13, 0.28], [0.95, -0.12], [0.95, -0.28], [0.13, -0.08], [0.1, -0.62], [0.38, -0.82], [0.38, -0.95],
  [0, -0.85], [-0.38, -0.95], [-0.38, -0.82], [-0.1, -0.62], [-0.13, -0.08], [-0.95, -0.28], [-0.95, -0.12], [-0.13, 0.28], [-0.13, 0.78]]
  .forEach(([x, y], i) => (i ? planeShape.lineTo(x, y) : planeShape.moveTo(x, y)));
const MAX_PLANES = 8000;
const planeMesh = new THREE.InstancedMesh(new THREE.ShapeGeometry(planeShape), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, transparent: true }), MAX_PLANES);
planeMesh.count = 0;
planeMesh.frustumCulled = false;
planeMesh.raycast = () => {}; // klik diteruskan ke globe (pickNearest)
planeMesh.visible = false;
globe.scene().add(planeMesh);
/* ikon kapal live (AIS): haluan menunjuk arah kapal */
// ikon dilukis di kanvas: putih = warna jenis kapal (dikalikan warna instance), gelap = garis tepi & anjungan
function boatTexture() {
  const cv = document.createElement('canvas'); cv.width = 64; cv.height = 128;
  const c = cv.getContext('2d');
  c.beginPath(); // lambung: haluan lancip, buritan membulat
  c.moveTo(32, 3); c.bezierCurveTo(50, 22, 56, 40, 56, 60); c.lineTo(54, 112);
  c.quadraticCurveTo(52, 125, 32, 125); c.quadraticCurveTo(12, 125, 10, 112);
  c.lineTo(8, 60); c.bezierCurveTo(8, 40, 14, 22, 32, 3); c.closePath();
  c.fillStyle = '#fff'; c.fill(); c.lineWidth = 6; c.strokeStyle = '#333'; c.stroke();
  c.fillStyle = '#b5b5b5'; c.fillRect(19, 46, 26, 36); // palka
  c.fillStyle = '#444'; c.fillRect(17, 92, 30, 17);    // anjungan
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
const MAX_BOATS = 30000;
const boatMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.35, 2.7), new THREE.MeshBasicMaterial({ map: boatTexture(), side: THREE.DoubleSide, transparent: true, alphaTest: 0.1 }), MAX_BOATS);
boatMesh.count = 0;
boatMesh.frustumCulled = false;
boatMesh.raycast = () => {};
boatMesh.visible = false;
globe.scene().add(boatMesh);
const boatSize = alt => Math.min(1.1, Math.max(0.012, alt * 0.6));
let boatAlt = 0, trailAll = null, trailSel = null, routeAll = null, routeSel = null; // diisi setelah makeBorderLayer tersedia
const _m = new THREE.Matrix4(), _c = new THREE.Color();
const _n = new THREE.Vector3(), _north = new THREE.Vector3(), _east = new THREE.Vector3(), _dir = new THREE.Vector3(), _x = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
// ukuran ikon mengikuti jarak kamera supaya di layar tetap ±8–10 px
const planeSize = alt => Math.min(4.2, Math.max(0.35, alt * 1.9));
let planeList = [], planeAlt = 0;
// ribuan pesawat: ikon diperkecil supaya tidak menyatu jadi gumpalan
const planeScale = n => n > 1500 ? 0.32 : n > 400 ? 0.6 : 1;
function drawPlanes(list, size = planeSize(globe.pointOfView().altitude) * planeScale(list.length)) {
  planeList = list; planeAlt = globe.pointOfView().altitude;
  const n = Math.min(list.length, MAX_PLANES);
  for (let i = 0; i < n; i++) {
    const x = list[i], p = globe.getCoords(x.lat, x.lng, 0.02);
    _n.set(p.x, p.y, p.z).normalize();
    _north.copy(_up).addScaledVector(_n, -_up.dot(_n)).normalize();
    _east.crossVectors(_north, _n);
    const h = rad(x.hdg || 0);
    _dir.copy(_north).multiplyScalar(Math.cos(h)).addScaledVector(_east, Math.sin(h));
    _x.crossVectors(_dir, _n);
    _m.makeBasis(_x.multiplyScalar(size), _dir.multiplyScalar(size), _n);
    _m.setPosition(p.x, p.y, p.z);
    planeMesh.setMatrixAt(i, _m);
    planeMesh.setColorAt(i, _c.set(x.color || THEME.primary));
  }
  planeMesh.count = n;
  planeMesh.instanceMatrix.needsUpdate = true;
  if (planeMesh.instanceColor) planeMesh.instanceColor.needsUpdate = true;
  planeMesh.visible = n > 0;
}
// Halaman Kapal menampilkan 70% kapal. Yang terpencil selalu tampil; yang dikurangi hanya gerombolan
// terpadat (per kotak ±11 km), dengan kapal yang sedang berlayar didahulukan.
const BOAT_SHOW = 0.7, BOAT_CELL = 0.1;
function thinShips(list) {
  const cells = new Map();
  for (const x of list) {
    const k = Math.floor(x.lat / BOAT_CELL) + ':' + Math.floor(x.lng / BOAT_CELL);
    if (!cells.has(k)) cells.set(k, []);
    cells.get(k).push(x);
  }
  const groups = [...cells.values()], target = Math.ceil(list.length * BOAT_SHOW);
  const total = cap => groups.reduce((a, g) => a + Math.min(cap, g.length), 0);
  let lo = 1, hi = list.length; // batas isi per kotak terkecil yang masih memenuhi 90%
  while (lo < hi) { const mid = (lo + hi) >> 1; if (total(mid) >= target) hi = mid; else lo = mid + 1; }
  let extra = total(lo) - target;
  return groups.flatMap(g => {
    let n = Math.min(lo, g.length);
    if (extra > 0 && g.length >= lo && n > 1) { n--; extra--; }
    return n === g.length ? g : [...g].sort((a, b) => (b.knots || 0) - (a.knots || 0) || a.mmsi - b.mmsi).slice(0, n);
  });
}
let boatList = [], boatScale = 1;
function drawBoats(list = state.ais?.shown || [], scale = 1) {
  boatList = list; boatScale = scale;
  const n = Math.min(list.length, MAX_BOATS);
  boatAlt = globe.pointOfView().altitude;
  const size = boatSize(boatAlt) * scale;
  for (let i = 0; i < n; i++) {
    const x = list[i], p = globe.getCoords(x.lat, x.lng, 0.006);
    _n.set(p.x, p.y, p.z).normalize();
    _north.copy(_up).addScaledVector(_n, -_up.dot(_n)).normalize();
    _east.crossVectors(_north, _n);
    const h = rad(x.hdg);
    _dir.copy(_north).multiplyScalar(Math.cos(h)).addScaledVector(_east, Math.sin(h));
    _x.crossVectors(_dir, _n);
    _m.makeBasis(_x.multiplyScalar(size), _dir.multiplyScalar(size), _n);
    _m.setPosition(p.x, p.y, p.z);
    boatMesh.setMatrixAt(i, _m);
    boatMesh.setColorAt(i, _c.set(shipKind(x.type).color));
  }
  boatMesh.count = n;
  boatMesh.instanceMatrix.needsUpdate = true;
  if (boatMesh.instanceColor) boatMesh.instanceColor.needsUpdate = true;
  boatMesh.visible = n > 0;
}
// garis jejak yang sudah dilewati: potongan [lat, lng, ...] → segmen 3D
function trailSegments(t, alt, pos, col) {
  for (let i = 0; i + 3 < t.length; i += 2) {
    if (Math.abs(t[i + 1] - t[i + 3]) > 180) continue;
    const a = globe.getCoords(t[i], t[i + 1], alt), b = globe.getCoords(t[i + 2], t[i + 3], alt);
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z);
    col?.push(_c.r, _c.g, _c.b, _c.r, _c.g, _c.b);
  }
}
function setTrail(layer, pos, col) {
  layer.geometry.dispose();
  layer.geometry = new layer.geometry.constructor();
  if (pos.length) { layer.geometry.setPositions(pos); if (col) layer.geometry.setColors(col); }
  layer.visible = pos.length > 0;
}
// Kapal perwakilan: riwayat 24 jam. Halaman Kapal juga: jejak rekaman semua kapal yang tampil.
// Kapal terpilih: garis tebal, yang lain dipudarkan.
function drawTrail() {
  const sel = state.selected?.kind === 'ais' ? state.selected : null, pos = [], col = [];
  const featured = new Set(picks.ships.map(x => x.mmsi));
  for (const x of picks.ships) { _c.set(shipKind(x.type).color); for (const t of x.info?.segments || []) trailSegments(t, 0.0062, pos, col); }
  if (state.mode === 'ships') for (const x of state.ais?.shown || []) {
    if (!x.trail || featured.has(x.mmsi)) continue;
    _c.set(shipKind(x.type).color); trailSegments(x.trail, 0.0062, pos, col);
  }
  trailAll.material.opacity = sel ? 0.2 : 0.85;
  setTrail(trailAll, pos, col);
  const own = [];
  for (const t of sel?.info?.segments || []) trailSegments(t, 0.0065, own);
  if (own.length) trailSel.material.color.set(THEME.dark ? '#fde047' : '#0f172a');
  setTrail(trailSel, own);
  boatMesh.material.opacity = sel ? 0.22 : 1;
}
/* batas wilayah: cincin [lng, lat, ...] → pasangan titik 3D */
function makeBorderLayer(width, order) {
  const mat = new LineMaterial({ color: 0xffffff, linewidth: width, transparent: true, opacity: 0.6, depthWrite: false });
  const seg = new LineSegments2(undefined, mat);
  seg.frustumCulled = false; seg.visible = false; seg.renderOrder = order;
  seg.raycast = () => {}; // klik tetap diteruskan ke globe
  globe.scene().add(seg);
  return seg;
}
function setBorderRings(layer, rings, alt) {
  const pos = [];
  for (const r of rings) {
    for (let i = 0; i + 3 < r.length; i += 2) {
      const lng1 = r[i], lat1 = r[i + 1], lng2 = r[i + 2], lat2 = r[i + 3];
      if (Math.abs(lng1 - lng2) > 180 || (Math.abs(lng1) > 179.98 && Math.abs(lng2) > 179.98)) continue; // potongan garis tanggal
      const a = globe.getCoords(lat1, lng1, alt), b = globe.getCoords(lat2, lng2, alt);
      pos.push(a.x, a.y, a.z, b.x, b.y, b.z);
    }
  }
  layer.geometry.dispose();
  layer.geometry = new layer.geometry.constructor();
  if (pos.length) layer.geometry.setPositions(pos);
  layer.userData.count = pos.length;
}
const countryBorders = makeBorderLayer(1.4, 2);
const adm1Borders = makeBorderLayer(2, 3);
routeAll = makeBorderLayer(1, 2);
routeAll.material.vertexColors = true;
routeSel = makeBorderLayer(3, 6);
routeSel.material.opacity = 1;
trailAll = makeBorderLayer(2, 4);
trailAll.material.vertexColors = true;
trailSel = makeBorderLayer(3.5, 5);
trailSel.material.opacity = 1;
fetch('/api/borders').then(r => r.ok ? r.json() : Promise.reject())
  .then(d => {
    landRings = d.rings; setCountryLabels(d.labels || []);
    if (settings.land !== 'hex') drawLand();
    setBorderRings(countryBorders, d.rings, 0.0045); countryBorders.visible = !!settings.borders;
  })
  .catch(() => { // tanpa server (file://): kembali ke titik heksagon
    if (settings.land !== 'hex') { settings.land = 'hex'; applyLand(); }
  })
  .finally(() => { $('#globeLoading').hidden = true; });

/* ---------------- Nama negara & daerah ---------------- */
// Digambar di satu kanvas 2D di antara globe dan penanda HTML; hanya digambar ulang saat kamera/data berubah.
const labelCanvas = document.createElement('canvas'), labelCtx = labelCanvas.getContext('2d');
labelCanvas.className = 'map-labels'; labelCanvas.setAttribute('aria-hidden', 'true');
globe.renderer().domElement.after(labelCanvas);
const LABEL_ALT = 1.5; // nama negara mulai muncul di bawah ketinggian kamera ini
let countryLabels = [], regionLabels = [], labelKey = '', labelRev = 0;
const redrawLabels = () => { labelRev++; };
function setCountryLabels(list) {
  countryLabels = list.map(([cc, name, pts]) => ({
    cc, name: cc ? regionName(cc) : name,
    pts: Array.from({ length: pts.length / 3 }, (_, i) => ({ lng: pts[3 * i], lat: pts[3 * i + 1], size: pts[3 * i + 2] })),
  })).sort((a, b) => b.pts[0].size - a.pts[0].size);
  redrawLabels();
}
function inRing(r, lng, lat) {
  let hit = false;
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
    if ((r[i + 1] > lat) !== (r[j + 1] > lat) && lng < (r[j] - r[i]) * (lat - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) hit = !hit;
  }
  return hit;
}
function ringMiddle(r) {
  let a = 0, x = 0, y = 0;
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
    const k = r[j] * r[i + 1] - r[i] * r[j + 1];
    a += k; x += (r[j] + r[i]) * k; y += (r[j + 1] + r[i + 1]) * k;
  }
  return { lng: x / (3 * a), lat: y / (3 * a), size: Math.sqrt(Math.abs(a / 2)) };
}
// nama daerah diletakkan di tengah wilayah yang memuat ibukotanya; kalau batasnya tidak cocok, di dekat ibukota
function setRegionLabels(f) {
  const regions = f?.data?.regions || [], rings = f?.adm1Info?.rings || [];
  const owner = regions.map(r => {
    const hit = rings.find(g => inRing(g, r.lng, r.lat)); if (hit) return hit;
    let best = null, bd = 0.3; // ibukota pesisir bisa jatuh tepat di luar garis yang disederhanakan
    for (const g of rings) for (let i = 0; i < g.length; i += 2) { const d = Math.hypot(g[i] - r.lng, g[i + 1] - r.lat); if (d < bd) { bd = d; best = g; } }
    return best;
  });
  regionLabels = regions.map((r, i) => {
    const own = owner[i] && owner.filter(g => g === owner[i]).length === 1 ? ringMiddle(owner[i]) : null;
    const at = own && inRing(owner[i], own.lng, own.lat) ? own : { lng: r.lng, lat: r.lat, size: own?.size || 0.2 };
    return { ref: r, name: r.region, ...at };
  }).sort((a, b) => b.size - a.size);
  redrawLabels();
}
function drawLabels() {
  const pov = globe.pointOfView(), w = globe.width(), h = globe.height(), f = state.filter?.type === 'wxcountry' ? state.filter : null;
  const key = [pov.lat.toFixed(3), pov.lng.toFixed(3), pov.altitude.toFixed(4), w, h, labelRev].join();
  if (key === labelKey) return;
  labelKey = key;
  const dpr = Math.min(window.devicePixelRatio, 2), ctx = labelCtx;
  if (labelCanvas.width !== Math.round(w * dpr) || labelCanvas.height !== Math.round(h * dpr)) {
    labelCanvas.width = Math.round(w * dpr); labelCanvas.height = Math.round(h * dpr);
    labelCanvas.style.width = w + 'px'; labelCanvas.style.height = h + 'px';
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  if (!settings.labels) return;
  const horizon = Math.acos(1 / (1 + pov.altitude)) * 0.9, boxes = [];
  const project = (lat, lng, alt = 0.005) => {
    if (arc([pov.lat, pov.lng], [lat, lng]) > horizon) return null;
    const p = globe.getScreenCoords(lat, lng, alt);
    return p && p.x > 0 && p.x < w && p.y > 0 && p.y < h ? p : null;
  };
  const place = (text, x, y, tw, th) => {
    const b = [x - tw / 2 - 3, y - th / 2 - 1, x + tw / 2 + 3, y + th / 2 + 1];
    if (boxes.some(o => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1])) return false;
    boxes.push(b);
    ctx.strokeText(text, x, y); ctx.fillText(text, x, y);
    return true;
  };
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.lineWidth = 3;
  ctx.strokeStyle = THEME.dark ? 'rgba(8,24,42,.85)' : 'rgba(255,255,255,.9)';

  if (f) {
    // penanda cuaca tidak boleh tertutup
    const regions = f.data?.regions || [];
    for (const r of [...regions, ...uniqueAirports(regions)]) { const p = project(r.lat, r.lng, r.marker.alt); if (p) boxes.push([p.x - 8, p.y - 8, p.x + 8, p.y + 8]); }
    const px = 11.5 * rem;
    ctx.font = `600 ${px}px "Fira Sans", system-ui, sans-serif`;
    ctx.fillStyle = THEME.dark ? '#e0f2fe' : '#0c4a6e';
    const sel = state.selected?.kind === 'region' ? state.selected : null;
    for (const l of sel ? [...regionLabels].sort((a, b) => (b.ref === sel) - (a.ref === sel)) : regionLabels) {
      const p = project(l.lat, l.lng); if (!p) continue;
      const tw = ctx.measureText(l.name).width;
      for (const dy of [0, -15, 15, -28, 28]) if (place(l.name, p.x, p.y + dy * rem, tw, px)) break;
    }
  }
  if (pov.altitude < LABEL_ALT) {
    const px = 11 * rem, unit = h / (2 * Math.tan(rad(globe.camera().fov / 2))) / pov.altitude * Math.PI / 180; // piksel per derajat di tengah layar
    ctx.font = `500 ${px}px "Fira Sans", system-ui, sans-serif`;
    ctx.fillStyle = THEME.dark ? '#b6d3ea' : '#334155';
    ctx.globalAlpha = Math.min(1, (LABEL_ALT - pov.altitude) / 0.2);
    for (const c of countryLabels) {
      if (f && c.cc === f.key && regionLabels.length) continue; // sudah diwakili nama daerahnya
      const tw = ctx.measureText(c.name).width;
      for (const pt of c.pts) {
        // negara kecil menunggu sampai di-zoom cukup dekat
        if (pt.size * unit < tw * 0.55 && pov.altitude > 0.22) continue;
        const p = project(pt.lat, pt.lng);
        if (p && place(c.name, p.x, p.y, tw, px)) break;
      }
    }
    ctx.globalAlpha = 1;
  }
}
document.fonts?.ready.then(redrawLabels);

let cloudTarget = cloudMat.opacity;
(function spin() {
  if (!reduceMotion) clouds.rotation.y += 0.00022;
  cloudMat.opacity += (cloudTarget * THEME.cloud - cloudMat.opacity) * 0.06;
  if (planeMesh.visible && planeList.length) {
    const a = globe.pointOfView().altitude;
    if (Math.abs(a - planeAlt) / planeAlt > 0.06) drawPlanes(planeList);
  }
  if (boatMesh.visible && Math.abs(globe.pointOfView().altitude - boatAlt) / boatAlt > 0.06) drawBoats(boatList, boatScale);
  drawLabels();
  requestAnimationFrame(spin);
})();

new ResizeObserver(([e]) => globe.width(e.contentRect.width).height(e.contentRect.height)).observe(globeWrap);
// layar sempit & tinggi (HP): mundurkan kamera supaya globe tidak terpotong
function fitPov(pov) {
  const w = globeWrap.clientWidth, h = globeWrap.clientHeight;
  return w && h < w * 1.05 ? pov : { ...pov, altitude: pov.altitude * Math.min(1.9, (h / w) * 0.95) };
}

/* ---------------- Penanda HTML ---------------- */
function makeMarker(d) {
  const b = document.createElement('button');
  b.type = 'button';
  const r = d.ref;
  if (d.kind === 'live') {
    b.className = 'mk mk-plane';
    b.innerHTML = `<span class="mk-ico">${ICON.plane}</span><span class="mk-tag">${esc(r.cs)}</span>`;
    b.querySelector('svg').style.transform = `rotate(${r.hdg}deg)`;
    b.setAttribute('aria-label', `Pesawat ${r.cs}`);
    b.addEventListener('click', e => { e.stopPropagation(); selectLive(r); });
    return b;
  } else if (d.kind === 'region') {
    b.className = 'mk mk-wx is-compact' + (r.national ? ' is-national' : '');
    b.innerHTML = `<span class="wx-bubble">${ICON.cloud}</span><span class="mk-tag">${esc(r.name)}</span>`;
    b.style.setProperty('animation-delay', `${(r.lat * 37 % 4).toFixed(2)}s`);
    b.setAttribute('aria-label', `Cuaca ${r.name}, ${r.region}`);
  } else if (d.kind === 'airport') {
    b.className = 'mk mk-ap';
    b.innerHTML = `<span class="mk-ico">${ICON.plane}</span><span class="mk-tag">${esc(r.iata || r.icao)}</span>`;
    b.setAttribute('aria-label', `Cuaca dekat bandara ${r.name}`);
    b.addEventListener('click', e => { e.stopPropagation(); select(r.regions[0], { fromGlobe: true }); });
    return b;
  } else if (d.kind === 'ais') {
    b.className = 'mk mk-ship';
    b.innerHTML = `<span class="mk-ico">${ICON.ship}</span><span class="mk-tag">${esc(r.name)}</span>`;
    b.setAttribute('aria-label', `Kapal ${r.name}`);
    b.addEventListener('click', e => { e.stopPropagation(); selectShip(r); });
    return b;
  } else {
    b.className = 'mk mk-wx';
    b.innerHTML = `<span class="wx-bubble">${ICON.cloud}</span><span class="mk-tag">${r.name}</span>`;
    b.style.setProperty('animation-delay', `${(r.lat * 37 % 4).toFixed(2)}s`);
  }
  b.addEventListener('click', e => { e.stopPropagation(); select(r, { fromGlobe: true }); });
  return b;
}
function paintWeatherMarker(c) {
  if (!c.marker.el) c.marker.el = makeMarker(c.marker);
  const el = c.marker.el;
  if (!c.wx) return;
  const d = describeWeather(c.wx.weather_code), lv = indexLevel(c.idx);
  el.className = `mk mk-wx lvl-${lv.key}`;
  el.querySelector('.wx-bubble').innerHTML = ICON[d.icon];
  el.querySelector('.wx-bubble').style.animationDelay = `${(c.lat * 37 % 4).toFixed(2)}s`;
  el.querySelector('.mk-tag').textContent = `${c.name} · ${c.idx}`;
  el.setAttribute('aria-label', `Cuaca ${c.name}: ${d.label}, ${fmtTemp(c.wx.temperature_2m)}, indeks ${c.idx} ${lv.label}`);
}

/* ---------------- Layer per mode ---------------- */
function visible() {
  const m = state.mode;
  return {
    cities: m === 'overview' ? cities.filter(c => c.home) : m === 'weather' && !state.filter ? cities : [],
  };
}

function renderLayers() {
  redrawLabels();
  const f = state.filter;
  boatMesh.visible = false;
  if (trailSel) trailSel.visible = trailAll.visible = routeAll.visible = routeSel.visible = false;
  planeMesh.material.opacity = 1;
  adm1Borders.visible = f?.type === 'wxcountry' && f.adm1Key === f.key && adm1Borders.userData.count > 0;
  if (f?.type === 'country') return renderCountryLayers();
  if (state.filter?.type === 'wxcountry') return renderWxCountryLayers();
  if (isShipFilter(state.filter)) return renderShipFilterLayers();
  globe.arcsData([]);
  planeMesh.visible = false; planeList = [];
  const v = visible();
  const sel = state.selected, featured = state.mode === 'overview' ? [...picks.planes, ...picks.ships] : [];
  if ((sel?.kind === 'ais' || sel?.kind === 'live') && !featured.includes(sel)) featured.push(sel);
  globe.htmlElementsData([...v.cities.map(c => c.marker), ...featured.map(x => x.marker)]);
  // Ikhtisar hanya memakai penanda kapal perwakilan; seluruh kapal cuma di halaman Kapal
  if (state.mode === 'ships' && !f) drawBoats();
  if ((state.mode === 'ships' || state.mode === 'overview') && !f) drawTrail();
  globe.pointsData([]);
  // Ikhtisar hanya pesawat sorotan; seluruh pesawat (90%) cuma di halaman Pesawat
  if (state.mode === 'flights' && state.live) { drawPlanes(state.live.planes); planeMesh.material.opacity = sel?.kind === 'live' ? 0.3 : 1; }
  drawRoutes();
  cloudTarget = MODES[state.mode].cloud;
  refreshMarkerClasses();
}
// garis rute great-circle asal → tujuan (dari jadwal), satu geometri untuk ribuan rute
const airlineHex = new Map();
// 12 maskapai terbanyak dapat warna yang jelas berbeda; sisanya warna tetap dari kodenya
const TOP_COLORS = ['#facc15', '#3b82f6', '#ef4444', '#22c55e', '#f97316', '#a855f7', '#06b6d4', '#ec4899', '#84cc16', '#f43f5e', '#14b8a6', '#e879f9'];
let topAirlineColor = new Map();
function airlineHue(code) {
  if (!code) return '#94a3b8'; // bukan maskapai / tidak diketahui
  if (topAirlineColor.has(code)) return topAirlineColor.get(code);
  if (!airlineHex.has(code)) {
    let h = 0;
    for (const ch of code) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    const hue = (h * 0.618033988749895) % 1;
    airlineHex.set(code, '#' + new THREE.Color().setHSL(hue, 0.85, 0.52).getHexString());
  }
  return airlineHex.get(code);
}
function routeLine(A, B, pos, via, col) {
  const pts = via ? [[A[3], A[4]], via, [B[3], B[4]]] : [[A[3], A[4]], [B[3], B[4]]];
  for (let k = 0; k + 1 < pts.length; k++) {
    const a = pts[k], b = pts[k + 1], n = Math.max(2, Math.ceil(deg(arc(a, b)) / 1.5));
    let p = globe.getCoords(a[0], a[1], 0.015);
    for (let i = 1; i <= n; i++) {
      const c = slerp(a, b, i / n), q = globe.getCoords(c[0], c[1], 0.015);
      pos.push(p.x, p.y, p.z, q.x, q.y, q.z); p = q;
      col?.push(_c.r, _c.g, _c.b, _c.r, _c.g, _c.b);
    }
  }
}
function drawRoutes() {
  if (state.filter || !state.live) return;
  const ap = state.live.airports, sel = state.selected?.kind === 'live' ? state.selected : null;
  const list = state.mode === 'flights' ? state.live.planes : state.mode === 'overview' ? picks.planes : [];
  const pos = [], col = [], seen = new Set();
  for (const x of list) {
    if (!x.from || x === sel) continue;
    const k = x.code + '|' + x.from + '>' + x.to;
    if (seen.has(k)) continue;
    seen.add(k); _c.set(x.color); routeLine(ap[x.from], ap[x.to], pos, null, col);
  }
  routeAll.material.color.set('#ffffff'); // warna dari tiap rute (vertex color)
  routeAll.material.opacity = sel ? 0.05 : state.mode === 'overview' ? 0.9 : 0.2;
  routeAll.material.linewidth = state.mode === 'overview' ? 2.2 : 1;
  setTrail(routeAll, pos, col);
  const own = [];
  if (sel?.from && ap[sel.from] && ap[sel.to]) routeLine(ap[sel.from], ap[sel.to], own, [sel.lat, sel.lng]);
  if (sel) routeSel.material.color.set(sel.color);
  setTrail(routeSel, own);
}
function refreshMarkerClasses() {
  redrawLabels();
  for (const o of [...cities, ...picks.planes, ...picks.ships, ...(['ais', 'live'].includes(state.selected?.kind) ? [state.selected] : [])]) {
    const el = o.marker.el; if (!el) continue;
    el.classList.toggle('is-selected', state.selected === o);
    el.classList.toggle('is-dim', !!state.selected && state.selected !== o && state.selected.kind === o.kind);
  }
  const regions = state.filter?.type === 'wxcountry' ? state.filter.data?.regions || [] : [];
  const sel = state.selected?.kind === 'region' ? state.selected : null;
  for (const r of regions) {
    r.marker.el?.classList.toggle('is-selected', sel === r);
    r.marker.el?.classList.toggle('is-dim', !!sel && sel !== r);
    const ap = r.airport;
    if (ap?.marker?.el) {
      ap.marker.el.classList.toggle('is-selected', !!sel && sel.airport === ap);
      ap.marker.el.classList.toggle('is-dim', !!sel && sel.airport !== ap);
    }
  }
}

/* ---------------- Jam ---------------- */
function tick() {
  $('#clock').textContent = fmtTime(Date.now());
}

/* ---------------- Mode & seleksi ---------------- */
const HASH = { overview: '', flights: 'pesawat', ships: 'kapal', weather: 'cuaca' };
function setMode(mode, { keepHash = false } = {}) {
  state.mode = mode; state.selected = null; state.filter = null;
  document.querySelectorAll('.tabs button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
  const M = MODES[mode];
  updateStageHead();
  resetSearch();
  if (mode === 'flights') loadCountries();
  if (mode === 'weather') loadWxCountries();
  if (!keepHash) history.replaceState(null, '', HASH[mode] ? '#' + HASH[mode] : location.pathname);
  renderLayers();
  globe.pointOfView(fitPov(M.pov), reduceMotion ? 0 : 1400);
  controls.autoRotate = state.rotate && !state.filter;
  renderPanel();
}

function select(obj, { fromGlobe = false } = {}) {
  const want = 'weather'; // hanya kota & daerah
  if (state.mode !== want) setMode(want);
  openPanel();
  state.selected = obj;
  controls.autoRotate = false;
  const m = obj.marker;
  globe.pointOfView({ lat: m.lat, lng: m.lng, altitude: obj.kind === 'region' ? 0.55 : obj.kind === 'city' ? 1.3 : 1.5 }, reduceMotion ? 0 : 1100);
  refreshMarkerClasses();
  renderPanel();
  if (!fromGlobe && matchMedia('(max-width: 860px)').matches) stage.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
}
function clearSelection() {
  const wasLive = ['live', 'ais', 'plane'].includes(state.selected?.kind);
  if (state.selected?.kind === 'live') clearFlightQuery();
  state.selected = null;
  if (wasLive) renderLayers();
  refreshMarkerClasses();
  controls.autoRotate = state.rotate && !state.filter;
  renderPanel();
}

/* ---------------- Panel ---------------- */
function itemCity(c) {
  const d = c.wx ? describeWeather(c.wx.weather_code) : null, lv = c.idx != null ? indexLevel(c.idx) : null;
  return `<li><button type="button" class="item" data-kind="city" data-id="${c.name}" aria-current="${state.selected === c}">
    <span class="ic">${d ? ICON[d.icon] : ICON.cloud}</span>
    <span><span class="t">${c.name}</span><br><span class="s">${d ? `${d.label} · ${fmtTemp(c.wx.temperature_2m)}` : 'memuat…'}</span></span>
    <span class="r">${lv ? `<span class="pill ${lv.key}">${c.idx} ${lv.label}</span>` : '–'}</span></button></li>`;
}

function renderPanel() {
  if (state.filter?.type === 'country') return renderCountryPanel();
  if (state.filter?.type === 'wxcountry') return renderWxCountryPanel();
  if (isShipFilter(state.filter)) return renderShipFilterPanel();
  const m = state.mode;
  const titles = { overview: ['Sorotan', 'Kondisi saat ini. Klik untuk fokus.'], flights: ['Pesawat live', 'Posisi asli dari OpenSky, diperbarui tiap 5–10 menit.'], ships: ['Kapal live', 'Posisi asli dari AIS, diperbarui tiap 3 menit.'], weather: ['Cuaca kota', `${cities.length} kota, diurutkan dari indeks tertinggi.`] };
  $('#panelTitle').textContent = titles[m][0];
  $('#panelSub').textContent = titles[m][1];
  renderDetail();
  let html = '';
  if (m === 'overview') {
    html += overviewBlock();

    html += `<div class="list-group"><h3>Cuaca</h3><ul class="list">${cities.filter(c => c.home).map(itemCity).join('')}</ul></div>`;
  } else if (m === 'flights') {
    html += liveBlock();
  } else if (m === 'ships') {
    html += aisBlock();
  } else {
    const sorted = [...cities].sort((a, b) => (b.idx ?? -1) - (a.idx ?? -1));
    html += `<div class="list-group"><h3>Kota</h3><ul class="list">${sorted.map(itemCity).join('')}</ul></div>`;
  }
  $('#list').innerHTML = html;
}

function topAirlines(L) {
  const n = {};
  for (const x of L.planes) if (x.code) n[x.code] = (n[x.code] || 0) + 1;
  const top = Object.entries(n).sort((a, b) => b[1] - a[1]).slice(0, 10), max = top[0]?.[1] || 1;
  return top.map(([c, k]) => [c, k, L.airlines[c] || c, airlineHue(c), (k / max * 100).toFixed(0)]);
}
function liveBlock() {
  const L = state.live;
  if (!L) return `<div class="list-group"><h3>Live OpenSky</h3><p class="empty">${state.liveErr ? 'Data live tidak tersedia. ' + state.liveErr : 'Memuat posisi pesawat live…'}</p></div>`;
  const max = L.top[0]?.[1] || 1;
  return `<div class="list-group"><h3>Live OpenSky · ${fmtNum(L.count)} pesawat</h3>
    <p class="note" style="margin:0 0 8px">Data ${fmtTime(L.time * 1000)}. Globe menampilkan ${fmtNum(L.planes.length)} pesawat (90%); ${fmtNum(L.planes.filter(x => x.from).length)} rutenya diketahui dari jadwal${L.routesLoading ? ' (rute lain masih dimuat)' : ''}. Klik ikon untuk detail.</p>
    <h3 style="margin-top:12px">Maskapai terbanyak (warna di globe)</h3>
    <ul class="bars">${topAirlines(L).map(([c, n, name, color, w]) => `<li><span class="c" title="${esc(name)}" style="color:${color}">${esc(name)}</span><span class="bar" style="width:${w}%;background:${color}"></span><span class="n">${fmtNum(n)}</span></li>`).join('')}</ul>
    <p class="note" style="margin:6px 0 0">Tiap maskapai punya warna sendiri untuk ikon dan garis rutenya. Abu-abu = bukan maskapai atau tidak dikenal.</p>
    <h3 style="margin-top:12px">Negara registrasi terbanyak</h3>
    <ul class="bars">${L.top.map(([c, n]) => `<li><span class="c" title="${c}">${c}</span><span class="bar" style="width:${(n / max * 100).toFixed(0)}%"></span><span class="n">${fmtNum(n)}</span></li>`).join('')}</ul></div>`;
}

function renderDetail() {
  const o = state.selected, box = $('#detail');
  syncPlanePop();
  if (!o) { box.innerHTML = ''; return; }
  const close = `<button type="button" class="dc-close" data-close aria-label="Tutup detail">${ICON.close}</button>`;
  if (o.kind === 'live') { box.innerHTML = liveDetail(o, close); return; }
  if (o.kind === 'region') { box.innerHTML = regionDetail(o, close); return; }
  if (o.kind === 'ais') { box.innerHTML = aisDetail(o, close); return; }
  {
    if (!o.wx) { box.innerHTML = `<article class="detail-card"><div class="dc-top"><div class="dc-id">${o.name}</div>${close}</div><p class="note">Data cuaca belum tersedia.</p></article>`; return; }
    const d = describeWeather(o.wx.weather_code), lv = indexLevel(o.idx);
    box.innerHTML = `<article class="detail-card">
      <div class="dc-top"><div><div class="dc-id">${o.name}</div><div class="dc-name">${o.country}</div><div class="dc-meta">${d.label}</div></div>${close}</div>
      <div class="route-line"><div class="end">${fmtTemp(o.wx.temperature_2m)}<small>suhu udara</small></div><span class="ic" style="color:var(--primary)">${ICON[d.icon]}</span><div class="end">${o.idx}<small>indeks · ${lv.label}</small></div></div>
      <div class="progress" role="progressbar" aria-label="Indeks cuaca" aria-valuenow="${o.idx}" aria-valuemin="0" aria-valuemax="100"><span style="width:${o.idx}%"></span></div>
      <dl class="stats">
        <div><dt>Angin</dt><dd>${Math.round(o.wx.wind_speed_10m)} km/j</dd></div>
        <div><dt>Curah hujan</dt><dd>${o.wx.precipitation} mm</dd></div>
        <div><dt>Tutupan awan</dt><dd>${o.wx.cloud_cover}%</dd></div>
        <div><dt>Kelembapan</dt><dd>${o.wx.relative_humidity_2m}%</dd></div>
        <div><dt>Kode WMO</dt><dd>${o.wx.weather_code}</dd></div>
        <div><dt>Waktu lokal</dt><dd>${o.wx.time.slice(11, 16)}</dd></div>
      </dl>
      <p class="note">Sumber: Open-Meteo, diperbarui ${state.wxAt ? fmtTime(state.wxAt) : '–'}.</p>
    </article>`;
  }
}

/* ---------------- Dashboard ---------------- */
function renderKpis() {
  $('#kShips').textContent = state.ais ? fmtNum(state.ais.ships.length) : state.aisErr ? '–' : '…';
  $('#kShipsSub').textContent = state.ais ? 'AIS · Open Waters' : state.aisErr ? 'data tidak tersedia' : 'memuat AIS';
  if (state.live) {
    $('#kLive').textContent = fmtNum(state.live.count);
    $('#kLiveSub').textContent = state.live.stale || state.liveErr ? `data ${fmtAge(state.live.time * 1000)}` : `OpenSky · ${fmtTime(state.live.time * 1000)}`;
  }
  const ready = cities.filter(c => c.idx != null);
  if (ready.length) {
    const avg = ready.reduce((a, c) => a + c.idx, 0) / ready.length;
    const worst = ready.reduce((a, c) => (c.idx > a.idx ? c : a));
    $('#kWx').textContent = Math.round(avg);
    $('#kWxSub').textContent = `${indexLevel(avg).label} · terberat ${worst.name}`;
  }
}
function setBadge(id, ok, text) {
  const el = $(id);
  el.className = 'badge ' + (ok ? 'badge-live' : 'badge-err');
  el.textContent = text;
}

/* ---------------- Data terbuka ---------------- */
async function loadWeather() {
  const q = new URLSearchParams({
    latitude: cities.map(c => c.lat).join(','),
    longitude: cities.map(c => c.lng).join(','),
    current: 'temperature_2m,relative_humidity_2m,precipitation,weather_code,cloud_cover,wind_speed_10m',
    timezone: 'auto',
  });
  try {
    const res = await fetch('https://api.open-meteo.com/v1/forecast?' + q);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    (Array.isArray(data) ? data : [data]).forEach((d, i) => {
      const c = cities[i]; c.wx = d.current; c.idx = weatherIndex(d.current); paintWeatherMarker(c);
    });
    state.wxAt = Date.now();
    setBadge('#sMeteo', true, 'live');
  } catch (e) {
    setBadge('#sMeteo', false, 'gagal');
    $('#kWx').textContent = '–'; $('#kWxSub').textContent = 'Open-Meteo tidak terjangkau';
  }
  renderKpis();
  if (state.mode === 'overview' || state.mode === 'weather') renderPanel();
}

async function loadLive() {
  try {
    const res = await fetch('/api/opensky');
    if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'HTTP ' + res.status);
    const d = await res.json();
    const first = !state.live;
    const make = ([cs, hex, lat, lng, altM, kmh, hdg, code, type, reg, from, to, country]) => {
      const x = { kind: 'live', cs: cs || hex, hex, lat, lng, altM, kmh, hdg, code, type, reg, from, to, country };
      x.airline = d.airlines[code] || (code ? code : 'Bukan maskapai / tidak diketahui');
      x.desc = d.types[type] || type || '';
      x.marker = { kind: 'live', ref: x, lat, lng, alt: 0.03, el: null };
      return x;
    };
    d.planes = d.planes.map(make); d.rest = d.rest.map(make);
    d.all = [...d.planes, ...d.rest]; // rest = 10% yang tidak digambar, hanya untuk pencarian
    const count = {};
    for (const x of d.planes) if (x.code) count[x.code] = (count[x.code] || 0) + 1;
    topAirlineColor = new Map(Object.entries(count).sort((a, b) => b[1] - a[1]).slice(0, TOP_COLORS.length).map(([c], i) => [c, TOP_COLORS[i]]));
    for (const x of d.all) x.color = airlineHue(x.code);
    state.live = d; state.liveErr = null;
    if (state.selected?.kind === 'live' && !state.filter) state.selected = d.all.find(x => x.hex === state.selected.hex) || state.selected;
    pickPlanes();
    if (first && state.mode === 'flights' && document.activeElement === search.input) openSearch();
    setBadge('#sOpenSky', !d.stale, d.stale ? 'data lama' : 'live');
  } catch (e) {
    state.liveErr = location.protocol === 'file:' ? 'Buka lewat "node server.js" supaya proxy OpenSky aktif.' : String(e.message || e);
    setBadge('#sOpenSky', false, 'offline');
    if (!state.live) { $('#kLive').textContent = '–'; $('#kLiveSub').textContent = 'OpenSky tidak terjangkau'; }
  }
  renderKpis();
  if ((state.mode === 'flights' || state.mode === 'overview') && !state.filter) { renderLayers(); renderPanel(); }
}

/* ---------------- Sorotan Ikhtisar: pesawat & kapal asli dari negara berbeda ---------------- */
const PICKS = 6;
const PLANE_COUNTRIES = ['Indonesia', 'United States', 'China', 'United Kingdom', 'Japan', 'Singapore', 'Australia', 'India', 'Brazil', 'United Arab Emirates', 'Germany', 'Turkey'];
const SHIP_FLAGS = ['ID', 'SG', 'CN', 'JP', 'NL', 'NO', 'AU', 'US', 'GB', 'BR', 'PA', 'LR'];
let picks = { planes: [], ships: [] };

// satu per negara; pilihan lama dipertahankan selama masih terdengar supaya daftar tidak loncat-loncat
function choose6(list, order, group, id, old) {
  const out = [];
  for (const g of order) {
    if (out.length === PICKS) break;
    const same = list.filter(x => group(x) === g);
    const x = same.find(c => old.some(o => id(o) === id(c))) || same[0];
    if (x) out.push(x);
  }
  return out;
}
function pickPlanes() {
  // penerbangan maskapai yang sedang jelajah, utamakan yang rutenya diketahui
  const list = (state.live?.planes || []).filter(x => x.code && x.altM > 3000).sort((a, b) => !!b.from - !!a.from);
  picks.planes = choose6(list, PLANE_COUNTRIES, x => x.country, x => x.hex, picks.planes);
}
function pickShips() {
  const list = (state.ais?.ships || [])
    .filter(x => x.knots > 3 && !x.name.startsWith('MMSI ') && x.type >= 60 && x.type < 90); // penumpang, kargo, tanker yang sedang berlayar
  const old = picks.ships;
  picks.ships = choose6(list, SHIP_FLAGS, x => x.flag, x => x.mmsi, old);
  for (const x of picks.ships) x.info ||= old.find(o => o.mmsi === x.mmsi)?.info || null;
  loadPickTrails();
}

// riwayat 24 jam untuk kapal perwakilan (6 permintaan tiap pembaruan)
async function loadPickTrails() {
  await Promise.all(picks.ships.map(async x => {
    try {
      const res = await fetch('/api/ship?mmsi=' + String(x.mmsi).padStart(9, '0'));
      if (res.ok) x.info = await res.json();
    } catch { /* tanpa jejak, penandanya tetap tampil */ }
  }));
  if ((state.mode === 'ships' || state.mode === 'overview') && !state.filter) drawTrail();
}

function overviewBlock() {
  const ap = state.live?.airports || {};
  const planes = picks.planes.map(x => `<li><button type="button" class="item" data-kind="live" data-id="${esc(x.hex)}" aria-current="${state.selected === x}">
    <span class="ic plane"><span style="display:grid;transform:rotate(${x.hdg}deg)">${ICON.plane}</span></span>
    <span><span class="t">${esc(x.cs)}${x.from ? ` · ${esc(apCode(ap, x.from))} → ${esc(apCode(ap, x.to))}` : ''}</span><br><span class="s">${esc(x.airline)} · ${esc(countryLabel(x.country))}</span></span>
    <span class="r">${fmtNum(x.altM)} m</span></button></li>`).join('');
  const boats = picks.ships.map(x => `<li><button type="button" class="item" data-kind="ais" data-id="${x.mmsi}" aria-current="${state.selected === x}">
    <span class="ic ship" style="color:${shipKind(x.type).color}">${ICON.ship}</span>
    <span><span class="t">${esc(x.name)}</span><br><span class="s">Bendera ${esc(regionName(x.flag))} · ${shipKind(x.type).label}</span></span>
    <span class="r">${x.knots.toFixed(1)} kn</span></button></li>`).join('');
  const wait = (err, what) => `<p class="empty">${err ? 'Data ' + what + ' live tidak tersedia.' : 'Memuat posisi ' + what + '…'}</p>`;
  return `<div class="list-group"><h3>Pesawat</h3>${planes ? `<ul class="list">${planes}</ul>` : wait(state.liveErr, 'pesawat')}<button type="button" class="more" data-open-flights>Lihat semua pesawat</button></div>
    <div class="list-group"><h3>Kapal</h3>${boats ? `<ul class="list">${boats}</ul>` : wait(state.aisErr, 'kapal')}<button type="button" class="more" data-open-ships>Lihat semua kapal</button></div>`;
}

/* ---------------- Cari kapal: perusahaan & negara bendera ---------------- */
// AIS tidak mencatat pemilik kapal, jadi perusahaan dikenali dari merek di nama kapalnya.
const SHIP_COMPANIES = {
  MAERSK: { name: 'A.P. Moller-Maersk', country: 'Denmark', re: /\bMAERSK\b/, q: 'MAERSK', hint: 'MAERSK …, … MAERSK' },
  MSC: { name: 'Mediterranean Shipping Company (MSC)', country: 'Swiss', re: /^MSC\b/, q: 'MSC ', hint: 'MSC …' },
  CMACGM: { name: 'CMA CGM', country: 'Prancis', re: /^CMA CGM\b/, q: 'CMA CGM', hint: 'CMA CGM …' },
  COSCO: { name: 'COSCO Shipping', country: 'Tiongkok', re: /^COSCO\b/, q: 'COSCO', hint: 'COSCO …' },
  EVERGREEN: { name: 'Evergreen Marine', country: 'Taiwan', re: /^EVER\b/, q: 'EVER ', hint: 'EVER …' },
  ONE: { name: 'Ocean Network Express (ONE)', country: 'Singapura', re: /^ONE\b/, q: 'ONE ', hint: 'ONE …' },
  HMM: { name: 'HMM', country: 'Korea Selatan', re: /^HMM\b/, q: 'HMM', hint: 'HMM …' },
  OOCL: { name: 'OOCL', country: 'Hong Kong', re: /^OOCL\b/, q: 'OOCL', hint: 'OOCL …' },
  APL: { name: 'APL', country: 'Singapura', re: /^APL\b/, q: 'APL ', hint: 'APL …' },
  YANGMING: { name: 'Yang Ming', country: 'Taiwan', re: /^YM\b/, q: 'YM ', hint: 'YM …' },
  PIL: { name: 'Pacific International Lines (PIL)', country: 'Singapura', re: /^KOTA\b/, q: 'KOTA ', hint: 'KOTA …' },
  WANHAI: { name: 'Wan Hai Lines', country: 'Taiwan', re: /^WAN HAI\b/, q: 'WAN HAI', hint: 'WAN HAI …' },
  ZIM: { name: 'ZIM', country: 'Israel', re: /^ZIM\b/, q: 'ZIM ', hint: 'ZIM …' },
  MERATUS: { name: 'Meratus Line', country: 'Indonesia', re: /^MERATUS\b/, q: 'MERATUS', hint: 'MERATUS …' },
  TANTO: { name: 'Tanto Intim Line', country: 'Indonesia', re: /^TANTO\b/, q: 'TANTO', hint: 'TANTO …' },
  SPIL: { name: 'Salam Pacific Indonesia Lines (SPIL)', country: 'Indonesia', re: /^SPIL\b/, q: 'SPIL', hint: 'SPIL …' },
};
const companyOf = x => Object.keys(SHIP_COMPANIES).find(k => SHIP_COMPANIES[k].re.test(x.name)) || null;
// wilayah kasar untuk menjawab "di mana saja" (urutan penting: yang pertama cocok dipakai)
const SEA_REGIONS = [
  ['Asia Tenggara', -12, 92, 20, 142], ['Asia Timur', 18, 105, 55, 150], ['Asia Selatan & Timur Tengah', 0, 30, 40, 92],
  ['Eropa & Mediterania', 30, -25, 72, 45], ['Afrika', -40, -25, 30, 55], ['Amerika Tengah & Karibia', 5, -100, 25, -55],
  ['Amerika Utara', 15, -170, 75, -50], ['Amerika Selatan', -60, -90, 12, -30], ['Oseania', -50, 110, -8, 180],
];
const seaRegion = x => SEA_REGIONS.find(([, a, b, c, d]) => x.lat >= a && x.lat <= c && x.lng >= b && x.lng <= d)?.[0] || 'Laut lepas & lainnya';
// posisi lama (> 1 jam) diberi keterangan supaya tidak dikira posisi sekarang
const agoText = at => { const h = (Date.now() - at) / HOUR_MS; return h < 1 ? '' : h < 24 ? Math.round(h) + ' jam lalu' : Math.round(h / 24) + ' hari lalu'; };
const HOUR_MS = 3.6e6;
const isShipFilter = f => f?.type === 'shipco' || f?.type === 'shipcc';

function shipMatches(f, list) {
  return f.type === 'shipco' ? list.filter(x => companyOf(x) === f.key) : list.filter(x => x.flag === f.key);
}
function refreshShipFilter() {
  const f = state.filter;
  const byId = new Map();
  for (const x of [...shipMatches(f, state.ais?.ships || []), ...(f.extra || [])]) if (!byId.has(x.mmsi)) byId.set(x.mmsi, x);
  f.ships = [...byId.values()];
  if (state.selected?.kind === 'ais') state.selected = f.ships.find(x => x.mmsi === state.selected.mmsi) || state.selected;
  updateStageHead(); renderLayers(); renderPanel();
}
async function applyShipFilter(key) {
  const [type, k] = key.split(':');
  const f = state.filter = { type, key: k, ships: [], extra: [], loading: type === 'shipco', error: null };
  openPanel();
  state.selected = null; controls.autoRotate = false;
  refreshShipFilter(); fitFilter();
  if (type !== 'shipco') return;
  // data dunia dijarangkan, jadi lengkapi dengan pencarian nama langsung ke Open Waters
  try {
    const res = await fetch('/api/ship-search?q=' + encodeURIComponent(SHIP_COMPANIES[k].q));
    if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'HTTP ' + res.status);
    const d = await res.json();
    if (state.filter !== f) return;
    f.extra = d.ships.map(makeShip).filter(x => companyOf(x) === k);
  } catch (e) { if (state.filter === f) f.error = String(e.message || e); }
  if (state.filter !== f) return;
  f.loading = false;
  refreshShipFilter(); fitFilter();
}

function renderShipFilterLayers() {
  const f = state.filter, list = f.ships || [], sel = state.selected?.kind === 'ais' ? state.selected : null;
  globe.arcsData([]); globe.pointsData([]);
  planeMesh.visible = false; planeList = [];
  drawBoats(list, 2.2);
  const pos = [], col = [];
  for (const x of list) if (x.trail && x !== sel) { _c.set(shipKind(x.type).color); trailSegments(x.trail, 0.0062, pos, col); }
  trailAll.material.opacity = sel ? 0.2 : 0.9;
  setTrail(trailAll, pos, col);
  const own = [];
  for (const t of sel?.info?.segments || []) trailSegments(t, 0.0065, own);
  if (own.length) trailSel.material.color.set(THEME.dark ? '#fde047' : '#0f172a');
  setTrail(trailSel, own);
  boatMesh.material.opacity = sel ? 0.35 : 1;
  globe.htmlElementsData(sel ? [sel.marker] : []);
  cloudTarget = MODES.ships.cloud * 0.5;
  refreshMarkerClasses();
}

const countBy = (list, fn) => Object.entries(list.reduce((a, x) => { const k = fn(x); if (k) a[k] = (a[k] || 0) + 1; return a; }, {})).sort((a, b) => b[1] - a[1]);
const barList = rows => { const max = rows[0]?.[1] || 1; return `<ul class="bars">${rows.map(([c, n]) => `<li><span class="c" title="${esc(c)}">${esc(c)}</span><span class="bar" style="width:${(n / max * 100).toFixed(0)}%"></span><span class="n">${fmtNum(n)}</span></li>`).join('')}</ul>`; };
function renderShipFilterPanel() {
  const f = state.filter, list = f.ships || [], co = f.type === 'shipco' ? SHIP_COMPANIES[f.key] : null;
  $('#panelTitle').textContent = co ? co.name : 'Bendera ' + regionName(f.key);
  $('#panelSub').textContent = co ? `Perusahaan pelayaran asal ${co.country}` : 'Kapal yang mengibarkan bendera negara ini';
  renderDetail();
  const moving = list.filter(x => x.knots > 1).length, regions = countBy(list, seaRegion);
  let html = `<div class="summary">
    <div><span class="sv">${fmtNum(list.length)}${f.loading ? '…' : ''}</span><span class="sl">kapal ditemukan</span></div>
    <div><span class="sv">${fmtNum(moving)}</span><span class="sl">sedang berlayar</span></div>
    <div><span class="sv">${fmtNum(regions.length)}</span><span class="sl">wilayah</span></div>
    <div><span class="sv">${esc(countBy(list, x => shipKind(x.type).label)[0]?.[0] || '–')}</span><span class="sl">jenis terbanyak</span></div>
  </div>`;
  if (!list.length) html += `<p class="empty">${f.loading ? 'Mencari kapal…' : 'Tidak ada kapal yang terdengar saat ini.'}</p>`;
  else {
    html += `<div class="list-group"><h3>Di mana saja</h3>${barList(regions)}</div>`;
    html += co ? `<div class="list-group"><h3>Bendera kapal</h3>${barList(countBy(list, x => x.flag && regionName(x.flag)).slice(0, 8))}</div>`
      : `<div class="list-group"><h3>Perusahaan (dari nama kapal)</h3>${barList(countBy(list, x => SHIP_COMPANIES[companyOf(x)]?.name).slice(0, 8)) || ''}${list.some(companyOf) ? '' : '<p class="empty">Tidak ada nama kapal yang memakai merek perusahaan yang dikenali.</p>'}</div>`;
    const sorted = [...list].sort((a, b) => seaRegion(a).localeCompare(seaRegion(b), 'id') || (b.knots || 0) - (a.knots || 0)).slice(0, 150);
    html += `<div class="list-group"><h3>Daftar kapal</h3><ul class="list">${sorted.map(x => `<li><button type="button" class="item" data-kind="ais" data-id="${x.mmsi}" aria-current="${state.selected === x}">
      <span class="ic ship" style="color:${shipKind(x.type).color}">${ICON.ship}</span>
      <span><span class="t">${esc(x.name)}</span><br><span class="s">${shipKind(x.type).label} · ${esc(seaRegion(x))}${co && x.flag ? ' · bendera ' + esc(regionName(x.flag)) : ''}${agoText(x.at) ? ' · terakhir terdengar ' + agoText(x.at) : ''}</span></span>
      <span class="r">${x.knots?.toFixed(1) ?? '–'} kn</span></button></li>`).join('')}</ul>${list.length > 150 ? `<p class="note">Dan ${fmtNum(list.length - 150)} kapal lain.</p>` : ''}</div>`;
  }
  html += co ? `<p class="note">AIS tidak mencatat pemilik kapal, jadi kapal ${esc(co.name)} dikenali dari namanya (${esc(co.hint)}). Kapal perusahaan ini yang namanya tanpa merek tidak terhitung. Posisi dari data dunia (dijarangkan) ditambah pencarian nama langsung (maks 50 kapal, terdengar ≤ 24 jam).${f.error ? ' Pencarian tambahan gagal: ' + esc(f.error) : ''}</p>`
    : '<p class="note">Negara = bendera kapal (dari nomor MMSI), belum tentu negara pemilik atau perusahaannya. Di luar Indonesia data dunia dijarangkan, jadi jumlahnya bisa lebih sedikit dari kenyataan.</p>';
  $('#list').innerHTML = html;
}

/* ---------------- Kapal live: Open Waters AIS ---------------- */
const SHIP_KINDS = [
  { label: 'Kargo', color: '#15803d', match: t => t >= 70 && t < 80 },
  { label: 'Tanker', color: '#dc2626', match: t => t >= 80 && t < 90 },
  { label: 'Penumpang', color: '#7c3aed', match: t => t >= 60 && t < 70 },
  { label: 'Tunda & pandu', color: '#d97706', match: t => [31, 32, 50, 52].includes(t) },
  { label: 'Ikan', color: '#0891b2', match: t => t === 30 },
  { label: 'Lainnya / tak diketahui', color: '#64748b', match: () => true },
];
const shipKind = t => SHIP_KINDS.find(k => k.match(t));
const SHIP_VIEWS = { id: { lat: -2, lng: 116, altitude: 0.75 }, world: { lat: 12, lng: 95, altitude: 1.8 } };
const inIndonesia = x => x.lat >= -11 && x.lat <= 9 && x.lng >= 95 && x.lng <= 141;

function makeShip([mmsi, name, lat, lng, knots, hdg, type, at, flag, trail]) {
  const x = { kind: 'ais', mmsi, name: name || 'MMSI ' + mmsi, lat, lng, knots, hdg, type, at, flag, trail, info: null, infoErr: null };
  x.marker = { kind: 'ais', ref: x, lat, lng, alt: 0.008, el: null };
  return x;
}
async function loadShips() {
  try {
    const res = await fetch('/api/ships');
    if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'HTTP ' + res.status);
    const d = await res.json();
    const list = d.ships.map(makeShip);
    state.ais = { time: d.time, ships: list, shown: thinShips(list) }; state.aisErr = null;
    const old = state.selected?.kind === 'ais' ? state.selected : null;
    if (old) {
      const now = list.find(x => x.mmsi === old.mmsi);
      if (now) { now.info = old.info; state.selected = now; }
    }
    pickShips();
    setBadge('#sAis', true, 'live');
  } catch (e) {
    state.aisErr = location.protocol === 'file:' ? 'Buka lewat "node server.js" supaya data kapal aktif.' : String(e.message || e);
    setBadge('#sAis', false, 'offline');
  }
  renderKpis();
  if ((state.mode === 'ships' || state.mode === 'overview') && !state.filter) { renderLayers(); renderPanel(); }
  else if (isShipFilter(state.filter)) refreshShipFilter();
}

function aisBlock() {
  const L = state.ais;
  if (!L) return `<div class="list-group"><h3>Kapal live</h3><p class="empty">${state.aisErr ? 'Data kapal live tidak tersedia. ' + esc(state.aisErr) : 'Memuat posisi kapal sedunia…'}</p></div>`;
  const count = SHIP_KINDS.map(k => [k, L.ships.filter(x => shipKind(x.type) === k).length]);
  const local = L.ships.filter(inIndonesia);
  const top = [...local].sort((a, b) => (b.knots ?? -1) - (a.knots ?? -1)).slice(0, 30);
  return `<div class="list-group"><h3>Kapal live · ${fmtNum(L.ships.length)} kapal</h3>
    <p class="note" style="margin:0 0 8px">Posisi AIS asli (data ${fmtTime(L.time)}), termasuk ${fmtNum(local.length)} di Indonesia & sekitarnya. Di luar itu dijarangkan. Globe menampilkan ${fmtNum(L.shown.length)} (70%); gerombolan yang sangat padat disederhanakan. Klik kapal untuk melihat jejaknya.</p>
    <button type="button" class="more" data-view="id">Lihat Indonesia</button>
    <button type="button" class="more" data-view="world">Lihat dunia</button>
    <ul class="bars">${count.map(([k, n]) => `<li><span class="c" style="color:${k.color}">${k.label}</span><span class="bar" style="width:${(n / (L.ships.length || 1) * 100).toFixed(0)}%"></span><span class="n">${fmtNum(n)}</span></li>`).join('')}</ul></div>
    <div class="list-group"><h3>Tercepat di Indonesia & sekitarnya</h3><ul class="list">${top.map(x => `<li><button type="button" class="item" data-kind="ais" data-id="${x.mmsi}" aria-current="${state.selected === x}">
      <span class="ic ship" style="color:${shipKind(x.type).color}">${ICON.ship}</span>
      <span><span class="t">${esc(x.name)}</span><br><span class="s">${shipKind(x.type).label}</span></span>
      <span class="r">${x.knots?.toFixed(1) ?? '–'} kn</span></button></li>`).join('')}</ul></div>`;
}

function aisDetail(x, close) {
  const i = x.info;
  const trail = x.infoErr ? 'Detail dan jejak tidak bisa diambil: ' + x.infoErr
    : !i ? 'Mengambil detail dan jejak…'
    : i.segments.length ? `Garis = jejak yang sudah dilewati sejak ${new Date(i.since).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', timeZone: 'UTC' })} ${fmtTime(Date.parse(i.since))} (maks 24 jam), bukan rute rencana.`
    : 'Belum ada jejak: kapal diam atau baru sekali terdengar.';
  return `<article class="detail-card">
    <div class="dc-top"><div><div class="dc-id">${esc(x.name)}</div><div class="dc-name">${shipKind(x.type).label}</div><div class="dc-meta">MMSI ${x.mmsi}${i?.near ? ' · dekat ' + esc(i.near) : ''}</div></div>${close}</div>
    <dl class="stats">
      <div><dt>Kecepatan</dt><dd>${x.knots?.toFixed(1) ?? '–'} knot</dd></div>
      <div><dt>Arah</dt><dd>${x.hdg}° ${compass(x.hdg)}</dd></div>
      <div><dt>Posisi</dt><dd>${x.lat.toFixed(3)}, ${x.lng.toFixed(3)}</dd></div>
      <div><dt>Waktu posisi</dt><dd>${fmtTime(x.at)}${agoText(x.at) ? ` (${agoText(x.at)})` : ''}</dd></div>
      <div><dt>Tujuan (diisi awak)</dt><dd>${i ? esc(i.destination || 'tidak diisi') : '…'}</dd></div>
    </dl>
    <p class="note">${esc(trail)}</p>
    <p class="note">Sumber: ${esc(i?.credit?.join(' · ') || 'Open Waters AIS (openwaters.io/ais)')}.</p>
  </article>`;
}

async function selectShip(x) {
  openPanel();
  state.selected = x; x.infoErr = null; controls.autoRotate = false;
  globe.pointOfView({ lat: x.lat, lng: x.lng, altitude: 0.12 }, reduceMotion ? 0 : 1100);
  renderLayers(); renderPanel();
  if (matchMedia('(max-width: 860px)').matches) stage.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
  try {
    const res = await fetch('/api/ship?mmsi=' + String(x.mmsi).padStart(9, '0'));
    if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'HTTP ' + res.status);
    x.info = await res.json();
  } catch (e) { x.infoErr = String(e.message || e); }
  if (state.selected !== x) return;
  renderLayers(); renderDetail();
  // dekatkan atau jauhkan kamera supaya seluruh jejak kelihatan
  const pts = (x.info?.segments || []).flatMap(t => Array.from({ length: t.length / 2 }, (_, i) => [t[2 * i], t[2 * i + 1]]));
  if (!pts.length) return;
  const lats = pts.map(p => p[0]), lngs = pts.map(p => p[1]);
  const c = [(Math.min(...lats) + Math.max(...lats)) / 2, (Math.min(...lngs) + Math.max(...lngs)) / 2];
  const span = 2 * deg(Math.max(...pts.map(p => arc(c, p))));
  globe.pointOfView(fitPov({ lat: c[0], lng: c[1], altitude: Math.min(1.8, Math.max(0.025, span * 0.035)) }), reduceMotion ? 0 : 900);
}

/* ---------------- Filter: negara ---------------- */
// Nama negara OpenSky (bahasa Inggris) → [nama Indonesia, alias pencarian]
const COUNTRY_ID = {
  'United States': ['Amerika Serikat', 'usa us as amerika america'], 'United Kingdom': ['Inggris', 'uk britania england britain'],
  'Canada': ['Kanada', ''], 'Ireland': ['Irlandia', ''], 'Germany': ['Jerman', 'deutschland'], 'Turkey': ['Turki', 'turkiye'],
  'United Arab Emirates': ['Uni Emirat Arab', 'uae uea emirates dubai'], 'China': ['Tiongkok', 'cina china rrt'], 'Spain': ['Spanyol', ''],
  'Brazil': ['Brasil', ''], 'France': ['Prancis', 'perancis'], 'Kingdom of the Netherlands': ['Belanda', 'netherlands holland'],
  'Mexico': ['Meksiko', ''], 'Poland': ['Polandia', ''], 'Sweden': ['Swedia', ''], 'Switzerland': ['Swiss', 'swiss'], 'Hungary': ['Hungaria', ''],
  'Japan': ['Jepang', 'japan nippon'], 'Singapore': ['Singapura', ''], 'Republic of Korea': ['Korea Selatan', 'korsel south korea'],
  'Saudi Arabia': ['Arab Saudi', 'ksa'], 'Russian Federation': ['Rusia', 'russia'], 'Italy': ['Italia', ''], 'Philippines': ['Filipina', ''],
  'Viet Nam': ['Vietnam', ''], 'New Zealand': ['Selandia Baru', ''], 'Norway': ['Norwegia', ''], 'Finland': ['Finlandia', ''], 'Belgium': ['Belgia', ''],
  'Greece': ['Yunani', ''], 'Egypt': ['Mesir', ''], 'South Africa': ['Afrika Selatan', ''], 'Chile': ['Chili', ''], 'Colombia': ['Kolombia', ''],
  'Iceland': ['Islandia', ''], 'Luxembourg': ['Luksemburg', ''], 'Czech Republic': ['Ceko', 'czechia'], 'Romania': ['Rumania', ''],
  'Ethiopia': ['Etiopia', ''], 'Morocco': ['Maroko', ''], 'Croatia': ['Kroasia', ''], 'Denmark': ['Denmark', ''], 'Austria': ['Austria', ''],
  'Thailand': ['Thailand', ''], 'Malaysia': ['Malaysia', ''], 'Indonesia': ['Indonesia', 'ri'], 'Australia': ['Australia', ''], 'India': ['India', ''],
};
const countryLabel = en => COUNTRY_ID[en]?.[0] || en;

function updateStageHead() {
  const f = state.filter, M = MODES[state.mode];
  let eb = M.eyebrow, title = M.title, lede = M.lede;
  if (f?.type === 'country') {
    eb = 'Rute pesawat · per negara';
    title = `Pesawat komersial ${countryLabel(f.key)}.`;
    lede = f.data ? `Menampilkan 90% (${fmtNum(f.data.shown)} dari ${fmtNum(f.data.total)}) pesawat yang sedang terbang beserta rutenya. Klik titik di globe untuk detail.`
      : f.error ? 'Data live tidak bisa diambil.' : 'Mengambil data live…';
  } else if (isShipFilter(f)) {
    const co = f.type === 'shipco' ? SHIP_COMPANIES[f.key] : null, n = f.ships?.length || 0;
    eb = co ? 'Kapal · per perusahaan' : 'Kapal · per negara bendera';
    title = co ? `Kapal ${co.name}.` : `Kapal berbendera ${regionName(f.key)}.`;
    lede = f.loading && !n ? 'Mencari kapal…' : `${fmtNum(n)} kapal di ${countBy(f.ships || [], seaRegion).length} wilayah. Klik kapal untuk detail dan jejaknya.`;
  } else if (f?.type === 'wxcountry') {
    eb = 'Cuaca · per negara';
    title = `Cuaca ${regionName(f.key)}.`;
    lede = f.data ? `${f.data.regions.length} ibukota daerah (provinsi/prefektur/negara bagian) dan bandara komersial terdekatnya. Klik penanda untuk detail.`
      : f.error ? 'Data cuaca negara ini tidak bisa diambil.' : 'Mengambil daftar ibukota daerah…';
  }
  $('#eyebrow').textContent = eb; $('#stageTitle').textContent = title; $('#stageLede').textContent = lede;
}

function fitView(pts, fallback) {
  if (!pts.length) return globe.pointOfView(fitPov(fallback), reduceMotion ? 0 : 1200);
  let x = 0, y = 0, z = 0;
  for (const p of pts) { const v = vec([p.lat, p.lng]); x += v[0]; y += v[1]; z += v[2]; }
  const spread = Math.hypot(x, y, z) / pts.length, c = ll([x, y, z]);
  globe.pointOfView(fitPov({ lat: c[0], lng: c[1], altitude: spread > 0.995 ? 0.7 : spread > 0.98 ? 0.9 : spread > 0.93 ? 1.1 : spread > 0.75 ? 1.6 : 2.2 }), reduceMotion ? 0 : 1300);
}
// zoom pas ke satu negara: jarak kamera mengikuti sudut terjauh dari titik tengah
function fitCountry(pts) {
  if (!pts.length) return globe.pointOfView(fitPov(MODES.weather.pov), reduceMotion ? 0 : 1200);
  let x = 0, y = 0, z = 0;
  for (const p of pts) { const v = vec([p.lat, p.lng]); x += v[0]; y += v[1]; z += v[2]; }
  const c = ll([x, y, z]);
  const far = Math.max(...pts.map(p => arc(c, [p.lat, p.lng])));
  globe.pointOfView(fitPov({ lat: c[0], lng: c[1], altitude: Math.min(2.2, Math.max(0.3, far * 1.5 + 0.08)) }), reduceMotion ? 0 : 1300);
}
function fitFilter() {
  const f = state.filter;
  if (f?.type === 'country' && f.data) fitView(shownFlights(), MODES.flights.pov);
  else if (isShipFilter(f) && f.ships?.length) fitView(f.ships, MODES.ships.pov);
  else if (f?.type === 'wxcountry' && f.data) fitCountry(f.data.regions.map(r => r.marker));
}

/* ----- pesawat per negara ----- */
async function loadCountries() {
  if (state.countries && Date.now() - state.countriesAt < 120000) return;
  try {
    const res = await fetch('/api/countries');
    if (!res.ok) throw new Error('HTTP ' + res.status);
    state.countries = (await res.json()).countries; state.countriesAt = Date.now();
  } catch { state.countries = state.countries || []; }
  if (document.activeElement === search.input) openSearch();
}

function prepCountry(d) {
  const airlineName = Object.fromEntries(d.airlines.map(([c, n]) => [c, n]));
  const typeDesc = Object.fromEntries(d.types.map(([t, ds]) => [t, ds]));
  // 10 maskapai terbesar dapat warna sendiri, sisanya abu-abu
  const colors = Object.fromEntries(d.airlines.slice(0, AIRLINE_COLORS.length).map(([c], i) => [c, AIRLINE_COLORS[i]]));
  const list = d.flights.map(r => {
    const x = { kind: 'live', cs: r[0], hex: r[1], lat: r[2], lng: r[3], altM: r[4], kmh: r[5], hdg: r[6], code: r[7], type: r[8], reg: r[9], from: r[10], to: r[11] };
    x.airline = airlineName[x.code] || x.code;
    x.desc = typeDesc[x.type] || x.type || '';
    x.color = colors[x.code] || OTHER_COLOR;
    x.marker = { kind: 'live', ref: x, lat: x.lat, lng: x.lng, alt: 0.012, el: null };
    return x;
  });
  return { ...d, flights: list, colors };
}
const AIRLINE_COLORS = ['#1d4ed8', '#dc2626', '#059669', '#d97706', '#7c3aed', '#db2777', '#0891b2', '#65a30d', '#9a3412', '#4338ca'];
const OTHER_COLOR = '#64748b';
const rgba = (hex, a) => `rgba(${parseInt(hex.slice(1, 3), 16)},${parseInt(hex.slice(3, 5), 16)},${parseInt(hex.slice(5, 7), 16)},${a})`;
const airlineColor = code => state.filter?.data?.colors?.[code] || OTHER_COLOR;

async function applyCountry(key) {
  const f = state.filter = { type: 'country', key, data: null, airline: null, showAll: false, error: null };
  openPanel();
  state.selected = null; controls.autoRotate = false;
  updateStageHead(); renderLayers(); renderPanel();
  try {
    const res = await fetch('/api/country?c=' + encodeURIComponent(key));
    if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'HTTP ' + res.status);
    const d = await res.json();
    if (state.filter !== f) return;
    f.data = prepCountry(d);
  } catch (e) {
    if (state.filter !== f) return;
    f.error = location.protocol === 'file:' ? 'Buka lewat "node server.js" supaya data live aktif.' : String(e.message || e);
  }
  updateStageHead(); renderLayers(); renderPanel();
  if (f.data) fitFilter();
}

const shownFlights = () => {
  const f = state.filter;
  if (!f?.data) return [];
  return f.airline ? f.data.flights.filter(x => x.code === f.airline) : f.data.flights;
};

function renderCountryLayers() {
  const list = shownFlights(), ap = state.filter.data?.airports || {};
  const sel = state.selected?.kind === 'live' ? state.selected : null;
  const selKey = sel?.from ? sel.code + '|' + sel.from + '>' + sel.to : null;
  const arcs = new Map();
  for (const x of list) {
    if (!x.from) continue;
    const k = x.code + '|' + x.from + '>' + x.to;
    if (!arcs.has(k)) {
      const A = ap[x.from], B = ap[x.to];
      arcs.set(k, { k, a: [A[3], A[4]], b: [B[3], B[4]], sel: k === selKey, col: rgba(x.color, x.color === OTHER_COLOR ? 0.22 : 0.42) });
    }
  }
  globe.arcsData([...arcs.values()]);
  globe.pointsData([]);
  drawPlanes(list);
  globe.htmlElementsData(sel ? [sel.marker] : []);
  cloudTarget = MODES.flights.cloud;
  refreshMarkerClasses();
}

function setAirline(code) {
  const f = state.filter; if (f?.type !== 'country') return;
  f.airline = !code || f.airline === code ? null : code;
  f.showAll = false;
  if (state.selected?.kind === 'live' && f.airline && state.selected.code !== f.airline) state.selected = null;
  renderLayers(); renderPanel(); fitFilter();
}

function selectLive(x) {
  clearFlightQuery();
  openPanel();
  state.selected = x; controls.autoRotate = false;
  globe.pointOfView({ lat: x.lat, lng: x.lng, altitude: 1.15 }, reduceMotion ? 0 : 1100);
  renderLayers(); renderPanel();
  loadFlight(x);
  if (matchMedia('(max-width: 860px)').matches) stage.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
}

/* ---------------- Pop-up pesawat: jam take off & perkiraan landing ---------------- */
const planePop = $('#planePop');
const flightInfo = new Map(); // "hex|callsign" → hasil /api/flight
const flightKey = x => x.hex + '|' + x.cs;
async function loadFlight(x) {
  const key = flightKey(x), old = flightInfo.get(key);
  if (old && (old.loading || Date.now() - old.at < 20 * 60000)) return;
  flightInfo.set(key, { loading: true, at: Date.now() });
  let info;
  try {
    const res = await fetch(`/api/flight?hex=${x.hex}&cs=${encodeURIComponent(x.cs === x.hex ? '' : x.cs)}`);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    info = { ...await res.json(), at: Date.now() };
  } catch { info = { failed: true, at: Date.now() - 19 * 60000 }; } // boleh dicoba lagi semenit kemudian
  flightInfo.set(key, info);
  const sel = state.selected;
  if (sel?.kind === 'live' && flightKey(sel) === key) { renderLayers(); renderPanel(); }
}
// asal & tujuan: hasil jejak asli didahulukan, baru jadwal
function legOf(x) {
  const info = flightInfo.get(flightKey(x)), ap = state.filter?.data?.airports || state.live?.airports || {};
  if (info?.from) {
    if (info.B && (x.from !== info.from || x.to !== info.to)) { ap[info.from] ||= info.A; ap[info.to] ||= info.B; x.from = info.from; x.to = info.to; }
    if (!info.B) x.from = x.to = ''; // jadwal tidak cocok dengan bandara asal sebenarnya
    return { from: info.from, to: info.to, A: info.A, B: info.B, info };
  }
  return { from: x.from, to: x.to, A: x.from && ap[x.from], B: x.to && ap[x.to], info };
}
// perkiraan dari posisi terakhir; pesawat yang masih naik dianggap akan mencapai kecepatan jelajah
function flightTimes(x, { A, B, info }) {
  const now = (state.filter?.data?.time || state.live?.time || Date.now() / 1000) * 1000, here = [x.lat, x.lng];
  const dA = A ? arc([A[3], A[4]], here) * EARTH_KM : null, dB = B ? arc(here, [B[3], B[4]]) * EARTH_KM : null;
  const speed = Math.max(300, x.kmh, x.altM < 8000 && dB > 400 ? 700 : 0);
  const left = dB == null ? null : dB / speed + (dB > 60 ? 8 / 60 : 0); // +8 menit untuk pendekatan
  const takeoff = info?.takeoff || (info && !info.loading && dA != null ? now - (dA / Math.max(650, x.kmh)) * HOUR_MS : null);
  return { dA, dB, left, takeoff, recorded: !!info?.recorded, landing: left == null ? null : now + left * HOUR_MS,
    off: !!(A && B) && dA + dB > arc([A[3], A[4]], [B[3], B[4]]) * EARTH_KM * 1.5 + 300 };
}
const fmtLocal = ms => {
  const d = new Date(ms), days = Math.round((new Date(d).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / (24 * HOUR_MS));
  const day = days === 0 ? '' : days === 1 ? 'besok ' : days === -1 ? 'kemarin ' : d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }) + ' ';
  return day + d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', timeZoneName: 'short' });
};
const fmtAt = (ms, P) => {
  if (!P?.[5]) return '';
  const hm = timeZone => new Date(ms).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', timeZone });
  try { return hm(P[5]) === hm() ? '' : `${hm(P[5])} waktu ${P[1]}`; } catch { return ''; } // sama dengan jam pengguna: tidak perlu diulang
};
function planePopHtml(x) {
  const leg = legOf(x), t = flightTimes(x, leg), loading = !leg.info || leg.info.loading;
  const row = (label, ms, P, k, note, empty) => `<div class="pp-time"><dt>${label}</dt><dd>${ms ? esc(fmtLocal(ms)) : empty}</dd>
    <dd class="pp-sub">${P ? esc(`${P[2] || k} · ${P[1]}`) : 'bandara tidak diketahui'}${ms && fmtAt(ms, P) ? `<br>${esc(fmtAt(ms, P))}` : ''}</dd>${ms ? `<dd class="pp-tag">${note}</dd>` : ''}</div>`;
  return `<div class="dc-top"><div><div class="dc-id">${esc(x.cs)}</div><div class="dc-name">${esc(x.airline)}</div></div>
      <button type="button" class="dc-close" data-close aria-label="Tutup pop-up">${ICON.close}</button></div>
    <dl class="pp-facts">
      <div><dt>Pesawat</dt><dd>${esc(x.desc || 'Tipe tidak diketahui')}${x.reg ? ` · ${esc(x.reg)}` : ''}</dd></div>
      <div><dt>Negara</dt><dd>${esc(countryLabel(x.country || state.filter?.key) || 'tidak diketahui')}</dd></div>
    </dl>
    <dl class="pp-times">
      ${row('Take off', t.takeoff, leg.A, leg.from, t.recorded ? 'tercatat' : 'perkiraan', loading ? 'memuat…' : 'tidak diketahui')}
      ${row('Landing', t.landing, leg.B, leg.to, `perkiraan · ${fmtDur(t.left || 0)} lagi`, 'tidak diketahui')}
    </dl>
    ${t.off ? '<p class="note">Posisinya jauh dari jalur jadwal, jadi tujuan dan jam landing bisa meleset.</p>' : ''}`;
}
let popHtml = '', popFrame = 0;
function syncPlanePop() {
  const x = state.selected?.kind === 'live' ? state.selected : null;
  if (!x) { planePop.hidden = true; popHtml = ''; cancelAnimationFrame(popFrame); popFrame = 0; return; }
  const html = planePopHtml(x);
  if (html !== popHtml) { planePop.innerHTML = popHtml = html; }
  planePop.hidden = false;
  if (!popFrame) placePlanePop();
}
// ikuti posisi pesawat di layar: di kanannya, pindah ke kiri kalau mepet; di layar sempit di bawah/atasnya
function placePlanePop() {
  popFrame = requestAnimationFrame(placePlanePop);
  const x = state.selected; if (x?.kind !== 'live') return;
  const pov = globe.pointOfView();
  const front = arc([pov.lat, pov.lng], [x.lat, x.lng]) < Math.acos(1 / (1 + pov.altitude));
  planePop.classList.toggle('is-behind', !front);
  const p = globe.getScreenCoords(x.lat, x.lng, x.marker.alt); if (!p) return;
  const W = stage.clientWidth, H = stage.clientHeight, w = planePop.offsetWidth, h = planePop.offsetHeight, gap = 34;
  const clamp = (v, max) => Math.max(8, Math.min(v, max - 8));
  let left, top = p.y - h / 2;
  if (p.x + gap + w <= W - 8) left = p.x + gap;
  else if (p.x - gap - w >= 8) left = p.x - gap - w;
  else { left = p.x - w / 2; top = p.y + gap + h <= H - 8 ? p.y + gap : p.y - gap - h; }
  planePop.style.transform = `translate(${Math.round(clamp(left, W - w))}px, ${Math.round(clamp(top, H - h))}px)`;
}
planePop.addEventListener('click', e => { if (e.target.closest('[data-close]')) clearSelection(); });

function pickNearest(lat, lng) {
  if (state.mode === 'ships' && (!state.filter || isShipFilter(state.filter)) && state.ais) {
    let best = null, bd = rad(Math.max(0.05, globe.pointOfView().altitude * 1.5));
    for (const x of state.filter ? state.filter.ships || [] : state.ais.shown) { const d = arc([lat, lng], [x.lat, x.lng]); if (d < bd) { bd = d; best = x; } }
    if (best) selectShip(best);
    return;
  }
  if (state.mode === 'flights' && !state.filter && state.live) {
    let best = null, bd = rad(Math.max(0.15, globe.pointOfView().altitude * 1.2));
    for (const x of state.live.planes) { const d = arc([lat, lng], [x.lat, x.lng]); if (d < bd) { bd = d; best = x; } }
    if (best) selectLive(best);
    return;
  }
  if (state.filter?.type !== 'country') return;
  let best = null, bd = rad(1.5);
  for (const x of shownFlights()) { const d = arc([lat, lng], [x.lat, x.lng]); if (d < bd) { bd = d; best = x; } }
  if (best) selectLive(best);
}

const apCode = (ap, k) => (ap[k]?.[2] || k);
function itemLive(x, ap) {
  const route = x.from ? `${apCode(ap, x.from)} → ${apCode(ap, x.to)}` : 'rute tidak diketahui';
  return `<li><button type="button" class="item" data-kind="live" data-id="${esc(x.hex)}" aria-current="${state.selected === x}">
    <span class="ic live" style="color:${x.color};background:${rgba(x.color, 0.12)}"><span style="display:grid;transform:rotate(${x.hdg}deg)">${ICON.plane}</span></span>
    <span><span class="t">${esc(x.cs)} · ${esc(route)}</span><br><span class="s">${esc(x.airline)} · ${esc(x.desc || 'tipe tidak diketahui')}</span></span>
    <span class="r">${fmtNum(x.altM)} m</span></button></li>`;
}

function renderCountryPanel() {
  const f = state.filter, name = countryLabel(f.key);
  $('#panelTitle').textContent = name;
  renderDetail();
  if (!f.data) {
    $('#panelSub').textContent = f.error ? 'Gagal mengambil data.' : 'Mengambil data live…';
    $('#list').innerHTML = f.error ? `<p class="empty">${esc(f.error)}</p>`
      : `<p class="empty"><span class="spinner" aria-hidden="true"></span>Mengambil posisi dari OpenSky, lalu maskapai, tipe pesawat, dan rute. Pencarian pertama per negara bisa ±10 detik.</p>`;
    return;
  }
  const d = f.data, ap = d.airports, list = shownFlights();
  $('#panelSub').textContent = `Pesawat komersial terdaftar di ${name} · data OpenSky ${fmtTime(d.time * 1000)}`;
  const known = d.flights.filter(x => x.from).length;
  let html = `<div class="summary">
    <div><span class="sv">${fmtNum(d.total)}</span><span class="sl">sedang terbang</span></div>
    <div><span class="sv">${fmtNum(d.shown)}</span><span class="sl">ditampilkan (90%)</span></div>
    <div><span class="sv">${fmtNum(d.airlines.length)}</span><span class="sl">maskapai</span></div>
    <div><span class="sv">${d.shown ? Math.round(known / d.shown * 100) : 0}%</span><span class="sl">rute diketahui</span></div>
  </div>`;
  if (f.airline) {
    const nm = d.airlines.find(a => a[0] === f.airline)?.[1] || f.airline;
    html += `<div><button type="button" class="chip" data-kind="airline" data-id="">${esc(nm)} · ${list.length} pesawat ${ICON.close}</button></div>`;
  }
  // maskapai
  const al = f.showAll ? d.airlines : d.airlines.slice(0, 10);
  html += `<div class="list-group"><h3>Maskapai (${d.airlines.length})</h3><p class="note" style="margin:0 0 8px">Warna ikon & rute di globe = maskapai (10 terbesar). Abu-abu = maskapai lain.</p><ul class="list">${al.map(([c, n, cnt]) => `<li><button type="button" class="item" data-kind="airline" data-id="${esc(c)}" aria-pressed="${f.airline === c}">
      <span class="ic plane" style="color:${airlineColor(c)};background:${rgba(airlineColor(c), 0.12)}">${ICON.plane}</span>
      <span><span class="t">${esc(n)}</span><br><span class="s">${esc(c)} · ${Math.round(cnt / d.shown * 100)}% dari yang ditampilkan</span></span>
      <span class="r">${fmtNum(cnt)}</span></button></li>`).join('')}</ul>
    ${d.airlines.length > 10 ? `<button type="button" class="more" data-more>${f.showAll ? 'Tampilkan lebih sedikit' : `Tampilkan semua ${d.airlines.length} maskapai`}</button>` : ''}</div>`;
  // tipe pesawat
  const tc = {};
  for (const x of list) if (x.type) { const k = x.desc || x.type; tc[k] = (tc[k] || 0) + 1; }
  const types = Object.entries(tc).sort((a, b) => b[1] - a[1]).slice(0, 10), tmax = types[0]?.[1] || 1;
  html += `<div class="list-group"><h3>Tipe pesawat${f.airline ? ' maskapai ini' : ''}</h3>${types.length ? `<ul class="bars">${types.map(([t, n]) => `<li><span class="c" title="${esc(t)}">${esc(t)}</span><span class="bar" style="width:${(n / tmax * 100).toFixed(0)}%"></span><span class="n">${fmtNum(n)}</span></li>`).join('')}</ul>` : '<p class="empty">Tipe belum diketahui.</p>'}</div>`;
  // penerbangan
  const cap = f.airline ? 300 : 60;
  const fl = [...list].sort((a, b) => (b.from ? 1 : 0) - (a.from ? 1 : 0) || a.cs.localeCompare(b.cs, 'en', { numeric: true })).slice(0, cap);
  html += `<div class="list-group"><h3>Penerbangan${f.airline ? '' : ' (pilih maskapai untuk daftar lengkap)'}</h3><ul class="list">${fl.map(x => itemLive(x, ap)).join('')}</ul>
    ${list.length > cap ? `<p class="note">Dan ${fmtNum(list.length - cap)} penerbangan lain.</p>` : ''}</div>`;
  $('#list').innerHTML = html;
}

function liveDetail(x, close) {
  const leg = legOf(x), { A, B } = leg, { dA, dB, left } = flightTimes(x, leg);
  let prog = '', remain = '';
  if (A && B) {
    const t = dA / Math.max(1, dA + dB);
    prog = `<div class="progress" role="progressbar" aria-label="Perkiraan progres" aria-valuenow="${Math.round(t * 100)}" aria-valuemin="0" aria-valuemax="100"><span style="width:${(t * 100).toFixed(1)}%"></span></div>`;
    remain = `<div><dt>Sisa jarak</dt><dd>${fmtNum(dB)} km</dd></div><div><dt>Perkiraan sisa</dt><dd>${fmtDur(left)}</dd></div>`;
  }
  const end = (P, k, lbl) => P ? `<div class="end">${esc(P[2] || k)}<small>${esc(P[1])} · ${esc(P[0])}</small></div>` : `<div class="end">?<small>${lbl} tidak diketahui</small></div>`;
  return `<article class="detail-card">
    <div class="dc-top"><div><div class="dc-id">${esc(x.cs)}</div><div class="dc-name">${esc(x.airline)}</div><div class="dc-meta">${esc(x.desc || 'Tipe tidak diketahui')}${x.type ? ` (${esc(x.type)})` : ''}${x.reg ? ` · ${esc(x.reg)}` : ''}</div></div>${close}</div>
    <div class="route-line">${end(A, leg.from, 'asal')}${ICON.arrow}${end(B, leg.to, 'tujuan')}</div>
    ${prog}
    <dl class="stats">
      <div><dt>Ketinggian</dt><dd>${fmtNum(x.altM)} m</dd></div>
      <div><dt>Kecepatan</dt><dd>${fmtNum(x.kmh)} km/j</dd></div>
      <div><dt>Arah</dt><dd>${x.hdg}° ${compass(x.hdg)}</dd></div>
      <div><dt>Posisi</dt><dd>${x.lat.toFixed(2)}, ${x.lng.toFixed(2)}</dd></div>
      ${remain}
      <div><dt>Kode hex ICAO</dt><dd>${esc(x.hex)}</dd></div>
      <div><dt>Negara registrasi</dt><dd>${esc(countryLabel(x.country || state.filter?.key))}</dd></div>
    </dl>
    <p class="note">Posisi live dari OpenSky. Rute dari jadwal VRS standing-data, bisa berbeda dengan rute aktual hari ini.</p>
  </article>`;
}

/* ----- cuaca per negara: ibukota daerah + bandara terdekat ----- */
let dnId = null, dnEn = null;
try { dnId = new Intl.DisplayNames(['id'], { type: 'region' }); dnEn = new Intl.DisplayNames(['en'], { type: 'region' }); } catch {}
const regionName = cc => { try { return dnId?.of(cc) || cc; } catch { return cc; } };
const regionNameEn = cc => { try { return dnEn?.of(cc) || cc; } catch { return cc; } };
const COUNTRY_ALIAS = {
  US: 'usa us as amerika america', GB: 'uk britain britania england inggris', KR: 'korsel south korea korea', KP: 'korut north korea',
  AE: 'uae uea emirates dubai', CN: 'cina china rrt tiongkok', NL: 'holland belanda', JP: 'japan nippon jepang', RU: 'russia rusia',
  DE: 'germany deutschland jerman', CZ: 'czechia ceko', TW: 'taiwan', VN: 'vietnam', PH: 'philippines filipina', SA: 'ksa arab saudi',
  NZ: 'new zealand selandia baru', ZA: 'south africa afrika selatan', ID: 'indonesia ri',
};

async function loadWxCountries() {
  if (state.wxCountries) return;
  try {
    const res = await fetch('/api/wx-countries');
    if (!res.ok) throw new Error('HTTP ' + res.status);
    state.wxCountries = (await res.json()).countries;
  } catch { state.wxCountries = null; }
  if (document.activeElement === search.input && state.mode === 'weather') openSearch();
}

// GeoNames hanya punya nama provinsi dalam bahasa Inggris
const PROVINCE_ID = {
  'Bangka–Belitung Islands': 'Kep. Bangka Belitung', 'Riau Islands': 'Kepulauan Riau', 'Highland Papua': 'Papua Pegunungan',
  'East Nusa Tenggara': 'Nusa Tenggara Timur', 'West Nusa Tenggara': 'Nusa Tenggara Barat', 'North Sumatra': 'Sumatera Utara', 'South Sumatra': 'Sumatera Selatan', 'West Sumatra': 'Sumatera Barat',
};
const DIRECTION_ID = { Central: 'Tengah', East: 'Timur', West: 'Barat', North: 'Utara', South: 'Selatan', Southeast: 'Tenggara', Southwest: 'Barat Daya' };
const provinceName = en => PROVINCE_ID[en] || en.replace(/^(Central|East|West|North|South|Southeast|Southwest) (.+)$/, (_, d, n) => `${n === 'Java' ? 'Jawa' : n} ${DIRECTION_ID[d]}`);
function prepRegions(list, cc) {
  if (cc === 'ID') list = list.map(r => ({ ...r, region: provinceName(r.region) }));
  const airports = new Map(); // satu penanda per bandara walau dipakai beberapa daerah
  return list.map((r, i) => {
    const o = { kind: 'region', id: i, name: r.name, region: r.region, national: r.national, lat: r.lat, lng: r.lng, wx: null, idx: null, airport: null, apKm: null };
    o.marker = { kind: 'region', ref: o, lat: r.lat, lng: r.lng, alt: 0.02, el: null };
    if (r.airport) {
      let ap = airports.get(r.airport.icao);
      if (!ap) {
        ap = { ...r.airport, kind: 'airport', wx: null, idx: null, regions: [] };
        ap.marker = { kind: 'airport', ref: ap, lat: ap.lat, lng: ap.lng, alt: 0.01, el: null };
        airports.set(ap.icao, ap);
      }
      ap.regions.push(o);
      o.airport = ap; o.apKm = r.airport.km;
    }
    return o;
  });
}
const uniqueAirports = regions => [...new Set(regions.map(r => r.airport).filter(Boolean))];

// Open-Meteo menerima banyak koordinat sekaligus; dipecah per 25 dan diambil paralel supaya cepat
async function fetchWeatherFor(points) {
  const parts = [];
  for (let i = 0; i < points.length; i += 25) parts.push(points.slice(i, i + 25));
  await Promise.all(parts.map(async part => {
    const q = new URLSearchParams({
      latitude: part.map(p => p.lat.toFixed(3)).join(','),
      longitude: part.map(p => p.lng.toFixed(3)).join(','),
      current: 'temperature_2m,relative_humidity_2m,precipitation,weather_code,cloud_cover,wind_speed_10m',
      timezone: 'auto',
    });
    const res = await fetch('https://api.open-meteo.com/v1/forecast?' + q);
    if (!res.ok) throw new Error('Open-Meteo HTTP ' + res.status);
    const data = await res.json();
    (Array.isArray(data) ? data : [data]).forEach((d, k) => { part[k].wx = d.current; part[k].idx = weatherIndex(d.current); });
  }));
}

function paintRegionMarker(r) {
  if (!r.marker.el) r.marker.el = makeMarker(r.marker);
  const el = r.marker.el;
  if (!r.wx) return;
  const d = describeWeather(r.wx.weather_code), lv = indexLevel(r.idx);
  el.className = `mk mk-wx is-compact lvl-${lv.key}${r.national ? ' is-national' : ''}`;
  el.querySelector('.wx-bubble').innerHTML = ICON[d.icon];
  el.querySelector('.mk-tag').textContent = `${r.name} · ${fmtTemp(r.wx.temperature_2m)}`;
  el.setAttribute('aria-label', `Cuaca ${r.name}, ${r.region}: ${d.label}, ${fmtTemp(r.wx.temperature_2m)}, indeks ${r.idx} ${lv.label}`);
}
function paintAirportMarker(ap) {
  if (!ap.marker.el) ap.marker.el = makeMarker(ap.marker);
  if (!ap.wx) return;
  const d = describeWeather(ap.wx.weather_code);
  ap.marker.el.querySelector('.mk-tag').textContent = `${ap.iata || ap.icao} · ${fmtTemp(ap.wx.temperature_2m)}`;
  ap.marker.el.setAttribute('aria-label', `Cuaca dekat bandara ${ap.name}: ${d.label}, ${fmtTemp(ap.wx.temperature_2m)}`);
}
function paintWxCountry() {
  const regions = state.filter?.data?.regions || [];
  regions.forEach(paintRegionMarker);
  uniqueAirports(regions).forEach(paintAirportMarker);
}

async function applyWxCountry(cc) {
  const f = state.filter = { type: 'wxcountry', key: cc, data: null, error: null, sort: 'idx', wxAt: null, adm1Key: null, adm1Info: null };
  setRegionLabels(null);
  loadAdm1(f);
  openPanel();
  state.selected = null; controls.autoRotate = false;
  updateStageHead(); renderLayers(); renderPanel();
  try {
    const res = await fetch('/api/wx-country?cc=' + encodeURIComponent(cc));
    if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'HTTP ' + res.status);
    const d = await res.json();
    if (state.filter !== f) return;
    f.data = { regions: prepRegions(d.regions, cc) };
    setRegionLabels(f);
    updateStageHead(); renderLayers(); renderPanel(); fitFilter();
    await fetchWeatherFor([...f.data.regions, ...uniqueAirports(f.data.regions)]);
    if (state.filter !== f) return;
    f.wxAt = Date.now();
    paintWxCountry();
  } catch (e) {
    if (state.filter !== f) return;
    f.error = location.protocol === 'file:' ? 'Buka lewat "node server.js" supaya pencarian negara aktif.' : String(e.message || e);
  }
  updateStageHead(); renderLayers(); renderPanel();
}

// batas provinsi negara yang dicari (geoBoundaries lewat server); hanya tampil di pencarian cuaca per negara
async function loadAdm1(f) {
  try {
    const res = await fetch('/api/adm1?cc=' + encodeURIComponent(f.key));
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const d = await res.json();
    if (state.filter !== f) return;
    setBorderRings(adm1Borders, d.rings, 0.005);
    f.adm1Key = f.key; f.adm1Info = d;
    setRegionLabels(f);
    renderLayers();
    if (!state.selected) renderPanel();
  } catch { /* tanpa batas provinsi pun tetap jalan */ }
}

function renderWxCountryLayers() {
  const regions = state.filter.data?.regions || [];
  globe.arcsData([]); globe.pointsData([]);
  planeMesh.visible = false; planeList = [];
  regions.forEach(paintRegionMarker);
  const aps = uniqueAirports(regions);
  aps.forEach(paintAirportMarker);
  globe.htmlElementsData([...aps.map(a => a.marker), ...regions.map(r => r.marker)]);
  cloudTarget = MODES.weather.cloud * 0.4; // awan ditipiskan supaya penanda terbaca
  refreshMarkerClasses();
}

const wxShort = w => w ? `${describeWeather(w.weather_code).label} · ${fmtTemp(w.temperature_2m)}` : 'memuat…';
function itemRegion(r) {
  const d = r.wx ? describeWeather(r.wx.weather_code) : null, lv = r.idx != null ? indexLevel(r.idx) : null;
  const ap = r.airport, alv = ap?.idx != null ? indexLevel(ap.idx) : null;
  return `<li><button type="button" class="item region" data-kind="region" data-id="${r.id}" aria-current="${state.selected === r}">
    <span class="ic">${d ? ICON[d.icon] : ICON.cloud}</span>
    <span><span class="t">${esc(r.region)}${r.national ? ' · ibu kota negara' : ''}</span><br>
      <span class="s">${esc(r.name)} · ${wxShort(r.wx)}</span>
      ${ap ? `<span class="region-ap">${ICON.plane}${esc(ap.iata || ap.icao)} · ${r.apKm} km · ${wxShort(ap.wx)}</span>` : '<span class="region-ap">Tidak ada bandara komersial ≤ 250 km</span>'}</span>
    <span class="r">${lv ? `<span class="pill ${lv.key}" title="Indeks kota">${r.idx}</span>` : '–'}${alv ? `<span class="pill ${alv.key}" title="Indeks dekat bandara">✈ ${ap.idx}</span>` : ''}</span></button></li>`;
}

function renderWxCountryPanel() {
  const f = state.filter, name = regionName(f.key);
  $('#panelTitle').textContent = name;
  renderDetail();
  if (!f.data) {
    $('#panelSub').textContent = f.error ? 'Gagal mengambil data.' : 'Mengambil data…';
    $('#list').innerHTML = f.error ? `<p class="empty">${esc(f.error)}</p>`
      : '<p class="empty"><span class="spinner" aria-hidden="true"></span>Mengambil ibukota daerah dan bandara terdekat. Pencarian pertama setelah server dinyalakan bisa beberapa detik.</p>';
    return;
  }
  const regions = f.data.regions, ready = regions.filter(r => r.wx);
  $('#panelSub').textContent = f.wxAt ? `${regions.length} ibukota daerah · Open-Meteo ${fmtTime(f.wxAt)}` : f.error ? 'Cuaca gagal diambil.' : 'Mengambil cuaca dari Open-Meteo…';
  let html = '';
  if (ready.length) {
    const avg = ready.reduce((a, r) => a + r.idx, 0) / ready.length;
    const worst = ready.reduce((a, r) => (r.idx > a.idx ? r : a));
    const hot = ready.reduce((a, r) => (r.wx.temperature_2m > a.wx.temperature_2m ? r : a));
    const cold = ready.reduce((a, r) => (r.wx.temperature_2m < a.wx.temperature_2m ? r : a));
    html += `<div class="summary">
      <div><span class="sv">${regions.length}</span><span class="sl">ibukota daerah</span></div>
      <div><span class="sv">${Math.round(avg)}</span><span class="sl">rata-rata indeks · ${indexLevel(avg).label}</span></div>
      <div><span class="sv">${fmtTemp(hot.wx.temperature_2m)}</span><span class="sl">terpanas · ${esc(hot.name)}</span></div>
      <div><span class="sv">${fmtTemp(cold.wx.temperature_2m)}</span><span class="sl">terdingin · ${esc(cold.name)}</span></div>
      <div class="wide"><span class="sv">${esc(worst.region)} (${esc(worst.name)}) · ${worst.idx}</span><span class="sl">cuaca terberat saat ini</span></div>
    </div>`;
  } else if (f.error) html += `<p class="empty">${esc(f.error)}</p>`;
  const by = {
    idx: (a, b) => (b.idx ?? -1) - (a.idx ?? -1),
    name: (a, b) => a.region.localeCompare(b.region, 'id'),
    hot: (a, b) => (b.wx?.temperature_2m ?? -99) - (a.wx?.temperature_2m ?? -99),
  };
  const sorted = [...regions].sort((a, b) => (b.national - a.national) || by[f.sort](a, b));
  html += `<div class="list-group"><div class="sort-row"><h3>Daerah</h3>
      <label class="muted" style="font-size:.78rem">Urutkan <select id="regionSort">
        <option value="idx"${f.sort === 'idx' ? ' selected' : ''}>Indeks tertinggi</option>
        <option value="hot"${f.sort === 'hot' ? ' selected' : ''}>Suhu tertinggi</option>
        <option value="name"${f.sort === 'name' ? ' selected' : ''}>Nama daerah</option>
      </select></label></div>
    <ul class="list">${sorted.map(itemRegion).join('')}</ul></div>
    <p class="note">Ibukota daerah dari GeoNames; bandara komersial (punya rute terjadwal) dari OpenFlights, yang terdekat dalam 250 km. Daerah sangat kecil bisa tidak tercantum.${f.adm1Info?.rings?.length ? ` Garis batas daerah: geoBoundaries${f.adm1Info.source ? ` (${esc(f.adm1Info.source)})` : ''}.` : f.adm1Key ? ' Batas daerah negara ini belum tersedia.' : ''}</p>`;
  $('#list').innerHTML = html;
}

function wxBox(title, w, idx) {
  if (!w) return `<div><h4>${title}</h4><p class="lbl">Data cuaca belum tersedia.</p></div>`;
  const d = describeWeather(w.weather_code), lv = indexLevel(idx);
  return `<div><h4>${title}</h4>
    <div class="big">${ICON[d.icon]}${fmtTemp(w.temperature_2m)}</div>
    <div class="lbl">${d.label}</div>
    <dl>
      <div><dt>Indeks</dt><dd><span class="pill ${lv.key}">${idx} ${lv.label}</span></dd></div>
      <div><dt>Angin</dt><dd>${Math.round(w.wind_speed_10m)} km/j</dd></div>
      <div><dt>Hujan</dt><dd>${w.precipitation} mm</dd></div>
      <div><dt>Awan</dt><dd>${w.cloud_cover}%</dd></div>
      <div><dt>Lembap</dt><dd>${w.relative_humidity_2m}%</dd></div>
    </dl></div>`;
}
function regionDetail(r, close) {
  const ap = r.airport;
  return `<article class="detail-card">
    <div class="dc-top"><div><div class="dc-id">${esc(r.name)}</div><div class="dc-name">${esc(r.region)} · ${esc(regionName(state.filter.key))}</div>
      <div class="dc-meta">${r.national ? 'Ibu kota negara' : 'Ibukota daerah'}${r.wx ? ` · waktu lokal ${r.wx.time.slice(11, 16)}` : ''}</div></div>${close}</div>
    <div class="wx-pair">
      ${wxBox('Pusat kota', r.wx, r.idx)}
      ${ap ? wxBox(`Bandara ${esc(ap.iata || ap.icao)}`, ap.wx, ap.idx) : '<div><h4>Bandara</h4><p class="lbl">Tidak ada bandara komersial dalam 250 km.</p></div>'}
    </div>
    ${ap ? `<p class="note">${esc(ap.name)}${ap.city && !ap.name.includes(ap.city) ? `, ${esc(ap.city)}` : ''} · ${r.apKm} km dari pusat kota · ${fmtNum(ap.routes)} rute terjadwal (OpenFlights).</p>` : ''}
    <p class="note">Sumber cuaca: Open-Meteo${state.filter.wxAt ? `, diperbarui ${fmtTime(state.filter.wxAt)}` : ''}.</p>
  </article>`;
}

/* ----- kotak pencarian (combobox) ----- */
const search = { el: $('#search'), input: $('#searchInput'), list: $('#searchList'), clear: $('#searchClear'), opts: [], active: -1 };

function resetSearch() {
  const m = state.mode, on = m === 'flights' || m === 'weather' || m === 'ships';
  search.el.hidden = !on;
  search.input.value = '';
  search.clear.hidden = true;
  closeSearch();
  if (m === 'flights') { $('#searchLabel').textContent = 'Cari negara atau nomor penerbangan'; search.input.placeholder = 'Contoh: indonesia, QZ322, GIA'; }
  if (m === 'ships') { $('#searchLabel').textContent = 'Cari perusahaan atau negara bendera'; search.input.placeholder = 'Contoh: maersk, msc, meratus, indonesia'; }
  if (m === 'weather') { $('#searchLabel').textContent = 'Cari negara'; search.input.placeholder = 'Contoh: japan, indonesia, jerman'; }
}
// Kotak pencarian tidak boleh menyisakan nomor penerbangan yang sudah tidak dipilih
function clearFlightQuery() {
  if (state.mode !== 'flights' || state.filter) return;
  search.input.value = ''; search.clear.hidden = true;
}
// Nomor penerbangan: callsign ICAO (AWQ322) atau kode IATA seperti di tiket (QZ322, QZ 0322), atau angkanya saja (322)
const flightQuery = q => {
  const s = q.toUpperCase().replace(/[^A-Z0-9]/g, '');
  return /[A-Z]/.test(s) ? s.replace(/^([A-Z]{3}|[A-Z0-9]{2})0+(?=[1-9])/, '$1') : s;
};
function flightOptions(q) {
  const s = flightQuery(q), L = state.live;
  // tanpa angka hanya kode ICAO 3 huruf yang dicari, supaya pencarian negara tidak penuh penerbangan
  if (!L || s.length < 2 || !(/\d/.test(s) || s.length === 3)) return [];
  const digits = /^\d+$/.test(s), out = [];
  for (const x of L.all) {
    if (!x.code) continue;
    const num = x.cs.slice(3).replace(/^0+(?=.)/, ''), icao = x.code + num, iata = L.iata[x.code] ? L.iata[x.code] + num : '';
    const exact = s === icao || s === iata || s === num;
    if (!exact && (digits || !(icao.startsWith(s) || iata.startsWith(s)))) continue;
    const route = x.from ? `${apCode(L.airports, x.from)} → ${apCode(L.airports, x.to)}` : 'rute tidak diketahui';
    // akhiran huruf (AIC1QB) adalah callsign khusus, bukan nomor di tiket, jadi tidak ditulis versi IATA-nya
    out.push({ flight: x, exact, label: x.cs + (iata && /^\d+$/.test(num) ? ` · ${iata}` : ''), sub: `${x.airline} · ${route}` });
  }
  return out.sort((a, b) => b.exact - a.exact || a.label.localeCompare(b.label, 'id', { numeric: true }));
}
function chooseFlight(x) {
  if (state.filter) { state.filter = null; updateStageHead(); }
  selectLive(state.live.all.find(p => p.hex === x.hex) || x); // data bisa sudah diperbarui sejak daftar dibuka
  search.input.value = x.cs; search.clear.hidden = false;
}
function emptySearchText(q) {
  if (state.mode === 'flights' && /\d/.test(q)) {
    if (!state.live) return state.liveErr ? 'Data pesawat live tidak tersedia.' : 'Memuat posisi pesawat…';
    return 'Tidak ada penerbangan itu yang sedang terbang atau terpantau OpenSky. Nomor di tiket kadang berbeda dengan callsign-nya.';
  }
  return (state.mode === 'flights' && !state.countries) || (state.mode === 'weather' && !state.wxCountries) || (state.mode === 'ships' && !state.ais) ? 'Memuat daftar…' : 'Tidak ada yang cocok.';
}
function searchOptions() {
  if (state.mode === 'flights') return (state.countries || []).map(([en, n]) => {
    const id = COUNTRY_ID[en];
    return { key: en, label: id ? id[0] : en, sub: `${id && id[0] !== en ? en + ' · ' : ''}${fmtNum(n)} pesawat komersial terbang`, hay: norm(`${en} ${id?.[0] || ''} ${id?.[1] || ''}`) };
  });
  if (state.mode === 'weather') return (state.wxCountries || []).map(([cc, n]) => {
    const id = regionName(cc), en = regionNameEn(cc);
    return { key: cc, label: id, sub: `${en !== id ? en + ' · ' : ''}${n} ibukota daerah`, hay: norm(`${cc} ${id} ${en} ${COUNTRY_ALIAS[cc] || ''}`) };
  });
  if (state.mode === 'ships') {
    const ships = state.ais?.ships || [];
    const co = Object.entries(SHIP_COMPANIES).map(([k, c]) => {
      const n = ships.filter(x => c.re.test(x.name)).length;
      return { key: 'shipco:' + k, label: c.name, sub: `Perusahaan · ${c.country} · ${fmtNum(n)} kapal di data dunia (dicari lagi saat dipilih)`, hay: norm(`${k} ${c.name} ${c.country} ${c.q}`), n: 1e6 + n };
    });
    const cc = countBy(ships, x => x.flag).map(([f, n]) => ({ key: 'shipcc:' + f, label: 'Bendera ' + regionName(f), sub: `Negara · ${regionNameEn(f)} · ${fmtNum(n)} kapal`, hay: norm(`${f} ${regionName(f)} ${regionNameEn(f)} ${COUNTRY_ALIAS[f] || ''}`), n }));
    return [...co, ...cc].sort((a, b) => b.n - a.n); // perusahaan dulu, lalu negara
  }
  return [];
}
function openSearch() {
  const q = norm(search.input.value.trim());
  let opts = searchOptions();
  if (q) {
    const starts = o => o.hay.split(/[\s()·-]+/).some(w => w.startsWith(q));
    opts = opts.filter(o => o.hay.includes(q)).sort((a, b) => starts(b) - starts(a));
    // penerbangan di atas negara yang hanya kebetulan mengandung hurufnya (sia → SIA21, baru Malaysia)
    if (state.mode === 'flights') opts.splice(opts.filter(starts).length, 0, ...flightOptions(q));
  }
  search.opts = opts.slice(0, 50);
  search.active = search.opts.length ? 0 : -1;
  search.list.innerHTML = search.opts.length
    ? search.opts.map((o, i) => `<li role="option" id="opt-${i}" class="opt" data-i="${i}" aria-selected="false"><span class="ot">${esc(o.label)}</span><span class="os">${esc(o.sub)}</span></li>`).join('')
    : `<li class="opt-empty">${emptySearchText(q)}</li>`;
  search.list.hidden = false;
  search.input.setAttribute('aria-expanded', 'true');
  setActive(search.active);
}
function closeSearch() {
  search.list.hidden = true;
  search.input.setAttribute('aria-expanded', 'false');
  search.input.removeAttribute('aria-activedescendant');
}
function setActive(i) {
  search.active = i;
  search.list.querySelectorAll('.opt').forEach((li, k) => li.setAttribute('aria-selected', String(k === i)));
  const li = i >= 0 && $('#opt-' + i);
  if (li) { search.input.setAttribute('aria-activedescendant', li.id); li.scrollIntoView({ block: 'nearest' }); }
}
function choose(i) {
  const o = search.opts[i]; if (!o) return;
  search.input.value = o.label;
  search.clear.hidden = false;
  closeSearch();
  if (o.flight) chooseFlight(o.flight);
  else if (state.mode === 'flights') applyCountry(o.key);
  else if (state.mode === 'ships') applyShipFilter(o.key);
  else applyWxCountry(o.key);
}
function clearFilter() {
  state.filter = null; state.selected = null;
  search.input.value = ''; search.clear.hidden = true;
  updateStageHead(); renderLayers(); renderPanel();
  globe.pointOfView(fitPov(MODES[state.mode].pov), reduceMotion ? 0 : 1200);
  controls.autoRotate = state.rotate && !state.filter;
}
search.input.addEventListener('focus', openSearch);
search.input.addEventListener('input', openSearch);
search.input.addEventListener('blur', () => setTimeout(closeSearch, 120));
search.input.addEventListener('keydown', e => {
  if (e.key === 'ArrowDown') { e.preventDefault(); if (search.list.hidden) openSearch(); else setActive(Math.min(search.opts.length - 1, search.active + 1)); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(Math.max(0, search.active - 1)); }
  else if (e.key === 'Enter') { e.preventDefault(); if (!search.list.hidden && search.active >= 0) choose(search.active); }
  else if (e.key === 'Escape') { e.stopPropagation(); if (!search.list.hidden) closeSearch(); else if (state.filter) clearFilter(); }
});
search.list.addEventListener('mousedown', e => e.preventDefault());
search.list.addEventListener('click', e => { const li = e.target.closest('.opt'); if (li) choose(+li.dataset.i); });
search.clear.addEventListener('click', () => { clearFilter(); search.input.focus(); });

/* ---------------- Panel & info ---------------- */
function setPanel(open) {
  document.body.classList.toggle('panel-hidden', !open);
  $('#btnShowPanel').hidden = open;
  try { localStorage.setItem('route-panel', open ? '1' : '0'); } catch {}
}
const openPanel = () => { if (document.body.classList.contains('panel-hidden')) setPanel(true); };
$('#btnHidePanel').addEventListener('click', () => { setPanel(false); $('#btnShowPanel').focus(); });
$('#btnShowPanel').addEventListener('click', () => { setPanel(true); $('#panel').focus(); });
let savedPanel = null; try { savedPanel = localStorage.getItem('route-panel'); } catch {}
setPanel(savedPanel !== '0');

const infoBtn = $('#btnInfo'), infoPop = $('#infoPop');
function setInfo(open) { infoPop.hidden = !open; infoBtn.setAttribute('aria-expanded', String(open)); }
infoBtn.addEventListener('click', e => { e.stopPropagation(); setInfo(infoPop.hidden); });
document.addEventListener('click', e => { if (!infoPop.hidden && !e.target.closest('.info-wrap')) setInfo(false); });

/* ---------------- Setelan: popover & penerapan ---------------- */
const setBtn = $('#btnSettings'), setPop = $('#settingsPop');
function setSettingsOpen(open) {
  setPop.hidden = !open; setBtn.setAttribute('aria-expanded', String(open));
  if (open) { setInfo(false); setPop.querySelector('[aria-pressed="true"], button')?.focus(); }
}
setBtn.addEventListener('click', e => { e.stopPropagation(); setSettingsOpen(setPop.hidden); });
document.addEventListener('click', e => { if (!setPop.hidden && !e.target.closest('.settings-wrap')) setSettingsOpen(false); });

function syncSettingsUI() {
  setPop.querySelectorAll('[data-setting]').forEach(g => {
    const k = g.dataset.setting;
    if (g.classList.contains('toggle')) g.setAttribute('aria-checked', String(!!settings[k]));
    else g.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.value === settings[k])));
  });
}
function applySettings() {
  const root = document.documentElement, dark = isDark(), A = ACCENTS[settings.accent] || ACCENTS.sky;
  root.dataset.theme = dark ? 'dark' : 'light';
  root.dataset.accent = settings.accent;
  root.dataset.size = settings.size;
  Object.assign(THEME, {
    primary: A.primary, sky: A.sky,
    ship: dark ? '#7fb3dc' : '#1e5b8a',
    land: dark ? 'rgba(178,208,236,0.62)' : 'rgba(255,255,255,0.96)',
    dark, ocean: dark ? '#0d2c48' : '#9fd0ee', landFill: dark ? '#2c587d' : '#f5f9fc',
    cloud: !settings.clouds ? 0 : dark ? 0.45 : 1,
  });
  // globe: laut, daratan, atmosfer, grid
  applyLand();
  globe.atmosphereColor(dark ? A.primary : '#7dd3fc').showAtmosphere(!!settings.atmosphere).showGraticules(!!settings.grid);
  globe.pointColor(() => rgba(THEME.primary, 0.72));
  clouds.visible = !!settings.clouds;
  countryBorders.material.color.set(dark ? '#cfe6fa' : '#0b4f7c');
  countryBorders.material.opacity = dark ? 0.55 : 0.6;
  countryBorders.visible = !!settings.borders && countryBorders.userData.count > 0;
  adm1Borders.material.color.set(dark ? A.sky : A.primary);
  adm1Borders.material.opacity = 0.95;
  // jalur, penanda & panel digambar ulang dengan warna/satuan baru
  cities.forEach(c => paintWeatherMarker(c));
  if (state.filter?.type === 'wxcountry') paintWxCountry();
  renderLayers(); renderPanel();
  syncSettingsUI();
}
function saveSettings() { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch {} }
setPop.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  let key = null;
  if (b.id === 'btnSettingsReset') {
    settings = { ...SETTINGS_DEFAULT }; key = 'rotate';
  } else {
    const g = b.closest('[data-setting]'); if (!g) return;
    key = g.dataset.setting;
    settings[key] = b.classList.contains('toggle') ? !settings[key] : b.dataset.value;
  }
  if (key === 'rotate') { // "Putar otomatis" ikut mengubah tombol Putar sekarang juga
    state.rotate = !!settings.rotate && !reduceMotion;
    controls.autoRotate = state.rotate && !state.selected && !state.filter;
    $('#btnRotate').setAttribute('aria-pressed', String(state.rotate));
  }
  saveSettings(); applySettings();
});
darkQuery.addEventListener('change', () => { if (settings.theme === 'system') applySettings(); });

/* ---------------- Event ---------------- */
document.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', e => { e.preventDefault(); setMode(b.dataset.mode); }));
$('#list').addEventListener('click', e => {
  const more = e.target.closest('[data-more]');
  if (more && state.filter) { state.filter.showAll = !state.filter.showAll; renderPanel(); return; }
  if (e.target.closest('[data-open-ships]')) return setMode('ships');
  if (e.target.closest('[data-open-flights]')) return setMode('flights');
  const view = e.target.closest('[data-view]');
  if (view) { controls.autoRotate = false; globe.pointOfView(fitPov(SHIP_VIEWS[view.dataset.view]), reduceMotion ? 0 : 1200); return; }
  const b = e.target.closest('.item, .chip'); if (!b) return;
  const id = b.dataset.id, k = b.dataset.kind;
  if (k === 'airline') return setAirline(id);
  if (k === 'ais') { const x = (isShipFilter(state.filter) ? state.filter.ships : state.ais?.ships || []).find(s => s.mmsi === +id); if (x) selectShip(x); return; }
  if (k === 'region') { const r = state.filter?.data?.regions[+id]; if (r) select(r); return; }
  if (k === 'live') { const x = (state.filter?.data?.flights || state.live?.planes || []).find(f => f.hex === id); if (x) selectLive(x); return; }
  const obj = cities.find(c => c.name === id);
  if (obj) select(obj);
});
$('#list').addEventListener('change', e => {
  if (e.target.id === 'regionSort' && state.filter?.type === 'wxcountry') { state.filter.sort = e.target.value; renderPanel(); $('#regionSort')?.focus(); }
});
$('#detail').addEventListener('click', e => { if (e.target.closest('[data-close]')) clearSelection(); });
$('#btnRotate').addEventListener('click', e => {
  state.rotate = !state.rotate; controls.autoRotate = state.rotate && !state.selected;
  e.currentTarget.setAttribute('aria-pressed', String(state.rotate));
});
$('#btnReset').addEventListener('click', () => { clearSelection(); if (state.filter) fitFilter(); else globe.pointOfView(fitPov(MODES[state.mode].pov), reduceMotion ? 0 : 1000); });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !infoPop.hidden) { setInfo(false); infoBtn.focus(); return; }
  if (e.key === 'Escape' && !setPop.hidden) { setSettingsOpen(false); setBtn.focus(); return; }
  if (e.key === 'Escape' && state.selected) clearSelection();
  if (e.target.closest('input, textarea')) return;
  const map = { '1': 'overview', '2': 'flights', '3': 'ships', '4': 'weather' };
  if (map[e.key] && !e.ctrlKey && !e.metaKey && !e.altKey) setMode(map[e.key]);
});
window.addEventListener('hashchange', () => fromHash());
function fromHash() {
  const h = location.hash.slice(1);
  const mode = Object.keys(HASH).find(k => HASH[k] === h) || 'overview';
  setMode(mode, { keepHash: true });
}

/* ---------------- Mulai ---------------- */
applySettings();
$('#btnRotate').setAttribute('aria-pressed', String(state.rotate));
cities.forEach(c => paintWeatherMarker(c));
tick();
fromHash();
renderKpis();
loadWeather();
loadLive();
loadShips();
setInterval(() => { if (!document.hidden) loadShips(); }, 3 * 60 * 1000);
let tickTimer = setInterval(tick, 1000);
setInterval(loadWeather, 15 * 60 * 1000);
setInterval(() => { if (!document.hidden) loadLive(); }, 2 * 60 * 1000);
document.addEventListener('visibilitychange', () => {
  clearInterval(tickTimer);
  if (!document.hidden) { tick(); tickTimer = setInterval(tick, 1000); }
});
