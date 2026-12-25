/** Çubuklu formalar. colors: [zemin, çubuk] */
export const KITS = [
  { id: "siyah-beyaz", name: "Siyah beyaz", colors: ["#ffffff", "#15181c"] },
  { id: "kirmizi-beyaz", name: "Kırmızı beyaz", colors: ["#ffffff", "#d81e2c"] },
  { id: "mavi-siyah", name: "Mavi siyah", colors: ["#1f5fd0", "#15181c"] },
  { id: "sari-kirmizi", name: "Sarı kırmızı", colors: ["#fdb913", "#b3122a"] },
  { id: "sari-lacivert", name: "Sarı lacivert", colors: ["#ffe02e", "#14285f"] },
  { id: "bordo-mavi", name: "Bordo mavi", colors: ["#7a1531", "#58b4e8"] },
  { id: "kirmizi-siyah", name: "Kırmızı siyah", colors: ["#d81e2c", "#15181c"] },
  { id: "mavi-beyaz", name: "Mavi beyaz", colors: ["#ffffff", "#1f5fd0"] },
  { id: "yesil-beyaz", name: "Yeşil beyaz", colors: ["#ffffff", "#0c8a43"] },
  { id: "turuncu-siyah", name: "Turuncu siyah", colors: ["#ff6a1f", "#15181c"] },
  { id: "mor-beyaz", name: "Mor beyaz", colors: ["#ffffff", "#6b2fa8"] },
  { id: "sari-siyah", name: "Sarı siyah", colors: ["#ffe02e", "#15181c"] },
];

export const KIT_IDS = KITS.map((kit) => kit.id);
