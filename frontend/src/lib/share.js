import { useEffect, useState } from "react";

const isPhone = () => matchMedia("(pointer: coarse)").matches;

/** Telefonun paylaşım menüsü dosya kabul ediyor mu? (Yalnızca https'te ve localhost'ta vardır.) */
export const canShareImages = () =>
  isPhone() && Boolean(navigator.canShare?.({ files: [new File([""], "a.png", { type: "image/png" })] }));
export const canShareLinks = () => isPhone() && Boolean(navigator.share);

/** Kullanıcı paylaşım penceresini kapatırsa bu bir hata değildir. */
async function openShareSheet(data) {
  try {
    await navigator.share(data);
  } catch (caught) {
    if (caught.name !== "AbortError") throw caught;
  }
}

export const shareLink = (title) => openShareSheet({ title, url: location.href });

/** Telefonda paylaşım menüsünü açar, bilgisayarda dosyayı indirir. */
export async function shareImage(blob, title) {
  const name = `${title.replace(/[^\p{L}\p{N} -]/gu, "").trim() || "kickoff"}.png`;
  if (canShareImages()) return openShareSheet({ files: [new File([blob], name, { type: "image/png" })] });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}

/** draw() ile üretilen resmi, gösterilecek adresiyle birlikte verir. key değişince yeniden çizer. */
export function useDrawnImage(draw, key) {
  const [image, setImage] = useState({ blob: null, url: null, error: null });
  useEffect(() => {
    let url = null;
    let cancelled = false;
    draw().then(
      (blob) => {
        if (cancelled) return;
        url = URL.createObjectURL(blob);
        setImage({ blob, url, error: null });
      },
      (error) => !cancelled && setImage({ blob: null, url: null, error }),
    );
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
    // draw her çizimde yeni bir fonksiyondur; ne zaman yenileneceğini key belirler.
  }, [key]);
  return image;
}
