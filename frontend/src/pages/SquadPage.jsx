import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate, useParams } from "react-router";
import { FormationCard } from "../components/FormationCard.jsx";
import { KitCard, StartCard } from "../components/KitCards.jsx";
import { Pitch } from "../components/Pitch.jsx";
import { PlayerCard } from "../components/PlayerCard.jsx";
import { PlayerEditor } from "../components/PlayerEditor.jsx";
import { ShareCard } from "../components/ShareCard.jsx";
import { SizeCard } from "../components/SizeCard.jsx";
import { TeamBar } from "../components/TeamBar.jsx";
import { ConfirmButton, ErrorNote, InlineText, PageState } from "../components/ui.jsx";
import { api } from "../lib/api.js";
import { useSpotDrag } from "../lib/drag.js";
import { defaultTitle, sizeText } from "../lib/format.js";
import { useLoad, useTitle } from "../lib/hooks.js";
import { kitOf } from "../lib/pitch.js";
import { useSquadChanges } from "../lib/realtime.js";

/** Ana sayfa: son kadro varsa ona gider, yoksa boş sahayı açar. */
export function HomePage() {
  const { data, error, reload } = useLoad("/squads");
  if (!data) return <PageState error={error} onRetry={reload} />;
  return data.squads.length ? <Navigate to={`/k/${data.squads[0].id}`} replace /> : <SquadPage />;
}

/** Sunucunun yanıtı gelmeden oyuncuyu yeni yerinde göster. */
function movePlayers(squad, from, to) {
  const isAt = (player, spot) => player.side === spot.side && player.slot === spot.slot;
  return {
    ...squad,
    players: squad.players.map((player) =>
      isAt(player, from) ? { ...player, ...to } : isAt(player, to) ? { ...player, ...from } : player,
    ),
  };
}

