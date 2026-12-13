// Data referensi Route.
// - Bandara: koordinat publik (OpenFlights / OurAirports, data terbuka).
// - Penerbangan: rute contoh dengan nomor penerbangan ilustratif; posisi pesawat disimulasikan dari durasi terbang.
// - Kapal: nama fiktif, jalur mengikuti koridor pelayaran umum (Suez, Malaka, Panama, Tanjung Harapan, dll.).
// - Kota cuaca: data live diambil dari Open-Meteo saat halaman dibuka.

export const AIRPORTS = {
  CGK: { name: 'Soekarno-Hatta, Jakarta', lat: -6.1256, lng: 106.6558 },
  AMS: { name: 'Schiphol, Amsterdam', lat: 52.3105, lng: 4.7683 },
  SIN: { name: 'Changi, Singapura', lat: 1.3644, lng: 103.9915 },
  LHR: { name: 'Heathrow, London', lat: 51.47, lng: -0.4543 },
  HND: { name: 'Haneda, Tokyo', lat: 35.5494, lng: 139.7798 },
  JFK: { name: 'JFK, New York', lat: 40.6413, lng: -73.7781 },
  DXB: { name: 'Dubai Intl', lat: 25.2532, lng: 55.3657 },
  SYD: { name: 'Kingsford Smith, Sydney', lat: -33.9399, lng: 151.1753 },
  LAX: { name: 'Los Angeles Intl', lat: 33.9416, lng: -118.4085 },
  FRA: { name: 'Frankfurt', lat: 50.0379, lng: 8.5622 },
  DOH: { name: 'Hamad, Doha', lat: 25.2731, lng: 51.6081 },
  DPS: { name: 'Ngurah Rai, Bali', lat: -8.7482, lng: 115.1672 },
  GRU: { name: 'Guarulhos, São Paulo', lat: -23.4356, lng: -46.4731 },
  CDG: { name: 'Charles de Gaulle, Paris', lat: 49.0097, lng: 2.5479 },
  JNB: { name: 'O. R. Tambo, Johannesburg', lat: -26.1392, lng: 28.246 },
  ICN: { name: 'Incheon, Seoul', lat: 37.4602, lng: 126.4407 },
  SFO: { name: 'San Francisco Intl', lat: 37.6213, lng: -122.379 },
  IST: { name: 'Istanbul Airport', lat: 41.2753, lng: 28.7519 },
  HKG: { name: 'Hong Kong Intl', lat: 22.308, lng: 113.9185 },
  YYZ: { name: 'Pearson, Toronto', lat: 43.6777, lng: -79.6248 },
  MEL: { name: 'Tullamarine, Melbourne', lat: -37.669, lng: 144.841 },
  KUL: { name: 'KLIA, Kuala Lumpur', lat: 2.7456, lng: 101.7099 },
  BKK: { name: 'Suvarnabhumi, Bangkok', lat: 13.69, lng: 100.7501 },
  DEL: { name: 'Indira Gandhi, Delhi', lat: 28.5562, lng: 77.1 },
  PEK: { name: 'Capital, Beijing', lat: 40.0799, lng: 116.6031 },
  PVG: { name: 'Pudong, Shanghai', lat: 31.1443, lng: 121.8083 },
  MNL: { name: 'Ninoy Aquino, Manila', lat: 14.5086, lng: 121.0194 },
  AKL: { name: 'Auckland Airport', lat: -37.0082, lng: 174.785 },
  ATL: { name: 'Hartsfield-Jackson, Atlanta', lat: 33.6407, lng: -84.4277 },
  MEX: { name: 'Benito Juárez, Mexico City', lat: 19.4363, lng: -99.0721 },
  MAD: { name: 'Barajas, Madrid', lat: 40.4983, lng: -3.5676 },
  SCL: { name: 'Arturo Merino Benítez, Santiago', lat: -33.393, lng: -70.7858 },
  CAI: { name: 'Cairo Intl', lat: 30.1219, lng: 31.4056 },
  NBO: { name: 'Jomo Kenyatta, Nairobi', lat: -1.3192, lng: 36.9278 },
  EZE: { name: 'Ezeiza, Buenos Aires', lat: -34.8222, lng: -58.5358 },
  TPE: { name: 'Taoyuan, Taipei', lat: 25.0797, lng: 121.2342 },
  ZRH: { name: 'Zürich Airport', lat: 47.4582, lng: 8.5555 },
};

