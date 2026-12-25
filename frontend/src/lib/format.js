const decimal = new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
export const ratingText = (rating) => (rating == null ? "–" : decimal.format(rating));

const day = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long" });
export const dayText = (date) => day.format(new Date(date));
export const defaultTitle = () => `${dayText(new Date())} maçı`;

export const initials = (name) => {
  const parts = name.trim().split(/\s+/);
  return (parts[0][0] + (parts.length > 1 ? parts.at(-1)[0] : "")).toLocaleUpperCase("tr");
};

/** "Volkan Işık" → "Volkan I." Telefonda sahadaki dar etikete sığar. */
export function shortName(name) {
  const parts = name.trim().split(/\s+/);
  return parts.length > 1 ? `${parts[0]} ${parts.at(-1)[0]}.` : name;
}

export const ROLES = {
  GOALKEEPER: "Kaleci",
  DEFENDER: "Defans",
  MIDFIELDER: "Orta saha",
  FORWARD: "Forvet",
  BENCH: "Yedek",
};

/** 7 → "7'ye 7" */
export const sizeText = (size) => `${size}'${{ 5: "e", 6: "ya", 7: "ye", 8: "e" }[size]} ${size}`;

export const photoUrl = (photoId) => `/api/photos/${photoId}`;
