import { INCIDENT_LABEL, ageText, type Stop } from "@/lib/shared";
import { LEVEL_LABEL } from "@/lib/shared";
import CredBadge from "./CredBadge";
import Icon, { type IconName } from "./Icon";
import LevelBadge from "./LevelBadge";

const INCIDENT_ICON: Record<string, IconName> = { accident: "burst", roadworks: "cone", flooding: "droplet", other: "octagon" };

type Props = { stop: Stop; voteMsg: Record<string, string>; onVote: (id: string, value: 1 | -1) => void };

export default function StopCard({ stop, voteMsg, onVote }: Props) {
  const sum = stop.summary;
  const voteBtn = "btn btn-secondary !min-h-[44px] !px-3 !text-sm !font-semibold";
  return (
    <section className="card card-stripe p-4" data-level={sum?.level ?? undefined}>
      <div className="flex items-start justify-between gap-3">
        <h3 className="font-heading text-lg font-bold leading-snug">{stop.name}</h3>
        {sum ? (sum.level ? <LevelBadge level={sum.level} /> : <span className="text-sm text-muted">No traffic level</span>) : <span className="whitespace-nowrap text-sm text-muted">No recent reports</span>}
      </div>

      {!sum && <p className="mt-2 text-sm text-muted">Nothing current has been reported here for this direction.</p>}

      {sum && (
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-muted">
          <span>Updated {ageText(sum.last_updated_age_min)}</span>
          <span aria-hidden="true">·</span>
          <span>{sum.report_count} current {sum.report_count === 1 ? "report" : "reports"}</span>
          {sum.credibility && <CredBadge cred={sum.credibility} />}
        </div>
      )}

      {sum?.incident && (
        <div className="mt-3 flex items-start gap-2.5 rounded-ctl border-2 border-border-strong bg-surface-2 p-3 text-sm">
          <Icon name={INCIDENT_ICON[sum.incident.category] ?? "octagon"} size={20} className="mt-0.5 shrink-0" />
          <div className="min-w-0">
            <p className="font-semibold">Incident: {INCIDENT_LABEL[sum.incident.category] ?? sum.incident.category}</p>
            <p className="text-muted">{ageText(sum.incident.age_min)}</p>
            {sum.incident.description && <p className="mt-0.5 break-words">{sum.incident.description}</p>}
            <div className="mt-1.5"><CredBadge cred={sum.incident.credibility} /></div>
          </div>
        </div>
      )}

      {stop.reports.length > 0 && (
        <details className="group mt-3 border-t border-border">
          <summary className="flex min-h-[48px] cursor-pointer list-none items-center justify-between text-sm font-semibold">
            <span>See reports ({stop.reports.length})</span>
            <span className="text-muted group-open:hidden" aria-hidden="true">Show</span>
            <span className="hidden text-muted group-open:inline" aria-hidden="true">Hide</span>
          </summary>
          <ul className="divide-y divide-border">
            {stop.reports.map((r) => (
              <li key={r.id} className="py-3 text-sm">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
                  <span className="font-semibold">{r.traffic_level ? LEVEL_LABEL[r.traffic_level] ?? r.traffic_level : r.fare_ngn != null ? "Fare report" : "Report"}</span>
                  {r.fare_ngn != null && <span>· ₦{r.fare_ngn}</span>}
                  <span className="text-muted">· {ageText(r.age_min)}</span>
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                  <CredBadge cred={r.credibility} />
                  {r.location_status === "verified_nearby" && <span className="text-xs text-muted">Reporter was nearby</span>}
                </div>
                {r.incident_category && (
                  <p className="mt-1.5"><span className="font-semibold">{INCIDENT_LABEL[r.incident_category] ?? r.incident_category}</span>{r.incident_description && <span className="break-words"> — {r.incident_description}</span>}</p>
                )}
                {r.note && <p className="mt-1.5 break-words">{r.note}</p>}
                <div className="mt-2.5 flex flex-wrap gap-2">
                  <button type="button" onClick={() => onVote(r.id, 1)} className={voteBtn}>Still accurate ({r.confirms})</button>
                  <button type="button" onClick={() => onVote(r.id, -1)} className={voteBtn}>Outdated ({r.outdated})</button>
                </div>
                {voteMsg[r.id] && <p role="status" className="mt-2 text-sm font-medium text-danger">{voteMsg[r.id]}</p>}
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
