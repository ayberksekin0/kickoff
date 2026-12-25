// Dizilişler ve sahadaki yerlerin numaraları.
//
// İki hatlı (defans-forvet) ve üç hatlı (defans-orta saha-forvet) bütün
// kombinasyonlar elle yazılmak yerine üretilir. Her hatta en az bir oyuncu olur.

/** Kaleci dahil takım büyüklükleri ve o büyüklükte ilk açılan diziliş. */
export const DEFAULT_FORMATIONS = { 5: "2-2", 6: "3-2", 7: "3-3", 8: "3-3-1" };
export const TEAM_SIZES = Object.keys(DEFAULT_FORMATIONS).map(Number);
export const DEFAULT_TEAM_SIZE = 7;

export const GOALKEEPER_SLOT = 0;
// Yedeklerin de numarası vardır; böylece taşıma ve yer değiştirme sahadakilerle aynı işler.
export const BENCH_SLOTS = [11, 12, 13, 14, 15];
export const isBench = (slot) => slot >= BENCH_SLOTS[0];

// Bir hatta altı kişi telefonda yan yana sığmıyor.
const MAX_IN_LINE = 5;

/** total oyuncuyu lineCount hatta dağıtmanın bütün yolları. */
function distribute(total, lineCount) {
  if (lineCount === 1) return [[total]];
  const result = [];
  for (let first = 1; first <= total - lineCount + 1; first++) {
    for (const rest of distribute(total - first, lineCount - 1)) result.push([first, ...rest]);
  }
  return result;
}

// Kendi yarı sahasında derinlik: 0 kale çizgisi, 100 orta çizgi.
const GOALKEEPER_DEPTH = 14;
const LINE_DEPTHS = { 2: [46, 82], 3: [38, 62, 86] };
const LINE_ROLES = {
  2: ["DEFENDER", "FORWARD"],
  3: ["DEFENDER", "MIDFIELDER", "FORWARD"],
};

function buildFormation(lines) {
  const slots = [{ slot: GOALKEEPER_SLOT, role: "GOALKEEPER", x: 50, y: GOALKEEPER_DEPTH }];
  lines.forEach((count, line) => {
    for (let i = 0; i < count; i++) {
      slots.push({
        slot: slots.length,
        role: LINE_ROLES[lines.length][line],
        x: Math.round(((i + 0.5) / count) * 1000) / 10,
        y: LINE_DEPTHS[lines.length][line],
      });
    }
  });
  return { name: lines.join("-"), size: slots.length, lines, slots };
}

export const FORMATIONS = TEAM_SIZES.flatMap((size) =>
  [2, 3].flatMap((lineCount) => distribute(size - 1, lineCount)),
)
  .filter((lines) => Math.max(...lines) <= MAX_IN_LINE)
  .map(buildFormation);

export const FORMATION_NAMES = FORMATIONS.map((formation) => formation.name);

export const getFormation = (name) => FORMATIONS.find((formation) => formation.name === name);
