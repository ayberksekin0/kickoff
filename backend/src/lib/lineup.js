import { BENCH_SLOTS, isBench } from "./formations.js";

/**
 * Oyuncu sayısı değişince bir takımın yeni yerleşimi.
 *
 * Azalırsa: yeri kalkan oyuncu önce sahadaki boş bir yere, yoksa yedeğe geçer.
 * Artarsa: yeni açılan yerlere yedekler girer.
 * Yedekte de yer kalmazsa null döner.
 */
export function resizeTeam(players, oldSize, newSize) {
  const taken = new Set(players.map((player) => player.slot));
  const free = (slots) => slots.filter((slot) => !taken.has(slot));
  const range = (from, to) => Array.from({ length: Math.max(0, to - from) }, (_, i) => from + i);

  const homeless = players.filter(({ slot }) => !isBench(slot) && slot >= newSize);
  const substitutes = players.filter(({ slot }) => isBench(slot)).sort((a, b) => a.slot - b.slot);

  const moves = new Map();
  if (newSize < oldSize) {
    // Kale (0) atlanır: boşsa bile oraya kimin geçeceğini kaptan seçer.
    const targets = [...free(range(1, newSize)), ...free(BENCH_SLOTS)];
    if (targets.length < homeless.length) return null;
    homeless.forEach((player, i) => moves.set(player, targets[i]));
  } else {
    range(oldSize, newSize).forEach((slot, i) => {
      if (substitutes[i]) moves.set(substitutes[i], slot);
    });
  }
  return players.map((player) => ({ ...player, slot: moves.get(player) ?? player.slot }));
}
