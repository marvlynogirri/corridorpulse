// A full-width, fully clickable card. Selected = pale yellow fill, yellow border, filled check circle, and the word "Selected" for screen readers.
export default function CorridorCard({ title, detail, selected, onSelect }: { title: string; detail: string; selected: boolean; onSelect: () => void }) {
  return (
    <button type="button" className="choice" aria-pressed={selected} onClick={onSelect}>
      <span className="min-w-0 flex-1">
        <span className="block font-heading text-lg font-bold">{title}</span>
        <span className="mt-0.5 block text-sm text-muted">{detail}</span>
      </span>
      {selected ? (
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-on-primary">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="5 12.5 10 17.5 19 7" /></svg>
          <span className="sr-only">Selected</span>
        </span>
      ) : (
        <span className="h-7 w-7 shrink-0 rounded-full border-2 border-border-strong" aria-hidden="true" />
      )}
    </button>
  );
}
