// Paylaşılan görseller: kadro ve oyuncu kartı. Tarayıcının canvas'ıyla çizilir;
// sunucuya iş düşmez ve ek paket gerekmez.
import { autoStats, overall, ROLE_CODES, STATS, tierOf } from "./card.js";
import { photoUrl, ratingText, shortName, sizeText } from "./format.js";
import { JERSEY } from "./jersey.js";
import { kitOf, position, slotsOf } from "./pitch.js";

const NIGHT = "#14232e";
const LINE = "#ffffff9e";
const DISPLAY = '"Barlow Condensed", "Arial Narrow", sans-serif';
const TEXT = '"Barlow", system-ui, sans-serif';

/** Canvas yazı tipini kendiliğinden beklemez; yüklenmeden çizilirse yedek yazı tipi çıkar. */
const loadFonts = (text) =>
  Promise.all([`600 20px ${TEXT}`, `600 20px ${DISPLAY}`, `700 20px ${DISPLAY}`].map((font) => document.fonts.load(font, text)));

/** Fotoğraf yüklenemezse null: görsel yine çıksın, oyuncu formayla görünsün. */
async function loadPhoto(player) {
  if (!player.photoId) return null;
  const image = new Image();
  image.src = photoUrl(player.photoId);
  try {
    await image.decode();
    return image;
  } catch {
    return null;
  }
}

function createCanvas(width, height) {
  const canvas = Object.assign(document.createElement("canvas"), { width, height });
  return [canvas, canvas.getContext("2d")];
}

/**
 * canvas.toBlob yerine: Chrome onu tarayıcının boş zamanına erteler ve sayfa meşgulken
 * saniyeler sürebilir. toDataURL hemen kodlar.
 */
function toBlob(canvas) {
  const bytes = atob(canvas.toDataURL("image/png").split(",")[1]);
  return new Blob([Uint8Array.from(bytes, (char) => char.charCodeAt(0))], { type: "image/png" });
}

function roundRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
}

/** Yazıyı sığana kadar küçültür, yine sığmazsa kısaltır. */
function fitText(ctx, text, x, y, maxWidth, { size, minSize = size * 0.65, weight = 700, family = DISPLAY }) {
  let current = size;
  const measure = (value) => {
    ctx.font = `${weight} ${current}px ${family}`;
    return ctx.measureText(value).width;
  };
  while (measure(text) > maxWidth && current > minSize) current -= 1;
  let shown = text;
  while (measure(shown) > maxWidth && shown.length > 1) shown = `${shown.replace(/…$/, "").slice(0, -1).trimEnd()}…`;
  ctx.fillText(shown, x, y);
}

function drawJersey(ctx, [base, stripe], x, y, width) {
  const body = new Path2D(JERSEY.body);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(width / JERSEY.width, width / JERSEY.width);
  ctx.fillStyle = base;
  ctx.fill(body);
  ctx.save();
  ctx.clip(body);
  ctx.fillStyle = stripe;
  for (const left of JERSEY.stripes) ctx.fillRect(left, 0, JERSEY.stripeWidth, JERSEY.height);
  ctx.fill(new Path2D(JERSEY.cuffs));
  ctx.restore();
  ctx.lineJoin = "round";
  ctx.strokeStyle = JERSEY.outline;
  ctx.lineWidth = 1.6;
  ctx.stroke(body);
  ctx.strokeStyle = stripe;
  ctx.lineWidth = 3.4;
  ctx.stroke(new Path2D(JERSEY.collar));
  ctx.restore();
}

/* ---------- Kadro ---------- */

const SQUAD = { width: 1080, height: 1740, margin: 48, pitch: { x: 48, y: 246, width: 984, height: 1250 }, face: 92 };

function drawPitch(ctx) {
  const { x, y, width, height } = SQUAD.pitch;
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = i % 2 ? "#256b3b" : "#2b7443";
    ctx.fillRect(x, y + (height / 10) * i, width, height / 10);
  }
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 4;
  ctx.strokeRect(x, y, width, height);
  const box = { x: x + width * 0.24, width: width * 0.52, height: height * 0.13 };
  ctx.strokeRect(box.x, y, box.width, box.height);
  ctx.strokeRect(box.x, y + height - box.height, box.width, box.height);
  ctx.beginPath();
  ctx.moveTo(x, y + height / 2);
  ctx.lineTo(x + width, y + height / 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + width / 2, y + height / 2, width * 0.15, 0, Math.PI * 2);
  ctx.stroke();
}

