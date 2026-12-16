import { corridorOverview } from "@/lib/overview";
import { ageText, type Stop } from "@/lib/shared";
import CredBadge from "./CredBadge";
import LevelBadge from "./LevelBadge";

type Props = { stops: Stop[]; title: string; loading: boolean; asOf: string; outOfDate: boolean };

export default function TrafficOverview({ stops, title, loading, asOf, outOfDate }: Props) {
  const o = corridorOverview(stops);
  return (
    <section aria-label="Traffic overview" className="card-hero mt-5 p-4">
      <p className="text-xs font-semibold uppercase tracking-wider text-hero-muted">Traffic overview · {title}</p>

      {loading ? (
        <p className="mt-3 text-base text-hero-muted">Loading the latest reports…</p>
      ) : o.worst ? (
        <>
          <p className="mt-3 text-sm text-hero-muted">Heaviest right now</p>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-2">
            <LevelBadge level={o.worst.level} />
            <span className="font-heading text-lg font-bold">at {o.worst.stopName}</span>
          </div>
          {o.worst.credibility && <div className="mt-2"><CredBadge cred={o.worst.credibility} /></div>}
        </>
      ) : (
        <>
          <p className="mt-3 font-heading text-lg font-bold">{o.totalReports > 0 ? "No traffic level reported yet" : "No recent reports"}</p>
          <p className="mt-1 text-sm text-hero-muted">
            Reports expire after an hour, so a quiet stretch shows as &ldquo;no data&rdquo;, not as free-flowing. Be the first to report.
          </p>
        </>
      )}

      {!loading && o.totalReports > 0 && (
        <p className="mt-3 text-sm text-hero-muted">
          {o.totalReports} current {o.totalReports === 1 ? "report" : "reports"} · {o.stopsWithReports} of {o.totalStops} stops
          {o.latestAgeMin != null && <> · latest {ageText(o.latestAgeMin)}</>}
          {o.incidents > 0 && <> · {o.incidents} {o.incidents === 1 ? "incident" : "incidents"} reported</>}
        </p>
      )}
      {asOf && (
        <p className="mt-2 text-xs text-hero-muted">
          Data as of {asOf}{outOfDate && <strong className="text-hero-fg"> · may be out of date</strong>}
        </p>
      )}
    </section>
  );
}
