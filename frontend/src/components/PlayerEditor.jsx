import { useEffect, useId, useRef, useState } from "react";
import { autoStats, STATS } from "../lib/card.js";
import { photoUrl, ratingText, ROLES } from "../lib/format.js";
import { Card, ErrorNote, Face, PlayerFace } from "./ui.jsx";

const DEFAULT_RATING = 6;
const MAX_SUGGESTIONS = 8;
const lower = (text) => text.trim().toLocaleLowerCase("tr");

/**
 * Bir yere oyuncu yazma formu.
 * player: düzenlenen oyuncu; yoksa yeni biri yazılıyor ya da listeden seçiliyor demektir.
 * pool: daha önce yazılmış ve şu an kadroda olmayan oyuncular.
 */
export function PlayerEditor({ spot, teamName, player, pool, anchor, onSave, onClose }) {
  const [name, setName] = useState(player?.name ?? "");
  const [rating, setRating] = useState(player?.rating ?? DEFAULT_RATING);
  const [nickname, setNickname] = useState(player?.nickname ?? "");
  const [stats, setStats] = useState(player?.stats ?? []); // boşsa puandan hesaplanır
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(null);
  const nameInput = useRef(null);
  const fileInput = useRef(null);
  const id = useId();

  useEffect(() => {
    if (!file) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  // Düzenlerken telefonda klavye fırlamasın; yeni oyuncuda hemen yazmaya başlansın.
  useEffect(() => {
    if (!player) nameInput.current.focus();
  }, [player]);

  const submit = async (values) => {
    setPending(true);
    setError(null);
    try {
      await onSave(values);
    } catch (caught) {
      setError(caught);
      setPending(false);
    }
  };

  const save = (event) => {
    event.preventDefault();
    const values = { playerId: player?.id, name, rating, image: file, removePhoto: removePhoto && !file };
    // Yeni yazılan ad listedeki birine denk gelebilir; onun lakabını boşla ezme.
    if (player || nickname.trim()) values.nickname = nickname;
    if (player || stats.length) values.stats = stats;
    submit(values);
  };

  const suggestions = player
    ? []
    : pool.filter((item) => lower(item.name).includes(lower(name))).slice(0, MAX_SUGGESTIONS);
  const photo = preview ?? (player?.photoId && !removePhoto ? photoUrl(player.photoId) : null);
  const shownStats = stats.length ? stats : autoStats(rating, spot.role);

  return (
    <Card anchor={anchor} label={`${teamName}, ${ROLES[spot.role]}`} onClose={onClose}>
      <h2>
        {ROLES[spot.role]} <span className="muted">{teamName}</span>
      </h2>
      <form onSubmit={save} noValidate>
        <div className="who">
          <button type="button" className="photo-pick" onClick={() => fileInput.current.click()}>
            {photo ? <Face name="" photo={photo} /> : <span className="face">Foto</span>}
            <span>{photo ? "Değiştir" : "Ekle"}</span>
          </button>
          <input
            ref={fileInput}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            hidden
            onChange={(event) => {
              setFile(event.target.files[0] ?? file);
              event.target.value = ""; // aynı dosya tekrar seçilebilsin
            }}
          />
          <div className="field">
            <label htmlFor={`${id}-name`}>Oyuncu</label>
            <input
              id={`${id}-name`}
              ref={nameInput}
              value={name}
              maxLength={30}
              autoComplete="off"
              placeholder="Adını yaz"
              aria-invalid={Boolean(error?.fields?.name)}
              onChange={(event) => setName(event.target.value)}
            />
          </div>
        </div>

        {photo && (
          <button
            type="button"
            className="link"
            onClick={() => {
              setFile(null);
              setRemovePhoto(true);
            }}
          >
            Fotoğrafı kaldır
          </button>
        )}

        {suggestions.length > 0 && (
          <div>
            <h3 id={`${id}-pool`}>Listenden seç</h3>
            <ul className="suggestions" aria-labelledby={`${id}-pool`}>
              {suggestions.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => submit({ playerId: item.id, name: item.name, rating: item.rating })}
                  >
                    <PlayerFace player={item} />
                    {item.name}
                    <strong>{ratingText(item.rating)}</strong>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="field rating-field">
          <label htmlFor={`${id}-rating`}>Puan</label>
          <output htmlFor={`${id}-rating`}>{ratingText(rating)}</output>
          <input
            id={`${id}-rating`}
            type="range"
            min="1"
            max="10"
            step="0.5"
            value={rating}
            aria-valuetext={ratingText(rating)}
            onChange={(event) => setRating(Number(event.target.value))}
          />
        </div>

        <details className="card-details">
          <summary>Lakap ve kart özellikleri</summary>
          <div className="field">
            <label htmlFor={`${id}-nickname`}>Lakap</label>
            <input
              id={`${id}-nickname`}
              value={nickname}
              maxLength={24}
              autoComplete="off"
              placeholder="Duvar, Pas Vermez…"
              onChange={(event) => setNickname(event.target.value)}
            />
          </div>
          <div className="stats">
            {STATS.map((stat, i) => (
              <label key={stat.label}>
                <span>{stat.name}</span>
                <input
                  type="range"
                  min="1"
                  max="99"
                  value={shownStats[i]}
                  onChange={(event) => setStats(shownStats.with(i, Number(event.target.value)))}
                />
                <output>{shownStats[i]}</output>
              </label>
            ))}
          </div>
          {stats.length ? (
            <button type="button" className="link" onClick={() => setStats([])}>
              Puana göre otomatik yap
            </button>
          ) : (
            <p className="muted">Dokunmazsan puana ve mevkiye göre kendiliğinden hesaplanır.</p>
          )}
        </details>

        <ErrorNote error={error} />
        <div className="actions">
          <button className="button primary" disabled={pending}>
            {pending ? "Kaydediliyor…" : player ? "Kaydet" : spot.role === "BENCH" ? "Yedeğe ekle" : "Sahaya koy"}
          </button>
          <button type="button" className="button" onClick={onClose}>
            Vazgeç
          </button>
        </div>
      </form>
    </Card>
  );
}
