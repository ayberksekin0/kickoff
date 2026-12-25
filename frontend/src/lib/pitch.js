/**
 * Bir yerin sahadaki konumu (yüzde). Sunucudan takımın kendi kalesine göre gelir
 * (y: 0 kale, 100 orta çizgi). A takımı üst yarıda aşağı, B takımı alt yarıda yukarı oynar.
 */
export function position(side, { x, y }) {
  return side === "A" ? { left: 100 - x, top: y / 2 } : { left: x, top: 100 - y / 2 };
}

export const slotsOf = (team, formations) =>
  formations.find((formation) => formation.name === team.formation).slots;

export const kitOf = (team, kits) => kits.find((kit) => kit.id === team.kit);
