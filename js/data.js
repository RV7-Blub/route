// Data referensi Route.
// - Kota cuaca: data live diambil dari Open-Meteo saat halaman dibuka.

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