// featured: tampil di halaman utama (perwakilan)
export const FLIGHTS = [
  { id: 'GA88', airline: 'Garuda Indonesia', aircraft: 'Boeing 777-300ER', from: 'CGK', to: 'AMS', hours: 14.5, speed: 905, cruise: 11300, offset: 3.1, featured: true },
  { id: 'SQ322', airline: 'Singapore Airlines', aircraft: 'Airbus A380-800', from: 'SIN', to: 'LHR', hours: 13.8, speed: 910, cruise: 11900, offset: 8.4, featured: true },
  { id: 'JL6', airline: 'Japan Airlines', aircraft: 'Airbus A350-1000', from: 'HND', to: 'JFK', hours: 12.9, speed: 900, cruise: 11600, offset: 5.2, featured: true },
  { id: 'EK201', airline: 'Emirates', aircraft: 'Airbus A380-800', from: 'DXB', to: 'JFK', hours: 14.2, speed: 905, cruise: 12000, offset: 1.7 },
  { id: 'QF11', airline: 'Qantas', aircraft: 'Airbus A380-800', from: 'SYD', to: 'LAX', hours: 13.5, speed: 915, cruise: 11800, offset: 10.6 },
  { id: 'LH400', airline: 'Lufthansa', aircraft: 'Boeing 747-8', from: 'FRA', to: 'JFK', hours: 8.8, speed: 890, cruise: 11000, offset: 2.4 },
  { id: 'QR960', airline: 'Qatar Airways', aircraft: 'Boeing 787-9', from: 'DOH', to: 'DPS', hours: 9.6, speed: 900, cruise: 11300, offset: 6.9 },
  { id: 'AF454', airline: 'Air France', aircraft: 'Boeing 777-300ER', from: 'CDG', to: 'GRU', hours: 11.6, speed: 900, cruise: 11000, offset: 4.3 },
  { id: 'SA236', airline: 'South African Airways', aircraft: 'Airbus A350-900', from: 'JNB', to: 'LHR', hours: 11.1, speed: 895, cruise: 11500, offset: 7.7 },
  { id: 'KE23', airline: 'Korean Air', aircraft: 'Boeing 777-300ER', from: 'ICN', to: 'SFO', hours: 10.4, speed: 910, cruise: 11300, offset: 0.9 },
  { id: 'TK54', airline: 'Turkish Airlines', aircraft: 'Airbus A350-900', from: 'IST', to: 'HND', hours: 11.4, speed: 905, cruise: 11600, offset: 9.1 },
  { id: 'CX888', airline: 'Cathay Pacific', aircraft: 'Airbus A350-1000', from: 'HKG', to: 'YYZ', hours: 15.2, speed: 905, cruise: 11900, offset: 12.0 },
  { id: 'GA716', airline: 'Garuda Indonesia', aircraft: 'Airbus A330-900', from: 'CGK', to: 'SYD', hours: 7.3, speed: 880, cruise: 11300, offset: 2.2 },
  { id: 'MH4', airline: 'Malaysia Airlines', aircraft: 'Airbus A350-900', from: 'KUL', to: 'LHR', hours: 13.6, speed: 905, cruise: 11600, offset: 6.1 },
  { id: 'TG910', airline: 'Thai Airways', aircraft: 'Boeing 777-300ER', from: 'BKK', to: 'LHR', hours: 12.8, speed: 900, cruise: 11300, offset: 11.3 },
  { id: 'AI101', airline: 'Air India', aircraft: 'Boeing 777-300ER', from: 'DEL', to: 'JFK', hours: 15.6, speed: 900, cruise: 11900, offset: 4.8, featured: true },
  { id: 'CA981', airline: 'Air China', aircraft: 'Boeing 747-8', from: 'PEK', to: 'JFK', hours: 13.4, speed: 905, cruise: 11600, offset: 8.9 },
  { id: 'MU583', airline: 'China Eastern', aircraft: 'Boeing 777-300ER', from: 'PVG', to: 'LAX', hours: 11.4, speed: 910, cruise: 11300, offset: 1.3 },
  { id: 'PR102', airline: 'Philippine Airlines', aircraft: 'Airbus A350-900', from: 'MNL', to: 'LAX', hours: 12.6, speed: 905, cruise: 11600, offset: 9.7 },
  { id: 'NZ5', airline: 'Air New Zealand', aircraft: 'Boeing 787-9', from: 'AKL', to: 'LAX', hours: 12.1, speed: 905, cruise: 11300, offset: 3.6 },
  { id: 'AA100', airline: 'American Airlines', aircraft: 'Boeing 777-200ER', from: 'JFK', to: 'LHR', hours: 7.0, speed: 895, cruise: 11000, offset: 5.5 },
  { id: 'UA870', airline: 'United Airlines', aircraft: 'Boeing 787-9', from: 'SFO', to: 'SYD', hours: 15.0, speed: 910, cruise: 11900, offset: 13.2, featured: true },
  { id: 'DL200', airline: 'Delta Air Lines', aircraft: 'Airbus A350-900', from: 'ATL', to: 'JNB', hours: 15.4, speed: 900, cruise: 11600, offset: 7.2 },
  { id: 'AM1', airline: 'Aeroméxico', aircraft: 'Boeing 787-9', from: 'MEX', to: 'MAD', hours: 10.6, speed: 900, cruise: 11300, offset: 0.4 },
  { id: 'LA805', airline: 'LATAM', aircraft: 'Boeing 787-9', from: 'SCL', to: 'MEL', hours: 14.8, speed: 905, cruise: 11600, offset: 10.1 },
  { id: 'MS985', airline: 'EgyptAir', aircraft: 'Boeing 787-9', from: 'CAI', to: 'JFK', hours: 12.1, speed: 895, cruise: 11300, offset: 2.9 },
  { id: 'KQ100', airline: 'Kenya Airways', aircraft: 'Boeing 787-8', from: 'NBO', to: 'LHR', hours: 8.9, speed: 890, cruise: 11000, offset: 6.6 },
  { id: 'IB6845', airline: 'Iberia', aircraft: 'Airbus A350-900', from: 'MAD', to: 'EZE', hours: 12.6, speed: 900, cruise: 11300, offset: 11.8 },
  { id: 'BR32', airline: 'EVA Air', aircraft: 'Boeing 777-300ER', from: 'TPE', to: 'JFK', hours: 15.3, speed: 905, cruise: 11900, offset: 4.1 },
  { id: 'LX38', airline: 'Swiss', aircraft: 'Boeing 777-300ER', from: 'ZRH', to: 'SFO', hours: 12.0, speed: 900, cruise: 11300, offset: 8.2 },
  { id: 'EK448', airline: 'Emirates', aircraft: 'Airbus A380-800', from: 'DXB', to: 'AKL', hours: 16.2, speed: 910, cruise: 12000, offset: 14.5 },
];

