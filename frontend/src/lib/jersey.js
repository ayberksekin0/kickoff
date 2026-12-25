// Formanın çizimi. Hem ekrandaki SVG hem de paylaşılan görsel buradan çizilir.
export const JERSEY = {
  width: 64,
  height: 62,
  body: "M22 4 9 9 1 24l10 6 5-6v34a2 2 0 0 0 2 2h28a2 2 0 0 0 2-2V24l5 6 10-6L55 9 42 4c-3 6-17 6-20 0Z",
  // Gövdedeki üç çubuk; kenarlarda ve aralarda zemin rengi kalır.
  stripes: [20.6, 29.4, 38.2],
  stripeWidth: 5.2,
  cuffs: "M-2 20.5 12.5 29.2 9 35-6 27ZM66 20.5 51.5 29.2 55 35 70 27Z",
  collar: "M22 4c3 6 17 6 20 0",
  outline: "#0b151c",
};
