import { describe, expect, it } from "vitest";
import { assignSlots, splitTeams } from "../src/lib/balance.js";
import { DEFAULT_FORMATIONS, FORMATIONS, getFormation, TEAM_SIZES } from "../src/lib/formations.js";
import { resizeTeam } from "../src/lib/lineup.js";

const player = (id, rating, position = null) => ({ id, rating, position });
const average = (team) => team.reduce((sum, p) => sum + p.rating, 0) / team.length;

describe("dizilişler", () => {
  it("iki ve üç hatlı bütün kombinasyonları içerir", () => {
    const names = FORMATIONS.filter((f) => f.size === 7).map((f) => f.name);
    expect(names).toHaveLength(15);
    expect(new Set(FORMATIONS.map((f) => f.name)).size).toBe(FORMATIONS.length);
    expect(names).toEqual(expect.arrayContaining(["4-2", "3-3", "2-4", "5-1", "1-5", "2-2-2", "3-2-1"]));
  });

  it.each(TEAM_SIZES)("%i kişilik takımın varsayılan dizilişi ona uyar", (size) => {
    expect(getFormation(DEFAULT_FORMATIONS[size]).size).toBe(size);
  });

  it.each(FORMATIONS)("$name: $size oyuncu, sahanın içinde ve üst üste binmeden", ({ size, lines, slots }) => {
    expect(lines.reduce((a, b) => a + b)).toBe(size - 1);
    expect(slots.map((s) => s.slot)).toEqual(Array.from({ length: size }, (_, i) => i));
    expect(slots[0].role).toBe("GOALKEEPER");
    for (const { x, y } of slots) {
      expect(x).toBeGreaterThan(0);
      expect(x).toBeLessThan(100);
      expect(y).toBeGreaterThan(0);
      expect(y).toBeLessThan(100);
    }
    for (const a of slots)
      for (const b of slots)
        if (a !== b) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(15);
  });
});

describe("takım dengeleme", () => {
  it("mümkün olan en dengeli bölünmeyi bulur", () => {
    const players = [10, 9, 8, 7, 3, 2, 1, 4].map((rating, i) => player(i, rating));
    const [a, b] = splitTeams(players);
    expect(a).toHaveLength(4);
    expect(b).toHaveLength(4);
    expect(average(a)).toBe(average(b));
  });

  it("kimseyi kaybetmez ve tek sayıda oyuncuyla çalışır", () => {
    const [a, b] = splitTeams(Array.from({ length: 13 }, (_, i) => player(i, 5 + (i % 4))));
    expect([a.length, b.length]).toEqual([7, 6]);
    expect(new Set([...a, ...b].map((p) => p.id)).size).toBe(13);
  });

  it("iki kaleciyi, denge bozulsa bile ayrı takımlara koyar", () => {
    const players = [player(1, 10, "GOALKEEPER"), player(2, 1, "GOALKEEPER"), player(3, 9), player(4, 9)];
    for (const team of splitTeams(players)) {
      expect(team.filter((p) => p.position === "GOALKEEPER")).toHaveLength(1);
    }
  });

  it("20 oyuncuyu çabuk böler", () => {
    const players = Array.from({ length: 20 }, (_, i) => player(i, 4 + ((i * 7) % 11) / 2));
    const start = performance.now();
    splitTeams(players);
    expect(performance.now() - start).toBeLessThan(1000);
  });
});

describe("yerleştirme", () => {
  it("mevkisi olanları kendi hattına koyar", () => {
    const team = [
      player("f", 6, "FORWARD"),
      player("k", 6, "GOALKEEPER"),
      player("d", 6, "DEFENDER"),
      ...[1, 2, 3, 4].map((id) => player(id, 6)),
    ];
    const slots = Object.fromEntries(assignSlots(team, "2-4").map((p) => [p.id, p.slot]));
    expect(slots.k).toBe(0);
    expect(slots.d).toBeLessThanOrEqual(2);
    expect(slots.f).toBeGreaterThanOrEqual(3);
    expect(Object.values(slots).sort()).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });

  it("fazla oyuncuyu yedek bırakır, kaleyi boş bırakmaz", () => {
    const placed = assignSlots(Array.from({ length: 9 }, (_, i) => player(i, 6)), "3-3");
    expect(placed.filter((p) => p.slot === null)).toHaveLength(2);
    expect(placed.filter((p) => p.slot === 0)).toHaveLength(1);
  });
});

describe("oyuncu sayısını değiştirme", () => {
  const team = (...slots) => slots.map((slot) => ({ id: slot, slot }));
  const result = (...args) => Object.fromEntries(resizeTeam(...args).map((p) => [p.id, p.slot]));

  it("azalınca açıkta kalan önce boş yere, sonra yedeğe geçer", () => {
    expect(result(team(0, 1, 3, 5, 6, 11), 7, 5)).toEqual({ 0: 0, 1: 1, 3: 3, 5: 2, 6: 4, 11: 11 });
    expect(result(team(1, 2, 3, 4, 5, 6, 11), 7, 5)).toMatchObject({ 4: 4, 5: 12, 6: 13, 11: 11 });
  });

  it("artınca yeni yerlere yedekler girer, eski boşluklara dokunmaz", () => {
    expect(result(team(1, 12, 13, 14), 6, 8)).toEqual({ 1: 1, 12: 6, 13: 7, 14: 14 });
  });

  it("yedekte yer yoksa yapılamaz", () => {
    expect(resizeTeam(team(0, 1, 2, 3, 4, 5, 6, 11, 12, 13, 14), 7, 5)).toBeNull();
  });
});
