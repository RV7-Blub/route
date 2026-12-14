# Route

Web monitor transportasi global: rute pesawat komersial, kapal dagang, dan cuaca di satu globe 3D. Hanya untuk informasi, bukan navigasi atau keperluan militer.

## Menjalankan

```
node server.js
```

Lalu buka http://localhost:5200. Server ini juga menjadi proxy untuk OpenSky, karena OpenSky menolak request langsung dari browser (CORS). Kalau `index.html` dibuka langsung tanpa server, globe, rute, dan cuaca tetap jalan, hanya data pesawat live yang kosong.

## Menu

| Menu | Isi globe |
|---|---|
| Ikhtisar (`#`) | 5 pesawat, 5 kapal, 9 kota cuaca, lapisan awan |
| Rute pesawat (`#pesawat`) | 31 rute + titik pesawat live OpenSky; kapal & cuaca disembunyikan |
| Rute kapal (`#kapal`) | 26 kapal dari 15 perusahaan pelayaran; pesawat & cuaca disembunyikan |
| Cuaca (`#cuaca`) | 27 kota + indeks cuaca, awan lebih tebal |

### Pencarian
- **Rute pesawat → Cari negara** (contoh `usa`, `amerika`, `indonesia`, `jepang`): globe menampilkan 90% pesawat komersial live yang terdaftar di negara itu beserta rute asal → tujuan. Panel berisi ringkasan, daftar maskapai (klik untuk menyaring), tipe pesawat, dan daftar penerbangan. Klik titik di globe atau item daftar untuk detail live.
- **Cuaca → Cari negara** (contoh `japan`, `indonesia`, `jerman`): globe menampilkan cuaca setiap ibukota daerah (provinsi/prefektur/negara bagian) dan cuaca di bandara komersial terdekatnya (maks 250 km). Garis batas antarprovinsi ikut tampil (hanya di pencarian ini), penanda berupa titik berwarna sesuai indeks cuaca. Panel berisi ringkasan dan daftar daerah yang bisa diurutkan; klik untuk membandingkan cuaca pusat kota vs bandara.
- **Rute kapal → Cari perusahaan pelayaran** (contoh `maersk`, `cosco`, `indonesia`): globe fokus ke armada perusahaan itu, lengkap dengan negara asal dan kantor pusatnya.

### Setelan tampilan
Ikon ⚙️ di kanan atas: mode Terang / Gelap / Sistem, 6 warna aksen, ukuran teks, °C / °F, gaya daratan (polos detail atau titik heksagon), lapisan awan, batas negara, garis lintang-bujur, cahaya atmosfer, dan putar otomatis. Setelan disimpan di `localStorage` browser.

Klik ikon di globe atau item di daftar untuk fokus dan melihat detail lengkap. Tombol `1`–`4` untuk pindah menu, `Esc` untuk menutup detail.

## Sumber data

- **OpenSky Network**: posisi pesawat live (ADS-B), anonim ±400 kredit/hari, di-cache 90 detik di `server.js`.
- **VRS standing-data** (CC0): nama maskapai dan rute per callsign, diunduh per maskapai saat dibutuhkan.
- **OpenFlights** (ODbL): koordinat bandara.
- **tar1090-db**: tipe dan registrasi pesawat per kode hex ICAO.
- **GeoNames** (CC BY 4.0): `cities5000` + `admin1CodesASCII` untuk ibukota daerah (kode PPLA/PPLC).
- **Natural Earth 50m** (domain publik): garis batas negara & pantai di globe (`/api/borders`), sekaligus dipakai untuk menggambar daratan polos sebagai satu tekstur kanvas (4096 px, 2048 px di HP). Gaya "titik heksagon" memakai Natural Earth 110m.
- **geoBoundaries** (gbOpen, mis. OSM ODbL): batas provinsi per negara (`/api/adm1?cc=JP`), disimplifikasi lalu disimpan di `.cache/adm1/`.
- **OpenFlights** `routes.dat` + `countries.dat`: bandara komersial (punya rute terjadwal) per negara.
- Dataset di atas disimpan di folder `.cache/` setelah unduhan pertama (±20 MB).
- **Open-Meteo** (CC BY 4.0): cuaca terkini per kota, tanpa API key.
- **Natural Earth**: batas negara untuk titik-titik daratan.
- **globe.gl / three.js**: render globe.
- Rute pesawat contoh (nomor penerbangan ilustratif) dan kapal (nama fiktif) disimulasikan dari durasi perjalanan, karena data AIS kapal yang terbuka umumnya butuh API key. Perusahaan pelayaran (negara & kantor pusat) nyata, tapi kapal di Route adalah contoh.

## Indeks cuaca Route (0–100)

Nilai dasar dari kode cuaca WMO, ditambah angin (maks +20) dan curah hujan (maks +15). Tenang < 25, Sedang < 50, Waspada < 75, Berat ≥ 75.
