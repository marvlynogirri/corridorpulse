import Icon from "./Icon";

type Props = { view: "list" | "map"; onView: (v: "list" | "map") => void; onReport: () => void };

// Only real features: the stop list, the map, and the report form. Hidden on tablets and desktops (the header has a Report button there).
export default function BottomNav({ view, onView, onReport }: Props) {
  const item = (on: boolean) => `flex min-h-[56px] flex-1 flex-col items-center justify-center gap-0.5 text-xs font-semibold ${on ? "text-fg" : "text-muted"}`;
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface shadow-sheet md:hidden">
      <div className="mx-auto flex max-w-md items-end px-2 pb-[env(safe-area-inset-bottom)]">
        <button type="button" onClick={() => onView("list")} aria-current={view === "list" ? "page" : undefined} className={item(view === "list")}>
          <span className={`h-1 w-8 rounded-full ${view === "list" ? "bg-primary" : "bg-transparent"}`} aria-hidden="true" />
          <Icon name="list" /> Stops
        </button>
        <button type="button" onClick={onReport} className="relative -top-3 mx-2 flex min-h-[56px] flex-1 flex-col items-center justify-center gap-0.5 rounded-card bg-primary px-4 text-xs font-bold text-on-primary shadow-card">
          <Icon name="plus" size={22} /> Report
        </button>
        <button type="button" onClick={() => onView("map")} aria-current={view === "map" ? "page" : undefined} className={item(view === "map")}>
          <span className={`h-1 w-8 rounded-full ${view === "map" ? "bg-primary" : "bg-transparent"}`} aria-hidden="true" />
          <Icon name="map" /> Map
        </button>
      </div>
    </nav>
  );
}
