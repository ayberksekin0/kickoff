import { ratingText, ROLES, shortName } from "../lib/format.js";
import { kitOf, position, slotsOf } from "../lib/pitch.js";
import { PlayerIcon } from "./PlayerIcon.jsx";

const Lines = () => (
  <div className="lines" aria-hidden="true">
    <i className="half" />
    <i className="circle" />
    <i className="box box-a" />
    <i className="box box-b" />
  </div>
);

export function Pitch({ squad, formations, kits, moving, drag, onSpot, canEdit }) {
  return (
    <div className="pitch">
      <Lines />
      {squad.teams.flatMap((team) => {
        const { side } = team;
        const { colors } = kitOf(team, kits);
        return slotsOf(team, formations).map(({ slot, role, x, y }) => {
          const player = squad.players.find((p) => p.side === side && p.slot === slot);
          const spot = { side, slot, role };
          const isMoving = moving?.side === side && moving.slot === slot;
          const isDragged = drag.isDragged(spot);
          const { left, top } = position(side, { x, y });
          const roleName = `${team.name} ${ROLES[role].toLocaleLowerCase("tr")}`;

          return (
            <button
              key={`${side}/${slot}`}
              type="button"
              data-spot={`${side}/${slot}`}
              className={`spot ${player ? "filled" : "vacant"} ${isMoving ? "moving" : ""} ${isDragged ? "dragged" : ""}`}
              style={{ left: `${left}%`, top: `${top}%`, translate: isDragged ? drag.offset : undefined }}
              aria-label={
                player ? `${player.name}, ${roleName}, puan ${ratingText(player.rating)}` : `${roleName}: boş`
              }
              disabled={!canEdit && !player}
              onClick={drag.onClick((anchor) => onSpot(spot, anchor))}
              {...(canEdit && player ? drag.handlers(spot) : {})}
            >
              {player ? (
                <>
                  <PlayerIcon player={player} colors={colors} />
                  <span className="rating">{ratingText(player.rating)}</span>
                  <span className="name">
                    <span className="full">{player.name}</span>
                    <span className="short">{shortName(player.name)}</span>
                  </span>
                </>
              ) : (
                <>
                  <span className="face">{canEdit && "+"}</span>
                  <span className="name">{ROLES[role]}</span>
                </>
              )}
            </button>
          );
        });
      })}
    </div>
  );
}
