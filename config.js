// ==========================================
// KONFIGURASI SUPABASE, LOGIN & ATURAN STUDIO
// ==========================================
const SUPABASE_CONFIG = {
  url: 'https://lnmaigxvbybbxbjfjjrx.supabase.co',
  publishableKey: 'sb_publishable_WrVYXYHXNC5KetPcY4CzPg_jKMVETg7',
  storageBucket: 'technical-photos',
  tableName: 'technical_show_logs'
};

// Pengaturan akses login (sesuaikan PIN Leader sesuai kebutuhan operasional)
const AUTH_CONFIG = {
  leaderPin: '1234',
  leaderDefaultName: 'Leader Operasional'
};

// 4 Studio aktif beserta total seat masing-masing
const STUDIO_CONFIG = {
  'Studio 1': { seats: 196 },
  'Studio 2': { seats: 196 },
  'Studio 3': { seats: 180 },
  'Studio 4': { seats: 180 }
};

const STUDIO_LIST = Object.keys(STUDIO_CONFIG);

// Aturan rentang suhu AC (°C) berdasarkan persentase okupansi penonton
const AC_TEMP_RULES = [
  {
    id: 'EMPTY',
    label: '0% (Kosong)',
    minPct: 0,
    maxPct: 0,
    minTemp: 26.0,
    maxTemp: 26.0,
    recommendationText: '26,0°C'
  },
  {
    id: 'TIER_1',
    label: '> 0% – 10%',
    minPct: 0,
    maxPct: 10,
    minTemp: 23.2,
    maxTemp: 23.5,
    recommendationText: '23,2°C – 23,5°C'
  },
  {
    id: 'TIER_2',
    label: '> 10% – 25%',
    minPct: 10,
    maxPct: 25,
    minTemp: 22.8,
    maxTemp: 23.1,
    recommendationText: '22,8°C – 23,1°C'
  },
  {
    id: 'TIER_3',
    label: '> 25% – 50%',
    minPct: 25,
    maxPct: 50,
    minTemp: 22.4,
    maxTemp: 22.7,
    recommendationText: '22,4°C – 22,7°C'
  },
  {
    id: 'TIER_4',
    label: '> 50% – 100%',
    minPct: 50,
    maxPct: 100,
    minTemp: 22.0,
    maxTemp: 22.3,
    recommendationText: '22,0°C – 22,3°C'
  }
];