export function SquadPage() {
  const { squadId } = useParams();
  const { state } = useLocation();
  const navigate = useNavigate();
  // Boş sahada yapılan seçimler burada bekler; sunucuda kadro ilk oyuncuyla birlikte oluşur.
  const [draft, setDraft] = useState({ title: defaultTitle(), teams: { A: {}, B: {} } });
  const [starting, setStarting] = useState(!squadId);
  // İlk kayıttan sonra adres değişirken saha yanıp sönmesin diye kadro yanında taşınır.
  const saved = useLoad(squadId ? `/squads/${squadId}` : null, state?.squad ? { squad: state.squad } : null);
  const setup = useLoad("/setup");
  const pool = useLoad("/players");
  const [open, setOpen] = useState(null); // { type: "player" | "formation" | "kit" | "size" | "share", ... }
  const [moving, setMoving] = useState(null);
  const [error, setError] = useState(null);
  useSquadChanges(squadId, saved.reload);
  const drag = useSpotDrag({ disabled: Boolean(moving), onMove: (from, to) => move(from, to) });

  const blank = setup.data && {
    id: null,
    title: draft.title,
    teamSize: draft.teamSize ?? setup.data.defaultTeamSize,
    canEdit: true,
    players: [],
    teams: setup.data.defaultTeams.map((team) => ({
      ...team,
      formation: setup.data.defaultFormations[draft.teamSize ?? setup.data.defaultTeamSize],
      average: null,
      ...draft.teams[team.side],
    })),
  };
  const squad = squadId ? saved.data?.squad : blank;
  useTitle(squad?.title);

  if (!squad || !setup.data) {
    return (
      <PageState
        error={saved.error ?? setup.error}
        onRetry={() => {
          saved.reload();
          setup.reload();
        }}
      >
        <Link className="button primary" to="/yeni">
          Yeni kadro kur
        </Link>
      </PageState>
    );
  }

  /** Değişikliği gönderir. Kadro henüz yoksa önce onu oluşturur. Hata fırlatır. */
  const send = async (path, options) => {
    const id = squad.id ?? (await api("/squads", { method: "POST", body: draft })).squad.id;
    try {
      const data = await api(`/squads/${id}${path}`, options);
      if (squad.id) saved.setData(data);
      else navigate(`/k/${id}`, { replace: true, state: data });
    } catch (caught) {
      if (!squad.id) navigate(`/k/${id}`, { replace: true });
      throw caught;
    }
  };

  /** Kart dışındaki işlemler: hata, sahanın üstünde gösterilir. */
  const act = async (path, options) => {
    setError(null);
    try {
      await send(path, options);
    } catch (caught) {
      setError(caught);
      saved.reload();
    }
  };

  const rename = (title) => {
    if (squad.id) act("", { method: "PATCH", body: { title } });
    else setDraft({ ...draft, title });
  };
  const changeTeam = (side, change) => {
    if (squad.id) act(`/teams/${side}`, { method: "PATCH", body: change });
    else setDraft({ ...draft, teams: { ...draft.teams, [side]: { ...draft.teams[side], ...change } } });
  };

  const changeSize = (teamSize) => {
    if (teamSize === squad.teamSize) return;
    if (squad.id) return act("", { method: "PATCH", body: { teamSize } });
    // Seçilmiş diziliş yeni sayıya uymaz; formalar ve adlar kalır.
    const withoutFormation = ({ formation, ...rest }) => rest;
    const { A, B } = draft.teams;
    setDraft({ ...draft, teamSize, teams: { A: withoutFormation(A), B: withoutFormation(B) } });
  };

  const move = (from, to) => {
    setMoving(null);
    if (from.side === to.side && from.slot === to.slot) return;
    saved.setData({ squad: movePlayers(squad, from, to) });
    act("/move", { method: "POST", body: { from, to } });
  };

  const copy = async () => {
    setError(null);
    try {
      const data = await api(`/squads/${squad.id}/copy`, { method: "POST", body: { title: defaultTitle() } });
      navigate(`/k/${data.squad.id}`);
    } catch (caught) {
      setError(caught);
    }
  };

  const { canEdit } = squad;
  const { formations, kits, benchSlots, teamSizes } = setup.data;
  const playerAt = ({ side, slot }) => squad.players.find((p) => p.side === side && p.slot === slot);
  const teamOf = (side) => squad.teams.find((team) => team.side === side);
  const onBench = (side) => squad.players.filter((p) => p.side === side && p.slot >= benchSlots[0]);
  const movingPlayer = moving && playerAt(moving);

  const onSpot = (spot, anchor) => {
    if (moving) move({ side: moving.side, slot: moving.slot }, { side: spot.side, slot: spot.slot });
    else setOpen({ type: "player", mode: playerAt(spot) ? "card" : "edit", spot, anchor });
  };

  const savePlayer = async ({ spot }, { playerId, name, rating, nickname, stats, image, removePhoto }) => {
    const body = new FormData();
    if (playerId) body.append("playerId", playerId);
    body.append("name", name);
    body.append("rating", rating);
    if (nickname !== undefined) body.append("nickname", nickname);
    if (stats !== undefined) body.append("stats", stats.join(","));
    if (removePhoto) body.append("removePhoto", "true");
    if (image) body.append("image", image);
    await send(`/players/${spot.side}/${spot.slot}`, { method: "PUT", body });
    setOpen(null);
    pool.reload();
  };

  const close = () => setOpen(null);
  const inSquad = new Set(squad.players.map((player) => player.id));

  return (
    <div className={`field-page ${moving ? "is-moving" : ""} ${drag.active ? "is-dragging" : ""}`}>
      <header className="top">
        <Link to="/kadrolarim" className="brand" aria-label="Kickoff, kadrolarım">
          Kickoff
        </Link>
        <div className="title-line">
          <h1>
            <InlineText
              value={squad.title}
              label="Kadronun adı"
              maxLength={60}
              readOnly={!canEdit}
              className="squad-title"
              onSave={rename}
            />
          </h1>
          {canEdit ? (
            <button
              type="button"
              className="outline-button"
              aria-haspopup="dialog"
              aria-label={`Oyuncu sayısı: ${sizeText(squad.teamSize)}. Değiştir`}
              onClick={(event) => setOpen({ type: "size", anchor: event.currentTarget.getBoundingClientRect() })}
            >
              {sizeText(squad.teamSize)}
            </button>
          ) : (
            <span>{sizeText(squad.teamSize)}</span>
          )}
        </div>
        <div className="tools">
          {canEdit ? (
            <>
              <Link className="button" to="/kadrolarim">
                Kadrolarım
              </Link>
              <ConfirmButton
                confirmLabel="Yerler değişsin mi?"
                disabled={squad.players.filter((player) => player.slot < benchSlots[0]).length < 2}
                onConfirm={() => act("/balance", { method: "POST" })}
              >
                Dengele
              </ConfirmButton>
              {squad.id && (
                <button type="button" className="button primary" onClick={() => setOpen({ type: "share" })}>
                  Paylaş
                </button>
              )}
            </>
          ) : (
            <>
              <button type="button" className="button" onClick={copy}>
                Kopyala ve düzenle
              </button>
              <Link className="button primary" to="/yeni">
                Kendi kadronu kur
              </Link>
            </>
          )}
        </div>
      </header>

      {error && <ErrorNote error={error} />}

      {squad.teams.map((team) => (
        <TeamBar
          key={team.side}
          team={team}
          kit={kitOf(team, kits)}
          substitutes={onBench(team.side)}
          freeBenchSlot={benchSlots.find((slot) => !playerAt({ side: team.side, slot }))}
          moving={moving}
          drag={drag}
          onSpot={onSpot}
          canEdit={canEdit}
          onRename={(name) => changeTeam(team.side, { name })}
          onKit={(anchor) => setOpen({ type: "kit", side: team.side, anchor })}
          onFormation={(anchor) => setOpen({ type: "formation", side: team.side, anchor })}
        />
      ))}

      <Pitch
        squad={squad}
        formations={formations}
        kits={kits}
        moving={moving}
        canEdit={canEdit}
        drag={drag}
        onSpot={onSpot}
      />

      {movingPlayer && (
        <div className="moving-bar" role="status">
          <p>
            <strong>{movingPlayer.name}</strong> nereye geçsin? Dolu bir yere dokunursan yer değiştirirler.
          </p>
          <button type="button" className="button" onClick={() => setMoving(null)}>
            Vazgeç
          </button>
        </div>
      )}

      {open?.type === "formation" && (
        <FormationCard
          team={teamOf(open.side)}
          teamSize={squad.teamSize}
          formations={formations}
          anchor={open.anchor}
          onClose={close}
          onPick={(formation) => {
            close();
            changeTeam(open.side, { formation });
          }}
        />
      )}
      {open?.type === "kit" && (
        <KitCard
          team={teamOf(open.side)}
          rival={teamOf(open.side === "A" ? "B" : "A")}
          kits={kits}
          anchor={open.anchor}
          onClose={close}
          onPick={(kit) => {
            close();
            changeTeam(open.side, { kit });
          }}
        />
      )}
      {starting && !squad.id && (
        <StartCard
          teams={squad.teams}
          kits={kits}
          sizes={teamSizes}
          teamSize={squad.teamSize}
          onSize={changeSize}
          onPick={(side, kit) => changeTeam(side, { kit })}
          onClose={() => setStarting(false)}
        />
      )}
      {open?.type === "size" && (
        <SizeCard
          squad={squad}
          sizes={teamSizes}
          anchor={open.anchor}
          onClose={close}
          onPick={(teamSize) => {
            close();
            changeSize(teamSize);
          }}
        />
      )}
      {open?.type === "share" && <ShareCard squad={squad} setup={setup.data} onClose={close} />}
      {open?.type === "player" && open.mode === "card" && playerAt(open.spot) && (
        <PlayerCard
          player={playerAt(open.spot)}
          role={open.spot.role}
          colors={kitOf(teamOf(open.spot.side), kits).colors}
          anchor={open.anchor}
          onClose={close}
          actions={
            canEdit && {
              onEdit: () => setOpen({ ...open, mode: "edit" }),
              onReplace: () => setOpen({ ...open, mode: "replace" }),
              onMove: () => {
                setMoving(open.spot);
                close();
              },
              onClear: async () => {
                await send(`/players/${open.spot.side}/${open.spot.slot}`, { method: "DELETE" });
                close();
              },
            }
          }
        />
      )}
      {open?.type === "player" && open.mode !== "card" && canEdit && (
        <PlayerEditor
          spot={open.spot}
          teamName={teamOf(open.spot.side).name}
          player={open.mode === "edit" ? playerAt(open.spot) : undefined}
          pool={(pool.data?.players ?? []).filter((player) => !inSquad.has(player.id))}
          anchor={open.anchor}
          onClose={close}
          onSave={(values) => savePlayer(open, values)}
        />
      )}
    </div>
  );
}
