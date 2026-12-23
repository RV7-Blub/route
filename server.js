// Route: server statis + proxy kecil untuk data terbuka.
// - OpenSky Network : posisi pesawat live (OpenSky menolak fetch langsung dari browser karena CORS)
// - VRS standing-data (CC0) : nama maskapai + rute per callsign
// - OpenFlights (ODbL) : koordinat bandara
// - tar1090-db : tipe & registrasi pesawat per kode hex ICAO
// - Open Waters AIS (gratis untuk non-komersial) : posisi & jejak kapal live sedunia
// Dataset diunduh sekali lalu disimpan di folder .cache/.
// Jalankan: node server.js  → buka http://localhost:5200
const http = require('http');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const PORT = process.env.PORT || 5200;
const ROOT = __dirname;
const CACHE_DIR = path.join(ROOT, '.cache');
// OpenSky anonim: 400 kredit/hari, 4 kredit per pengambilan sedunia
const STATES_MS = 5 * 60 * 1000, STATES_SLOW_MS = 10 * 60 * 1000; // melambat kalau sisa kredit < LOW_CREDITS
const LOW_CREDITS = 100;
const ROUTES_MAX_AGE = 7 * 24 * 60 * 60 * 1000, ROUTES_RETRY_MS = 10 * 60 * 1000;
const MAX_POINTS = 2500;
const SHOW_RATIO = 0.9;      // tampilkan 90% pesawat per negara
const VRS = 'https://raw.githubusercontent.com/vradarserver/standing-data/main';

const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.md': 'text/plain; charset=utf-8',
};

fs.mkdirSync(path.join(CACHE_DIR, 'routes'), { recursive: true });

