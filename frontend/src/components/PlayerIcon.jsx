import { photoUrl } from "../lib/format.js";
import { Jersey } from "./Jersey.jsx";

/** Oyuncunun fotoğrafı; yoksa takımının forması. */
export function PlayerIcon({ player, colors }) {
  return player.photoId ? (
    <span className="face photo" style={{ background: colors[0], borderColor: colors[1] }}>
      <img src={photoUrl(player.photoId)} alt="" draggable="false" />
    </span>
  ) : (
    <span className="face shirt">
      <Jersey colors={colors} />
    </span>
  );
}