const P = { // pelabuhan
  SHA: [31.0, 122.4], RTM: [51.95, 3.9], LGB: [33.6, -118.3], NYC: [40.45, -73.8],
  BSN: [35.0, 129.3], RTA: [26.7, 50.3], TYO: [34.9, 139.85], SSZ: [-24.05, -46.3],
  PHE: [-20.25, 118.6], TPR: [-6.05, 106.88], SGP: [1.2, 103.9], CLL: [-12.05, -77.25],
  SUB: [-7.15, 112.72], ANR: [51.45, 3.4], DUR: [-29.9, 31.1], HAM: [53.9, 8.6], HOU: [29.3, -94.7],
  VAN: [49.2, -123.3], KAO: [22.55, 120.25], SYD: [-34.0, 151.3], AKL: [-36.8, 174.85], LOS: [6.3, 3.4],
  CMB: [6.95, 79.8], BOM: [18.9, 72.75], JED: [21.45, 39.1], BUE: [-34.6, -58.25],
};

export const PORTS = {
  SUB: 'Tanjung Perak, Surabaya', ANR: 'Antwerpen', DUR: 'Durban', HAM: 'Hamburg', HOU: 'Houston',
  VAN: 'Vancouver', KAO: 'Kaohsiung', SYD: 'Port Botany, Sydney', AKL: 'Auckland', LOS: 'Lagos',
  CMB: 'Kolombo', BOM: 'Mumbai', JED: 'Jeddah', BUE: 'Buenos Aires',
  SHA: 'Shanghai', RTM: 'Rotterdam', LGB: 'Long Beach', NYC: 'New York / New Jersey', BSN: 'Busan',
  RTA: 'Ras Tanura', TYO: 'Tokyo Bay', SSZ: 'Santos', PHE: 'Port Hedland', TPR: 'Tanjung Priok', SGP: 'Singapura', CLL: 'Callao',
};