function drawTag(ctx, text, x, y, { size, family, weight, height }) {
  ctx.font = `${weight} ${size}px ${family}`;
  const width = ctx.measureText(text).width + 18;
  ctx.fillStyle = NIGHT;
  roundRect(ctx, x - width / 2, y, width, height, 7);
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.fillText(text, x, y + height * 0.76);
}

function drawPlayer(ctx, player, photo, colors, x, y) {
  const { face } = SQUAD;
  ctx.textAlign = "center";
  if (photo) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, face / 2, 0, Math.PI * 2);
    ctx.fillStyle = colors[0];
    ctx.fill();
    ctx.clip();
    ctx.drawImage(photo, x - face / 2, y - face / 2, face, face);
    ctx.restore();
    ctx.beginPath();
    ctx.arc(x, y, face / 2 - 3, 0, Math.PI * 2);
    ctx.strokeStyle = colors[1];
    ctx.lineWidth = 6;
    ctx.stroke();
  } else {
    drawJersey(ctx, colors, x - face / 2, y - face / 2, face);
  }
  const nameStyle = { size: 28, family: TEXT, weight: 600, height: 38 };
  ctx.font = `600 28px ${TEXT}`;
  const name = ctx.measureText(player.name).width > 168 ? shortName(player.name) : player.name;
  drawTag(ctx, name, x, y + face / 2 + 2, nameStyle);
  drawTag(ctx, ratingText(player.rating), x + face * 0.48, y - face / 2 - 12, {
    size: 32,
    family: DISPLAY,
    weight: 700,
    height: 38,
  });
}

function drawTeam(ctx, team, colors, substitutes, y) {
  const { width, margin } = SQUAD;
  const boxWidth = 150;
  drawJersey(ctx, colors, margin, y, 104);
  ctx.textAlign = "left";
  ctx.fillStyle = "#fff";
  const textWidth = width - margin * 2 - 104 - boxWidth - 56;
  fitText(ctx, team.name, margin + 132, y + 48, textWidth, { size: 58 });
  const bench = substitutes.length ? `, yedek: ${substitutes.map((player) => player.name).join(", ")}` : "";
  fitText(ctx, `Diziliş ${team.formation}${bench}`, margin + 132, y + 92, textWidth, {
    size: 32,
    weight: 600,
    family: TEXT,
  });

  ctx.fillStyle = "#fff";
  roundRect(ctx, width - margin - boxWidth, y, boxWidth, 102, 14);
  ctx.fill();
  ctx.fillStyle = NIGHT;
  ctx.textAlign = "center";
  ctx.font = `700 76px ${DISPLAY}`;
  ctx.fillText(ratingText(team.average), width - margin - boxWidth / 2, y + 62);
  ctx.font = `600 24px ${TEXT}`;
  ctx.fillText("ortalama", width - margin - boxWidth / 2, y + 90);
}

/** Kadronun paylaşılacak resmi. PNG blob döndürür. */
export async function drawSquad(squad, { formations, kits, benchSlots }) {
  const names = squad.players.map((player) => player.name).join("");
  const [photos] = await Promise.all([
    Promise.all(squad.players.map(async (player) => [player.id, await loadPhoto(player)])),
    loadFonts(`${squad.title}${squad.teams.map((team) => team.name).join("")}${names}Kickoff 0123456789,`),
  ]);
  const photoOf = new Map(photos);
  const [canvas, ctx] = createCanvas(SQUAD.width, SQUAD.height);
  ctx.fillStyle = "#256b3b";
  ctx.fillRect(0, 0, SQUAD.width, SQUAD.height);

  ctx.fillStyle = "#fff";
  ctx.textAlign = "left";
  fitText(ctx, squad.title, SQUAD.margin, 84, 720, { size: 66 });
  ctx.textAlign = "right";
  ctx.font = `600 44px ${DISPLAY}`;
  ctx.fillText(sizeText(squad.teamSize), SQUAD.width - SQUAD.margin, 84);

  drawPitch(ctx);
  for (const team of squad.teams) {
    const { colors } = kitOf(team, kits);
    const players = squad.players.filter((player) => player.side === team.side);
    const substitutes = players.filter((player) => player.slot >= benchSlots[0]);
    drawTeam(ctx, team, colors, substitutes, team.side === "A" ? 122 : 1520);
    for (const spot of slotsOf(team, formations)) {
      const player = players.find((item) => item.slot === spot.slot);
      if (!player) continue;
      const { left, top } = position(team.side, spot);
      const { pitch } = SQUAD;
      drawPlayer(
        ctx,
        player,
        photoOf.get(player.id),
        colors,
        pitch.x + (pitch.width * left) / 100,
        pitch.y + (pitch.height * top) / 100,
      );
    }
  }
  ctx.fillStyle = "#fff";
  ctx.textAlign = "center";
  ctx.font = `700 46px ${DISPLAY}`;
  ctx.fillText("Kickoff", SQUAD.width / 2, 1702);
  return toBlob(canvas);
}

