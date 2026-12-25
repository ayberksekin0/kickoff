import { Jersey } from "./Jersey.jsx";
import { SizePicker } from "./SizeCard.jsx";
import { Card } from "./ui.jsx";

/** Rakibin giydiği forma seçilemez; yoksa sahada takımlar karışır. */
function KitPicker({ team, rival, kits, onPick }) {
  const current = kits.find((kit) => kit.id === team.kit);
  return (
    <fieldset className="kit-picker">
      <legend>
        <strong>{team.name}</strong> {current.name}
      </legend>
      <div className="kits">
        {kits.map((kit) => {
          const taken = kit.id === rival.kit;
          return (
            <button
              key={kit.id}
              type="button"
              className="kit"
              aria-pressed={kit.id === team.kit}
              aria-label={taken ? `${kit.name}, rakip giyiyor` : kit.name}
              title={taken ? "Rakip giyiyor" : kit.name}
              disabled={taken}
              onClick={() => onPick(kit.id)}
            >
              <Jersey colors={kit.colors} />
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

/** Yeni kadro açılırken: oyuncu sayısı ve iki takımın forması. */
export function StartCard({ teams, kits, sizes, teamSize, onSize, onPick, onClose }) {
  const [a, b] = teams;
  return (
    <Card label="Yeni kadro" onClose={onClose}>
      <h2>Kaça kaç oynuyorsunuz?</h2>
      <SizePicker sizes={sizes} value={teamSize} onPick={onSize} />
      <h2>Formaları seç</h2>
      <KitPicker team={a} rival={b} kits={kits} onPick={(kit) => onPick("A", kit)} />
      <KitPicker team={b} rival={a} kits={kits} onPick={(kit) => onPick("B", kit)} />
      <button type="button" className="button primary" onClick={onClose}>
        Sahaya çık
      </button>
    </Card>
  );
}

/** Tek takımın formasını sonradan değiştirmek için. */
export function KitCard({ team, rival, kits, anchor, onPick, onClose }) {
  return (
    <Card anchor={anchor} label={`${team.name} forması`} onClose={onClose}>
      <h2>Forma seç</h2>
      <KitPicker team={team} rival={rival} kits={kits} onPick={onPick} />
    </Card>
  );
}
