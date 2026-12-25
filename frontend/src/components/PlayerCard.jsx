import { autoStats, overall, STATS } from "../lib/card.js";
import { CARD, drawPlayerCard } from "../lib/draw.js";
import { photoUrl, ROLES } from "../lib/format.js";
import { canShareImages, shareImage, useDrawnImage } from "../lib/share.js";
import { useState } from "react";
import { Card, ErrorNote } from "./ui.jsx";

const percent = (value, total) => `${(value / total) * 100}%`;
const { x, y, size } = CARD.photo;
const PHOTO_STYLE = {
  left: percent(x, CARD.width),
  top: percent(y, CARD.height),
  width: percent(size, CARD.width),
  height: percent(size, CARD.height),
};

/** Dolu bir yere dokununca açılan oyuncu kartı. actions verilmezse yalnızca bakılır. */
export function PlayerCard({ player, role, colors, anchor, actions, onClose }) {
  const image = useDrawnImage(
    () => drawPlayerCard({ player, role, colors }),
    JSON.stringify([player, role, colors]),
  );
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(null);
  const run = async (action) => {
    setPending(true);
    setError(null);
    try {
      await action();
    } catch (caught) {
      setError(caught);
      setPending(false);
    }
  };

  const stats = player.stats.length ? player.stats : autoStats(player.rating, role);
  const description = [
    `${player.name}, ${ROLES[role]}, ${overall(player.rating)}`,
    player.nickname && `lakabı ${player.nickname}`,
    ...STATS.map((stat, i) => `${stat.name} ${stats[i]}`),
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <Card anchor={anchor} label={player.name} onClose={onClose}>
      <div className="player-card">
        {image.url && <img src={image.url} alt={description} />}
        {/* Resimdeki fotoğraf donuktur; üstüne aslı konur ki GIF'ler oynasın. */}
        {image.url && player.photoId && (
          <img className="live-photo" src={photoUrl(player.photoId)} alt="" style={PHOTO_STYLE} />
        )}
      </div>
      <ErrorNote error={error ?? image.error} />
      <div className="actions">
        {actions && (
          <button type="button" className="button primary" onClick={actions.onEdit}>
            Düzenle
          </button>
        )}
        <button
          type="button"
          className="button"
          disabled={!image.blob}
          onClick={() =>
            shareImage(image.blob, player.name).catch(() => setError(new Error("Paylaşılamadı. Tekrar dene.")))
          }
        >
          {canShareImages() ? "Kartı paylaş" : "Kartı indir"}
        </button>
        <button type="button" className="button" onClick={onClose}>
          Kapat
        </button>
      </div>
      {actions && (
        <div className="actions more">
          <button type="button" className="button" onClick={actions.onReplace}>
            Başkasını koy
          </button>
          <button type="button" className="button" onClick={actions.onMove}>
            Yerini değiştir
          </button>
          <button type="button" className="button" disabled={pending} onClick={() => run(actions.onClear)}>
            Kadrodan çıkar
          </button>
        </div>
      )}
    </Card>
  );
}
