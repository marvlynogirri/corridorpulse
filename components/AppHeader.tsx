import Icon from "./Icon";
import ThemeToggle from "./ThemeToggle";

export default function AppHeader({ onReport }: { onReport: () => void }) {
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-bg">
      <div className="mx-auto flex max-w-md items-center justify-between gap-3 px-4 py-2 pt-[max(0.5rem,env(safe-area-inset-top))] md:max-w-5xl md:px-6">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-on-primary"><Icon name="pulse" size={22} /></span>
          <div className="leading-tight">
            <p className="font-heading text-lg font-bold tracking-tight">CorridorPulse</p>
            <p className="text-xs text-muted">The heartbeat of the commute</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={onReport} className="btn btn-primary hidden md:inline-flex"><Icon name="plus" size={18} />Report conditions</button>
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
