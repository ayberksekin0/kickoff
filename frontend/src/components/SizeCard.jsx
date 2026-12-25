import { sizeText } from "../lib/format.js";
import { Card } from "./ui.jsx";

/** Takımlar kaçar kişi? Kaleci dahil sayılır. */
export function SizePicker({ sizes, value, onPick }) {
  return (
    <div className="sizes" role="group" aria-label="Oyuncu sayısı">
      {sizes.map((size) => (
        <button key={size} type="button" aria-pressed={size === value} onClick={() => onPick(size)}>
          {sizeText(size)}
        </button>
      ))}
    </div>
  );
}

export function SizeCard({ squad, sizes, anchor, onPick, onClose }) {
  return (
    <Card anchor={anchor} label="Oyuncu sayısı" onClose={onClose}>
      <h2>Kaça kaç oynuyorsunuz?</h2>
      <SizePicker sizes={sizes} value={squad.teamSize} onPick={onPick} />
      <p className="muted">
        Kaleci dahil. Sayı azalırsa açıkta kalanlar yedeğe geçer, artarsa yedekler sahaya girer. İki takımın dizilişi de
        yenilenir.
      </p>
    </Card>
  );
}
