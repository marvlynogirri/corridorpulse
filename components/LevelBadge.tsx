import { LEVEL_LABEL, LEVEL_ORDER } from "@/lib/shared";

// Text label + ascending bar meter + status colour. Take away the colour and it still reads "Heavy" with 4 of 5 bars.
export default function LevelBadge({ level }: { level: string }) {
  const bars = (LEVEL_ORDER as readonly string[]).indexOf(level) + 1;
  const label = LEVEL_LABEL[level] ?? level;
  return (
    <span className="badge-level" data-level={level} aria-label={bars > 0 ? `Traffic level: ${label}, ${bars} of 5` : `Traffic level: ${label}`}>
      <span className="meter" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((i) => <i key={i} className={i <= bars ? "on" : ""} />)}
      </span>
      {label}
    </span>
  );
}