/* ---------------- util ---------------- */
function parseCsvLine(line, sep = ',') {
  const out = []; let cur = '', q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) {
      if (c === '"') { if (line[i + 1] === '"') { cur += '"'; i++; } else q = false; }
      else cur += c;
    } else if (c === '"') q = true;
    else if (c === sep) { out.push(cur); cur = ''; }
    else cur += c;
  }
  out.push(cur);
  return out;
}
async function download(url, file, { binary = false } = {}) {
  if (fs.existsSync(file)) return binary ? fs.readFileSync(file) : fs.readFileSync(file, 'utf8');
  const res = await fetch(url, { headers: { 'User-Agent': 'route-student-project' }, signal: AbortSignal.timeout(90000) });
  if (!res.ok) throw new Error(`HTTP ${res.status} ${url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(file, buf);
  return binary ? buf : buf.toString('utf8');
}
const once = fn => { let p = null; return () => (p ||= fn().catch(e => { p = null; throw e; })); };

/* ---------------- dataset ---------------- */
const loadAirlines = once(async () => {
  const txt = await download(`${VRS}/airlines/schema-01/airlines.csv`, path.join(CACHE_DIR, 'airlines.csv'));
  const map = new Map();
  for (const line of txt.replace(/^﻿/, '').split(/\r?\n/).slice(1)) {
    if (!line) continue;
    const [, name, icao, iata] = parseCsvLine(line);
    if (icao && /^[A-Z]{3}$/.test(icao) && !map.has(icao)) map.set(icao, { name, iata });
  }
  return map;
});

const loadAirports = once(async () => {
  const txt = await download('https://raw.githubusercontent.com/jpatokal/openflights/master/data/airports.dat', path.join(CACHE_DIR, 'airports.dat'));
  const map = new Map();
  for (const line of txt.split(/\r?\n/)) {
    if (!line) continue;
    const f = parseCsvLine(line);
    const icao = f[5];
    if (icao && icao !== '\\N') map.set(icao, { name: f[1], city: f[2], country: f[3], iata: f[4] === '\\N' ? '' : f[4], lat: +f[6], lng: +f[7], elev: (+f[8] || 0) * 0.3048, tz: f[11] && f[11] !== '\\N' ? f[11] : '' });
  }
  return map;
});

const loadAircraft = once(async () => {
  const gz = await download('https://raw.githubusercontent.com/wiedehopf/tar1090-db/csv/aircraft.csv.gz', path.join(CACHE_DIR, 'aircraft.csv.gz'), { binary: true });
  const txt = zlib.gunzipSync(gz).toString('utf8');
  const map = new Map(), descs = new Map();
  for (const line of txt.split('\n')) {
    const f = line.split(';');
    if (!f[2]) continue; // tanpa tipe
    let d = descs.get(f[2]);
    if (!d) { d = f[4] || f[2]; descs.set(f[2], d); }
    map.set(f[0].toLowerCase(), [f[1], f[2]]);
  }
  return { map, descs };
});

// Jadwal per maskapai: file di .cache/routes/ dipakai langsung; yang lebih tua dari 7 hari diperbarui di latar.
// Unduhan gagal tidak dianggap "tidak punya rute": file lama tetap dipakai dan dicoba lagi 10 menit kemudian.
const routeCache = new Map(); // kode maskapai → { map: Map(callsign → "ICAO-ICAO") | null, checkAt, pending }
function parseRoutes(txt) {
  const m = new Map();
  for (const line of txt.replace(/^\uFEFF/, '').split(/\r?\n/).slice(1)) {
    const f = line.split(',');
    if (f[0] && f[4]) m.set(f[0], f[4]);
  }
  return m;
}
async function fetchRoutes(code, file) {
  const res = await fetch(`${VRS}/routes/schema-01/${code[0]}/${code}-all.csv`, { headers: { 'User-Agent': 'route-student-project' }, signal: AbortSignal.timeout(90000) });
  if (!res.ok && res.status !== 404) throw new Error('HTTP ' + res.status);
  const txt = res.ok ? await res.text() : ''; // 404 = maskapai ini memang tidak punya jadwal
  fs.writeFileSync(file, txt);
  return parseRoutes(txt);
}
async function airlineRoutes(code) {
  const file = path.join(CACHE_DIR, 'routes', code + '.csv');
  let r = routeCache.get(code);
  if (!r) {
    r = { map: null, checkAt: 0, pending: null };
    try { r.checkAt = fs.statSync(file).mtimeMs + ROUTES_MAX_AGE; r.map = parseRoutes(fs.readFileSync(file, 'utf8')); } catch { r.checkAt = 0; }
    routeCache.set(code, r);
  }
  if (Date.now() >= r.checkAt && !r.pending) {
    r.pending = fetchRoutes(code, file)
      .then(m => { r.map = m; r.checkAt = Date.now() + ROUTES_MAX_AGE; })
      .catch(e => { r.checkAt = Date.now() + ROUTES_RETRY_MS; console.error(`Jadwal ${code} gagal diunduh:`, e.message); })
      .finally(() => { r.pending = null; });
  }
  if (!r.map && r.pending) await r.pending;
  return r.map || new Map();
}
async function mapLimit(items, n, fn) {
  const out = []; let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k]); } }));
  return out;
}

/* ---------------- OpenSky ---------------- */
let states = { time: 0, list: [], body: null, countries: null, stale: false };
let statesNext = 0, statesPending = null, statesError = null; // statesNext = paling cepat boleh menghubungi OpenSky lagi
async function fetchStates() {
  let left = NaN;
  try {
    const res = await fetch('https://opensky-network.org/api/states/all', { headers: { 'User-Agent': 'route-student-project' }, signal: AbortSignal.timeout(25000) });
    left = parseInt(res.headers.get('x-rate-limit-remaining'), 10);
    if (!res.ok) throw new Error('OpenSky HTTP ' + res.status);
    const json = await res.json();
    const list = (json.states || []).filter(s => s[5] != null && s[6] != null && !s[8]); // ada posisi & sedang terbang
    if (!list.length) throw new Error('OpenSky mengirim data kosong');
    states = { time: json.time, list, body: null, countries: null, stale: false };
    statesError = null;
  } catch (e) {
    statesError = e;
    if (!states.stale) { states.stale = true; states.body = null; }
    console.error('OpenSky gagal:', e.message);
  }
  statesNext = Date.now() + (left < LOW_CREDITS ? STATES_SLOW_MS : STATES_MS);
}
// Gagal pun menunggu jeda yang sama; sementara itu data terakhir tetap dikirim (stale: true)
async function getStates() {
  if (Date.now() >= statesNext) await (statesPending ||= fetchStates().finally(() => { statesPending = null; }));
  if (!states.list.length) throw statesError || new Error('OpenSky tidak tersedia');
  return states;
}
// rute maskapai yang sudah siap; yang belum diunduh di latar, lalu ikut di pembaruan berikutnya
const routeReady = new Map();
let warming = false;
function warmRoutes(codes) {
  if (warming) return;
  warming = true;
  let changed = codes.some(c => !routeReady.has(c));
  mapLimit(codes, 6, async c => {
    const m = await airlineRoutes(c);
    if (routeReady.get(c) !== m && (m.size || routeReady.get(c)?.size)) changed = true;
    routeReady.set(c, m);
  }).finally(() => { warming = false; if (changed) states.body = null; });
}

// Seluruh dunia: 90% pesawat yang sedang terbang (sampel stabil per kode hex) + rute dari jadwal
async function overviewBody() {
  const st = await getStates();
  if (st.body) return st.body;
  const [airlines, airports, aircraft] = await Promise.all([loadAirlines(), loadAirports(), loadAircraft()]);
  const byCountry = {};
  for (const s of st.list) byCountry[s[2]] = (byCountry[s[2]] || 0) + 1;
  const top = Object.entries(byCountry).sort((a, b) => b[1] - a[1]).slice(0, 8);
  const codes = new Set(), names = {}, iata = {}, types = {}, used = {};
  const row = s => {
    const cs = (s[1] || '').trim(), m = CS_RE.exec(cs), code = m && airlines.has(m[1]) ? m[1] : '';
    let from = '', to = '';
    if (code) {
      codes.add(code); names[code] = airlines.get(code).name;
      if (airlines.get(code).iata) iata[code] = airlines.get(code).iata;
      const r = routeReady.get(code)?.get(cs);
      if (r) {
        const legs = r.split('-'), a = legs[0], b = legs[legs.length - 1];
        if (airports.has(a) && airports.has(b) && a !== b) { from = a; to = b; used[a] = used[b] = 1; }
      }
    }
    const ac = aircraft.map.get(s[0]) || ['', ''];
    if (ac[1]) types[ac[1]] = aircraft.descs.get(ac[1]) || ac[1];
    // [callsign, hex, lat, lng, alt m, km/j, arah, kode maskapai, tipe, registrasi, asal, tujuan, negara registrasi]
    return [cs, s[0], +s[6].toFixed(3), +s[5].toFixed(3), Math.round(s[7] ?? s[13] ?? 0), Math.round((s[9] || 0) * 3.6), Math.round(s[10] || 0), code, ac[1], ac[0], from, to, s[2]];
  };
  const planes = st.list.filter(s => keep(s[0])).map(row);
  const rest = st.list.filter(s => !keep(s[0])).map(row); // tidak digambar di globe, tapi tetap bisa dicari per nomor penerbangan
  const routesLoading = [...codes].some(c => !routeReady.has(c));
  warmRoutes([...codes]);
  const ap = {};
  for (const k of Object.keys(used)) { const a = airports.get(k); ap[k] = [a.name, a.city, a.iata, +a.lat.toFixed(3), +a.lng.toFixed(3)]; }
  st.body = JSON.stringify({ time: st.time, count: st.list.length, stale: st.stale, top, planes, rest, airports: ap, airlines: names, iata, types, routesLoading });
  return st.body;
}

// penerbangan komersial = callsign "ABC123" dengan ABC kode ICAO maskapai yang dikenal
const CS_RE = /^([A-Z]{3})(\d[0-9A-Z]{0,4})$/;
async function commercial(st) {
  const airlines = await loadAirlines();
  return st.list.filter(s => { const m = CS_RE.exec((s[1] || '').trim()); return m && airlines.has(m[1]); });
}
async function countriesBody() {
  const st = await getStates();
  if (st.countries) return st.countries;
  const count = {};
  for (const s of await commercial(st)) count[s[2]] = (count[s[2]] || 0) + 1;
  st.countries = JSON.stringify({ time: st.time, countries: Object.entries(count).sort((a, b) => b[1] - a[1]) });
  return st.countries;
}
// sampel 90% yang stabil antar-refresh (berdasarkan kode hex)
const keep = hex => (parseInt(hex.slice(-3), 16) % 100) < SHOW_RATIO * 100;

async function countryBody(country) {
  const st = await getStates();
  const [airlines, airports, aircraft] = await Promise.all([loadAirlines(), loadAirports(), loadAircraft()]);
  const all = (await commercial(st)).filter(s => s[2] === country);
  const shown = all.filter(s => keep(s[0]));
  const codes = [...new Set(shown.map(s => s[1].trim().slice(0, 3)))];
  const routeMaps = new Map(codes.map((c, i) => [c, null]));
  const loaded = await mapLimit(codes, 8, airlineRoutes);
  codes.forEach((c, i) => routeMaps.set(c, loaded[i]));

  const usedAirports = {}, airlineCount = {}, typeCount = {};
  const flights = shown.map(s => {
    const cs = s[1].trim(), code = cs.slice(0, 3);
    const ac = aircraft.map.get(s[0]) || ['', ''];
    let from = '', to = '';
    const r = routeMaps.get(code)?.get(cs);
    if (r) {
      const legs = r.split('-');
      const a = legs[0], b = legs[legs.length - 1];
      if (airports.has(a) && airports.has(b) && a !== b) { from = a; to = b; usedAirports[a] = 1; usedAirports[b] = 1; }
    }
    airlineCount[code] = (airlineCount[code] || 0) + 1;
    if (ac[1]) typeCount[ac[1]] = (typeCount[ac[1]] || 0) + 1;
    // [callsign, hex, lat, lng, alt m, km/j, arah, kode maskapai, tipe, registrasi, asal, tujuan]
    return [cs, s[0], +s[6].toFixed(3), +s[5].toFixed(3), Math.round(s[7] ?? s[13] ?? 0), Math.round((s[9] || 0) * 3.6), Math.round(s[10] || 0), code, ac[1], ac[0], from, to];
  });
  const ap = {};
  for (const k of Object.keys(usedAirports)) { const a = airports.get(k); ap[k] = [a.name, a.city, a.iata, +a.lat.toFixed(3), +a.lng.toFixed(3)]; }
  return JSON.stringify({
    time: st.time, country, total: all.length, shown: shown.length,
    airlines: Object.entries(airlineCount).sort((a, b) => b[1] - a[1]).map(([c, n]) => [c, airlines.get(c)?.name || c, n]),
    types: Object.entries(typeCount).sort((a, b) => b[1] - a[1]).map(([t, n]) => [t, aircraft.descs.get(t) || t, n]),
    airports: ap, flights,
  });
}

/* ---------------- Jam take off satu pesawat ---------------- */
// Jejak OpenSky (4 kredit) diambil hanya saat pesawat diklik. Titik pertamanya dipakai sebagai jam take off
// kalau masih rendah & dekat bandara; kalau tidak (jangkauan ADS-B baru mulai di udara), jamnya dihitung mundur dari jarak.
const flightCache = new Map();
async function fetchTrack(hex) {
  const res = await fetch(`https://opensky-network.org/api/tracks/all?icao24=${hex}&time=0`, { headers: { 'User-Agent': 'route-student-project' }, signal: AbortSignal.timeout(15000) });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error('OpenSky HTTP ' + res.status);
  return res.json();
}
async function flightBody(hex, cs) {
  const key = hex + '|' + cs, hit = flightCache.get(key);
  if (hit && Date.now() < hit.until) return hit.body;
  const airports = await loadAirports(), m = CS_RE.exec(cs);
  const legs = ((m && (await airlineRoutes(m[1])).get(cs)) || '').split('-').filter(k => airports.has(k));
  let track = null, failed = false;
  try { track = await fetchTrack(hex); } catch (e) { failed = true; console.error('Jejak pesawat gagal:', e.message); }
  const first = (track?.path || []).find(p => !p[5] && p[1] != null && p[2] != null);

  let from = '', to = '', takeoff = null, recorded = false;
  if (first) {
    const pt = { lat: first[1], lng: first[2] }, agl = a => (first[3] || 0) - a.elev;
    const near = (keys, km, maxAgl) => {
      let best = '', bd = km;
      for (const k of keys) { const a = airports.get(k), d = kmBetween(pt, a); if (d < bd && agl(a) < maxAgl) { bd = d; best = k; } }
      return best;
    };
    from = near(legs, 30, 1500) || near([...airports].filter(([, a]) => a.iata).map(([k]) => k), 10, 900);
    if (from) { recorded = true; takeoff = first[0] - Math.max(0, agl(airports.get(from))) / 8; } // naik ±8 m/detik
  }
  if (from) {
    // bandara asal sudah pasti: tujuannya persinggahan berikutnya di jadwal (kosong kalau jadwalnya tidak cocok)
    const i = legs.indexOf(from);
    to = i >= 0 ? legs[i + 1] || '' : '';
  } else if (legs.length > 1 && legs[0] !== legs[legs.length - 1]) {
    from = legs[0]; to = legs[legs.length - 1];
    if (first) takeoff = first[0] - kmBetween(airports.get(from), { lat: first[1], lng: first[2] }) / 650 * 3600;
  }
  const ap = k => { const a = airports.get(k); return a ? [a.name, a.city, a.iata, +a.lat.toFixed(3), +a.lng.toFixed(3), a.tz] : null; };
  const body = JSON.stringify({ hex, cs, from, to, A: ap(from), B: ap(to), takeoff: takeoff && Math.round(takeoff) * 1000, recorded });
  if (flightCache.size > 500) flightCache.clear();
  flightCache.set(key, { until: Date.now() + (failed ? 1 : 20) * 60000, body });
  return body;
}

/* ---------------- Kapal live (Open Waters AIS) ---------------- */
// Tanpa token: peta ubin zoom 3 untuk seluruh dunia (dijarangkan), lalu kotak 10°×10° (batas anonim 100 °²)
// untuk data penuh di Indonesia & sekitarnya.
const AIS = 'https://ais.openwaters.io/v1';
const AIS_MS = 3 * 60 * 1000, TILE_Z = 3;
const ID_BOXES = [-11, -1].flatMap(lat => [95, 105, 115, 125, 135].map(lng => `${lat},${lng},${lat + 10},${lng + 10}`));
async function aisFetch(p) {
  const res = await fetch(AIS + p, { headers: { 'User-Agent': 'route-student-project/1.0' }, signal: AbortSignal.timeout(45000) });
  if (!res.ok) throw new Error('Open Waters HTTP ' + res.status);
  return res;
}

// pembaca kecil format Mapbox Vector Tile (protobuf), cukup untuk lapisan titik
function* pbFields(b) {
  let i = 0;
  const varint = () => { let n = 0, m = 1, c; do { c = b[i++]; n += (c & 127) * m; m *= 128; } while (c > 127); return n; };
  while (i < b.length) {
    const k = varint(), f = Math.floor(k / 8), w = k % 8;
    if (w === 0) yield [f, varint()];
    else if (w === 2) { const n = varint(); yield [f, b.subarray(i, i + n)]; i += n; }
    else { const n = w === 5 ? 4 : 8; yield [f, b.subarray(i, i + n)]; i += n; }
  }
}
function pbPacked(b) {
  const out = []; let n = 0, m = 1;
  for (const c of b) { n += (c & 127) * m; if (c > 127) m *= 128; else { out.push(n); n = 0; m = 1; } }
  return out;
}
const zigzag = n => (n % 2 ? -(n + 1) / 2 : n / 2);
function pbValue(b) {
  for (const [f, v] of pbFields(b)) {
    if (f === 1) return v.toString('utf8');
    if (f === 2) return v.readFloatLE(0);
    if (f === 3) return v.readDoubleLE(0);
    if (f === 6) return zigzag(v);
    if (f === 7) return !!v;
    return v;
  }
}
function decodeTile(buf, z, x, y) {
  const out = [], size = 2 ** z;
  for (const [f, layer] of pbFields(buf)) {
    if (f !== 3) continue;
    const keys = [], values = [], features = []; let extent = 4096;
    for (const [g, v] of pbFields(layer)) {
      if (g === 2) features.push(v); else if (g === 3) keys.push(v.toString('utf8'));
      else if (g === 4) values.push(pbValue(v)); else if (g === 5) extent = v;
    }
    for (const ft of features) {
      const p = {}; let geom = null;
      for (const [g, v] of pbFields(ft)) {
        if (g === 2) { const t = pbPacked(v); for (let i = 0; i < t.length; i += 2) p[keys[t[i]]] = values[t[i + 1]]; }
        if (g === 4) geom = pbPacked(v);
      }
      if (!geom) continue;
      const px = zigzag(geom[1]) / extent, py = zigzag(geom[2]) / extent;
      if (px < 0 || px >= 1 || py < 0 || py >= 1) continue; // titik di tepi milik ubin sebelah
      p.lng = (x + px) / size * 360 - 180;
      p.lat = Math.atan(Math.sinh(Math.PI * (1 - 2 * (y + py) / size))) * 180 / Math.PI;
      out.push(p);
    }
  }
  return out;
}

let shipsCache = { at: 0, body: null }, shipsPending = null;
// jejak semua kapal direkam sendiri dari tiap pembaruan (tanpa permintaan tambahan)
const TRAIL_MS = 2 * 60 * 60 * 1000, TRAIL_GAP = 15 * 60 * 1000;
const trails = new Map(); // mmsi → [[waktu, lat, lng], ...]
function trailOf(mmsi, at, lat, lng) {
  let t = (trails.get(mmsi) || []).filter(p => at - p[0] <= TRAIL_MS);
  const last = t[t.length - 1];
  if (last && at - last[0] > TRAIL_GAP) t = []; // lama tak terdengar: jangan tarik garis lurus melintasi daratan
  if (!t.length || (at > t[t.length - 1][0] && Math.hypot(lat - t[t.length - 1][1], lng - t[t.length - 1][2]) > 0.0005)) t.push([at, lat, lng]);
  trails.set(mmsi, t);
  return t.length > 1 ? t.flatMap(p => [p[1], p[2]]) : 0;
}
async function buildShips() {
  const now = Date.now(), map = new Map();
  let ok = 0, failed = 0;
  const add = (mmsi, p, lat, lng, at) => {
    if (!mmsi || p.type === 35) return; // kapal militer tidak ditampilkan
    const sog = p.sog < 60 ? p.sog : null, dir = p.hdg ?? (p.heading < 360 ? p.heading : p.cog < 360 ? p.cog : 0);
    // [mmsi, nama, lat, lng, knot, arah, kode tipe AIS, waktu posisi, bendera], lalu jejak ditambahkan di akhir
    map.set(mmsi, [mmsi, String(p.name || '').trim(), +lat.toFixed(4), +lng.toFixed(4), sog, Math.round(dir), p.type || 0, at, p.flag || '']);
  };
  const n = 2 ** TILE_Z;
  const tiles = Array.from({ length: n * n }, (_, i) => [i % n, Math.floor(i / n)]);
  await mapLimit(tiles, 6, async ([x, y]) => {
    try {
      const buf = Buffer.from(await (await aisFetch(`/vessels/tiles/${TILE_Z}/${x}/${y}?kind=vessel&max_age=1h`)).arrayBuffer());
      for (const p of decodeTile(buf, TILE_Z, x, y)) add(p.mmsi, p, p.lat, p.lng, now - (p.age_s || 0) * 1000);
      ok++;
    } catch { failed++; }
  });
  await mapLimit(ID_BOXES, 3, async box => {
    try {
      const geo = await (await aisFetch(`/vessels?bbox=${box}&kind=vessel&max_age=1h`)).json();
      for (const f of geo.features || []) add(f.properties.mmsi, f.properties, f.geometry.coordinates[1], f.geometry.coordinates[0], Date.parse(f.properties.seen) || now);
      ok++;
    } catch { failed++; }
  });
  if (failed) console.error(`Open Waters: ${failed} dari ${ok + failed} permintaan gagal`);
  if (!map.size) throw new Error('Data kapal Open Waters tidak tersedia');
  const ships = [...map.values()].map(r => [...r, trailOf(r[0], r[7], r[2], r[3])]);
  shipsCache = { at: now, body: JSON.stringify({ time: now, ships }) };
  return shipsCache.body;
}
function shipsBody() {
  if (shipsCache.body && Date.now() - shipsCache.at < AIS_MS) return shipsCache.body;
  return (shipsPending ||= buildShips().finally(() => { shipsPending = null; }));
}

// cari kapal menurut awalan nama (Open Waters, maks 50 hasil), untuk melengkapi data dunia yang dijarangkan
const searchCache = new Map();
async function shipSearchBody(q) {
  const hit = searchCache.get(q);
  if (hit && Date.now() - hit.at < AIS_MS) return hit.body;
  const geo = await (await aisFetch(`/vessels?q=${encodeURIComponent(q)}&kind=vessel&max_age=24h`)).json();
  const ships = [];
  for (const f of geo.features || []) {
    const p = f.properties, c = f.geometry?.coordinates;
    if (!c || p.type === 35) continue;
    const sog = p.sog < 60 ? p.sog : null, dir = p.heading < 360 ? p.heading : p.cog < 360 ? p.cog : 0;
    ships.push([p.mmsi, String(p.name || '').trim(), +c[1].toFixed(4), +c[0].toFixed(4), sog, Math.round(dir), p.type || 0, Date.parse(p.seen) || Date.now(), p.flag || '', 0]);
  }
  const body = JSON.stringify({ q, ships });
  if (searchCache.size > 100) searchCache.clear();
  searchCache.set(q, { at: Date.now(), body });
  return body;
}

// detail + jejak 24 jam satu kapal, diambil saat diklik
const shipInfo = new Map();
async function shipBody(mmsi) {
  const hit = shipInfo.get(mmsi);
  if (hit && Date.now() - hit.at < 60000) return hit.body;
  const [info, track] = await Promise.all([`/vessels/${mmsi}`, `/vessels/${mmsi}/track`].map(async p => (await aisFetch(p)).json()));
  const g = track.geometry, pts = g?.type === 'LineString' ? g.coordinates : [];
  const breaks = new Set(track.properties?.breaks || []), segments = [];
  pts.forEach(([lng, lat], i) => {
    if (!i || breaks.has(i)) segments.push([]);
    segments[segments.length - 1].push(+lat.toFixed(5), +lng.toFixed(5));
  });
  const p = info.properties || {};
  const body = JSON.stringify({
    mmsi, destination: p.destination || '', near: p.near || '', since: track.properties?.times?.[0] || null,
    credit: Object.values({ ...info.attribution, ...track.attribution }),
    segments: segments.filter(s => s.length >= 4),
  });
  if (shipInfo.size > 200) shipInfo.clear();
  shipInfo.set(mmsi, { at: Date.now(), body });
  return body;
}

/* ---------------- Cuaca per negara: ibukota daerah + bandara terdekat ---------------- */
// GeoNames (CC BY 4.0): kota ≥5.000 jiwa, kode PPLA = ibu kota provinsi/prefektur/negara bagian, PPLC = ibu kota negara.
const GEONAMES = 'https://download.geonames.org/export/dump';

// zip GeoNames berisi satu file; ukuran ada di data descriptor, jadi inflate sampai habis
function unzipSingle(buf) {
  if (buf.readUInt32LE(0) !== 0x04034b50) throw new Error('bukan file zip');
  const start = 30 + buf.readUInt16LE(26) + buf.readUInt16LE(28);
  return zlib.inflateRawSync(buf.subarray(start), { finishFlush: zlib.constants.Z_SYNC_FLUSH }).toString('utf8');
}

const loadCapitals = once(async () => {
  const [zip, a1txt] = await Promise.all([
    download(`${GEONAMES}/cities5000.zip`, path.join(CACHE_DIR, 'cities5000.zip'), { binary: true }),
    download(`${GEONAMES}/admin1CodesASCII.txt`, path.join(CACHE_DIR, 'admin1CodesASCII.txt')),
  ]);
  const admin1 = new Map();
  for (const line of a1txt.split('\n')) { const f = line.split('\t'); if (f[1]) admin1.set(f[0], f[1]); }
  const best = new Map(); // "CC.admin1" → kota terpilih
  for (const line of unzipSingle(zip).split('\n')) {
    const f = line.split('\t');
    const code = f[7];
    if (code !== 'PPLA' && code !== 'PPLC') continue;
    const cc = f[8], key = cc + '.' + f[10];
    const c = { name: f[2].replace(/-shi$/, ''), region: admin1.get(key) || f[2], lat: +f[4], lng: +f[5], pop: +f[14] || 0, national: code === 'PPLC' };
    const old = best.get(key);
    // satu ibukota per daerah: ibu kota negara menang, lalu yang penduduknya terbanyak
    if (!old || (c.national && !old.national) || (c.national === old.national && c.pop > old.pop)) best.set(key, c);
  }
  const byCountry = new Map();
  for (const [key, c] of best) {
    const cc = key.slice(0, 2);
    if (!byCountry.has(cc)) byCountry.set(cc, []);
    byCountry.get(cc).push(c);
  }
  return byCountry;
});

// bandara komersial = punya rute terjadwal di OpenFlights routes.dat
const loadAirportsByCountry = once(async () => {
  const [ctxt, rtxt, airports] = await Promise.all([
    download('https://raw.githubusercontent.com/jpatokal/openflights/master/data/countries.dat', path.join(CACHE_DIR, 'countries.dat')),
    download('https://raw.githubusercontent.com/jpatokal/openflights/master/data/routes.dat', path.join(CACHE_DIR, 'routes.dat')),
    loadAirports(),
  ]);
  const iso = new Map();
  for (const line of ctxt.split(/\r?\n/)) { const f = parseCsvLine(line); if (f[1] && f[1] !== '\\N') iso.set(f[0], f[1]); }
  const routes = new Map();
  for (const line of rtxt.split(/\r?\n/)) {
    const f = line.split(',');
    for (const k of [f[2], f[4]]) if (k) routes.set(k, (routes.get(k) || 0) + 1);
  }
  const out = new Map();
  for (const [icao, a] of airports) {
    const n = (a.iata && routes.get(a.iata)) || routes.get(icao) || 0;
    const cc = iso.get(a.country);
    if (!n || !cc) continue;
    if (!out.has(cc)) out.set(cc, []);
    out.get(cc).push({ icao, iata: a.iata, name: a.name, city: a.city, lat: a.lat, lng: a.lng, routes: n });
  }
  return out;
});

const kmBetween = (a, b) => {
  const r = Math.PI / 180, dLa = (b.lat - a.lat) * r, dLo = (b.lng - a.lng) * r;
  const h = Math.sin(dLa / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLo / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
};

let wxCountriesCache = null;
async function wxCountriesBody() {
  if (wxCountriesCache) return wxCountriesCache;
  const caps = await loadCapitals();
  const list = [...caps].map(([cc, l]) => [cc, l.length]).filter(([, n]) => n > 1).sort((a, b) => a[0].localeCompare(b[0]));
  return (wxCountriesCache = JSON.stringify({ countries: list }));
}

async function wxCountryBody(cc) {
  const [caps, aps] = await Promise.all([loadCapitals(), loadAirportsByCountry()]);
  const list = caps.get(cc);
  if (!list) return null;
  const airports = aps.get(cc) || [];
  const regions = list.map(c => {
    // bandara komersial terdekat (maks 250 km); bandara yang rutenya banyak sedikit diutamakan
    let ap = null, best = Infinity;
    for (const a of airports) {
      const d = kmBetween(c, a);
      if (d > 250) continue;
      const score = d - 8 * Math.log(a.routes);
      if (score < best) { best = score; ap = { ...a, km: Math.round(d) }; }
    }
    return { name: c.name, region: c.region, lat: +c.lat.toFixed(4), lng: +c.lng.toFixed(4), national: c.national,
      airport: ap && { iata: ap.iata, icao: ap.icao, name: ap.name, city: ap.city, lat: +ap.lat.toFixed(4), lng: +ap.lng.toFixed(4), km: ap.km, routes: ap.routes } };
  }).sort((a, b) => (b.national - a.national) || a.region.localeCompare(b.region));
  return JSON.stringify({ cc, regions });
}

/* ---------------- Batas wilayah ---------------- */
// Garis batas dikirim ke browser sebagai cincin datar [lng, lat, lng, lat, ...] yang sudah disederhanakan.
fs.mkdirSync(path.join(CACHE_DIR, 'adm1'), { recursive: true });

// Douglas-Peucker (koordinat derajat; cukup untuk garis tampilan)
function simplify(pts, tol) {
  if (pts.length < 4) return pts;
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]], t2 = tol * tol;
  while (stack.length) {
    const [a, b] = stack.pop();
    const [ax, ay] = pts[a], [bx, by] = pts[b], dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
    let best = -1, bi = -1;
    for (let i = a + 1; i < b; i++) {
      const [px, py] = pts[i];
      let t = L ? ((px - ax) * dx + (py - ay) * dy) / L : 0; t = Math.max(0, Math.min(1, t));
      const ex = ax + t * dx - px, ey = ay + t * dy - py, d = ex * ex + ey * ey;
      if (d > best) { best = d; bi = i; }
    }
    if (best > t2) { keep[bi] = 1; stack.push([a, bi], [bi, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}
function geoToRings(geo, tol, minPts = 4) {
  const rings = [];
  const addPoly = poly => poly.forEach(ring => {
    const r = simplify(ring, tol);
    if (r.length >= minPts) rings.push(r.flatMap(([x, y]) => [+x.toFixed(3), +y.toFixed(3)]));
  });
  for (const f of geo.features || []) {
    const g = f.geometry; if (!g) continue;
    if (g.type === 'Polygon') addPoly(g.coordinates);
    else if (g.type === 'MultiPolygon') g.coordinates.forEach(addPoly);
  }
  return rings;
}

// titik tengah (berbobot luas) dan luas satu cincin datar, dalam derajat
function ringCenter(r) {
  let a = 0, x = 0, y = 0;
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
    const k = r[j] * r[i + 1] - r[i] * r[j + 1];
    a += k; x += (r[j] + r[i]) * k; y += (r[j + 1] + r[i + 1]) * k;
  }
  if (!a) return null;
  const lat = y / (3 * a);
  return { lng: x / (3 * a), lat, area: Math.abs(a / 2) * Math.cos(lat * Math.PI / 180) };
}
// label negara: [kode ISO, nama, [lng, lat, lebar°, ...]]. Titik pertama posisi utama dari Natural Earth,
// sisanya pulau/wilayah besar lain untuk dipakai saat posisi utama di luar layar.
const LABEL_MAIN = { ID: [114, -0.8] }; // bawaannya di Sumatra; Kalimantan lebih tengah
function countryLabels(geo) {
  return geo.features.map(f => {
    const p = f.properties, cc = p.ISO_A2_EH || p.ISO_A2;
    const parts = geoToRings({ features: [f] }, 0.04).map(ringCenter).filter(Boolean).sort((a, b) => b.area - a.area);
    const main = LABEL_MAIN[cc] || [p.LABEL_X, p.LABEL_Y], size = a => +Math.sqrt(a).toFixed(2);
    const pts = [+main[0].toFixed(2), +main[1].toFixed(2), size(parts[0]?.area || 0)];
    for (const c of parts.slice(0, 8)) if (c.area > 2 && Math.hypot(c.lng - main[0], c.lat - main[1]) > 4) pts.push(+c.lng.toFixed(2), +c.lat.toFixed(2), size(c.area));
    return [/^[A-Z]{2}$/.test(cc) ? cc : '', p.NAME_ID || p.NAME, pts];
  });
}

let bordersCache = null;
async function bordersBody() {
  if (bordersCache) return bordersCache;
  const txt = await download('https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_admin_0_countries.geojson', path.join(CACHE_DIR, 'ne_50m_admin_0_countries.geojson'));
  const geo = JSON.parse(txt);
  return (bordersCache = JSON.stringify({ rings: geoToRings(geo, 0.04), labels: countryLabels(geo) }));
}

const loadIso3 = once(async () => {
  const txt = await download(`${GEONAMES}/countryInfo.txt`, path.join(CACHE_DIR, 'countryInfo.txt'));
  const m = new Map();
  for (const line of txt.split('\n')) { if (line[0] === '#') continue; const f = line.split('\t'); if (f[1]) m.set(f[0], f[1]); }
  return m;
});
// geoBoundaries (gbOpen, data terbuka OSM/pemerintah): batas provinsi per negara, disimpan di .cache/adm1/
const adm1Pending = new Map();
async function adm1Body(cc) {
  const iso3 = (await loadIso3()).get(cc);
  if (!iso3) return JSON.stringify({ cc, rings: [] });
  const file = path.join(CACHE_DIR, 'adm1', iso3 + '.json');
  if (fs.existsSync(file)) return fs.readFileSync(file, 'utf8');
  if (adm1Pending.has(iso3)) return adm1Pending.get(iso3);
  const p = (async () => {
    const meta = await fetch(`https://www.geoboundaries.org/api/current/gbOpen/${iso3}/ADM1/`, { headers: { 'User-Agent': 'route-student-project' }, signal: AbortSignal.timeout(30000) });
    let body;
    if (!meta.ok) body = JSON.stringify({ cc, rings: [], source: null });
    else {
      const m = await meta.json();
      const res = await fetch(m.simplifiedGeometryGeoJSON || m.gjDownloadURL, { headers: { 'User-Agent': 'route-student-project' }, signal: AbortSignal.timeout(90000) });
      if (!res.ok) throw new Error('geoBoundaries HTTP ' + res.status);
      const rings = geoToRings(await res.json(), 0.01);
      body = JSON.stringify({ cc, rings, source: m.boundarySource || null, license: m.boundaryLicense || null, unit: m.boundaryCanonical || null });
    }
    fs.writeFileSync(file, body);
    return body;
  })().finally(() => adm1Pending.delete(iso3));
  adm1Pending.set(iso3, p);
  return p;
}

/* ---------------- HTTP ---------------- */
function sendJson(res, status, body) {
  res.writeHead(status, { 'Content-Type': MIME['.json'], 'Cache-Control': 'no-store' });
  res.end(typeof body === 'string' ? body : JSON.stringify(body));
}
http.createServer(async (req, res) => {
  let url, pathname;
  try { url = new URL(req.url, 'http://localhost'); pathname = decodeURIComponent(url.pathname); }
  catch { res.writeHead(400); return res.end('Bad request'); }
  try {
    if (url.pathname === '/api/opensky') return sendJson(res, 200, await overviewBody());
    if (url.pathname === '/api/ships') return sendJson(res, 200, await shipsBody());
    if (url.pathname === '/api/ship-search') {
      const q = (url.searchParams.get('q') || '').toUpperCase();
      if (!/^[A-Z0-9][A-Z0-9 .-]{1,19}$/.test(q)) return sendJson(res, 400, { error: 'parameter q (2–20 huruf/angka) wajib diisi' });
      return sendJson(res, 200, await shipSearchBody(q));
    }
    if (url.pathname === '/api/ship') {
      const mmsi = url.searchParams.get('mmsi') || '';
      if (!/^\d{9}$/.test(mmsi)) return sendJson(res, 400, { error: 'parameter mmsi (9 angka) wajib diisi' });
      return sendJson(res, 200, await shipBody(mmsi));
    }
    if (url.pathname === '/api/countries') return sendJson(res, 200, await countriesBody());
    if (url.pathname === '/api/country') {
      const c = url.searchParams.get('c');
      if (!c) return sendJson(res, 400, { error: 'parameter c (negara) wajib diisi' });
      return sendJson(res, 200, await countryBody(c));
    }
    if (url.pathname === '/api/flight') {
      const hex = url.searchParams.get('hex') || '', cs = url.searchParams.get('cs') || '';
      if (!/^[0-9a-f]{6}$/.test(hex) || !/^[A-Z0-9]{0,8}$/.test(cs)) return sendJson(res, 400, { error: 'parameter hex (6 digit) dan cs (callsign) wajib benar' });
      return sendJson(res, 200, await flightBody(hex, cs));
    }
    if (url.pathname === '/api/borders') return sendJson(res, 200, await bordersBody());
    if (url.pathname === '/api/adm1') {
      const cc = (url.searchParams.get('cc') || '').toUpperCase();
      if (!/^[A-Z]{2}$/.test(cc)) return sendJson(res, 400, { error: 'parameter cc (kode negara 2 huruf) wajib diisi' });
      return sendJson(res, 200, await adm1Body(cc));
    }
    if (url.pathname === '/api/wx-countries') return sendJson(res, 200, await wxCountriesBody());
    if (url.pathname === '/api/wx-country') {
      const cc = (url.searchParams.get('cc') || '').toUpperCase();
      if (!/^[A-Z]{2}$/.test(cc)) return sendJson(res, 400, { error: 'parameter cc (kode negara 2 huruf) wajib diisi' });
      const body = await wxCountryBody(cc);
      return body ? sendJson(res, 200, body) : sendJson(res, 404, { error: 'negara tidak ditemukan' });
    }
  } catch (e) {
    console.error(e);
    return sendJson(res, 502, { error: String(e.message || e) });
  }
  // hanya halaman, css/, dan js/ yang boleh dibuka browser (bukan .git, .cache, server.js, dll.)
  const file = path.join(ROOT, pathname === '/' ? 'index.html' : pathname);
  const allowed = file === path.join(ROOT, 'index.html') || ['css', 'js'].some(d => file.startsWith(path.join(ROOT, d) + path.sep));
  if (!allowed || pathname.includes('\0')) { res.writeHead(404); return res.end('Not found'); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(data);
  });
}).listen(PORT, '127.0.0.1', () => {
  console.log(`Route berjalan di http://localhost:${PORT}`);
  const record = () => Promise.resolve(shipsBody()).catch(e => console.error('Gagal memuat data kapal:', e.message));
  record(); setInterval(record, AIS_MS + 1000);
  // siapkan dataset di latar supaya pencarian pertama tidak lama
  Promise.all([loadAirlines(), loadAirports(), loadAircraft()])
    .then(([a, b, c]) => console.log(`Dataset siap: ${a.size} maskapai, ${b.size} bandara, ${c.map.size} pesawat`))
    .catch(e => console.error('Gagal memuat dataset:', e.message));
  Promise.all([loadCapitals(), loadAirportsByCountry()])
    .then(([c, a]) => console.log(`Dataset cuaca siap: ${c.size} negara, bandara komersial di ${a.size} negara`))
    .catch(e => console.error('Gagal memuat dataset cuaca:', e.message));
});
