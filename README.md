# Route

Web monitor transportasi global: pesawat live, kapal live, dan cuaca di satu globe 3D. Hanya untuk informasi, bukan navigasi atau keperluan militer.

## Menjalankan

```
node server.js
```

Lalu buka http://localhost:5200. Server ini juga menjadi proxy untuk OpenSky, karena OpenSky menolak request langsung dari browser (CORS). Browser hanya bisa membuka `index.html`, `css/`, dan `js/`. Kalau `index.html` dibuka langsung tanpa server, globe dan cuaca tetap jalan, hanya data pesawat dan kapal live yang kosong.

## Menu

| Menu | Isi globe |
|---|---|
| Ikhtisar (`#`) | 6 pesawat dan 6 kapal asli dari negara berbeda (disorot), garis rute pesawat sorotan (seluruh pesawat & kapal hanya di menu masing-masing), 9 kota cuaca, lapisan awan |
| Pesawat (`#pesawat`) | 90% pesawat live OpenSky sebagai ikon + garis rute dari jadwal (VRS), warna ikon & rute per maskapai; klik ikon untuk detail. Kapal & cuaca disembunyikan |
| Kapal (`#kapal`) | Kapal live AIS sedunia (70% ditampilkan, gerombolan padat disederhanakan); garis jejak: 24 jam untuk 6 kapal perwakilan, sisanya direkam sejak server menyala (maks 2 jam); klik kapal untuk detail dan jejak 24 jam. Tidak ada data kapal simulasi |
| Cuaca (`#cuaca`) | 27 kota + indeks cuaca, awan lebih tebal |

### Pencarian
- **Kapal → Cari perusahaan atau negara bendera** (contoh `maersk`, `msc`, `meratus`, `indonesia`): globe hanya menampilkan kapal perusahaan/bendera itu beserta jejaknya; panel berisi jumlah, sebaran per wilayah, bendera (untuk perusahaan) atau perusahaan (untuk negara), dan daftar kapal. AIS tidak mencatat pemilik kapal, jadi perusahaan dikenali dari merek di nama kapal (mis. `MAERSK …`, `MSC …`, `KOTA …` untuk PIL); data dilengkapi pencarian nama langsung ke Open Waters (`/api/ship-search?q=`, maks 50).
- **Pesawat → Cari negara** (contoh `usa`, `amerika`, `indonesia`, `jepang`): globe menampilkan 90% pesawat komersial live yang terdaftar di negara itu beserta rute asal → tujuan. Panel berisi ringkasan, daftar maskapai (klik untuk menyaring), tipe pesawat, dan daftar penerbangan. Klik titik di globe atau item daftar untuk detail live.
- **Pesawat → Cari nomor penerbangan** (contoh `AWQ322`, `QZ322`, `322`, atau kode maskapai `GIA`): pilih hasilnya → globe fokus ke pesawat itu dan pop-up-nya terbuka. Menerima callsign ICAO maupun kode IATA seperti di tiket. Semua penerbangan maskapai yang sedang terbang ikut dicari, termasuk 10% yang tidak digambar di globe. Sebagian maskapai memakai callsign khusus (mis. `AIC1QB`) yang berbeda dari nomor di tiket, jadi tidak ketemu lewat nomor tiketnya.
- **Cuaca → Cari negara** (contoh `japan`, `indonesia`, `jerman`): globe menampilkan cuaca setiap ibukota daerah (provinsi/prefektur/negara bagian) dan cuaca di bandara komersial terdekatnya (maks 250 km). Garis batas antarprovinsi ikut tampil (hanya di pencarian ini), penanda berupa titik berwarna sesuai indeks cuaca. Panel berisi ringkasan dan daftar daerah yang bisa diurutkan; klik untuk membandingkan cuaca pusat kota vs bandara.

### Pop-up pesawat
Klik pesawat → pop-up di sebelahnya berisi maskapai, tipe & registrasi, negara registrasi, jam take off, dan perkiraan landing. Jam memakai zona waktu perangkat, ditambah jam lokal bandara kalau berbeda.
- **Take off** (`/api/flight?hex=&cs=`): dari titik pertama jejak OpenSky. Berlabel *tercatat* kalau titik itu masih rendah di dekat bandara, *perkiraan* kalau dihitung mundur dari jarak.
- **Landing**: selalu perkiraan, dari sisa jarak ke bandara tujuan dan kecepatan saat ini. Tujuan diambil dari jadwal, jadi kosong kalau jadwalnya tidak diketahui atau tidak cocok.
- Tiap klik memakai 4 kredit OpenSky; hasilnya di-cache 20 menit.

### Nama negara & daerah
Nama negara muncul di globe saat di-zoom (negara kecil menyusul saat lebih dekat), di semua menu. Di **Cuaca → Cari negara**, nama daerah tampil di tengah wilayahnya. Nama yang akan bertabrakan disembunyikan dulu dan muncul saat di-zoom lagi. Bisa dimatikan di Setelan. Posisi nama negara dari Natural Earth; nama daerah dari GeoNames (provinsi Indonesia diterjemahkan di `app.js`).

### Setelan tampilan
Ikon ⚙️ di kanan atas: mode Terang / Gelap / Sistem, 6 warna aksen, ukuran teks, °C / °F, gaya daratan (polos detail atau titik heksagon), lapisan awan, batas negara, nama negara & daerah, garis lintang-bujur, cahaya atmosfer, dan putar otomatis. Setelan disimpan di `localStorage` browser.

Klik ikon di globe atau item di daftar untuk fokus dan melihat detail lengkap. Tombol `1`–`4` untuk pindah menu, `Esc` untuk menutup detail.

## Sumber data

- **OpenSky Network**: posisi pesawat live (ADS-B), anonim 400 kredit/hari (4 kredit per pengambilan), di-cache 5 menit di `server.js`, atau 10 menit kalau sisa kredit di bawah 100. Kalau OpenSky gagal, data terakhir tetap tampil beserta umurnya.
- **[Open Waters AIS](https://openwaters.io/ais/)** (termasuk data AISHub & aisstream.io): posisi kapal live, tanpa API key, gratis untuk pemakaian **non-komersial**; syarat tiap sumber berlaku. Dunia diambil dari peta ubin zoom 3 (dijarangkan), Indonesia & sekitarnya diambil penuh. Di-cache 3 menit (`/api/ships`). Klik kapal memuat detail + jejak 24 jam (`/api/ship?mmsi=`). Kapal militer tidak ditampilkan.
- **VRS standing-data** (CC0): nama maskapai dan rute per callsign, diunduh per maskapai saat dibutuhkan. Rute diperbarui di latar kalau file-nya lebih tua dari 7 hari; unduhan gagal dicoba lagi setelah 10 menit.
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
- Data pesawat dan kapal seluruhnya dari sumber asli; tidak ada rute atau kapal simulasi. Lapisan awan di globe hanya hiasan.

## Indeks cuaca Route (0–100)

Nilai dasar dari kode cuaca WMO, ditambah angin (maks +20) dan curah hujan (maks +15). Tenang < 25, Sedang < 50, Waspada < 75, Berat ≥ 75.