export const SHIPS = [
  { id: 'NSTAR', company: 'MSC', name: 'MV Nusantara Star', type: 'Kapal kontainer', cargo: '18.000 TEU elektronik & tekstil', flag: 'Indonesia', from: 'SHA', to: 'RTM', knots: 16, offset: 210, featured: true, corridor: 'Selat Malaka · Terusan Suez',
    wp: [P.SHA, [24.6, 119.8], [21.5, 115], [10, 109.5], [1.25, 104.2], [2.6, 101.2], [5.9, 97.4], [5.6, 80.6], [12.1, 51.5], [12.6, 43.5], [20, 38.6], [27.4, 34.1], [29.9, 32.6], [31.4, 32.35], [33.6, 26.5], [37.2, 11.6], [37.6, 1.5], [35.95, -5.6], [37, -9.6], [43.3, -9.9], [48.6, -5.6], [50.2, -0.8], P.RTM] },
  { id: 'PACB', company: 'COSCO', name: 'MV Pacific Bridge', type: 'Kapal kontainer', cargo: '14.000 TEU barang konsumen', flag: 'Panama', from: 'BSN', to: 'LGB', knots: 18, offset: 95, featured: true, corridor: 'Lintas Pasifik Utara',
    wp: [P.BSN, [34.3, 136], [38.5, 150], [44, 165], [47, 180], [46.5, -165], [43.5, -150], [39, -134], P.LGB] },
  { id: 'KBARU', company: 'SAMUDERA', name: 'MV Karang Baru', type: 'Kapal curah', cargo: '180.000 ton bijih besi', flag: 'Indonesia', from: 'PHE', to: 'TPR', knots: 13, offset: 40, featured: true, corridor: 'Selat Lombok · Laut Jawa',
    wp: [P.PHE, [-15.5, 118.2], [-10.5, 116.2], [-8.6, 115.75], [-6.8, 115.5], [-5.7, 111], [-5.8, 107.5], P.TPR] },
  { id: 'NSEA', company: 'NYK', name: 'MT Northern Sea', type: 'Kapal tanker', cargo: '2 juta barel minyak mentah', flag: 'Liberia', from: 'RTA', to: 'TYO', knots: 14, offset: 300, corridor: 'Selat Hormuz · Malaka · Laut Cina Selatan',
    wp: [P.RTA, [26.6, 56.4], [22.6, 60.2], [15, 66], [7.2, 77.5], [5.7, 80.6], [5.9, 95], [2.6, 101.2], [1.25, 104.2], [10, 109.5], [21.5, 115], [24.6, 122.6], [30, 131], P.TYO] },
  { id: 'AURA', company: 'MAERSK', name: 'MV Atlantic Aurora', type: 'Kapal kontainer', cargo: '9.500 TEU mesin & suku cadang', flag: 'Malta', from: 'RTM', to: 'NYC', knots: 17, offset: 120, corridor: 'Selat Inggris · Atlantik Utara',
    wp: [P.RTM, [50.9, 1.4], [49.8, -3.5], [48.9, -8], [45.5, -30], [41.6, -55], P.NYC] },
  { id: 'SCROSS', company: 'VALE', name: 'MV Southern Cross', type: 'Kapal curah (VLOC)', cargo: '380.000 ton bijih besi', flag: 'Bahama', from: 'SSZ', to: 'SHA', knots: 13, offset: 500, corridor: 'Tanjung Harapan · Selat Sunda',
    wp: [P.SSZ, [-30, -30], [-35, 0], [-36, 20], [-31, 40], [-16, 70], [-6, 95], [-6.3, 104.7], [-5.9, 105.9], [-3.6, 107.6], [1.5, 107.6], [10, 109.5], [21.5, 115], [24.6, 119.8], P.SHA] },
  { id: 'ANDES', company: 'CMACGM', name: 'MV Andes Trader', type: 'Kapal kargo umum', cargo: 'Kargo campuran & reefer', flag: 'Liberia', from: 'NYC', to: 'CLL', knots: 15, offset: 60, corridor: 'Karibia · Terusan Panama',
    wp: [P.NYC, [33, -74.5], [24.5, -73.6], [20.1, -73.8], [15, -77.5], [9.4, -79.9], [8.85, -79.5], [6, -80.5], [0, -84], P.CLL] },
  { id: 'MERLION', company: 'SAMUDERA', name: 'MV Merlion Link', type: 'Kapal feeder', cargo: '1.800 TEU transshipment', flag: 'Singapura', from: 'SGP', to: 'TPR', knots: 14, offset: 8, corridor: 'Selat Bangka · Laut Jawa',
    wp: [P.SGP, [0.6, 104.6], [-1.5, 105.4], [-2.6, 106.2], [-4.6, 106.8], P.TPR] },
  { id: 'JAVA', company: 'MERATUS', name: 'MV Java Sea Express', type: 'Kapal kontainer', cargo: '2.500 TEU barang domestik', flag: 'Indonesia', from: 'TPR', to: 'SUB', knots: 14, offset: 20, featured: true, corridor: 'Laut Jawa',
    wp: [P.TPR, [-5.6, 108], [-5.7, 111], [-6.8, 112.6], P.SUB] },
  { id: 'GHOR', company: 'BAHRI', name: 'MT Gulf Horizon', type: 'Kapal tanker', cargo: '1 juta barel produk minyak', flag: 'Marshall Islands', from: 'RTA', to: 'ANR', knots: 14, offset: 150, corridor: 'Selat Hormuz · Terusan Suez',
    wp: [P.RTA, [26.6, 56.4], [22.6, 60.2], [14, 53], [12.6, 43.5], [20, 38.6], [27.4, 34.1], [29.9, 32.6], [31.4, 32.35], [33.6, 26.5], [37.2, 11.6], [37.6, 1.5], [35.95, -5.6], [37, -9.6], [43.3, -9.9], [48.6, -5.6], [50.2, -0.8], [51.2, 2.2], P.ANR] },
  { id: 'CAPE', company: 'OLDENDORFF', name: 'MV Cape Venture', type: 'Kapal curah', cargo: '170.000 ton batu bara', flag: 'Hong Kong', from: 'DUR', to: 'SGP', knots: 13, offset: 260, corridor: 'Samudra Hindia · Selat Sunda',
    wp: [P.DUR, [-30, 40], [-15, 75], [-6, 95], [-6.3, 104.7], [-5.9, 105.9], [-3.6, 107.6], [0.5, 106], P.SGP] },
  { id: 'HANSA', company: 'HAPAG', name: 'MV Hanseatic Trader', type: 'Kapal kontainer', cargo: '20.000 TEU barang industri', flag: 'Jerman', from: 'SGP', to: 'HAM', knots: 17, offset: 330, corridor: 'Selat Malaka · Terusan Suez',
    wp: [P.SGP, [2.6, 101.2], [5.9, 97.4], [5.6, 80.6], [12.1, 51.5], [12.6, 43.5], [20, 38.6], [27.4, 34.1], [29.9, 32.6], [31.4, 32.35], [33.6, 26.5], [37.2, 11.6], [37.6, 1.5], [35.95, -5.6], [37, -9.6], [43.3, -9.9], [48.6, -5.6], [50.2, -0.8], [51.3, 2.0], [53.5, 4.5], [54, 7.5], P.HAM] },
  { id: 'GSTAR', company: 'SHELL', name: 'MV Gulf Star', type: 'Kapal tanker LNG', cargo: '174.000 m³ LNG', flag: 'Bahama', from: 'HOU', to: 'RTM', knots: 18, offset: 70, featured: true, corridor: 'Selat Florida · Atlantik Utara',
    wp: [P.HOU, [26, -90], [24.1, -83], [24.3, -81], [25.4, -79.9], [30, -79.5], [38, -65], [45, -40], [49, -10], [49.8, -3.5], [50.9, 1.4], P.RTM] },
  { id: 'PGRAIN', company: 'NYK', name: 'MV Pacific Grain', type: 'Kapal curah', cargo: '65.000 ton gandum', flag: 'Kanada', from: 'VAN', to: 'KAO', knots: 14, offset: 180, corridor: 'Selat Juan de Fuca · Pasifik',
    wp: [P.VAN, [48.3, -123.6], [48.4, -124.9], [48, -130], [47, -150], [45, -170], [42, 170], [36, 145], [33.5, 136], [30, 131], [25, 125], [21.5, 121.3], P.KAO] },
  { id: 'CORAL', company: 'WALLENIUS', name: 'MV Coral Trader', type: 'Kapal ro-ro', cargo: '4.000 unit kendaraan', flag: 'Australia', from: 'SYD', to: 'AKL', knots: 18, offset: 30, corridor: 'Laut Tasman',
    wp: [P.SYD, [-35, 160], [-33.5, 172.5], [-35.6, 175.0], P.AKL] },
  { id: 'NIGER', company: 'MAERSK', name: 'MV Lagos Pride', type: 'Kapal kontainer', cargo: '6.000 TEU kakao & kargo umum', flag: 'Nigeria', from: 'LOS', to: 'ANR', knots: 16, offset: 110, corridor: 'Teluk Guinea · Atlantik Timur',
    wp: [P.LOS, [4, 2], [3, -8], [10, -18], [20, -19], [28, -19], [36, -12], [43.3, -9.9], [48.6, -5.6], [50.2, -0.8], [51.2, 2.2], P.ANR] },
  { id: 'ANDAM', company: 'SCI', name: 'MV Andaman Spirit', type: 'Kapal feeder', cargo: '1.200 TEU teh & tekstil', flag: 'Sri Lanka', from: 'CMB', to: 'BOM', knots: 14, offset: 15, corridor: 'Laut Arab',
    wp: [P.CMB, [6.5, 79.6], [7.5, 76.5], [10, 75.5], [15, 73.3], P.BOM] },
  { id: 'PEARL', company: 'BAHRI', name: 'MT Red Sea Pearl', type: 'Kapal tanker', cargo: '700.000 barel produk minyak', flag: 'Arab Saudi', from: 'JED', to: 'BOM', knots: 13, offset: 55, corridor: 'Bab el-Mandeb · Laut Arab',
    wp: [P.JED, [15, 41.8], [12.6, 43.5], [12.3, 50.5], [15, 62], P.BOM] },
  { id: 'PLATA', company: 'CMACGM', name: 'MV Rio Plata', type: 'Kapal kontainer', cargo: '5.000 TEU daging & biji-bijian', flag: 'Argentina', from: 'BUE', to: 'SSZ', knots: 15, offset: 40, corridor: 'Río de la Plata · Atlantik Selatan',
    wp: [P.BUE, [-35.1, -56.5], [-35.2, -55.5], [-30, -48], P.SSZ] },
  { id: 'ISTH', company: 'MSC', name: 'MV Isthmus Link', type: 'Kapal kontainer', cargo: '8.000 TEU barang konsumen', flag: 'Panama', from: 'LGB', to: 'NYC', knots: 17, offset: 140, corridor: 'Terusan Panama · Karibia',
    wp: [P.LGB, [30, -118], [20, -108], [14, -95], [7, -82], [7, -79.6], [8.85, -79.5], [9.4, -79.9], [15, -77.5], [20.1, -73.8], [24.5, -73.6], [33, -74.5], P.NYC] },
  { id: 'ALPINE', company: 'MSC', name: 'MV Alpine Express', type: 'Kapal kontainer', cargo: '23.000 TEU barang ekspor Eropa', flag: 'Liberia', from: 'RTM', to: 'SHA', knots: 16, offset: 400, corridor: 'Terusan Suez · Selat Malaka',
    wp: [P.RTM, [50.2, -0.8], [48.6, -5.6], [43.3, -9.9], [37, -9.6], [35.95, -5.6], [37.6, 1.5], [37.2, 11.6], [33.6, 26.5], [31.4, 32.35], [29.9, 32.6], [27.4, 34.1], [20, 38.6], [12.6, 43.5], [12.1, 51.5], [5.6, 80.6], [5.9, 97.4], [2.6, 101.2], [1.25, 104.2], [10, 109.5], [21.5, 115], [24.6, 119.8], P.SHA] },
  { id: 'NTIDE', company: 'MAERSK', name: 'MV Nordic Tide', type: 'Kapal kontainer', cargo: '15.000 TEU barang konsumen', flag: 'Denmark', from: 'SGP', to: 'RTM', knots: 17, offset: 230, corridor: 'Selat Malaka · Terusan Suez',
    wp: [P.SGP, [2.6, 101.2], [5.9, 97.4], [5.6, 80.6], [12.1, 51.5], [12.6, 43.5], [20, 38.6], [27.4, 34.1], [29.9, 32.6], [31.4, 32.35], [33.6, 26.5], [37.2, 11.6], [37.6, 1.5], [35.95, -5.6], [37, -9.6], [43.3, -9.9], [48.6, -5.6], [50.2, -0.8], P.RTM] },
  { id: 'DRAGON', company: 'COSCO', name: 'MV Eastern Dragon', type: 'Kapal kontainer', cargo: '20.000 TEU elektronik', flag: 'Hong Kong', from: 'SHA', to: 'LGB', knots: 18, offset: 170, corridor: 'Lintas Pasifik',
    wp: [P.SHA, [28.5, 131], [33.5, 138], [38.5, 150], [44, 165], [47, 180], [46.5, -165], [43.5, -150], [39, -134], P.LGB] },
  { id: 'SEINE', company: 'CMACGM', name: 'MV Seine Navigator', type: 'Kapal kontainer', cargo: '11.000 TEU anggur & barang mewah', flag: 'Prancis', from: 'NYC', to: 'ANR', knots: 17, offset: 90, corridor: 'Atlantik Utara · Selat Inggris',
    wp: [P.NYC, [41.6, -55], [45.5, -30], [48.9, -8], [49.8, -3.5], [50.9, 1.4], [51.2, 2.2], P.ANR] },
  { id: 'EVERJADE', company: 'EVERGREEN', name: 'MV Jade Horizon', type: 'Kapal kontainer', cargo: '12.000 TEU semikonduktor & suku cadang', flag: 'Taiwan', from: 'KAO', to: 'LGB', knots: 18, offset: 75, corridor: 'Selat Luzon · Pasifik',
    wp: [P.KAO, [21.5, 121.3], [22.2, 123], [30, 140], [38, 160], [42, 180], [40, -150], [36, -130], P.LGB] },
  { id: 'DELTA', company: 'MERATUS', name: 'MV Mahakam Delta', type: 'Kapal kontainer', cargo: '1.700 TEU kebutuhan pokok', flag: 'Indonesia', from: 'SUB', to: 'TPR', knots: 13, offset: 12, corridor: 'Laut Jawa',
    wp: [P.SUB, [-6.8, 112.6], [-5.9, 110], [-5.6, 108], P.TPR] },
];

