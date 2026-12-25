// Oyuncu kartındaki sayılar.

export const STATS = [
  { label: "HIZ", name: "Hız" },
  { label: "ŞUT", name: "Şut" },
  { label: "PAS", name: "Pas" },
  { label: "ÇLM", name: "Çalım" },
  { label: "DEF", name: "Defans" },
  { label: "FİZ", name: "Fizik" },
];

export const ROLE_CODES = { GOALKEEPER: "KL", DEFENDER: "DF", MIDFIELDER: "OS", FORWARD: "FV", BENCH: "YD" };

// Mevkiye göre genel puandan sapmalar, STATS sırasıyla.
const PROFILES = {
  GOALKEEPER: [-14, -26, -4, -20, 6, 5],
  DEFENDER: [-4, -15, -3, -9, 8, 6],
  MIDFIELDER: [0, -3, 7, 4, -5, -1],
  FORWARD: [5, 8, -2, 5, -20, 0],
  BENCH: [0, 0, 0, 0, 0, 0],
};

const clamp = (value) => Math.max(1, Math.min(99, Math.round(value)));

/** 8,5 puan kartta 85 görünür. */
export const overall = (rating) => clamp(rating * 10);

/** Elle girilmemişse özellikler puandan ve mevkiden hesaplanır. */
export const autoStats = (rating, role) => PROFILES[role].map((offset) => clamp(rating * 10 + offset));

export const tierOf = (rating) => (rating >= 7.5 ? "gold" : rating >= 6 ? "silver" : "bronze");
