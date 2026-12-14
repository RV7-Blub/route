// three.js hanya untuk lapisan awan (objek three bersifat duck-typed, aman dicampur)
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.185.1/+esm';
// garis tebal (WebGL biasa hanya 1 px) untuk batas negara & provinsi
import { LineSegments2 } from 'https://cdn.jsdelivr.net/npm/three@0.185.1/examples/jsm/lines/LineSegments2.js/+esm';
import { LineMaterial } from 'https://cdn.jsdelivr.net/npm/three@0.185.1/examples/jsm/lines/LineMaterial.js/+esm';
import { AIRPORTS, FLIGHTS, SHIPS, PORTS, CITIES, COMPANIES, describeWeather, weatherIndex, indexLevel } from './data.js';

const Globe = window.Globe;
const $ = s => document.querySelector(s);
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const HOUR = 3.6e6;

/* ---------------- Setelan tampilan ---------------- */
const SETTINGS_KEY = 'route-settings';
const SETTINGS_DEFAULT = { theme: 'light', accent: 'sky', size: 'md', unit: 'c', land: 'solid', clouds: true, borders: true, grid: true, atmosphere: true, rotate: true };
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
  ship: '<svg viewBox="0 0 24 24"><path d="M12 10.2V14M12 2v3M19 13V7a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2v6"/><path d="M19.4 20A11.6 11.6 0 0 0 21 14l-8.2-3.6a2 2 0 0 0-1.6 0L3 14a11.6 11.6 0 0 0 2.8 7.8"/><path d="M2 21c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1s1.2 1 2.5 1c2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/></svg>',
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
function arc(a, b) {
  const A = vec(a), B = vec(b);
  return Math.acos(Math.max(-1, Math.min(1, A[0] * B[0] + A[1] * B[1] + A[2] * B[2])));
}
function slerp(a, b, t) {
  const w = arc(a, b);
  if (w < 1e-9) return [a[0], a[1]];
  const A = vec(a), B = vec(b), s = Math.sin(w), k1 = Math.sin((1 - t) * w) / s, k2 = Math.sin(t * w) / s;
  return ll([A[0] * k1 + B[0] * k2, A[1] * k1 + B[1] * k2, A[2] * k1 + B[2] * k2]);
}
function bearing(a, b) {
  const [p1, l1, p2, l2] = [rad(a[0]), rad(a[1]), rad(b[0]), rad(b[1])];
  const y = Math.sin(l2 - l1) * Math.cos(p2);
  const x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(l2 - l1);
  return (deg(Math.atan2(y, x)) + 360) % 360;
}
const EARTH_KM = 6371;

/* ---------------- Format ---------------- */
const nf = new Intl.NumberFormat('id-ID');
const fmtNum = n => nf.format(Math.round(n));
const fmtDur = h => { const m = Math.max(0, Math.round(h * 60)); return `${Math.floor(m / 60)} j ${m % 60} m`; };
const fmtTime = ms => new Date(ms).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' }) + ' UTC';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const compass = d => ['U', 'TL', 'T', 'TG', 'S', 'BD', 'B', 'BL'][Math.round(d / 45) % 8];

/* ---------------- Model penerbangan ---------------- */
const flights = FLIGHTS.map(f => {
  const A = [AIRPORTS[f.from].lat, AIRPORTS[f.from].lng], B = [AIRPORTS[f.to].lat, AIRPORTS[f.to].lng];
  const w = arc(A, B), peak = 0.035 + w * 0.055;
  const alt = t => peak * Math.sin(Math.PI * t);
  const pts = Array.from({ length: 81 }, (_, i) => { const t = i / 80; return [...slerp(A, B, t), alt(t)]; });
  const o = { ...f, kind: 'flight', A, B, distKm: w * EARTH_KM, pts, alt };
  o.path = { kind: 'flight', ref: o, pts };
  o.marker = { kind: 'flight', ref: o, lat: A[0], lng: A[1], alt: 0, el: null };
  return o;
});
function flightState(f, now) {
  const t = ((now / HOUR + f.offset) % f.hours) / f.hours;
  const pos = slerp(f.A, f.B, t), next = slerp(f.A, f.B, Math.min(1, t + 0.004));
  const phase = Math.min(t / 0.04, (1 - t) / 0.05, 1); // naik/turun di awal & akhir
  return {
    t, lat: pos[0], lng: pos[1], alt: f.alt(t), heading: bearing(pos, next),
    altitudeM: f.cruise * phase, speed: f.speed * (0.55 + 0.45 * phase),
    remainKm: f.distKm * (1 - t), remainH: f.hours * (1 - t), depAt: now - t * f.hours * HOUR,
  };
}