/* ---------- Oyuncu kartı ---------- */

export const CARD = { width: 600, height: 840, photo: { x: 230, y: 108, size: 284 } };

const TIERS = {
  gold: { fill: ["#fbeaa6", "#e7c25a", "#c08e2a"], ink: "#3b2a06" },
  silver: { fill: ["#f6f8f9", "#cfd6da", "#98a4ab"], ink: "#1f292f" },
  bronze: { fill: ["#f3cfae", "#cf9160", "#965a30"], ink: "#33180a" },
};

const SHIELD = new Path2D(
  "M36 74Q190 66 300 20 410 66 564 74V700Q564 746 506 764 372 788 300 826 228 788 94 764 36 746 36 700Z",
);

/** Oyuncu kartının resmi. PNG blob döndürür. */
export async function drawPlayerCard({ player, role, colors }) {
  const stats = player.stats.length ? player.stats : autoStats(player.rating, role);
  const [photo] = await Promise.all([
    loadPhoto(player),
    loadFonts(`${player.name}${player.nickname ?? ""}“”${STATS.map((stat) => stat.label).join("")}0123456789`),
  ]);
  const { fill, ink } = TIERS[tierOf(player.rating)];
  const [canvas, ctx] = createCanvas(CARD.width, CARD.height);

  const background = ctx.createLinearGradient(80, 0, 520, CARD.height);
  fill.forEach((color, i) => background.addColorStop(i / (fill.length - 1), color));
  ctx.fillStyle = background;
  ctx.fill(SHIELD);
  // Çapraz ışık
  ctx.save();
  ctx.clip(SHIELD);
  ctx.fillStyle = "#ffffff2e";
  for (const x of [120, 330, 400]) {
    ctx.beginPath();
    ctx.moveTo(x + 260, 0);
    ctx.lineTo(x + (x === 330 ? 300 : 400), 0);
    ctx.lineTo(x + (x === 330 ? -40 : 60), CARD.height);
    ctx.lineTo(x - 80, CARD.height);
    ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 6;
  ctx.stroke(SHIELD);
  ctx.save();
  ctx.translate(300, 423);
  ctx.scale(0.945, 0.955);
  ctx.translate(-300, -423);
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 3;
  ctx.stroke(SHIELD);
  ctx.restore();

  ctx.fillStyle = ink;
  ctx.textAlign = "center";
  ctx.font = `700 140px ${DISPLAY}`;
  ctx.fillText(overall(player.rating), 146, 216);
  ctx.font = `600 54px ${DISPLAY}`;
  ctx.fillText(ROLE_CODES[role], 146, 272);

  const { x, y, size } = CARD.photo;
  if (photo) {
    drawJersey(ctx, colors, 100, 296, 92);
    ctx.save();
    roundRect(ctx, x, y, size, size, 24);
    ctx.clip();
    ctx.drawImage(photo, x, y, size, size);
    ctx.restore();
  } else {
    drawJersey(ctx, colors, x, y + 6, size);
  }

  ctx.fillStyle = ink;
  fitText(ctx, player.name.toLocaleUpperCase("tr"), 300, player.nickname ? 474 : 492, 450, { size: 70 });
  if (player.nickname) fitText(ctx, `“${player.nickname}”`, 300, 520, 440, { size: 36, weight: 600, family: TEXT });
  ctx.globalAlpha = 0.45;
  ctx.fillRect(110, 542, 380, 3);
  ctx.fillRect(298, 562, 3, 176);
  ctx.globalAlpha = 1;

  STATS.forEach(({ label }, i) => {
    const left = i < 3 ? 118 : 328;
    const baseline = 604 + (i % 3) * 62;
    ctx.textAlign = "right";
    ctx.font = `700 56px ${DISPLAY}`;
    ctx.fillText(stats[i], left + 56, baseline);
    ctx.textAlign = "left";
    ctx.font = `600 48px ${DISPLAY}`;
    ctx.fillText(label, left + 72, baseline);
  });
  return toBlob(canvas);
}