// Perusahaan pelayaran (data publik: negara & kantor pusat). Kapal di Route tetap simulasi dengan nama fiktif.
export const COMPANIES = {
  MAERSK: { name: 'A.P. Moller-Maersk', country: 'Denmark', hq: 'Kopenhagen', field: 'Kontainer & logistik' },
  MSC: { name: 'Mediterranean Shipping Company (MSC)', country: 'Swiss', hq: 'Jenewa', field: 'Kontainer' },
  CMACGM: { name: 'CMA CGM', country: 'Prancis', hq: 'Marseille', field: 'Kontainer & logistik' },
  COSCO: { name: 'COSCO Shipping', country: 'Tiongkok', hq: 'Shanghai', field: 'Kontainer, curah, tanker' },
  HAPAG: { name: 'Hapag-Lloyd', country: 'Jerman', hq: 'Hamburg', field: 'Kontainer' },
  EVERGREEN: { name: 'Evergreen Marine', country: 'Taiwan', hq: 'Taoyuan', field: 'Kontainer' },
  NYK: { name: 'NYK Line', country: 'Jepang', hq: 'Tokyo', field: 'Tanker, curah, kendaraan' },
  BAHRI: { name: 'Bahri', country: 'Arab Saudi', hq: 'Riyadh', field: 'Tanker & kimia' },
  SHELL: { name: 'Shell (Shipping & Maritime)', country: 'Inggris', hq: 'London', field: 'LNG & energi' },
  VALE: { name: 'Vale', country: 'Brasil', hq: 'Rio de Janeiro', field: 'Tambang & curah bijih besi' },
  WALLENIUS: { name: 'Wallenius Wilhelmsen', country: 'Norwegia', hq: 'Lysaker', field: 'Ro-ro kendaraan' },
  OLDENDORFF: { name: 'Oldendorff Carriers', country: 'Jerman', hq: 'Lübeck', field: 'Curah kering' },
  SCI: { name: 'Shipping Corporation of India', country: 'India', hq: 'Mumbai', field: 'Kontainer, tanker, curah' },
  MERATUS: { name: 'Meratus Line', country: 'Indonesia', hq: 'Surabaya', field: 'Kontainer domestik' },
  SAMUDERA: { name: 'Samudera Indonesia', country: 'Indonesia', hq: 'Jakarta', field: 'Kontainer & logistik' },
};