/* ---------------- Model kapal ---------------- */
const ships = SHIPS.map(s => {
  const pts = [];
  for (let i = 0; i < s.wp.length - 1; i++) {
    const a = s.wp[i], b = s.wp[i + 1], n = Math.max(2, Math.ceil(deg(arc(a, b)) / 1.5));
    for (let k = 0; k < n; k++) pts.push(slerp(a, b, k / n));
  }
  pts.push(s.wp[s.wp.length - 1]);
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + arc(pts[i - 1], pts[i]) * EARTH_KM);
  const distKm = cum[cum.length - 1];
  const hours = distKm / 1.852 / s.knots;
  const o = { ...s, kind: 'ship', pts, cum, distKm, hours };
  o.path = { kind: 'ship', ref: o, pts: pts.map(p => [p[0], p[1], 0.004]) };
  o.marker = { kind: 'ship', ref: o, lat: pts[0][0], lng: pts[0][1], alt: 0.006, el: null };
  return o;
});
function shipState(s, now) {
  const t = ((now / HOUR + s.offset) % s.hours) / s.hours;
  const d = t * s.distKm;
  let i = 1;
  while (i < s.cum.length - 1 && s.cum[i] < d) i++;
  const seg = (d - s.cum[i - 1]) / Math.max(1e-6, s.cum[i] - s.cum[i - 1]);
  const pos = slerp(s.pts[i - 1], s.pts[i], seg);
  return { t, lat: pos[0], lng: pos[1], heading: bearing(s.pts[i - 1], s.pts[i]), remainKm: s.distKm - d, remainH: s.hours * (1 - t), depAt: now - t * s.hours * HOUR };
}

/* ---------------- Cuaca ---------------- */
const cities = CITIES.map(c => {
  const o = { ...c, kind: 'city', wx: null, idx: null };
  o.marker = { kind: 'city', ref: o, lat: c.lat, lng: c.lng, alt: 0.03, el: null };
  return o;
});

/* ---------------- State ---------------- */
const state = { mode: 'overview', selected: null, rotate: !reduceMotion && settings.rotate, wxCountries: null, live: null, wxAt: null, filter: null, countries: null, countriesAt: 0 };

