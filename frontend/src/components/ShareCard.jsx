import { useState } from "react";
import { drawSquad } from "../lib/draw.js";
import { canShareImages, canShareLinks, shareImage, shareLink, useDrawnImage } from "../lib/share.js";
import { Card, ErrorNote } from "./ui.jsx";

/** Kadroyu resim ya da link olarak paylaşma. */
export function ShareCard({ squad, setup, onClose }) {
  const image = useDrawnImage(() => drawSquad(squad, setup), JSON.stringify(squad));
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState(null);
  const run = (action) => async () => {
    setError(null);
    try {
      await action();
    } catch {
      setError(new Error("Paylaşılamadı. Tekrar dene."));
    }
  };

  return (
    <Card label="Kadroyu paylaş" onClose={onClose}>
      <h2>Kadroyu paylaş</h2>
      <div className="squad-image">
        {image.url ? <img src={image.url} alt="Kadronun paylaşılacak görseli" /> : <p>Görsel hazırlanıyor…</p>}
      </div>
      <ErrorNote error={error ?? image.error} />
      <div className="actions">
        <button
          type="button"
          className="button primary"
          disabled={!image.blob}
          onClick={run(() => shareImage(image.blob, squad.title))}
        >
          {canShareImages() ? "Görseli paylaş" : "Görseli indir"}
        </button>
        {canShareLinks() ? (
          <button type="button" className="button" onClick={run(() => shareLink(squad.title))}>
            Linki paylaş
          </button>
        ) : (
          <button
            type="button"
            className="button"
            onClick={run(async () => {
              await navigator.clipboard.writeText(location.href);
              setCopied(true);
            })}
          >
            <span aria-live="polite">{copied ? "Link kopyalandı" : "Linki kopyala"}</span>
          </button>
        )}
      </div>
      <p className="muted">Linki açanlar kadroyu canlı görür ama değiştiremez.</p>
    </Card>
  );
}
