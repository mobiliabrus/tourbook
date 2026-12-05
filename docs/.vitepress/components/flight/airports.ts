export interface AirportCoord {
  lng: number
  lat: number
  city: string
}

export const AIRPORTS: Record<string, AirportCoord> = {
  CKG: { lng: 106.6417, lat: 29.7192, city: 'Chongqing' },
  DMK: { lng: 100.6014, lat: 13.9247, city: 'Bangkok' },
  CNX: { lng: 98.9617, lat: 18.7667, city: 'Chiang Mai' },
  HKT: { lng: 98.2476, lat: 7.8806, city: 'Phuket' },
  KUL: { lng: 101.7107, lat: 2.7456, city: 'Kuala Lumpur' },
  BKI: { lng: 116.0739, lat: 5.9372, city: 'Kota Kinabalu' },
  TWU: { lng: 117.8828, lat: 4.2772, city: 'Tawau' },
  PEN: { lng: 100.2767, lat: 5.2972, city: 'Penang' },
  URT: { lng: 99.1356, lat: 9.1375, city: 'Surat Thani' },
  SZX: { lng: 113.5916, lat: 22.6393, city: 'Shenzhen' },
  XMN: { lng: 118.1272, lat: 24.4798, city: 'Xiamen' },
  KMG: { lng: 102.9383, lat: 24.9924, city: 'Kunming' },
  HKG: { lng: 113.9146, lat: 22.3089, city: 'Hong Kong' },
  PEK: { lng: 116.585, lat: 40.080, city: 'Beijing' },
  ICN: { lng: 126.445, lat: 37.456, city: 'Seoul' },
  GMP: { lng: 126.797, lat: 37.559, city: 'Seoul Gimpo' },
  CJU: { lng: 126.495, lat: 33.508, city: 'Jeju' },
  BHY: { lng: 109.289, lat: 21.456, city: 'Beihai' },
  DIG: { lng: 99.685, lat: 27.794, city: 'Shangri-La' },
  KGT: { lng: 101.980, lat: 30.161, city: 'Kangding' },
}