// home: tampil di halaman utama
export const CITIES = [
  { name: 'Jakarta', country: 'Indonesia', lat: -6.2, lng: 106.85, home: true },
  { name: 'Singapura', country: 'Singapura', lat: 1.35, lng: 103.82 },
  { name: 'Tokyo', country: 'Jepang', lat: 35.68, lng: 139.69, home: true },
  { name: 'Beijing', country: 'Tiongkok', lat: 39.9, lng: 116.4 },
  { name: 'Bangkok', country: 'Thailand', lat: 13.75, lng: 100.5 },
  { name: 'Manila', country: 'Filipina', lat: 14.6, lng: 120.98 },
  { name: 'Mumbai', country: 'India', lat: 19.08, lng: 72.88, home: true },
  { name: 'Dubai', country: 'UEA', lat: 25.2, lng: 55.27 },
  { name: 'Kairo', country: 'Mesir', lat: 30.04, lng: 31.24 },
  { name: 'Lagos', country: 'Nigeria', lat: 6.52, lng: 3.38, home: true },
  { name: 'Nairobi', country: 'Kenya', lat: -1.29, lng: 36.82 },
  { name: 'Johannesburg', country: 'Afrika Selatan', lat: -26.2, lng: 28.05 },
  { name: 'London', country: 'Inggris', lat: 51.51, lng: -0.13, home: true },
  { name: 'Paris', country: 'Prancis', lat: 48.86, lng: 2.35 },
  { name: 'Moskow', country: 'Rusia', lat: 55.76, lng: 37.62 },
  { name: 'Istanbul', country: 'Turki', lat: 41.01, lng: 28.98 },
  { name: 'Reykjavik', country: 'Islandia', lat: 64.15, lng: -21.94 },
  { name: 'New York', country: 'Amerika Serikat', lat: 40.71, lng: -74.01, home: true },
  { name: 'Toronto', country: 'Kanada', lat: 43.65, lng: -79.38 },
  { name: 'Los Angeles', country: 'Amerika Serikat', lat: 34.05, lng: -118.24 },
  { name: 'Anchorage', country: 'Amerika Serikat', lat: 61.22, lng: -149.9 },
  { name: 'Mexico City', country: 'Meksiko', lat: 19.43, lng: -99.13 },
  { name: 'Lima', country: 'Peru', lat: -12.05, lng: -77.04 },
  { name: 'São Paulo', country: 'Brasil', lat: -23.55, lng: -46.63, home: true },
  { name: 'Buenos Aires', country: 'Argentina', lat: -34.6, lng: -58.38 },
  { name: 'Sydney', country: 'Australia', lat: -33.87, lng: 151.21, home: true },
  { name: 'Auckland', country: 'Selandia Baru', lat: -36.85, lng: 174.76 },
];

