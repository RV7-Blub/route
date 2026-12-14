// Route: server statis + proxy kecil untuk data terbuka.
// - OpenSky Network : posisi pesawat live (OpenSky menolak fetch langsung dari browser karena CORS)
// - VRS standing-data (CC0) : nama maskapai + rute per callsign
// - OpenFlights (ODbL) : koordinat bandara
// - tar1090-db : tipe & registrasi pesawat per kode hex ICAO
// Dataset diunduh sekali lalu disimpan di folder .cache/.
// Jalankan: node server.js  → buka http://localhost:5200
const http = require('http');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const PORT = process.env.PORT || 5200;
const ROOT = __dirname;
const CACHE_DIR = path.join(ROOT, '.cache');
const STATES_MS = 90 * 1000; // anonim OpenSky ±400 kredit/hari, jadi jangan sering-sering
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
async function download(url, file, { binary = false, optional = false } = {}) {
  if (fs.existsSync(file)) return binary ? fs.readFileSync(file) : fs.readFileSync(file, 'utf8');
  const res = await fetch(url, { headers: { 'User-Agent': 'route-student-project' }, signal: AbortSignal.timeout(90000) });
  if (res.status === 404 && optional) { fs.writeFileSync(file, ''); return binary ? Buffer.alloc(0) : ''; }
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
    if (icao && icao !== '\\N') map.set(icao, { name: f[1], city: f[2], country: f[3], iata: f[4] === '\\N' ? '' : f[4], lat: +f[6], lng: +f[7] });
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

const routeCache = new Map(); // kode maskapai → Map(callsign → "ICAO-ICAO")
async function airlineRoutes(code) {
  if (routeCache.has(code)) return routeCache.get(code);
  const p = (async () => {
    const file = path.join(CACHE_DIR, 'routes', code + '.csv');
    let txt = '';
    try { txt = await download(`${VRS}/routes/schema-01/${code[0]}/${code}-all.csv`, file, { optional: true }); } catch { txt = ''; }
    const m = new Map();
    for (const line of txt.replace(/^﻿/, '').split(/\r?\n/).slice(1)) {
      const f = line.split(',');
      if (f[0] && f[4]) m.set(f[0], f[4]);
    }
    return m;
  })();
  routeCache.set(code, p);
  return p;
}
async function mapLimit(items, n, fn) {
  const out = []; let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k]); } }));
  return out;
}

/* ---------------- OpenSky ---------------- */
let states = { at: 0, time: 0, list: [], body: null };
async function getStates() {
  if (states.list.length && Date.now() - states.at < STATES_MS) return states;
  const res = await fetch('https://opensky-network.org/api/states/all', { headers: { 'User-Agent': 'route-student-project' }, signal: AbortSignal.timeout(25000) });
  if (!res.ok) throw new Error('OpenSky HTTP ' + res.status);
  const json = await res.json();
  const list = (json.states || []).filter(s => s[5] != null && s[6] != null && !s[8]); // ada posisi & sedang terbang
  states = { at: Date.now(), time: json.time, list, body: null, countries: null };
  return states;
}
async function overviewBody() {
  const st = await getStates();
  if (st.body) return st.body;
  const byCountry = {};
  for (const s of st.list) byCountry[s[2]] = (byCountry[s[2]] || 0) + 1;
  const top = Object.entries(byCountry).sort((a, b) => b[1] - a[1]).slice(0, 8);
  const step = Math.max(1, Math.ceil(st.list.length / MAX_POINTS));
  const sample = [];
  for (let i = 0; i < st.list.length; i += step) {
    const s = st.list[i];
    sample.push([(s[1] || '').trim(), s[2], +s[5].toFixed(2), +s[6].toFixed(2), Math.round(s[7] || 0), Math.round((s[9] || 0) * 3.6), Math.round(s[10] || 0)]);
  }
  st.body = JSON.stringify({ time: st.time, count: st.list.length, top, sample });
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

let bordersCache = null;
async function bordersBody() {
  if (bordersCache) return bordersCache;
  const txt = await download('https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_admin_0_countries.geojson', path.join(CACHE_DIR, 'ne_50m_admin_0_countries.geojson'));
  return (bordersCache = JSON.stringify({ rings: geoToRings(JSON.parse(txt), 0.04) }));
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
  const url = new URL(req.url, 'http://localhost');
  try {
    if (url.pathname === '/api/opensky') return sendJson(res, 200, await overviewBody());
    if (url.pathname === '/api/countries') return sendJson(res, 200, await countriesBody());
    if (url.pathname === '/api/country') {
      const c = url.searchParams.get('c');
      if (!c) return sendJson(res, 400, { error: 'parameter c (negara) wajib diisi' });
      return sendJson(res, 200, await countryBody(c));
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
  let file = path.normalize(path.join(ROOT, decodeURIComponent(url.pathname)));
  if (!file.startsWith(ROOT) || file.startsWith(CACHE_DIR)) { res.writeHead(403); return res.end(); }
  if (url.pathname === '/') file = path.join(ROOT, 'index.html');
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(data);
  });
}).listen(PORT, '127.0.0.1', () => {
  console.log(`Route berjalan di http://localhost:${PORT}`);
  // siapkan dataset di latar supaya pencarian pertama tidak lama
  Promise.all([loadAirlines(), loadAirports(), loadAircraft()])
    .then(([a, b, c]) => console.log(`Dataset siap: ${a.size} maskapai, ${b.size} bandara, ${c.map.size} pesawat`))
    .catch(e => console.error('Gagal memuat dataset:', e.message));
  Promise.all([loadCapitals(), loadAirportsByCountry()])
    .then(([c, a]) => console.log(`Dataset cuaca siap: ${c.size} negara, bandara komersial di ${a.size} negara`))
    .catch(e => console.error('Gagal memuat dataset cuaca:', e.message));
});
