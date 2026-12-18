// Codeforces rating bands. Class names are spelled out so Tailwind keeps them.
type Band = { min: number; label: string; text: string; bg: string };

const BANDS: Band[] = [
  { min: 2400, label: "Grandmaster", text: "text-rank-gm", bg: "bg-rank-gm" },
  { min: 2100, label: "Master", text: "text-rank-master", bg: "bg-rank-master" },
  { min: 1900, label: "Candidate Master", text: "text-rank-cm", bg: "bg-rank-cm" },
  { min: 1600, label: "Expert", text: "text-rank-expert", bg: "bg-rank-expert" },
  { min: 1400, label: "Specialist", text: "text-rank-specialist", bg: "bg-rank-specialist" },
  { min: 1200, label: "Pupil", text: "text-rank-pupil", bg: "bg-rank-pupil" },
  { min: 0, label: "Newbie", text: "text-rank-newbie", bg: "bg-rank-newbie" },
];

const UNRATED: Band = { min: -1, label: "Unrated", text: "text-foreground", bg: "bg-border" };

export function rankBand(rating: number | null | undefined): Band {
  if (rating === null || rating === undefined) return UNRATED;
  return BANDS.find((band) => rating >= band.min) ?? UNRATED;
}

const numberFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });
export const formatNumber = (value: number) => numberFormat.format(value);

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Kolkata",
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});
export const formatWhen = (seconds: number) => dateFormat.format(new Date(seconds * 1000));