// Kode cuaca WMO (dipakai Open-Meteo)
export function describeWeather(code) {
  if (code === 0) return { label: 'Cerah', icon: 'sun', base: 5 };
  if (code <= 2) return { label: 'Cerah berawan', icon: 'cloudSun', base: 15 };
  if (code === 3) return { label: 'Mendung', icon: 'cloud', base: 25 };
  if (code === 45 || code === 48) return { label: 'Berkabut', icon: 'fog', base: 35 };
  if (code >= 51 && code <= 57) return { label: 'Gerimis', icon: 'rain', base: 42 };
  if (code >= 61 && code <= 67) return { label: 'Hujan', icon: 'rain', base: 55 };
  if (code >= 71 && code <= 77) return { label: 'Salju', icon: 'snow', base: 58 };
  if (code >= 80 && code <= 82) return { label: 'Hujan deras', icon: 'rain', base: 65 };
  if (code === 85 || code === 86) return { label: 'Hujan salju', icon: 'snow', base: 65 };
  if (code >= 95) return { label: 'Badai petir', icon: 'storm', base: 85 };
  return { label: 'Tidak diketahui', icon: 'cloud', base: 20 };
}

// Indeks Cuaca Route (0-100): makin tinggi makin berat untuk transportasi.
export function weatherIndex(c) {
  const d = describeWeather(c.weather_code);
  const v = d.base + Math.min(20, (c.wind_speed_10m || 0) / 3) + Math.min(15, (c.precipitation || 0) * 5);
  return Math.round(Math.max(0, Math.min(100, v)));
}

export function indexLevel(i) {
  if (i < 25) return { label: 'Tenang', key: 'calm' };
  if (i < 50) return { label: 'Sedang', key: 'mild' };
  if (i < 75) return { label: 'Waspada', key: 'warn' };
  return { label: 'Berat', key: 'severe' };
}
