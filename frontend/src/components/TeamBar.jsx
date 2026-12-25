import { ratingText } from "../lib/format.js";
import { Jersey } from "./Jersey.jsx";
import { PlayerIcon } from "./PlayerIcon.jsx";
import { InlineText } from "./ui.jsx";

/** Takımın forması, adı, dizilişi, ortalaması ve yedekleri; doğrudan sahanın üzerinde. */
export function TeamBar({ team, kit, substitutes, freeBenchSlot, moving, drag, canEdit, onSpot, onRename, onFormation, onKit }) {
  const { side } = team;
  const open = (handler) => (event) => handler(event.currentTarget.getBoundingClientRect());
  const benchSpot = (slot) => ({ side, slot, role: "BENCH" });

  return (
    <section className={`team-bar side-${side}`} aria-label={team.name}>
      {canEdit ? (
        <button
          type="button"
          className="kit-button"
          aria-haspopup="dialog"
          aria-label={`${team.name} forması: ${kit.name}. Değiştir`}
          onClick={open(onKit)}
        >
          <Jersey colors={kit.colors} />
          <span>Forma</span>
        </button>
      ) : (
        <span className="kit-button">
          <Jersey colors={kit.colors} />
        </span>
      )}
      <div className="team-text">
        <h2>
          <InlineText
            value={team.name}
            label="Takımın adı"
            maxLength={24}
            readOnly={!canEdit}
            className="team-name"
            onSave={onRename}
          />
        </h2>
        {canEdit ? (
          <div className="team-buttons">
            <button type="button" className="outline-button" aria-haspopup="dialog" onClick={open(onFormation)}>
              Diziliş <strong>{team.formation}</strong>
            </button>
            {freeBenchSlot !== undefined && (
              <button
                type="button"
                className="outline-button dashed"
                data-spot={`${side}/${freeBenchSlot}`}
                aria-label={`${team.name}: yedek ekle`}
                onClick={drag.onClick((anchor) => onSpot(benchSpot(freeBenchSlot), anchor))}
              >
                + Yedek
              </button>
            )}
          </div>
        ) : (
          <p>Diziliş {team.formation}</p>
        )}
      </div>
      <p className="average">
        <strong>{ratingText(team.average)}</strong>
        <span>ortalama</span>
      </p>
      {substitutes.length > 0 && (
        <ul className="bench" aria-label={`${team.name} yedekleri`}>
          {substitutes.map((player) => {
            const spot = benchSpot(player.slot);
            const isDragged = drag.isDragged(spot);
            const isMoving = moving?.side === side && moving.slot === player.slot;
            return (
              <li key={player.id}>
                <button
                  type="button"
                  data-spot={`${side}/${player.slot}`}
                  className={`substitute ${isMoving ? "moving" : ""} ${isDragged ? "dragged" : ""}`}
                  style={{ translate: isDragged ? drag.offset : undefined }}
                  aria-label={`${player.name}, ${team.name} yedek, puan ${ratingText(player.rating)}`}
                  onClick={drag.onClick((anchor) => onSpot(spot, anchor))}
                  {...(canEdit ? drag.handlers(spot) : {})}
                >
                  <PlayerIcon player={player} colors={kit.colors} />
                  {player.name}
                  <strong>{ratingText(player.rating)}</strong>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