const MODES = {
  overview: { eyebrow: 'Monitor transportasi global', title: 'Rute dunia, dalam satu globe.', lede: 'Perwakilan pesawat, kapal, dan cuaca hari ini. Pilih menu untuk fokus ke satu jenis.', pov: { lat: 18, lng: 70, altitude: 1.85 }, cloud: 0.7 },
  flights: { eyebrow: 'Rute pesawat', title: 'Penerbangan komersial antarbenua.', lede: 'Garis lengkung adalah rute great-circle, titik kecil adalah pesawat live OpenSky. Cari negara untuk melihat pesawat komersialnya.', pov: { lat: 32, lng: 40, altitude: 1.9 }, cloud: 0.2 },
  ships: { eyebrow: 'Rute kapal', title: 'Kapal dagang di koridor utama.', lede: 'Jalur mengikuti selat dan terusan pelayaran dunia. Cari perusahaan untuk melihat armadanya.', pov: { lat: 12, lng: 95, altitude: 1.8 }, cloud: 0.18 },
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
  // jalur
  .pathPoints('pts').pathPointLat(p => p[0]).pathPointLng(p => p[1]).pathPointAlt(p => p[2])
  .pathTransitionDuration(reduceMotion ? 0 : 700)
  .pathDashLength(p => p.kind === 'flight' ? 0.06 : 0.015)
  .pathDashGap(p => p.kind === 'flight' ? 0.015 : 0.008)
  .pathDashAnimateTime(p => reduceMotion ? 0 : (p.kind === 'flight' ? 9000 : 40000))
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
const planeMesh = new THREE.InstancedMesh(new THREE.ShapeGeometry(planeShape), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), MAX_PLANES);
planeMesh.count = 0;
planeMesh.frustumCulled = false;
planeMesh.raycast = () => {}; // klik diteruskan ke globe (pickNearest)
planeMesh.visible = false;
globe.scene().add(planeMesh);
const _m = new THREE.Matrix4(), _c = new THREE.Color();
const _n = new THREE.Vector3(), _north = new THREE.Vector3(), _east = new THREE.Vector3(), _dir = new THREE.Vector3(), _x = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
// ukuran ikon mengikuti jarak kamera supaya di layar tetap ±8–10 px
const planeSize = alt => Math.min(4.2, Math.max(0.35, alt * 1.9));
let planeList = [], planeAlt = 0;
function drawPlanes(list, size = planeSize(globe.pointOfView().altitude)) {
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
fetch('/api/borders').then(r => r.ok ? r.json() : Promise.reject())
  .then(d => {
    landRings = d.rings;
    if (settings.land !== 'hex') drawLand();
    setBorderRings(countryBorders, d.rings, 0.0045); countryBorders.visible = !!settings.borders;
  })
  .catch(() => { // tanpa server (file://): kembali ke titik heksagon
    if (settings.land !== 'hex') { settings.land = 'hex'; applyLand(); }
  })
  .finally(() => { $('#globeLoading').hidden = true; });

let cloudTarget = cloudMat.opacity;
(function spin() {
  if (!reduceMotion) clouds.rotation.y += 0.00022;
  cloudMat.opacity += (cloudTarget * THEME.cloud - cloudMat.opacity) * 0.06;
  if (planeMesh.visible && planeList.length) {
    const a = globe.pointOfView().altitude;
    if (Math.abs(a - planeAlt) / planeAlt > 0.06) drawPlanes(planeList);
  }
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
  if (d.kind === 'flight') {
    b.className = 'mk mk-plane';
    b.innerHTML = `<span class="mk-ico">${ICON.plane}</span><span class="mk-tag">${r.id}</span>`;
    b.setAttribute('aria-label', `Pesawat ${r.id}, ${r.from} ke ${r.to}`);
  } else if (d.kind === 'live') {
    b.className = 'mk mk-live is-selected';
    b.innerHTML = `<span class="mk-ico">${ICON.plane}</span><span class="mk-tag">${esc(r.cs)}</span>`;
    b.querySelector('svg').style.transform = `rotate(${r.hdg}deg)`;
    b.setAttribute('aria-label', `Pesawat ${r.cs}`);
    b.addEventListener('click', e => e.stopPropagation());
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
  } else if (d.kind === 'ship') {
    b.className = 'mk mk-ship';
    b.innerHTML = `<span class="mk-ico">${ICON.ship}</span><span class="mk-tag">${r.name.replace(/^M[VT] /, '')}</span>`;
    b.setAttribute('aria-label', `Kapal ${r.name}, ${PORTS[r.from]} ke ${PORTS[r.to]}`);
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
    flights: m === 'overview' ? flights.filter(f => f.featured) : m === 'flights' ? flights : [],
    ships: m === 'overview' ? ships.filter(s => s.featured) : m === 'ships' ? (state.filter?.type === 'company' ? ships.filter(s => s.company === state.filter.key) : ships) : [],
    cities: m === 'overview' ? cities.filter(c => c.home) : m === 'weather' && !state.filter ? cities : [],
  };
}

function pathColor(p) {
  const sel = state.selected;
  const dim = sel && sel !== p.ref;
  if (p.kind === 'flight') return dim ? rgba(THEME.sky, 0.22) : [rgba(THEME.sky, 0.95), rgba(THEME.primary, 0.95)];
  return dim ? rgba(THEME.ship, 0.2) : rgba(THEME.ship, 0.9);
}
function pathStroke(p) {
  const on = state.selected === p.ref;
  return p.kind === 'flight' ? (on ? 2.6 : 1.3) : (on ? 3 : 1.8);
}

function renderLayers() {
  const f = state.filter;
  adm1Borders.visible = f?.type === 'wxcountry' && f.adm1Key === f.key && adm1Borders.userData.count > 0;
  if (f?.type === 'country') return renderCountryLayers();
  if (state.filter?.type === 'wxcountry') return renderWxCountryLayers();
  globe.arcsData([]);
  planeMesh.visible = false; planeList = [];
  const v = visible();
  globe.pathsData([...v.flights.map(f => f.path), ...v.ships.map(s => s.path)])
    .pathColor(p => pathColor(p)).pathStroke(p => pathStroke(p));
  globe.htmlElementsData([...v.flights.map(f => f.marker), ...v.ships.map(s => s.marker), ...v.cities.map(c => c.marker)]);
  globe.pointsData(state.mode === 'flights' && state.live ? state.live.points : []);
  cloudTarget = MODES[state.mode].cloud;
  refreshMarkerClasses();
}
function refreshMarkerClasses() {
  for (const o of [...flights, ...ships, ...cities]) {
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

/* ---------------- Tick: gerakkan pesawat & kapal ---------------- */
function tick() {
  const now = Date.now();
  for (const f of flights) {
    const s = flightState(f, now);
    f.marker.lat = s.lat; f.marker.lng = s.lng; f.marker.alt = s.alt;
    const ico = f.marker.el?.querySelector('.mk-ico svg');
    if (ico) ico.style.transform = `rotate(${s.heading}deg)`;
  }
  for (const sh of ships) {
    const s = shipState(sh, now);
    sh.marker.lat = s.lat; sh.marker.lng = s.lng;
  }
  globe.htmlElementsData([...globe.htmlElementsData()]);
  $('#clock').textContent = fmtTime(now);
  if (state.selected && (state.selected.kind === 'flight' || state.selected.kind === 'ship')) renderDetail();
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
  const want = obj.kind === 'flight' ? 'flights' : obj.kind === 'ship' ? 'ships' : 'weather'; // city & region
  if (state.mode !== want) setMode(want);
  openPanel();
  state.selected = obj;
  controls.autoRotate = false;
  const m = obj.marker;
  globe.pointOfView({ lat: m.lat, lng: m.lng, altitude: obj.kind === 'region' ? 0.55 : obj.kind === 'city' ? 1.3 : 1.5 }, reduceMotion ? 0 : 1100);
  globe.pathColor(p => pathColor(p)).pathStroke(p => pathStroke(p));
  refreshMarkerClasses();
  renderPanel();
  if (!fromGlobe && matchMedia('(max-width: 860px)').matches) stage.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
}
function clearSelection() {
  const wasLive = state.selected?.kind === 'live';
  state.selected = null;
  if (wasLive) renderLayers();
  globe.pathColor(p => pathColor(p)).pathStroke(p => pathStroke(p));
  refreshMarkerClasses();
  controls.autoRotate = state.rotate && !state.filter;
  renderPanel();
}

/* ---------------- Panel ---------------- */
function itemFlight(f) {
  const s = flightState(f, Date.now());
  return `<li><button type="button" class="item" data-kind="flight" data-id="${f.id}" aria-current="${state.selected === f}">
    <span class="ic plane">${ICON.plane}</span>
    <span><span class="t">${f.id} · ${f.from} → ${f.to}</span><br><span class="s">${f.airline}</span></span>
    <span class="r">${Math.round(s.t * 100)}%</span></button></li>`;
}
function itemShip(sh) {
  const s = shipState(sh, Date.now());
  return `<li><button type="button" class="item" data-kind="ship" data-id="${sh.id}" aria-current="${state.selected === sh}">
    <span class="ic ship">${ICON.ship}</span>
    <span><span class="t">${sh.name}</span><br><span class="s">${PORTS[sh.from]} → ${PORTS[sh.to]} · ${COMPANIES[sh.company].name}</span></span>
    <span class="r">${Math.round(s.t * 100)}%</span></button></li>`;
}
function itemCity(c) {
  const d = c.wx ? describeWeather(c.wx.weather_code) : null, lv = c.idx != null ? indexLevel(c.idx) : null;
  return `<li><button type="button" class="item" data-kind="city" data-id="${c.name}" aria-current="${state.selected === c}">
    <span class="ic">${d ? ICON[d.icon] : ICON.cloud}</span>
    <span><span class="t">${c.name}</span><br><span class="s">${d ? `${d.label} · ${fmtTemp(c.wx.temperature_2m)}` : 'memuat…'}</span></span>
    <span class="r">${lv ? `<span class="pill ${lv.key}">${c.idx} ${lv.label}</span>` : '–'}</span></button></li>`;
}

function renderPanel() {
  if (state.filter?.type === 'country') return renderCountryPanel();
  if (state.filter?.type === 'company') return renderCompanyPanel();
  if (state.filter?.type === 'wxcountry') return renderWxCountryPanel();
  const m = state.mode;
  const titles = { overview: ['Sorotan', 'Perwakilan rute hari ini. Klik untuk fokus.'], flights: ['Rute pesawat', `${flights.length} rute antarbenua, posisi diperbarui tiap detik.`], ships: ['Rute kapal', `${ships.length} kapal dagang di koridor utama dunia.`], weather: ['Cuaca kota', `${cities.length} kota, diurutkan dari indeks tertinggi.`] };
  $('#panelTitle').textContent = titles[m][0];
  $('#panelSub').textContent = titles[m][1];
  renderDetail();
  let html = '';
  if (m === 'overview') {
    html += `<div class="list-group"><h3>Pesawat</h3><ul class="list">${flights.filter(f => f.featured).map(itemFlight).join('')}</ul></div>`;
    html += `<div class="list-group"><h3>Kapal</h3><ul class="list">${ships.filter(s => s.featured).map(itemShip).join('')}</ul></div>`;
    html += `<div class="list-group"><h3>Cuaca</h3><ul class="list">${cities.filter(c => c.home).map(itemCity).join('')}</ul></div>`;
  } else if (m === 'flights') {
    html += `<div class="list-group"><h3>Rute dipantau</h3><ul class="list">${flights.map(itemFlight).join('')}</ul></div>`;
    html += liveBlock();
  } else if (m === 'ships') {
    html += `<div class="list-group"><h3>Kapal dipantau</h3><ul class="list">${ships.map(itemShip).join('')}</ul></div>`;
  } else {
    const sorted = [...cities].sort((a, b) => (b.idx ?? -1) - (a.idx ?? -1));
    html += `<div class="list-group"><h3>Kota</h3><ul class="list">${sorted.map(itemCity).join('')}</ul></div>`;
  }
  $('#list').innerHTML = html;
}

function liveBlock() {
  const L = state.live;
  if (!L) return `<div class="list-group"><h3>Live OpenSky</h3><p class="empty">${state.liveErr ? 'Data live tidak tersedia. ' + state.liveErr : 'Memuat posisi pesawat live…'}</p></div>`;
  const max = L.top[0]?.[1] || 1;
  return `<div class="list-group"><h3>Live OpenSky · ${fmtNum(L.count)} pesawat</h3>
    <p class="note" style="margin:0 0 8px">Negara registrasi terbanyak (data ${fmtTime(L.time * 1000)}). Globe menampilkan ${fmtNum(L.sample.length)} titik sampel.</p>
    <ul class="bars">${L.top.map(([c, n]) => `<li><span class="c" title="${c}">${c}</span><span class="bar" style="width:${(n / max * 100).toFixed(0)}%"></span><span class="n">${fmtNum(n)}</span></li>`).join('')}</ul></div>`;
}

function renderDetail() {
  const o = state.selected, box = $('#detail');
  if (!o) { box.innerHTML = ''; return; }
  const close = `<button type="button" class="dc-close" data-close aria-label="Tutup detail">${ICON.close}</button>`;
  if (o.kind === 'live') { box.innerHTML = liveDetail(o, close); return; }
  if (o.kind === 'region') { box.innerHTML = regionDetail(o, close); return; }
  if (o.kind === 'flight') {
    const s = flightState(o, Date.now()), A = AIRPORTS[o.from], B = AIRPORTS[o.to];
    box.innerHTML = `<article class="detail-card">
      <div class="dc-top"><div><div class="dc-id">${o.id}</div><div class="dc-name">${o.airline}</div><div class="dc-meta">${o.aircraft}</div></div>${close}</div>
      <div class="route-line"><div class="end">${o.from}<small>${A.name}</small></div>${ICON.arrow}<div class="end">${o.to}<small>${B.name}</small></div></div>
      <div class="progress" role="progressbar" aria-label="Progres penerbangan" aria-valuenow="${Math.round(s.t * 100)}" aria-valuemin="0" aria-valuemax="100"><span style="width:${(s.t * 100).toFixed(1)}%"></span></div>
      <dl class="stats">
        <div><dt>Progres</dt><dd>${(s.t * 100).toFixed(1)}%</dd></div>
        <div><dt>Sisa waktu</dt><dd>${fmtDur(s.remainH)}</dd></div>
        <div><dt>Jarak total</dt><dd>${fmtNum(o.distKm)} km</dd></div>
        <div><dt>Sisa jarak</dt><dd>${fmtNum(s.remainKm)} km</dd></div>
        <div><dt>Ketinggian</dt><dd>${fmtNum(s.altitudeM)} m</dd></div>
        <div><dt>Kecepatan</dt><dd>${fmtNum(s.speed)} km/j</dd></div>
        <div><dt>Arah</dt><dd>${Math.round(s.heading)}° ${compass(s.heading)}</dd></div>
        <div><dt>Posisi</dt><dd>${s.lat.toFixed(2)}, ${s.lng.toFixed(2)}</dd></div>
        <div><dt>Berangkat</dt><dd>${fmtTime(s.depAt)}</dd></div>
        <div><dt>Perkiraan tiba</dt><dd>${fmtTime(Date.now() + s.remainH * HOUR)}</dd></div>
      </dl>
      <p class="note">Rute contoh dengan nomor penerbangan ilustratif. Posisi disimulasikan dari durasi terbang, bukan pelacakan live.</p>
    </article>`;
  } else if (o.kind === 'ship') {
    const s = shipState(o, Date.now());
    box.innerHTML = `<article class="detail-card">
      <div class="dc-top"><div><div class="dc-id">${o.name}</div><div class="dc-name">${o.type}</div><div class="dc-meta">Bendera ${o.flag} · ${o.corridor}</div></div>${close}</div>
      <div class="route-line"><div class="end">${PORTS[o.from]}<small>pelabuhan asal</small></div>${ICON.arrow}<div class="end">${PORTS[o.to]}<small>tujuan</small></div></div>
      <div class="progress ship" role="progressbar" aria-label="Progres pelayaran" aria-valuenow="${Math.round(s.t * 100)}" aria-valuemin="0" aria-valuemax="100"><span style="width:${(s.t * 100).toFixed(1)}%"></span></div>
      <dl class="stats">
        <div><dt>Progres</dt><dd>${(s.t * 100).toFixed(1)}%</dd></div>
        <div><dt>Sisa waktu</dt><dd>${fmtDur(s.remainH)}</dd></div>
        <div><dt>Jarak total</dt><dd>${fmtNum(o.distKm / 1.852)} nm</dd></div>
        <div><dt>Sisa jarak</dt><dd>${fmtNum(s.remainKm / 1.852)} nm</dd></div>
        <div><dt>Kecepatan</dt><dd>${o.knots} knot</dd></div>
        <div><dt>Arah</dt><dd>${Math.round(s.heading)}° ${compass(s.heading)}</dd></div>
        <div><dt>Operator</dt><dd>${COMPANIES[o.company].name}</dd></div>
        <div><dt>Negara operator</dt><dd>${COMPANIES[o.company].country}</dd></div>
        <div><dt>Muatan</dt><dd>${o.cargo}</dd></div>
        <div><dt>Posisi</dt><dd>${s.lat.toFixed(2)}, ${s.lng.toFixed(2)}</dd></div>
        <div><dt>Durasi total</dt><dd>${(o.hours / 24).toFixed(1)} hari</dd></div>
        <div><dt>Perkiraan tiba</dt><dd>${new Date(Date.now() + s.remainH * HOUR).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })}</dd></div>
      </dl>
      <p class="note">Nama kapal fiktif dengan operator contoh (perusahaan nyata). Posisi disimulasikan sepanjang koridor pelayaran umum, karena data AIS live yang terbuka biasanya butuh kunci API.</p>
    </article>`;
  } else {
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
  $('#kFlights').textContent = flights.length;
  $('#kShips').textContent = ships.length;
  $('#kShipsSub').textContent = `${new Set(ships.map(s => s.corridor.split(' · ')[0])).size} koridor pelayaran`;
  if (state.live) {
    $('#kLive').textContent = fmtNum(state.live.count);
    $('#kLiveSub').textContent = `OpenSky · ${fmtTime(state.live.time * 1000)}`;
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
    state.live = await res.json(); state.liveErr = null;
    state.live.points = state.live.sample.map(r => ({ lat: r[3], lng: r[2] }));
    setBadge('#sOpenSky', true, 'live');
  } catch (e) {
    state.liveErr = location.protocol === 'file:' ? 'Buka lewat "node server.js" supaya proxy OpenSky aktif.' : String(e.message || e);
    setBadge('#sOpenSky', false, 'offline');
    if (!state.live) { $('#kLive').textContent = '–'; $('#kLiveSub').textContent = 'OpenSky tidak terjangkau'; }
  }
  renderKpis();
  if (state.mode === 'flights' && !state.filter) { globe.pointsData(state.live ? state.live.points : []); if (!state.selected) renderPanel(); else $('#list').querySelector('.list-group:last-child').outerHTML = liveBlock(); }
}

/* ---------------- Filter: negara (pesawat) & perusahaan (kapal) ---------------- */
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
  } else if (f?.type === 'wxcountry') {
    eb = 'Cuaca · per negara';
    title = `Cuaca ${regionName(f.key)}.`;
    lede = f.data ? `${f.data.regions.length} ibukota daerah (provinsi/prefektur/negara bagian) dan bandara komersial terdekatnya. Klik penanda untuk detail.`
      : f.error ? 'Data cuaca negara ini tidak bisa diambil.' : 'Mengambil daftar ibukota daerah…';
  } else if (f?.type === 'company') {
    const C = COMPANIES[f.key], n = ships.filter(s => s.company === f.key).length;
    eb = 'Rute kapal · per perusahaan';
    title = `Armada ${C.name}.`;
    lede = `Perusahaan asal ${C.country}, kantor pusat di ${C.hq}. ${n} kapal dipantau di Route.`;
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
  else if (f?.type === 'wxcountry' && f.data) fitCountry(f.data.regions.map(r => r.marker));
  else if (f?.type === 'company') fitView(ships.filter(s => s.company === f.key).map(s => s.marker), MODES.ships.pov);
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
  globe.pathsData([]);
  globe.arcsData([...arcs.values()]);
  globe.pointsData([]);
  drawPlanes(list);
  globe.htmlElementsData(sel ? [sel.marker] : []);
  cloudTarget = MODES.flights.cloud;
}

function setAirline(code) {
  const f = state.filter; if (f?.type !== 'country') return;
  f.airline = !code || f.airline === code ? null : code;
  f.showAll = false;
  if (state.selected?.kind === 'live' && f.airline && state.selected.code !== f.airline) state.selected = null;
  renderLayers(); renderPanel(); fitFilter();
}

function selectLive(x) {
  openPanel();
  state.selected = x; controls.autoRotate = false;
  globe.pointOfView({ lat: x.lat, lng: x.lng, altitude: 1.15 }, reduceMotion ? 0 : 1100);
  renderLayers(); renderPanel();
  if (matchMedia('(max-width: 860px)').matches) stage.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
}

function pickNearest(lat, lng) {
  if (state.filter?.type !== 'country') return;
  let best = null, bd = rad(1.5);
  for (const x of shownFlights()) { const d = arc([lat, lng], [x.lat, x.lng]); if (d < bd) { bd = d; best = x; } }
  if (best) selectLive(best);
}

const apCode = (ap, k) => (ap[k]?.[2] || k);
function itemLive(x, ap) {
  const route = x.from ? `${apCode(ap, x.from)} → ${apCode(ap, x.to)}` : 'rute tidak diketahui';
  return `<li><button type="button" class="item" data-kind="live" data-id="${esc(x.cs)}" aria-current="${state.selected === x}">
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
  const ap = state.filter?.data?.airports || {}, A = x.from && ap[x.from], B = x.to && ap[x.to];
  let prog = '', remain = '';
  if (A && B) {
    const dA = arc([A[3], A[4]], [x.lat, x.lng]) * EARTH_KM, dB = arc([x.lat, x.lng], [B[3], B[4]]) * EARTH_KM, t = dA / Math.max(1, dA + dB);
    prog = `<div class="progress" role="progressbar" aria-label="Perkiraan progres" aria-valuenow="${Math.round(t * 100)}" aria-valuemin="0" aria-valuemax="100"><span style="width:${(t * 100).toFixed(1)}%"></span></div>`;
    remain = `<div><dt>Sisa jarak</dt><dd>${fmtNum(dB)} km</dd></div><div><dt>Perkiraan sisa</dt><dd>${fmtDur(dB / Math.max(300, x.kmh))}</dd></div>`;
  }
  const end = (P, k, lbl) => P ? `<div class="end">${esc(P[2] || k)}<small>${esc(P[1])} · ${esc(P[0])}</small></div>` : `<div class="end">?<small>${lbl} tidak diketahui</small></div>`;
  return `<article class="detail-card">
    <div class="dc-top"><div><div class="dc-id">${esc(x.cs)}</div><div class="dc-name">${esc(x.airline)}</div><div class="dc-meta">${esc(x.desc || 'Tipe tidak diketahui')}${x.type ? ` (${esc(x.type)})` : ''}${x.reg ? ` · ${esc(x.reg)}` : ''}</div></div>${close}</div>
    <div class="route-line">${end(A, x.from, 'asal')}${ICON.arrow}${end(B, x.to, 'tujuan')}</div>
    ${prog}
    <dl class="stats">
      <div><dt>Ketinggian</dt><dd>${fmtNum(x.altM)} m</dd></div>
      <div><dt>Kecepatan</dt><dd>${fmtNum(x.kmh)} km/j</dd></div>
      <div><dt>Arah</dt><dd>${x.hdg}° ${compass(x.hdg)}</dd></div>
      <div><dt>Posisi</dt><dd>${x.lat.toFixed(2)}, ${x.lng.toFixed(2)}</dd></div>
      ${remain}
      <div><dt>Kode hex ICAO</dt><dd>${esc(x.hex)}</dd></div>
      <div><dt>Negara registrasi</dt><dd>${esc(countryLabel(state.filter.key))}</dd></div>
    </dl>
    <p class="note">Posisi live dari OpenSky. Rute dari jadwal VRS standing-data, bisa berbeda dengan rute aktual hari ini.</p>
  </article>`;
}

/* ----- kapal per perusahaan ----- */
function applyCompany(key) {
  state.filter = { type: 'company', key, showAll: false };
  openPanel();
  state.selected = null; controls.autoRotate = false;
  updateStageHead(); renderLayers(); renderPanel(); fitFilter();
}
function renderCompanyPanel() {
  const key = state.filter.key, C = COMPANIES[key], list = ships.filter(s => s.company === key);
  $('#panelTitle').textContent = C.name;
  $('#panelSub').textContent = `Perusahaan pelayaran asal ${C.country}`;
  renderDetail();
  const types = [...new Set(list.map(s => s.type))].join(', ');
  $('#list').innerHTML = `<div class="summary">
      <div><span class="sv">${esc(C.country)}</span><span class="sl">negara asal</span></div>
      <div><span class="sv">${esc(C.hq)}</span><span class="sl">kantor pusat</span></div>
      <div><span class="sv">${list.length}</span><span class="sl">kapal di Route</span></div>
      <div><span class="sv">${new Set(list.map(s => s.corridor.split(' · ')[0])).size}</span><span class="sl">koridor</span></div>
      <div class="wide"><span class="sv">${esc(C.field)}</span><span class="sl">bidang usaha</span></div>
      <div class="wide"><span class="sv">${esc(types)}</span><span class="sl">jenis kapal yang dipantau</span></div>
    </div>
    <div class="list-group"><h3>Kapal ${esc(C.name)}</h3><ul class="list">${list.map(itemShip).join('')}</ul></div>
    <p class="note">Negara & kantor pusat dari data publik perusahaan. Kapal dan posisinya di Route adalah simulasi.</p>`;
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

function prepRegions(list) {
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
  loadAdm1(f);
  openPanel();
  state.selected = null; controls.autoRotate = false;
  updateStageHead(); renderLayers(); renderPanel();
  try {
    const res = await fetch('/api/wx-country?cc=' + encodeURIComponent(cc));
    if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'HTTP ' + res.status);
    const d = await res.json();
    if (state.filter !== f) return;
    f.data = { regions: prepRegions(d.regions) };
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
    renderLayers();
    if (!state.selected) renderPanel();
  } catch { /* tanpa batas provinsi pun tetap jalan */ }
}

function renderWxCountryLayers() {
  const regions = state.filter.data?.regions || [];
  globe.pathsData([]); globe.arcsData([]); globe.pointsData([]);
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
  const m = state.mode, on = m === 'flights' || m === 'ships' || m === 'weather';
  search.el.hidden = !on;
  search.input.value = '';
  search.clear.hidden = true;
  closeSearch();
  if (m === 'flights') { $('#searchLabel').textContent = 'Cari negara'; search.input.placeholder = 'Contoh: usa, indonesia, jepang'; }
  if (m === 'ships') { $('#searchLabel').textContent = 'Cari perusahaan pelayaran'; search.input.placeholder = 'Contoh: maersk, cosco, indonesia'; }
  if (m === 'weather') { $('#searchLabel').textContent = 'Cari negara'; search.input.placeholder = 'Contoh: japan, indonesia, jerman'; }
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
  if (state.mode === 'ships') return Object.entries(COMPANIES).map(([k, c]) => {
    const n = ships.filter(s => s.company === k).length;
    return { key: k, label: c.name, sub: `${c.country} · ${n} kapal · ${c.field}`, hay: norm(`${k} ${c.name} ${c.country} ${c.hq} ${c.field}`) };
  });
  return [];
}
function openSearch() {
  const q = norm(search.input.value.trim());
  let opts = searchOptions();
  if (q) {
    const starts = o => o.hay.split(/[\s()·-]+/).some(w => w.startsWith(q));
    opts = opts.filter(o => o.hay.includes(q)).sort((a, b) => starts(b) - starts(a));
  }
  search.opts = opts.slice(0, 50);
  search.active = search.opts.length ? 0 : -1;
  search.list.innerHTML = search.opts.length
    ? search.opts.map((o, i) => `<li role="option" id="opt-${i}" class="opt" data-i="${i}" aria-selected="false"><span class="ot">${esc(o.label)}</span><span class="os">${esc(o.sub)}</span></li>`).join('')
    : `<li class="opt-empty">${(state.mode === 'flights' && !state.countries) || (state.mode === 'weather' && !state.wxCountries) ? 'Memuat daftar negara…' : 'Tidak ada yang cocok.'}</li>`;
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
  if (state.mode === 'flights') applyCountry(o.key);
  else if (state.mode === 'weather') applyWxCountry(o.key);
  else applyCompany(o.key);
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
  const b = e.target.closest('.item, .chip'); if (!b) return;
  const id = b.dataset.id, k = b.dataset.kind;
  if (k === 'airline') return setAirline(id);
  if (k === 'region') { const r = state.filter?.data?.regions[+id]; if (r) select(r); return; }
  if (k === 'live') { const x = state.filter?.data?.flights.find(f => f.cs === id); if (x) selectLive(x); return; }
  const obj = k === 'flight' ? flights.find(f => f.id === id) : k === 'ship' ? ships.find(s => s.id === id) : cities.find(c => c.name === id);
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
let tickTimer = setInterval(tick, 1000);
setInterval(loadWeather, 15 * 60 * 1000);
setInterval(() => { if (!document.hidden) loadLive(); }, 2 * 60 * 1000);
document.addEventListener('visibilitychange', () => {
  clearInterval(tickTimer);
  if (!document.hidden) { tick(); tickTimer = setInterval(tick, 1000); }
});
