import { GOALKEEPER_SLOT, getFormation } from "./formations.js";

function shuffle(items, random) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Oyuncuları güç ortalamaları en yakın iki takıma ayırır.
 *
 * Bütün bölünmeleri dener. 20 oyuncuda bu 184.756 ihtimal, yani milisaniyeler
 * sürer; bu yüzden yaklaşık bir yönteme gerek yok. Oyuncular önce karıştırılır:
 * eşit iyilikte birden çok bölünme varsa her seferinde başka biri çıkabilir.
 *
 * En az iki kaleci varsa ikisi aynı takıma düşmez.
 */
export function splitTeams(players, random = Math.random) {
  const pool = shuffle(players, random);
  const sizeA = Math.ceil(pool.length / 2);
  const sizeB = pool.length - sizeA;
  const total = pool.reduce((sum, player) => sum + player.rating, 0);
  const keepers = pool.filter((player) => player.position === "GOALKEEPER").length;

  let best = null;
  let bestGap = Infinity;
  const picked = [];

  const search = (index, sum, pickedKeepers) => {
    if (picked.length === sizeA) {
      if (keepers >= 2 && (pickedKeepers === 0 || pickedKeepers === keepers)) return;
      const gap = Math.abs(sum / sizeA - (total - sum) / sizeB);
      if (gap < bestGap - 1e-9) {
        bestGap = gap;
        best = [...picked];
      }
      return;
    }
    if (pool.length - index < sizeA - picked.length) return;
    const player = pool[index];
    picked.push(index);
    search(index + 1, sum + player.rating, pickedKeepers + (player.position === "GOALKEEPER"));
    picked.pop();
    search(index + 1, sum, pickedKeepers);
  };
  search(0, 0, 0);

  const inA = new Set(best);
  return [pool.filter((_, i) => inA.has(i)), pool.filter((_, i) => !inA.has(i))];
}

/**
 * Takımı dizilişteki yerlere yerleştirir. Önce mevkisi uyanlar kendi yerini alır,
 * kalanlar boşlukları doldurur. Yer kalmayanlar yedektir (slot: null).
 */
export function assignSlots(players, formationName) {
  const slots = getFormation(formationName).slots;
  const waiting = [...players];
  const assigned = new Map();

  const take = (slot, matches) => {
    const index = waiting.findIndex(matches);
    if (index === -1) return;
    assigned.set(waiting[index].id, slot.slot);
    waiting.splice(index, 1);
  };

  for (const slot of slots) take(slot, (player) => player.position === slot.role);
  for (const slot of slots) {
    if ([...assigned.values()].includes(slot.slot)) continue;
    // Yedek kaleciyi sahaya sürmeden önce diğerlerini dene.
    if (slot.slot !== GOALKEEPER_SLOT) take(slot, (player) => player.position !== "GOALKEEPER");
    if (![...assigned.values()].includes(slot.slot)) take(slot, () => true);
  }

  return players.map((player) => ({ ...player, slot: assigned.get(player.id) ?? null }));
}
