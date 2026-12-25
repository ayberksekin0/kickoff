import { Card } from "./ui.jsx";

const Mini = ({ slots }) => (
  <svg viewBox="0 0 60 44" aria-hidden="true">
    {slots.map(({ slot, x, y }) => (
      <circle key={slot} cx={4 + x * 0.52} cy={44 - y * 0.44} r={slot === 0 ? 2.4 : 3.4} />
    ))}
  </svg>
);

const GROUPS = [
  { lines: 2, title: "Defans – forvet" },
  { lines: 3, title: "Defans – orta saha – forvet" },
];

export function FormationCard({ team, teamSize, formations, anchor, onPick, onClose }) {
  return (
    <Card anchor={anchor} label={`${team.name} dizilişi`} onClose={onClose}>
      <h2>{team.name} dizilişi</h2>
      {GROUPS.map((group) => (
        <div key={group.lines}>
          <h3>{group.title}</h3>
          <div className="formations">
            {formations
              .filter((formation) => formation.size === teamSize && formation.lines.length === group.lines)
              .map((formation) => (
                <button
                  key={formation.name}
                  type="button"
                  className="formation"
                  aria-pressed={formation.name === team.formation}
                  onClick={() => onPick(formation.name)}
                >
                  <Mini slots={formation.slots} />
                  {formation.name}
                </button>
              ))}
          </div>
        </div>
      ))}
    </Card>
  );
}
