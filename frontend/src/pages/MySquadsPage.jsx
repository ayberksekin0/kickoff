import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { ConfirmButton, ErrorNote, PageState, PlayerFace } from "../components/ui.jsx";
import { api } from "../lib/api.js";
import { dayText, defaultTitle, ratingText } from "../lib/format.js";
import { useLoad, useTitle } from "../lib/hooks.js";

export function MySquadsPage() {
  useTitle("Kadrolarım");
  const navigate = useNavigate();
  const squads = useLoad("/squads");
  const pool = useLoad("/players");
  const [error, setError] = useState(null);

  if (!squads.data || !pool.data) {
    return (
      <PageState
        error={squads.error ?? pool.error}
        onRetry={() => {
          squads.reload();
          pool.reload();
        }}
      />
    );
  }

  const run = async (action) => {
    setError(null);
    try {
      await action();
    } catch (caught) {
      setError(caught);
    }
  };
  const remove = (path) =>
    run(async () => {
      await api(path, { method: "DELETE" });
      squads.reload();
      pool.reload();
    });
  const copy = (id) =>
    run(async () => {
      const { squad } = await api(`/squads/${id}/copy`, { method: "POST", body: { title: defaultTitle() } });
      navigate(`/k/${squad.id}`);
    });

  return (
    <main className="list-page">
      <header className="list-head">
        <h1>Kadrolarım</h1>
        <Link className="button primary" to="/yeni">
          Yeni kadro
        </Link>
      </header>
      <ErrorNote error={error} />

      {squads.data.squads.length === 0 ? (
        <p className="empty">Henüz kadron yok. Boş sahayı aç, bir mevkiye dokun ve ilk oyuncunu yaz.</p>
      ) : (
        <ul className="squad-list">
          {squads.data.squads.map((squad) => (
            <li key={squad.id}>
              <Link to={`/k/${squad.id}`}>
                <strong>{squad.title}</strong>
                <span>
                  {squad.teams.map((team) => `${team.name} ${ratingText(team.average)}`).join(" / ")}
                </span>
                <span>
                  {squad.players.length} oyuncu, {dayText(squad.updatedAt)}
                </span>
              </Link>
              <div className="actions">
                <button type="button" className="button" onClick={() => copy(squad.id)}>
                  Bu hafta için kopyala
                </button>
                <ConfirmButton confirmLabel="Kalıcı silinsin mi?" onConfirm={() => remove(`/squads/${squad.id}`)}>
                  Sil
                </ConfirmButton>
              </div>
            </li>
          ))}
        </ul>
      )}

      {pool.data.players.length > 0 && (
        <section>
          <h2>Oyuncularım</h2>
          <p>Yazdığın oyuncular burada birikir ve boş bir mevkiye dokununca önerilir. Silinen oyuncu eski kadrolardan da çıkar.</p>
          <ul className="pool">
            {pool.data.players.map((player) => (
              <li key={player.id}>
                <PlayerFace player={player} />
                <span className="pool-name">{player.name}</span>
                <strong>{ratingText(player.rating)}</strong>
                <ConfirmButton confirmLabel="Silinsin mi?" onConfirm={() => remove(`/players/${player.id}`)}>
                  Sil
                </ConfirmButton>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
