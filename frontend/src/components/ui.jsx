import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { initials, photoUrl } from "../lib/format.js";

export function Face({ name, photo }) {
  return <span className="face">{photo ? <img src={photo} alt="" draggable="false" /> : initials(name)}</span>;
}
export const PlayerFace = ({ player }) => (
  <Face name={player.name} photo={player.photoId && photoUrl(player.photoId)} />
);

export const ErrorNote = ({ error }) =>
  error ? (
    <p className="error-note" role="alert">
      {error.message}
    </p>
  ) : null;

/** Sahanın üzerinde, yerinde düzenlenen yazı. Enter ya da dışarı tıklamak kaydeder, Esc vazgeçer. */
export function InlineText({ value, label, maxLength, onSave, className, readOnly }) {
  const [draft, setDraft] = useState(null);
  if (readOnly) return <span className={className}>{value}</span>;

  const commit = () => {
    const next = draft?.trim();
    setDraft(null);
    if (next && next !== value) onSave(next);
  };
  return (
    <input
      className={`inline-text ${className}`}
      aria-label={label}
      value={draft ?? value}
      maxLength={maxLength}
      // field-sizing desteklemeyen tarayıcılarda yaklaşık genişlik
      size={Math.max(4, (draft ?? value).length)}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === "Enter") event.currentTarget.blur();
        if (event.key === "Escape") setDraft(null);
      }}
    />
  );
}

/**
 * Tıklanan yerin yanında açılan kart; telefonda ekranın altından çıkar.
 * <dialog> kullandığı için odak içeride kalır ve Esc ile kapanır.
 */
export function Card({ anchor, label, onClose, children }) {
  const ref = useRef(null);

  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  useLayoutEffect(() => {
    const dialog = ref.current;
    const place = () => {
      if (!anchor) return;
      const { offsetWidth: width, offsetHeight: height } = dialog;
      const gap = 14;
      const fitsRight = anchor.right + gap + width < innerWidth - 8;
      const left = fitsRight ? anchor.right + gap : anchor.left - gap - width;
      const top = (anchor.top + anchor.bottom - height) / 2;
      const clamp = (value, max) => Math.max(8, Math.min(value, max - 8));
      dialog.style.setProperty("--left", `${clamp(left, innerWidth - width)}px`);
      dialog.style.setProperty("--top", `${clamp(top, innerHeight - height)}px`);
    };
    place();
    // Fotoğraf ya da öneriler gelince boyu değişir.
    const observer = new ResizeObserver(place);
    observer.observe(dialog);
    return () => observer.disconnect();
  }, [anchor]);

  return (
    <dialog
      ref={ref}
      className={`card ${anchor ? "" : "centered"}`}
      aria-label={label}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onPointerDown={(event) => event.target === ref.current && onClose()}
    >
      <div className="card-body">{children}</div>
    </dialog>
  );
}

/** Geri alınamayan işlemler için: ilk tıklama sorar, ikincisi yapar. */
export function ConfirmButton({ children, confirmLabel, onConfirm, className = "button", disabled }) {
  const [asking, setAsking] = useState(false);
  useEffect(() => {
    if (!asking) return;
    const timer = setTimeout(() => setAsking(false), 4000);
    return () => clearTimeout(timer);
  }, [asking]);
  return (
    <button
      type="button"
      className={`${className} ${asking ? "asking" : ""}`}
      disabled={disabled}
      onClick={() => {
        setAsking(!asking);
        if (asking) onConfirm();
      }}
    >
      <span aria-live="polite">{asking ? confirmLabel : children}</span>
    </button>
  );
}

export function PageState({ error, onRetry, children }) {
  return (
    <div className="page-state" role={error ? "alert" : undefined}>
      <p>{error ? error.message : "Yükleniyor…"}</p>
      {error && error.status !== 404 && error.status !== 400 && (
        <button type="button" className="button" onClick={onRetry}>
          Tekrar dene
        </button>
      )}
      {error && children}
    </div>
  );
}
